/* Evolve — Watch: the day as posters you tap to play, for people who'd rather watch than read (a Home widget)
   - Videos come from the YouTube channels you follow in My Routine; the photo stories from your papers.
   - "Show me" chips pick the subjects (cfg.likes). News & politics, which also takes crime and war wherever they were filed,
     is off until you turn it on.
   - A cover, a strip of Shorts, longer videos, then photo stories. Small is the cover, Medium and Large show more.
   - A video you played is gone from the wall the next time Home opens; one you marked Done goes at once. Instagram reels are left out unless they can play here (reels from your Mac).
   Loaded after home-widgets.js and front-page.js, before app.js; app.js globals (h, hexA, skR, entryThumb…) are used at call time. */
(function(){
'use strict';
const {useState,useEffect,useMemo}=React;
const HOUR=3600000,DAY=24*HOUR;
const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
const R=n=>typeof skR==='function'?skR(n):n;
const vib=n=>{try{vibrate&&vibrate(n)}catch(e){}};
const clamp=n=>({display:'-webkit-box',WebkitLineClamp:n,WebkitBoxOrient:'vertical',overflow:'hidden'});
const SERIF="'Lora',Georgia,serif";

/* ---------- subjects ---------- */
/* [id, name, poster colour when a picture is missing, words in English and romanised or native Telugu] */
const SUBJECTS=[
  ['tech','Tech & AI','#17407a',/\b(ai|tech|apple|iphone|ipad|homepod|mac|android|google|samsung|galaxy|phones?|mobiles?|laptops?|app|apps|chatgpt|openai|claude|gemini|gadgets?|software|robots?|chips?|coding|pc)\b/i],
  ['money','Money','#14573c',/\b(money|stocks?|markets?|invest\w*|wealth|gst|banks?|upi|emi|ipo|econom\w*|business|compan(y|ies)|crores?|startups?|finance|tax|salary|gold|brands?)\b/i],
  ['sports','Sports','#8a3a12',/\b(cricket|ipl|odi|t20|tests?|football|tennis|kohli|rohit|bumrah|dhoni|fifa|world cup|olympics?|chess)\b/i],
  ['cinema','Cinema','#5b2170',/\b(movies?|films?|cinema|trailer|teaser|actors?|actress|box office|ott|songs?|director)\b/i],
  ['health','Health & food','#0f6168',/\b(health\w*|food|diet|protein|sugar|gym|workout|fitness|doctors?|sleep|weight|recipe|skin|hormones?|eat|eating)\b/i],
  ['people','People & ideas','#7a2444',/\b(podcasts?|interview|life|lives|mindset|habits?|career|parenting|relationship|success|motivation|stor(y|ies)|raj shamani|diary of a ceo)\b/i],
  ['travel','Travel','#1c5a80',/\b(travel\w*|trip|tour|flights?|visa|turkey|japan|europe|dubai|vlog|anveshana|hotels?|beach)\b/i],
  ['news','News & politics','#3a3f4a',/\b(news|politic\w*|minister|cm|pm|modi|trump|congress|bjp|election\w*|parliament|government|israel\w*|iran\w*|pakistan|china|russia|ukraine|supreme court|strikes?)\b/i]];
const SUB=Object.fromEntries(SUBJECTS.map(s=>[s[0],s]));
const LIGHT=SUBJECTS.map(s=>s[0]).filter(k=>k!=='news');
/* goes to News & politics whatever else the words say */
const HEAVY=/\b(wars?|bomb(s|ed|ing|ings|er|ers)?|missiles?|airstrikes?|air strikes?|nuclear|killed|kills?|dead|deaths?|dies|died|murder\w*|shot dead|raped?|rapes|assault\w*|suicide|hanging|accident|crash(es|ed)?|avalanches?|terror\w*|attack(s|ed)?|arrest(s|ed)?|drown(s|ed)?|hostages?|khamenei|netanyahu|trump)\b|హత్య|మృతి|ఆత్మహత్య|అత్యాచార|యుద్ధ|దాడి|ప్రమాద|అరెస్ట్|అరెస్టు/i;
const score=(t,re)=>(String(t).match(new RegExp(re.source,'gi'))||[]).length;
const best=t=>{let k='',n=0;SUBJECTS.forEach(s=>{const c=score(t,s[3]);if(c>n){n=c;k=s[0]}});return k};
/* what a channel is mostly about, from its name and its recent titles */
function channelSubject(it,entries){
  const nm=best(it.name||'');if(nm)return nm;
  const n={};(entries||[]).slice(0,15).forEach(e=>{const t=e.title||'',k=HEAVY.test(t)?'news':best(t);if(k)n[k]=(n[k]||0)+1});
  return Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||'people'}
const videoSubject=(title,channel)=>HEAVY.test(title)||channel==='news'?'news':best(title)||channel;
const PAPER_TOPIC={Business:'money','Real estate':'money',Sports:'sports',Cinema:'cinema',Health:'health',Women:'health',Technology:'tech','Education & Jobs':'people',Youth:'people'};
const storySubject=s=>HEAVY.test(s.title+' '+(s.desc||''))?'news':PAPER_TOPIC[s.topic]||'news';

/* ---------- what goes on the wall ---------- */
const ytId=u=>(String(u||'').match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/)([\w-]{11})/)||[])[1]||'';
const isShort=e=>!!e.short||/\/shorts\//.test(e.url||'');
const playable=e=>!!ytId(e.url)||!!e.videoSrc||!!(window.macReelSrc&&window.macReelSrc(e.url));
/* best first, but channels and subjects take turns */
function mix(list,n){
  const left=list.slice(),out=[];
  while(left.length&&out.length<n){const near=out.slice(-3);let bi=0,bs=-Infinity;
    left.forEach((v,i)=>{const s=v.rank-3*out.filter(o=>o.p.it.id===v.p.it.id).length-1.2*near.filter(o=>o.sub===v.sub).length;if(s>bs){bs=s;bi=i}});
    out.push(left.splice(bi,1)[0])}
  return out}
/* videos played from here, kept on this device for a month */
const PLAYED='insta_watch_played';
const played=()=>{try{const m=JSON.parse(localStorage.getItem(PLAYED)||'{}'),o={};Object.keys(m).forEach(u=>{if(Date.now()-m[u]<30*DAY)o[u]=m[u]});return o}catch(e){return{}}};
const notePlayed=u=>{try{localStorage.setItem(PLAYED,JSON.stringify(Object.assign(played(),{[u]:Date.now()})))}catch(e){}};
function pickVideos(brief,likes,now,gone){
  const feeds=brief.feeds||{},seen=brief.seen||{},fav=new Set(brief.favorites||[]),had=new Set(),all=[];
  (brief.items||[]).forEach(it=>{if(it.muted)return;const es=(feeds[it.id]||{}).entries||[];let ch='';
    es.forEach(e=>{const t=e&&e.publishedMs||0;if(!e||!e.url||had.has(e.url)||seen[e.url]||(gone&&gone[e.url])||!playable(e)||t>now+HOUR)return;
      const sh=isShort(e),age=(now-t)/HOUR;if(age>(sh?4:21)*24)return;had.add(e.url);
      ch=ch||channelSubject(it,es);const sub=videoSubject(e.title||'',ch);if(likes.indexOf(sub)<0)return;
      all.push({p:{e,it},sub,sh,rank:Math.log10(10+(e.views||0))-age/(sh?30:110)+(fav.has(it.id)?1:0)})})});
  const long=mix(all.filter(v=>!v.sh),12),shorts=mix(all.filter(v=>v.sh),14);
  return{cover:long[0]||shorts[0]||null,long:long.slice(1),shorts:long[0]?shorts:shorts.slice(1)}}
function pickStories(st,prefs,likes){
  const N=window.InstaNews;if(!N)return[];const k=N._kit,per={};
  return k.entriesFor(st,Object.assign({},prefs,{paper:'all',order:'trend',topics:[]})).filter(e=>e.s.img&&!k.isRead(e.s.id)).map(e=>({e,sub:storySubject(e.s)}))
    .filter(x=>likes.indexOf(x.sub)>=0&&(per[x.sub]=(per[x.sub]||0)+1)<=3).slice(0,8)}

/* ---------- pictures ---------- */
/* tries each address in turn. YouTube answers a missing size with a grey 120px picture, which counts as missing */
function Pic({srcs,style}){
  const list=srcs.filter(Boolean),[i,setI]=useState(0);useEffect(()=>setI(0),[list[0]]);
  if(i>=list.length)return null;
  return h('img',{src:list[i],alt:'',loading:'lazy',referrerPolicy:'no-referrer',draggable:false,onError:()=>setI(i+1),
    onLoad:e=>{if(/ytimg/.test(list[i])&&e.target.naturalWidth<=120)setI(i+1)},style:Object.assign({position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'},style)})}
const yt=(e,...sizes)=>{const v=ytId(e.url);return v?sizes.map(s=>'https://i.ytimg.com/vi/'+v+'/'+s+'.jpg'):[typeof entryThumb==='function'?entryThumb(e):e.thumb]};
const tall=e=>yt(e,'oar2','hq720','mqdefault'),wide=e=>yt(e,'maxresdefault','hq720','mqdefault');

const titleOf=p=>{const t=String(p.e.title||'').replace(/<[^>]*>/g,' ');const c=(typeof cleanEntryTitle==='function'?cleanEntryTitle(t,p.it.name):t)||t;
  return c.replace(/#[\p{L}\p{M}\p{N}_]+/gu,'').replace(/\s*\|\s*[^|]*$/,m=>c.length>46?'':m).replace(/\s+/g,' ').replace(/[\s|·-]+$/,'').trim()||p.it.name};
const nameOf=p=>String(p.it.name||'').replace(/\s·\s\w+$/,'').trim();
const views=e=>e.views&&window.InstaTrending?window.InstaTrending.util.fmtN(e.views)+' views':'';
const ago=e=>typeof fmtAgo==='function'&&e.publishedMs?fmtAgo(e.publishedMs):'';
const Play=({s,style})=>h('span',{'aria-hidden':true,style:Object.assign({width:s,height:s,borderRadius:'50%',background:'#fff',color:'#111',display:'grid',placeItems:'center',flexShrink:0},style)},
  h('svg',{width:s*.46,height:s*.46,viewBox:'0 0 24 24',fill:'currentColor',style:{marginLeft:s*.05}},h('path',{d:'M6 3.5v17a1 1 0 0 0 1.5.9l14-8.5a1 1 0 0 0 0-1.8l-14-8.5A1 1 0 0 0 6 3.5z'})));
const WHITE={color:'#fff',textAlign:'left',padding:0,position:'relative',overflow:'hidden',display:'block'};

/* the cover: the sharp picture on top, melting into its own colours, the title as large as a magazine's */
function Cover({v,onPlay}){
  const e=v.p.e,t=titleOf(v.p);
  return h('button',{onClick:onPlay,className:'act98','aria-label':'Play '+t,style:Object.assign({},WHITE,{width:'100%',aspectRatio:'4 / 5',maxHeight:560,borderRadius:R(24),background:SUB[v.sub][2]})},
    h(Pic,{srcs:v.sh?tall(e):yt(e,'hq720','mqdefault'),style:v.sh?null:{filter:'blur(26px) saturate(1.3)',transform:'scale(1.25)'}}),
    v.sh?null:h('span',{style:{position:'absolute',left:0,right:0,top:0,aspectRatio:'16 / 10',WebkitMaskImage:'linear-gradient(#000 72%,transparent)',maskImage:'linear-gradient(#000 72%,transparent)'}},h(Pic,{srcs:wide(e)})),
    h('span',{style:{position:'absolute',inset:0,background:'linear-gradient(transparent 38%,rgba(0,0,0,.58) 62%,rgba(0,0,0,.84))'}}),
    h('span',{style:{position:'absolute',left:18,right:18,bottom:18,display:'block'}},
      h('span',{style:Object.assign({fontFamily:SERIF,fontSize:t.length>58?25:31,fontWeight:700,lineHeight:1.16,letterSpacing:'-.01em',textWrap:'balance'},clamp(4))},t),
      h('span',{style:{display:'flex',alignItems:'center',gap:12,marginTop:14}},h(Play,{s:46}),
        h('span',{style:{minWidth:0,fontSize:13.5,lineHeight:1.35}},h('b',{style:clamp(1)},nameOf(v.p)),h('span',{style:{display:'block',opacity:.85}},[views(e),ago(e)].filter(Boolean).join(' · ')))))) }
function ShortCard({v,onPlay}){const t=titleOf(v.p);
  return h('button',{onClick:onPlay,className:'act97','aria-label':'Play '+t,style:Object.assign({},WHITE,{flex:'0 0 148px',height:263,borderRadius:R(18),background:SUB[v.sub][2],scrollSnapAlign:'start'})},
    h(Pic,{srcs:tall(v.p.e)}),h('span',{style:{position:'absolute',inset:0,background:'linear-gradient(transparent 42%,rgba(0,0,0,.82))'}}),
    h('span',{style:{position:'absolute',left:12,right:10,bottom:12}},h('span',{style:Object.assign({fontSize:14.5,fontWeight:750,lineHeight:1.25},clamp(3))},t),h('span',{style:Object.assign({fontSize:12,opacity:.85,marginTop:4},clamp(1))},nameOf(v.p))))}
function LongCard({T,v,onPlay}){const e=v.p.e,t=titleOf(v.p);
  return h('button',{onClick:onPlay,className:'act98','aria-label':'Play '+t,style:{display:'block',width:'100%',textAlign:'left',padding:0,color:T.fg}},
    h('span',{style:{display:'block',position:'relative',aspectRatio:'16 / 9',borderRadius:R(18),overflow:'hidden',background:SUB[v.sub][2]}},h(Pic,{srcs:wide(e)}),h(Play,{s:38,style:{position:'absolute',right:12,bottom:12}})),
    h('span',{style:Object.assign({fontFamily:SERIF,fontSize:19,fontWeight:700,lineHeight:1.24,marginTop:10},clamp(2))},t),
    h('span',{style:Object.assign({fontSize:13,color:T.sub,marginTop:3},clamp(1))},[nameOf(v.p),views(e),ago(e)].filter(Boolean).join(' · ')))}
function StoryCard({x,onOpen}){const k=window.InstaNews._kit,s=x.e.s,te=k.hasTelugu(s.title),n=x.e.c?x.e.c.papers.length:1;
  return h('button',{onClick:onOpen,className:'act98',style:Object.assign({},WHITE,{flex:'0 0 78%',aspectRatio:'4 / 5',borderRadius:R(22),background:SUB[x.sub][2],scrollSnapAlign:'start'})},
    h(Pic,{srcs:[k.bigImg(s),s.img]}),h('span',{style:{position:'absolute',inset:0,background:'linear-gradient(transparent 36%,rgba(0,0,0,.86))'}}),
    h('span',{style:{position:'absolute',left:16,right:16,bottom:16}},h('span',{style:Object.assign({fontFamily:te?k.fontFor(s.title):SERIF,fontSize:te?20:23,fontWeight:700,lineHeight:te?1.42:1.2},clamp(4))},s.title),
      h('span',{style:{display:'block',fontSize:13,opacity:.88,marginTop:8}},k.PAPERS[k.pk(s)].name+(n>1?' and '+(n-1)+' more':''))))}

/* ---------- the widget ---------- */
function Widget({T,w,ctx,onCfg}){
  const N=window.InstaNews,k=N._kit,st=N.useStore(),[prefs]=k.usePrefs();k.useNewsBoot();
  const cfg=w.cfg||{},likes=(Array.isArray(cfg.likes)?cfg.likes:LIGHT).filter(x=>SUB[x]),key=likes.join(),size=w.size||'m';
  const brief=ctx.brief||{},[gone]=useState(played);
  const V=useMemo(()=>pickVideos(brief,likes,Date.now(),gone),[brief.items,brief.feeds,brief.seen,brief.favorites,key]);
  const S=useMemo(()=>size==='s'?[]:pickStories(st,prefs,likes),[st.v,prefs,key,size]);
  const long=V.long.slice(0,size==='l'?6:2),shorts=size==='s'?[]:V.shorts.slice(0,size==='l'?14:8);
  const play=(list,i)=>{vib(6);notePlayed(list[i].p.e.url);ctx.watch(list.map(v=>v.p),i,{play:true})};
  const toggle=id=>{vib(4);const on=likes.indexOf(id)>=0;if(on&&likes.length===1){ctx.toast('Keep at least one on');return}onCfg({likes:on?likes.filter(x=>x!==id):likes.concat([id])})};
  const openStory=x=>{vib(5);k.markRead([x.e.s.id].concat(x.e.c?x.e.c.members.map(m=>m.id):[]));
    try{sessionStorage.setItem('insta_news_tab','shorts');sessionStorage.removeItem('insta_news_quick')}catch(e){}N.openStory(x.e.s.id);ctx.openScope('news')};
  const head=t=>h('h3',{style:{margin:'22px 0 10px',fontSize:18,fontWeight:800,lineHeight:1.2,color:T.fg}},t);
  const strip={display:'flex',gap:10,overflowX:'auto',scrollSnapType:'x proximity',scrollPaddingLeft:16,margin:'0 -16px',padding:'0 16px',scrollbarWidth:'none'};
  const coverList=V.cover?[V.cover].concat(V.long):[];
  return h('section',{'aria-label':'Watch',style:{margin:'0 16px 26px',color:T.fg}},
    h('div',{style:{display:'flex',alignItems:'center',minHeight:44}},h('h2',{style:{flex:1,margin:0,fontFamily:SERIF,fontSize:28,fontWeight:700,lineHeight:1.15}},'Watch'),window.InstaHomeWidgets?h(window.InstaHomeWidgets.MinBtn,{style:{margin:0}}):null),
    h('div',{role:'group','aria-label':'Show me',className:'sy',style:Object.assign({},strip,{gap:8,paddingTop:4,paddingBottom:14,scrollSnapType:'none'})},SUBJECTS.map(([id,name])=>{const on=likes.indexOf(id)>=0;
      return h('button',{key:id,'aria-pressed':on,onClick:()=>toggle(id),className:'act95',style:{flexShrink:0,height:40,padding:'0 15px',borderRadius:R(20),fontSize:14,fontWeight:700,whiteSpace:'nowrap',
        background:on?T.fg:'transparent',color:on?T.bg:T.sub,boxShadow:on?'none':'inset 0 0 0 1.5px '+A(T.fg,.18)}},name)})),
    V.cover?h(Cover,{v:V.cover,onPlay:()=>play(coverList,0)})
      :h('div',{style:{background:T.card,borderRadius:R(20),padding:'18px 16px',fontSize:14.5,lineHeight:1.5,color:T.sub}},(brief.items||[]).some(it=>it.kind==='youtube')?'You’ve watched everything new here. Turn on another subject above, or come back later.':'Follow a few YouTube channels in My Routine and their videos show up here.'),
    shorts.length?[h('div',{key:'h'},head('Quick ones')),h('div',{key:'s',className:'sy',style:strip},shorts.map((v,i)=>h(ShortCard,{key:v.p.e.url,v,onPlay:()=>play(V.shorts,i)})))]:null,
    size!=='s'&&long.length?[h('div',{key:'h'},head('Worth sitting down for')),h('div',{key:'l',style:{display:'grid',gap:20}},long.map((v,i)=>h(LongCard,{key:v.p.e.url,T,v,onPlay:()=>play(coverList,i+1)})))]:null,
    S.length?[h('div',{key:'h'},head('From your papers')),h('div',{key:'p',className:'sy',style:strip},S.map(x=>h(StoryCard,{key:x.e.s.id,x,onOpen:()=>openStory(x)})))]:null)}

window.InstaWatch={Widget,_pick:pickVideos,_subject:videoSubject,_story:storySubject,SUBJECTS};
})();
