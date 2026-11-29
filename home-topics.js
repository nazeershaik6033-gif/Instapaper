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
function HomeTopics({T,list,homeItems,renderRows,editorial,editorialCount,filterBtn,onOpen,onTopicSearch,plain}){
  const [tab,setTabS]=useState(loadTab);
  const setTab=v=>{setTabS(v);saveTab(v);try{window.scrollTo&&0}catch(e){}};
  const tags=useMemo(()=>tagCounts(homeItems),[homeItems]);
  const cur=tab==='all'||tab==='editorial'||tags.some(t=>t[0]===tab)?tab:'all';
  const prevRef=useRef(cur);const order=['all'].concat(tags.map(t=>t[0]),['editorial']);
  const dir=order.indexOf(cur)>=order.indexOf(prevRef.current)?'R':'L';
  useEffect(()=>{prevRef.current=cur},[cur]);
  const tabsRow=h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'6px 16px 12px'}},
    onTopicSearch?h('button',{onClick:onTopicSearch,'aria-label':'Search topics',className:'act90',style:{flexShrink:0,width:36,height:36,borderRadius:18,display:'flex',alignItems:'center',justifyContent:'center',background:T.card,color:T.fg}},Icons.search(16)):null,
    h('div',{className:'sx',style:{flex:1,minWidth:0,display:'flex',gap:8,overflowX:'auto'}},
      h(Pill,{T,label:'All',on:cur==='all',onClick:()=>setTab('all')}),
      tags.map(([t,n])=>h(Pill,{key:t,T,label:t,n,on:cur===t,onClick:()=>setTab(t)})),
      editorial?h(Pill,{T,label:'Editorial',n:editorialCount||null,on:cur==='editorial',onClick:()=>setTab('editorial'),icon:h('span',{style:{display:'flex',opacity:.8}},Icons.newspaper?Icons.newspaper(14):null)}):null),
    filterBtn||null);
  let content;
  if(cur==='editorial')content=editorialCount?h('div',null,editorial)
    :h('div',{style:{padding:'40px 28px',textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.55}},
      h('div',{style:{fontSize:17,fontWeight:750,color:T.fg,marginBottom:6}},'No editorials yet'),
      'Open a saved video → Transcript → Read as newspaper, and its edition lands here. Daily and weekly papers show up here too.');
  else if(cur!=='all'){
    const items=homeItems.filter(a=>(a.tags||[]).includes(cur)).sort((a,b)=>(b.addedAt||0)-(a.addedAt||0));
    content=h('div',null,secTitle(T,cur,items.length+' saved'),items.length?renderRows(items,true):h('div',{style:{padding:'20px 16px',color:T.sub,fontSize:14}},'Nothing tagged '+cur+' yet.'));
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
  return h('div',null,tabsRow,h('div',{key:'ht-'+cur,className:'rt-tab'+dir},content));
}

/* after saving a video: which topic? (tap one, make a new one, or skip) */
function TagAsk({T,a,tags,onPick,onSkip}){
  const [nt,setNt]=useState('');
  const pick=t=>{const v=String(t||'').trim();if(v)onPick(v)};
  return h(Sheet,{portal:true,T,title:'Tag this video',onClose:onSkip,z:90},
    h('div',{style:{padding:'0 18px calc(18px + env(safe-area-inset-bottom))'}},
      h('div',{style:{display:'flex',gap:12,alignItems:'center',marginBottom:14}},
        a.image?h('img',{src:a.image,alt:'',referrerPolicy:'no-referrer',style:{width:72,height:42,borderRadius:8,objectFit:'cover',flexShrink:0}}):null,
        h('div',{style:{fontSize:14,fontWeight:600,color:T.fg,lineHeight:1.35,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title||'Video')),
      tags.length?h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginBottom:14}},
        tags.map(([t,n])=>h('button',{key:t,onClick:()=>pick(t),className:'act95',style:{padding:'9px 14px',borderRadius:18,background:T.card,color:T.fg,fontSize:14,fontWeight:600}},t,h('span',{style:{fontSize:11.5,opacity:.5,marginLeft:6}},n)))):
        h('div',{style:{fontSize:13,color:T.sub,marginBottom:12,lineHeight:1.5}},'Each tag becomes a tab on Home (Technology, Business, Health…).'),
      h('div',{style:{display:'flex',gap:8}},
        h('input',{value:nt,onChange:e=>setNt(e.target.value),onKeyDown:e=>{if(e.key==='Enter')pick(nt)},placeholder:'New tag',autoCapitalize:'words',enterKeyHint:'done',
          style:{flex:1,minWidth:0,padding:'11px 13px',borderRadius:12,border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15}}),
        h('button',{onClick:()=>pick(nt),disabled:!nt.trim(),className:'act95',style:{padding:'0 16px',borderRadius:12,background:T.fg,color:T.bg,fontSize:14.5,fontWeight:700,opacity:nt.trim()?1:.4}},'Add')),
      h('button',{onClick:onSkip,className:'act95',style:{display:'block',margin:'14px auto 0',fontSize:14,color:T.sub,fontWeight:600}},'Skip')));
}

window.InstaHome={HomeTopics,TagAsk,tagCounts};
})();
