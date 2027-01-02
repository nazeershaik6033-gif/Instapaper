/* Evolve — Home › widgets
   Home is a stack of widgets you arrange. Hold one and it comes up under your finger, ready to drag (or tap Edit Home):
   - while you arrange, every widget is a small tile, so the whole Home fits on the screen however tall the widgets are
   - drag a tile (from ⠿ at once, from anywhere on it after a short hold), or tap ↑ ↓ to move it one place
   - tap a tile for its size, set-up (⚙), To top and Remove (with Undo)
   - + Add widget opens the gallery: 19 kinds, and you can add more than one of each
   Kinds: Watch (watch.js) · Front Page and All trending (front-page.js) · Newspaper (paper-shorts.js) · Trending (trend-widget.js) · Continue · Up next in a group · Headlines · Favorites · AI briefing · Today's paper ·
   Hot topics · Watch later · This week · Reading a book · From your highlights · Quick save · Saved this week.
   ⌃ in a widget's header minimises it to a slim bar with its name; tap the bar to open it again.
   The list lives in data.settings.homeWidgets: [{id, kind, size:'s'|'m'|'l', min, cfg:{}}].
   A Trending widget keeps its own settings in cfg (twCats, twShow…); with none set it uses the app-wide ones.
   Loaded after trend-widget.js and before app.js; app.js globals (h, Icons, Sheet, hexA, isDarkTheme, vibrate, AvatarPic,
   srcOf, ytIdOf, entryThumb, groupColor, fmtAgo, cleanEntryTitle, loadBriefCached) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useMemo,useRef,useContext}=React;
const HOUR=3600000,DAY=86400000;
const PINK='#ff4d7d';
const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
const vib=n=>{try{vibrate&&vibrate(n)}catch(e){}};
const ago=ms=>ms?(typeof fmtAgo==='function'?fmtAgo(ms):''):'';
const wid=()=>'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* [kind, name, what it shows, icon, colour, default size, top pick] */
const KINDS=[
  ['watch','Watch','Videos as big posters, on subjects you pick','play','#e0457b','m',1],
  ['front','Front Page','News from your papers and what’s trending, seven layouts','news','#c4161c','m',1],
  ['hot','All trending','Google, the papers, videos, Wikipedia and tech in one list','flame','#ff6b3d','m',1],
  ['epaper','E-paper','Today’s Eenadu e-paper: front page, edition, Read','paper','#1565c0','m',1],
  ['eenadu','Top stories','Today’s top stories from Eenadu, Business Standard and The Hindu','news','#4f8cff','m',1],
  ['trending','Trending in your feeds','Slides of what’s hot among the accounts you follow','flame',PINK,'l',1],
  ['continue','Continue','The article or video you were partway through','book','#3ddc97','m',1],
  ['upnext','Up next in a group','New posts from Daily Watch, Podcasts…','play','#4f8cff','m',1],
  ['news','Headlines','Top stories from your Brief','news','#ff9f0a','m',1],
  ['favorites','Favorites','Who posted today, with new rings','heart',PINK,'m',1],
  ['ai','AI briefing','A short summary of what’s trending','spark','#b79cff','m',1],
  ['paper','Today’s paper','Your daily newspaper, one tap','paper','#e5c07b','m',0],
  ['topics','Hot topics','What many of your accounts talk about','flame','#ff6b3d','m',0],
  ['later','Watch later','Saved videos you haven’t finished','clock','#64d2ff','m',0],
  ['stats','This week','Streak, opened and finished','chart','#3ddc97','m',0],
  ['book','Reading a book','Your current book and progress','bookOpen','#ff9f0a','m',0],
  ['quote','From your highlights','A saved highlight each day','quote','#e5c07b','m',0],
  ['quick','Quick save','Paste a link without opening +','link','#4f8cff','s',0],
  ['saved','Saved this week','What you added lately','bookmark','#ff9f0a','m',0]
];
const KIND=Object.fromEntries(KINDS.map(k=>[k[0],k]));

/* small stroke icons of our own (Icons from app.js where it has them) */
const P=d=>h('path',{d});
const SV=(s,...kids)=>h('svg',{width:s,height:s,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},...kids);
const IC={
  flame:s=>Icons.flame(s),heart:s=>Icons.heart(s,true),play:s=>Icons.play(s,true),bookmark:s=>Icons.bookmark(s),
  book:s=>SV(s,P('M5 4.5h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z'),P('M5 16.5a3 3 0 0 1 3-3h10')),
  bookOpen:s=>SV(s,P('M3.5 5.5c3-1 6-1 8.5 1 2.5-2 5.5-2 8.5-1v13c-3-1-6-1-8.5 1-2.5-2-5.5-2-8.5-1z'),P('M12 6.5v13')),
  news:s=>SV(s,P('M4 5h13v14H6a2 2 0 0 1-2-2z'),P('M17 9h3v8a2 2 0 0 1-2 2'),P('M7 8h7'),P('M7 12h7'),P('M7 16h4')),
  paper:s=>SV(s,P('M5 4h14v16H5z'),P('M8 8h8'),P('M8 12h8'),P('M8 16h5')),
  spark:s=>SV(s,P('M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z')),
  clock:s=>SV(s,P('M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z'),P('M12 8v4l3 2')),
  chart:s=>SV(s,P('M5 19V10'),P('M12 19V5'),P('M19 19v-7')),
  quote:s=>SV(s,P('M7 8h4v5H7z'),P('M7 13c0 3-1 4-3 5'),P('M14 8h4v5h-4z'),P('M14 13c0 3-1 4-3 5')),
  link:s=>SV(s,P('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1'),P('M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1')),
  grip:s=>SV(s,P('M9 6h.01'),P('M15 6h.01'),P('M9 12h.01'),P('M15 12h.01'),P('M9 18h.01'),P('M15 18h.01'))
};
const icon=(k,s)=>(IC[k]||IC.spark)(s);

/* ---------- minimise ---------- */
/* each widget on Home gets {name, fn} here; its header shows MinBtn, which is nothing anywhere else */
const MinCtx=React.createContext(null);
function MinBtn({style}){const m=useContext(MinCtx);if(!m)return null;
  return h('button',{onClick:e=>{e.stopPropagation();vib(6);m.fn()},'aria-label':'Minimise '+m.name,'aria-expanded':true,title:'Minimise',className:'act90',
    style:Object.assign({width:36,height:44,padding:0,margin:'-7px -8px -7px 0',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',color:'inherit',background:'transparent',opacity:.6},style)},SV(19,P('M6 15l6-6 6 6')))}
function MinBar({T,name,ic,col,onOpen,style}){
  return h('button',{onClick:()=>{vib(6);onOpen()},'aria-label':'Open '+name,'aria-expanded':false,className:'act98',
      style:Object.assign({display:'flex',alignItems:'center',gap:11,width:'calc(100% - 32px)',height:54,margin:'0 16px 14px',padding:'0 14px 0 12px',textAlign:'left',background:T.card,color:T.fg,borderRadius:skR(20)},style)},
    h('span',{style:{width:30,height:30,borderRadius:skR(10),flexShrink:0,background:A(col,.18),color:col,display:'flex',alignItems:'center',justifyContent:'center'}},icon(ic,16)),
    h('span',{style:{flex:1,minWidth:0,fontSize:15,fontWeight:750,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},name),
    h('span',{'aria-hidden':true,style:{display:'flex',opacity:.6}},SV(19,P('M6 9l6 6 6-6'))));
}

/* ---------- pieces every widget uses ---------- */
function Card({T,k,title,sub,right,onHead,children,pad}){
  const kind=KIND[k]||KINDS[0],col=kind[4];
  return h('section',{'aria-label':title||kind[1],style:{margin:'0 16px 14px',background:T.card,borderRadius:skR(22),padding:pad||'13px 14px 14px',position:'relative'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:9,marginBottom:10}},
      h('span',{style:{width:28,height:28,borderRadius:skR(14),flexShrink:0,background:A(col,.18),color:col,display:'flex',alignItems:'center',justifyContent:'center'}},icon(kind[3],15)),
      h('button',{onClick:onHead||undefined,disabled:!onHead,className:onHead?'act98':undefined,style:{flex:1,minWidth:0,textAlign:'left',color:T.fg,padding:0,background:'transparent'}},
        h('span',{style:{display:'block',fontSize:15,fontWeight:800,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},title||kind[1]),
        sub?h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:1,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},sub):null),
      onHead&&!right?h('span',{'aria-hidden':true,style:{display:'flex',color:T.sub,flexShrink:0}},Icons.chevR(15)):null,
      right||null,h(MinBtn)),
    children);
}
const more=(T,label,fn)=>h('button',{onClick:()=>{vib(5);fn()},className:'act95',style:{flexShrink:0,fontSize:12.5,fontWeight:700,color:T.accent||'#0a84ff',padding:'4px 2px'}},label||'Open ›');
const quiet=(T,text,btn)=>h('div',{style:{fontSize:13,color:T.sub,lineHeight:1.5,padding:'2px 2px 0'}},text,btn?h('div',{style:{marginTop:8}},btn):null);
function Thumb({T,src,w,hgt,r,bg,label}){
  const [bad,setBad]=useState(false);
  return h('span',{style:{position:'relative',flexShrink:0,display:'block',width:w,height:hgt,borderRadius:r==null?8:r,overflow:'hidden',background:bg||A(T.fg,.1)}},
    src&&!bad?h('img',{src,alt:'',loading:'lazy',referrerPolicy:'no-referrer',draggable:false,onError:()=>setBad(true),style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}}):null,
    label?h('span',{style:{position:'absolute',right:4,bottom:4,background:'rgba(0,0,0,.72)',color:'#fff',fontSize:10,fontWeight:650,padding:'1px 5px',borderRadius:4}},label):null);
}
const line=(T,text,size,weight,clamp)=>h('span',{style:{display:clamp?'-webkit-box':'block',WebkitLineClamp:clamp||undefined,WebkitBoxOrient:clamp?'vertical':undefined,
  overflow:'hidden',textOverflow:clamp?undefined:'ellipsis',whiteSpace:clamp?undefined:'nowrap',fontSize:size||13.5,fontWeight:weight||600,lineHeight:1.3,color:T.fg}},text);
const subline=(T,text)=>h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},text);
const rowBtn=(key,fn,kids)=>h('button',{key,onClick:()=>{vib(5);fn()},className:'act98',style:{display:'flex',alignItems:'center',gap:10,width:'100%',textAlign:'left',padding:'6px 0',background:'transparent'}},kids);
const bar=(T,v,col)=>h('span',{style:{display:'block',height:4,borderRadius:2,background:A(T.fg,.12),marginTop:7}},h('span',{style:{display:'block',height:'100%',width:Math.round(Math.max(0,Math.min(1,v))*100)+'%',borderRadius:2,background:col}}));
const n3=sz=>sz==='s'?1:sz==='l'?5:3;

/* ---------- data helpers ---------- */
const lib=data=>(data.articles||[]).filter(a=>!a.routineOnly&&!a.isEdition);
const titleOfE=(e,it)=>{const t=String((e&&e.title)||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();return(typeof cleanEntryTitle==='function'?cleanEntryTitle(t,it&&it.name):t)||t||'Post'};
const nameOf=it=>String((it&&it.name)||'Account').replace(/\s·\s(YouTube|Instagram|X|Threads|Bluesky|Mastodon|Reddit|Telegram|Substack)$/,'');
const thumbE=e=>(typeof entryThumb==='function'?entryThumb(e):e&&e.thumb)||'';
/* posts from the accounts you follow (not unsubscribed), newest first */
function routinePosts(brief,filter,since){
  const feeds=brief.feeds||{},out=[],seenU=new Set();
  for(const it of (brief.items||[])){if(it.muted||(filter&&!filter(it)))continue;
    for(const e of ((feeds[it.id]||{}).entries||[])){if(!e||!e.url||seenU.has(e.url))continue;if(since&&(e.publishedMs||0)<since)continue;seenU.add(e.url);out.push({e,it})}}
  return out.sort((a,b)=>(b.e.publishedMs||0)-(a.e.publishedMs||0));
}

/* ======================== the widgets ======================== */
function WContinue({T,w,ctx}){
  const list=lib(ctx.data).filter(a=>!a.archived&&(a.progress||0)>0.01&&(a.progress||0)<0.97).sort((x,y)=>(y.lastOpened||y.addedAt||0)-(x.lastOpened||x.addedAt||0)).slice(0,w.size==='l'?3:1);
  return h(Card,{T,k:'continue',onHead:()=>ctx.openScope('home'),sub:'Pick up where you left off'},
    !list.length?quiet(T,'Nothing half-read right now. Open something from your Library and it shows up here.')
    :list.map((a,i)=>rowBtn(a.id,()=>ctx.openArticle(a.id),[
      w.size!=='s'?h(Thumb,{key:'t',T,src:a.image,w:i?52:64,hgt:i?40:64,r:10}):null,
      h('span',{key:'x',style:{flex:1,minWidth:0}},line(T,a.title||'Untitled',13.5,650,2),
        subline(T,(a.isVideo?'Video':'Article')+' · '+Math.round((a.progress||0)*100)+'% · '+(a.isVideo?'':Math.max(1,Math.round((a.readMin||0)*(1-(a.progress||0))))+' min left')),
        bar(T,a.progress||0,'#3ddc97'))])));
}

function WUpNext({T,w,ctx,onCfg}){
  const brief=ctx.brief,groups=brief.groups||[],gid=(w.cfg||{}).group||'';
  const g=groups.find(x=>x.id===gid)||null;
  const posts=useMemo(()=>routinePosts(brief,g?(it=>it.groupId===g.id):null,Date.now()-7*DAY).filter(p=>!(brief.seen||{})[p.e.url]),[brief.items,brief.feeds,brief.seen,gid]);
  const n=w.size==='s'?2:w.size==='l'?6:3;
  return h(Card,{T,k:'upnext',onHead:()=>ctx.openRoutine({col:g?'g:'+g.id:'all'}),title:'Up next · '+(g?g.name:'All'),sub:posts.length?posts.length+' new this week':'All caught up',
      right:more(T,'Open ›',()=>ctx.openRoutine({col:g?'g:'+g.id:'all'}))},
    !posts.length?quiet(T,'No new posts'+(g?' in '+g.name:'')+'. Pick another group with ⚙ in Edit Home.')
    :h('div',{style:{display:'grid',gridTemplateColumns:'repeat('+(w.size==='s'?2:3)+', minmax(0,1fr))',gap:8}},
      posts.slice(0,n).map((p,j)=>h('button',{key:p.e.url,onClick:()=>{vib(5);ctx.watch?ctx.watch(posts.slice(0,30),j):ctx.openPost(p)},className:'act97',style:{textAlign:'left',minWidth:0,background:'transparent',padding:0}},
        h('span',{style:{position:'relative',display:'block'}},h(Thumb,{T,src:thumbE(p.e),w:'100%',hgt:w.size==='s'?70:62,bg:typeof groupColor==='function'?groupColor(p.it.id):undefined}),
          window.InstaPlat?InstaPlat.tag(p.it,11,false,{position:'absolute',left:4,bottom:4,padding:3}):null),
        h('span',{style:{display:'block',marginTop:5}},line(T,titleOfE(p.e,p.it),12,600,2)),subline(T,nameOf(p.it)+' · '+ago(p.e.publishedMs))))));
}

function WNews({T,w,ctx}){
  const [items,setItems]=useState(null);
  useEffect(()=>{let ok=true;if(typeof loadBriefCached!=='function'){setItems([]);return}
    loadBriefCached('IN',ctx.S.headlinesSources||null).then(l=>{if(ok)setItems(l||[])},()=>{if(ok)setItems([])});return()=>{ok=false}},[]);
  const n=w.size==='s'?2:w.size==='l'?8:4;
  return h(Card,{T,k:'news',onHead:()=>ctx.openScope('headlines'),sub:'Top stories',right:more(T,'All ›',()=>ctx.openScope('headlines'))},
    items==null?quiet(T,'Loading headlines…'):!items.length?quiet(T,'No headlines right now. Pull to refresh in Headlines.')
    :items.slice(0,n).map((it,i)=>h('button',{key:it.url||i,onClick:()=>{vib(5);ctx.openUrl(it.url)},className:'act98',
        style:{display:'flex',gap:10,width:'100%',textAlign:'left',padding:'8px 0',borderTop:i?'1px solid '+A(T.fg,.08):'none',background:'transparent',alignItems:'center'}},
      w.size==='l'&&it.image?h(Thumb,{T,src:it.image,w:56,hgt:42}):null,
      h('span',{style:{flex:1,minWidth:0}},line(T,it.title||'',13.5,600,2),subline(T,[it.source,ago(it.publishedMs||it.time)].filter(Boolean).join(' · '))))));
}

function WFavorites({T,w,ctx}){
  const brief=ctx.brief,ids=brief.favorites||[];
  const accts=ids.map(id=>(brief.items||[]).find(x=>x.id===id)).filter(it=>it&&!it.muted);
  const since=Date.now()-DAY,seen=brief.seen||{};
  const fresh=it=>(((brief.feeds||{})[it.id]||{}).entries||[]).filter(e=>e&&e.url&&(e.publishedMs||0)>=since&&!seen[e.url]).length;
  const list=accts.map(it=>({it,n:fresh(it)})).sort((a,b)=>(b.n>0)-(a.n>0));
  const posted=list.filter(x=>x.n).length;
  const S2=w.size==='s'?44:52;
  return h(Card,{T,k:'favorites',onHead:()=>ctx.openRoutine({fav:true}),sub:accts.length?(posted?posted+' posted today':'Nothing new today'):'',right:accts.length?more(T,'Open ›',()=>ctx.openRoutine({fav:true})):null},
    !accts.length?quiet(T,'Pick the accounts you never want to miss.',more(T,'Choose favorites ›',()=>ctx.openRoutine({fav:true,tab:'manage'})))
    :h('div',{className:'sx',style:{display:w.size==='l'?'grid':'flex',gridTemplateColumns:w.size==='l'?'repeat(5, minmax(0,1fr))':undefined,gap:w.size==='l'?10:6,overflowX:w.size==='l'?'visible':'auto'}},
      list.slice(0,w.size==='l'?15:12).map(({it,n})=>h('button',{key:it.id,'aria-label':nameOf(it)+(n?', '+n+' new':''),onClick:()=>{vib(5);ctx.openChannel?ctx.openChannel(it):ctx.openRoutine({fav:true})},className:'act95',
          style:{flexShrink:0,width:w.size==='l'?'auto':S2+14,display:'flex',flexDirection:'column',alignItems:'center',gap:4,background:'transparent',padding:0,color:T.fg}},
        h('span',{style:{position:'relative',padding:2,borderRadius:'50%',background:n?'linear-gradient(45deg,#feda75,#fa7e1e 30%,#d62976 60%,#962fbf 80%,#4f5bd5)':'transparent'}},
          h('span',{style:{display:'block',padding:2,borderRadius:'50%',background:T.card}},
            h('span',{style:{width:S2,height:S2,borderRadius:'50%',overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:800,color:'#fff',
              background:typeof groupColor==='function'?groupColor(it.id):'#666'}},typeof AvatarPic==='function'?h(AvatarPic,{it,fallback:nameOf(it).replace(/^@/,'').charAt(0).toUpperCase()}):nameOf(it).charAt(0))),
          window.InstaPlat?InstaPlat.corner(T,it,w.size==='s'?17:20):null),
        h('span',{style:{fontSize:10.5,maxWidth:S2+12,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontWeight:n?700:500}},nameOf(it))))));
}

/* the Trending tab's AI briefing: newest one saved on this device (any period), or ask for one */
function WAi({T,w,ctx}){
  const TR=window.InstaTrending;const KEY='insta_trend_ai';
  const read=()=>{try{const all=JSON.parse(localStorage.getItem(KEY)||'{}')||{};let best=null;for(const k in all){const v=all[k];if(v&&v.summary&&(!best||v.at>best.at))best=v}return best}catch(e){return null}};
  const [ai,setAi]=useState(read);const [busy,setBusy]=useState(false);const [err,setErr]=useState('');
  const keyed=TR&&TR.util&&TR.util.aiKeyed&&TR.util.aiKeyed(ctx.S);
  const ask=async()=>{
    if(!keyed){ctx.toast&&ctx.toast('Add a Gemini or OpenRouter key in Settings → AI');return}
    if(!TR.aiBrief||!TR.rankWindow){return}
    setBusy(true);setErr('');
    try{const now=Date.now(),brief=ctx.brief,seen=brief.seen||{};
      const known=routinePosts(brief,it=>(typeof srcOf!=='function'||srcOf(it)!=='web'),now-30*DAY).map(p=>({e:p.e,it:p.it,isNew:!seen[p.e.url]}));
      const r=TR.rankWindow(known,DAY,now);known.forEach(p=>{if(!p._t)p._t=TR.termsOf?TR.termsOf(p):new Set()});
      const prof=TR.interestProfile?TR.interestProfile(known,p=>!!seen[p.e.url],brief.favorites||[]):{w:new Map()};
      const favNames=(brief.favorites||[]).map(id=>(brief.items||[]).find(i=>i.id===id)).filter(Boolean).map(nameOf);
      const out=await TR.aiBrief(ctx.S,{trend:r.posts.slice().sort((a,b)=>b.trend-a.trend),topics:r.topics,prof,favNames,windowLabel:'the last 24 hours'});
      const all=(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){return{}}})();
      all['all:24h']=Object.assign(out,{at:Date.now()});try{localStorage.setItem(KEY,JSON.stringify(all))}catch(e){}
      setAi(all['all:24h']);
    }catch(e){setErr((e&&e.message)||'The AI could not answer right now')}finally{setBusy(false)}};
  return h(Card,{T,k:'ai',onHead:()=>ctx.openRoutine({fav:true,tab:'trend'}),sub:ai?'Updated '+ago(ai.at):'From your feeds',
      right:h('button',{onClick:ask,disabled:busy,className:'act95',style:{flexShrink:0,height:30,padding:'0 12px',borderRadius:skR(15),fontSize:12.5,fontWeight:700,background:A(T.fg,.08),color:T.fg,opacity:busy?.6:1}},busy?'Thinking…':ai?'↻ Refresh':'Ask AI')},
    err?quiet(T,err):ai?h(Fragment,null,
      h('div',{style:{fontSize:13.5,lineHeight:1.5,color:T.fg,display:w.size==='s'?'-webkit-box':'block',WebkitLineClamp:w.size==='s'?3:undefined,WebkitBoxOrient:'vertical',overflow:'hidden'}},ai.summary),
      w.size==='l'&&ai.trends&&ai.trends.length?h('div',{style:{marginTop:8,display:'flex',flexDirection:'column',gap:5}},ai.trends.slice(0,4).map((x,i)=>h('div',{key:i,style:{fontSize:12.5,lineHeight:1.4}},
        h('span',{style:{fontWeight:800,color:'#ff6b3d'}},x.topic),h('span',{style:{color:T.sub}},' · '+x.why)))):null)
    :quiet(T,keyed?'Tap Ask AI for a short summary of what’s trending in your feeds.':'Needs a Gemini or OpenRouter key: Settings → AI.'));
}

function WPaper({T,w,ctx}){
  const p=ctx.paperToday||null,last=(ctx.papers||[])[0]||null,show=p||last;
  return h(Card,{T,k:'paper',onHead:show?()=>ctx.openPaper(show.id):()=>ctx.openRoutine({fav:true,tab:'paper'}),sub:p?'Ready to read':show?'Your latest paper':'Your favorites’ videos, printed'},
    show?h('button',{onClick:()=>{vib(5);ctx.openPaper(show.id)},className:'act98',style:{display:'flex',gap:12,width:'100%',textAlign:'left',background:'transparent',padding:0,alignItems:'flex-start'}},
      h('span',{style:{width:w.size==='s'?64:88,height:w.size==='s'?80:112,borderRadius:skR(6),background:'#efe9dc',color:'#222',padding:7,boxSizing:'border-box',fontFamily:'Lora, Georgia, serif',fontSize:10,fontWeight:700,lineHeight:1.2,flexShrink:0,overflow:'hidden'}},
        'THE DAILY',h('br'),h('span',{style:{fontSize:8,fontWeight:500}},new Date(show.at||show.date||Date.now()).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}))),
      h('span',{style:{flex:1,minWidth:0}},line(T,show.title||show.label||'Today’s paper',14.5,750,2),
        subline(T,((show.stories||[]).length?(show.stories||[]).length+' stories':'')+(show.label&&show.title?' · '+show.label:'')),
        w.size!=='s'&&(show.stories||[]).length?h('span',{style:{display:'block',marginTop:6}},(show.stories||[]).slice(0,w.size==='l'?4:2).map((st,i)=>h('span',{key:i,style:{display:'block',fontSize:12,color:T.sub,lineHeight:1.4,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},'· '+(st.title||st.headline||'')))):null,
        h('span',{style:{display:'block',marginTop:6,fontSize:12.5,fontWeight:700,color:T.accent||'#0a84ff'}},'Read now ›')))
    :quiet(T,'No paper yet today.',more(T,'Make today’s paper ›',()=>ctx.openRoutine({fav:true,tab:'paper'}))));
}

function WTopics({T,w,ctx}){
  const TR=window.InstaTrending;
  const topics=useMemo(()=>{if(!TR||!TR.rankWindow)return[];const now=Date.now();
    const known=routinePosts(ctx.brief,null,now-2*DAY).map(p=>({e:p.e,it:p.it}));return TR.rankWindow(known,DAY,now).topics||[]},[ctx.brief.feeds,ctx.brief.items]);
  return h(Card,{T,k:'topics',onHead:()=>ctx.openRoutine({fav:true,tab:'trend'}),sub:'Across your accounts · 24 hours',right:more(T,'Trending ›',()=>ctx.openRoutine({fav:true,tab:'trend'}))},
    !topics.length?quiet(T,'No shared topics yet. They show up when several accounts post about the same thing.')
    :h('div',{style:{display:'flex',flexWrap:'wrap',gap:7}},topics.slice(0,w.size==='s'?4:w.size==='l'?14:8).map(t=>h('button',{key:t.term,onClick:()=>ctx.openRoutine({fav:true,tab:'trend'}),className:'act95',
      style:{borderRadius:skR(15),padding:'6px 11px',fontSize:12.5,fontWeight:650,background:A('#ff6b3d',.14),color:T.fg}},t.term,
      h('span',{style:{fontSize:11,color:T.sub,marginLeft:5}},t.accounts),t.rising?h('span',{style:{color:'#3ddc97',marginLeft:4,fontWeight:800}},'↑'):null))));
}

function WLater({T,w,ctx}){
  const list=lib(ctx.data).filter(a=>a.isVideo&&!a.archived&&(a.progress||0)<0.9).sort((x,y)=>(y.addedAt||0)-(x.addedAt||0));
  const n=w.size==='s'?3:w.size==='l'?8:4;
  return h(Card,{T,k:'later',onHead:()=>ctx.openScope('videos'),sub:list.length?list.length+' video'+(list.length===1?'':'s')+' waiting':'',right:list.length?more(T,'All ›',()=>ctx.openScope('videos')):null},
    !list.length?quiet(T,'Save a video (bookmark on a slide, or + → Save a link) and it waits here.')
    :w.size==='l'?list.slice(0,n).map(a=>rowBtn(a.id,()=>ctx.openArticle(a.id),[h(Thumb,{key:'t',T,src:a.image,w:72,hgt:42}),h('span',{key:'x',style:{flex:1,minWidth:0}},line(T,a.title||'Video',13,600,1),subline(T,a.author||a.source||''))]))
    :h('div',{style:{display:'grid',gridTemplateColumns:'repeat('+n+', minmax(0,1fr))',gap:6}},list.slice(0,n).map(a=>h('button',{key:a.id,onClick:()=>{vib(5);ctx.openArticle(a.id)},className:'act97',style:{padding:0,background:'transparent',minWidth:0}},
      h(Thumb,{T,src:a.image,w:'100%',hgt:w.size==='s'?54:46,r:7})))));
}

const dk=t=>{const d=new Date(t);return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
function WStats({T,w,ctx}){
  const s=useMemo(()=>{const now=Date.now(),wk=now-7*DAY,arts=lib(ctx.data),seen=ctx.brief.seen||{};
    const days=new Set();let opened=0,finished=0,mins=0;
    arts.forEach(a=>{const t=a.lastOpened||0;if(t>=wk){opened++;days.add(dk(t));if((a.progress||0)>=0.97){finished++;mins+=a.readMin||0}}});
    let watched=0;for(const u in seen){const t=seen[u];if(t>=wk){watched++;days.add(dk(t))}}
    let streak=0;for(let i=0;i<60;i++){if(days.has(dk(now-i*DAY)))streak++;else if(i>0||!days.has(dk(now)))break}
    return{opened,finished,mins,watched,streak}},[ctx.data.articles,ctx.brief.seen]);
  const cell=(v,l)=>h('button',{key:l,onClick:()=>{vib(5);ctx.openScope('insights')},className:'act97',style:{flex:1,minWidth:0,textAlign:'left',background:A(T.fg,.06),borderRadius:skR(12),padding:'9px 10px'}},
    h('span',{style:{display:'block',fontSize:20,fontWeight:800,color:T.fg}},v),h('span',{style:{display:'block',fontSize:11,color:T.sub,marginTop:1}},l));
  const cells=[cell(s.streak,s.streak===1?'day streak':'day streak'),cell(s.opened,'opened'),cell(s.finished,'finished')];
  if(w.size==='l')cells.push(cell(s.watched,'routine posts'));
  return h(Card,{T,k:'stats',onHead:()=>ctx.openScope('insights'),sub:'The last 7 days'},h('div',{style:{display:'grid',gridTemplateColumns:'repeat('+(w.size==='s'?3:w.size==='l'?2:3)+', minmax(0,1fr))',gap:8}},cells),
    w.size!=='s'&&s.mins?h('div',{style:{fontSize:12,color:T.sub,marginTop:8}},'About '+Math.round(s.mins)+' min of reading finished'):null);
}

function WBook({T,w,ctx}){
  const B=window.InstaBooks;const books=B&&B.useBooks?B.useBooks():null;
  const list=(books||[]).filter(b=>b.shelf!=='finished').sort((a,b)=>(b.openedAt||b.addedAt||0)-(a.openedAt||a.addedAt||0));
  const cur=list[0]||null;
  return h(Card,{T,k:'book',onHead:()=>ctx.openBooks(),sub:cur?(cur.author||'Your current book'):'',right:more(T,'Shelf ›',()=>ctx.openBooks())},
    books==null?quiet(T,'Loading your books…'):!cur?quiet(T,'No book in progress. Add an EPUB or PDF from + → Files & books.')
    :h(Fragment,null,rowBtn(cur.id,()=>ctx.openBook(cur.id),[
      h('span',{key:'c',style:{width:46,height:64,borderRadius:4,flexShrink:0,background:typeof groupColor==='function'?groupColor(cur.id):'#7a4a10',color:'#fff',fontSize:9,fontWeight:800,padding:5,boxSizing:'border-box',overflow:'hidden',fontFamily:'Lora, Georgia, serif'}},cur.title||''),
      h('span',{key:'x',style:{flex:1,minWidth:0}},line(T,cur.title||'Book',14,700,2),bar(T,cur.progress||0,'#ff9f0a'),subline(T,Math.round((cur.progress||0)*100)+'% read'))]),
      w.size==='l'?list.slice(1,4).map(b=>rowBtn(b.id,()=>ctx.openBook(b.id),[h('span',{key:'x',style:{flex:1,minWidth:0}},line(T,b.title||'Book',13,600,1),bar(T,b.progress||0,'#ff9f0a'))])):null));
}

function WQuote({T,w,ctx}){
  const all=useMemo(()=>{const out=[];lib(ctx.data).forEach(a=>(a.highlights||[]).forEach(hl=>{const t=String(hl.text||hl.quote||'').trim();if(t)out.push({a,t})}));return out},[ctx.data.articles]);
  const [k,setK]=useState(0);
  const pick=all.length?all[(dk(Date.now())+k)%all.length]:null;
  return h(Card,{T,k:'quote',right:all.length>1?more(T,'Another',()=>setK(k+1)):null},
    !pick?quiet(T,'Highlight a sentence while reading and one comes back here each day.')
    :h('button',{onClick:()=>{vib(5);ctx.openArticle(pick.a.id)},className:'act98',style:{textAlign:'left',background:'transparent',padding:0,width:'100%',color:T.fg}},
      h('div',{style:{fontFamily:'Lora, Georgia, serif',fontSize:w.size==='l'?17:15,lineHeight:1.45,display:'-webkit-box',WebkitLineClamp:w.size==='s'?3:w.size==='l'?10:6,WebkitBoxOrient:'vertical',overflow:'hidden'}},'“'+pick.t+'”'),
      h('div',{style:{fontSize:11.5,color:T.sub,marginTop:6,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},'From “'+(pick.a.title||'an article')+'”')));
}

function WQuick({T,w,ctx}){
  const [v,setV]=useState('');
  const go=()=>{const u=v.trim();if(!u)return;ctx.addUrl(u);setV('')};
  return h(Card,{T,k:'quick',pad:'12px 14px 13px'},
    h('div',{style:{display:'flex',gap:8}},
      h('input',{value:v,onChange:e=>setV(e.target.value),onKeyDown:e=>{if(e.key==='Enter')go()},placeholder:'Paste a link to save…',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',enterKeyHint:'done','aria-label':'Link to save',
        style:{flex:1,minWidth:0,height:40,borderRadius:skR(11),border:'1px solid '+A(T.fg,.12),background:A(T.fg,.05),color:T.fg,padding:'0 12px',fontSize:14.5}}),
      h('button',{onClick:()=>{if(!v.trim()&&navigator.clipboard&&navigator.clipboard.readText){navigator.clipboard.readText().then(t=>{if(t&&/^https?:\/\//i.test(t.trim())){ctx.addUrl(t.trim())}else ctx.toast&&ctx.toast('No link on the clipboard')},()=>ctx.toast&&ctx.toast('Paste the link in the box'))}else go()},
        className:'act95',style:{height:40,padding:'0 15px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14,fontWeight:750,flexShrink:0}},v.trim()?'Save':'Paste')));
}

function WSaved({T,w,ctx}){
  const wk=Date.now()-7*DAY;
  const list=lib(ctx.data).filter(a=>(a.addedAt||0)>=wk).sort((x,y)=>(y.addedAt||0)-(x.addedAt||0));
  const n=w.size==='s'?2:w.size==='l'?7:4;
  return h(Card,{T,k:'saved',onHead:()=>ctx.openScope('home'),sub:list.length?list.length+' this week':'',right:list.length?more(T,'Library ›',()=>ctx.openScope('home')):null},
    !list.length?quiet(T,'Nothing saved in the last 7 days.')
    :list.slice(0,n).map(a=>rowBtn(a.id,()=>ctx.openArticle(a.id),[
      w.size!=='s'?h(Thumb,{key:'t',T,src:a.image,w:52,hgt:40}):null,
      h('span',{key:'x',style:{flex:1,minWidth:0}},line(T,a.title||'Untitled',13,600,1),subline(T,[a.source,ago(a.addedAt)].filter(Boolean).join(' · ')))])));
}

/* Trending: trend-widget.js, with this widget's own settings over the app-wide ones */
const TW_SIZE={s:'compact',m:'medium',l:'large'},TW_BACK={compact:'s',medium:'m',large:'l'};
function WTrending({T,w,ctx,onCfg,onSize}){
  const TWX=window.InstaTrendWidget;if(!TWX||!window.InstaTrending)return null;
  const S2=Object.assign({},ctx.S,w.cfg||{},{twSize:TW_SIZE[w.size]||'large'});
  return h(TWX.TrendWidget,Object.assign({},ctx.trendProps,{T,S:S2,brief:ctx.brief,noPos:true,wid:w.id,onWatch:ctx.watch,onChannel:ctx.openChannel,
    onSetting:patch=>{const p=Object.assign({},patch);if(p.twSize){onSize(TW_BACK[p.twSize]||'l');delete p.twSize}if(Object.keys(p).length)onCfg(p)}}));
}

/* Top stories and E-paper (paper-shorts.js): tapping a story opens it in the Newspaper tab; E-paper opens Paper */
function WEenadu({T,w,ctx}){
  const NX=window.InstaNews;
  if(!NX)return h(Card,{T,k:'eenadu'},quiet(T,'Loading…'));
  return h(NX.Widget,{T,w,ctx});
}
function WEpaper({T,w,ctx}){
  const NX=window.InstaNews;
  if(!NX||!NX.EpaperWidget)return h(Card,{T,k:'epaper'},quiet(T,'Loading…'));
  return h(NX.EpaperWidget,{T,w,ctx});
}
/* Front Page (front-page.js): news and Trending in one widget */
function WFront({T,w,ctx,onCfg}){
  const FP=window.InstaFrontPage;
  if(!FP||!window.InstaNews)return h(Card,{T,k:'front'},quiet(T,'Loading…'));
  return h(FP.Widget,{T,w,ctx,onCfg});
}
function WHot({T,w,ctx,onCfg}){
  const FP=window.InstaFrontPage;
  if(!FP||!FP.HotWidget||!window.InstaNews)return h(Card,{T,k:'hot'},quiet(T,'Loading…'));
  return h(FP.HotWidget,{T,w,ctx,onCfg});
}
/* Watch (watch.js): posters you tap to play */
function WWatch({T,w,ctx,onCfg}){
  const WX=window.InstaWatch;
  if(!WX||!window.InstaNews)return h(Card,{T,k:'watch'},quiet(T,'Loading…'));
  return h(WX.Widget,{T,w,ctx,onCfg});
}
const VIEWS={watch:WWatch,front:WFront,hot:WHot,epaper:WEpaper,eenadu:WEenadu,trending:WTrending,continue:WContinue,upnext:WUpNext,news:WNews,favorites:WFavorites,ai:WAi,paper:WPaper,topics:WTopics,
  later:WLater,stats:WStats,book:WBook,quote:WQuote,quick:WQuick,saved:WSaved};

/* a widget's own ⚙ (only the kinds with something to set) */
function WSetup({T,w,ctx,onCfg,onClose,onOld}){
  const groups=(ctx.brief.groups||[]).filter(g=>(ctx.brief.items||[]).some(it=>it.groupId===g.id&&!it.muted));
  const cur=(w.cfg||{}).group||'';
  return h(Sheet,{portal:true,T,title:KIND[w.kind][1],onClose,z:95},
    h('div',{style:{padding:'0 18px calc(18px + env(safe-area-inset-bottom))'}},
      w.kind==='front'?h(Fragment,null,
        h('div',{style:{fontSize:14,color:T.sub,lineHeight:1.5,padding:'4px 2px 12px'}},'Pick the layout in the widget’s ⋯ menu. Which papers and topics it uses is set in Newspaper › Topics.'),
        onOld?h('button',{onClick:()=>{vib(8);onOld()},className:'act95',style:{width:'100%',minHeight:46,borderRadius:skR(12),background:A(T.fg,.07),color:T.fg,fontSize:15,fontWeight:700}},'Bring back Top stories and Trending'):null)
      :w.kind==='upnext'?h(Fragment,null,
        h('div',{style:{fontSize:12,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:'.04em',margin:'4px 2px 8px'}},'Group'),
        h('div',{style:{background:A(T.fg,.05),borderRadius:skR(12),overflow:'hidden'}},[['','All groups']].concat(groups.map(g=>[g.id,g.name])).map(([id,name])=>
          h('button',{key:id||'all',onClick:()=>{vib(5);onCfg({group:id});onClose()},className:'act98',
            style:{display:'flex',alignItems:'center',width:'100%',padding:'12px 14px',textAlign:'left',color:T.fg,fontSize:15,fontWeight:600,borderBottom:'1px solid '+A(T.fg,.08)}},
            h('span',{style:{flex:1}},name),cur===id?h('span',{style:{color:T.accent||'#0a84ff',display:'flex'}},Icons.check(17)):null))))
      :(w.kind==='eenadu'||w.kind==='epaper')&&window.InstaNews&&window.InstaNews.W_BGS?h(Fragment,null,
        h('div',{style:{fontSize:12,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:'.04em',margin:'4px 2px 8px'}},'Background'),
        h('div',{style:{background:A(T.fg,.05),borderRadius:skR(12),overflow:'hidden'}},window.InstaNews.W_BGS.map(([id,name,desc])=>{const on=((w.cfg||{}).bg||'paper')===id;
          return h('button',{key:id,onClick:()=>{vib(5);onCfg({bg:id});onClose()},className:'act98',
            style:{display:'flex',alignItems:'center',width:'100%',padding:'11px 14px',textAlign:'left',color:T.fg,borderBottom:'1px solid '+A(T.fg,.08)}},
            h('span',{style:{flex:1,minWidth:0}},h('span',{style:{display:'block',fontSize:15,fontWeight:600}},name),h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:1}},desc)),
            on?h('span',{style:{color:T.accent||'#0a84ff',display:'flex'}},Icons.check(17)):null)})),
        h('div',{style:{fontSize:12,color:T.sub,lineHeight:1.5,padding:'10px 2px 0'}},'Headline language: the తె · EN · Both switch on the large widget, shared with the Newspaper tab.'))
      :h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5,padding:'4px 2px 8px'}},'This widget has nothing to set. Use S · M · L to change its size.')));
}

/* ---------- the gallery ---------- */
function Gallery({T,onAdd,onClose}){
  return h(Sheet,{portal:true,T,title:'Add widget',onClose,z:95,maxH:'90%'},
    h('div',{style:{padding:'0 14px calc(18px + env(safe-area-inset-bottom))',display:'grid',gridTemplateColumns:'repeat(2, minmax(0,1fr))',gap:10}},
      KINDS.map(([k,name,desc,ic,col,_s,top])=>h('button',{key:k,onClick:()=>{vib(8);onAdd(k)},className:'act96',
          style:{position:'relative',textAlign:'left',background:A(T.fg,.06),borderRadius:skR(16),padding:12,display:'flex',flexDirection:'column',gap:6,color:T.fg}},
        h('span',{style:{width:34,height:34,borderRadius:skR(10),background:A(col,.18),color:col,display:'flex',alignItems:'center',justifyContent:'center'}},icon(ic,18)),
        h('span',{style:{fontSize:14,fontWeight:750}},name),
        h('span',{style:{fontSize:11.5,color:T.sub,lineHeight:1.35}},desc),
        top?h('span',{style:{position:'absolute',top:10,right:10,fontSize:9.5,fontWeight:800,color:'#2fbf7f',letterSpacing:'.04em'}},'TOP PICK'):null))));
}

/* ---------- Home: the stack, and Edit Home with drag and drop ---------- */
const defaults=S=>[{id:'w_ep',kind:'epaper',size:'m'},{id:'w_fp',kind:'front',size:'m',cfg:{}},{id:'w_cont',kind:'continue',size:'m'},
  {id:'w_up',kind:'upnext',size:'m',cfg:{}},{id:'w_fav',kind:'favorites',size:'m'}];
const TGAP=8; // between tiles while arranging (also in HWCSS)
const HWCSS=`.hw-it{position:relative;-webkit-touch-callout:none}.hw-edit .hw-it{margin:0 16px 8px}.hw-tile{position:relative}.hw-grip{touch-action:none;cursor:grab}
.hw-sort .hw-it{transition:transform .18s cubic-bezier(.2,.8,.2,1)}.hw-sort .hw-it.hw-up{transition:none;z-index:5;cursor:grabbing}.hw-sort .hw-it.hw-land{transition:transform .17s cubic-bezier(.2,.8,.2,1)}
.hw-up .hw-tile{box-shadow:0 0 0 2px #2f7de1,0 14px 30px rgba(0,0,0,.32)}
@media(prefers-reduced-motion:reduce){.hw-sort .hw-it,.hw-sort .hw-it.hw-land{transition:none}}`;

function HomeWidgets(props){
  const {T,S,onSetting}=props;
  const list=Array.isArray(S.homeWidgets)?S.homeWidgets.filter(w=>w&&KIND[w.kind]):defaults(S);
  const save=next=>onSetting({homeWidgets:next});
  /* once: put Newspaper at the top of a Home that was arranged before it existed */
  useEffect(()=>{if(S.eenaduWidgetV1)return;
    const cur=Array.isArray(S.homeWidgets)?S.homeWidgets:null;
    onSetting(cur&&!cur.some(w=>w&&w.kind==='eenadu')?{homeWidgets:[{id:'w_ee',kind:'eenadu',size:'l'}].concat(cur),eenaduWidgetV1:true}:{eenaduWidgetV1:true});
  },[]);
  /* once: the newspaper widget became two (E-paper and Top stories): put E-paper right above Top stories */
  useEffect(()=>{if(S.epaperWidgetV1||!S.eenaduWidgetV1)return;
    const cur=Array.isArray(S.homeWidgets)?S.homeWidgets:null;
    if(!cur||cur.some(w=>w&&w.kind==='epaper')){onSetting({epaperWidgetV1:true});return}
    const i=cur.findIndex(w=>w&&w.kind==='eenadu');const ep={id:'w_ep',kind:'epaper',size:'m'};
    const next=i<0?[ep].concat(cur):cur.slice(0,i).concat([ep],cur.slice(i).map(w=>w.kind==='eenadu'&&w.size==='l'?Object.assign({},w,{size:'m'}):w));
    onSetting({homeWidgets:next,epaperWidgetV1:true});
  },[S.eenaduWidgetV1]);
  /* once: Front Page takes the place of Top stories and Trending. They are kept in homeWidgetsOld, for its ⚙ › Bring back */
  useEffect(()=>{if(S.frontWidgetV1||!S.epaperWidgetV1)return;
    const cur=Array.isArray(S.homeWidgets)?S.homeWidgets:null,isOld=w=>w&&(w.kind==='eenadu'||w.kind==='trending');
    if(!cur||cur.some(w=>w&&w.kind==='front')){onSetting({frontWidgetV1:true});return}
    const i=cur.findIndex(isOld),fp={id:'w_fp',kind:'front',size:'m',cfg:{}};
    onSetting(i<0?{frontWidgetV1:true}:{homeWidgets:cur.slice(0,i).concat([fp],cur.slice(i).filter(w=>!isOld(w))),homeWidgetsOld:cur.filter(isOld),frontWidgetV1:true});
  },[S.epaperWidgetV1]);
  const bringBack=id=>{const old=(S.homeWidgetsOld||[]).filter(o=>!list.some(w=>w.id===o.id)),i=list.findIndex(w=>w.id===id);
    onSetting({homeWidgets:list.slice(0,i).concat(old,list.slice(i+1)),homeWidgetsOld:[]});setSetup(null);ctx.toast&&ctx.toast('Your earlier widgets are back')};
  const patchW=(id,fn)=>save(list.map(w=>w.id===id?Object.assign({},w,fn(w)):w));
  const [edit,setEdit]=useState(false);
  const [gal,setGal]=useState(false);
  const [setup,setSetup]=useState(null);
  const [open,setOpen]=useState('');   // the tile showing its size, set-up and remove
  const [gone,setGone]=useState(null); // just removed: {w, i}, for Undo
  useEffect(()=>{if(!gone)return;const t=setTimeout(()=>setGone(null),7000);return()=>clearTimeout(t)},[gone]);
  const rootRef=useRef(null),boxes=useRef({}),listRef=useRef(list);listRef.current=list;
  const saveRef=useRef(save);saveRef.current=save;
  const ctx=Object.assign({},props.ctx,{hasHot:list.some(w=>w.kind==='hot')});
  const nowSave=next=>ReactDOM.flushSync(()=>saveRef.current(next));
  const still=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};

  const scroller=el=>{let p=el&&el.parentElement;while(p){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowY)&&p.scrollHeight>p.clientHeight)return p;p=p.parentElement}return document.scrollingElement};
  /* Dragging moves the tiles with plain styles: nothing re-renders, and no tile changes place in the page, until you let go.
     (Changing the page under a finger makes browsers drop the drag.) */
  const dragRef=useRef(null),quietTill=useRef(0);
  const frame=()=>{const d=dragRef.current;if(!d||d.done)return;
    if(!d.moved)return;
    const dy=Math.max(d.tops[0]-d.tops[d.from]-24,Math.min(d.tops[d.n-1]+d.hs[d.n-1]-d.hs[d.from]-d.tops[d.from]+24,d.y-d.y0+d.off+(d.sc?d.sc.scrollTop-d.scroll0:0)));
    const mid=d.tops[d.from]+d.hs[d.from]/2+dy;let over=d.from;
    for(let i=d.from+1;i<d.n;i++)if(mid>d.tops[i])over=i;
    for(let i=d.from-1;i>=0;i--)if(mid<d.tops[i]+d.hs[i])over=i;
    d.els[d.from].style.transform='translateY('+dy+'px) scale(1.03)';
    if(over!==d.over){d.over=over;vib(5);const step=d.hs[d.from]+TGAP;
      d.els.forEach((el,i)=>{if(i===d.from)return;const sh=i>d.from&&i<=over?-step:i<d.from&&i>=over?step:0;el.style.transform=sh?'translateY('+sh+'px)':''})}};
  const auto=()=>{const d=dragRef.current;if(!d||d.done)return;
    if(d.sc&&d.moved){const r=d.sc===document.scrollingElement?{top:0,bottom:window.innerHeight}:d.sc.getBoundingClientRect();
      const up=r.top+120-d.y,dn=d.y-(r.bottom-150),v=up>0?-Math.min(16,2+up/6):dn>0?Math.min(16,2+dn/6):0;
      if(v){const b=d.sc.scrollTop;d.sc.scrollTop+=v;if(d.sc.scrollTop!==b)frame()}}
    d.raf=requestAnimationFrame(auto)};
  /* snap: the tile comes to the finger as soon as it moves (after a hold on Home, where the widget was much bigger) */
  const begin=(id,y,pid,snap)=>{
    if(dragRef.current)return;const ids=listRef.current.map(w=>w.id),els=ids.map(x=>boxes.current[x]),from=ids.indexOf(id);
    if(from<0||els.some(x=>!x))return;
    const sc=scroller(els[from]),r=els[from].getBoundingClientRect();
    const d=dragRef.current={id,ids,els,n:ids.length,from,over:from,tops:els.map(x=>x.offsetTop),hs:els.map(x=>x.offsetHeight),y,y0:y,off:snap?y-(r.top+r.height/2):0,sc,scroll0:sc?sc.scrollTop:0,moved:false,pid,raf:0};
    rootRef.current.classList.add('hw-sort');els[from].classList.add('hw-up');
    const mv=e=>{if(e.pointerId!==d.pid)return;d.y=e.clientY;if(!d.moved&&Math.abs(d.y-d.y0)>4)d.moved=true;frame()};
    const end=e=>{if(e.pointerId!==d.pid)return;drop(e.type==='pointercancel')};
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
    d.off_=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);cancelAnimationFrame(d.raf)};
    d.raf=requestAnimationFrame(auto)};
  const drop=cancel=>{const d=dragRef.current;if(!d||d.done)return;d.done=true;d.off_();if(d.moved)quietTill.current=Date.now()+400;
    const o=cancel?d.from:d.over,el=d.els[d.from];
    if(cancel)d.els.forEach((x,i)=>{if(i!==d.from)x.style.transform=''});
    const to=o>d.from?d.tops[o]+d.hs[o]-d.hs[d.from]-d.tops[d.from]:d.tops[o]-d.tops[d.from];
    el.classList.add('hw-land');el.style.transform=to?'translateY('+to+'px)':'';
    d.t=setTimeout(()=>{dragRef.current=null;if(rootRef.current)rootRef.current.classList.remove('hw-sort');
      d.els.forEach(x=>{x.style.transform='';x.classList.remove('hw-up','hw-land')});
      if(o!==d.from){vib(8);const ids=d.ids.slice();ids.splice(d.from,1);ids.splice(o,0,d.id);const cur=listRef.current;
        nowSave(ids.map(x=>cur.find(w=>w.id===x)).filter(Boolean).concat(cur.filter(w=>!ids.includes(w.id))))}},still()?0:170)};
  useEffect(()=>{const el=rootRef.current;
    /* must be there before the finger goes down, and not passive: it is what stops the page scrolling during a drag */
    const tm=e=>{if(dragRef.current&&e.cancelable)e.preventDefault()};
    el.addEventListener('touchmove',tm,{passive:false});
    return()=>{el.removeEventListener('touchmove',tm);clearTimeout(holdT.current);const d=dragRef.current;if(d){d.off_();clearTimeout(d.t);dragRef.current=null}}},[]);

  /* a press that stays put for a moment; moving or lifting first is a scroll or a tap */
  const holdT=useRef(null);
  const press=(e,ms,fn)=>{clearTimeout(holdT.current);const x=e.clientX,y=e.clientY,id=e.pointerId;
    const stop=()=>{clearTimeout(holdT.current);window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop)};
    const mv=ev=>{if(ev.pointerId===id&&(Math.abs(ev.clientX-x)>8||Math.abs(ev.clientY-y)>8))stop()};
    holdT.current=setTimeout(()=>{stop();fn(y,id)},ms);
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop)};
  const onDown=(e,id)=>{if(e.button||!e.currentTarget.contains(e.target)||dragRef.current)return; // (sheets a widget opens live elsewhere in the page)
    if(edit){if(e.target.closest('button'))return;
      if(e.target.closest('.hw-grip')||e.pointerType==='mouse'){vib(8);begin(id,e.clientY,e.pointerId);return}
      press(e,170,(y,pid)=>{vib(12);begin(id,y,pid)});return}
    if(e.target.closest('input,textarea'))return;
    press(e,500,(y,pid)=>{vib(18);quietTill.current=Infinity;
      window.addEventListener('pointerup',()=>{quietTill.current=Date.now()+400},{once:true});window.addEventListener('pointercancel',()=>{quietTill.current=Date.now()+400},{once:true});
      ReactDOM.flushSync(()=>{setOpen('');setEdit(true)});
      const el=boxes.current[id],sc=scroller(el);if(el&&sc){const r=el.getBoundingClientRect();sc.scrollTop+=r.top+r.height/2-y}
      begin(id,y,pid,true)})};
  const swallow=e=>{if(Date.now()<quietTill.current&&rootRef.current.contains(e.target)){e.stopPropagation();e.preventDefault()}};

  /* ↑ ↓ and To top: the tiles glide to their new places */
  const moveTo=(id,to)=>{const cur=listRef.current,i=cur.findIndex(w=>w.id===id);to=Math.max(0,Math.min(cur.length-1,to));if(i<0||to===i||dragRef.current)return;vib(5);
    const was={};cur.forEach(w=>{const el=boxes.current[w.id];if(el)was[w.id]=el.offsetTop});const f=document.activeElement;
    const next=cur.slice(),x=next.splice(i,1)[0];next.splice(to,0,x);nowSave(next);
    if(f&&f!==document.activeElement&&f.isConnected)f.focus({preventScroll:true});
    if(!still())next.forEach(w=>{const el=boxes.current[w.id],dy=el?was[w.id]-el.offsetTop:0;if(dy&&el.animate)el.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)'})});
    const el=boxes.current[id];if(el)el.scrollIntoView({block:'nearest',behavior:still()?'auto':'smooth'})};
  const remove=w=>{vib(8);setGone({w,i:list.findIndex(x=>x.id===w.id)});setOpen('');save(list.filter(x=>x.id!==w.id))};
  const putBack=()=>{vib(6);const next=list.slice();next.splice(gone.i,0,gone.w);save(next);setGone(null)};
  const finish=()=>{vib(6);setEdit(false);setOpen('');setGone(null)};

  const addKind=k=>{const kd=KIND[k];const w={id:wid(),kind:k,size:kd[5],cfg:{}};
    if(k==='upnext'){const g=(ctx.brief.groups||[]).find(g=>(ctx.brief.items||[]).some(it=>it.groupId===g.id&&!it.muted));if(g)w.cfg.group=g.id}
    save([w].concat(list));setGal(false);ctx.toast&&ctx.toast(kd[1]+' added');
    try{const sc=scroller(boxes.current[list[0]&&list[0].id]);if(sc)sc.scrollTo({top:0,behavior:'smooth'})}catch(e){}};

  const css=h('style',null,HWCSS);
  const editBar=edit?h('div',{style:{position:'sticky',top:0,zIndex:6,padding:'8px 16px 10px',background:A(T.bg,.94),backdropFilter:'blur(12px)',WebkitBackdropFilter:'blur(12px)'}},
      h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}},
        h('button',{onClick:()=>setGal(true),className:'act95',style:{display:'flex',alignItems:'center',gap:6,height:44,padding:'0 16px',borderRadius:skR(22),background:T.card,color:T.fg,fontSize:14,fontWeight:700}},Icons.plus(16),'Add widget'),
        h('button',{onClick:finish,className:'act95',style:{height:44,padding:'0 20px',borderRadius:skR(22),background:T.fg,color:T.bg,fontSize:14,fontWeight:800}},'Done')),
      gone?h('div',{role:'status',style:{display:'flex',alignItems:'center',marginTop:8,background:T.fg,color:T.bg,borderRadius:skR(14),padding:'0 4px 0 14px',fontSize:13.5}},h('span',{style:{flex:1}},KIND[gone.w.kind][1]+' removed'),
          h('button',{onClick:putBack,style:{height:44,padding:'0 12px',fontWeight:800,color:'inherit'}},'Undo'))
        :h('div',{style:{marginTop:8,fontSize:12.5,color:T.sub}},'Drag a widget to move it. Tap one to resize or remove it.'))
    :null;
  const SZ={s:'Small',m:'Medium',l:'Large'};
  const arrow=(w,i,d)=>h('button',{onClick:()=>moveTo(w.id,i+d),disabled:d<0?i===0:i===list.length-1,'aria-label':'Move '+KIND[w.kind][1]+(d<0?' up':' down'),className:'act90',
    style:{width:38,height:44,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',color:T.fg,background:'transparent',opacity:(d<0?i===0:i===list.length-1)?.25:1}},SV(19,P(d<0?'M12 19V5M6 11l6-6 6 6':'M12 5v14M6 13l6 6 6-6')));
  /* a widget while you arrange: one small tile */
  const tile=(w,i)=>{const kd=KIND[w.kind],on=open===w.id,hasSet=['front','upnext','eenadu','epaper'].includes(w.kind);
    const act=(label,fn,extra)=>h('button',{onClick:fn,className:'act95',style:Object.assign({height:44,padding:'0 13px',borderRadius:skR(13),background:A(T.fg,.08),color:T.fg,fontSize:13.5,fontWeight:700,whiteSpace:'nowrap',flex:'1 1 auto'},extra)},label);
    return h('div',{className:'hw-tile',style:{background:T.card,borderRadius:skR(18)}},
      h('div',{style:{display:'flex',alignItems:'center',height:62,paddingLeft:12}},
        h('div',{role:'button',tabIndex:0,'aria-expanded':on,'aria-label':kd[1]+', '+SZ[w.size||'m']+'. Options',onClick:()=>{vib(4);setOpen(on?'':w.id)},onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setOpen(on?'':w.id)}},
            style:{flex:1,minWidth:0,height:'100%',display:'flex',alignItems:'center',gap:11,cursor:'grab'}},
          h('span',{style:{width:36,height:36,borderRadius:skR(11),flexShrink:0,background:A(kd[4],.18),color:kd[4],display:'flex',alignItems:'center',justifyContent:'center'}},icon(kd[3],19)),
          h('span',{style:{minWidth:0}},h('span',{style:{display:'block',fontSize:15,fontWeight:750,color:T.fg,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},kd[1]),
            h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:1}},SZ[w.size||'m']+(w.min?' · Minimised':'')))),
        arrow(w,i,-1),arrow(w,i,1),
        h('span',{className:'hw-grip','aria-hidden':true,style:{width:44,height:'100%',flexShrink:0,color:T.sub,display:'flex',alignItems:'center',justifyContent:'center'}},icon('grip',20))),
      on?h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,padding:'2px 12px 12px'}},
        h('div',{role:'group','aria-label':'Size',style:{display:'flex',flex:'1 1 100%',padding:3,borderRadius:skR(14),background:A(T.fg,.08)}},['s','m','l'].map(z=>h('button',{key:z,onClick:()=>{vib(5);patchW(w.id,()=>({size:z}))},'aria-pressed':w.size===z,
          style:{flex:1,height:44,borderRadius:skR(11),fontSize:13.5,fontWeight:700,textAlign:'center',background:w.size===z?T.fg:'transparent',color:w.size===z?T.bg:T.fg}},SZ[z]))),
        i?act('To top',()=>moveTo(w.id,0)):null,hasSet?act('Set up',()=>setSetup(w.id)):null,act(w.min?'Open up':'Minimise',()=>{vib(5);patchW(w.id,x=>({min:!x.min}))}),act('Remove',()=>remove(w),{color:'#e5342a'})):null)};

  return h('div',{ref:rootRef,className:'hw'+(edit?' hw-edit':''),onClickCapture:swallow,onContextMenu:e=>{if(edit||dragRef.current)e.preventDefault()},style:{position:'relative'}},css,editBar,
    list.length?null:h('div',{style:{margin:'10px 16px 16px',padding:'26px 18px',borderRadius:skR(22),border:'2px dashed '+A(T.fg,.18),textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.5}},
      'Your Home is empty.',h('div',{style:{marginTop:10}},h('button',{onClick:()=>{setEdit(true);setGal(true)},className:'act95',style:{height:44,padding:'0 16px',borderRadius:skR(22),background:T.fg,color:T.bg,fontWeight:750}},'+ Add widget'))),
    /* the widget itself stays in the page, hidden, while you arrange: it keeps its place and doesn't load again */
    list.map((w,i)=>h('div',{key:w.id,ref:el=>{if(el)boxes.current[w.id]=el;else delete boxes.current[w.id]},className:'hw-it',onPointerDown:e=>onDown(e,w.id)},
        edit?tile(w,i):null,
        h('div',{style:{display:edit?'none':'block'}},w.min?h(MinBar,{T,name:KIND[w.kind][1],ic:KIND[w.kind][3],col:KIND[w.kind][4],onOpen:()=>patchW(w.id,()=>({min:false}))})
          :h(MinCtx.Provider,{value:{name:KIND[w.kind][1],fn:()=>patchW(w.id,()=>({min:true}))}},h(VIEWS[w.kind],{T,w,ctx,onCfg:patch=>patchW(w.id,x=>({cfg:Object.assign({},x.cfg||{},patch)})),onSize:z=>patchW(w.id,()=>({size:z}))}))))),
    !edit?h('div',{style:{display:'flex',justifyContent:'center',padding:'2px 0 10px'}},
      h('button',{onClick:()=>{vib(6);const sc=scroller(rootRef.current);ReactDOM.flushSync(()=>setEdit(true));if(sc)sc.scrollTop=0},className:'act95',style:{height:44,padding:'0 18px',borderRadius:skR(22),background:A(T.fg,.07),color:T.sub,fontSize:13.5,fontWeight:700}},'Edit Home')):null,
    gal?h(Gallery,{T,onAdd:addKind,onClose:()=>setGal(false)}):null,
    setup?(()=>{const w=list.find(x=>x.id===setup);return w?h(WSetup,{T,w,ctx,onOld:(S.homeWidgetsOld||[]).length?()=>bringBack(w.id):null,onCfg:p=>patchW(w.id,x=>({cfg:Object.assign({},x.cfg||{},p)})),onClose:()=>setSetup(null)}):null})():null);
}

/* ======================== a channel, over Home ========================
   Opened from a channel's name or picture anywhere on Home: its newest posts (tap to play them in the
   in-app player, from that one), Favorite on/off, its group in My Routine and the channel on its app. */
function ChannelSheet({T,it,brief,onPlay,onFav,onRoutine,onExternal,onClose}){
  const P=window.InstaPlat,app=P?P.of(it):'web',appName=P?P.label(app):'';
  const seen=(brief&&brief.seen)||{},fav=((brief&&brief.favorites)||[]).includes(it.id);
  const posts=useMemo(()=>(((brief.feeds||{})[it.id]||{}).entries||[]).filter(e=>e&&e.url).slice()
    .sort((x,y)=>(y.publishedMs||0)-(x.publishedMs||0)).slice(0,30).map(e=>({e,it})),[brief.feeds,it.id]);
  const fresh=posts.filter(p=>!seen[p.e.url]&&(p.e.publishedMs||0)>=Date.now()-DAY).length;
  const g=((brief.groups||[]).find(x=>x.id===it.groupId)||null);
  const btn=(label,icon,fn,primary)=>h('button',{onClick:()=>{vib(6);fn()},className:'act95',style:{flex:1,minWidth:0,height:42,borderRadius:skR(12),display:'flex',alignItems:'center',justifyContent:'center',gap:7,
      fontSize:13.5,fontWeight:700,background:primary?T.fg:A(T.fg,.08),color:primary?T.bg:T.fg,whiteSpace:'nowrap',overflow:'hidden'}},icon,label);
  return h(Sheet,{portal:true,T,onClose,z:95,maxH:'86%'},
    h('div',{style:{padding:'2px 18px calc(18px + env(safe-area-inset-bottom))'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:14}},
        h('span',{style:{position:'relative',flexShrink:0,display:'flex'}},
          h('span',{style:{width:60,height:60,borderRadius:'50%',overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:800,fontSize:22,color:'#fff',
            background:typeof groupColor==='function'?groupColor(it.id):'#666'}},typeof AvatarPic==='function'?h(AvatarPic,{it,fallback:nameOf(it).replace(/^@/,'').charAt(0).toUpperCase()}):nameOf(it).charAt(0)),
          P?P.corner(T,it,22):null),
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontSize:19,fontWeight:800,color:T.fg,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},nameOf(it)),
          h('div',{style:{fontSize:12.5,color:T.sub,marginTop:2}},[appName,g?g.name:'',fresh?fresh+' new today':''].filter(Boolean).join(' · '))),
        h('button',{onClick:()=>{vib(8);onFav(it)},'aria-pressed':fav,'aria-label':fav?'Remove from Favorites':'Add to Favorites',className:'act90',
          style:{width:44,height:44,borderRadius:skR(22),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:fav?A(PINK,.16):A(T.fg,.08),color:fav?PINK:T.fg}},Icons.heart(20,fav))),
      h('div',{style:{display:'flex',gap:8,marginTop:16}},
        posts.length?btn('Play',Icons.play(15,true),()=>onPlay(posts,0),true):null,
        onRoutine?btn('My Routine',Icons.chevR(15),()=>onRoutine(it)):null,
        it.url?btn(appName&&app!=='web'?appName:'Website',P?P.glyph(app,16):null,()=>onExternal(it)):null),
      h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'20px 2px 8px'}},posts.length?'Latest posts':'No posts yet'),
      !posts.length?quiet(T,'Nothing from '+nameOf(it)+' has come in yet. Pull to refresh in My Routine.')
      :h('div',{style:{display:'grid',gridTemplateColumns:'repeat(2, minmax(0,1fr))',gap:10}},
        posts.slice(0,12).map((p,j)=>h('button',{key:p.e.url,onClick:()=>{vib(5);onPlay(posts,j)},className:'act97',style:{textAlign:'left',minWidth:0,background:'transparent',padding:0,color:T.fg,opacity:seen[p.e.url]?.62:1}},
          h('span',{style:{position:'relative',display:'block'}},h(Thumb,{T,src:thumbE(p.e),w:'100%',hgt:96,r:skR(12),bg:typeof groupColor==='function'?groupColor(it.id):undefined}),
            P?P.tag(it,11,false,{position:'absolute',left:6,bottom:6,padding:3}):null),
          h('span',{style:{display:'block',marginTop:6}},line(T,titleOfE(p.e,it),12.5,600,2)),
          subline(T,ago(p.e.publishedMs)+(seen[p.e.url]?' · watched':'')))))));
}

window.InstaHomeWidgets={MinCtx,MinBtn,MinBar,HomeWidgets,KINDS,ChannelSheet};
})();
