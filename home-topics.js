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
    style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:36,padding:'0 14px 0 11px',borderRadius:18,fontSize:14,fontWeight:on?750:650,whiteSpace:'nowrap',
      background:on?c.solid:c.soft,color:on?'#fff':c.fg,boxShadow:on?'0 4px 14px '+hexA(c.solid,.35):'none',
      transition:'background 240ms ease,color 240ms ease,box-shadow 240ms ease,transform 320ms var(--spring)',WebkitTouchCallout:'none',userSelect:'none'}},
    lp?{onTouchStart:lp.onTouchStart,onTouchMove:lp.onTouchMove,onTouchEnd:lp.onTouchEnd,onMouseDown:lp.onMouseDown,onMouseUp:lp.onMouseUp,onMouseLeave:lp.onMouseLeave,onContextMenu:e=>{e.preventDefault();onLongPress()}}:{}),
    h('span',{style:{fontSize:15,lineHeight:1}},lk.emoji),name,n?h('span',{style:{fontSize:11.5,fontWeight:700,opacity:on?.8:.6}},n):null);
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
        h('div',{style:{width:58,height:58,borderRadius:18,display:'flex',alignItems:'center',justifyContent:'center',fontSize:30,background:c.soft,flexShrink:0}},showEm),
        h('input',{value:nm,onChange:e=>setNm(e.target.value),placeholder:'Label name (e.g. Technology)',autoFocus:!name,autoCapitalize:'words',
          style:{flex:1,minWidth:0,padding:'13px 14px',borderRadius:14,border:'1px solid '+(dup?T.danger:T.hair),background:T.search,color:T.fg,fontSize:16,fontWeight:650}})),
      dup?h('div',{style:{fontSize:12.5,color:T.danger,marginTop:6}},'You already have a label called '+clean+'.'):null,
      lbl('Symbol'),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(8,1fr)',gap:6}},
        EMOJIS.map(x=>h('button',{key:x,onClick:()=>setEm(x),className:'act90','aria-pressed':showEm===x,
          style:{height:40,borderRadius:12,fontSize:21,display:'flex',alignItems:'center',justifyContent:'center',background:showEm===x?c.soft:'transparent',boxShadow:showEm===x?'0 0 0 2px '+c.fg+' inset':'none'}},x))),
      lbl('Colour'),
      h('div',{style:{display:'flex',gap:12,flexWrap:'wrap'}},PALETTE.map((p,i)=>{const t2=tone(T,i);return h('button',{key:i,onClick:()=>setCi(i),'aria-label':'Colour '+(i+1),'aria-pressed':ci===i,className:'act90',
        style:{width:32,height:32,borderRadius:16,background:t2.solid,boxShadow:ci===i?'0 0 0 2.5px '+T.sheet+',0 0 0 5px '+t2.solid:'none',transition:'box-shadow 200ms ease'}})})),
      h('div',{style:{display:'flex',gap:8,marginTop:20}},
        name?h('button',{onClick:()=>setAsk(true),className:'act95',style:{flex:1,padding:'13px',borderRadius:14,background:hexA(T.danger,.1),color:T.danger,fontSize:15,fontWeight:700}},'Delete'):null,
        h('button',{onClick:()=>{if(!clean||dup)return;onSave(name||null,clean,{emoji:em||null,color:ci})},disabled:!clean||dup,className:'act95',
          style:{flex:1,padding:'13px',borderRadius:14,background:T.fg,color:T.bg,fontSize:15,fontWeight:700,opacity:!clean||dup?.4:1}},name?'Save':'Add label')),
      ask?h('div',{style:{marginTop:12,padding:'12px 14px',borderRadius:14,background:hexA(T.danger,.08),fontSize:13.5,color:T.fg,lineHeight:1.5}},
        'Delete “'+name+'”? '+(count?count+' item'+(count===1?'':'s')+' keep everything; they just lose this label.':'Nothing uses it yet.'),
        h('div',{style:{display:'flex',gap:8,marginTop:10}},
          h('button',{onClick:()=>setAsk(false),className:'act95',style:{flex:1,padding:'10px',borderRadius:12,background:T.card,color:T.fg,fontWeight:650}},'Keep'),
          h('button',{onClick:()=>onDelete(name),className:'act95',style:{flex:1,padding:'10px',borderRadius:12,background:T.danger,color:'#fff',fontWeight:700}},'Delete label'))):null));
}

/* every label: tap to edit, ↑ ↓ to reorder, + New label */
function LabelsSheet({T,list,labels,onEdit,onNew,onMove,onClose}){
  return h(Sheet,{portal:true,T,title:'Labels',onClose,z:94,maxH:'88%'},
    h('div',{style:{padding:'0 16px calc(18px + env(safe-area-inset-bottom))'}},
      list.length?null:h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5,padding:'4px 4px 10px'}},'Labels become tabs on Home. Videos you save ask for one.'),
      list.map(([n,c],i)=>{const lk=labelLook(n,labels),t=tone(T,lk.color);
        return h('div',{key:n,className:'rt-sheet-row',style:{display:'flex',alignItems:'center',gap:12,padding:'9px 4px',borderTop:i?'1px solid '+T.hair:'none'}},
          h('button',{onClick:()=>onEdit(n),className:'act98',style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:12,textAlign:'left',color:T.fg}},
            h('span',{style:{width:42,height:42,borderRadius:13,background:t.soft,display:'flex',alignItems:'center',justifyContent:'center',fontSize:21,flexShrink:0}},lk.emoji),
            h('span',{style:{minWidth:0}},h('span',{style:{display:'block',fontSize:15.5,fontWeight:650,color:t.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},n),
              h('span',{style:{display:'block',fontSize:12.5,color:T.sub}},c?c+' saved':'Empty'))),
          h('button',{onClick:()=>onMove(n,-1),disabled:i===0,'aria-label':'Move '+n+' up',className:'act90',style:{width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub,opacity:i===0?.3:1,transform:'rotate(-90deg)'}},Icons.chevR(15)),
          h('button',{onClick:()=>onMove(n,1),disabled:i===list.length-1,'aria-label':'Move '+n+' down',className:'act90',style:{width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub,opacity:i===list.length-1?.3:1,transform:'rotate(90deg)'}},Icons.chevR(15)),
          h('button',{onClick:()=>onEdit(n),'aria-label':'Edit '+n,className:'act90',style:{width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',color:T.accent}},Icons.pencil(16)))}),
      h('button',{onClick:onNew,className:'act98',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:8,width:'100%',marginTop:12,padding:'13px',borderRadius:14,border:'1.5px dashed '+T.hair,color:T.accent,fontSize:15,fontWeight:700}},Icons.plus(17),'New label')));
}

function Pill({T,label,n,on,onClick,icon}){
  return h('button',{onClick,'aria-pressed':on,className:'act95',
    style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:36,padding:'0 15px',borderRadius:18,fontSize:14,fontWeight:on?700:600,whiteSpace:'nowrap',
      background:on?T.fg:T.card,color:on?T.bg:T.fg,transition:'background 220ms ease,color 220ms ease,transform 320ms var(--spring)'}},
    icon||null,label,n!=null?h('span',{style:{fontSize:11.5,fontWeight:700,opacity:.55}},n):null);
}

function Hero({T,a,onOpen}){
  return h('div',{role:'button',tabIndex:0,onClick:()=>onOpen(a.id),className:'act98 rt-rise',style:{margin:'4px 16px 22px',cursor:'pointer'}},
    h('div',{style:{position:'relative',borderRadius:22,overflow:'hidden',background:T.thumbBg,aspectRatio:'16 / 10'}},
      a.image?h('img',{src:a.image,alt:'',loading:'eager',referrerPolicy:'no-referrer',onError:e=>{e.target.style.display='none'},style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}):null,
      h('span',{style:{position:'absolute',left:12,bottom:12,display:'inline-flex',alignItems:'center',gap:6,padding:'6px 12px',borderRadius:16,background:'#2b4cff',color:'#fff',fontSize:12.5,fontWeight:700}},
        h('span',{style:{width:8,height:8,borderRadius:4,background:'#fff',boxShadow:'0 0 0 3px rgba(255,255,255,.35)'}}),
        a.isVideo?'Video':(a.progress||0)>0?'Continue':'New')),
    h('div',{style:{fontSize:23,fontWeight:850,lineHeight:1.2,letterSpacing:'-.02em',color:T.fg,marginTop:14,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title||'Untitled'),
    a.excerpt?h('div',{style:{fontSize:14.5,lineHeight:1.45,color:T.meta,marginTop:7,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.excerpt):null,
    h('div',{style:{fontSize:12.5,color:T.sub,marginTop:8}},meta(a)));
}

function ForYou({T,items,onOpen}){
  if(!items.length)return null;
  return h('div',{style:{marginBottom:18}},
    h('div',{style:{display:'flex',alignItems:'baseline',padding:'0 16px 10px'}},
      h('div',{style:{flex:1,fontSize:19,fontWeight:850,letterSpacing:'-.015em',color:T.fg}},'For you')),
    h('div',{className:'sx',style:{display:'flex',gap:12,overflowX:'auto',padding:'0 16px 4px',scrollSnapType:'x mandatory',scrollPaddingLeft:16}},
      items.map((a,i)=>h('div',{key:a.id,role:'button',tabIndex:0,onClick:()=>onOpen(a.id),className:'act98 rt-rise',
        style:{animationDelay:i*50+'ms',flexShrink:0,width:'78%',maxWidth:320,scrollSnapAlign:'start',borderRadius:20,background:T.card,padding:'16px 16px 14px',cursor:'pointer',display:'flex',flexDirection:'column',gap:8}},
        h('div',{style:{display:'flex',gap:12}},
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:16.5,fontWeight:750,lineHeight:1.28,color:T.fg,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title||'Untitled')),
          a.image?h('img',{src:a.image,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.target.style.display='none'},style:{width:64,height:64,borderRadius:14,objectFit:'cover',flexShrink:0}}):null),
        a.excerpt?h('div',{style:{fontSize:13,lineHeight:1.42,color:T.meta,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.excerpt):null,
        h('div',{style:{fontSize:12,color:T.sub,marginTop:'auto'}},meta(a))))));
}

const secTitle=(T,t,n)=>h('div',{style:{display:'flex',alignItems:'baseline',gap:8,padding:'6px 16px 8px'}},
  h('div',{style:{fontSize:19,fontWeight:850,letterSpacing:'-.015em',color:T.fg}},t),
  n!=null?h('div',{style:{fontSize:12.5,color:T.sub,fontWeight:600}},n):null);

/* the whole Home body. list: the filtered library (All); homeItems: everything on Home (for tags);
   renderRows(items): the app's own rows (swipe, long-press, select); editorial: the editions shelf element */
function HomeTopics({T,list,homeItems,renderRows,editorial,editorialCount,filterBtn,onOpen,onTopicSearch,plain,labels,onSaveLabel,onDeleteLabel,onReorderLabels}){
  const [tab,setTabS]=useState(loadTab);
  const setTab=v=>{setTabS(v);saveTab(v)};
  const tags=useMemo(()=>labelList(homeItems,labels),[homeItems,labels]);
  const [mgr,setMgr]=useState(false);const [ed,setEd]=useState(null); // ed: {name} (name '' = new)
  const move=(n,d)=>{const names=tags.map(t=>t[0]);const i=names.indexOf(n),j=i+d;if(i<0||j<0||j>=names.length)return;[names[i],names[j]]=[names[j],names[i]];onReorderLabels&&onReorderLabels(names)};
  const cur=tab==='all'||tab==='editorial'||tags.some(t=>t[0]===tab)?tab:'all';
  const prevRef=useRef(cur);const order=['all'].concat(tags.map(t=>t[0]),['editorial']);
  const dir=order.indexOf(cur)>=order.indexOf(prevRef.current)?'R':'L';
  useEffect(()=>{prevRef.current=cur},[cur]);
  const tabsRow=h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'6px 16px 12px'}},
    onTopicSearch?h('button',{onClick:onTopicSearch,'aria-label':'Search topics',className:'act90',style:{flexShrink:0,width:36,height:36,borderRadius:18,display:'flex',alignItems:'center',justifyContent:'center',background:T.card,color:T.fg}},Icons.search(16)):null,
    h('div',{className:'sx',style:{flex:1,minWidth:0,display:'flex',gap:8,overflowX:'auto'}},
      h(Pill,{T,label:'All',on:cur==='all',onClick:()=>setTab('all')}),
      tags.map(([t,n])=>h(LabelPill,{key:t,T,name:t,n,labels,on:cur===t,onClick:()=>setTab(t),onLongPress:onSaveLabel?()=>setEd({name:t}):null})),
      editorial?h(Pill,{T,label:'Editorial',n:editorialCount||null,on:cur==='editorial',onClick:()=>setTab('editorial'),icon:h('span',{style:{fontSize:15,lineHeight:1}},'📰')}):null,
      onSaveLabel?h('button',{onClick:()=>setMgr(true),'aria-label':'Edit labels',className:'act90',style:{flexShrink:0,width:36,height:36,borderRadius:18,display:'flex',alignItems:'center',justifyContent:'center',background:T.card,color:T.accent}},Icons.pencil(15)):null),
    filterBtn||null);
  let content;
  if(cur==='editorial')content=editorialCount?h('div',null,editorial)
    :h('div',{style:{padding:'40px 28px',textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.55}},
      h('div',{style:{fontSize:17,fontWeight:750,color:T.fg,marginBottom:6}},'No editorials yet'),
      'Open a saved video → Transcript → Read as newspaper, and its edition lands here. Daily and weekly papers show up here too.');
  else if(cur!=='all'){
    const items=homeItems.filter(a=>(a.tags||[]).includes(cur)).sort((a,b)=>(b.addedAt||0)-(a.addedAt||0));
    content=h('div',null,secTitle(T,labelLook(cur,labels).emoji+' '+cur,items.length+' saved'),items.length?renderRows(items,true):h('div',{style:{padding:'20px 16px',color:T.sub,fontSize:14}},'Nothing tagged '+cur+' yet.'));
  }else if(plain||list.length<3){content=renderRows(list,false)}
  else{
    const hero=list.find(a=>a.image)||list[0];
    const rest0=list.filter(a=>a!==hero);
    const fy=rest0.filter(a=>(a.progress||0)<0.97).slice(0,6);
    const shown=new Set([hero].concat(fy));
    content=h('div',null,
      h(Hero,{T,a:hero,onOpen}),
      h(ForYou,{T,items:fy,onOpen}),
      secTitle(T,'Latest'),
      renderRows(list.filter(a=>!shown.has(a)),false));
  }
  const countOf=n=>(tags.find(t=>t[0]===n)||[0,0])[1];
  return h('div',null,tabsRow,h('div',{key:'ht-'+cur,className:'rt-tab'+dir},content),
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
        a.image?h('img',{src:a.image,alt:'',referrerPolicy:'no-referrer',style:{width:72,height:42,borderRadius:8,objectFit:'cover',flexShrink:0}}):null,
        h('div',{style:{fontSize:14,fontWeight:600,color:T.fg,lineHeight:1.35,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title||'Video')),
      tags.length?h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginBottom:14}},
        tags.map(([t,n])=>h(LabelPill,{key:t,T,name:t,n,labels,on:false,onClick:()=>pick(t)}))):
        h('div',{style:{fontSize:13,color:T.sub,marginBottom:12,lineHeight:1.5}},'Each tag becomes a tab on Home (Technology, Business, Health…).'),
      h('div',{style:{display:'flex',gap:8}},
        h('input',{value:nt,onChange:e=>setNt(e.target.value),onKeyDown:e=>{if(e.key==='Enter')pick(nt)},placeholder:'New tag',autoCapitalize:'words',enterKeyHint:'done',
          style:{flex:1,minWidth:0,padding:'11px 13px',borderRadius:12,border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15}}),
        h('button',{onClick:()=>pick(nt),disabled:!nt.trim(),className:'act95',style:{padding:'0 16px',borderRadius:12,background:T.fg,color:T.bg,fontSize:14.5,fontWeight:700,opacity:nt.trim()?1:.4}},'Add')),
      h('button',{onClick:onSkip,className:'act95',style:{display:'block',margin:'14px auto 0',fontSize:14,color:T.sub,fontWeight:600}},'Skip')));
}

window.InstaHome={HomeTopics,TagAsk,tagCounts,labelList,labelLook};
})();
