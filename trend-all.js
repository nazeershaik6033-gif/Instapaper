/* Evolve — everything that is trending, in one ranked list
   Used by Front Page's Trending section and the All trending widget (both drawn by front-page.js).
   Sources, each one optional (one that can't be reached is left out):
   - Google's top searches, India or the world (trending.js)
   - stories many of your papers ran, and Eenadu's own trending list (paper-shorts.js)
   - the fastest posts and videos from the accounts you follow (trending.js rankWindow)
   - Wikipedia's most-read articles that are rising, with five days of reads (Wikimedia's public feed)
   - Hacker News' front page, for tech (its public search API)
   The last two are read straight from their public APIs; nothing about you is sent.
   The same subject in several sources becomes one entry ("more" holds the others) and ranks higher for it. Ranks are kept
   on this device for a day, so an entry can say it is new or how many places it moved.
   Loaded after trending.js and paper-shorts.js, before front-page.js. */
(function(){
'use strict';
const {useState,useEffect,useMemo}=React;
const MIN=60000,HOUR=60*MIN,DAY=24*HOUR;
const get=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

/* ---------- Wikipedia and Hacker News: kept for 30 minutes; when one can't be reached, the last copy (up to a day old) ---------- */
const inFlight={};
function kept(key,load){
  const c=get(key,null),age=c?Date.now()-c.at:Infinity;
  if(age<30*MIN)return Promise.resolve(c.data);
  if(!inFlight[key])inFlight[key]=load().then(data=>{if(!data.length)throw new Error('empty');put(key,{at:Date.now(),data});return data})
    .catch(()=>age<DAY?c.data:[]).finally(()=>{delete inFlight[key]});
  return inFlight[key];
}
async function json(url){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),12000);
  try{const r=await fetch(url,{signal:ac.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw new Error(String(r.status));return await r.json()}finally{clearTimeout(t)}}
const DULL=/^(main page|special:|wikipedia:|portal:|deaths in |lists? of |.*\bdisambiguation\b)|porn|xxx|xhamster|\bsex\b|\bnude/i;
function parseWiki(j){
  return(((j||{}).mostread||{}).articles||[]).map(a=>{const t=((a.titles||{}).normalized)||a.title||'',past=(a.view_history||[]).map(v=>v.views||0),before=past.slice(0,-1);
    const usual=before.length?before.reduce((x,y)=>x+y,0)/before.length:0;
    return{title:t,about:a.description||'',text:String(a.extract||'').slice(0,600),img:(a.thumbnail||{}).source||'',url:(((a.content_urls||{}).mobile)||{}).page||'https://en.wikipedia.org/wiki/'+encodeURIComponent(t.replace(/ /g,'_')),
      views:a.views||0,past,up:usual?a.views/usual:1}})
    .filter(a=>a.title&&!DULL.test(a.title)&&a.up>=1.3) // the same film tops the list for weeks: only what is rising
    .sort((a,b)=>Math.log10(b.views)*Math.min(3,Math.log2(1+b.up))-Math.log10(a.views)*Math.min(3,Math.log2(1+a.up))).slice(0,15);
}
const wiki=()=>kept('insta_hot_wiki',async()=>{
  for(const back of[0,1]){const d=new Date(Date.now()-back*DAY).toISOString().slice(0,10).replace(/-/g,'/');
    try{const l=parseWiki(await json('https://en.wikipedia.org/api/rest_v1/feed/featured/'+d));if(l.length)return l}catch(e){if(back)throw e}}
  return[]});
const parseHn=j=>((j||{}).hits||[]).map(x=>({id:x.objectID,title:x.title||'',url:x.url||'https://news.ycombinator.com/item?id='+x.objectID,talk:'https://news.ycombinator.com/item?id='+x.objectID,points:x.points||0,comments:x.num_comments||0,at:Date.parse(x.created_at)||0}))
  .filter(x=>x.title&&x.id).sort((a,b)=>b.points/Math.pow((Date.now()-b.at)/HOUR+4,.8)-a.points/Math.pow((Date.now()-a.at)/HOUR+4,.8)).slice(0,15);
const hn=()=>kept('insta_hot_hn',async()=>parseHn(await json('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30')));

/* ---------- one id and one kind per entry ---------- */
const idOf=d=>d.t==='news'?String(d.e.s.id):d.t==='saved'?'a:'+d.a.id:d.t==='search'?'g:'+d.x.term:d.t==='wiki'?'w:'+d.w.title:d.t==='hn'?'hn:'+d.n.id:'p:'+d.p.e.url;
const KINDS=[['search','Searches'],['news','News'],['post','Videos & posts'],['wiki','Wikipedia'],['hn','Tech']];

/* ---------- the same subject in two sources ---------- */
const norm=s=>' '+String(s||'').toLowerCase().replace(/['’]s\b/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()+' ';
const WEAK=new Set('the and for with from live news today score result results latest video movie film match game series price new year years day days how what who why when 2025 2026 2027 2028'.split(' '));
/* a name to look for: {all: as a phrase, own: its telling words}, or null when it is too plain to tell two subjects apart */
function nameOf(t){const w=norm(String(t).replace(/\(.*?\)/g,' ')).trim().split(' '),own=w.filter(x=>x.length>=3&&!WEAK.has(x));
  return own.length>1||(own.length===1&&own[0].length>=6)?{all:' '+w.join(' ')+' ',own}:null}
/* texts: one per telling. All the telling words must be in the same one, so ten papers' words don't add up to a match */
const says=(texts,n)=>texts.some(t=>t.indexOf(n.all)>=0||(n.own.length>1&&n.own.every(w=>t.indexOf(' '+w+' ')>=0)));
const bare=u=>String(u||'').replace(/^https?:\/\/(www\.|m\.)?/,'').replace(/[?#].*$/,'').replace(/\/$/,'');

function merge(list){
  const groups=[];
  list.slice().sort((a,b)=>(b.name?1:0)-(a.name?1:0)||b.base-a.base).forEach(x=>{
    const g=groups.find(g=>(g.name&&says(x.texts,g.name))||(x.name&&says(g.texts,x.name))||(x.urls||[]).some(u=>g.urls.has(u)));
    if(g){g.all.push(x);g.texts=g.texts.concat(x.texts);(x.urls||[]).forEach(u=>g.urls.add(u))}else groups.push({name:x.name,texts:x.texts,urls:new Set(x.urls||[]),all:[x]})});
  const order=['news','search','post','hn','wiki'];
  return groups.map(g=>{g.all.sort((a,b)=>order.indexOf(a.d.t)-order.indexOf(b.d.t)||b.base-a.base);
    const kinds=new Set(g.all.map(x=>x.d.t));
    return{d:Object.assign({},g.all[0].d,{more:g.all.slice(1).map(x=>x.d)}),score:Math.max(...g.all.map(x=>x.base))+18*(kinds.size-1)}});
}
/* best first, but one source doesn't fill the top: each of the last four places it took costs it some */
function spread(l){const left=l.slice().sort((a,b)=>b.score-a.score),out=[];
  while(left.length){const near=out.slice(-4);let bi=0,bs=-Infinity;
    for(let i=0;i<left.length&&i<40;i++){const s=left[i].score-9*near.filter(d=>d.t===left[i].d.t).length;if(s>bs){bs=s;bi=i}}
    out.push(left.splice(bi,1)[0].d)}
  return out}

/* ---------- ▲ ▼ New: against the ranks of 45 minutes to a day and a half ago ---------- */
const HIST='insta_hot_hist';
function moves(region,list,save){
  const all=get(HIST,{}),h=(all[region]||[]).filter(x=>Date.now()-x.at<36*HOUR),now=Date.now();
  const ref=h.filter(x=>now-x.at>=45*MIN).pop();
  if(save&&list.length>=5&&!(h.length&&now-h[h.length-1].at<30*MIN)){const r={},k={};list.slice(0,40).forEach((d,i)=>{r[idOf(d)]=i+1;k[d.t]=1});
    all[region]=h.concat([{at:now,r,k}]).slice(-8);put(HIST,all)}
  const out={};if(ref)list.forEach((d,i)=>{const was=ref.r[idOf(d)];if(was){if(was!==i+1)out[idOf(d)]=was-(i+1)}else if(ref.k[d.t]&&i<20)out[idOf(d)]='new'});
  return out;
}

/* ---------- everything together ---------- */
/* news: the stories at least three of your papers ran, and Eenadu's trending list */
function bigNews(entries){return entries.filter(e=>e.s.trendRank||(e.c&&e.c.papers.length>=3)).map(e=>({e,base:Math.min(56,(e.c?e.c.papers.length:0)*8)+(e.s.trendRank?Math.max(6,30-e.s.trendRank*2.4):0)}))
  .sort((a,b)=>b.base-a.base).slice(0,24)}
function build({region,searches,entries,posts,wikis,hns,enOf}){
  const L=[];
  (searches||[]).slice(0,30).forEach((x,i)=>L.push({d:{t:'search',x},base:44-i*1.5+Math.min(30,Math.log10(1+(x.traffic||0))*6)-8,texts:[norm(x.term)],name:nameOf(x.term),urls:x.news.map(n=>bare(n.url))}));
  (wikis||[]).forEach((w,i)=>L.push({d:{t:'wiki',w},base:38-i*2,texts:[norm(w.title+' '+w.about)],name:nameOf(w.title)}));
  (hns||[]).forEach((n,i)=>L.push({d:{t:'hn',n},base:(region==='global'?42:32)-i*2,texts:[norm(n.title)],urls:[bare(n.url)]}));
  if(region!=='global'){
    bigNews(entries||[]).forEach(({e,base})=>L.push({d:{t:'news',e},base,texts:tellings(e).map(s=>norm(s.title+' '+((enOf&&enOf(s)||{}).t||'')+' '+decodeURI_(s.url).replace(/^https?:\/\/[^/]+/,''))),urls:tellings(e).map(s=>bare(s.url))}));
    const top=posts&&posts.length?posts[0].p.trend||1:1;
    (posts||[]).forEach((d,i)=>L.push({d,base:46*Math.min(1,(d.p.trend||0)/top)-i*.6,texts:[norm(d.p.e.title)]}))}
  return{list:spread(merge(L)),byKind:Object.fromEntries(KINDS.map(([k])=>[k,L.filter(x=>x.d.t===k).sort((a,b)=>b.base-a.base).map(x=>x.d)]))};
}
const tellings=e=>e.c?e.c.members:[e.s];
const decodeURI_=u=>{try{return decodeURIComponent(u||'')}catch(e){return u||''}};

/* the fastest posts of your accounts, two from each at most */
function fastPosts(brief){const TR=window.InstaTrending;if(!TR||!TR.rankWindow)return[];const b=brief||{},now=Date.now(),m=new Map();
  (b.items||[]).forEach(it=>{if(it.muted)return;((((b.feeds||{})[it.id])||{}).entries||[]).forEach(e=>{const t=e&&e.publishedMs||0;if(!e||!e.url||m.has(e.url)||t<now-30*DAY||t>now+HOUR)return;m.set(e.url,{e,it})})});
  const known=[...m.values()];let r=TR.rankWindow(known,DAY,now);if(r.posts.length<8)r=TR.rankWindow(known,3*DAY,now);
  const per={};return r.posts.sort((a,c)=>c.trend-a.trend).map(p=>{const t=p.vph?null:r.topics.find(x=>p._t.has(x.match)&&x.accounts>1);return p.vph||t?{t:'post',p,why:t?t.accounts+' accounts on “'+t.term+'”':''}:null})
    .filter(x=>x&&(per[x.p.it.id]=(per[x.p.it.id]||0)+1)<=2).slice(0,24)}

/* entries: today's stories (front-page.js passes them), hidden: ids to leave out */
function useHot({brief,entries,enOf,hidden,region}){
  const [ext,setExt]=useState({});
  useEffect(()=>{let live=true;const TR=window.InstaTrending;
    const go=()=>{const set=(k,p)=>Promise.resolve(p).catch(()=>[]).then(v=>{if(live)setExt(x=>Object.assign({},x,{[k]:v}))});
      set('g_'+region,TR&&TR.searchTrends?TR.searchTrends(region==='global'?'global':'IN').then(l=>l.filter(x=>!x.news.length||readable(x).length)):[]);set('wiki',wiki());set('hn',hn())};
    go();const back=()=>{if(!document.hidden)go()},iv=setInterval(back,30*MIN);document.addEventListener('visibilitychange',back);
    return()=>{live=false;clearInterval(iv);document.removeEventListener('visibilitychange',back)}},[region]);
  const posts=useMemo(()=>fastPosts(brief),[brief&&brief.feeds,brief&&brief.items]);
  const searches=ext['g_'+region],ready=!!(searches&&ext.wiki&&ext.hn);
  const all=useMemo(()=>build({region,searches,entries,posts,wikis:ext.wiki,hns:ext.hn,enOf}),[region,searches,entries,posts,ext.wiki,ext.hn]);
  const mv=useMemo(()=>moves(region,all.list,ready&&(region==='global'||entries.length>0)),[all,ready,region]);
  return useMemo(()=>{const ok=d=>!hidden[idOf(d)];return{ready,moves:mv,list:all.list.filter(ok),byKind:Object.fromEntries(Object.entries(all.byKind).map(([k,l])=>[k,l.filter(ok)]))}},[all,mv,hidden,ready]);
}
/* a search's news in English or Telugu (Google also sends Hindi, Bengali, Tamil…) */
const readable=x=>x.news.filter(n=>!/[\u0900-\u0BFF\u0C80-\u0DFF\u0600-\u06FF]/.test(n.title));

window.InstaHot={useHot,idOf,KINDS,readable,_build:build,_parseWiki:parseWiki,_parseHn:parseHn,_norm:norm};
})();
