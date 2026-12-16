/* Instapaper — Home by topic (after the "Top Articles" news-app layout)
   - a row of pill tabs: All · one per tag (most used first) · Editorial, with topic search and a small filter button
   - All: a big hero for the newest item, a "For you" row of cards you swipe sideways, then the rest of the library
   - a tag: everything saved with that tag, newest first; Editorial: the editions shelf
   - TagAsk: after a video is saved, a sheet asks which tag (topic) it belongs to; the tag becomes a tab here
   Loaded before app.js; app.js globals (h, Icons, Sheet, fmtAgo…) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useMemo,useRef}=React;
const TAB_KEY='insta_home_tab';
const loadTab=()=>{try{return localStorage.getItem(TAB_KEY)||'all'}catch(e){return'all'}};
const saveTab=v=>{try{localStorage.setItem(TAB_KEY,v)}catch(e){}};
const ago=ms=>ms?(typeof fmtAgo==='function'?fmtAgo(ms):''):'';
const meta=a=>[a.source||a.author||'',ago(a.addedAt),a.isVideo?'Video':(a.readMin?a.readMin+' min read':'')].filter(Boolean).join(' · ');

/* tags in Home, most used first */
function tagCounts(articles){
  const m=new Map();
  articles.forEach(a=>(a.tags||[]).forEach(t=>{const k=String(t).trim();if(k)m.set(k,(m.get(k)||0)+1)}));
  return[...m.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
}

/* ---------- labels: each tag wears an emoji and a soft colour (data.labels = {meta:{name:{emoji,color}}, order:[names]}) ---------- */
const PALETTE=[['#2f5fd0','#8fb0ff'],['#1f8f4e','#7fdca6'],['#c2334b','#ff98aa'],['#b26a00','#ffc56b'],['#7c3aed','#c4a6ff'],['#0e7490','#7fd8ec'],['#db2777','#ff9cc9'],['#4b5563','#c3c8d1']];
const EMOJI_BY=[[/tech|ai|gadget|phone|mobile|software|code|dev/i,'💻'],[/financ|money|invest|stock|market|trad|crypto|econom/i,'💰'],[/health|fit|gym|diet|medic|doctor|yoga|food|nutri/i,'🩺'],
  [/news|politic|world|india/i,'📰'],[/business|startup|career|work/i,'💼'],[/learn|study|educat|course|book|read/i,'📚'],[/music|song/i,'🎵'],[/movie|film|cinema|series|tv/i,'🎬'],
  [/travel|trip/i,'✈️'],[/sport|cricket|football/i,'🏏'],[/game|gaming/i,'🎮'],[/design|art/i,'🎨'],[/science|space/i,'🔭'],[/cook|recipe/i,'🍳'],[/motiv|life|self/i,'🌱'],[/comedy|fun|meme/i,'😂']];
const EMOJIS=['💻','📱','🤖','💰','📈','💳','🏦','🩺','🏋️','🥗','🧘','📰','💼','🚀','📚','🎓','🧠','🎵','🎬','✈️','🏏','⚽','🎮','🎨','🔭','🍳','🌱','😂','❤️','⭐','🔥','💡','🛠️','🏠','🚗','🐾','🌍','🗳️','🧾','📌'];
const hashI=s=>{let n=0;for(let i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))>>>0;return n};
function labelLook(name,labels){
  const m=((labels&&labels.meta)||{})[name]||{};
  const e=m.emoji||((EMOJI_BY.find(([re])=>re.test(name))||[])[1])||'🏷️';
  const ci=typeof m.color==='number'?m.color:hashI(String(name).toLowerCase())%PALETTE.length;
  return{emoji:e,color:ci};
}
const tone=(T,ci)=>{const dk=typeof isDarkTheme==='function'&&isDarkTheme(T.id);const [c,cl]=PALETTE[ci]||PALETTE[0];return{fg:dk?cl:c,solid:c,soft:hexA(dk?cl:c,dk?.16:.11)}};
/* every label: used ones and ones you made (even empty), in your order, then the rest by how often they're used */
function labelList(homeItems,labels){
  const counts=new Map(tagCounts(homeItems));
  const names=new Set([...counts.keys(),...Object.keys((labels&&labels.meta)||{}),...((labels&&labels.order)||[])]);
  const ord=((labels&&labels.order)||[]).filter(n=>names.has(n));
  const rest=[...names].filter(n=>!ord.includes(n)).sort((a,b)=>(counts.get(b)||0)-(counts.get(a)||0)||a.localeCompare(b));
  return ord.concat(rest).map(n=>[n,counts.get(n)||0]);
}

function LabelPill({T,name,n,on,onClick,onLongPress,labels}){
  const lk=labelLook(name,labels),c=tone(T,lk.color);
  const lp0=useLongPress(onLongPress||(()=>{}));const lp=onLongPress?lp0:null; // the hook always runs (same order every render)
  return h('button',Object.assign({onClick:()=>{if(lp&&lp.firedRef.current.fired)return;onClick()},'aria-pressed':on,className:'act95',
    style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:'0 14px 0 11px',borderRadius:skR(17),fontSize:13.5,fontWeight:on?700:600,letterSpacing:'-.005em',whiteSpace:'nowrap',
      background:on?c.solid:'transparent',color:on?'#fff':T.fg,boxShadow:on?'0 3px 9px -3px '+hexA(c.solid,.6):'inset 0 0 0 1px '+T.hair,
      transition:'background 240ms ease,color 240ms ease,box-shadow 240ms ease,transform 320ms var(--spring)',WebkitTouchCallout:'none',userSelect:'none'}},
    lp?{onTouchStart:lp.onTouchStart,onTouchMove:lp.onTouchMove,onTouchEnd:lp.onTouchEnd,onMouseDown:lp.onMouseDown,onMouseUp:lp.onMouseUp,onMouseLeave:lp.onMouseLeave,onContextMenu:e=>{e.preventDefault();onLongPress()}}:{}),
    h('span',{style:{fontSize:14,lineHeight:1}},lk.emoji),name,n?h('span',{style:{fontSize:11,fontWeight:700,color:on?'rgba(255,255,255,.78)':T.sub}},n):null);
}

/* one label: name, symbol, colour; Save / Delete */
function LabelEditor({T,name,labels,count,onSave,onDelete,onClose,taken}){
  const lk=labelLook(name||'',labels);
  const [nm,setNm]=useState(name||'');const [em,setEm]=useState(name?lk.emoji:'');const [ci,setCi]=useState(lk.color);const [ask,setAsk]=useState(false);
  const autoEm=(EMOJI_BY.find(([re])=>re.test(nm))||[])[1]||'🏷️';const showEm=em||autoEm;
  const clean=nm.trim().replace(/^#/,'');const dup=clean&&clean!==name&&taken.some(t=>t.toLowerCase()===clean.toLowerCase());
  const c=tone(T,ci);
  const lbl=t=>h('div',{style:{fontSize:11,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:T.sub,margin:'14px 2px 8px'}},t);
  return h(Sheet,{portal:true,T,title:name?'Edit label':'New label',onClose,z:96,maxH:'90%'},
    h('div',{style:{padding:'0 18px calc(18px + env(safe-area-inset-bottom))'}},
      h('div',{style:{display:'flex',gap:12,alignItems:'center'}},
        h('div',{style:{width:58,height:58,borderRadius:skR(18),display:'flex',alignItems:'center',justifyContent:'center',fontSize:30,background:c.soft,flexShrink:0}},showEm),
        h('input',{value:nm,onChange:e=>setNm(e.target.value),placeholder:'Label name (e.g. Technology)',autoFocus:!name,autoCapitalize:'words',
          style:{flex:1,minWidth:0,padding:'13px 14px',borderRadius:skR(14),border:'1px solid '+(dup?T.danger:T.hair),background:T.search,color:T.fg,fontSize:16,fontWeight:650}})),
      dup?h('div',{style:{fontSize:12.5,color:T.danger,marginTop:6}},'You already have a label called '+clean+'.'):null,
      lbl('Symbol'),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(8,1fr)',gap:6}},
        EMOJIS.map(x=>h('button',{key:x,onClick:()=>setEm(x),className:'act90','aria-pressed':showEm===x,
          style:{height:40,borderRadius:skR(12),fontSize:21,display:'flex',alignItems:'center',justifyContent:'center',background:showEm===x?c.soft:'transparent',boxShadow:showEm===x?'0 0 0 2px '+c.fg+' inset':'none'}},x))),
      lbl('Colour'),
      h('div',{style:{display:'flex',gap:12,flexWrap:'wrap'}},PALETTE.map((p,i)=>{const t2=tone(T,i);return h('button',{key:i,onClick:()=>setCi(i),'aria-label':'Colour '+(i+1),'aria-pressed':ci===i,className:'act90',
        style:{width:32,height:32,borderRadius:skR(16),background:t2.solid,boxShadow:ci===i?'0 0 0 2.5px '+T.sheet+',0 0 0 5px '+t2.solid:'none',transition:'box-shadow 200ms ease'}})})),
      h('div',{style:{display:'flex',gap:8,marginTop:20}},
        name?h('button',{onClick:()=>setAsk(true),className:'act95',style:{flex:1,padding:'13px',borderRadius:skR(14),background:hexA(T.danger,.1),color:T.danger,fontSize:15,fontWeight:700}},'Delete'):null,
        h('button',{onClick:()=>{if(!clean||dup)return;onSave(name||null,clean,{emoji:em||null,color:ci})},disabled:!clean||dup,className:'act95',
          style:{flex:1,padding:'13px',borderRadius:skR(14),background:T.fg,color:T.bg,fontSize:15,fontWeight:700,opacity:!clean||dup?.4:1}},name?'Save':'Add label')),
      ask?h('div',{style:{marginTop:12,padding:'12px 14px',borderRadius:skR(14),background:hexA(T.danger,.08),fontSize:13.5,color:T.fg,lineHeight:1.5}},
        'Delete “'+name+'”? '+(count?count+' item'+(count===1?'':'s')+' keep everything; they just lose this label.':'Nothing uses it yet.'),
        h('div',{style:{display:'flex',gap:8,marginTop:10}},
          h('button',{onClick:()=>setAsk(false),className:'act95',style:{flex:1,padding:'10px',borderRadius:skR(12),background:T.card,color:T.fg,fontWeight:650}},'Keep'),
          h('button',{onClick:()=>onDelete(name),className:'act95',style:{flex:1,padding:'10px',borderRadius:skR(12),background:T.danger,color:'#fff',fontWeight:700}},'Delete label'))):null));
}

/* every label: tap to edit, ↑ ↓ to reorder, + New label */
function LabelsSheet({T,list,labels,onEdit,onNew,onMove,onClose}){
  return h(Sheet,{portal:true,T,title:'Labels',onClose,z:94,maxH:'88%'},
    h('div',{style:{padding:'0 16px calc(18px + env(safe-area-inset-bottom))'}},
      list.length?null:h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5,padding:'4px 4px 10px'}},'Labels become tabs on Home. Videos you save ask for one.'),
      list.map(([n,c],i)=>{const lk=labelLook(n,labels),t=tone(T,lk.color);
        return h('div',{key:n,className:'rt-sheet-row',style:{display:'flex',alignItems:'center',gap:12,padding:'9px 4px',borderTop:i?'1px solid '+T.hair:'none'}},
          h('button',{onClick:()=>onEdit(n),className:'act98',style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:12,textAlign:'left',color:T.fg}},
            h('span',{style:{width:42,height:42,borderRadius:skR(13),background:t.soft,display:'flex',alignItems:'center',justifyContent:'center',fontSize:21,flexShrink:0}},lk.emoji),
            h('span',{style:{minWidth:0}},h('span',{style:{display:'block',fontSize:15.5,fontWeight:650,color:t.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},n),
              h('span',{style:{display:'block',fontSize:12.5,color:T.sub}},c?c+' saved':'Empty'))),
          h('button',{onClick:()=>onMove(n,-1),disabled:i===0,'aria-label':'Move '+n+' up',className:'act90',style:{width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub,opacity:i===0?.3:1,transform:'rotate(-90deg)'}},Icons.chevR(15)),
          h('button',{onClick:()=>onMove(n,1),disabled:i===list.length-1,'aria-label':'Move '+n+' down',className:'act90',style:{width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub,opacity:i===list.length-1?.3:1,transform:'rotate(90deg)'}},Icons.chevR(15)),
          h('button',{onClick:()=>onEdit(n),'aria-label':'Edit '+n,className:'act90',style:{width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',color:T.accent}},Icons.pencil(16)))}),
      h('button',{onClick:onNew,className:'act98',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:8,width:'100%',marginTop:12,padding:'13px',borderRadius:skR(14),border:'1.5px dashed '+T.hair,color:T.accent,fontSize:15,fontWeight:700}},Icons.plus(17),'New label')));
}

function Pill({T,label,n,on,onClick,icon}){
  return h('button',{onClick,'aria-pressed':on,className:'act95',
    style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:'0 15px',borderRadius:skR(17),fontSize:13.5,fontWeight:on?700:600,letterSpacing:'-.005em',whiteSpace:'nowrap',
      background:on?T.fg:'transparent',color:on?T.bg:T.fg,boxShadow:on?'0 3px 9px -4px rgba(0,0,0,.35)':'inset 0 0 0 1px '+T.hair,transition:'background 220ms ease,color 220ms ease,box-shadow 220ms ease,transform 320ms var(--spring)'}},
    icon||null,label,n!=null?h('span',{style:{fontSize:11,fontWeight:700,opacity:.55}},n):null);
}

/* ---------- premium Home pieces ---------- */
/* headlines follow the interface: skins.js sets --dsp (Classic keeps Playfair) */
const SERIF="var(--dsp,'Playfair Display',Georgia,serif)";
const clampL=n=>({display:'-webkit-box',WebkitLineClamp:n,WebkitBoxOrient:'vertical',overflow:'hidden'});
/* a rich gradient stands in for (and sits under) every picture, so a card never looks empty */
const GRADS=[['#1d2b64','#f8cdda'],['#0f2027','#2c7744'],['#42275a','#d76d77'],['#232526','#9a8478'],['#16222a','#3a6073'],['#3a1c71','#ffaf7b'],['#134e5e','#71b280'],['#2b1b17','#c79081']];
const gradOf=a=>{const g=GRADS[hashI(String((a&&(a.source||a.title))||'x'))%GRADS.length];return'linear-gradient(135deg,'+g[0]+' 0%,'+g[1]+' 100%)'};
const initialOf=a=>(String((a&&(a.source||a.title))||'E').trim().replace(/^[^\p{L}\p{N}]+/u,'')[0]||'E').toUpperCase();
const fmtMins=m=>{m=Math.round(m);if(m<60)return m+' min';const hh=Math.floor(m/60),mm=m%60;return hh+' h'+(mm?' '+mm+' min':'')};
const leftMin=a=>a.isVideo||!a.readMin?0:Math.max(1,Math.round(a.readMin*(1-(a.progress||0))));
const greeting=()=>{const hr=new Date().getHours();return hr<5?'Good night':hr<12?'Good morning':hr<17?'Good afternoon':hr<22?'Good evening':'Good night'};
const Cover=({a,radius,children,style,isz})=>h('div',{style:Object.assign({position:'relative',overflow:'hidden',borderRadius:skR(radius),background:gradOf(a)},style||{})},
  h('div',{'aria-hidden':true,style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:SERIF,fontWeight:700,fontSize:isz||40,color:'rgba(255,255,255,.22)'}},initialOf(a)),
  a.image?h('img',{src:a.image,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.target.style.display='none'},style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',display:'block'}}):null,
  children);
const playBadge=sz=>h('span',{style:{width:sz,height:sz,borderRadius:'50%',background:'rgba(0,0,0,.42)',backdropFilter:'blur(10px)',WebkitBackdropFilter:'blur(10px)',border:'1px solid rgba(255,255,255,.35)',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',paddingLeft:2}},Icons.play(Math.round(sz*.42),true));

/* masthead: date, a greeting in display serif, what's waiting, and a ring for how much of Home is read */
function Masthead({T,homeItems}){
  const d=new Date();
  const date=d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});
  const unread=homeItems.filter(a=>(a.progress||0)<0.97);
  const mins=unread.reduce((s,a)=>s+leftMin(a),0);
  const tot=homeItems.length,done=tot-unread.length,pct=tot?done/tot:0;
  const R=19,C=2*Math.PI*R;
  return h('div',{className:'rt-rise',style:{display:'flex',alignItems:'flex-end',gap:14,padding:'6px 20px 16px'}},
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{display:'flex',alignItems:'center',gap:7,fontSize:11,fontWeight:750,letterSpacing:'.13em',textTransform:'uppercase',color:T.sub}},
        h('span',{style:{width:6,height:6,borderRadius:3,background:T.accent,boxShadow:'0 0 0 3px '+hexA(T.accent,.18)}}),date),
      h('div',{style:{fontFamily:SERIF,fontSize:34,fontWeight:700,lineHeight:1.08,letterSpacing:'-.012em',color:T.fg,marginTop:7}},greeting()),
      h('div',{style:{fontSize:14,color:T.meta,marginTop:6,lineHeight:1.35}},
        unread.length?[h('b',{key:'n',style:{color:T.fg,fontWeight:650}},unread.length+' unread'),mins>=1?' · about '+fmtMins(mins)+' of reading':'']:'You’re all caught up. Lovely.')),
    tot?h('div',{role:'img','aria-label':done+' of '+tot+' read',title:done+' of '+tot+' read',style:{position:'relative',width:50,height:50,flexShrink:0}},
      h('svg',{width:50,height:50,viewBox:'0 0 50 50',style:{transform:'rotate(-90deg)'}},
        h('circle',{cx:25,cy:25,r:R,fill:'none',stroke:T.hair,strokeWidth:4}),
        h('circle',{cx:25,cy:25,r:R,fill:'none',stroke:T.accent,strokeWidth:4,strokeLinecap:'round',strokeDasharray:C,strokeDashoffset:C*(1-pct),style:{transition:'stroke-dashoffset 900ms var(--glide)'}})),
      h('div',{style:{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',lineHeight:1}},
        h('span',{style:{fontSize:13,fontWeight:800,color:T.fg,letterSpacing:'-.02em'}},Math.round(pct*100)+'%'),
        h('span',{style:{fontSize:8,fontWeight:700,letterSpacing:'.08em',color:T.sub,marginTop:2}},'READ'))):null);
}

/* the newest story, full-bleed: picture, a soft scrim, and the headline set in display serif over it */
function Hero({T,a,onOpen}){
  const prog=a.progress||0;
  const chip=a.isVideo?'Video':prog>0.01&&prog<0.97?'Continue · '+Math.round(prog*100)+'%':'Latest';
  const meta2=[a.isVideo?'':(a.readMin?a.readMin+' min read':''),ago(a.addedAt)].filter(Boolean).join(' · ');
  return h('div',{role:'button',tabIndex:0,onClick:()=>onOpen(a.id),onKeyDown:e=>{if(e.key==='Enter')onOpen(a.id)},'aria-label':a.title||'Untitled',className:'act98 rt-rise',style:{margin:'2px 16px 26px',cursor:'pointer'}},
    h(Cover,{a,radius:26,isz:130,style:{aspectRatio:'4 / 3.55',maxHeight:470,width:'100%',boxShadow:'0 24px 48px -22px rgba(0,0,0,.55), 0 2px 6px rgba(0,0,0,.08)'}},
      h('div',{style:{position:'absolute',inset:0,background:'linear-gradient(to top,rgba(0,0,0,.86) 0%,rgba(0,0,0,.55) 34%,rgba(0,0,0,.08) 62%,rgba(0,0,0,0) 78%)'}}),
      h('span',{style:{position:'absolute',left:14,top:14,display:'inline-flex',alignItems:'center',gap:7,padding:'6px 11px 6px 9px',borderRadius:skR(14),background:'rgba(255,255,255,.18)',backdropFilter:'blur(14px) saturate(160%)',WebkitBackdropFilter:'blur(14px) saturate(160%)',border:'0.5px solid rgba(255,255,255,.35)',color:'#fff',fontSize:11.5,fontWeight:700,letterSpacing:'.02em'}},
        h('span',{style:{width:7,height:7,borderRadius:4,background:a.isVideo?'#ff4d4d':'#7cf0b4',boxShadow:'0 0 10px '+(a.isVideo?'#ff4d4d':'#7cf0b4')}}),chip),
      a.isVideo?h('div',{style:{position:'absolute',right:16,top:14}},playBadge(42)):null,
      h('div',{style:{position:'absolute',left:0,right:0,bottom:0,padding:'0 20px 20px',color:'#fff'}},
        (a.source||a.author)?h('div',{style:{fontSize:11,fontWeight:750,letterSpacing:'.14em',textTransform:'uppercase',color:'rgba(255,255,255,.78)',marginBottom:8,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},a.source||a.author):null,
        h('div',{style:Object.assign({fontFamily:SERIF,fontSize:27,fontWeight:700,lineHeight:1.14,letterSpacing:'-.01em',textShadow:'0 1px 18px rgba(0,0,0,.25)'},clampL(3))},a.title||'Untitled'),
        meta2?h('div',{style:{fontSize:12.5,color:'rgba(255,255,255,.72)',marginTop:10,fontWeight:500}},meta2):null),
      prog>0.01&&prog<0.97?h('div',{style:{position:'absolute',left:0,right:0,bottom:0,height:3,background:'rgba(255,255,255,.18)'}},h('div',{style:{height:'100%',width:(prog*100)+'%',background:'#fff'}})):null),
    a.excerpt?h('div',{style:Object.assign({fontSize:14.5,lineHeight:1.5,color:T.meta,margin:'14px 4px 0'},clampL(2))},a.excerpt):null);
}

/* pick up where you left off */
function Continue({T,a,onOpen}){
  const prog=a.progress||0,lm=leftMin(a);
  return h('div',{role:'button',tabIndex:0,onClick:()=>onOpen(a.id),onKeyDown:e=>{if(e.key==='Enter')onOpen(a.id)},className:'act98 rt-rise',
    style:{margin:'0 16px 28px',padding:10,borderRadius:skR(22),background:T.card,display:'flex',alignItems:'center',gap:13,cursor:'pointer',boxShadow:'inset 0 0 0 1px '+hexA(T.fg,.04)}},
    h(Cover,{a,radius:15,isz:28,style:{width:58,height:58,flexShrink:0}}),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{fontSize:10.5,fontWeight:750,letterSpacing:'.12em',textTransform:'uppercase',color:T.accent}},'Continue reading'),
      h('div',{style:{fontSize:15,fontWeight:650,color:T.fg,marginTop:3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',letterSpacing:'-.005em'}},a.title||'Untitled'),
      h('div',{style:{display:'flex',alignItems:'center',gap:9,marginTop:7}},
        h('div',{style:{flex:1,height:4,borderRadius:2,background:T.hair,overflow:'hidden'}},h('div',{style:{height:'100%',width:(prog*100)+'%',borderRadius:2,background:T.accent}})),
        h('span',{style:{fontSize:11.5,fontWeight:650,color:T.sub,whiteSpace:'nowrap'}},Math.round(prog*100)+'%'+(lm?' · '+lm+' min left':'')))),
    h('span',{style:{width:36,height:36,borderRadius:skR(18),background:T.fg,color:T.bg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,marginRight:4}},a.isVideo?Icons.play(15,true):Icons.chevR(16)));
}

function ForYou({T,items,onOpen}){
  if(!items.length)return null;
  return h('div',{style:{marginBottom:22}},
    secTitle(T,'For you',null,'Picked from your unread'),
    h('div',{className:'sx',style:{display:'flex',gap:14,overflowX:'auto',padding:'2px 20px 8px',scrollSnapType:'x mandatory',scrollPaddingLeft:20}},
      items.map((a,i)=>h('div',{key:a.id,role:'button',tabIndex:0,onClick:()=>onOpen(a.id),onKeyDown:e=>{if(e.key==='Enter')onOpen(a.id)},className:'act98 rt-rise',
        style:{animationDelay:i*55+'ms',flexShrink:0,width:'66%',maxWidth:270,scrollSnapAlign:'start',cursor:'pointer'}},
        h(Cover,{a,radius:20,isz:76,style:{aspectRatio:'4 / 3',width:'100%',boxShadow:'0 14px 30px -18px rgba(0,0,0,.5)'}},
          a.isVideo?h('div',{style:{position:'absolute',left:10,bottom:10}},playBadge(32)):null,
          leftMin(a)?h('span',{style:{position:'absolute',right:10,bottom:10,padding:'4px 8px',borderRadius:skR(10),background:'rgba(0,0,0,.45)',backdropFilter:'blur(10px)',WebkitBackdropFilter:'blur(10px)',color:'#fff',fontSize:11,fontWeight:700}},leftMin(a)+' min'):null),
        h('div',{style:{padding:'12px 4px 0'}},
          (a.source||a.author)?h('div',{style:{fontSize:10.5,fontWeight:750,letterSpacing:'.12em',textTransform:'uppercase',color:T.sub,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},a.source||a.author):null,
          h('div',{style:Object.assign({fontSize:16,fontWeight:700,lineHeight:1.3,letterSpacing:'-.01em',color:T.fg,marginTop:5},clampL(3))},a.title||'Untitled'),
          h('div',{style:{fontSize:12,color:T.sub,marginTop:6}},ago(a.addedAt)))))));
}

/* section header: a small eyebrow over a display-serif title, with an optional count on the right */
const secTitle=(T,t,n,eyebrow)=>h('div',{style:{display:'flex',alignItems:'flex-end',gap:10,padding:'4px 20px 14px'}},
  h('div',{style:{flex:1,minWidth:0}},
    eyebrow?h('div',{style:{fontSize:10.5,fontWeight:750,letterSpacing:'.13em',textTransform:'uppercase',color:T.sub,marginBottom:4}},eyebrow):null,
    h('div',{style:{fontFamily:SERIF,fontSize:23,fontWeight:700,letterSpacing:'-.01em',lineHeight:1.15,color:T.fg,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},t)),
  n!=null?h('div',{style:{fontSize:12,color:T.sub,fontWeight:650,padding:'4px 10px',borderRadius:skR(11),background:T.card,flexShrink:0}},n):null);

/* the whole Home body. list: the filtered library (All); homeItems: everything on Home (for tags);
   renderRows(items): the app's own rows (swipe, long-press, select); editorial: the editions shelf element */
/* widget: the Trending widget (trend-widget.js); widgetPos: top (above the tabs, on every tab) · hero · foryou · bottom (on All) */
function HomeTopics({T,list,homeItems,renderRows,editorial,editorialCount,filterBtn,onOpen,onTopicSearch,plain,labels,onSaveLabel,onDeleteLabel,onReorderLabels,widget,widgetPos}){
  const wAt=k=>widget&&(widgetPos||'top')===k?widget:null;
  const [tab,setTabS]=useState(loadTab);
  const setTab=v=>{setTabS(v);saveTab(v)};
  const tags=useMemo(()=>labelList(homeItems,labels),[homeItems,labels]);
  const [mgr,setMgr]=useState(false);const [ed,setEd]=useState(null); // ed: {name} (name '' = new)
  const move=(n,d)=>{const names=tags.map(t=>t[0]);const i=names.indexOf(n),j=i+d;if(i<0||j<0||j>=names.length)return;[names[i],names[j]]=[names[j],names[i]];onReorderLabels&&onReorderLabels(names)};
  const cur=tab==='all'||tab==='editorial'||tags.some(t=>t[0]===tab)?tab:'all';
  const prevRef=useRef(cur);const order=['all'].concat(tags.map(t=>t[0]),['editorial']);
  const dir=order.indexOf(cur)>=order.indexOf(prevRef.current)?'R':'L';
  useEffect(()=>{prevRef.current=cur},[cur]);
  const round={flexShrink:0,width:34,height:34,borderRadius:skR(17),display:'flex',alignItems:'center',justifyContent:'center',background:'transparent',boxShadow:'inset 0 0 0 1px '+T.hair};
  const tabsRow=h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'2px 16px 18px'}},
    onTopicSearch?h('button',{onClick:onTopicSearch,'aria-label':'Search topics',className:'act90',style:Object.assign({},round,{color:T.fg})},Icons.search(15)):null,
    h('div',{className:'sx',style:{flex:1,minWidth:0,display:'flex',gap:7,overflowX:'auto',padding:'4px 2px 12px',margin:'-4px 0 -12px',WebkitMaskImage:'linear-gradient(to right,#000 calc(100% - 22px),transparent)',maskImage:'linear-gradient(to right,#000 calc(100% - 22px),transparent)'}},
      h(Pill,{T,label:'All',on:cur==='all',onClick:()=>setTab('all')}),
      tags.map(([t,n])=>h(LabelPill,{key:t,T,name:t,n,labels,on:cur===t,onClick:()=>setTab(t),onLongPress:onSaveLabel?()=>setEd({name:t}):null})),
      editorial?h(Pill,{T,label:'Editorial',n:editorialCount||null,on:cur==='editorial',onClick:()=>setTab('editorial'),icon:h('span',{style:{fontSize:15,lineHeight:1}},'📰')}):null,
      onSaveLabel?h('button',{onClick:()=>setMgr(true),'aria-label':'Edit labels',className:'act90',style:Object.assign({},round,{color:T.accent})},Icons.pencil(14)):null,h('span',{style:{flexShrink:0,width:14}})),
    filterBtn||null);
  let content;
  if(cur==='editorial')content=editorialCount?h('div',null,editorial)
    :h('div',{style:{padding:'40px 28px',textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.55}},
      h('div',{style:{fontSize:17,fontWeight:750,color:T.fg,marginBottom:6}},'No editorials yet'),
      'Open a saved video → Transcript → Read as newspaper, and its edition lands here. Daily and weekly papers show up here too.');
  else if(cur!=='all'){
    const items=homeItems.filter(a=>(a.tags||[]).includes(cur)).sort((a,b)=>(b.addedAt||0)-(a.addedAt||0));
    content=h('div',null,secTitle(T,labelLook(cur,labels).emoji+' '+cur,items.length+' saved','Topic'),items.length?renderRows(items,true):h('div',{style:{padding:'20px 16px',color:T.sub,fontSize:14}},'Nothing tagged '+cur+' yet.'));
  }else if(plain||list.length<3){content=h('div',null,renderRows(list,false),wAt('hero'),wAt('foryou'),wAt('bottom'))}
  else{
    const hero=list.find(a=>a.image)||list[0];
    const rest0=list.filter(a=>a!==hero);
    const cont=rest0.filter(a=>(a.progress||0)>0.01&&(a.progress||0)<0.97).sort((x,y)=>(y.lastOpened||y.addedAt||0)-(x.lastOpened||x.addedAt||0))[0]||null;
    const fy=rest0.filter(a=>a!==cont&&(a.progress||0)<0.97).slice(0,6);
    const shown=new Set([hero,cont].concat(fy));
    const later=list.filter(a=>!shown.has(a));
    content=h('div',null,
      h(Hero,{T,a:hero,onOpen}),
      wAt('hero'),
      cont?h(Continue,{T,a:cont,onOpen}):null,
      h(ForYou,{T,items:fy,onOpen}),
      wAt('foryou'),
      later.length?secTitle(T,'Latest',later.length+' saved','Your library'):null,
      later.length?renderRows(later,false):null,
      wAt('bottom'));
  }
  const countOf=n=>(tags.find(t=>t[0]===n)||[0,0])[1];
  return h('div',null,plain?null:h(Masthead,{T,homeItems}),wAt('top'),tabsRow,h('div',{key:'ht-'+cur,className:'rt-tab'+dir},content),
    mgr&&!ed?h(LabelsSheet,{T,list:tags,labels,onClose:()=>setMgr(false),onMove:move,onEdit:n=>setEd({name:n}),onNew:()=>setEd({name:''})}):null,
    ed?h(LabelEditor,{T,name:ed.name,labels,count:countOf(ed.name),taken:tags.map(t=>t[0]),onClose:()=>setEd(null),
      onSave:(old,nn,meta)=>{onSaveLabel(old,nn,meta);if(old&&cur===old)setTab(nn);setEd(null)},
      onDelete:n=>{onDeleteLabel(n);if(cur===n)setTab('all');setEd(null)}}):null);
}

/* after saving a video: which topic? (tap one, make a new one, or skip) */
function TagAsk({T,a,tags,labels,onPick,onSkip}){
  const [nt,setNt]=useState('');
  const pick=t=>{const v=String(t||'').trim();if(v)onPick(v)};
  return h(Sheet,{portal:true,T,title:'Tag this video',onClose:onSkip,z:90},
    h('div',{style:{padding:'0 18px calc(18px + env(safe-area-inset-bottom))'}},
      h('div',{style:{display:'flex',gap:12,alignItems:'center',marginBottom:14}},
        a.image?h('img',{src:a.image,alt:'',referrerPolicy:'no-referrer',style:{width:72,height:42,borderRadius:skR(8),objectFit:'cover',flexShrink:0}}):null,
        h('div',{style:{fontSize:14,fontWeight:600,color:T.fg,lineHeight:1.35,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title||'Video')),
      tags.length?h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginBottom:14}},
        tags.map(([t,n])=>h(LabelPill,{key:t,T,name:t,n,labels,on:false,onClick:()=>pick(t)}))):
        h('div',{style:{fontSize:13,color:T.sub,marginBottom:12,lineHeight:1.5}},'Each tag becomes a tab on Home (Technology, Business, Health…).'),
      h('div',{style:{display:'flex',gap:8}},
        h('input',{value:nt,onChange:e=>setNt(e.target.value),onKeyDown:e=>{if(e.key==='Enter')pick(nt)},placeholder:'New tag',autoCapitalize:'words',enterKeyHint:'done',
          style:{flex:1,minWidth:0,padding:'11px 13px',borderRadius:skR(12),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15}}),
        h('button',{onClick:()=>pick(nt),disabled:!nt.trim(),className:'act95',style:{padding:'0 16px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:700,opacity:nt.trim()?1:.4}},'Add')),
      h('button',{onClick:onSkip,className:'act95',style:{display:'block',margin:'14px auto 0',fontSize:14,color:T.sub,fontWeight:600}},'Skip')));
}

window.InstaHome={HomeTopics,Masthead,TagAsk,tagCounts,labelList,labelLook};
})();
