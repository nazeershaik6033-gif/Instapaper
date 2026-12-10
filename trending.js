/* Evolve — My Routine › Favorites › Trending
   What is trending across the accounts you follow, what the views are, and what to watch next.
   - Hot topics: words and phrases that several accounts posted about in the period, with ↑ when they are new or rising
     against the period before. Tap a topic to see only its posts.
   - Trending now: posts ranked by a trend score (views per hour, views gained since the last refreshes, how far a video
     beats its channel's usual views, topic heat and freshness). Sort by Trend · Views · Views/hr.
   - Views: total views of the period's videos, the fastest video, and channels ranked by views.
   - Recommended for you: unwatched posts that match what you finish, your favorites and the trends.
   - Suggestions: small things to do (add a breakout channel to Favorites, unsubscribe from one you never open…).
   - ✦ AI briefing (Gemini or OpenRouter key, Settings → AI): a short summary of the trends, picks with reasons and tips.
   Views come from YouTube's feeds (every refresh carries each video's current count); other apps' feeds have no
   counts, so their posts trend by topic and freshness. The app keeps a small view history on this device
   (localStorage) to measure growth between refreshes.
   Loaded before favorites.js and app.js; app.js globals (h, Icons, srcOf, SRC_DEF, SRC_ICON, AvatarPic, fmtAgo, entryThumb,
   isShortEntry, cleanEntryTitle, hexA, isDarkTheme, vibrate, aiChat, aiModelLabel, ytIdOf) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useMemo,useRef}=React;
const HOUR=3600000,DAY=86400000;

/* ============================== view history (this device) ============================== */
/* { v:1, u: { url: [[time, views], …] } } — a point is added when the count changed and the last one is ≥ 20 min old */
const VKEY='insta_views_v1';
let VH=null,vT=0;
function vload(){if(VH)return VH;try{VH=JSON.parse(localStorage.getItem(VKEY)||'{}')||{}}catch(e){VH={}}if(!VH.u)VH.u={};return VH}
function vsave(){try{
  const u=VH.u,cut=Date.now()-10*DAY,keys=Object.keys(u);
  for(const k of keys){const pts=u[k].filter(p=>p[0]>=cut);if(pts.length)u[k]=pts.slice(-8);else delete u[k]}
  const left=Object.keys(u);
  if(left.length>2500){left.sort((a,b)=>u[a][u[a].length-1][0]-u[b][u[b].length-1][0]);left.slice(0,left.length-2500).forEach(k=>delete u[k])}
  localStorage.setItem(VKEY,JSON.stringify(VH))}catch(e){}}
function recordViews(feeds){
  clearTimeout(vT);
  vT=setTimeout(()=>{try{
    const H=vload(),now=Date.now();let changed=false;
    for(const id in (feeds||{})){const c=feeds[id];
      for(const e of ((c&&c.entries)||[])){if(!e||!e.url||!e.views)continue;
        const at=Math.min(now,(c.fetchedAt||now));const pts=H.u[e.url]||(H.u[e.url]=[]);const last=pts[pts.length-1];
        if(!last||(last[1]!==e.views&&at-last[0]>=20*60000)){pts.push([at,e.views]);changed=true}}}
    if(changed)vsave();
  }catch(e){}},1500);
}
/* views gained over the last few hours, from the history (or null when there is no older point yet) */
function viewGain(url,views){
  const pts=(vload().u[url])||[];if(!views||pts.length<1)return null;
  const now=Date.now();
  let ref=null;for(const p of pts){if(now-p[0]>=45*60000&&now-p[0]<=30*HOUR)ref=ref&&Math.abs(now-ref[0]-6*HOUR)<Math.abs(now-p[0]-6*HOUR)?ref:p}
  if(!ref||views<=ref[1])return null;
  const hrs=Math.max(.75,(now-ref[0])/HOUR);
  return{gain:views-ref[1],hrs,perHr:(views-ref[1])/hrs};
}

/* ============================== small helpers ============================== */
const appLabel=k=>k==='x'?'X':((typeof SRC_DEF!=='undefined'&&SRC_DEF.find(x=>x[0]===k))||[0,k])[1];
const appIcon=(k,s)=>typeof SRC_ICON!=='undefined'&&SRC_ICON[k]?SRC_ICON[k](s):null;
const nameOf=it=>String((it&&it.name)||'Account').replace(/\s·\s(YouTube|Instagram|X|Threads|Bluesky|Mastodon|Reddit|Telegram|Substack)$/,'');
const stripHtml=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
const titleOf=p=>{const t=stripHtml(p.e.title||'');const c=typeof cleanEntryTitle==='function'?cleanEntryTitle(t,p.it&&p.it.name):t;
  return(c||stripHtml(p.e.caption||p.e.excerpt||'').slice(0,110)||'Post').trim()};
const thumbOf=p=>(typeof entryThumb==='function'?entryThumb(p.e):p.e.thumb)||'';
const ago=ms=>ms?(typeof fmtAgo==='function'?fmtAgo(ms):new Date(ms).toLocaleString()):'';
const aiKeyed=S=>!!S&&(S.aiProvider==='gemini'?!!S.geminiKey:!!S.aiKey);
const isYt=p=>typeof ytIdOf==='function'?!!ytIdOf(p.e.url):/youtu/.test(p.e.url||'');
const isShort=p=>typeof isShortEntry==='function'?isShortEntry(p.e):!!p.e.short;
const src=it=>typeof srcOf==='function'?srcOf(it):(it&&it.kind)||'';
const fmtN=n=>{n=Math.round(n||0);if(n>=1e9)return(n/1e9).toFixed(n>=1e10?0:1).replace(/\.0$/,'')+'B';if(n>=1e6)return(n/1e6).toFixed(n>=1e7?0:1).replace(/\.0$/,'')+'M';
  if(n>=1e3)return(n/1e3).toFixed(n>=1e4?0:1).replace(/\.0$/,'')+'K';return String(n)};
const median=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
function parseJson(t){const s=String(t||'');const m=s.match(/\{[\s\S]*\}|\[[\s\S]*\]/);if(!m)return null;try{return JSON.parse(m[0])}catch(e){return null}}
const keep=(k,v)=>{try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}};
const kept=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};

/* ============================== topics ============================== */
const STOP=new Set(('a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its just me more most my no not '+
  'of on or our out over she so some than that the their them then there these they this to too up us was we were what when where which who why will with you your '+
  'all any about after again also am back before being both each even every few get got here him himself let like made make many much must new now off once one only '+
  'other own same should since still such take very via want way well while would yet ever never always really today tomorrow yesterday day days week time year years '+
  'video videos shorts short reel reels live stream streaming full episode ep part official clip clips watch subscribe channel latest update updates vlog trailer teaser '+
  'shortsfeed viral trending youtube instagram telegram post posts thread news breaking hd 4k ft feat vs amp http https www com best top first last big').split(' '));
function termsOf(p){
  const text=(titleOf(p)+' '+stripHtml(p.e.excerpt||p.e.caption||'').slice(0,160)).toLowerCase().replace(/#/g,' ');
  const toks=(text.match(/[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}'’.-]*/gu)||[]).map(w=>w.replace(/['’.-]+$/,'').replace(/['’]s$/,''));
  const out=new Set();let prev='';
  for(const w of toks){
    const num=/^\d+$/.test(w);
    if(STOP.has(w)||(!num&&w.length<3)||(num&&(w.length<2||w.length>4))){prev='';continue}
    if(!num)out.add(w);
    if(prev&&!(num&&/^\d+$/.test(prev)))out.add(prev+' '+w);
    prev=w}
  return out;
}
/* topics: terms posted by ≥ 2 accounts, scored by accounts and freshness; ↑ when new or doubled against the previous period */
function hotTopics(posts,prevPosts,now){
  const acc=new Map(),prevAcc=new Map();
  const add=(m,p,fresh)=>{for(const t of p._t||termsOf(p)){let r=m.get(t);if(!r)m.set(t,r={ids:new Set(),n:0,fresh:0,posts:[]});r.ids.add(p.it.id);r.n++;r.fresh+=fresh;if(r.posts.length<40)r.posts.push(p)}};
  posts.forEach(p=>add(acc,p,Math.exp(-Math.max(0,now-(p.e.publishedMs||0))/(18*HOUR))));
  prevPosts.forEach(p=>add(prevAcc,p,0));
  const minAcc=new Set(posts.map(p=>p.it.id)).size>=4?2:1;
  let list=[...acc.entries()].filter(([t,r])=>r.ids.size>=minAcc&&r.n>=2).map(([t,r])=>{
    const prev=prevAcc.get(t);const pa=prev?prev.ids.size:0;
    const bigram=t.indexOf(' ')>0;
    return{term:t,accounts:r.ids.size,posts:r.n,prev:pa,rising:pa===0||r.ids.size>=pa*2,
      score:r.ids.size*2+Math.min(r.n,12)*.35+r.fresh*.8+(bigram?1.2:0)+(pa===0?1:r.ids.size>pa?.5:0)}});
  list.sort((a,b)=>b.score-a.score);
  /* a word is dropped when a phrase that contains it covers nearly the same posts */
  const out=[];
  const same=(a,b)=>{const A=acc.get(a.key||a.term).posts,B=new Set(acc.get(b.key||b.term).posts);let n=0;A.forEach(p=>{if(B.has(p))n++});return n>=Math.max(A.length,B.size)*.75};
  for(const x of list){
    const w=x.term.split(' ');
    if(out.some(o=>o.term.split(' ').length>w.length&&w.every(t=>o.term.split(' ').includes(t))&&same(o,x)))continue;
    if(w.length>1){
      const j=out.findIndex(o=>{const ow=o.term.split(' ');return ow.length>1&&same(o,x)&&(ow[ow.length-1]===w[0]||w[w.length-1]===ow[0])});
      if(j>=0){const o=out[j],ow=o.term.split(' ');o.key=o.key||o.term;o.term=ow[ow.length-1]===w[0]?ow.concat(w.slice(1)).join(' '):w.concat(ow.slice(1)).join(' ');continue}
      for(let i=out.length-1;i>=0;i--){const o=out[i];if(o.term.indexOf(' ')<0&&w.includes(o.term)&&same(x,o))out.splice(i,1)}
    }
    out.push(x);if(out.length>=14)break;
  }
  out.forEach(o=>{o.match=o.key||o.term});
  return out;
}

/* ============================== scoring ============================== */
/* each video: views, views/hour since it came out, views gained since earlier refreshes, and × its channel's usual views */
function enrich(posts,allByAcct,now){
  const base=new Map();
  for(const [id,list] of allByAcct){const v=list.filter(e=>e.views&&now-(e.publishedMs||0)>=36*HOUR).map(e=>e.views);base.set(id,median(v.length>=3?v:list.filter(e=>e.views).map(e=>e.views)))}
  for(const p of posts){
    p._t=termsOf(p);
    const v=p.e.views||0;p.views=v;
    const ageH=Math.max(.5,(now-(p.e.publishedMs||now))/HOUR);p.ageH=ageH;
    p.vph=v?v/ageH:0;
    p.gain=v?viewGain(p.e.url,v):null;
    const b=base.get(p.it.id)||0;p.ratio=v&&b?v/b:0;
  }
  return posts;
}
function trendScore(p,heat){
  let s=0;
  if(p.views){s+=Math.log10(1+p.vph)*2;if(p.gain)s+=Math.log10(1+p.gain.perHr)*1.6;if(p.ratio>=1.2)s+=Math.min(p.ratio,6)*.9}
  let th=0;for(const t of p._t){const x=heat.get(t);if(x)th+=x}
  s+=Math.min(th,8)*.7;
  s+=2*Math.exp(-p.ageH/20);
  return s;
}

/* ============================== interests (what you finish) ============================== */
function interestProfile(known,isDone,favIds){
  const w=new Map(),acct=new Map(),fav=new Set(favIds||[]);
  const doneP=known.filter(p=>isDone(p));
  for(const p of doneP){for(const t of (p._t||termsOf(p))){const r=w.get(t);if(r){r.n++;}else w.set(t,{n:1,ex:p})}
    acct.set(p.it.id,(acct.get(p.it.id)||0)+1)}
  const perAcct=new Map();known.forEach(p=>perAcct.set(p.it.id,(perAcct.get(p.it.id)||0)+1));
  return{w,acct,perAcct,fav,doneN:doneP.length};
}
function recommend(posts,prof,heat,isDone,hot){
  const out=[];
  for(const p of posts){
    if(isDone(p))continue;
    let s=0,why='',best=0;
    for(const t of p._t){const r=prof.w.get(t);if(r){const v=r.n*(t.indexOf(' ')>0?2:1);s+=v;if(v>best&&r.ex.e.url!==p.e.url){best=v;why='Because you watched “'+titleOf(r.ex).slice(0,48)+'”'}}}
    s=Math.min(s,10);
    const d=prof.acct.get(p.it.id)||0,n=prof.perAcct.get(p.it.id)||0;
    if(d>=2){s+=Math.min(d,6)*.8;if(!why||d>=4)why='You finish '+(n&&d/n>=.5?'most':'many')+' of '+nameOf(p.it)+'’s posts'}
    if(prof.fav.has(p.it.id)){s+=2;if(!why)why='From your favorites'}
    const ts=p.trend||0;s+=ts*.35;
    if(!why&&hot.has(p))why=p.ratio>=1.5?Math.round(p.ratio*10)/10+'× '+nameOf(p.it)+'’s usual views':'Trending in your feed';
    if(s>1.5&&why)out.push({p,s,why});
  }
  return out.sort((a,b)=>b.s-a.s).slice(0,10);
}

/* ============================== AI briefing ============================== */
const AI_KEY='insta_trend_ai';
async function aiBrief(S,{trend,topics,prof,favNames,windowLabel}){
  const lines=trend.slice(0,25).map((p,i)=>i+'. '+titleOf(p).slice(0,110)+' | '+nameOf(p.it)+' ('+appLabel(src(p.it))+')'+
    (p.views?' | '+fmtN(p.views)+' views, '+fmtN(p.vph)+'/hr'+(p.gain?', +'+fmtN(p.gain.gain)+' in '+Math.round(p.gain.hrs)+'h':'')+(p.ratio>=1.3?', '+p.ratio.toFixed(1)+'× usual':''):'')+
    ' | '+ago(p.e.publishedMs));
  const tps=topics.slice(0,10).map(t=>t.term+' ('+t.accounts+' accounts'+(t.rising?', rising':'')+')');
  const likes=[...prof.w.entries()].sort((a,b)=>b[1].n-a[1].n).slice(0,14).map(x=>x[0]);
  const out=await aiChat(S,[{role:'system',content:'You are a sharp media analyst for one person. You look at the posts and videos from the accounts they follow and tell them what is trending, what the view numbers mean, and what to watch next. Reply with JSON only.'},
    {role:'user',content:'Period: '+windowLabel+'.\n\nTrending posts (index | title | account | views):\n'+lines.join('\n')+
      '\n\nHot topics across accounts: '+(tps.join('; ')||'(none)')+
      '\nTopics I usually finish: '+(likes.join(', ')||'(unknown yet)')+
      '\nMy favorite accounts: '+(favNames.slice(0,15).join(', ')||'(none)')+
      '\n\nReply ONLY with JSON like {"summary":"2-3 sentences on what is trending and why, mention the numbers","trends":[{"topic":"short name","why":"max 14 words"}],"picks":[{"i":3,"why":"why I should watch it, max 12 words"}],"suggestions":["one concrete tip, max 18 words"]}. Up to 5 trends, 5 picks (best first, use the indexes above), 3 suggestions. Write in the language of most titles.'}],1400);
  const j=parseJson(out);if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('The AI reply could not be read');
  return{summary:String(j.summary||'').slice(0,700),
    trends:(Array.isArray(j.trends)?j.trends:[]).slice(0,6).map(x=>({topic:String(x.topic||'').slice(0,40),why:String(x.why||'').slice(0,140)})).filter(x=>x.topic),
    picks:(Array.isArray(j.picks)?j.picks:[]).slice(0,6).map(x=>{const p=trend[Number(x.i)];return p?{url:p.e.url,why:String(x.why||'').slice(0,120)}:null}).filter(Boolean),
    suggestions:(Array.isArray(j.suggestions)?j.suggestions:[]).slice(0,4).map(x=>String(x).slice(0,200)).filter(Boolean)};
}

/* ============================== the Trending tab ============================== */
const WINDOWS=[['24h','24 hours',DAY],['3d','3 days',3*DAY],['7d','7 days',7*DAY]];
const SORTS=[['trend','Trend'],['views','Views'],['vph','Views/hr']];

function Trending({T,S,brief,onBrief,items,groups,favIds,getPosts,dataKey,isDone,onOpen,onWatch,padTop,padBottom,toastFn}){
  const [win,setWinS]=useState(()=>{const v=kept('insta_trend_w','24h');return WINDOWS.some(w=>w[0]===v)?v:'24h'});
  const [scope,setScopeS]=useState(()=>kept('insta_trend_s','all'));
  const [sort,setSortS]=useState(()=>kept('insta_trend_o','trend'));
  const [topic,setTopic]=useState('');
  const [more,setMore]=useState(false);
  const [tick,setTick]=useState(0);
  const [aiAll,setAiAll]=useState(()=>{try{return JSON.parse(kept(AI_KEY,'{}'))||{}}catch(e){return{}}});
  const [aiBusy,setAiBusy]=useState(false);const [aiErr,setAiErr]=useState('');
  const alive=useRef(true);useEffect(()=>()=>{alive.current=false},[]);
  useEffect(()=>{const iv=setInterval(()=>setTick(t=>t+1),5*60000);return()=>clearInterval(iv)},[]);
  const setWin=v=>{setWinS(v);keep('insta_trend_w',v);setTopic('')};
  const setScope=v=>{setScopeS(v);keep('insta_trend_s',v);setTopic('')};
  const setSort=v=>{setSortS(v);keep('insta_trend_o',v)};
  const span=(WINDOWS.find(w=>w[0]===win)||WINDOWS[0])[2];
  const useFav=scope==='fav'&&(favIds||[]).length>0;
  const ids=useFav?favIds:null;

  const data=useMemo(()=>{
    const now=Date.now();
    const known=getPosts(now-30*DAY,now+HOUR,ids).filter(p=>!p.card); // a month: interests, channel baselines, suggestions
    const posts=known.filter(p=>(p.e.publishedMs||0)>=now-span).map(p=>Object.assign({},p));
    const prev=known.filter(p=>{const t=p.e.publishedMs||0;return t<now-span&&t>=now-2*span});
    const byAcct=new Map();known.forEach(p=>{let l=byAcct.get(p.it.id);if(!l)byAcct.set(p.it.id,l=[]);l.push(p.e)});
    enrich(posts,byAcct,now);
    const topics=hotTopics(posts,prev,now);
    const heat=new Map();topics.forEach(t=>heat.set(t.match,t.accounts-1+(t.rising?.5:0)));
    posts.forEach(p=>{p.trend=trendScore(p,heat)});
    const ranked=posts.slice().sort((a,b)=>b.trend-a.trend);
    const hot=new Set(ranked.slice(0,Math.max(3,Math.ceil(posts.length/4))).filter(p=>p.ratio>=1.5||p.gain||p.vph>=1000||[...p._t].some(t=>(heat.get(t)||0)>=1)));
    known.forEach(p=>{if(!p._t)p._t=termsOf(p)});
    const prof=interestProfile(known,isDone,favIds);
    const recs=recommend(posts,prof,heat,isDone,hot);
    /* views */
    const vids=posts.filter(p=>p.views);
    const totalViews=vids.reduce((n,p)=>n+p.views,0);
    const fastest=vids.slice().sort((a,b)=>b.vph-a.vph)[0]||null;
    const chMap=new Map();vids.forEach(p=>{let r=chMap.get(p.it.id);if(!r)chMap.set(p.it.id,r={it:p.it,views:0,n:0,gain:0});r.views+=p.views;r.n++;if(p.gain)r.gain+=p.gain.gain});
    const channels=[...chMap.values()].sort((a,b)=>b.views-a.views).slice(0,8);
    /* suggestions */
    const tips=[];const fav=new Set(favIds||[]);
    const cold=[...byAcct.keys()].map(id=>{const ps=known.filter(p=>p.it.id===id);return{it:ps[0].it,n:ps.length,d:ps.filter(isDone).length}})
      .filter(x=>x.n>=8&&x.d===0&&!fav.has(x.it.id)&&!x.it.muted).sort((a,b)=>b.n-a.n).slice(0,2);
    const coldIds=new Set(cold.map(x=>x.it.id));
    const hotBy=new Map();posts.filter(p=>hot.has(p)&&!coldIds.has(p.it.id)).forEach(p=>{let r=hotBy.get(p.it.id);if(!r)hotBy.set(p.it.id,r={it:p.it,n:0});r.n++});
    [...hotBy.values()].filter(x=>!fav.has(x.it.id)).sort((a,b)=>b.n-a.n).slice(0,2).forEach(x=>{
      const r=posts.filter(p=>p.it.id===x.it.id&&p.ratio>=1.5).sort((a,b)=>b.ratio-a.ratio)[0];
      tips.push({k:'fav:'+x.it.id,it:x.it,icon:'heart',text:nameOf(x.it)+(r?' has a breakout video ('+r.ratio.toFixed(1)+'× its usual views)':' has '+x.n+' trending post'+(x.n===1?'':'s'))+'. Add it to Favorites?',act:'Add',
        run:()=>onBrief(b=>{const f=(b.favorites||[]).slice();if(!f.includes(x.it.id))f.push(x.it.id);return{...b,favorites:f}}),done:'Added '+nameOf(x.it)+' to Favorites'})});
    cold.forEach(x=>tips.push({k:'mute:'+x.it.id,it:x.it,icon:'mute',text:'You haven’t opened any of '+nameOf(x.it)+'’s last '+x.n+' posts. Unsubscribe to hide its updates?',act:'Unsubscribe',
      run:()=>onBrief(b=>({...b,items:(b.items||[]).map(i=>i.id===x.it.id?{...i,muted:true}:i)})),done:'Unsubscribed · '+nameOf(x.it)+' is hidden (Subscribe brings it back)'}));
    const unwatched=posts.filter(p=>hot.has(p)&&!isDone(p));
    if(unwatched.length>=3)tips.push({k:'unw',icon:'flame',text:unwatched.length+' trending posts in your feed are still unwatched. Start with the top one?',act:'Open',run:'top'});
    const big=topics.find(t=>t.accounts>=4);
    if(big)tips.push({k:'topic:'+big.term,icon:'news',text:'“'+big.term+'” is everywhere: '+big.accounts+' accounts posted about it. See only those posts?',act:'Show',run:'topic:'+big.term});
    return{posts,hot,topics,recs,prof,totalViews,vids:vids.length,fastest,channels,tips,accounts:new Set(posts.map(p=>p.it.id)).size};
  },[win,useFav,(favIds||[]).join(),tick,dataKey]);

  const [dismissed,setDismissed]=useState(()=>{try{return JSON.parse(kept('insta_trend_tipx','[]'))||[]}catch(e){return[]}});
  const dismiss=k=>{const n=dismissed.concat([k]).slice(-80);setDismissed(n);keep('insta_trend_tipx',n)};

  const sel=topic?data.topics.find(t=>t.term===topic):null;
  const list=useMemo(()=>{
    let l=sel?data.posts.filter(p=>p._t.has(sel.match)):data.posts;
    const f=sort==='views'?(p=>p.views||0):sort==='vph'?(p=>p.vph||0):(p=>p.trend||0);
    l=l.slice().sort((a,b)=>f(b)-f(a)||(b.e.publishedMs||0)-(a.e.publishedMs||0));
    if(sort!=='trend')l=l.filter(p=>p.views);
    return l;
  },[data,topic,sort]);

  const play=(p,from)=>{vibrate&&vibrate(5);
    if(isYt(p)&&onWatch){const vl=(from||list).filter(isYt);const i=vl.indexOf(p);onWatch(i>=0?vl:[p],Math.max(0,i));return}
    onOpen&&onOpen(p)};
  const windowLabel=(WINDOWS.find(w=>w[0]===win)||WINDOWS[0])[1].replace(/^/,'the last ');
  const aiK=scope+':'+win;const ai=aiAll[aiK];
  const askAi=async()=>{
    if(!aiKeyed(S)){toastFn&&toastFn('Add a Gemini or OpenRouter key in Settings → AI to get an AI briefing');return}
    if(!data.posts.length){toastFn&&toastFn('Nothing posted in this period yet');return}
    setAiBusy(true);setAiErr('');
    try{const favNames=(favIds||[]).map(id=>(items||[]).find(i=>i.id===id)).filter(Boolean).map(nameOf);
      const trend=data.posts.slice().sort((a,b)=>b.trend-a.trend);
      const r=await aiBrief(S,{trend,topics:data.topics,prof:data.prof,favNames,windowLabel});
      if(!alive.current)return;
      const n=Object.assign({},aiAll,{[aiK]:Object.assign(r,{at:Date.now(),model:typeof aiModelLabel==='function'?aiModelLabel(S):''})});
      setAiAll(n);keep(AI_KEY,n);
    }catch(e){if(alive.current)setAiErr((e&&e.message)||'The AI could not answer right now')}
    finally{if(alive.current)setAiBusy(false)}};

  /* ---------- pieces ---------- */
  const dk=typeof isDarkTheme==='function'&&isDarkTheme(T.id);
  const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
  const HOT='#ff5a36',UP='#1f9d55';
  const head=(t,right)=>h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'18px 16px 8px'}},
    h('span',{style:{flex:1,fontSize:13,fontWeight:800,letterSpacing:'.04em',textTransform:'uppercase',color:T.sub}},t),right||null);
  const seg=(opts,val,set)=>h('div',{style:{display:'flex',padding:3,borderRadius:12,background:A(T.fg,.07),gap:2}},
    opts.map(([k,l])=>h('button',{key:k,onClick:()=>{if(k!==val){vibrate&&vibrate(5);set(k)}},'aria-pressed':val===k,className:'act95',
      style:{padding:'6px 11px',borderRadius:9,fontSize:12.5,fontWeight:700,background:val===k?T.bg:'transparent',color:val===k?T.fg:T.sub,
        boxShadow:val===k?'0 1px 3px rgba(0,0,0,.12)':'none',whiteSpace:'nowrap'}},l)));
  const Ava=({it,size})=>h('span',{style:{display:'flex',width:size,height:size,borderRadius:'50%',overflow:'hidden',flexShrink:0,background:'#888',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:800,fontSize:size*.4}},
    typeof AvatarPic==='function'?h(AvatarPic,{it,fallback:nameOf(it).replace(/^@/,'').charAt(0).toUpperCase()}):nameOf(it).charAt(0));
  const tile=(label,value,sub)=>h('div',{style:{flex:'1 0 120px',minWidth:120,padding:'12px 13px',borderRadius:14,background:T.card}},
    h('div',{style:{fontSize:11.5,fontWeight:700,color:T.sub,letterSpacing:'.02em'}},label),
    h('div',{style:{fontSize:22,fontWeight:800,color:T.fg,marginTop:3,letterSpacing:'-.02em'}},value),
    sub?h('div',{style:{fontSize:11.5,color:T.sub,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},sub):null);
  const statLine=p=>{const bits=[];
    if(p.views)bits.push(h('span',{key:'v'},'👁 '+fmtN(p.views)+' views'));
    if(p.vph>=1&&p.views)bits.push(h('span',{key:'r'},fmtN(p.vph)+'/hr'));
    if(p.gain)bits.push(h('span',{key:'g',style:{color:UP,fontWeight:700}},'▲ +'+fmtN(p.gain.gain)+' in '+Math.round(p.gain.hrs)+'h'));
    if(p.ratio>=1.5)bits.push(h('span',{key:'x',style:{color:HOT,fontWeight:700}},p.ratio.toFixed(1)+'× usual'));
    return bits.length?h('div',{style:{display:'flex',flexWrap:'wrap',gap:'2px 10px',fontSize:12,color:T.sub,marginTop:4}},bits):null};
  const row=(p,i,from)=>{const th=thumbOf(p),done=isDone(p);
    return h('button',{key:p.e.url,onClick:()=>play(p,from),className:'act98',style:{display:'flex',gap:12,width:'100%',textAlign:'left',padding:'10px 16px',alignItems:'flex-start',opacity:done?.62:1}},
      h('span',{style:{width:22,flexShrink:0,fontSize:17,fontWeight:800,color:i<3?HOT:T.sub,paddingTop:2,textAlign:'center'}},i+1),
      th?h('span',{style:{position:'relative',flexShrink:0,width:isShort(p)?62:112,height:isShort(p)?96:63,borderRadius:10,overflow:'hidden',background:A(T.fg,.08)}},
        h('img',{src:th,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.currentTarget.style.visibility='hidden'},style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}),
        !done&&p.isNew?h('span',{style:{position:'absolute',top:5,left:5,width:8,height:8,borderRadius:4,background:'#4a7fd4',boxShadow:'0 0 0 2px #fff'}}):null):null,
      h('span',{style:{flex:1,minWidth:0,display:'block'}},
        h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:14.5,fontWeight:650,lineHeight:1.3,color:T.fg}},titleOf(p)),
        h('span',{style:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:T.sub,marginTop:3,whiteSpace:'nowrap',overflow:'hidden'}},appIcon(src(p.it),12),
          h('span',{style:{overflow:'hidden',textOverflow:'ellipsis'}},[nameOf(p.it),ago(p.e.publishedMs),isShort(p)?'Short':''].filter(Boolean).join(' · '))),
        statLine(p)))};

  const empty=!data.posts.length;
  const aiPicks=ai&&ai.picks?ai.picks.map(x=>({p:data.posts.find(p=>p.e.url===x.url),why:x.why})).filter(x=>x.p):[];
  const tips=data.tips.filter(t=>!dismissed.includes(t.k)).slice(0,4);
  const runTip=t=>{vibrate&&vibrate(6);
    if(t.run==='top'){const top=data.posts.filter(p=>data.hot.has(p)&&!isDone(p)).sort((a,b)=>b.trend-a.trend);if(top[0])play(top[0],top);return}
    if(typeof t.run==='string'&&t.run.indexOf('topic:')===0){setTopic(t.run.slice(6));return}
    t.run();toastFn&&toastFn(t.done);dismiss(t.k)};
  const maxCh=data.channels.length?data.channels[0].views:1;
  const shown=more?list.slice(0,60):list.slice(0,15);

  return h('div',{className:'sy',style:{position:'absolute',inset:0,overflowY:'auto',WebkitOverflowScrolling:'touch',
      padding:(typeof padTop==='string'?padTop:'calc('+padTop+'px + env(safe-area-inset-top))')+' 0 '+padBottom,background:T.bg,color:T.fg}},
    h('div',{style:{maxWidth:640,margin:'0 auto'}},
      /* controls */
      h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',padding:'8px 16px 4px',alignItems:'center'}},
        seg(WINDOWS.map(w=>[w[0],w[1]]),win,setWin),
        (favIds||[]).length?seg([['all','All accounts'],['fav','Favorites']],scope,setScope):null),
      empty?h('div',{style:{padding:'40px 26px',textAlign:'center'}},
          h('div',{style:{display:'flex',justifyContent:'center',color:HOT,marginBottom:10}},Icons.flame(34)),
          h('div',{style:{fontSize:18,fontWeight:800,marginBottom:6}},'Nothing trending yet'),
          h('div',{style:{fontSize:14,color:T.sub,lineHeight:1.5}},'No posts in the '+windowLabel.replace(/^the /,'')+(useFav?' from your favorites':'')+'. Try a longer period'+(useFav?' or All accounts':'')+', or refresh My Routine.'))
      :h(Fragment,null,
        /* numbers */
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',padding:'10px 16px 2px'}},
          tile('Posts',fmtN(data.posts.length),data.accounts+' account'+(data.accounts===1?'':'s')),
          tile('Video views',data.totalViews?fmtN(data.totalViews):'—',data.vids?data.vids+' video'+(data.vids===1?'':'s')+' with counts':'YouTube shows counts'),
          tile('Fastest',data.fastest?fmtN(data.fastest.vph)+'/hr':'—',data.fastest?nameOf(data.fastest.it):'views per hour'),
          tile('Hot topics',String(data.topics.length),data.topics[0]?'Top: '+data.topics[0].term:'none yet')),
        /* AI briefing */
        head('✦ AI briefing',h('button',{onClick:askAi,disabled:aiBusy,className:'act95',style:{display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:14,fontSize:12.5,fontWeight:700,
          background:aiKeyed(S)?(dk?'#fff':T.fg):A(T.fg,.07),color:aiKeyed(S)?(dk?'#111':T.bg):T.fg,opacity:aiBusy?.6:1}},aiBusy?'Thinking…':ai?'↻ Refresh':'✦ Ask AI')),
        h('div',{style:{margin:'0 16px',padding:'13px 15px',borderRadius:14,background:T.card}},
          aiErr?h('div',{style:{fontSize:13.5,color:T.danger||'#c2410c',lineHeight:1.45}},aiErr)
          :ai?h(Fragment,null,
            ai.summary?h('div',{style:{fontSize:15,lineHeight:1.55,color:T.fg}},ai.summary):null,
            ai.trends&&ai.trends.length?h('div',{style:{marginTop:10,display:'flex',flexDirection:'column',gap:6}},ai.trends.map((x,i)=>h('div',{key:i,style:{fontSize:13.5,lineHeight:1.4}},
              h('span',{style:{fontWeight:800,color:HOT}},'🔥 '+x.topic),h('span',{style:{color:T.sub}},' — '+x.why)))):null,
            ai.suggestions&&ai.suggestions.length?h('div',{style:{marginTop:10,display:'flex',flexDirection:'column',gap:5}},ai.suggestions.map((x,i)=>h('div',{key:i,style:{fontSize:13.5,lineHeight:1.4,color:T.fg}},'💡 '+x))):null,
            h('div',{style:{fontSize:11.5,color:T.sub,marginTop:10}},'Updated '+ago(ai.at)+(ai.model?' · '+ai.model:'')))
          :h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5}},aiKeyed(S)?'Tap ✦ Ask AI for a short briefing on what is trending, what the views mean, and what to watch next.'
            :'Add a free Gemini or OpenRouter key in Settings → AI to get an AI briefing. The trends, views and recommendations below work without one.')),
        /* AI picks */
        aiPicks.length?h(Fragment,null,head('✦ AI picks for you'),aiPicks.map((x,i)=>h('div',{key:x.p.e.url},row(x.p,i,aiPicks.map(y=>y.p)),
          h('div',{style:{margin:'-4px 16px 6px 50px',fontSize:12.5,color:T.accent||T.fg,lineHeight:1.35}},'✦ '+x.why)))):null,
        /* hot topics */
        data.topics.length?h(Fragment,null,head('Hot topics',topic?h('button',{onClick:()=>setTopic(''),className:'act95',style:{fontSize:12.5,fontWeight:700,color:T.accent||T.fg}},'Show all ✕'):null),
          h('div',{style:{display:'flex',flexWrap:'wrap',gap:7,padding:'0 16px'}},data.topics.map(t=>{const on=topic===t.term;
            return h('button',{key:t.term,onClick:()=>{vibrate&&vibrate(5);setTopic(on?'':t.term)},'aria-pressed':on,className:'act95',
              style:{display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:16,fontSize:13,fontWeight:700,
                background:on?HOT:A(HOT,dk?.16:.09),color:on?'#fff':T.fg}},
              h('span',null,t.term),
              h('span',{style:{fontSize:11,fontWeight:700,color:on?'rgba(255,255,255,.85)':T.sub}},t.accounts+(t.accounts===1?' acct':' accts')),
              t.rising?h('span',{style:{fontSize:11,fontWeight:800,color:on?'#fff':UP}},t.prev?'↑':'↑ new'):null)}))):null,
        /* trending list */
        head(sel?'Trending · '+sel.term:'Trending now',seg(SORTS,sort,setSort)),
        list.length?h(Fragment,null,shown.map((p,i)=>row(p,i)),
            list.length>15?h('button',{onClick:()=>setMore(!more),className:'act95',style:{display:'block',margin:'6px auto 0',padding:'8px 16px',borderRadius:16,fontSize:13,fontWeight:700,background:A(T.fg,.07),color:T.fg}},
              more?'Show fewer':'Show more ('+(Math.min(list.length,60)-15)+')'):null)
          :h('div',{style:{padding:'4px 16px',fontSize:13.5,color:T.sub}},sort==='trend'?'No posts here.':'No view counts in this period. Views come from YouTube videos.'),
        /* channels by views */
        data.channels.length?h(Fragment,null,head('Channels by views'),
          data.channels.map(c=>h('div',{key:c.it.id,style:{display:'flex',alignItems:'center',gap:10,padding:'7px 16px'}},
            h(Ava,{it:c.it,size:30}),
            h('div',{style:{flex:1,minWidth:0}},
              h('div',{style:{display:'flex',alignItems:'baseline',gap:8}},
                h('span',{style:{flex:1,fontSize:13.5,fontWeight:650,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},nameOf(c.it)),
                h('span',{style:{fontSize:12.5,fontWeight:700,color:T.fg}},fmtN(c.views)),
                c.gain?h('span',{style:{fontSize:11.5,fontWeight:700,color:UP}},'▲ '+fmtN(c.gain)):null),
              h('div',{style:{height:5,borderRadius:3,background:A(T.fg,.07),marginTop:4,overflow:'hidden'}},
                h('div',{style:{width:Math.max(3,Math.round(c.views/maxCh*100))+'%',height:'100%',borderRadius:3,background:HOT,opacity:.85}})),
              h('div',{style:{fontSize:11,color:T.sub,marginTop:2}},c.n+' video'+(c.n===1?'':'s')))))):null,
        /* recommended */
        data.recs.length?h(Fragment,null,head('Recommended for you'),
          h('div',{className:'sx',style:{display:'flex',gap:10,overflowX:'auto',padding:'0 16px 4px'}},data.recs.map(({p,why})=>{const th=thumbOf(p);
            return h('button',{key:p.e.url,onClick:()=>play(p,data.recs.map(r=>r.p)),className:'act95',style:{flexShrink:0,width:200,textAlign:'left',borderRadius:14,overflow:'hidden',background:T.card,display:'flex',flexDirection:'column'}},
              th?h('img',{src:th,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.currentTarget.style.visibility='hidden'},style:{width:'100%',height:112,objectFit:'cover',display:'block',background:A(T.fg,.08)}}):null,
              h('span',{style:{padding:'9px 10px 10px',display:'block'}},
                h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:13.5,fontWeight:700,lineHeight:1.3,color:T.fg}},titleOf(p)),
                h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},[nameOf(p.it),p.views?fmtN(p.views)+' views':'',ago(p.e.publishedMs)].filter(Boolean).join(' · ')),
                h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:11.5,color:T.accent||T.fg,marginTop:5,lineHeight:1.3}},why)))}))):
          data.prof.doneN<3?h(Fragment,null,head('Recommended for you'),h('div',{style:{padding:'0 16px',fontSize:13.5,color:T.sub,lineHeight:1.5}},'Recommendations appear as you watch and finish posts.')):null,
        /* suggestions */
        tips.length?h(Fragment,null,head('Suggestions'),
          tips.map(t=>h('div',{key:t.k,style:{display:'flex',alignItems:'center',gap:11,margin:'0 16px 8px',padding:'11px 12px',borderRadius:14,background:T.card}},
            t.it?h(Ava,{it:t.it,size:34}):h('span',{style:{display:'flex',width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',background:A(HOT,.12),color:HOT,flexShrink:0}},(Icons[t.icon]||Icons.bolt)(18)),
            h('div',{style:{flex:1,minWidth:0,fontSize:13.5,lineHeight:1.4,color:T.fg}},t.text),
            h('button',{onClick:()=>runTip(t),className:'act95',style:{flexShrink:0,padding:'7px 12px',borderRadius:12,background:T.fg,color:T.bg,fontSize:12.5,fontWeight:700}},t.act),
            h('button',{onClick:()=>dismiss(t.k),'aria-label':'Dismiss suggestion',className:'act90',style:{display:'flex',padding:3,color:T.sub,flexShrink:0}},Icons.x(14))))):null,
        h('div',{style:{padding:'18px 16px 8px',fontSize:11.5,color:T.sub,lineHeight:1.5}},
          'Views come from YouTube’s feeds and update with every refresh; growth (▲) is measured on this device between refreshes. Other apps’ posts trend by topic and freshness.'))));
}

window.InstaTrending={Trending,recordViews,TAB:['trend','Trending']};
})();
