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
  /* one topic per idea: when one topic's words all sit inside another's, they merge into the stronger one (alt keeps the rest for filtering) */
  const ws=t=>String(t).toLowerCase().split(/[\s\-–]+/).filter(Boolean);
  const merged=[];
  for(const x of out){const xw=ws(x.term);
    const o=merged.find(m=>{const mw=ws(m.term);return xw.every(w=>mw.includes(w))||mw.every(w=>xw.includes(w))});
    if(o){o.alt=(o.alt||[]).concat([x.match],x.alt||[]);o.accounts=Math.max(o.accounts,x.accounts);o.rising=o.rising||x.rising;continue}
    merged.push(x)}
  return merged;
}
const topicHas=(t,p)=>!!t&&(p._t.has(t.match)||(t.alt||[]).some(m=>p._t.has(m)));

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

/* one window of posts, scored: shared by the Trending tab and the Home widget (trend-widget.js) */
function rankWindow(known,span,now){
  const posts=known.filter(p=>(p.e.publishedMs||0)>=now-span).map(p=>Object.assign({},p));
  const prev=known.filter(p=>{const t=p.e.publishedMs||0;return t<now-span&&t>=now-2*span});
  const byAcct=new Map();known.forEach(p=>{let l=byAcct.get(p.it.id);if(!l)byAcct.set(p.it.id,l=[]);l.push(p.e)});
  enrich(posts,byAcct,now);
  const topics=hotTopics(posts,prev,now);
  const heat=new Map();topics.forEach(t=>heat.set(t.match,t.accounts-1+(t.rising?.5:0)));
  posts.forEach(p=>{p.trend=trendScore(p,heat)});
  return{posts,byAcct,topics,heat};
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

/* ============================== India · Global ============================== */
/* Trending searches: Google Trends' daily RSS per country (the GitHub feed job fetches them into the snapshot, so no proxy
   is needed; the app's proxies are the backup). Trending videos: YouTube's Trending chart (YouTube Data API, free key;
   a Gemini key from the same Google project works too when the YouTube Data API v3 is turned on there).
   Global = the same countries merged: what trends in more countries ranks higher. */
const GLOBAL_GEOS=['US','GB','IN','BR','DE','JP','CA','AU'];
const FLAG={IN:'🇮🇳',US:'🇺🇸',GB:'🇬🇧',BR:'🇧🇷',DE:'🇩🇪',JP:'🇯🇵',CA:'🇨🇦',AU:'🇦🇺'};
const GT_URL=geo=>'https://trends.google.com/trending/rss?geo='+geo;
const YT_CATS=[['','All'],['10','Music'],['25','News'],['17','Sports'],['20','Gaming'],['24','Entertainment'],['28','Tech']];
const EXT_TTL=30*60000;
const extGet=k=>{try{const c=JSON.parse(localStorage.getItem('insta_tx_'+k)||'null');return c&&Date.now()-c.at<EXT_TTL?c:null}catch(e){return null}};
const extPut=(k,data)=>{try{localStorage.setItem('insta_tx_'+k,JSON.stringify({at:Date.now(),data}))}catch(e){}};
const trafficNum=s=>{const m=String(s||'').replace(/,/g,'').match(/([\d.]+)\s*([KkMm])?/);if(!m)return 0;return(+m[1])*(m[2]?(/k/i.test(m[2])?1e3:1e6):1)};
function parseTrendsRss(xml,geo){
  const doc=new DOMParser().parseFromString(String(xml||''),'text/xml');
  const tx=(n,t)=>{const x=n.getElementsByTagName(t)[0];return x?(x.textContent||'').trim():''};
  return[].slice.call(doc.getElementsByTagName('item'),0,30).map(it=>{
    const term=tx(it,'title');if(!term)return null;
    const traffic=tx(it,'ht:approx_traffic');
    const news=[].slice.call(it.getElementsByTagName('ht:news_item'),0,4).map(n=>({title:stripHtml(tx(n,'ht:news_item_title')),url:tx(n,'ht:news_item_url'),source:tx(n,'ht:news_item_source'),pic:tx(n,'ht:news_item_picture')})).filter(n=>n.title&&n.url);
    return{term,traffic:trafficNum(traffic),trafficLabel:traffic,at:Date.parse(tx(it,'pubDate'))||0,pic:tx(it,'ht:picture'),news,geos:[geo]};
  }).filter(Boolean);
}
async function trendsFor(geo,force){
  const c=!force&&extGet('gt_'+geo);if(c)return c.data;
  let body='';
  try{if(typeof fetchFeedsSnapshot==='function'){const s=await fetchFeedsSnapshot(force);const f=s&&s.feeds&&s.feeds[GT_URL(geo)];if(f&&f.body&&Date.now()-(f.at||0)<6*HOUR)body=f.body}}catch(e){}
  if(!body&&typeof fetchRawAcross==='function')body=await fetchRawAcross(GT_URL(geo),t=>/<item[\s>]/i.test(t),12000);
  const list=parseTrendsRss(body,geo);
  if(!list.length)throw new Error('Google Trends is not reachable right now');
  extPut('gt_'+geo,list);return list;
}
const normTerm=t=>String(t||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
async function searchTrends(region,force){
  /* Google lists searches newest first; the tab ranks them by searches, then by how recent they are */
  if(region!=='global')return(await trendsFor(region,force)).slice().sort((a,b)=>b.traffic-a.traffic||b.at-a.at);
  const res=await Promise.allSettled(GLOBAL_GEOS.map(g=>trendsFor(g,force)));
  const m=new Map();
  res.forEach(r=>{if(r.status!=='fulfilled')return;r.value.forEach(x=>{const k=normTerm(x.term);const o=m.get(k);
    if(!o)m.set(k,Object.assign({},x,{geos:x.geos.slice()}));else{x.geos.forEach(g=>{if(!o.geos.includes(g))o.geos.push(g)});o.traffic+=x.traffic;if(!o.news.length)o.news=x.news;o.at=Math.max(o.at,x.at)}})});
  if(!m.size)throw new Error('Google Trends is not reachable right now');
  return[...m.values()].sort((a,b)=>b.geos.length-a.geos.length||b.traffic-a.traffic).slice(0,40);
}
const isoDur=s=>{const m=/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s||'');return m?((+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0)):0};
const fmtDur=n=>{if(!n)return'';const h_=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return(h_?h_+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')};
async function ytPopular(key,geo,cat,force){
  const ck='yt_'+geo+'_'+(cat||'all');const c=!force&&extGet(ck);if(c)return c.data;
  const u='https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&chart=mostPopular&maxResults=50&regionCode='+geo+(cat?'&videoCategoryId='+cat:'')+'&key='+encodeURIComponent(key);
  const r=await fetch(u);const j=await r.json().catch(()=>({}));
  if(!r.ok){const e=(j&&j.error)||{};const why=((e.errors||[])[0]||{}).reason||'';
    throw new Error(/notFound|ChartNotFound/i.test(why)?'No trending chart for this category here':/keyInvalid|API key not valid/i.test(why+e.message)?'That YouTube API key is not valid':
      /accessNotConfigured|SERVICE_DISABLED|forbidden|PERMISSION/i.test(why+(e.status||'')+e.message)?'Turn on “YouTube Data API v3” for this key’s Google Cloud project':/quota/i.test(why)?'YouTube’s daily quota for this key is used up':(e.message||'YouTube said '+r.status))}
  const list=(j.items||[]).map((v,i)=>{const sn=v.snippet||{},st=v.statistics||{},th=sn.thumbnails||{};const dur=isoDur((v.contentDetails||{}).duration);
    return{id:v.id,rank:i+1,title:sn.title||'',channel:sn.channelTitle||'',channelId:sn.channelId||'',publishedMs:Date.parse(sn.publishedAt)||0,
      thumb:(th.medium||th.high||th.default||{}).url||'https://i.ytimg.com/vi/'+v.id+'/mqdefault.jpg',views:+st.viewCount||0,likes:+st.likeCount||0,comments:+st.commentCount||0,dur,short:dur>0&&dur<=60,geos:[geo]}});
  extPut(ck,list);return list;
}
async function videoTrends(key,region,cat,force){
  if(region!=='global')return ytPopular(key,region,cat,force);
  const res=await Promise.allSettled(GLOBAL_GEOS.map(g=>ytPopular(key,g,cat,force)));
  const bad=res.find(r=>r.status==='rejected');
  const m=new Map();res.forEach(r=>{if(r.status!=='fulfilled')return;r.value.forEach(v=>{const o=m.get(v.id);if(!o)m.set(v.id,Object.assign({},v,{geos:v.geos.slice()}));else{v.geos.forEach(g=>{if(!o.geos.includes(g))o.geos.push(g)});o.rank=Math.min(o.rank,v.rank)}})});
  if(!m.size&&bad)throw bad.reason;
  return[...m.values()].sort((a,b)=>b.geos.length-a.geos.length||b.views-a.views).slice(0,60);
}
/* trending videos go into the same view history, so ▲ growth shows on them too */
function recordList(list){try{const H=vload(),now=Date.now();let ch=false;
  list.forEach(v=>{if(!v.views)return;const url='https://www.youtube.com/watch?v='+v.id;const pts=H.u[url]||(H.u[url]=[]);const last=pts[pts.length-1];
    if(!last||(last[1]!==v.views&&now-last[0]>=20*60000)){pts.push([now,v.views]);ch=true}});if(ch)vsave()}catch(e){}}
const vidPost=v=>({e:{url:'https://www.youtube.com/watch?v='+v.id,title:v.title,publishedMs:v.publishedMs,thumb:v.thumb,views:v.views,short:v.short||undefined},
  it:{id:'ytc:'+v.channelId,name:v.channel,kind:'youtube',channelId:v.channelId},isNew:false,ext:v});
/* posts from your own accounts that mention a trending search */
function feedMatches(term,posts){
  const t=normTerm(term);if(t.length<3)return[];const words=t.split(' ').filter(w=>w.length>=3);
  return posts.filter(p=>{const s=normTerm(titleOf(p)+' '+stripHtml(p.e.excerpt||p.e.caption||'').slice(0,200));return s.indexOf(t)>=0||(words.length>1&&words.every(w=>s.indexOf(w)>=0))});
}
async function aiRegion(S,{label,searches,videos,likes}){
  const sl=searches.slice(0,20).map((x,i)=>'S'+i+'. '+x.term+(x.trafficLabel?' ('+x.trafficLabel+' searches)':'')+(x.geos.length>1?' in '+x.geos.join(','):'')+(x.news[0]?' — '+x.news[0].title.slice(0,90):''));
  const vl=videos.slice(0,25).map((v,i)=>'V'+i+'. '+v.title.slice(0,100)+' | '+v.channel+' | '+fmtN(v.views)+' views, '+ago(v.publishedMs)+(v.geos.length>1?' | trending in '+v.geos.length+' countries':''));
  const out=await aiChat(S,[{role:'system',content:'You are a sharp trends analyst. You explain what is trending in a country or worldwide right now, and what matters to one particular person. Reply with JSON only.'},
    {role:'user',content:'Region: '+label+'.\n\nTrending searches (Google Trends):\n'+(sl.join('\n')||'(none)')+'\n\nTrending videos (YouTube):\n'+(vl.join('\n')||'(none)')+
      '\n\nTopics this person usually watches: '+(likes.join(', ')||'(unknown)')+
      '\n\nReply ONLY with JSON like {"summary":"3-4 sentences: the biggest stories and why they are trending, with numbers","trends":[{"topic":"short name","why":"max 14 words"}],"picks":[{"v":3,"why":"why this person would like it, max 12 words"}],"suggestions":["one concrete tip, max 18 words"]}. Up to 6 trends (group related searches and videos), 4 picks (V indexes), 3 suggestions. Write in English.'}],1500);
  const j=parseJson(out);if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('The AI reply could not be read');
  return{summary:String(j.summary||'').slice(0,900),
    trends:(Array.isArray(j.trends)?j.trends:[]).slice(0,6).map(x=>({topic:String(x.topic||'').slice(0,50),why:String(x.why||'').slice(0,140)})).filter(x=>x.topic),
    picks:(()=>{const seen=new Set();return(Array.isArray(j.picks)?j.picks:[]).map(x=>{const n=String(x.v!=null?x.v:x.i!=null?x.i:'').replace(/\D/g,'');const v=n?videos[Number(n)]:null;
      if(!v||seen.has(v.id))return null;seen.add(v.id);return{id:v.id,why:String(x.why||'').slice(0,120)}}).filter(Boolean).slice(0,5)})(),
    suggestions:(Array.isArray(j.suggestions)?j.suggestions:[]).slice(0,4).map(x=>String(x).slice(0,200)).filter(Boolean)};
}

function RegionTrends({T,S,region,onSetting,onOpen,onWatch,isDone,feedPosts,likes,toastFn,kit}){
  const {head,seg,A,HOT,UP,dk}=kit;
  const label=region==='global'?'Worldwide ('+GLOBAL_GEOS.length+' countries)':'India';
  const [cat,setCatS]=useState(()=>kept('insta_trend_cat',''));
  const setCat=v=>{setCatS(v);keep('insta_trend_cat',v)};
  const [gt,setGt]=useState({busy:true});const [yt,setYt]=useState({});
  const [open,setOpen]=useState('');const [moreS,setMoreS]=useState(false);const [moreV,setMoreV]=useState(false);
  const [keyIn,setKeyIn]=useState('');const [editKey,setEditKey]=useState(false);
  const [force,setForce]=useState(0);
  const ytKey=(S&&S.ytApiKey)||kept('insta_yt_key','')||'';
  const tryKey=ytKey||(S&&S.geminiKey)||'';
  const alive=useRef(true);useEffect(()=>()=>{alive.current=false},[]);
  useEffect(()=>{let ok=true;setGt(g=>({busy:true,list:g.region===region?g.list:null,region}));
    searchTrends(region,force>0).then(list=>{if(ok)setGt({list,region,at:Date.now()})},e=>{if(ok)setGt({err:(e&&e.message)||'Could not load',region})});
    return()=>{ok=false}},[region,force]);
  useEffect(()=>{if(!tryKey){setYt({});return}let ok=true;setYt(y=>({busy:true,list:y.k===region+cat?y.list:null,k:region+cat}));
    videoTrends(tryKey,region,cat,force>0).then(list=>{if(!ok)return;recordList(list);setYt({list,k:region+cat})},e=>{if(ok)setYt({err:(e&&e.message)||'Could not load',k:region+cat,usedGemini:!ytKey})});
    return()=>{ok=false}},[region,cat,tryKey,force]);
  const saveKey=()=>{const k=keyIn.trim();if(!k)return;if(onSetting)onSetting({ytApiKey:k});keep('insta_yt_key',k);setKeyIn('');setEditKey(false);toastFn&&toastFn('YouTube key saved')};
  /* AI */
  const AIK='insta_trend_ai_'+region;
  const [ai,setAi]=useState(()=>{try{return JSON.parse(kept(AIK,'null'))}catch(e){return null}});
  useEffect(()=>{try{setAi(JSON.parse(kept(AIK,'null')))}catch(e){setAi(null)}},[region]);
  const [aiBusy,setAiBusy]=useState(false);const [aiErr,setAiErr]=useState('');
  const askAi=async()=>{
    if(!aiKeyed(S)){toastFn&&toastFn('Add a Gemini or OpenRouter key in Settings → AI to get an AI briefing');return}
    if(!(gt.list||[]).length&&!(yt.list||[]).length){toastFn&&toastFn('Nothing loaded yet');return}
    setAiBusy(true);setAiErr('');
    try{const r=await aiRegion(S,{label,searches:gt.list||[],videos:yt.list||[],likes});if(!alive.current)return;
      const v=Object.assign(r,{at:Date.now(),model:typeof aiModelLabel==='function'?aiModelLabel(S):''});setAi(v);keep(AIK,v)}
    catch(e){if(alive.current)setAiErr((e&&e.message)||'The AI could not answer right now')}finally{if(alive.current)setAiBusy(false)}};
  const vids=yt.list||[];
  const posts=useMemo(()=>vids.map(vidPost).map(p=>{p.views=p.e.views;p.ageH=Math.max(.5,(Date.now()-(p.e.publishedMs||Date.now()))/HOUR);p.vph=p.views/p.ageH;p.gain=viewGain(p.e.url,p.views);return p}),[yt.list]);
  const watch=(p,list)=>{vibrate&&vibrate(5);const l=list||posts;const i=l.indexOf(p);if(onWatch)onWatch(i>=0?l:[p],Math.max(0,i));else onOpen&&onOpen(p)};
  const openUrl=(url,title)=>{vibrate&&vibrate(5);onOpen&&onOpen({e:{url,title:title||url},it:{name:''}})};
  const flags=g=>g.length>1?g.map(x=>FLAG[x]||x).join(''):'';
  const btn=(t,fn,solid)=>h('button',{onClick:fn,className:'act95',style:{display:'flex',alignItems:'center',gap:5,padding:'7px 12px',borderRadius:skR(12),fontSize:12.5,fontWeight:700,
    background:solid?T.fg:A(T.fg,.07),color:solid?T.bg:T.fg,whiteSpace:'nowrap'}},t);
  const picks=ai&&ai.picks?ai.picks.map(x=>({p:posts.find(p=>p.ext.id===x.id),why:x.why})).filter(x=>x.p):[];
  const vRow=(p,i,list)=>{const v=p.ext,done=isDone(p);
    return h('button',{key:v.id,onClick:()=>watch(p,list),className:'act98',style:{display:'flex',gap:12,width:'100%',textAlign:'left',padding:'10px 16px',alignItems:'flex-start',opacity:done?.62:1}},
      h('span',{style:{width:22,flexShrink:0,fontSize:17,fontWeight:800,color:i<3?HOT:T.sub,paddingTop:2,textAlign:'center'}},i+1),
      h('span',{style:{position:'relative',flexShrink:0,width:v.short?62:112,height:v.short?96:63,borderRadius:skR(10),overflow:'hidden',background:A(T.fg,.08)}},
        h('img',{src:v.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.currentTarget.style.visibility='hidden'},style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}),
        v.dur?h('span',{style:{position:'absolute',right:4,bottom:4,padding:'1px 4px',borderRadius:4,background:'rgba(0,0,0,.75)',color:'#fff',fontSize:10.5,fontWeight:700}},fmtDur(v.dur)):null),
      h('span',{style:{flex:1,minWidth:0,display:'block'}},
        h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:14.5,fontWeight:650,lineHeight:1.3,color:T.fg}},v.title),
        h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:3,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},[v.channel,ago(v.publishedMs),v.short?'Short':''].filter(Boolean).join(' · ')),
        h('span',{style:{display:'flex',flexWrap:'wrap',gap:'2px 10px',fontSize:12,color:T.sub,marginTop:4}},
          h('span',null,'👁 '+fmtN(v.views)+' views'),p.vph>=1?h('span',null,fmtN(p.vph)+'/hr'):null,
          v.likes?h('span',null,'👍 '+fmtN(v.likes)):null,
          p.gain?h('span',{style:{color:UP,fontWeight:700}},'▲ +'+fmtN(p.gain.gain)+' in '+Math.round(p.gain.hrs)+'h'):null,
          v.geos.length>1?h('span',{style:{color:HOT,fontWeight:700}},'🌐 '+v.geos.length+' countries '+flags(v.geos)):null)))};
  const sList=gt.list||[];const sShown=moreS?sList.slice(0,40):sList.slice(0,12);
  const vShown=moreV?posts:posts.slice(0,15);
  const sRow=(x,i)=>{const k=normTerm(x.term),on=open===k;const mine=feedMatches(x.term,feedPosts);
    return h('div',{key:k,style:{borderBottom:'1px solid '+T.hair}},
      h('button',{onClick:()=>{vibrate&&vibrate(5);setOpen(on?'':k)},className:'act98',style:{display:'flex',gap:12,width:'100%',textAlign:'left',padding:'11px 16px',alignItems:'flex-start'}},
        h('span',{style:{width:22,flexShrink:0,fontSize:17,fontWeight:800,color:i<3?HOT:T.sub,textAlign:'center'}},i+1),
        h('span',{style:{flex:1,minWidth:0,display:'block'}},
          h('span',{style:{display:'block',fontSize:15.5,fontWeight:750,color:T.fg}},x.term.charAt(0).toUpperCase()+x.term.slice(1)),
          h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:2}},[x.geos.length>1&&x.traffic?fmtN(x.traffic)+'+ searches':x.trafficLabel?x.trafficLabel+' searches':'',ago(x.at),x.geos.length>1?x.geos.length+' countries '+flags(x.geos):''].filter(Boolean).join(' · ')),
          x.news[0]&&!on?h('span',{style:{display:'-webkit-box',WebkitLineClamp:1,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:12.5,color:T.meta||T.sub,marginTop:3}},x.news[0].title+(x.news[0].source?' — '+x.news[0].source:'')):null),
        mine.length?h('span',{style:{flexShrink:0,alignSelf:'center',padding:'3px 8px',borderRadius:skR(10),fontSize:11,fontWeight:800,background:A(UP,dk?.2:.12),color:UP}},mine.length+' in your feed'):null,
        x.pic?h('img',{src:x.pic,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.currentTarget.style.display='none'},style:{width:52,height:52,borderRadius:skR(10),objectFit:'cover',flexShrink:0}}):null),
      on?h('div',{style:{padding:'0 16px 12px 50px'}},
        x.news.map((n,j)=>h('button',{key:j,onClick:()=>openUrl(n.url,n.title),className:'act98',style:{display:'block',width:'100%',textAlign:'left',padding:'6px 0'}},
          h('span',{style:{display:'block',fontSize:13.5,fontWeight:600,color:T.fg,lineHeight:1.35}},n.title),
          h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:1}},n.source||''))),
        h('div',{style:{display:'flex',gap:7,flexWrap:'wrap',marginTop:6}},
          btn('▶ Search YouTube',()=>openUrl('https://www.youtube.com/results?search_query='+encodeURIComponent(x.term),x.term)),
          btn('Search Google',()=>openUrl('https://www.google.com/search?q='+encodeURIComponent(x.term),x.term)),
          mine.length?btn('In your feed ('+mine.length+')',()=>{const l=mine.slice(0,40);const p=l[0];if(isYt(p)&&onWatch)onWatch(l.filter(isYt),0);else onOpen&&onOpen(p)},true):null)):null)};
  const keyCard=h('div',{style:{margin:'0 16px',padding:'13px 15px',borderRadius:skR(14),background:T.card}},
    h('div',{style:{fontSize:13.5,color:T.fg,lineHeight:1.5}},yt.err&&tryKey?yt.err+'.':'See the videos trending on YouTube in '+label.replace(/ \(.*/,'')+', with their views and likes.'),
    h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,marginTop:6}},'Paste a free YouTube Data API key: in ',
      h('a',{href:'https://console.cloud.google.com/apis/library/youtube.googleapis.com',target:'_blank',rel:'noopener',style:{color:T.accent}},'Google Cloud'),
      ' turn on “YouTube Data API v3”, then Credentials → Create API key.'+(S&&S.geminiKey&&!ytKey?' Your Gemini key works too if you turn the API on in its project.':'')),
    h('div',{style:{display:'flex',gap:8,marginTop:10}},
      h('input',{value:keyIn,onChange:e=>setKeyIn(e.target.value),placeholder:'API key — AIza…',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
        style:{flex:1,minWidth:0,padding:'10px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search||T.bg,color:T.fg,fontSize:13.5,fontFamily:'ui-monospace,monospace'}}),
      btn('Save',saveKey,true)));
  const showKeyCard=!tryKey||editKey||(yt.err&&/key|API v3/i.test(yt.err));
  return h(Fragment,null,
    /* AI briefing */
    head('✦ AI briefing · '+(region==='global'?'World':'India'),h('button',{onClick:askAi,disabled:aiBusy,className:'act95',style:{display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:700,
      background:aiKeyed(S)?(dk?'#fff':T.fg):A(T.fg,.07),color:aiKeyed(S)?(dk?'#111':T.bg):T.fg,opacity:aiBusy?.6:1}},aiBusy?'Thinking…':ai?'↻ Refresh':'✦ Ask AI')),
    h('div',{style:{margin:'0 16px',padding:'13px 15px',borderRadius:skR(14),background:T.card}},
      aiErr?h('div',{style:{fontSize:13.5,color:T.danger||'#c2410c',lineHeight:1.45}},aiErr)
      :ai?h(Fragment,null,
        ai.summary?h('div',{style:{fontSize:15,lineHeight:1.55,color:T.fg}},ai.summary):null,
        ai.trends&&ai.trends.length?h('div',{style:{marginTop:10,display:'flex',flexDirection:'column',gap:6}},ai.trends.map((x,i)=>h('div',{key:i,style:{fontSize:13.5,lineHeight:1.4}},
          h('span',{style:{fontWeight:800,color:HOT}},'🔥 '+x.topic),h('span',{style:{color:T.sub}},' — '+x.why)))):null,
        ai.suggestions&&ai.suggestions.length?h('div',{style:{marginTop:10,display:'flex',flexDirection:'column',gap:5}},ai.suggestions.map((x,i)=>h('div',{key:i,style:{fontSize:13.5,lineHeight:1.4,color:T.fg}},'💡 '+x))):null,
        h('div',{style:{fontSize:11.5,color:T.sub,marginTop:10}},'Updated '+ago(ai.at)+(ai.model?' · '+ai.model:'')))
      :h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5}},aiKeyed(S)?'Tap ✦ Ask AI for a short briefing on what '+(region==='global'?'the world':'India')+' is searching and watching, and what fits you.'
        :'Add a free Gemini or OpenRouter key in Settings → AI to get an AI briefing. The searches and videos below work without one.')),
    picks.length?h(Fragment,null,head('✦ AI picks for you'),picks.map((x,i)=>h('div',{key:x.p.ext.id},vRow(x.p,i,picks.map(y=>y.p)),
      h('div',{style:{margin:'-4px 16px 6px 50px',fontSize:12.5,color:T.accent||T.fg,lineHeight:1.35}},'✦ '+x.why)))):null,
    /* searches */
    head('Trending searches'+(region==='global'?' · world':' · India'),h('button',{onClick:()=>{vibrate&&vibrate(5);setForce(f=>f+1)},'aria-label':'Refresh',className:'act90',style:{display:'flex',color:T.sub,padding:4}},
      gt.busy?h('span',{style:{fontSize:12,fontWeight:700}},'Loading…'):(Icons.refresh?Icons.refresh(16):'↻'))),
    gt.err&&!sList.length?h('div',{style:{padding:'0 16px',fontSize:13.5,color:T.sub,lineHeight:1.5}},'Couldn’t reach Google Trends right now. Tap ↻ to try again; the GitHub feed job also fetches it every few minutes, so it usually comes back on the next refresh.')
    :sList.length?h('div',{style:{borderTop:'1px solid '+T.hair}},sShown.map(sRow),
      sList.length>12?h('button',{onClick:()=>setMoreS(!moreS),className:'act95',style:{display:'block',margin:'10px auto 0',padding:'8px 16px',borderRadius:skR(16),fontSize:13,fontWeight:700,background:A(T.fg,.07),color:T.fg}},
        moreS?'Show fewer':'Show more ('+(Math.min(sList.length,40)-12)+')'):null)
    :h('div',{style:{padding:'0 16px',fontSize:13.5,color:T.sub}},'Loading what people are searching…'),
    /* videos */
    head('Trending on YouTube'+(region==='global'?' · world':' · India'),tryKey&&!showKeyCard?h('button',{onClick:()=>setEditKey(true),className:'act95',style:{fontSize:12,fontWeight:700,color:T.sub}},'Key'):null),
    tryKey?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',padding:'0 16px 8px'}},YT_CATS.map(([k,l])=>h('button',{key:k||'all',onClick:()=>{if(k!==cat){vibrate&&vibrate(5);setCat(k)}},className:'act95',
      style:{flexShrink:0,padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:700,background:cat===k?T.fg:T.card,color:cat===k?T.bg:T.fg}},l))):null,
    showKeyCard?keyCard:null,
    tryKey&&!showKeyCard?(yt.err&&!posts.length?h('div',{style:{padding:'0 16px',fontSize:13.5,color:T.sub,lineHeight:1.5}},yt.err+'.')
      :posts.length?h(Fragment,null,vShown.map((p,i)=>vRow(p,i)),
        posts.length>15?h('button',{onClick:()=>setMoreV(!moreV),className:'act95',style:{display:'block',margin:'6px auto 0',padding:'8px 16px',borderRadius:skR(16),fontSize:13,fontWeight:700,background:A(T.fg,.07),color:T.fg}},
          moreV?'Show fewer':'Show more ('+(posts.length-15)+')'):null)
      :h('div',{style:{padding:'0 16px',fontSize:13.5,color:T.sub}},'Loading trending videos…')):null,
    h('div',{style:{padding:'18px 16px 8px',fontSize:11.5,color:T.sub,lineHeight:1.5}},
      'Searches: Google Trends (approximate searches in the last day'+(region==='global'?'; World merges '+GLOBAL_GEOS.map(g=>FLAG[g]).join(' ')+' and ranks what trends in more countries first':'')+'). '+
      'Videos: YouTube’s Trending chart'+(region==='global'?' for the same countries':' for India')+'. “In your feed” counts posts from the accounts you follow that mention the search.'));
}

/* ============================== the Trending tab ============================== */
const WINDOWS=[['6h','6 hours',6*HOUR],['24h','24 hours',DAY],['3d','3 days',3*DAY],['7d','7 days',7*DAY]];
const SORTS=[['trend','Trend'],['views','Views'],['vph','Views/hr']];

function Trending({T,S,brief,onBrief,onSetting,items,groups,favIds,getPosts,dataKey,isDone,onOpen,onWatch,padTop,padBottom,toastFn}){
  /* My feed (the accounts you follow) · India · Global */
  const [region,setRegionS]=useState(()=>{const v=kept('insta_trend_r','mine');return['mine','IN','global'].includes(v)?v:'mine'});
  const setRegion=v=>{setRegionS(v);keep('insta_trend_r',v)};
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
  /* option A: one chip row (All · your groups · Favorites); platforms, time and source live in the filter */
  const live=(items||[]).filter(it=>!it.muted&&src(it)!=='web');
  const chipGroups=(groups||[]).filter(g=>live.some(it=>it.groupId===g.id));
  const grp=scope.indexOf('g:')===0?chipGroups.find(g=>'g:'+g.id===scope)||null:null;
  const apps=(typeof SRC_DEF!=='undefined'?SRC_DEF.map(x=>x[0]):[]).filter(k=>live.some(it=>src(it)===k));
  const [off,setOffS]=useState(()=>{try{return JSON.parse(kept('insta_trend_off','[]'))||[]}catch(e){return[]}});
  const setOff=v=>{setOffS(v);keep('insta_trend_off',v);setTopic('')};
  const offOn=off.filter(k=>apps.includes(k));
  const [filt,setFilt]=useState(false);
  const [ins,setIns]=useState(false); // Insights: numbers, AI briefing, topics, channels… (option A keeps the page to the list)
  const ids=useMemo(()=>{
    if(!useFav&&!grp&&!offOn.length)return null;
    let l=live;if(useFav){const f=new Set(favIds);l=l.filter(it=>f.has(it.id))}
    if(grp)l=l.filter(it=>it.groupId===grp.id);
    if(offOn.length)l=l.filter(it=>!offOn.includes(src(it)));
    return l.map(it=>it.id);
  },[useFav,grp&&grp.id,offOn.join(),(favIds||[]).join(),items]);

  const data=useMemo(()=>{
    const now=Date.now();
    const known=getPosts(now-30*DAY,now+HOUR,ids).filter(p=>!p.card); // a month: interests, channel baselines, suggestions
    const {posts,byAcct,topics,heat}=rankWindow(known,span,now);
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
  },[win,ids?ids.join():'',tick,dataKey]);

  const [dismissed,setDismissed]=useState(()=>{try{return JSON.parse(kept('insta_trend_tipx','[]'))||[]}catch(e){return[]}});
  const dismiss=k=>{const n=dismissed.concat([k]).slice(-80);setDismissed(n);keep('insta_trend_tipx',n)};

  const sel=topic?data.topics.find(t=>t.term===topic):null;
  const list=useMemo(()=>{
    let l=sel?data.posts.filter(p=>topicHas(sel,p)):data.posts;
    const f=sort==='views'?(p=>p.views||0):sort==='vph'?(p=>p.vph||0):(p=>p.trend||0);
    l=l.slice().sort((a,b)=>f(b)-f(a)||(b.e.publishedMs||0)-(a.e.publishedMs||0));
    if(sort!=='trend')l=l.filter(p=>p.views);
    return l;
  },[data,topic,sort]);

  const play=(p,from)=>{vibrate&&vibrate(5);
    if(isYt(p)&&onWatch){const vl=(from||list).filter(isYt);const i=vl.indexOf(p);onWatch(i>=0?vl:[p],Math.max(0,i));return}
    onOpen&&onOpen(p)};
  const windowLabel=(WINDOWS.find(w=>w[0]===win)||WINDOWS[0])[1].replace(/^/,'the last ');
  const aiK=(grp?scope:useFav?'fav':'all')+':'+win+(offOn.length?':-'+offOn.join(','):'');const ai=aiAll[aiK];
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
  const seg=(opts,val,set)=>h('div',{style:{display:'flex',padding:3,borderRadius:skR(12),background:A(T.fg,.07),gap:2}},
    opts.map(([k,l])=>h('button',{key:k,onClick:()=>{if(k!==val){vibrate&&vibrate(5);set(k)}},'aria-pressed':val===k,className:'act95',
      style:{padding:'6px 11px',borderRadius:skR(9),fontSize:12.5,fontWeight:700,background:val===k?T.bg:'transparent',color:val===k?T.fg:T.sub,
        boxShadow:val===k?'0 1px 3px rgba(0,0,0,.12)':'none',whiteSpace:'nowrap'}},l)));
  const Ava=({it,size})=>h('span',{style:{display:'flex',width:size,height:size,borderRadius:'50%',overflow:'hidden',flexShrink:0,background:'#888',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:800,fontSize:size*.4}},
    typeof AvatarPic==='function'?h(AvatarPic,{it,fallback:nameOf(it).replace(/^@/,'').charAt(0).toUpperCase()}):nameOf(it).charAt(0));
  const tile=(label,value,sub)=>h('div',{style:{flex:'1 0 120px',minWidth:120,padding:'12px 13px',borderRadius:skR(14),background:T.card}},
    h('div',{style:{fontSize:11.5,fontWeight:700,color:T.sub,letterSpacing:'.02em'}},label),
    h('div',{style:{fontSize:22,fontWeight:800,color:T.fg,marginTop:3,letterSpacing:'-.02em'}},value),
    sub?h('div',{style:{fontSize:11.5,color:T.sub,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},sub):null);
  const statLine=p=>{const bits=[];
    if(p.views)bits.push(h('span',{key:'v'},fmtN(p.views)+' views'));
    if(p.ratio>=1.5)bits.push(h('span',{key:'x',style:{color:HOT,fontWeight:700}},p.ratio.toFixed(1)+'× usual'));
    return bits.length?h('div',{style:{display:'flex',flexWrap:'wrap',gap:'2px 10px',fontSize:12,color:T.sub,marginTop:4}},bits):null};
  const row=(p,i,from)=>{const th=thumbOf(p),done=isDone(p);
    return h('button',{key:p.e.url,onClick:()=>play(p,from),className:'act98',style:{display:'flex',gap:12,width:'100%',textAlign:'left',padding:'10px 16px',alignItems:'flex-start',opacity:done?.62:1}},
      h('span',{style:{width:22,flexShrink:0,fontSize:17,fontWeight:800,color:i<3?HOT:T.sub,paddingTop:2,textAlign:'center'}},i+1),
      th?h('span',{style:{position:'relative',flexShrink:0,width:isShort(p)?62:112,height:isShort(p)?96:63,borderRadius:skR(10),overflow:'hidden',background:A(T.fg,.08)}},
        h('img',{src:th,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.currentTarget.style.visibility='hidden'},style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}),
        !done&&p.isNew?h('span',{style:{position:'absolute',top:5,left:5,width:8,height:8,borderRadius:4,background:'#4a7fd4',boxShadow:'0 0 0 2px #fff'}}):null):null,
      h('span',{style:{flex:1,minWidth:0,display:'block'}},
        h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:14.5,fontWeight:650,lineHeight:1.3,color:T.fg}},titleOf(p)),
        h('span',{style:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:T.sub,marginTop:3,whiteSpace:'nowrap',overflow:'hidden'}},appIcon(src(p.it),12),
          h('span',{style:{overflow:'hidden',textOverflow:'ellipsis'}},[nameOf(p.it),ago(p.e.publishedMs),isShort(p)?'Short':''].filter(Boolean).join(' · '))),
        statLine(p)))};

  const empty=!data.posts.length;
  const recentMine=useMemo(()=>region==='mine'?[]:getPosts(Date.now()-3*DAY,Date.now()+HOUR,null).filter(p=>!p.card),[region,dataKey]);
  const likes=useMemo(()=>[...data.prof.w.entries()].sort((a,b)=>b[1].n-a[1].n).slice(0,14).map(x=>x[0]),[data]);
  const aiPicks=ai&&ai.picks?ai.picks.map(x=>({p:data.posts.find(p=>p.e.url===x.url),why:x.why})).filter(x=>x.p):[];
  const tips=data.tips.filter(t=>!dismissed.includes(t.k)).slice(0,4);
  const runTip=t=>{vibrate&&vibrate(6);
    if(t.run==='top'){const top=data.posts.filter(p=>data.hot.has(p)&&!isDone(p)).sort((a,b)=>b.trend-a.trend);if(top[0])play(top[0],top);return}
    if(typeof t.run==='string'&&t.run.indexOf('topic:')===0){setTopic(t.run.slice(6));return}
    t.run();toastFn&&toastFn(t.done);dismiss(t.k)};
  const maxCh=data.channels.length?data.channels[0].views:1;
  const pick=v=>{vibrate&&vibrate(5);setScope(v);if(region!=='mine')setRegion('mine')};
  const chip=(k,label,icon)=>{const on=region==='mine'&&(k==='all'?!grp&&!useFav:k===scope);
    return h('button',{key:k,onClick:()=>pick(k),'aria-pressed':on,className:'act95',
      style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:'0 13px',borderRadius:skR(17),fontSize:13.5,fontWeight:650,whiteSpace:'nowrap',
        background:on?(dk?'#fff':T.fg):T.card,color:on?(dk?'#111':T.bg):T.fg}},icon||null,label)};
  const filtLit=offOn.length>0||win!=='24h'||region!=='mine';
  const box=on=>on?h('span',{style:{width:22,height:22,borderRadius:skR(6),background:'#0a84ff',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},Icons.check(14))
    :h('span',{style:{width:22,height:22,borderRadius:skR(6),boxShadow:'inset 0 0 0 2px '+A(T.fg,.35),flexShrink:0}});
  const lbl=t=>h('div',{style:{fontSize:11,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:'.05em',padding:'10px 10px 6px'}},t);
  const filterMenu=filt?h(Fragment,null,
    h('div',{onClick:()=>setFilt(false),style:{position:'fixed',inset:0,zIndex:40,background:'rgba(0,0,0,.35)'}}),
    h('div',{role:'menu',style:{position:'absolute',left:12,top:48,zIndex:41,width:300,maxWidth:'calc(100vw - 24px)',maxHeight:'70vh',overflowY:'auto',background:T.sheet||T.card,
        border:'1px solid '+A(T.fg,.12),borderRadius:skR(16),padding:6,boxShadow:'0 20px 50px rgba(0,0,0,.5)'}},
      h('div',{style:{display:'flex',alignItems:'center',paddingRight:6}},
        h('div',{style:{flex:1}},lbl('Platforms · pick any')),
        offOn.length?h('button',{onClick:()=>setOff([]),className:'act95',style:{fontSize:12.5,fontWeight:700,color:T.accent||'#0a84ff'}},'Select all'):null),
      apps.map(k=>{const on=!offOn.includes(k);
        return h('button',{key:k,role:'menuitemcheckbox','aria-checked':on,onClick:()=>{vibrate&&vibrate(5);setOff(on?offOn.concat([k]):offOn.filter(x=>x!==k))},className:'act98',
          style:{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'8px 10px',borderRadius:skR(9),textAlign:'left',color:on?T.fg:T.sub}},
          h('span',{style:{width:28,height:28,borderRadius:skR(14),display:'flex',alignItems:'center',justifyContent:'center',background:A(T.fg,.08),flexShrink:0}},appIcon(k,16)),
          h('span',{style:{flex:1,fontSize:14.5,fontWeight:600}},appLabel(k)),box(on))}),
      lbl('Sort'),h('div',{style:{padding:'0 6px'}},seg(SORTS,sort,setSort)),
      lbl('Time'),h('div',{style:{padding:'0 6px'}},seg(WINDOWS.map(w=>[w[0],w[1]]),win,setWin)),
      lbl('Source'),h('div',{style:{padding:'0 6px 6px'}},seg([['mine','My feed'],['IN','🇮🇳 India'],['global','🌐 Global']],region,v=>{setRegion(v);setFilt(false)}))))
    :null;
  const controls=h('div',{style:{position:'relative'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'10px 16px 2px'}},
      h('button',{onClick:()=>{vibrate&&vibrate(5);setFilt(!filt)},'aria-label':'Filter','aria-expanded':filt,className:'act90',
        style:{position:'relative',flexShrink:0,width:40,height:34,borderRadius:skR(17),display:'flex',alignItems:'center',justifyContent:'center',zIndex:filt?42:'auto',
          background:filt?(dk?'#fff':T.fg):T.card,color:filt?(dk?'#111':T.bg):T.fg}},Icons.filter(17),
        filtLit&&!filt?h('span',{style:{position:'absolute',top:3,right:6,width:8,height:8,borderRadius:4,background:T.accent||'#0a84ff'}}):null),
      h('div',{className:'sx',style:{flex:1,minWidth:0,display:'flex',gap:7,overflowX:'auto'}},
        chip('all','All'),chipGroups.map(g=>chip('g:'+g.id,g.name)),
        (favIds||[]).length?chip('fav','Favorites',h('span',{style:{display:'flex',color:'#ff4d7d'}},Icons.heart(13,true))):null)),
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'6px 16px 2px 18px'}},
      h('span',{style:{flex:1,minWidth:0,fontSize:12,color:T.sub,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},
        [region==='mine'?'My feed':region==='IN'?'India':'Global','last '+(WINDOWS.find(w=>w[0]===win)||WINDOWS[0])[1],
          region!=='mine'?'':offOn.length?(apps.length-offOn.length)+' of '+apps.length+' platforms':'',
          region==='mine'&&sort!=='trend'?'by '+(SORTS.find(x=>x[0]===sort)||[0,''])[1].toLowerCase():''].filter(Boolean).join(' · ')),
      region==='mine'&&!empty?h('button',{onClick:()=>{vibrate&&vibrate(5);setIns(true)},className:'act95',
        style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:30,padding:'0 12px',borderRadius:skR(15),background:T.card,color:T.fg,fontSize:12.5,fontWeight:700}},
        typeof Icons.chart==='function'?Icons.chart(14):null,'Insights'):null),
    filterMenu);
  const shown=more?list.slice(0,60):list.slice(0,15);

  /* Insights (option A): the numbers, the AI briefing and picks, topics, channels, recommendations and suggestions, in one sheet */
  const insightsEl=ins&&!empty&&region==='mine'&&typeof Sheet==='function'?h(Sheet,{portal:true,T,title:'Insights',onClose:()=>setIns(false),z:90,maxH:'92%'},
    h('div',{style:{paddingBottom:'calc(20px + env(safe-area-inset-bottom))'}},
        /* numbers */
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',padding:'10px 16px 2px'}},
          tile('Posts',fmtN(data.posts.length),data.accounts+' account'+(data.accounts===1?'':'s')),
          tile('Video views',data.totalViews?fmtN(data.totalViews):'—',data.vids?data.vids+' video'+(data.vids===1?'':'s')+' with counts':'YouTube shows counts'),
          tile('Fastest',data.fastest?fmtN(data.fastest.vph)+'/hr':'—',data.fastest?nameOf(data.fastest.it):'views per hour'),
          tile('Hot topics',String(data.topics.length),data.topics[0]?'Top: '+data.topics[0].term:'none yet')),
        /* AI briefing */
        head('✦ AI briefing',h('button',{onClick:askAi,disabled:aiBusy,className:'act95',style:{display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:700,
          background:aiKeyed(S)?(dk?'#fff':T.fg):A(T.fg,.07),color:aiKeyed(S)?(dk?'#111':T.bg):T.fg,opacity:aiBusy?.6:1}},aiBusy?'Thinking…':ai?'↻ Refresh':'✦ Ask AI')),
        h('div',{style:{margin:'0 16px',padding:'13px 15px',borderRadius:skR(14),background:T.card}},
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
          h('div',{style:{display:'flex',flexWrap:'wrap',gap:7,padding:'0 16px'}},data.topics.slice(0,6).map(t=>{const on=topic===t.term;
            return h('button',{key:t.term,onClick:()=>{vibrate&&vibrate(5);setTopic(on?'':t.term);setIns(false)},'aria-pressed':on,className:'act95',
              style:{display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:skR(16),fontSize:13,fontWeight:700,
                background:on?HOT:A(HOT,dk?.16:.09),color:on?'#fff':T.fg}},
              h('span',null,t.term),
              null)}))):null,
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
            return h('button',{key:p.e.url,onClick:()=>play(p,data.recs.map(r=>r.p)),className:'act95',style:{flexShrink:0,width:200,textAlign:'left',borderRadius:skR(14),overflow:'hidden',background:T.card,display:'flex',flexDirection:'column'}},
              th?h('img',{src:th,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.currentTarget.style.visibility='hidden'},style:{width:'100%',height:112,objectFit:'cover',display:'block',background:A(T.fg,.08)}}):null,
              h('span',{style:{padding:'9px 10px 10px',display:'block'}},
                h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:13.5,fontWeight:700,lineHeight:1.3,color:T.fg}},titleOf(p)),
                h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},[nameOf(p.it),p.views?fmtN(p.views)+' views':'',ago(p.e.publishedMs)].filter(Boolean).join(' · ')),
                h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:11.5,color:T.accent||T.fg,marginTop:5,lineHeight:1.3}},why)))}))):
          data.prof.doneN<3?h(Fragment,null,head('Recommended for you'),h('div',{style:{padding:'0 16px',fontSize:13.5,color:T.sub,lineHeight:1.5}},'Recommendations appear as you watch and finish posts.')):null,
        /* suggestions */
        tips.length?h(Fragment,null,head('Suggestions'),
          tips.map(t=>h('div',{key:t.k,style:{display:'flex',alignItems:'center',gap:11,margin:'0 16px 8px',padding:'11px 12px',borderRadius:skR(14),background:T.card}},
            t.it?h(Ava,{it:t.it,size:34}):h('span',{style:{display:'flex',width:34,height:34,borderRadius:skR(17),alignItems:'center',justifyContent:'center',background:A(HOT,.12),color:HOT,flexShrink:0}},(Icons[t.icon]||Icons.bolt)(18)),
            h('div',{style:{flex:1,minWidth:0,fontSize:13.5,lineHeight:1.4,color:T.fg}},t.text),
            h('button',{onClick:()=>runTip(t),className:'act95',style:{flexShrink:0,padding:'7px 12px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:12.5,fontWeight:700}},t.act),
            h('button',{onClick:()=>dismiss(t.k),'aria-label':'Dismiss suggestion',className:'act90',style:{display:'flex',padding:3,color:T.sub,flexShrink:0}},Icons.x(14))))):null,
        h('div',{style:{padding:'18px 16px 8px',fontSize:11.5,color:T.sub,lineHeight:1.5}},
          'Views come from YouTube’s feeds and update with every refresh; growth (▲) is measured on this device between refreshes. Other apps’ posts trend by topic and freshness.'))):null;
  return h('div',{className:'sy',style:{position:'absolute',inset:0,overflowY:'auto',WebkitOverflowScrolling:'touch',
      padding:(typeof padTop==='string'?padTop:'calc('+padTop+'px + env(safe-area-inset-top))')+' 0 '+padBottom,background:T.bgFx,color:T.fg}},
    h('div',{style:{maxWidth:640,margin:'0 auto'}},
      /* controls (option A): ☰ filter · All · your groups · ♥ Favorites, and a line saying what the filter is set to */
      controls,
      region!=='mine'?h(RegionTrends,{key:region,T,S,region,onSetting,onOpen,onWatch,isDone,feedPosts:recentMine,likes,toastFn,kit:{head,seg,A,HOT,UP,dk}})
      :empty?h('div',{style:{padding:'40px 26px',textAlign:'center'}},
          h('div',{style:{display:'flex',justifyContent:'center',color:HOT,marginBottom:10}},Icons.flame(34)),
          h('div',{style:{fontSize:18,fontWeight:800,marginBottom:6}},'Nothing trending yet'),
          h('div',{style:{fontSize:14,color:T.sub,lineHeight:1.5}},'No posts in the '+windowLabel.replace(/^the /,'')+(useFav?' from your favorites':grp?' in '+grp.name:'')+(offOn.length?' on the platforms you picked':'')+'. Try a longer period'+(useFav||grp?' or All':'')+(offOn.length?', turn platforms back on in the filter':'')+', or refresh My Routine.'))
      :h(Fragment,null,
        /* trending list */
        sel?h('div',{style:{display:'flex',padding:'8px 16px 0'}},h('button',{onClick:()=>setTopic(''),className:'act95',style:{display:'flex',alignItems:'center',gap:6,height:30,padding:'0 12px',borderRadius:skR(15),background:HOT,color:'#fff',fontSize:12.5,fontWeight:700}},'Topic · '+sel.term,Icons.x(12))):h('div',{style:{height:6}}),
        list.length?h(Fragment,null,shown.map((p,i)=>row(p,i)),
            list.length>15?h('button',{onClick:()=>setMore(!more),className:'act95',style:{display:'block',margin:'6px auto 0',padding:'8px 16px',borderRadius:skR(16),fontSize:13,fontWeight:700,background:A(T.fg,.07),color:T.fg}},
              more?'Show fewer':'Show more ('+(Math.min(list.length,60)-15)+')'):null)
          :h('div',{style:{padding:'4px 16px',fontSize:13.5,color:T.sub}},sort==='trend'?'No posts here.':'No view counts in this period. Views come from YouTube videos.')),
      insightsEl));
}

window.InstaTrending={Trending,recordViews,rankWindow,searchTrends,aiBrief,interestProfile,termsOf,TAB:['trend','Trending'],util:{titleOf,thumbOf,nameOf,ago,fmtN,isYt,isShort,src,appLabel,appIcon,keep,kept,aiKeyed,parseJson,stripHtml}};
})();
