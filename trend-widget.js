/* Instapaper — Home › Trending widget
   What is trending in My Routine (your groups' videos and news), as slides on the Home screen.
   - Sizes: Compact (a one-line ticker) · Medium (one big slide) · Large (slide, up next, hot topics). Large is the default.
   - Category chips: All · your My Routine groups · ♥ Favorites (pick which in the widget's settings).
   - Slides move on by themselves with story bars (Off · 6 s · 10 s); swipe, tap the edges, or hold to pause.
   - Each slide: Save (to Home) and a ✦ one-line AI summary (your Gemini or OpenRouter key; one request for all the slides,
     kept on this device per post).
   - Settings (⚙): size, where it sits on Home, categories, Videos / News / Both, rank by, time window, slides, auto-advance,
     hide what you've watched, AI summary.
   - Ranking is the Trending tab's own (trending.js rankWindow): views per hour, views gained between refreshes,
     × the channel's usual views, topic heat and freshness. Other apps' posts trend by topic and freshness.
   Settings live in data.settings: twSize, twPos, twCats, twShow, twRank, twWin, twSlides, twAuto, twHideSeen, twAi.
   Loaded after trending.js and before app.js; app.js globals (h, Icons, Sheet, hexA, isDarkTheme, vibrate, AvatarPic,
   SRC_DEF, srcOf, ytIdOf, groupColor) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useMemo,useRef}=React;
const HOUR=3600000,DAY=86400000;
const PINK='#ff4d7d';
const WINS=[['6h','6 hours',6*HOUR],['24h','24 hours',DAY],['3d','3 days',3*DAY],['7d','7 days',7*DAY]];
const POS=[['top','Top of Home','Above your topic tabs'],['hero','After the top story','Under the big story on All'],['foryou','After For you','Under the For you row on All'],['bottom','End of Home','After your saved articles on All']];
const CAT_KEY='insta_tw_cat';
/* each Trending widget on Home remembers its own chip (wid); the first one keeps the old key */
const catKey=wid=>wid&&wid!=='w_tr'?CAT_KEY+'_'+wid:CAT_KEY;
const keepCat=(v,wid)=>{try{localStorage.setItem(catKey(wid),v)}catch(e){}};
const keptCat=wid=>{try{return localStorage.getItem(catKey(wid))||'all'}catch(e){return'all'}};

/* ---------- ✦ one-line AI summaries: { url: {t, at} } in localStorage, the newest 300 ---------- */
const AIK='insta_tw_ai';
let AIC=null;
const aiCache=()=>{if(AIC)return AIC;try{AIC=JSON.parse(localStorage.getItem(AIK)||'{}')||{}}catch(e){AIC={}}return AIC};
const aiStore=()=>{try{const c=aiCache(),k=Object.keys(c);if(k.length>300)k.sort((a,b)=>(c[a].at||0)-(c[b].at||0)).slice(0,k.length-300).forEach(x=>delete c[x]);
  localStorage.setItem(AIK,JSON.stringify(c))}catch(e){}};
async function aiLines(S,U,posts){
  const lines=posts.map((p,i)=>i+' | '+U.nameOf(p.it)+' | '+U.titleOf(p).slice(0,140)+
    (p.e.excerpt||p.e.caption?' | '+U.stripHtml(String(p.e.excerpt||p.e.caption)).replace(/\s+/g,' ').slice(0,280):''));
  const out=await aiChat(S,[{role:'system',content:'You write one-line summaries of posts and videos for a news widget. Plain, factual, no hype, no emoji. Reply with JSON only.'},
    {role:'user',content:'Posts (index | account | title | text):\n'+lines.join('\n')+
      '\n\nFor each post write one line of at most 16 words saying what it is about. If there is only a title, say what it likely covers without inventing facts or numbers.'+
      '\nReply ONLY with JSON like {"s":[{"i":0,"t":"one line"}]}'}],700);
  const j=U.parseJson(out);const arr=j&&Array.isArray(j.s)?j.s:Array.isArray(j)?j:null;
  if(!arr)throw new Error('The AI reply could not be read');
  const now=Date.now(),c=aiCache();
  arr.forEach(x=>{const p=posts[Number(x&&x.i)];const t=String((x&&x.t)||'').trim();if(p&&t)c[p.e.url]={t:t.slice(0,160),at:now}});
  aiStore();
}

/* a post is a video when it is on YouTube, a Short / Reel, or the routine says it plays */
const isVideo=p=>{const R=window.InstaRoutine;return(typeof srcOf==='function'&&srcOf(p.it)==='youtube')||(typeof ytIdOf==='function'&&!!ytIdOf(p.e.url))
  ||!!(p.e&&(p.e.short||/\/(shorts|reel)s?\//.test(p.e.url||'')))||!!(R&&R.isVideoPost&&R.isVideoPost(p))};

function Seg({T,opts,val,onPick}){
  const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
  return h('div',{style:{display:'flex',padding:3,borderRadius:skR(12),background:A(T.fg,.07),gap:2}},
    opts.map(([k,l])=>h('button',{key:k,onClick:()=>{if(k!==val){vibrate&&vibrate(5);onPick(k)}},'aria-pressed':val===k,className:'act95',
      style:{flex:1,padding:'8px 6px',borderRadius:skR(9),fontSize:13,fontWeight:700,whiteSpace:'nowrap',background:val===k?T.bg:'transparent',color:val===k?T.fg:T.sub,
        boxShadow:val===k?'0 1px 3px rgba(0,0,0,.14)':'none'}},l)));
}
function Switch({on}){
  return h('span',{style:{width:46,height:28,borderRadius:skR(14),padding:2,boxSizing:'border-box',display:'flex',justifyContent:on?'flex-end':'flex-start',
    background:on?'#34c759':'rgba(120,120,128,.36)',transition:'background 160ms',flexShrink:0}},h('span',{style:{width:24,height:24,borderRadius:skR(12),background:'#fff',boxShadow:'0 1px 3px rgba(0,0,0,.25)'}}));
}

/* ---------- settings sheet ---------- */
function TwSettings({T,S,cats,onSetting,onClose,aiReadyNow,noPos}){
  const set=p=>onSetting&&onSetting(p);
  const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
  const lbl=t=>h('div',{style:{fontSize:12,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:'.04em',margin:'18px 2px 8px'}},t);
  const card={background:A(T.fg,.05),borderRadius:skR(12),overflow:'hidden'};
  const rowSt={display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 14px',textAlign:'left',color:T.fg,borderBottom:'1px solid '+A(T.fg,.08)};
  const shown=S.twCats||null; // null = every category
  /* a merged chip counts as on when it, or one of its groups as saved before chips merged ('g:<id>'), is on */
  const isOn=k=>{if(!shown||shown.includes(k))return true;const c=cats.find(x=>x[0]===k);return!!(c&&c[2]&&c[2].some(id=>shown.includes('g:'+id)))};
  const flip=k=>{const all=cats.map(c=>c[0]);const cur=shown?all.filter(isOn):all;const next=cur.includes(k)?cur.filter(x=>x!==k):all.filter(x=>x===k||cur.includes(x));set({twCats:next.length===all.length?null:next})};
  const slides=S.twSlides||5;
  return h(Sheet,{portal:true,T,title:'Trending widget',onClose,z:90,maxH:'88%'},
    h('div',{style:{padding:'0 18px calc(20px + env(safe-area-inset-bottom))'}},
      lbl('Size'),h(Seg,{T,opts:[['compact','Compact'],['medium','Medium'],['large','Large']],val:S.twSize||'large',onPick:v=>set({twSize:v})}),
      noPos?null:lbl('Where it sits on Home'),
      noPos?null:h('div',{style:card},POS.map(([k,l,sub])=>{const on=(S.twPos||'top')===k;
        return h('button',{key:k,role:'radio','aria-checked':on,onClick:()=>{vibrate&&vibrate(5);set({twPos:k})},className:'act98',style:rowSt},
          h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:15,fontWeight:600}},l),h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:2}},sub)),
          h('span',{style:{width:22,height:22,borderRadius:skR(11),flexShrink:0,boxShadow:'inset 0 0 0 '+(on?'7px #0a84ff':'2px '+A(T.fg,.3))}}))})),
      lbl('Categories on the widget'),
      cats.length?h('div',{style:card},cats.map(([k,l])=>{const on=isOn(k);
        return h('button',{key:k,role:'switch','aria-checked':on,onClick:()=>{vibrate&&vibrate(5);flip(k)},className:'act98',style:rowSt},
          h('span',{style:{flex:1,fontSize:15,fontWeight:600}},l),h(Switch,{on}))})):h('div',{style:{fontSize:13,color:T.sub}},'Make groups in My Routine (Daily Watch, Podcasts…) and they show up here.'),
      h('div',{style:{fontSize:12,color:T.sub,margin:'6px 2px 0',lineHeight:1.45}},'Your My Routine groups. “All” is always there.'),
      lbl('Show'),h(Seg,{T,opts:[['videos','Videos'],['news','News'],['both','Both']],val:S.twShow||'both',onPick:v=>set({twShow:v})}),
      lbl('Rank by'),h(Seg,{T,opts:[['trend','Trend'],['views','Most views'],['new','Newest']],val:S.twRank||'trend',onPick:v=>set({twRank:v})}),
      lbl('Time'),h(Seg,{T,opts:WINS.map(w=>[w[0],w[0]]),val:S.twWin||'24h',onPick:v=>set({twWin:v})}),
      lbl('Slides'),
      h('div',{style:card},
        h('div',{style:rowSt},h('span',{style:{flex:1,fontSize:15,fontWeight:600}},'How many'),
          h('button',{onClick:()=>set({twSlides:Math.max(3,slides-1)}),'aria-label':'Fewer slides',className:'act90',style:{width:38,height:32,borderRadius:'8px 0 0 8px',background:A(T.fg,.1),color:T.fg,fontSize:18}},'−'),
          h('span',{style:{width:36,textAlign:'center',fontSize:15,fontWeight:700}},slides),
          h('button',{onClick:()=>set({twSlides:Math.min(10,slides+1)}),'aria-label':'More slides',className:'act90',style:{width:38,height:32,borderRadius:'0 8px 8px 0',background:A(T.fg,.1),color:T.fg,fontSize:18}},'+')),
        h('div',{style:Object.assign({},rowSt,{borderBottom:'none'})},h('span',{style:{flex:1,fontSize:15,fontWeight:600}},'Move on by itself'),
          h('div',{style:{width:170}},h(Seg,{T,opts:[['0','Off'],['6','6 s'],['10','10 s']],val:String(S.twAuto==null?6:S.twAuto),onPick:v=>set({twAuto:+v})})))),
      h('div',{style:Object.assign({},card,{marginTop:14})},
        h('button',{role:'switch','aria-checked':S.twHideSeen!==false,onClick:()=>set({twHideSeen:S.twHideSeen===false}),className:'act98',style:Object.assign({},rowSt,{borderBottom:'none'})},
          h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:15,fontWeight:600}},'Hide what I’ve watched'),
            h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:2}},'Posts you opened drop out of the slides')),
          h(Switch,{on:S.twHideSeen!==false})),
        h('button',{role:'switch','aria-checked':S.twAi!==false,onClick:()=>set({twAi:S.twAi===false}),className:'act98',style:Object.assign({},rowSt,{borderBottom:'none',borderTop:'1px solid '+A(T.fg,.08)})},
          h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:15,fontWeight:600}},'✦ AI one-line summary'),
            h('span',{style:{display:'block',fontSize:12,color:aiReadyNow?T.sub:'#ff9f0a',marginTop:2}},aiReadyNow?'Under each slide · uses your AI key':'Needs a Gemini or OpenRouter key: Settings → AI')),
          h(Switch,{on:S.twAi!==false})))));
}

/* ---------- the widget ---------- */
function TrendWidget({T,S,brief,onSetting,onOpen,onWatch,onChannel,onSeeAll,onSave,isSaved,noPos,wid}){
  const TR=window.InstaTrending,U=TR&&TR.util;
  const [cat,setCatS]=useState(()=>keptCat(wid));
  const setCat=v=>{setCatS(v);keepCat(v,wid);setI(0);setTopic('')};
  const [i,setI]=useState(0);
  const [paused,setPaused]=useState(false);
  const [hold,setHold]=useState(false);
  const [topic,setTopic]=useState('');
  const [setOpen,setSetOpen]=useState(false);
  const [tick,setTick]=useState(0);
  useEffect(()=>{const iv=setInterval(()=>setTick(t=>t+1),5*60000);return()=>clearInterval(iv)},[]);
  const [aiTick,setAiTick]=useState(0);const [aiBusy,setAiBusy]=useState(false);
  const tried=useRef(new Set());const alive=useRef(true);useEffect(()=>()=>{alive.current=false},[]);
  if(!TR||!TR.rankWindow||!U)return null;

  const size=S.twSize||'large',show=S.twShow||'both',rank=S.twRank||'trend',win=S.twWin||'24h';
  const nSlides=S.twSlides||5,auto=S.twAuto==null?6:S.twAuto,hideSeen=S.twHideSeen!==false;
  const span=(WINS.find(w=>w[0]===win)||WINS[1])[2],winLabel=(WINS.find(w=>w[0]===win)||WINS[1])[1];
  const dk=typeof isDarkTheme==='function'&&isDarkTheme(T.id);
  const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;

  const items=brief.items||[],groups=brief.groups||[],feeds=brief.feeds||{},seen=brief.seen||{};
  /* RSS news sites (Web) count when they have posts: they are the widget's News */
  const live=useMemo(()=>items.filter(it=>!it.muted&&(U.src(it)!=='web'||((feeds[it.id]||{}).entries||[]).length)),[items,feeds]);
  const favIds=useMemo(()=>{const have=new Set(live.map(it=>it.id));return(brief.favorites||[]).filter(id=>have.has(id))},[brief.favorites,live]);
  /* categories: your groups that have accounts, then Favorites */
  /* groups with the same name on several apps (Daily Watch on YouTube and on Instagram) are one chip: [key, name, group ids, apps] */
  const allCats=useMemo(()=>{const by=new Map();
    groups.forEach(g=>{const its=live.filter(it=>it.groupId===g.id);if(!its.length)return;
      const k='n:'+String(g.name||'').trim().toLowerCase(),c=by.get(k)||[k,g.name,[],[]];c[2].push(g.id);
      its.forEach(it=>{const a=window.InstaPlat?InstaPlat.of(it):U.src(it);if(!c[3].includes(a))c[3].push(a)});by.set(k,c)});
    return[...by.values()].concat(favIds.length?[['fav','Favorites',[],[]]]:[])},[groups,live,favIds]);
  /* a chip hidden in ⚙ stays hidden; choices saved before chips merged ('g:<id>') still count */
  const cats=allCats.filter(c=>!S.twCats||S.twCats.includes(c[0])||c[2].some(id=>S.twCats.includes('g:'+id)));
  const catK=cat.indexOf('g:')===0?((allCats.find(c=>c[2].includes(cat.slice(2)))||[])[0]||'all'):cat;
  const curCat=catK==='all'||cats.some(c=>c[0]===catK)?catK:'all';
  const curIds=curCat==='all'||curCat==='fav'?'':((cats.find(c=>c[0]===curCat)||[0,0,[]])[2]).join(',');
  const catName=curCat==='all'?'All':(cats.find(c=>c[0]===curCat)||[0,'All'])[1];

  const data=useMemo(()=>{
    const now=Date.now(),from=now-Math.max(30*DAY,2*span);
    let accts=live;
    if(curCat==='fav'){const f=new Set(favIds);accts=accts.filter(it=>f.has(it.id))}
    else if(curCat!=='all'){const ids=new Set(curIds.split(','));accts=accts.filter(it=>ids.has(it.groupId))}
    const m=new Map();
    for(const it of accts)for(const e of ((feeds[it.id]||{}).entries||[])){if(!e||!e.url||m.has(e.url))continue;const t=e.publishedMs||0;if(t<from||t>now+HOUR)continue;m.set(e.url,{e,it,isNew:!seen[e.url]})}
    let known=[...m.values()];
    if(show!=='both')known=known.filter(p=>show==='videos'?isVideo(p):!isVideo(p));
    const r=TR.rankWindow(known,span,now);
    const f=rank==='views'?(p=>p.views||0):rank==='new'?(p=>p.e.publishedMs||0):(p=>p.trend||0);
    const posts=r.posts.slice().sort((a,b)=>f(b)-f(a)||(b.trend||0)-(a.trend||0));
    return{posts,topics:r.topics.slice(0,6)};
  },[live,feeds,curCat,curIds,favIds.join(),show,rank,span,tick]);
  const selT=topic?data.topics.find(t=>t.term===topic):null;
  const list=data.posts.filter(p=>(!hideSeen||!seen[p.e.url])&&(!selT||p._t.has(selT.match)||(selT.alt||[]).some(m=>p._t.has(m)))).slice(0,nSlides);
  const n=list.length,cur=n?Math.min(i,n-1):0,p=n?list[cur]:null;
  const go=d=>{if(n<2)return;setI((cur+d+n)%n)};
  /* ✦ one request for every slide still without a line (each post is asked once per session) */
  const aiOn=S.twAi!==false&&U.aiKeyed(S)&&size!=='compact'&&typeof aiChat==='function';
  const listKey=list.map(q=>q.e.url).join('|');
  useEffect(()=>{
    if(!aiOn||!list.length)return;
    const c=aiCache(),need=list.filter(q=>!c[q.e.url]&&!tried.current.has(q.e.url));
    if(!need.length)return;
    need.forEach(q=>tried.current.add(q.e.url));setAiBusy(true);
    aiLines(S,U,need).catch(()=>{}).then(()=>{if(alive.current){setAiBusy(false);setAiTick(t=>t+1)}});
  },[aiOn,listKey]);
  const aiText=q=>{const r=aiOn&&aiCache()[q.e.url];return r?r.t:''};
  const stopped=paused||hold||!auto||n<2;

  /* touch: swipe sideways for the next / previous slide, hold to pause */
  const tr=useRef(null);
  const touch={
    onTouchStart:e=>{const t=e.touches[0];tr.current={x:t.clientX,y:t.clientY,t:Date.now()};setHold(true)},
    onTouchEnd:e=>{setHold(false);const s=tr.current;tr.current=null;if(!s)return;const t=e.changedTouches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;
      if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5){e.preventDefault();go(dx<0?1:-1)}},
    onTouchCancel:()=>{setHold(false);tr.current=null}};
  const open=q=>{vibrate&&vibrate(5);const j=list.indexOf(q);if(onWatch&&j>=0)onWatch(list,j);else if(onOpen)onOpen(q)};
  const chan=it=>{if(!onChannel)return;vibrate&&vibrate(5);onChannel(it)};

  const css=h('style',null,'@keyframes twbar{from{width:0}to{width:100%}}@keyframes twup{from{transform:translateY(55%);opacity:0}to{transform:none;opacity:1}}');
  /* the timer: the active story bar's animation; its end moves to the next slide */
  const timerKey=curCat+'|'+cur+'|'+(p?p.e.url:'')+'|'+auto;
  const bar=(j,thin)=>h('span',{key:j,style:{flex:1,height:thin?2.5:3,borderRadius:2,background:A(T.fg,.18),overflow:'hidden',display:'block'}},
    j<cur?h('span',{style:{display:'block',height:'100%',width:'100%',background:T.fg}})
    :j===cur&&auto&&n>1?h('span',{key:timerKey,onAnimationEnd:()=>go(1),style:{display:'block',height:'100%',background:T.fg,animation:'twbar '+auto+'s linear forwards',animationPlayState:stopped?'paused':'running'}})
    :null);
  const bars=n>1?h('div',{style:{display:'flex',gap:4}},list.map((_,j)=>bar(j))):null;
  const hiddenTimer=auto&&n>1?h('span',{key:timerKey,'aria-hidden':true,onAnimationEnd:()=>go(1),style:{position:'absolute',width:1,height:1,opacity:0,animation:'twbar '+auto+'s linear forwards',animationPlayState:stopped?'paused':'running'}}):null;

  const iconBtn=(label,icon,fn)=>h('button',{onClick:fn,'aria-label':label,title:label,className:'act90',
    style:{width:36,height:36,borderRadius:skR(18),flexShrink:0,background:A(T.fg,.08),color:T.fg,display:'flex',alignItems:'center',justifyContent:'center'}},icon);
  const pauseBtn=n>1&&auto?iconBtn(paused?'Play slides':'Pause slides',paused?Icons.play(14,true):h('svg',{width:14,height:14,viewBox:'0 0 24 24',fill:'currentColor','aria-hidden':true},h('rect',{x:6,y:5,width:4,height:14,rx:1}),h('rect',{x:14,y:5,width:4,height:14,rx:1})),()=>setPaused(!paused)):null;
  const minBtn=window.InstaHomeWidgets?h(window.InstaHomeWidgets.MinBtn):null;
  const gearBtn=iconBtn('Widget settings',Icons.gear(17),()=>setSetOpen(true));
  const flame=h('span',{style:{width:30,height:30,borderRadius:skR(15),flexShrink:0,background:A(PINK,dk?.2:.12),color:PINK,display:'flex',alignItems:'center',justifyContent:'center'}},Icons.flame(17));
  const chips=cats.length?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',margin:'0 -14px',padding:'0 14px'}},
    [['all','All']].concat(cats).map(([k,l,,apps])=>{const on=curCat===k;
      return h('button',{key:k,onClick:()=>{if(!on){vibrate&&vibrate(5);setCat(k)}},'aria-pressed':on,className:'act95',
        style:{flexShrink:0,height:32,padding:'0 12px',borderRadius:skR(16),fontSize:13,fontWeight:650,whiteSpace:'nowrap',display:'flex',alignItems:'center',gap:5,
          background:on?(dk?'#fff':T.fg):A(T.fg,.08),color:on?(dk?'#111':T.bg):T.fg}},
        k==='fav'?h('span',{style:{display:'flex',color:on?PINK:PINK}},Icons.heart(12,true)):null,l,
        apps&&apps.length&&window.InstaPlat?h('span',{'aria-label':apps.map(InstaPlat.label).join(', '),style:{display:'flex',gap:3,marginLeft:1,opacity:on?.85:.7}},apps.slice(0,3).map(a=>h('span',{key:a,style:{display:'flex'}},InstaPlat.glyph(a,14)))):null)})):null;

  const ava=(it,s)=>h('span',{style:{position:'relative',width:s,height:s,flexShrink:0,display:'flex'}},ava0(it,s),window.InstaPlat?InstaPlat.corner(T,it,Math.max(13,Math.round(s*.6))):null);
  const ava0=(it,s)=>h('span',{style:{width:s,height:s,borderRadius:'50%',flexShrink:0,overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center',
      background:typeof groupColor==='function'?groupColor(it.id):'#666',color:'#fff',fontWeight:800,fontSize:Math.round(s*.42)}},
    typeof AvatarPic==='function'?h(AvatarPic,{it,fallback:U.nameOf(it).replace(/^@/,'').charAt(0).toUpperCase()}):U.nameOf(it).charAt(0));
  const liftOf=q=>q.ratio>=1.3?'↑ '+q.ratio.toFixed(1)+'× usual':q.gain?'↑ +'+U.fmtN(q.gain.gain)+' views':q.vph>=1000?U.fmtN(q.vph)+'/hr':'';
  const kindOf=q=>U.isShort(q)?'Short':isVideo(q)?'Video':U.src(q.it)==='web'?'News':U.appLabel(U.src(q.it));
  const metaOf=q=>[q.views?U.fmtN(q.views)+' views':isVideo(q)?'':kindOf(q),U.ago(q.e.publishedMs)].filter(Boolean).join(' · ');
  const thumb=(q,style,children)=>{const th=U.thumbOf(q);
    return h('span',{style:Object.assign({position:'relative',display:'block',overflow:'hidden',background:typeof groupColor==='function'?groupColor(q.it.id):A(T.fg,.12)},style)},
      th?h('img',{src:th,alt:'',loading:'lazy',referrerPolicy:'no-referrer',draggable:false,onError:e=>{e.currentTarget.style.visibility='hidden'},style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}})
        :null,children||null)};

  const empty=h('div',{style:{padding:'18px 4px 6px',textAlign:'center',color:T.sub,fontSize:13.5,lineHeight:1.5}},
    selT?'Nothing left in “'+selT.term+'”.':'Nothing trending '+(curCat==='all'?'':'in '+catName+' ')+'in the last '+winLabel+(hideSeen?' that you haven’t watched':'')+'.',
    h('br'),h('button',{onClick:()=>setSetOpen(true),className:'act95',style:{marginTop:8,fontSize:13,fontWeight:700,color:T.accent||'#0a84ff'}},'Change the time or categories'));

  const sheet=setOpen?h(TwSettings,{T,S,cats:allCats,onSetting,onClose:()=>setSetOpen(false),aiReadyNow:U.aiKeyed(S),noPos}):null;
  const shell=(children,pad)=>h('section',{'aria-label':'Trending','aria-roledescription':'carousel',style:{margin:'2px 16px 18px',background:T.card,borderRadius:skR(22),padding:pad||'14px 14px 12px',display:'flex',flexDirection:'column',gap:10,position:'relative'}},css,children);

  /* ---- Compact: a one-line ticker ---- */
  if(size==='compact'){
    return h(Fragment,null,shell(h(Fragment,null,
      hiddenTimer,
      p?h('div',{style:{display:'flex',alignItems:'center',gap:12}},
        h('button',Object.assign({key:p.e.url,onClick:()=>open(p),className:'act98',style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:12,textAlign:'left',color:T.fg,animation:'twup 380ms cubic-bezier(.2,.9,.2,1)'}},touch),
          thumb(p,{width:48,height:48,borderRadius:skR(10),flexShrink:0}),
          h('span',{style:{flex:1,minWidth:0}},
            h('span',{style:{display:'block',fontSize:11,fontWeight:800,color:PINK,textTransform:'uppercase',letterSpacing:'.04em'}},'#'+(cur+1)+' Trending · '+catName),
            h('span',{style:{display:'block',fontSize:14.5,fontWeight:650,marginTop:3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},U.titleOf(p)),
            h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},[U.nameOf(p.it),metaOf(p),liftOf(p)].filter(Boolean).join(' · ')))),
        n>1?h('div',{'aria-hidden':true,style:{display:'flex',flexDirection:'column',gap:3}},list.map((_,j)=>h('span',{key:j,style:{width:4,height:j===cur?10:4,borderRadius:2,background:j===cur?T.fg:A(T.fg,.25)}}))):null,
        h('button',{onClick:()=>setSetOpen(true),'aria-label':'Widget settings',className:'act90',style:{width:32,height:32,borderRadius:skR(16),flexShrink:0,color:T.sub,display:'flex',alignItems:'center',justifyContent:'center'}},Icons.gear(16)),minBtn)
      :h('div',{style:{display:'flex',alignItems:'center',gap:10}},flame,h('span',{style:{flex:1,fontSize:13.5,color:T.sub}},'Nothing trending in the last '+winLabel+'.'),
        h('button',{onClick:()=>setSetOpen(true),'aria-label':'Widget settings',className:'act90',style:{width:32,height:32,borderRadius:skR(16),color:T.sub,display:'flex',alignItems:'center',justifyContent:'center'}},Icons.gear(16)),minBtn)),
      '12px 12px'),sheet);
  }

  /* ---- the big slide (Medium and Large) ---- */
  const slide=p?h('div',Object.assign({key:p.e.url,style:{position:'relative',aspectRatio:'16 / 9',borderRadius:skR(14),overflow:'hidden',background:A(T.fg,.1)}},touch),
    thumb(p,{position:'absolute',inset:0},
      h('span',{style:{position:'absolute',inset:0,background:'linear-gradient(to bottom,rgba(0,0,0,.35),transparent 30%,transparent 70%,rgba(0,0,0,.45))'}})),
    h('div',{style:{position:'absolute',top:10,left:10,display:'flex',gap:6,pointerEvents:'none'}},
      h('span',{style:{background:'#fff',color:'#000',fontSize:12,fontWeight:800,padding:'3px 8px',borderRadius:skR(10)}},'#'+(cur+1)),
      liftOf(p)?h('span',{style:{background:PINK,color:'#fff',fontSize:11.5,fontWeight:700,padding:'3px 8px',borderRadius:skR(10)}},liftOf(p)):null),
    window.InstaPlat?InstaPlat.tag(p.it,13,true,{position:'absolute',left:10,bottom:10}):h('span',{style:{position:'absolute',left:10,bottom:10,background:'rgba(0,0,0,.72)',color:'#fff',fontSize:11,fontWeight:650,padding:'2px 7px',borderRadius:skR(6),pointerEvents:'none'}},
      kindOf(p)),
    /* stories: the edges step, the middle opens */
    h('button',{onClick:()=>go(-1),'aria-label':'Previous slide',style:{position:'absolute',left:0,top:0,bottom:0,width:'22%',background:'transparent'}}),
    h('button',{onClick:()=>go(1),'aria-label':'Next slide',style:{position:'absolute',right:0,top:0,bottom:0,width:'22%',background:'transparent'}}),
    h('button',{onClick:()=>open(p),'aria-label':'Open '+U.titleOf(p),style:{position:'absolute',left:'22%',right:'22%',top:0,bottom:0,background:'transparent',display:'flex',alignItems:'center',justifyContent:'center'}},
      isVideo(p)?h('span',{style:{width:48,height:48,borderRadius:skR(24),background:'rgba(0,0,0,.55)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center'}},Icons.play(20,true)):null))
    :null;
  const titleEl=p?h('button',{onClick:()=>open(p),className:'act98',style:{textAlign:'left',color:T.fg,fontSize:size==='large'?16:15,fontWeight:700,lineHeight:1.3,
      display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},U.titleOf(p)):null;
  const saved=p&&isSaved?!!isSaved(p.e.url):false;
  const metaEl=p?h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:-4,marginBottom:-4}},
    h('button',{onClick:()=>chan(p.it),disabled:!onChannel,'aria-label':'Open '+U.nameOf(p.it),className:'act97',style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:9,textAlign:'left',color:T.sub,padding:'6px 0'}},ava(p.it,24),
      h('span',{style:{flex:1,minWidth:0,fontSize:12.5,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},
        h('span',{style:{color:T.fg,fontWeight:650}},U.nameOf(p.it)),metaOf(p)?' · '+metaOf(p):'')),
    onSave?h('button',{onClick:()=>{vibrate&&vibrate(6);if(!saved)onSave(p)},'aria-label':saved?'Saved to Home':'Save to Home','aria-pressed':saved,title:saved?'Saved to Home':'Save to Home',className:'act90',
      style:{width:40,height:40,borderRadius:skR(20),flexShrink:0,marginRight:-8,display:'flex',alignItems:'center',justifyContent:'center',color:saved?(T.accent||'#0a84ff'):T.fg}},Icons.bookmark(19,saved)):null):null;
  const spark=h('svg',{width:13,height:13,viewBox:'0 0 24 24',fill:'#b79cff','aria-hidden':true,style:{flexShrink:0,marginTop:2}},h('path',{d:'M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z'}));
  const aiLine=p&&aiOn?(aiText(p)?h('div',{key:'ai-'+p.e.url,style:{display:'flex',gap:8,alignItems:'flex-start',background:A(T.fg,dk?.06:.05),borderRadius:skR(10),padding:'8px 10px',fontSize:12.5,lineHeight:1.4,color:T.fg}},
      spark,h('span',null,aiText(p)))
    :aiBusy?h('div',{style:{display:'flex',gap:8,alignItems:'center',fontSize:12,color:T.sub,padding:'2px 2px'}},spark,'Summarizing…'):null):null;

  if(size==='medium'){
    return h(Fragment,null,shell(h(Fragment,null,
      h('div',{style:{display:'flex',alignItems:'center',gap:8}},flame,h('span',{style:{flex:1,fontSize:16,fontWeight:800}},'Trending'),pauseBtn,gearBtn,minBtn),
      chips,bars,p?h(Fragment,null,slide,titleEl,metaEl,aiLine):empty)),sheet);
  }

  /* ---- Large ---- */
  const up=n>1?[1,2,3].map(k=>(cur+k)%n).filter((j,k,a)=>j!==cur&&a.indexOf(j)===k).map(j=>{const q=list[j];
    return h('button',{key:q.e.url,onClick:()=>open(q),className:'act98',style:{display:'flex',alignItems:'center',gap:10,textAlign:'left',color:T.fg,width:'100%'}},
      h('span',{style:{width:18,fontSize:15,fontWeight:800,color:T.sub,flexShrink:0}},j+1),
      thumb(q,{width:64,height:36,borderRadius:skR(6),flexShrink:0},window.InstaPlat?InstaPlat.tag(q.it,10,false,{position:'absolute',left:3,bottom:3,padding:2,borderRadius:skR(5)}):null),
      h('span',{style:{flex:1,minWidth:0}},
        h('span',{style:{display:'block',fontSize:13.5,fontWeight:600,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},U.titleOf(q)),
        h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},[U.nameOf(q.it),liftOf(q)||metaOf(q)].filter(Boolean).join(' · '))))}):[];
  const topics=data.topics.length?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',margin:'2px -14px 0',padding:'0 14px',alignItems:'center'}},
    h('span',{style:{flexShrink:0,fontSize:12,color:T.sub}},'Hot'),
    data.topics.map(t=>{const on=topic===t.term;
      return h('button',{key:t.term,onClick:()=>{vibrate&&vibrate(5);setTopic(on?'':t.term);setI(0)},'aria-pressed':on,className:'act95',
        style:{flexShrink:0,borderRadius:skR(14),padding:'5px 10px',fontSize:12.5,fontWeight:600,whiteSpace:'nowrap',color:on?'#fff':T.fg,
          background:on?PINK:'transparent',boxShadow:on?'none':'inset 0 0 0 1px '+A(T.fg,.18)}},t.term+(t.rising?' ↑':'')+(on?' ✕':''))})):null;
  return h(Fragment,null,shell(h(Fragment,null,
    h('div',{style:{display:'flex',alignItems:'center',gap:8}},flame,
      h('button',{onClick:onSeeAll?()=>{vibrate&&vibrate(5);onSeeAll()}:undefined,disabled:!onSeeAll,className:'act98',style:{flex:1,minWidth:0,textAlign:'left',color:T.fg,padding:0}},h('div',{style:{fontSize:17,fontWeight:800}},'Trending'),
        h('div',{style:{fontSize:11.5,color:T.sub,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},(curCat==='all'?'All your feeds':catName)+' · last '+winLabel)),
      pauseBtn,gearBtn,minBtn),
    chips,bars,
    p?h(Fragment,null,slide,titleEl,metaEl,aiLine):empty,
    up.length||onSeeAll?h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:2}},
      h('span',{style:{fontSize:12,fontWeight:700,color:T.sub,textTransform:'uppercase',letterSpacing:'.04em'}},up.length?'Up next':''),
      onSeeAll?h('button',{onClick:()=>{vibrate&&vibrate(5);onSeeAll()},className:'act95',style:{fontSize:13,fontWeight:650,color:T.accent||'#0a84ff'}},'See all ›'):null):null,
    up,topics)),sheet);
}

window.InstaTrendWidget={TrendWidget,POS};
})();
