/* Evolve — Newspaper (Paper Shorts)
   Today's papers as Inshorts-style shorts, on their own tab (the newspaper icon in the bottom bar).
   Papers: Eenadu (Telugu), The Hindu and Business Standard (English). A switcher above the tabs shows All papers or one.
   Where the news comes from
   - Eenadu: eenadu.net section pages — every story's headline, photo and Eenadu's own summary; the full article is read
     from its page when you open it. Story links carry a desk code: codes ending in 99 are the print edition's
     (18xx Telangana / Greater Hyderabad, 17xx Andhra Pradesh, others national), and the home page carries the state
     editions' front-page stories as one block. Its home page order, trending list (#1–#10) and breaking list add to the 🔥 score.
   - The Hindu and Business Standard: their free RSS feeds (headline, summary, photo, section, time). Their e-papers are
     for subscribers, so Paper links there.
   - The same story in several papers is found by matching words: Eenadu's English link slug and translated headline
     against the English papers' headlines and summaries. In All papers it becomes one short ("3 papers · 4 stories"),
     ranks higher, and Compare shows each paper's version side by side.
   - Your topics show as chips above the shorts: one tap reads only that topic (e.g. Business) across the papers.
   - Translations: free Google Translate (Eenadu → English, the others → Telugu), cached on this device.
   Loading: the saved paper shows at once; Eenadu's home page and the two feeds come first and the shorts redraw as each
   page lands. Everything is fetched through the feed proxy (Settings → Behavior → Feed proxy) or the public proxy pool.
   Screens: Shorts (swipe up for the next) · Big today · Paper (tap a page: the zoomable reader) · Topics (your papers). Also a Home widget, Newspaper (kind 'eenadu').
   Loaded before app.js; app.js globals (h, Icons, skR, hexA, isDarkTheme, vibrate, fetchRawAcross, googleTranslate,
   translateEngine, aiChat) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useLayoutEffect,useMemo,useRef}=React;
const MIN=60000,HOUR=3600000;
const KEY='insta_news_v1',EN_KEY='insta_news_en_v1',PREF_KEY='insta_news_prefs_v1',FOCUS_KEY='insta_news_focus';
const SITE='https://www.eenadu.net/';
const TE_FONT="'Noto Sans Telugu','Kohinoor Telugu','Telugu Sangam MN','Gautami',system-ui,sans-serif";
const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
const R=n=>typeof skR==='function'?skR(n):n;
const vib=n=>{try{vibrate&&vibrate(n)}catch(e){}};
const lsGet=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

/* ============================== sources ============================== */
/* [path, topic it adds, role] — role: home (editorial order) · trend (Eenadu's #1–#10) · breaking */
const PAGES=[
  ['', null,'home'],['trending-news',null,'trend'],['breaking-news-list',null,'breaking'],
  ['telangana','Telangana'],['telangana/districts/hyderabad','Hyderabad'],['andhra-pradesh','Andhra Pradesh'],
  ['india','India'],['world','World'],['sports','Sports'],['movies','Cinema'],['business','Business'],
  ['crime','Crime'],['technology','Technology'],['editorial','Editorial'],['women','Women'],['nri','NRI']
];
const MAX_SHORTS=150; // the day's best; the rest stay in Big today and the topic counts
/* the URL's section → topic */
const SEC_TOPIC={telangana:'Telangana','andhra-pradesh':'Andhra Pradesh',india:'India',world:'World',sports:'Sports',movies:'Cinema',
  business:'Business',crime:'Crime',health:'Health',education:'Education & Jobs',technology:'Technology',editorial:'Editorial',
  devotional:'Devotional',women:'Women','real-estate':'Real estate',nri:'NRI',districts:'Districts',youth:'Youth',explained:'Explained',vyakyanam:'Editorial'};
const TOPICS=['Hyderabad','Telangana','Andhra Pradesh','Districts','India','World','Business','Sports','Cinema','Crime','Health',
  'Education & Jobs','Technology','Editorial','Devotional','Women','Real estate','NRI','Youth','Explained'];
const TOPIC_COL={Hyderabad:'#4f8cff',Telangana:'#5e9bff','Andhra Pradesh':'#ff6b3d',Districts:'#a1887f',India:'#ff9f0a',World:'#64d2ff',
  Business:'#e5c07b',Sports:'#ff4d7d',Cinema:'#b79cff',Crime:'#ff5f57',Health:'#3ddc97','Education & Jobs':'#30d158',Technology:'#0a84ff',
  Editorial:'#bf9b6f',Devotional:'#ffcc00',Women:'#ff7eb6','Real estate':'#8e8e93',NRI:'#5ac8fa',Youth:'#ff9f0a',Explained:'#64d2ff'};
const C_PRINT='#4f8cff',C_HOME='#3ddc97',C_TREND='#ff4d7d',C_BREAK='#ff9f0a';

/* ============================== parsing ============================== */
const ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',zwnj:'\u200c',zwj:'\u200d',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',hellip:'…',ndash:'–',mdash:'—'};
const unent=s=>String(s||'').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi,(m,e)=>{
  if(e[0]==='#'){const n=e[1]==='x'||e[1]==='X'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);return isNaN(n)?m:String.fromCodePoint(n)}
  return ENT[e.toLowerCase()]!=null?ENT[e.toLowerCase()]:m});
const clean=s=>unent(String(s||'').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
const hasTelugu=s=>/[\u0C00-\u0C7F]/.test(s||'');
/* every story link on a page: {url,id,code,sec,title,tq (title quality),desc,img,time,pos} */
function parseList(html){
  const out=[],seen={};
  const re=/<a[^>]+href="(https:\/\/www\.eenadu\.net\/telugu-news\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m,pos=0;
  while((m=re.exec(html))){
    const url=m[1].replace(/\/$/,''),inner=m[2];
    const im=url.match(/\/(\d{2,4})\/(\d{6,})$/);if(!im)continue;
    const id=im[2],code=im[1];
    const sec=(url.split('/telugu-news/')[1]||'').split('/')[0];
    const hd=(inner.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i)||[])[1];
    const sp=(inner.match(/<span class="[^"]*fnt\d+[^"]*"[^>]*>([\s\S]*?)<\/span>/i)||[])[1];
    let alt=unent((inner.match(/<img[^>]+alt="([^"]*)"/i)||[])[1]||'');if(!hasTelugu(alt))alt='';
    const img=(inner.match(/<img[^>]+src="([^"]+)"/i)||[])[1]||'';
    const time=(inner.match(/\[(\d{1,2}:\d{2})\]/)||[])[1]||'';
    let title='',tq=0;
    if(hd&&clean(hd)){title=clean(hd);tq=3}else if(sp&&clean(sp)){title=clean(sp);tq=2}else if(alt){title=alt;tq=2}
    let rest=clean(inner.replace(/<h[1-4][^>]*>[\s\S]*?<\/h[1-4]>/i,' ').replace(/<span class="ntime">[\s\S]*?<\/span>/i,' ').replace(/<figure[\s\S]*?<\/figure>/i,' '))
      .replace(/^\d{1,2}\s+/,'').replace(/\[\d{1,2}:\d{2}\]/,'').trim();
    if(!title){title=rest;rest='';tq=1}
    if(title&&rest.startsWith(title))rest=rest.slice(title.length).trim();
    if(!hasTelugu(title)&&!hasTelugu(rest))continue;
    const it={url,id,code,sec,title,tq,desc:rest.length>25?rest:'',img,time,pos:seen[id]==null?pos++:seen[id]};
    if(seen[id]!=null){const o=out.find(x=>x.id===id);merge(o,it);continue}
    seen[id]=it.pos;out.push(it);
  }
  return out;
}
function merge(o,n){
  if(n.tq>o.tq||(n.tq===o.tq&&n.title.length>o.title.length)){o.title=n.title;o.tq=n.tq}
  if(n.desc&&n.desc.length>(o.desc||'').length&&n.desc!==o.title)o.desc=n.desc;
  if(!o.img&&n.img)o.img=n.img;
  if(!o.time&&n.time)o.time=n.time;
}
const bigImg=s=>{const u=s.img||'';if(/featureimages\/\d+X\d+\//.test(u))return u.replace(/\d+X\d+/g,'680X310');
  return u||('https://assets.eenadu.net/featureimages/680X310/'+s.id+'-680X310.webp')};
/* print desk: codes ending in 99. 18xx → Telangana / Greater Hyderabad, 17xx → Andhra Pradesh, others → national pages (both) */
function printInfo(code){
  const c=String(code||'').padStart(4,'0');
  if(!/99$/.test(c))return{print:false,eds:[]};
  const st=c.slice(0,2);
  return{print:true,eds:st==='18'?['hyd']:st==='17'?['ap']:['hyd','ap'],state:st==='18'?'tg':st==='17'?'ap':''};
}

/* ============================== other papers (RSS) ============================== */
const PAPERS={
  ee:{name:'Eenadu',mark:'ఈ',col:'#1565c0',lang:'te',epaper:'https://epaper.eenadu.net/'},
  th:{name:'The Hindu',mark:'TH',col:'#334155',lang:'en',feed:'https://www.thehindu.com/feeder/default.rss',epaper:'https://epaper.thehindu.com/'},
  bs:{name:'Business Standard',mark:'BS',col:'#b4232a',lang:'en',feed:'https://www.business-standard.com/rss/home_page_top_stories.rss',epaper:'https://epaper.business-standard.com/'},
  /* the rest: `feeds` are tried in order by the GitHub job, then Google News for the paper's site (headlines and links only) */
  sk:{name:'Sakshi',mark:'సా',col:'#00796b',lang:'te',site:'sakshi.com',feeds:['https://www.sakshi.com/rss.xml','https://www.sakshi.com/feed']},
  aj:{name:'Andhra Jyothy',mark:'ఆ',col:'#ad1457',lang:'te',site:'andhrajyothy.com',feeds:['https://www.andhrajyothy.com/rss/feed.xml','https://www.andhrajyothy.com/feed']},
  nt:{name:'Namasthe Telangana',mark:'న',col:'#b0126b',lang:'te',home:'Telangana',site:'ntnews.com',feeds:['https://www.ntnews.com/feed']},
  v6:{name:'V6 Velugu',mark:'V6',col:'#c62828',lang:'te',home:'Telangana',site:'v6velugu.com',feeds:['https://www.v6velugu.com/feed','https://www.v6velugu.com/rss.xml']},
  t9:{name:'TV9 Telugu',mark:'TV9',col:'#0d47a1',lang:'te',site:'tv9telugu.com',feeds:['https://tv9telugu.com/feed']},
  nv:{name:'NTV Telugu',mark:'NTV',col:'#b71c1c',lang:'te',site:'ntvtelugu.com',feeds:['https://ntvtelugu.com/feed']},
  ti:{name:'Times of India',mark:'TOI',col:'#a31515',lang:'en',site:'timesofindia.indiatimes.com',feeds:['https://timesofindia.indiatimes.com/rssfeedstopstories.cms']},
  ie:{name:'Indian Express',mark:'IE',col:'#1f2937',lang:'en',site:'indianexpress.com',feeds:['https://indianexpress.com/feed/']},
  dc:{name:'Deccan Chronicle',mark:'DC',col:'#0b5394',lang:'en',site:'deccanchronicle.com',feeds:['https://www.deccanchronicle.com/google_feeds.xml']},
  tt:{name:'Telangana Today',mark:'TT',col:'#9a3412',lang:'en',home:'Telangana',site:'telanganatoday.com',feeds:['https://telanganatoday.com/feed']},
  nd:{name:'NDTV',mark:'ND',col:'#c0151b',lang:'en',site:'ndtv.com',feeds:['https://feeds.feedburner.com/ndtvnews-top-stories']},
  ht:{name:'Hindustan Times',mark:'HT',col:'#006d8f',lang:'en',site:'hindustantimes.com',feeds:['https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml']},
  mt:{name:'Mint',mark:'M',col:'#a84300',lang:'en',home:'Business',site:'livemint.com',feeds:['https://www.livemint.com/rss/news']},
  et:{name:'Economic Times',mark:'ET',col:'#8a4b2a',lang:'en',home:'Business',site:'economictimes.indiatimes.com',feeds:['https://economictimes.indiatimes.com/rssfeedstopstories.cms']},
  bb:{name:'BBC News',mark:'BBC',col:'#7f1d1d',lang:'en',site:'bbc.com',feeds:['https://feeds.bbci.co.uk/news/world/asia/india/rss.xml']}
};
PAPERS.ee.site='eenadu.net';PAPERS.th.site='thehindu.com';PAPERS.bs.site='business-standard.com';
const PAPER_KEYS=Object.keys(PAPERS),MORE_KEYS=PAPER_KEYS.slice(3),MORE_MAX=25;
const isTe=s=>PAPERS[pk(s)].lang==='te';
/* a paper's stories: Eenadu, The Hindu and Business Standard have their own place in the store, the rest are in `more` */
const listOf=(st,k)=>(k==='ee'?st.stories:k==='th'||k==='bs'?st[k]:(st.more||{})[k])||[];
const everyStory=st=>PAPER_KEYS.reduce((a,k)=>a.concat(listOf(st,k)),[]);
const gnUrl=k=>'https://news.google.com/rss/search?q='+encodeURIComponent('site:'+PAPERS[k].site+' when:1d')+(PAPERS[k].lang==='te'?'&hl=te&gl=IN&ceid=IN:te':'&hl=en-IN&gl=IN&ceid=IN:en');
/* one of the other papers' feeds → its newest stories; google: the list came from Google News */
function moreFrom(xml,k,google){
  const now=Date.now(),seen={},tail=/\s+-\s+[^-]{2,40}$/;
  const l=parseRss(xml,k).filter(s=>{if(google){s.title=s.title.replace(tail,'').trim();s.desc='';s.img='';s.cat='';s.gn=1;s.id=k+':'+s.url.replace(/[?#].*$/,'').slice(-48)}
      s.url=s.url.replace(/[?&](utm_[^=&]*|traffic_source|ref)=[^&]*/g,'').replace(/^([^?]*)&/,'$1?');s.desc=clean(s.desc);s.desc=s.desc.length>420?s.desc.slice(0,420).replace(/\s+\S*$/,'')+'…':s.desc;
      /* a Telugu paper's English pages, tag pages and anything older than two days stay out */
      const t=s.title.toLowerCase();if(s.title.length<14||seen[t]||/^read all latest|latest updates on/.test(t)||(s.ts&&now-s.ts>48*HOUR)||(PAPERS[k].lang==='te'&&!hasTelugu(s.title)))return false;seen[t]=1;return true})
    .sort((a,b)=>google?b.ts-a.ts:a.pos-b.pos).slice(0,MORE_MAX);
  l.forEach((s,i)=>{s.pos=i+(google?6:0)});return finishEn(l,k); // without a picture and summary: a little lower
}
function parseRss(xml,paper){
  const out=[];
  (xml.match(/<item\b[\s\S]*?<\/item>/g)||[]).forEach((it,i)=>{
    const g=t=>{const m=it.match(new RegExp('<'+t+'(?:\\s[^>]*)?>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</'+t+'>'));return m?clean(m[1]):''};
    const url=g('link');if(!/^https?:\/\//.test(url))return;
    const img=(it.match(/<media:content[^>]+url="([^"]+)"/)||it.match(/<media:thumbnail[^>]+url="([^"]+)"/)||it.match(/<enclosure[^>]+url="([^"]+)"/)||it.match(/<(?:StoryImage|fullimage|thumbimage|image)>\s*(?:<!\[CDATA\[)?\s*(https?:[^<\]\s]+)/i)||unent(it).match(/<img[^>]+src=["'](https?:[^"']+)/)||[])[1]||'';
    const num=(url.match(/(\d{6,})/)||[])[1]||url;
    out.push({paper,id:paper+':'+num,url,title:g('title'),desc:g('description'),img:unent(img),ts:Date.parse(g('pubDate'))||0,cat:g('category'),pos:i});
  });
  return out.filter(s=>s.title);
}
/* a paper's section or URL → our topics */
function enTopics(s){
  const c=(s.cat+' '+(s.gn?s.title:s.url.replace(/^https?:\/\/[^/]+/,'')+(isTe(s)?' '+s.title:''))).toLowerCase(),tp=[];const add=x=>{if(tp.indexOf(x)<0)tp.push(x)};
  if(/hyderabad|హైదరాబాద్/.test(c)||/hyderabad/i.test(s.title))add('Hyderabad');
  if(/telangana|warangal|karimnagar|nizamabad|khammam|తెలంగాణ|రేవంత్|కేసీఆర్|కేటీఆర్/.test(c))add('Telangana');
  if(/andhra|vijayawada|visakhapatnam|tirupati|amaravati|guntur|ఆంధ్ర|ఏపీ|చంద్రబాబు|జగన్|విజయవాడ|విశాఖ|తిరుపతి|తిరుమల/.test(c))add('Andhra Pradesh');
  if(/econom|business|market|finance|compan|industry|budget|banking|personal-finance|\bstocks?\b|sensex|nifty|బంగారం|గోల్డ్|స్టాక్/.test(c))add('Business');
  if(/india-news|\/politics\/|\/national\//.test(c)&&!tp.some(t=>t==='Telangana'||t==='Andhra Pradesh'||t==='Hyderabad'))add('India');
  if(/sport|cricket|football|tennis|hockey|\bt20|\bipl\b|క్రికెట్|టీ20|ఐపీఎల్/.test(c))add('Sports');
  if(/movie|entertainment|cinema|film|సినిమా|మూవీ|హీరో|బాక్సాఫీస్/.test(c))add('Cinema');
  if(/world|international/.test(c))add('World');
  if(/technology|\btech/.test(c))add('Technology');
  if(/crime|murder|arrest|హత్య|అరెస్ట్/.test(c))add('Crime');
  if(!tp.length)add(s.paper==='bs'?'Business':PAPERS[pk(s)].home||'India');
  return tp;
}
function finishEn(list,paper){
  const now=Date.now();
  list.forEach(s=>{
    s.topics=enTopics(s);s.topic=s.topics[0];
    const ageH=s.ts?Math.max(0,(now-s.ts)/HOUR):12;
    const local=s.topics.some(t=>t==='Telangana'||t==='Andhra Pradesh'||t==='Hyderabad');
    s.parts={print:0,home:paper==='bs'||MORE_KEYS.indexOf(paper)>-1?Math.max(0,Math.round(24-s.pos*1.6)):Math.max(0,Math.round(14-s.pos*0.3)),trend:0,breaking:0,
      fresh:Math.max(0,Math.round(10-ageH*0.8)),local:local?8:0};
    s.score=Math.min(99,Object.keys(s.parts).reduce((a,k)=>a+s.parts[k],0));
  });
  return list.sort((a,b)=>b.score-a.score||b.ts-a.ts);
}

/* ============================== store ============================== */
const store={st:Object.assign({stories:[],th:[],bs:[],more:{},at:0,loading:false,err:'',note:'',paper:{},v:0},lsGet(KEY,{})),subs:new Set()};
store.st.loading=false;store.st.note='';store.st.th=store.st.th||[];store.st.bs=store.st.bs||[];store.st.more=store.st.more||{};
const set=p=>{store.st=Object.assign({},store.st,p,{v:(store.st.v||0)+1});store.subs.forEach(f=>{try{f()}catch(e){}})};
function useStore(){const [,tick]=useState(0);useEffect(()=>{const f=()=>tick(x=>x+1);store.subs.add(f);return()=>{store.subs.delete(f)}},[]);return store.st}
const persist=()=>{const paper={};Object.keys(store.st.paper||{}).forEach(k=>{const v=store.st.paper[k];if(v&&v.pages&&v.pages.length)paper[k]={pages:v.pages,date:v.date,at:v.at}});
  lsSet(KEY,{stories:store.st.stories,th:store.st.th,bs:store.st.bs,more:store.st.more,at:store.st.at,paper})};

async function getPage(path){
  if(typeof fetchRawAcross!=='function')throw new Error('fetcher missing');
  return fetchRawAcross(SITE+path,t=>t.indexOf('telugu-news/')>-1,20000);
}
/* fold one page's links into the map */
function absorb(map,list,page){
  const [,topic,role]=page;
  list.forEach(it=>{
    let s=map[it.id];
    if(!s){s=map[it.id]=Object.assign({},it,{paper:'ee',topics:[],homePos:null,trendRank:null,breaking:'',seenOn:0});delete s.pos}
    else merge(s,it);
    s.seenOn++;
    /* topics come from the story's own section; a section page's sidebars repeat popular stories from everywhere */
    const st=SEC_TOPIC[it.sec];if(st&&s.topics.indexOf(st)<0)s.topics.push(st);
    if(it.code==='529'&&s.topics.indexOf('Hyderabad')<0)s.topics.push('Hyderabad'); // the Hyderabad city desk
    if(/హైదరాబాద్|hyderabad/i.test(it.title+' '+it.url)&&s.topics.indexOf('Hyderabad')<0)s.topics.push('Hyderabad');
    if(role==='home'&&s.homePos==null)s.homePos=it.pos;
    if(role==='trend'&&s.trendRank==null&&it.pos<10)s.trendRank=it.pos+1;
    if(role==='breaking')s.breaking=it.time||s.breaking||'•';
  });
}
function finish(map){
  const arr=Object.values(map).filter(s=>s.title&&s.title.length>4);
  const ids=arr.map(s=>+s.id).sort((a,b)=>b-a);const newest=ids[0]||0,span=Math.max(1,newest-(ids[Math.min(ids.length-1,150)]||0));
  arr.forEach(s=>{
    s.paper='ee';
    const p=printInfo(s.code);s.print=p.print;s.eds=p.eds;s.state=p.state;
    if(p.state==='tg'&&s.topics.indexOf('Telangana')<0)s.topics.push('Telangana');
    if(p.state==='ap'&&s.topics.indexOf('Andhra Pradesh')<0)s.topics.push('Andhra Pradesh');
    s.front=false;
  });
  /* eenadu.net's home page carries the state editions' front-page stories as one block: the longest run of
     back-to-back state print stories on the home page (a lone one elsewhere on the page is just a feature) */
  const sp=arr.filter(s=>s.print&&s.state&&s.homePos!=null).sort((a,b)=>a.homePos-b.homePos);
  let best=[],run=[];
  sp.forEach(s=>{if(run.length&&s.homePos!==run[run.length-1].homePos+1)run=[];run.push(s);if(run.length>best.length)best=run.slice()});
  if(best.length>=3)best.forEach(s=>{s.front=true});
  ['tg','ap'].forEach(stt=>arr.filter(s=>s.front&&s.state===stt).sort((a,b)=>a.homePos-b.homePos).forEach((s,i)=>{s.frontRank=i+1}));
  arr.forEach(s=>{
    const parts={print:s.print?(s.front?44+(s.frontRank===1?6:s.frontRank===2?3:0):10+(s.eds.length>1?2:0)):0,
      home:!s.front&&s.homePos!=null&&s.homePos<24?Math.round(22-s.homePos*0.9):0,
      trend:s.trendRank?Math.round(34-(s.trendRank-1)*2.6):0,breaking:s.breaking?6:0,
      fresh:Math.max(0,Math.round(6*(1-(newest-(+s.id))/span)))};
    s.parts=parts;s.score=Math.min(99,Object.keys(parts).reduce((a,k)=>a+parts[k],0));
    s.topic=s.topics.find(t=>t==='Hyderabad')||s.topics[0]||'India';
  });
  arr.sort((a,b)=>b.score-a.score||(+b.id)-(+a.id));
  return arr.slice(0,420);
}
/* Loading: the saved paper shows at once; then Eenadu's home page, the two feeds and the trending list come first,
   and the shorts redraw as each page lands (no waiting for a batch). Six at a time. */
/* The papers as your GitHub job saved them (scripts/refresh-news.mjs → `news-data` branch, every ~10 minutes).
   One small request, no proxy: raw.githubusercontent.com allows the app to read it. */
function newsSnapshotUrl(){
  let owner='nazeershaik6033-gif',repo='Instapaper';
  try{if(typeof repoSlug==='function'){const r=repoSlug();owner=r.owner;repo=r.repo}}catch(e){}
  return'https://raw.githubusercontent.com/'+owner+'/'+repo+'/news-data/news.json?t='+Math.floor(Date.now()/60000);
}
async function loadSnapshot(){
  const ac=new AbortController();const t=setTimeout(()=>ac.abort(),15000);
  try{const r=await fetch(newsSnapshotUrl(),{cache:'no-store',signal:ac.signal});if(!r.ok)throw new Error('snapshot '+r.status);
    const j=await r.json();if(!j||!j.at||!Array.isArray(j.stories))throw new Error('bad snapshot');return j}finally{clearTimeout(t)}
}
let running=null;
function refresh(force){
  if(running)return running;
  const st=store.st;
  if(!force&&st.stories.length&&Date.now()-st.at<10*MIN)return Promise.resolve();
  set({loading:true,err:'',note:st.stories.length?'Updating…':'Fetching today’s papers…'});
  running=(async()=>{
    try{
      const j=await loadSnapshot();
      if(j.at>=(store.st.at||0)||!store.st.stories.length){
        const paper=Object.assign({},store.st.paper);Object.keys(j.paper||{}).forEach(k=>{const sp=j.paper[k],have=paper[k];
          if(sp&&sp.pages&&sp.pages.length&&!(have&&have.pages&&have.pages.length&&dnum(have.date)>dnum(sp.date)))paper[k]=Object.assign({loading:false},sp)});
        set({stories:j.stories.length?j.stories:store.st.stories,th:j.th&&j.th.length?j.th:store.st.th,bs:j.bs&&j.bs.length?j.bs:store.st.bs,more:Object.assign({},store.st.more,j.more||{}),paper,at:j.at});persist();
      }
      /* fresh enough: no proxies needed */
      if(Date.now()-j.at<45*MIN){set({loading:false,note:'',err:''});titlesToEnglish();return}
    }catch(e){}
    await viaProxies();
  })().finally(()=>{running=null});
  return running;
}
/* fallback: fetch the pages on the phone through the feed proxy / public proxies */
function viaProxies(){
  const st=store.st;
  const map={};let ok=0,th=null,bs=null,timer=0;
  /* a half-loaded paper never replaces a whole saved one */
  const flush=now=>{clearTimeout(timer);const go=()=>{const p={};if(ok&&(now||ok>=4||!store.st.stories.length))p.stories=finish(map);if(th)p.th=th;if(bs)p.bs=bs;if(Object.keys(p).length)set(p)};
    if(now)go();else timer=setTimeout(go,350)};
  const pageTask=page=>async()=>{try{absorb(map,parseList(await getPage(page[0])),page);ok++;flush()}catch(e){}};
  const feedTask=k=>async()=>{if(!prefsNow().papers[k])return;
    try{const xml=await fetchRawAcross(PAPERS[k].feed,t=>t.indexOf('<item')>-1,20000);const l=finishEn(parseRss(xml,k),k);
      if(l.length){if(k==='th')th=l;else bs=l;flush()}}catch(e){}};
  const [home,trend,brk,...rest]=PAGES;
  const queue=[pageTask(home),feedTask('th'),feedTask('bs'),pageTask(trend),pageTask(brk)].concat(rest.map(pageTask));
  return(async()=>{
    const worker=async()=>{while(queue.length){await queue.shift()()}};
    await Promise.all([worker(),worker(),worker(),worker(),worker(),worker()]);
    flush(true);
    if(ok||th||bs){set({at:Date.now(),loading:false,note:'',err:''});persist();titlesToEnglish()}
    else set({loading:false,note:'',err:store.st.stories.length?'':'Couldn’t reach the papers right now. Pull to refresh in a minute.'});
  })();
}

/* ---------- article page (summary when a list had none, and the full story) ---------- */
const artCache={};
const JUNK=/^గమనిక|For digital advertisements|Contact\s*:|^Published|^Updated|subscribe|^Also read|^Read more|copyright|^Advertisement|^Sign in|^Log ?in/i;
/* a story's own page → {desc, img, paras}; the GitHub job (scripts/refresh-news.mjs) runs this same code */
function parseArticle(html,s){
  const min=pk(s)==='ee'?30:60;const a={desc:'',img:'',paras:[]};
  const meta=k=>unent((html.match(new RegExp('<meta (?:property|name)="og:'+k+'" content="([^"]*)"'))||[])[1]||'');
  a.desc=meta('description');a.img=meta('image');
  /* the article body only, where the site marks it */
  const k=html.search(/articlebodycontent|class="storycontent|id="parentStoryContainer|itemprop="articleBody"/);
  if(k>-1)html=html.slice(k,k+80000);
  const re=/<p[^>]*>([\s\S]*?)<\/p>/gi;let m;
  while((m=re.exec(html))){const t=clean(m[1]);if(t.length>min&&!JUNK.test(t)&&a.paras.indexOf(t)<0)a.paras.push(t)}
  return a;
}
/* Full stories are kept on the phone (Cache Storage, insta-day-<date>): read once, they open at once and offline.
   prepareToday() reads the top ones ahead while the app is open. */
const ART_KEY=id=>'/insta-art/'+encodeURIComponent(id);
async function artFromDisk(id){try{if(!window.caches)return null;const r=await caches.match(ART_KEY(id));return r?await r.json():null}catch(e){return null}}
async function artToDisk(id,a){try{if(!window.caches)return;const c=await caches.open(dayCache());await c.put(ART_KEY(id),new Response(JSON.stringify(a),{headers:{'Content-Type':'application/json'}}))}catch(e){}}
const within=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))]);
async function getArticle(s,force){
  if(!force&&artCache[s.id])return artCache[s.id];
  /* 1) the copy saved on the phone */
  if(!force){const x=await artFromDisk(s.id);if(x&&x.paras&&x.paras.length){artCache[s.id]=x;return x}}
  const min=pk(s)==='ee'?30:60;let a={desc:'',img:'',paras:[]};
  /* 2) the paper's own page (your feed proxy, else the public pool), given 20 seconds in all */
  try{a=parseArticle(await within(fetchRawAcross(s.url,t=>t.indexOf('og:title')>-1||t.indexOf('<p')>-1,15000),20000),s)}catch(e){}
  /* 3) the reader service the app uses for articles (it reads the page for you) */
  if(!a.paras.length&&typeof fetchViaJina==='function'){
    try{const r=await within(fetchViaJina(s.url),15000);
      const ps=String(r.text||'').split(/\n{2,}/).map(t=>t.replace(/\s+/g,' ').trim()).filter(t=>t.length>min&&!JUNK.test(t)&&!/^!\[|^\[.*\]\(.*\)$/.test(t));
      a.paras=ps.filter((t,i)=>ps.indexOf(t)===i).slice(0,80);if(!a.img)a.img=r.image||''}catch(e){}
  }
  if(!a.paras.length)throw new Error('no text');
  artCache[s.id]=a;artToDisk(s.id,a);return a;
}

/* ---------- the other language (free Google Translate, cached): Eenadu → English, the others → Telugu ---------- */
const enCache=lsGet(EN_KEY,{});const enWait={};
function enOf(s){return enCache[s.id]||null}
const otherLang=s=>isTe(s)?'English':'Telugu';
function wantEn(s,summary){
  if((enCache[s.id]&&enCache[s.id].s!=null&&enCache[s.id].full)||enWait[s.id]||typeof googleTranslate!=='function')return;
  enWait[s.id]=googleTranslate(s.title+'\n\n'+(summary||''),otherLang(s)).then(t=>{
    const i=t.indexOf('\n\n');enCache[s.id]={t:(i>-1?t.slice(0,i):t).trim(),s:(i>-1?t.slice(i+2):'').trim(),at:Date.now(),full:1};
    trim();lsSet(EN_KEY,enCache);set({});
  }).catch(()=>{}).finally(()=>{delete enWait[s.id]});
}
function trim(){const ks=Object.keys(enCache);if(ks.length>1100){ks.sort((a,b)=>enCache[a].at-enCache[b].at).slice(0,ks.length-1100).forEach(k=>delete enCache[k])}}
/* once a refresh: Eenadu's top headlines in English, a few at a time, so stories can be matched across papers */
let titling=false;
async function titlesToEnglish(){
  if(titling||typeof googleTranslate!=='function'||!PAPER_KEYS.some(k=>k!=='ee'&&prefsNow().papers[k]))return;titling=true;
  try{
    const on=prefsNow().papers;const todo=MORE_KEYS.filter(k=>on[k]&&PAPERS[k].lang==='te').reduce((a,k)=>a.concat(listOf(store.st,k).slice(0,10)),store.st.stories.slice(0,90)).filter(s=>!enCache[s.id]);
    for(let i=0;i<todo.length;){
      const chunk=[];let n=0;
      while(i<todo.length&&n+todo[i].title.length<300){chunk.push(todo[i]);n+=todo[i].title.length+1;i++}
      if(!chunk.length){chunk.push(todo[i]);i++}
      try{const lines=(await googleTranslate(chunk.map(s=>s.title.replace(/\n/g,' ')).join('\n'),'English')).split('\n');
        if(lines.length===chunk.length)chunk.forEach((s,j)=>{if(!enCache[s.id])enCache[s.id]={t:lines[j].trim(),at:Date.now()}})}catch(e){break}
      await new Promise(r=>setTimeout(r,700));
    }
    trim();lsSet(EN_KEY,enCache);set({});
  }finally{titling=false}
}

/* ---------- prefs ---------- */
const DEF_PREFS={eds:{hyd:true,ap:true},lang:'both',topics:null,order:'trend',paper:'all',papers:PAPER_KEYS.reduce((o,k)=>{o[k]=true;return o},{})};
const fixPrefs=p=>{p=Object.assign({},DEF_PREFS,p);p.papers=Object.assign({},DEF_PREFS.papers,p.papers||{});
  if(p.paper!=='all'&&!p.papers[p.paper])p.paper='all';return p};
function usePrefs(){
  const [p,setP]=useState(()=>fixPrefs(lsGet(PREF_KEY,{})));
  /* saved at once, not in the next render: a tap on the Home widget switches to the Newspaper in the same moment, and
     the widget is gone before a later save could run (so the Newspaper opened on the paper you had picked before) */
  const upd=patch=>{const n=fixPrefs(Object.assign({},lsGet(PREF_KEY,{}),patch));lsSet(PREF_KEY,n);setP(n);store.subs.forEach(f=>f())};
  return[p,upd];
}
const prefsNow=()=>fixPrefs(lsGet(PREF_KEY,{}));
function visible(stories,p,quick){
  const eds=p.eds||{};
  return stories.filter(s=>{
    if(s.paper&&s.paper!=='ee'&&!(p.papers||{})[s.paper])return false;
    if((!s.paper||s.paper==='ee')&&p.papers&&!p.papers.ee)return false;
    if(!eds.ap&&(s.state==='ap'||s.sec==='andhra-pradesh'))return false;
    if(!eds.hyd&&(s.state==='tg'||s.sec==='telangana'))return false;
    if(quick)return s.topics.indexOf(quick)>-1;
    if(p.topics&&p.topics.length&&!s.topics.some(t=>p.topics.indexOf(t)>-1))return false;
    return true;
  });
}
function ordered(list,order){
  const a=list.slice();
  if(order==='paper')a.sort((x,y)=>(y.front?1:0)-(x.front?1:0)||(x.front&&y.front?(x.frontRank-y.frontRank)||(x.state==='tg'?-1:1):0)||(y.print?1:0)-(x.print?1:0)||(y.score-x.score));
  else if(order==='latest')a.sort((x,y)=>(y.ts||(+y.id))-(x.ts||(+x.id)));
  return a;
}
function topStories(n){return ordered(visible(store.st.stories,prefsNow()),'trend').slice(0,n||10)}
function openStory(id){try{sessionStorage.setItem(FOCUS_KEY,String(id))}catch(e){}}

/* ============================== the same story in several papers ============================== */
/* Eenadu's links carry an English slug (…/bengal-coal-mine-tragedy-death-count-rises-to-42/0701/…); with the
   English headline (translated) that is matched word by word against the English papers' headlines and summaries.
   Two stories match on a strong overall score, on a big share of their words, or on a word only those two share. */
const STOP=new Set(('the a an of in on at to for and or with by from is are was were be been as its it this that these those after before over under into '+
  'amid about says said say news latest new his her their has have had will would can could not no general telugu india indian today year years '+
  'also more than one two three first last day days week time people govt government report reports '+
  'january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday '+
  'begin begins start starts held hold set tomorrow tonight from').split(' '));
const stem=w=>w.length>4?w.replace(/(ies)$/,'y').replace(/(ing|ed|es)$/,'').replace(/s$/,''):w;
const tok=t=>{const o=[];String(t||'').toLowerCase().replace(/[’']/g,'').split(/[^a-z0-9.]+/).forEach(w=>{w=w.replace(/^\.+|\.+$/g,'');
  if(w&&(w.length>2||/^\d/.test(w))&&!STOP.has(w)){w=stem(w);if(o.indexOf(w)<0)o.push(w)}});return o};
const slugText=u=>{const m=String(u).match(/telugu-news\/[^/]+\/(.+?)\/\d{2,4}\/\d+$/);return m?m[1].replace(/-/g,' '):''};
let CL={key:'',byStory:{},list:[]};
function clusters(st){
  const key=st.v+':'+Object.keys(enCache).length;
  if(CL.key===key)return CL;
  const ee=(st.stories||[]),en=PAPER_KEYS.slice(1).reduce((a,k)=>a.concat(listOf(st,k)),[]);
  const docs=[];
  ee.forEach(s=>docs.push({s,p:'ee',toks:tok(slugText(s.url)+' '+((enCache[s.id]||{}).t||''))}));
  en.forEach(s=>docs.push({s,p:s.paper,toks:tok(s.gn||isTe(s)?(isTe(s)?(enCache[s.id]||{}).t||'':s.title):s.title+' '+s.desc+' '+String(s.url.split('/').pop()).replace(/article\d+\.ece|-?\d+_\d+\.html|\.html|\.ece/g,'').replace(/-/g,' '))}));
  const df={};docs.forEach(d=>d.toks.forEach(w=>{df[w]=(df[w]||0)+1}));
  const N=docs.length,idf=w=>Math.log(N/(df[w]||1));
  docs.forEach(d=>{d.w=d.toks.reduce((x,w)=>x+idf(w),0);d.set=new Set(d.toks)});
  const where=new Map();docs.forEach((d,i)=>d.set.forEach(w=>{const l=where.get(w);if(l)l.push(i);else where.set(w,[i])}));
  const par=docs.map((d,i)=>i);const find=i=>par[i]===i?i:(par[i]=find(par[i]));
  for(let i=0;i<N;i++){const a=docs[i];if(a.toks.length<2)continue;
    /* only stories that share two words or more can match: look those up instead of comparing with every story */
    const share=new Map();a.toks.forEach(w=>where.get(w).forEach(j=>{if(j>i)share.set(j,(share.get(j)||0)+1)}));
    for(const[j,cnt]of share){if(cnt<2)continue;const b=docs[j];if(b.p===a.p||b.toks.length<2)continue;
      let sc=0,n=0,rare=0;a.toks.forEach(w=>{if(b.set.has(w)){sc+=idf(w);n++;if(df[w]===2&&w.length>3&&!/^\d+$/.test(w))rare++}});
      if(n<2)continue;
      const norm=sc/Math.max(1e-6,Math.min(a.w,b.w));
      /* a strong overall score, most of the words shared, or two words that only these two stories use */
      if(sc>=20||(norm>=0.5&&n>=3)||(rare>=2&&n>=3&&norm>=0.3))par[find(i)]=find(j);
    }}
  const groups={};docs.forEach((d,i)=>{const r=find(i);(groups[r]=groups[r]||[]).push(d.s)});
  const byStory={},list=[];
  Object.values(groups).forEach(ms=>{
    if(ms.length<2)return;
    const papers=PAPER_KEYS.filter(k=>ms.some(s=>(s.paper||'ee')===k));if(papers.length<2)return;
    ms.sort((a,b)=>b.score-a.score);
    const c={id:'c:'+ms[0].id,members:ms,papers,multi:Math.min(3,papers.length-1)*14+Math.min(4,ms.length-papers.length)*2};
    ms.forEach(s=>{byStory[s.id]=c});list.push(c);
  });
  CL={key,byStory,list};return CL;
}
/* "All papers": one entry per story, or per group of the same story; the lead is the best-scored telling,
   Eenadu's when you read in Telugu */
function allEntries(st,p,quick){
  const cl=clusters(st);const seen={},out=[];
  const pool=visible(everyStory(st),p,quick);
  pool.forEach(s=>{
    const c=cl.byStory[s.id];
    if(!c){out.push({s,c:null,score:s.score});return}
    if(seen[c.id])return;seen[c.id]=1;
    const ms=c.members.filter(m=>pool.indexOf(m)>-1);
    const lead=(p.lang==='te'&&ms.find(isTe))||(p.lang==='en'&&ms.find(m=>!isTe(m)))||ms[0]||s;
    out.push({s:lead,c,score:Math.min(99,Math.max.apply(null,ms.map(m=>m.score))+c.multi)});
  });
  return out;
}
function paperEntries(st,p,paper,quick){
  const cl=clusters(st);
  const src=listOf(st,paper);
  return visible(src||[],p,quick).map(s=>({s,c:cl.byStory[s.id]||null,score:s.score+(cl.byStory[s.id]?cl.byStory[s.id].multi:0)}));
}
function entriesFor(st,p,quick){
  const e=p.paper==='all'?allEntries(st,p,quick):paperEntries(st,p,p.paper,quick);
  if(p.order==='latest')e.sort((x,y)=>(y.s.ts||0)-(x.s.ts||0)||(+y.s.id||0)-(+x.s.id||0));
  else if(p.order==='paper')e.sort((x,y)=>(y.s.front?1:0)-(x.s.front?1:0)||(y.s.print?1:0)-(x.s.print?1:0)||y.score-x.score);
  else e.sort((x,y)=>y.score-x.score);
  return e;
}

/* ============================== little pieces ============================== */
const te=(size,weight,extra)=>Object.assign({fontFamily:TE_FONT,fontSize:size,fontWeight:weight,lineHeight:1.42},extra||{});
const edName=s=>s.eds[0]==='ap'?'Andhra Pradesh':'Greater Hyderabad';
const edLabel=s=>!s.print?'eenadu.net':s.front?'Front page · '+edName(s):s.eds.length>1?'Print · both editions':'Print · '+edName(s);
function Seg({T,items,value,onPick,small}){
  return h('div',{style:{display:'flex',background:T.card,borderRadius:R(11),padding:3,gap:2}},
    items.map(([k,l])=>h('button',{key:k,onClick:()=>{vib(4);onPick(k)},className:'act95',
      style:{flex:1,padding:small?'6px 4px':'7px 4px',borderRadius:R(9),fontSize:small?12.5:13.5,fontWeight:value===k?750:600,whiteSpace:'nowrap',
        background:value===k?(isDarkTheme(T.id)?A(T.fg,.14):T.bg):'transparent',color:value===k?T.fg:T.sub,
        boxShadow:value===k&&!isDarkTheme(T.id)?'0 1px 3px rgba(0,0,0,.12)':'none',fontFamily:/[\u0C00-\u0C7F]/.test(l)?TE_FONT:undefined}},l)));
}
/* a photo that appears only once it has really loaded (fades in); until then, or if it never loads, a soft
   gradient in the story's colour — never a grey box or a broken-image icon */
const imgOk={};
function useLoaded(srcs){
  const key=srcs.join('|');
  const [ok,setOk]=useState(()=>srcs.find(u=>imgOk[u]===1)||'');
  useEffect(()=>{let live=true;const found=srcs.find(u=>imgOk[u]===1);if(found){setOk(found);return}setOk('');
    const tryAt=i=>{if(i>=srcs.length||!live)return;const u=srcs[i];if(imgOk[u]===0)return tryAt(i+1);
      const im=new Image();im.referrerPolicy='no-referrer';im.onload=()=>{imgOk[u]=1;if(live)setOk(u)};im.onerror=()=>{imgOk[u]=0;tryAt(i+1)};im.src=u};
    tryAt(0);return()=>{live=false}},[key]);
  return ok;
}
function Img({src,style,fallback,tint}){
  const srcs=[src,fallback].filter(Boolean);const ok=useLoaded(srcs);
  const c=tint||'#4f5bd5';
  return h('div',{'aria-hidden':true,style:Object.assign({position:'relative',overflow:'hidden',
    background:'radial-gradient(120% 90% at 85% 10%,'+A(c,.55)+',transparent 62%),radial-gradient(90% 80% at 0% 100%,rgba(139,92,246,.35),transparent 60%),linear-gradient(150deg,#141a2e,#0b0f1c)'},style)},
    h('div',{style:{position:'absolute',inset:0,backgroundImage:ok?'url("'+ok.replace(/"/g,'%22')+'")':'none',backgroundSize:'cover',backgroundPosition:'center',opacity:ok?1:0,transition:'opacity .35s ease'}}));
}
function Heat({s}){return h('span',{style:{fontSize:12,fontWeight:800,color:'#ff8a3d',background:'rgba(255,138,61,.15)',padding:'4px 9px',borderRadius:20,whiteSpace:'nowrap'}},'🔥 '+s.score)}
function TopicTag({s}){const c=TOPIC_COL[s.topic]||'#8e8e93';
  return h('span',{style:{display:'inline-flex',alignItems:'center',gap:6,fontSize:11.5,fontWeight:800,letterSpacing:.4,textTransform:'uppercase',color:c}},
    h('span',{style:{width:7,height:7,borderRadius:4,background:c}}),s.topics.slice(0,2).join(' · '))}
function Bars({T,s,wide}){
  const p=s.parts||{};const seg=[[p.print,C_PRINT],[p.home,C_HOME],[p.trend,C_TREND],[p.breaking,C_BREAK]];
  return h('div',{style:{display:'flex',height:6,borderRadius:3,overflow:'hidden',background:A(T.fg,.08),width:wide||'100%'}},
    seg.map(([v,c],i)=>v?h('i',{key:i,style:{display:'block',width:v+'%',background:c}}):null));
}
function speak(text,lang){
  try{const ss=window.speechSynthesis;if(!ss)return false;
    if(ss.speaking){ss.cancel();return true}
    const u=new SpeechSynthesisUtterance(text);u.lang=lang==='en'?'en-IN':'te-IN';
    const v=(ss.getVoices()||[]).find(x=>(x.lang||'').toLowerCase().startsWith(lang==='en'?'en':'te'));if(v)u.voice=v;
    u.rate=lang==='en'?1:0.95;ss.speak(u);return true}catch(e){return false}
}

/* ============================== full story ============================== */
/* ---------- a full screen above everything (header and tab bar included) ----------
   ‹ Back closes it, so does a swipe in from the left edge and the phone's own back gesture. */
const OV={n:0,stack:[],skip:0,cur:false};
/* runs before any screen's own listener: marks the history step our own Back button caused, so it closes nothing else */
try{window.addEventListener('popstate',()=>{OV.cur=OV.skip>0;if(OV.cur)OV.skip--})}catch(e){}
/* one history entry per open screen; the phone's back closes only the top one */
function useBackClose(close){
  useEffect(()=>{
    const id=++OV.n;let pushed=false;try{history.pushState({newsOverlay:id},'');pushed=true}catch(e){}
    OV.stack.push(id);
    const pop=()=>{if(OV.cur)return;if(OV.stack[OV.stack.length-1]!==id)return;pushed=false;close()};
    window.addEventListener('popstate',pop);
    return()=>{window.removeEventListener('popstate',pop);OV.stack=OV.stack.filter(x=>x!==id);
      if(pushed){OV.skip++;try{history.back()}catch(e){OV.skip--}}};
  },[]);
}
function Overlay({T,label,title,sub,onClose,right,children,z}){
  const [dx,setDx]=useState(0);const touch=useRef(null);const closing=useRef(false);
  const close=()=>{if(closing.current)return;closing.current=true;onClose()};
  useBackClose(close);
  const back=()=>{vib(5);close()};
  const onTS=e=>{const t=e.touches[0];touch.current=t.clientX<32?{x:t.clientX,y:t.clientY}:null};
  const onTM=e=>{if(!touch.current)return;const t=e.touches[0];const d=t.clientX-touch.current.x;if(Math.abs(t.clientY-touch.current.y)>60&&d<40){touch.current=null;setDx(0);return}setDx(Math.max(0,d))};
  const onTE=()=>{if(!touch.current)return;touch.current=null;if(dx>90)back();else setDx(0)};
  return ReactDOM.createPortal(h('div',{role:'dialog','aria-label':label,'data-news-ov':1,onTouchStart:onTS,onTouchMove:onTM,onTouchEnd:onTE,
      style:{position:'fixed',inset:0,zIndex:z||1150,background:T.bg,color:T.fg,display:'flex',flexDirection:'column',transform:dx?'translateX('+dx+'px)':'none',
        transition:dx?'none':'transform .2s ease',boxShadow:dx?'-12px 0 30px rgba(0,0,0,.25)':'none',animation:'insta-news-in .22s ease'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:6,padding:'calc(6px + env(safe-area-inset-top)) 8px 8px 4px',borderBottom:'1px solid '+T.hair,background:T.bar||T.bg,flexShrink:0}},
      h('button',{onClick:back,'aria-label':'Back',className:'act90',style:{display:'flex',alignItems:'center',gap:2,padding:'8px 10px 8px 6px',color:T.accent,fontSize:16.5,fontWeight:650,flexShrink:0}},
        h('span',{style:{display:'flex'}},Icons.back(22)),'Back'),
      h('div',{style:{flex:1,minWidth:0,textAlign:'center'}},
        title?h('div',{style:{fontSize:14.5,fontWeight:800,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},title):null,
        sub?h('div',{style:{fontSize:11.5,color:T.sub,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},sub):null),
      h('div',{style:{display:'flex',alignItems:'center',gap:2,flexShrink:0,minWidth:64,justifyContent:'flex-end'}},right)),
    h('div',{className:'sy',style:{flex:1,overflowY:'auto',WebkitOverflowScrolling:'touch',paddingBottom:'calc(30px + env(safe-area-inset-bottom))'}},children)),document.body);
}
const iconBtn=(T,icon,label,fn,spin)=>h('button',{onClick:fn,'aria-label':label,title:label,className:'act90',
  style:{width:38,height:38,borderRadius:19,display:'flex',alignItems:'center',justifyContent:'center',color:T.fg,animation:spin?'insta-news-spin 1s linear infinite':'none'}},icon);
function StorySheet({T,s,onClose,ctx,z}){
  const [a,setA]=useState(artCache[s.id]||null),[state,setState]=useState(artCache[s.id]?'ok':'loading');
  const [en,setEn]=useState(null),[busy,setBusy]=useState(false);
  const load=force=>{setState('loading');getArticle(s,force).then(x=>{setA(x);setState('ok')}).catch(()=>setState(a?'ok':'fail'))};
  useEffect(()=>{if(!a)load(false)},[s.id]);
  useEffect(()=>{markRead([s.id])},[s.id]);
  const toEn=async()=>{if(!a||busy)return;setBusy(true);try{setEn(await googleTranslate(a.paras.join('\n\n'),otherLang(s)))}catch(e){ctx.toast&&ctx.toast('Translation failed')}setBusy(false)};
  const site=PAPERS[pk(s)].name;const summary=s.desc||(a&&a.desc)||'';
  const right=h(Fragment,null,
    a?h('button',{onClick:()=>{vib(4);en?setEn(null):toEn()},className:'act95',style:{fontSize:13,fontWeight:700,color:T.accent,padding:'6px 6px'}},busy?'…':en?'Original':otherLang(s)==='English'?'EN':'తె'):null,
    iconBtn(T,Icons.refresh(18),'Reload the story',()=>{vib(5);setEn(null);load(true)},state==='loading'),
    iconBtn(T,Icons.external(18),'Open on '+site,()=>openOutside(s.url)));
  return h(Overlay,{T,label:'Full story',title:site,sub:whereLabel(s),onClose,right,z},
    h(Img,{src:(a&&a.img)||(pk(s)==='ee'?bigImg(s):s.img),fallback:s.img,tint:TOPIC_COL[s.topic],style:{width:'100%',height:210}}),
    h('div',{style:{padding:'16px 18px 0'}},
      h(TopicTag,{s}),
      h('h1',{style:{fontFamily:fontFor(s.title),fontSize:24,fontWeight:800,lineHeight:1.36,margin:'8px 0 0',color:T.fg}},s.title),
      enOf(s)&&enOf(s).t?h('div',{style:{fontFamily:fontFor(enOf(s).t),fontSize:16,fontWeight:600,color:T.sub,marginTop:4}},enOf(s).t):null,
      state==='loading'&&!a?h('div',{style:{marginTop:14}},
        summary?h('p',{style:{fontFamily:fontFor(summary),fontSize:17,lineHeight:1.65,color:T.fg,margin:'0 0 12px'}},summary):null,
        h('p',{style:{color:T.sub,fontSize:13.5,margin:0}},'Loading the full story…')):
      state==='fail'?h('div',{style:{marginTop:14}},
        summary?h('p',{style:{fontFamily:fontFor(summary),fontSize:17,lineHeight:1.65,color:T.fg,margin:'0 0 14px'}},summary):null,
        h('div',{style:{background:T.card,borderRadius:R(14),padding:'14px',fontSize:13.5,color:T.sub,lineHeight:1.5}},
          site+' didn’t send the full text right now.',
          h('div',{style:{display:'flex',gap:8,marginTop:12}},
            h('button',{onClick:()=>{vib(5);load(true)},className:'act95',style:{flex:1,padding:'10px',borderRadius:R(10),background:A(T.fg,.07),color:T.fg,fontWeight:750,fontSize:14}},'Try again'),
            h('button',{onClick:()=>openOutside(s.url),className:'act95',style:{flex:1.4,padding:'10px',borderRadius:R(10),background:T.accent,color:T.onAccent||'#fff',fontWeight:750,fontSize:14}},'Read on '+site+' ›')))):
      en?h('div',{style:{marginTop:14}},en.split(/\n\n+/).map((t,i)=>h('p',{key:i,style:{fontFamily:fontFor(t),fontSize:16.5,lineHeight:1.62,color:T.fg,margin:'0 0 12px'}},t))):
      h('div',{style:{marginTop:14}},a.paras.map((t,i)=>h('p',{key:i,style:{fontFamily:fontFor(t),fontSize:17,fontWeight:i===0&&t.length<140&&pk(s)==='ee'?650:400,lineHeight:1.72,color:T.fg,margin:'0 0 12px'}},t)),
        h('button',{onClick:()=>openOutside(s.url),className:'act95',style:{marginTop:6,fontSize:13.5,fontWeight:700,color:T.accent}},'Read on '+site+' ›'))));
}

function useFill(ref,reserve){
  const [hgt,setH]=useState(560);
  useLayoutEffect(()=>{
    const el=ref.current;if(!el)return;
    const fit=()=>{const r=el.getBoundingClientRect();setH(Math.max(380,Math.round(window.innerHeight-r.top-reserve)))};
    fit();window.addEventListener('resize',fit);const t=setTimeout(fit,350);
    return()=>{window.removeEventListener('resize',fit);clearTimeout(t)};
  },[]);
  return hgt;
}
/* ============================== shared bits for papers ============================== */
const C_MULTI='#8b5cf6';
const fmtTime=ts=>ts?new Date(ts).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
const pk=s=>s.paper||'ee';
function Mark({k,size}){const P=PAPERS[k]||PAPERS.ee;const z=size||18;
  return h('span',{'aria-label':P.name,style:{width:z,height:z,borderRadius:Math.round(z*.3),background:P.col,color:'#fff',display:'inline-flex',alignItems:'center',justifyContent:'center',flexShrink:0,
    fontSize:Math.round(z*(hasTelugu(P.mark)?.56:P.mark.length>2?.36:.46)),fontWeight:800,fontFamily:hasTelugu(P.mark)?TE_FONT:undefined,letterSpacing:-.2}},P.mark)}
const fontFor=t=>hasTelugu(t)?TE_FONT:undefined;
/* where a story ran, in a few words */
const whereLabel=s=>pk(s)==='ee'?edLabel(s)+(s.time?' · '+s.time:''):PAPERS[pk(s)].name+(s.cat?' · '+s.cat:'')+(s.ts?' · '+fmtTime(s.ts):'');
/* which text goes where, for the chosen language */
function texts(s,lang,summary){
  const tr=enOf(s)||{};const origL=isTe(s)?'te':'en';
  if(lang==='both')return{big:s.title,sub:tr.t||'',s1:summary,s2:tr.s||'',need:true};
  if(lang===origL)return{big:s.title,sub:'',s1:summary,s2:'',need:false};
  return{big:tr.t||s.title,sub:tr.t?s.title:'',s1:tr.s||(tr.t?'':summary),s2:'',need:true,waiting:!tr.t};
}
/* one row per paper: the first (best) telling from each */
const perPaper=c=>PAPER_KEYS.map(k=>({k,list:c.members.filter(m=>pk(m)===k)})).filter(x=>x.list.length);

/* ============================== Shorts ============================== */
function ShortCard({T,e,i,n,hgt,prefs,setPrefs,ctx,onOpen,onCompare,onPaper}){
  const s=e.s,c=e.c,all=prefs.paper==='all',lang=prefs.lang;
  const [a,setA]=useState(artCache[s.id]||null);
  const summary=s.desc||(a&&(a.desc||a.paras[0]))||'';
  const tx=texts(s,lang,summary);
  useEffect(()=>{if(!s.desc&&!a)getArticle(s).then(setA).catch(()=>{})},[s.id]);
  useEffect(()=>{if(tx.need)wantEn(s,summary)},[s.id,lang,summary]);
  const imgH=Math.round(hgt*(all&&c?0.27:0.34));
  const listen=()=>{vib(5);const tl=hasTelugu(tx.big)?'te':'en';const ok=speak(tx.big+'. '+(tx.s1||''),tl);if(!ok&&ctx.toast)ctx.toast('Listening isn’t available on this device')};
  const share=()=>{vib(5);try{if(navigator.share)navigator.share({title:s.title,url:s.url}).catch(()=>{});else{navigator.clipboard.writeText(s.url);ctx.toast&&ctx.toast('Link copied')}}catch(x){}};
  const act=(ic,label,fn)=>h('button',{onClick:fn,className:'act90',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:10.5,fontWeight:650,color:T.sub,width:58,padding:'2px 0'}},
    h('span',{style:{color:T.fg,display:'flex'}},ic),label);
  const others=c?c.papers.filter(k=>k!==pk(s)):[];
  return h('article',{'data-sid':s.id,style:{height:hgt,scrollSnapAlign:'start',scrollSnapStop:'always',display:'flex',flexDirection:'column',background:T.bg,position:'relative',overflow:'hidden'}},
    h('div',{style:{position:'relative',height:imgH,flexShrink:0}},
      h(Img,{src:pk(s)==='ee'?bigImg(s):s.img,fallback:pk(s)==='ee'?s.img:'',tint:TOPIC_COL[s.topic],style:{width:'100%',height:imgH}}),
      h('div',{style:{position:'absolute',inset:0,background:'linear-gradient(180deg,rgba(0,0,0,.45),rgba(0,0,0,0) 34%,rgba(0,0,0,0) 62%,rgba(0,0,0,.6))'}}),
      h('div',{style:{position:'absolute',top:10,left:12,right:12,display:'flex',justifyContent:'space-between',alignItems:'center'}},
        h('span',{style:{fontSize:11.5,fontWeight:800,color:'#fff',background:'rgba(0,0,0,.45)',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',padding:'4px 9px',borderRadius:8}},(i+1)+' / '+n),
        h('div',{style:{display:'flex',background:'rgba(0,0,0,.5)',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',borderRadius:10,padding:3}},
          [['te','తె'],['en','EN'],['both','Both']].map(([k,l])=>h('button',{key:k,onClick:ev=>{ev.stopPropagation();vib(4);setPrefs({lang:k})},
            style:{fontSize:12.5,fontWeight:750,padding:'4px 10px',borderRadius:8,color:lang===k?'#000':'rgba(255,255,255,.8)',background:lang===k?'#fff':'transparent',fontFamily:k==='te'?TE_FONT:undefined}},l)))),
      h('div',{style:{position:'absolute',bottom:10,left:12,right:12,display:'flex',gap:6,flexWrap:'wrap'}},
        all&&c?h('span',{style:{fontSize:10.5,fontWeight:800,letterSpacing:.5,textTransform:'uppercase',color:'#fff',background:'rgba(139,92,246,.9)',padding:'4px 8px',borderRadius:7}},
          c.papers.length+' papers · '+c.members.length+' stories'):null,
        h('span',{style:{fontSize:10.5,fontWeight:800,letterSpacing:.5,textTransform:'uppercase',color:'#fff',background:s.front?'rgba(79,140,255,.88)':'rgba(0,0,0,.55)',padding:'4px 8px',borderRadius:7}},whereLabel(s)))),
    h('div',{onClick:()=>onOpen(s),style:{flex:1,minHeight:0,padding:'11px 18px 0',overflow:'hidden',cursor:'pointer'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}},h(TopicTag,{s}),h(Heat,{s:{score:e.score}})),
      h('h2',{style:{fontFamily:fontFor(tx.big),fontSize:all&&c?20:lang==='both'?22:23.5,fontWeight:800,margin:'7px 0 0',color:T.fg,lineHeight:hasTelugu(tx.big)?1.38:1.28,
        display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},tx.big),
      tx.sub?h('div',{style:{fontFamily:fontFor(tx.sub),fontSize:15,fontWeight:650,color:A(T.fg,.72),lineHeight:1.34,marginTop:4,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},tx.sub)
        :tx.need&&lang==='both'?h('div',{style:{color:T.sub,fontSize:12.5,marginTop:4}},'Translating…'):null,
      tx.s1?h('p',{style:{fontFamily:fontFor(tx.s1),fontSize:14.5,lineHeight:1.6,color:A(T.fg,.9),margin:'9px 0 0',display:'-webkit-box',WebkitLineClamp:all&&c?2:lang==='both'?3:6,WebkitBoxOrient:'vertical',overflow:'hidden'}},tx.s1):null,
      tx.s2&&!(all&&c)?h('p',{style:{fontFamily:fontFor(tx.s2),fontSize:13.5,lineHeight:1.5,color:T.sub,margin:'7px 0 0',paddingTop:7,borderTop:'1px solid '+T.hair,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},tx.s2):null,
      !summary&&!a&&pk(s)==='ee'?h('p',{style:{fontSize:13,color:T.sub,marginTop:9}},'Loading summary…'):null,
      /* All papers: how each paper ran it */
      all&&c?h('div',{onClick:ev=>{ev.stopPropagation();onCompare(e)},style:{marginTop:10,background:A(T.fg,.05),borderRadius:R(14),padding:'3px 11px'}},
        h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:10.5,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:.5,padding:'7px 0 2px'}},
          'How each paper ran it',h('span',{style:{color:T.accent,textTransform:'none',letterSpacing:0}},'Compare ›')),
        perPaper(c).slice(0,3).map(({k,list},j)=>h('div',{key:k,style:{display:'flex',gap:9,alignItems:'flex-start',padding:'6px 0',borderTop:j?'1px solid '+T.hair:'none'}},
          h(Mark,{k}),h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontFamily:fontFor(list[0].title),fontSize:12.5,fontWeight:650,lineHeight:1.35,color:T.fg,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},list[0].title),
            h('div',{style:{fontSize:11,color:T.sub,marginTop:1}},whereLabel(list[0])+(list.length>1?' · +'+(list.length-1)+' more':'')))))):null,
      /* one paper: a link to the others */
      !all&&others.length?h('button',{onClick:ev=>{ev.stopPropagation();onCompare(e)},className:'act95',style:{marginTop:11,display:'inline-flex',alignItems:'center',gap:7,fontSize:12,fontWeight:700,color:T.fg,
        background:A(T.fg,.05),border:'1px solid '+T.hair,borderRadius:R(10),padding:'6px 10px'}},
        others.slice(0,4).map(k=>h(Mark,{key:k,k,size:16})),'Also in '+(others.length>2?others.length+' papers':others.map(k=>PAPERS[k].name).join(' & '))+' ›'):null),
    h('div',{style:{flexShrink:0,padding:'8px 14px 10px',borderTop:'1px solid '+T.hair,background:T.bg}},
      h('button',{onClick:()=>onOpen(s),className:'act98',style:{display:'flex',justifyContent:'space-between',width:'100%',fontSize:12.5,color:T.sub,padding:'2px 4px 8px'}},
        h('span',{style:{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},all&&c?c.papers.map(k=>PAPERS[k].name).join(' · '):PAPERS[pk(s)].name+(s.trendRank?' · trending #'+s.trendRank:'')+(s.breaking?' · breaking':'')),
        h('b',{style:{color:T.accent,flexShrink:0,marginLeft:8}},'Full story ›')),
      h('div',{style:{display:'flex',justifyContent:'space-between'}},
        act(Icons.newspaper(19),'Paper',()=>onPaper(s)),act(Icons.chart(19),'Compare',()=>onCompare(e)),act(Icons.headphones(19),'Listen',listen),
        act(Icons.bookmark(19),'Save',()=>{vib(6);ctx.addUrl&&ctx.addUrl(s.url)}),act(Icons.share(19),'Share',share))));
}
function Shorts({T,list,prefs,setPrefs,ctx,onOpen,onCompare,onPaper,reserve}){
  const ref=useRef(null);const hgt=useFill(ref,reserve||92);
  const [idx,setIdx]=useState(0);
  /* go to the story that was tapped elsewhere. The page height settles just after opening, so go again when it changes */
  const goal=useRef(null);
  useEffect(()=>{let id='';try{id=sessionStorage.getItem(FOCUS_KEY)||'';sessionStorage.removeItem(FOCUS_KEY)}catch(x){}
    if(id)goal.current={id,at:Date.now()};else if(goal.current&&Date.now()-goal.current.at<1500)id=goal.current.id;
    if(!id||!ref.current)return;const k=list.findIndex(e=>e.s.id===id||(e.c&&e.c.members.some(m=>m.id===id)));if(k>0)requestAnimationFrame(()=>{if(ref.current)ref.current.scrollTop=k*hgt})},[list.length,hgt]);
  useEffect(()=>{if(ref.current){ref.current.scrollTop=0;setIdx(0)}},[prefs.paper,prefs.order]);
  const onScroll=ev=>{const k=Math.round(ev.currentTarget.scrollTop/hgt);if(k!==idx)setIdx(k)};
  if(!list.length)return h('div',{ref,style:{padding:30,textAlign:'center',color:T.sub,fontSize:14}},'No stories here yet. Pick another topic or paper.');
  return h('div',{ref,onScroll,'data-news-scroll':1,className:'sy',style:{height:hgt,overflowY:'auto',scrollSnapType:'y mandatory',WebkitOverflowScrolling:'touch',overscrollBehavior:'contain',borderRadius:R(18)}},
    list.map((e,i)=>Math.abs(i-idx)<=3?h(ShortCard,{key:e.s.id,T,e,i,n:list.length,hgt,prefs,setPrefs,ctx,onOpen,onCompare,onPaper})
      :h('div',{key:e.s.id,style:{height:hgt,scrollSnapAlign:'start'}})));
}

/* ---------- quick topic chips: your topics, one tap to read only that ---------- */
function QuickChips({T,items,value,onPick,onEdit}){
  const chip=(k,l,c)=>{const on=value===k;
    return h('button',{key:k||'all',onClick:()=>{vib(4);onPick(on&&k?null:k)},className:'act95',style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:18,fontSize:12.5,fontWeight:700,
      background:on?T.fg:A(T.fg,.06),color:on?T.bg:A(T.fg,.8),whiteSpace:'nowrap'}},c?h('span',{style:{width:7,height:7,borderRadius:4,background:c}}):null,l)};
  return h('div',{className:'sy',style:{display:'flex',gap:6,overflowX:'auto',padding:'0 16px 9px',scrollbarWidth:'none'}},
    chip(null,'All'),items.map(([t,n])=>chip(t,t+(n?' '+n:''),TOPIC_COL[t])),
    onEdit?h('button',{onClick:onEdit,className:'act95',style:{flexShrink:0,padding:'6px 9px',fontSize:12.5,fontWeight:700,color:T.accent}},'Edit'):null);
}

/* ============================== Big today ============================== */
function BigToday({T,list,open,setOpen,onOpen,onCompare,all}){
  const top=list.slice(0,30);
  const dot=(c,l,dash)=>h('span',{style:{display:'flex',alignItems:'center',gap:5}},h('i',{style:{width:10,height:10,borderRadius:3,background:dash?'transparent':c,border:dash?'1px dashed '+c:'none'}}),l);
  const row=(l,v,on,key)=>h('div',{key:key||l,style:{display:'flex',justifyContent:'space-between',gap:10,fontSize:12.5,padding:'7px 0',borderTop:'1px solid '+T.hair,fontWeight:600}},
    h('span',{style:{display:'flex',alignItems:'center',gap:7,flexShrink:0}},l),h('span',{style:{color:on?T.fg:T.sub,fontWeight:500,textAlign:'right',minWidth:0}},on?h('span',{style:{color:'#30d158',marginRight:5}},'●'):null,v));
  const bars=e=>{const p=e.s.parts||{};const seg=[[e.c?e.c.multi:0,C_MULTI],[p.print,C_PRINT],[(p.home||0)+(p.local||0),C_HOME],[p.trend,C_TREND],[p.breaking,C_BREAK]];
    return h('div',{style:{display:'flex',height:6,borderRadius:3,overflow:'hidden',background:A(T.fg,.08)}},seg.map(([v,c],i)=>v?h('i',{key:i,style:{display:'block',width:v+'%',background:c}}):null))};
  return h('div',{style:{padding:'2px 16px 8px'}},
    h('div',{style:{display:'flex',gap:12,flexWrap:'wrap',fontSize:11,color:T.sub,fontWeight:650,margin:'2px 0 10px'}},
      dot(C_MULTI,'Papers covering'),dot(C_PRINT,'Front page / print'),dot(C_HOME,'Top of the paper'),dot(C_TREND,'Trending'),dot(C_BREAK,'Breaking')),
    top.map((e,i)=>{const s=e.s,c=e.c,on=open===s.id;const tr=enOf(s);
      const papers=c?c.papers:[pk(s)];
      return h('div',{key:s.id,style:{padding:'10px 0',borderTop:i?'1px solid '+T.hair:'none'}},
        h('button',{onClick:()=>{vib(4);setOpen(on?null:s.id)},className:'act98',style:{display:'flex',gap:10,width:'100%',textAlign:'left',alignItems:'flex-start',color:T.fg}},
          h('span',{style:{width:18,fontSize:15,fontWeight:800,color:T.sub,textAlign:'center',flexShrink:0}},i+1),
          h('span',{style:{flex:1,minWidth:0}},
            h('span',{style:{display:'block',fontFamily:fontFor(s.title),fontSize:15,fontWeight:700,color:T.fg,lineHeight:1.38}},s.title),
            h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:2}},(tr&&tr.t?tr.t+' · ':'')+s.topic),
            h('span',{style:{display:'flex',alignItems:'center',gap:4,marginTop:5}},papers.slice(0,6).map(k=>h(Mark,{key:k,k,size:16})),papers.length>6?h('span',{style:{fontSize:11,fontWeight:700,color:T.sub}},'+'+(papers.length-6)):null,
              h('span',{style:{fontSize:11,fontWeight:700,color:c?C_MULTI:T.sub,marginLeft:4}},
                c?c.papers.length+' papers · '+c.members.length+' stories'+(c.members.some(m=>m.front)?' · front page':''):PAPERS[pk(s)].name+' only'+(s.trendRank?' · trending #'+s.trendRank:''))),
            h('span',{style:{display:'block',marginTop:7}},bars(e))),
          h('span',{style:{fontSize:17,fontWeight:800,flexShrink:0,paddingLeft:4}},e.score)),
        on?h('div',{style:{background:T.card,borderRadius:R(14),margin:'10px 0 2px 28px',padding:'2px 12px 6px'}},
          h('div',{style:{fontSize:11,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:.5,padding:'8px 0 4px'}},'How it was covered'),
          (c?c.members:[s]).some(m=>pk(m)==='ee')?(()=>{const m=(c?c.members:[s]).find(x=>pk(x)==='ee');return h(Fragment,null,
            row(h(Fragment,null,h(Mark,{k:'ee',size:16}),'Greater Hyderabad'),m.print&&m.eds.indexOf('hyd')>-1?(m.front?'Front page'+(m.frontRank===1?' lead':''):'In today’s paper'):'Not in print',m.print&&m.eds.indexOf('hyd')>-1,'hyd'),
            row(h(Fragment,null,h(Mark,{k:'ee',size:16}),'Andhra Pradesh'),m.print&&m.eds.indexOf('ap')>-1?(m.front?'Front page'+(m.frontRank===1?' lead':''):'In today’s paper'):'Not in print',m.print&&m.eds.indexOf('ap')>-1,'ap'),
            row(h(Fragment,null,h(Mark,{k:'ee',size:16}),'eenadu.net'),[m.trendRank?'Trending #'+m.trendRank:'',m.homePos!=null&&!m.front?'Home page #'+(m.homePos+1):'',m.breaking?'Breaking':''].filter(Boolean).join(' · ')||'On the site',!!(m.trendRank||m.homePos!=null||m.breaking),'een'))})():null,
          PAPER_KEYS.slice(1).filter(k=>k==='th'||k==='bs'||(c?c.members:[s]).some(x=>pk(x)===k)).map(k=>{const m=(c?c.members:[s]).filter(x=>pk(x)===k);
            return row(h(Fragment,null,h(Mark,{k,size:16}),PAPERS[k].name),m.length?(m[0].cat||m[0].topic)+(m[0].ts?' · '+fmtTime(m[0].ts):'')+(m.length>1?' · +'+(m.length-1):''):'Not covered',!!m.length,k)}),
          h('div',{style:{display:'flex',gap:16}},
            h('button',{onClick:()=>onOpen(s),className:'act95',style:{fontSize:13,fontWeight:700,color:T.accent,padding:'6px 0 2px'}},'Read the story ›'),
            c?h('button',{onClick:()=>onCompare(e),className:'act95',style:{fontSize:13,fontWeight:700,color:T.accent,padding:'6px 0 2px'}},'Compare ›'):null)):null);
    }));
}

/* ============================== Compare ============================== */
function Compare({T,S,e,prefs,onClose,onOpen}){
  const ms=e.c?e.c.members:[e.s];
  const [diff,setDiff]=useState(''),[busy,setBusy]=useState(false);
  const eng=typeof translateEngine==='function'?translateEngine(S||{}):null;
  const timeline=ms.map(m=>({m,t:m.ts||(pk(m)==='ee'&&m.print?-1:Infinity)})).sort((a,b)=>a.t-b.t);
  const sure=timeline.every(x=>x.t!==Infinity); // 'first' only when every time is known (Eenadu's print counts as this morning)
  const ask=async()=>{if(!eng||busy)return;setBusy(true);
    try{const txt=perPaper(e.c||{members:ms}).map(({k,list})=>PAPERS[k].name+':\n'+list.map(m=>'- '+m.title+(m.desc?' — '+m.desc:'')).join('\n')).join('\n\n');
      const out=await aiChat(eng,[{role:'system',content:'You compare how newspapers covered one story. In two short sentences, say what each paper adds or stresses that the others do not. Plain text, '+(prefs.lang==='te'?'in Telugu':'in English')+'.'},
        {role:'user',content:txt}],400);setDiff(String(out||'').trim())}catch(x){setDiff('Couldn’t get the comparison.')}setBusy(false)};
  const card=k=>{const list=ms.filter(m=>pk(m)===k);
    if(!list.length)return prefs.papers[k]&&PAPER_KEYS.indexOf(k)<3?h('div',{key:k,style:{margin:'10px 14px 0',borderRadius:R(16),border:'1.5px dashed '+T.hair,padding:'11px 13px',display:'flex',alignItems:'center',gap:8,fontSize:13,fontWeight:700,color:T.sub}},
      h(Mark,{k}),PAPERS[k].name,h('span',{style:{marginLeft:'auto',fontWeight:500}},'Not covered')):null;
    const m=list[0];
    return h('div',{key:k,style:{margin:'10px 14px 0',borderRadius:R(16),background:T.card,padding:'12px 14px'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8,fontSize:12.5,fontWeight:800}},h(Mark,{k}),PAPERS[k].name,
        h('span',{style:{marginLeft:'auto',fontSize:11,fontWeight:600,color:T.sub,textAlign:'right'}},k==='ee'?edLabel(m):(m.cat||m.topic)+(m.ts?' · '+fmtTime(m.ts):''))),
      h('button',{onClick:()=>onOpen(m),style:{display:'block',textAlign:'left',color:T.fg,marginTop:7,fontFamily:fontFor(m.title),fontSize:16,fontWeight:750,lineHeight:1.38}},m.title),
      m.desc?h('div',{style:{fontFamily:fontFor(m.desc),fontSize:13,lineHeight:1.5,color:T.sub,marginTop:5,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},m.desc):null,
      list.length>1?h('div',{style:{marginTop:8,display:'flex',flexDirection:'column',gap:4}},list.slice(1,5).map(x=>h('button',{key:x.id,onClick:()=>onOpen(x),style:{textAlign:'left',fontFamily:fontFor(x.title),fontSize:12,fontWeight:600,color:A(T.fg,.75),
        background:A(T.fg,.05),borderRadius:7,padding:'4px 8px'}},'+ '+x.title))):null)};
  return h(Overlay,{T,label:'Compare',onClose,title:e.c?'Same story, '+e.c.papers.length+' papers':'Only in '+PAPERS[pk(e.s)].name,
      sub:(enOf(e.s)&&isTe(e.s)&&enOf(e.s).t?enOf(e.s).t:e.s.title)},
    h('div',null,
      timeline.length>1?h(Fragment,null,
        h('div',{style:{margin:'12px 16px 6px',fontSize:11,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:.5}},'Who reported when'),
        h('div',{className:'sy',style:{display:'flex',gap:6,overflowX:'auto',padding:'0 16px'}},timeline.map(({m,t},i)=>h('span',{key:m.id,style:{flexShrink:0,display:'flex',alignItems:'center',gap:5,fontSize:11.5,fontWeight:700,
          background:i===0&&sure?'rgba(48,209,88,.14)':A(T.fg,.06),color:i===0&&sure?'#1d8a3c':T.sub,borderRadius:8,padding:'4px 8px'}},h(Mark,{k:pk(m),size:15}),t===-1?'Print':t===Infinity?'Web · time not given':fmtTime(t),i===0&&sure?' · first':'')))):null,
      PAPER_KEYS.map(card),
      eng&&e.c?h('div',{style:{margin:'12px 14px 0',borderRadius:R(16),background:A(C_MULTI,.08),padding:'12px 14px'}},
        h('div',{style:{display:'flex',alignItems:'center',fontSize:12.5,fontWeight:800}},'✦ What’s different',
          !diff?h('button',{onClick:ask,className:'act95',style:{marginLeft:'auto',fontSize:12.5,fontWeight:700,color:T.accent}},busy?'Thinking…':'Ask AI'):null),
        diff?h('div',{style:{fontFamily:fontFor(diff),fontSize:13.5,lineHeight:1.55,color:T.fg,marginTop:6}},diff):null):null));
}

/* ============================== Paper (page images) ============================== */
const EDS={hyd:{id:3,name:'Greater Hyderabad'},ap:{id:2,name:'Andhra Pradesh'}};
/* every link a page record has besides the two pictures we use (XHighResolution, FullPageName, …), kept for the reader */
const pageLinks=p=>{const o={};Object.keys(p||{}).forEach(k=>{const v=p[k];if(typeof v==='string'&&/^https?:\/\//i.test(v)&&k!=='HighResolution'&&k!=='LowResolution')o[k]=v});return Object.keys(o).length?o:undefined};
/* a page's section as the e-paper names it (mobDisplayName, SectionName, NewsProPageTitle, PageTitle) */
const pageSec=p=>[p.mobDisplayName,p.SectionName,p.NewsProPageTitle,p.PageTitle].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()).filter((x,i,a)=>a.indexOf(x)===i).join(' · ');
/* which of today's Eenadu stories are on a page: the e-paper doesn't say where articles sit, so this goes by the page's
   section and edition (page 1: that edition's front-page stories). {title, list, exact} */
const SEC_MAP=[[/sport|క్రీడ/i,['Sports']],[/business|money|వాణిజ్య|బిజినెస్|ధనం/i,['Business']],[/cinema|movie|film|entertain|సినిమ|వినోద|సితార/i,['Cinema']],
  [/world|international|అంతర్జాతీయ|ప్రపంచ/i,['World']],[/national|india|జాతీయ|దేశ/i,['India']],[/editorial|edit|సంపాదకీ/i,['Editorial']],
  [/hyderabad|city|హైదరాబాద్|నగర/i,['Hyderabad']],[/district|జిల్లా/i,['Districts']],[/telangana|తెలంగాణ/i,['Telangana']],[/andhra|ఆంధ్ర/i,['Andhra Pradesh']],
  [/crime|నేర/i,['Crime']],[/women|వసుంధర|మహిళ/i,['Women']],[/education|job|విద్య|ఉద్యోగ|ప్రతిభ/i,['Education & Jobs']],[/devotion|ఆధ్యాత్మ|భక్తి/i,['Devotional']],[/nri|ప్రవాస/i,['NRI']]];
function storiesForPage(ed,idx,pg){
  const state=ed==='ap'?'ap':'tg',stateTopic=ed==='ap'?'Andhra Pradesh':'Telangana';
  const inEd=s=>s.print&&(s.eds||[]).indexOf(ed)>-1;const all=(store.st.stories||[]).filter(s=>!s.paper||s.paper==='ee');
  if(idx===0){const f=all.filter(s=>s.front&&s.state===state).sort((a,b)=>(a.frontRank||99)-(b.frontRank||99));
    return{title:'Front page',list:f.length?f:all.filter(inEd).slice(0,12),exact:!!f.length}}
  const sec=(pg&&pg.sec)||'';let topics=[];SEC_MAP.forEach(([re,t])=>{if(re.test(sec))topics=topics.concat(t)});
  if(/main|ప్రధాన|front|మొదటి/i.test(sec)&&!topics.length)topics=[stateTopic,'Hyderabad'];
  if(topics.length){const l=all.filter(s=>(s.topics||[]).some(t=>topics.indexOf(t)>-1)).sort((a,b)=>(inEd(b)-inEd(a))||b.score-a.score);
    if(l.length)return{title:sec||topics.join(' · '),list:l.slice(0,25),exact:true}}
  return{title:sec||'This page',list:all.filter(inEd).slice(0,25),exact:false};
}
/* dd/mm/yyyy → yyyymmdd, to compare edition dates */
const dnum=d=>{const m=String(d||'').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?+(m[3]+m[2]+m[1]):0};
async function loadPaper(ed,force){
  const cur=store.st.paper[ed];
  /* today's edition (India time) is kept for 2 hours; an older one is looked for again every 20 minutes */
  const today=dnum(istDateStr(0));
  if(!force&&cur&&cur.pages&&(dnum(cur.date)>=today?Date.now()-cur.at<2*HOUR:Date.now()-(cur.tried||0)<20*MIN))return;
  set({paper:Object.assign({},store.st.paper,{[ed]:Object.assign({},cur,{loading:true,err:''})})});
  /* your GitHub job's copy first (no proxy), then the proxies */
  const now=()=>store.st.paper[ed]; // what's here at this moment (a refresh may have put a paper here meanwhile)
  try{const j=await loadSnapshot();const sp=j.paper&&j.paper[ed];
    if(sp&&sp.pages&&sp.pages.length&&dnum(sp.date)>=today){set({paper:Object.assign({},store.st.paper,{[ed]:Object.assign({loading:false},sp,{at:Date.now()})})});persist();return}
    /* an older edition from the job: show it while looking for today's, better than nothing */
    const c=now();if(sp&&sp.pages&&sp.pages.length&&!(c&&c.pages&&c.pages.length&&dnum(c.date)>=dnum(sp.date)))set({paper:Object.assign({},store.st.paper,{[ed]:Object.assign({},sp,{loading:true,at:Date.now()})})})}catch(e){}
  try{
    const isJson=t=>/^\s*\[/.test(t);
    /* today's date in India, else the day before (Eenadu's edition list is empty around midnight) */
    const istDate=back=>{const d=new Date(Date.now()+5.5*HOUR-back*24*HOUR);return[d.getUTCDate(),d.getUTCMonth()+1].map(n=>String(n).padStart(2,'0')).join('/')+'/'+d.getUTCFullYear()};
    /* why today's isn't here: 'notyet' = Eenadu answered with no pages for today; 'blocked' = it couldn't be reached */
    let pages=[],date='',why='';
    for(let back=0;back<3&&!pages.length;back++){date=istDate(back);
      try{const arr=JSON.parse(await fetchRawAcross('https://epaper.eenadu.net/Home/GetAllpages?editionid='+EDS[ed].id+'&editiondate='+encodeURIComponent(date),isJson,20000));
        if(back===0&&!arr.length)why='notyet';
        pages=arr.map(p=>({no:p.PageNo,img:p.HighResolution,thumb:p.LowResolution,more:pageLinks(p),sec:pageSec(p)}))}catch(e){if(back===0)why='blocked'}}
    if(!pages.length)throw new Error('no pages');
    /* never an older edition over a newer one already here */
    const c=now();if(c&&c.pages&&c.pages.length&&dnum(c.date)>dnum(date)){set({paper:Object.assign({},store.st.paper,{[ed]:Object.assign({},c,{loading:false,tried:Date.now(),why})})});return}
    set({paper:Object.assign({},store.st.paper,{[ed]:{pages,date,at:Date.now(),tried:Date.now(),loading:false,why:dnum(date)>=today?'':why}})});persist();
  }catch(e){const c=now();if(c&&c.pages&&c.pages.length){set({paper:Object.assign({},store.st.paper,{[ed]:Object.assign({},c,{loading:false,tried:Date.now(),why:'blocked'})})});return}
    set({paper:Object.assign({},store.st.paper,{[ed]:{loading:false,tried:Date.now(),err:typeof getFeedProxy==='function'&&getFeedProxy()?'Couldn’t load the page previews right now. Tap Read full paper above.':'Page previews need your feed proxy (Settings → Behavior → Feed proxy): Eenadu’s e-paper only answers from India. Read full paper above works without it.'}})})}
}
/* ---------- the full e-paper, with your own login ----------
   Eenadu (and The Hindu / Business Standard) don't let their e-papers open inside another app or site
   (X-Frame-Options: DENY, and the login cookie stays on their own site), so the in-app browser can't show them.
   They open in Safari's viewer instead, where your login works and is kept. The app remembers that you signed in. */
const EP_KEY='insta_news_epaper_signin';
const EP_LOGIN={ee:'https://epaper.eenadu.net/Login/Login',th:'https://epaper.thehindu.com/',bs:'https://epaper.business-standard.com/'};
function openOutside(url){
  let w=null;try{w=window.open(url,'_blank','noopener')}catch(e){}
  if(!w){try{const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()}catch(e){location.href=url}}
}
const istDateStr=back=>{const d=new Date(Date.now()+5.5*HOUR-(back||0)*24*HOUR);return[d.getUTCDate(),d.getUTCMonth()+1].map(n=>String(n).padStart(2,'0')).join('/')+'/'+d.getUTCFullYear()};
const eenaduEditionUrl=(ed,date)=>'https://epaper.eenadu.net/Home/Index?date='+encodeURIComponent(date||istDateStr(0))+'&eid='+EDS[ed].id;
function useSignin(k){
  const [m,setM]=useState(()=>lsGet(EP_KEY,{}));
  const put=v=>{const n=Object.assign({},lsGet(EP_KEY,{}),{[k]:v});lsSet(EP_KEY,n);setM(n)};
  return[m[k]||null,put];
}
function SigninBar({T,k,readUrl,label}){
  const [sig,put]=useSignin(k);const [asked,setAsked]=useState(false);
  const signed=sig&&sig.at;
  const btn=(txt,fn,primary)=>h('button',{onClick:()=>{vib(6);fn()},className:'act95',style:{flexShrink:0,padding:'8px 12px',borderRadius:R(10),fontSize:13,fontWeight:750,
    background:primary?T.accent:A(T.fg,.07),color:primary?(T.onAccent||'#fff'):T.fg,whiteSpace:'nowrap'}},txt);
  return h('div',{style:{display:'flex',alignItems:'center',gap:10,background:T.card,borderRadius:R(14),padding:'9px 10px 9px 11px',marginBottom:10}},
    h(Mark,{k,size:30}),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{fontSize:13.5,fontWeight:800,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},signed?'Signed in · full e-paper':asked?'Signed in on '+PAPERS[k].name+'?':'Full e-paper with your login'),
      h('div',{style:{fontSize:11.5,color:T.sub,marginTop:1,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},
        asked&&!signed?h('button',{onClick:()=>{put({at:Date.now()});setAsked(false)},style:{color:T.accent,fontWeight:750,padding:0,fontSize:11.5}},'Yes, remember it ✓')
        :signed?h('span',null,label||'Opens in Safari’s viewer',' · ',h('button',{onClick:()=>put(null),style:{color:T.sub,textDecoration:'underline',padding:0,fontSize:11.5}},'signed out?'))
        :'Opens in Safari’s viewer (not allowed inside apps)')),
    signed?null:btn('Sign in',()=>{setAsked(true);openOutside(EP_LOGIN[k])}),
    btn(signed?'Read full paper ›':'Read ›',()=>openOutside(readUrl),true));
}
/* ============================== the paper reader ============================== */
/* Today's e-paper full screen, inside the app (a tap on a page in Paper opens it).
   - Zoom: pinch (1×–6×), double-tap a column (2.5×, again to fit), − / + / Fit, ctrl+wheel or + − 0 on a computer.
     Zoomed in, a canvas the size of the screen draws what you see straight from the biggest picture at the screen's
     own pixel density (no huge stretched layer), so text is as sharp as Eenadu's picture allows; Aa says which.
   - Pictures: the thumbnail at once, then the page picture (…_mr.jpg, about 950 px wide), which is the only one with the
     text: the e-paper's XHighResolution picture (2500 px) holds just the photos and boxes, so it isn't used.
   - Turning: Curl (the page lifts at its edge and folds over the spine, following your finger) or Slide (Aa). Tap the
     left or right edge, swipe, or ← →. Zoomed in, a swipe moves the page; it turns only when you push past the edge.
   - A wide screen (phone sideways, iPad) shows two pages side by side (they slide). Pinch out past fit: all pages.
   - Crisp text (on by default) darkens the ink a little; Sepia and Dim for night. Your page is kept per edition and day. */
const RD_KEY='insta_news_reader_v1',RD_POS='insta_news_reader_pos';
const RD_DEF={turn:'curl',crisp:true,sepia:false,dim:0};
const hiOf=pg=>{const m=(pg&&pg.more)||{};const ks=Object.keys(m);if(!ks.length)return'';const k=ks.find(x=>/x+high|super|ultra|large|hd|org/i.test(x))||ks[0];return m[k]};
const reducedMotion=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
function PageImg({pg,hi,w,hgt}){
  const hu=hiOf(pg);const mr=useLoaded(pg&&pg.img?[pg.img]:[]);const hx=useLoaded(hi&&hu?[hu]:[]);
  const src=hx||mr;
  return h('div',{style:{position:'relative',width:w,height:hgt,flexShrink:0,background:'#fff',
      backgroundImage:pg&&pg.thumb?'url("'+pg.thumb.replace(/"/g,'%22')+'")':'none',backgroundSize:'100% 100%'}},
    src?h('img',{src,alt:'Page '+(pg?+pg.no:''),draggable:false,decoding:'async',referrerPolicy:'no-referrer',
      style:{position:'absolute',inset:0,width:'100%',height:'100%',display:'block',userSelect:'none',WebkitUserSelect:'none',WebkitTouchCallout:'none'}}):null);
}
const Sw=({T,on,onToggle,label})=>h('button',{role:'switch','aria-checked':on,'aria-label':label,onClick:()=>{vib(4);onToggle(!on)},
  style:{width:46,height:28,borderRadius:14,flexShrink:0,background:on?'#34c759':A(T.fg,.18),position:'relative',transition:'background .2s'}},
  h('span',{style:{position:'absolute',top:3,left:on?21:3,width:22,height:22,borderRadius:11,background:'#fff',boxShadow:'0 1px 3px rgba(0,0,0,.3)',transition:'left .2s'}}));
const svgI=(d,s)=>h('svg',{width:s||20,height:s||20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},d.map((x,i)=>h('path',{key:i,d:x})));
const I_GRID=s=>svgI(['M4 4h6v6H4z','M14 4h6v6h-6z','M4 14h6v6H4z','M14 14h6v6h-6z'],s),I_MINUS=s=>svgI(['M5 12h14'],s),I_PLUS=s=>svgI(['M12 5v14','M5 12h14'],s);

function PaperReader({T,ed,p,start,onClose,ctx}){
  const pages=p.pages||[];const n=pages.length;
  const [prefs,setPrefsS]=useState(()=>Object.assign({},RD_DEF,lsGet(RD_KEY,{})));
  const setPref=o=>setPrefsS(x=>{const y=Object.assign({},x,o);lsSet(RD_KEY,y);return y});
  const posKey=ed+'|'+(p.date||'');
  const [vp,setVp]=useState({w:window.innerWidth,h:window.innerHeight});const VP=useRef(vp);VP.current=vp;
  useEffect(()=>{const f=()=>setVp({w:window.innerWidth,h:window.innerHeight});window.addEventListener('resize',f);return()=>window.removeEventListener('resize',f)},[]);
  const spread=vp.w>vp.h*1.15&&vp.w>=700&&n>1;
  const startOf=i=>spread?(i<=0?0:(i%2?i:i-1)):i;
  const sheetOf=s=>spread&&s>0&&s+1<n?[s,s+1]:[s];
  const nextOf=s=>spread?(s===0?1:s+2):s+1,prevOf=s=>spread?(s<=1?0:s-2):s-1;
  const [idx,setIdx]=useState(()=>{const s=start!=null?start:((lsGet(RD_POS,{})||{})[posKey]||0);return Math.max(0,Math.min(n-1,s|0))});
  const cur=startOf(idx);const hasNext=nextOf(cur)<n,hasPrev=cur>0;
  const idxR=useRef(idx);idxR.current=idx;
  const closing=useRef(false);const close=()=>{if(closing.current)return;closing.current=true;onClose(idxR.current)};
  useBackClose(close);
  useEffect(()=>{const all=lsGet(RD_POS,{})||{};delete all[posKey];const ks=Object.keys(all).slice(-9);const o={};ks.forEach(k=>{o[k]=all[k]});o[posKey]=idx;lsSet(RD_POS,o)},[idx]);
  /* the page's shape, from its picture */
  const [aspect,setAspect]=useState(.64);
  useEffect(()=>{const u=pages[0]&&pages[0].img;if(!u)return;const im=new Image();im.referrerPolicy='no-referrer';im.onload=()=>{if(im.naturalWidth){setAspect(im.naturalWidth/im.naturalHeight)}};im.src=u},[pages[0]&&pages[0].img]);
  /* the neighbours' pictures, ready before you turn */
  useEffect(()=>{[nextOf(cur),prevOf(cur)].forEach(s=>{if(s<0||s>=n)return;sheetOf(s).forEach(i=>{const u=pages[i]&&pages[i].img;if(u&&imgOk[u]==null){const im=new Image();im.referrerPolicy='no-referrer';im.onload=()=>{imgOk[u]=1};im.src=u}})})},[cur,n,spread]);
  const base=k=>{const a=aspect*k;const bw=Math.min(vp.w,vp.h*a);return{bw,bh:bw/a}};
  const B=base(sheetOf(cur).length);const BR=useRef(B);BR.current=B;

  /* ---------- zoom: z (what you see) and zc (the size the page is laid out at) ---------- */
  const [v,setV]=useState({z:1,zc:1,tx:0,ty:0,anim:false});const V=useRef(v);
  const put=nv=>{V.current=nv;setV(nv)};
  const clampV=(z,tx,ty)=>{const {bw,bh}=BR.current,W=VP.current.w,H=VP.current.h,pw=bw*z,ph=bh*z;
    return{tx:pw<=W?(W-pw)/2:Math.min(0,Math.max(W-pw,tx)),ty:ph<=H?(H-ph)/2:Math.min(0,Math.max(H-ph,ty))}};
  const commitT=useRef(0);
  const commit=ms=>{clearTimeout(commitT.current);commitT.current=setTimeout(()=>{const c=V.current;if(c.anim)put(Object.assign({},c,{anim:false}))},ms)};
  const setZ=(z,tx,ty,anim,doCommit)=>{const c=clampV(z,tx,ty);put({z,zc:V.current.zc,tx:c.tx,ty:c.ty,anim:!!anim});if(doCommit)commit(anim?300:80)};
  const zoomAt=(nz,px,py,anim)=>{nz=Math.max(1,Math.min(6,nz));const c=V.current;const cx=(px-c.tx)/c.z,cy=(py-c.ty)/c.z;setZ(nz,px-cx*nz,py-cy*nz,anim,true)};
  const fit=anim=>setZ(1,0,0,anim,true);
  const zoomBy=f=>{vib(4);zoomAt(V.current.z*f,VP.current.w/2,VP.current.h/2,true)};
  useEffect(()=>{const c=clampV(1,0,0);put({z:1,zc:1,tx:c.tx,ty:c.ty,anim:false})},[cur,vp.w,vp.h,aspect,spread]);

  /* ---------- turning ---------- */
  const curl=prefs.turn==='curl'&&!spread;const dur=curl?520:320;
  const [turn,setTurnS]=useState(null);const TR=useRef(null);const setTurn=t=>{TR.current=t;setTurnS(t)};
  const turnT=useRef(0);
  const [pill,setPill]=useState(0);
  const runTurn=(dir,from)=>{
    if(TR.current&&TR.current.anim)return;
    if(dir>0?!hasNext:!hasPrev){if(TR.current)cancelTurn();return}
    vib(6);
    if(V.current.z>1.02){const c=clampV(1,0,0);put({z:1,zc:1,tx:c.tx,ty:c.ty,anim:false})}
    const done=()=>{setIdx(i=>{const s=startOf(i);return dir>0?nextOf(s):prevOf(s)});setTurn(null);setPill(Date.now())};
    if(reducedMotion()){done();return}
    setTurn({dir,p:from||0,anim:false});
    requestAnimationFrame(()=>requestAnimationFrame(()=>setTurn({dir,p:1,anim:true})));
    clearTimeout(turnT.current);turnT.current=setTimeout(done,dur+40)};
  const cancelTurn=()=>{const t=TR.current;if(!t)return;setTurn({dir:t.dir,p:0,anim:true});clearTimeout(turnT.current);turnT.current=setTimeout(()=>setTurn(null),dur)};
  const goTo=i=>{setTurn(null);setIdx(Math.max(0,Math.min(n-1,i)));setPill(Date.now())};

  /* ---------- chrome ---------- */
  const [chrome,setChrome]=useState(true),[grid,setGrid]=useState(false),[panel,setPanel]=useState(false);
  const [onPage,setOnPage]=useState(false),[story,setStory]=useState(null); // "Stories on this page", and the one being read
  const [,tick]=useState(0);useEffect(()=>{if(!pill)return;const t=setTimeout(()=>tick(x=>x+1),1300);return()=>clearTimeout(t)},[pill]);
  const showPill=!chrome&&Date.now()-pill<1200;

  /* ---------- gestures ---------- */
  const g=useRef(null),lastTap=useRef({t:0,x:0,y:0}),tapT=useRef(0),lastTouch=useRef(0);
  const pt=t=>({x:t.clientX,y:t.clientY});
  const tapAt=(x,y)=>{const now=Date.now(),L=lastTap.current;
    if(now-L.t<300&&Math.hypot(x-L.x,y-L.y)<40){clearTimeout(tapT.current);lastTap.current={t:0,x:0,y:0};if(V.current.z>1.05)fit(true);else zoomAt(2.5,x,y,true);return}
    lastTap.current={t:now,x,y};clearTimeout(tapT.current);
    tapT.current=setTimeout(()=>{if(panel){setPanel(false);return}
      if(V.current.z<=1.02){const W=VP.current.w;if(x<W*.2){runTurn(-1);return}if(x>W*.8){runTurn(1);return}}setChrome(c=>!c)},260)};
  const HR=useRef({});const listening=useRef(false);
  const follow=()=>{if(listening.current)return;listening.current=true;
    const mv=e=>HR.current.onTM(e),en=e=>{HR.current.onTE(e);if(!e.touches.length)off()};
    const off=()=>{listening.current=false;window.removeEventListener('touchmove',mv);window.removeEventListener('touchend',en);window.removeEventListener('touchcancel',en)};
    window.addEventListener('touchmove',mv);window.addEventListener('touchend',en);window.addEventListener('touchcancel',en)};
  const onTS=e=>{lastTouch.current=Date.now();follow();if(TR.current&&TR.current.anim)return;const ts=e.touches;
    if(ts.length>=2){clearTimeout(tapT.current);if(TR.current)setTurn(null);const a=pt(ts[0]),b=pt(ts[1]),c=V.current;
      g.current={mode:'pinch',d0:Math.hypot(a.x-b.x,a.y-b.y)||1,z0:c.z,cx:((a.x+b.x)/2-c.tx)/c.z,cy:((a.y+b.y)/2-c.ty)/c.z};return}
    const p0=pt(ts[0]),c=V.current;g.current={mode:c.z>1.02?'pan':'swipe',x0:p0.x,y0:p0.y,sx:c.tx,sy:c.ty,t:Date.now(),moved:false,on:false,over:0}};
  const onTM=e=>{const s=g.current;if(!s)return;const ts=e.touches;
    if(s.mode==='pinch'){if(ts.length<2)return;const a=pt(ts[0]),b=pt(ts[1]);
      const nz=Math.max(.6,Math.min(6,s.z0*Math.hypot(a.x-b.x,a.y-b.y)/s.d0)),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      if(nz<1){const {bw,bh}=BR.current;put({z:nz,zc:V.current.zc,tx:(VP.current.w-bw*nz)/2,ty:(VP.current.h-bh*nz)/2,anim:false})}
      else setZ(nz,mx-s.cx*nz,my-s.cy*nz,false,false);return}
    const p1=pt(ts[0]),dx=p1.x-s.x0,dy=p1.y-s.y0;if(Math.abs(dx)>6||Math.abs(dy)>6)s.moved=true;
    if(s.mode==='pan'){const want=s.sx+dx;setZ(V.current.z,want,s.sy+dy,false,false);s.over=want-V.current.tx;return}
    if(!s.on){if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2)s.on=true;else return}
    const dir=dx<0?1:-1,ok=dir>0?hasNext:hasPrev,pr=Math.min(1,Math.abs(dx)/(VP.current.w*.85));
    setTurn({dir,p:ok?pr:Math.min(.06,pr*.2),anim:false})};
  const onTE=e=>{lastTouch.current=Date.now();const s=g.current;if(!s)return;
    if(s.mode==='pinch'){
      if(e.touches.length===1){const p0=pt(e.touches[0]),c=V.current;g.current={mode:'pan',x0:p0.x,y0:p0.y,sx:c.tx,sy:c.ty,t:Date.now(),moved:true,over:0}}
      else if(!e.touches.length)g.current=null;
      if(e.touches.length<2){const z=V.current.z;if(z<.82){fit(true);setGrid(true)}else if(z<1.02)fit(true);else commit(80)}
      return}
    if(e.touches.length)return;g.current=null;
    if(s.mode==='pan'){commit(80);if(Math.abs(s.over)>80)runTurn(s.over<0?1:-1);else if(!s.moved&&Date.now()-s.t<350)tapAt(s.x0,s.y0);return}
    if(s.on){const t=TR.current;if(!t)return;const ok=t.dir>0?hasNext:hasPrev,dt=Date.now()-s.t;
      if(ok&&(t.p>.22||(t.p>.04&&dt<260)))runTurn(t.dir,t.p);else cancelTurn();return}
    if(s.moved||Date.now()-s.t>350)return;tapAt(s.x0,s.y0)};
  /* a computer: click, double-click, drag when zoomed, ctrl+wheel, keys */
  HR.current={onTM,onTE};
  const onClick=e=>{if(Date.now()-lastTouch.current<800)return;tapAt(e.clientX,e.clientY)};
  const onMD=e=>{if(Date.now()-lastTouch.current<800||e.button!==0||V.current.z<=1.02)return;const c=V.current,x0=e.clientX,y0=e.clientY;
    const mv=ev=>setZ(V.current.z,c.tx+ev.clientX-x0,c.ty+ev.clientY-y0,false,false);
    const up=()=>{window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up);commit(80)};
    window.addEventListener('mousemove',mv);window.addEventListener('mouseup',up)};
  const onWheel=e=>{if(e.ctrlKey){zoomAt(V.current.z*Math.exp(-e.deltaY/120),e.clientX,e.clientY,false);return}
    if(V.current.z>1.02){const c=V.current;setZ(c.z,c.tx-e.deltaX,c.ty-e.deltaY,false,false)}};
  const api=useRef({});api.current={runTurn,zoomBy,fit,close,grid,panel,setGrid,setPanel,onPage,setOnPage,story};
  useEffect(()=>{const k=e=>{const a=api.current;if(e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.key==='Escape'){if(a.story)return;if(a.onPage)a.setOnPage(false);else if(a.grid)a.setGrid(false);else if(a.panel)a.setPanel(false);else a.close();return}
      if(e.key==='ArrowRight'||e.key==='PageDown'){a.runTurn(1);e.preventDefault()}else if(e.key==='ArrowLeft'||e.key==='PageUp'){a.runTurn(-1);e.preventDefault()}
      else if(e.key==='+'||e.key==='=')a.zoomBy(1.4);else if(e.key==='-')a.zoomBy(1/1.4);else if(e.key==='0')a.fit(true)};
    window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k)},[]);

  /* ---------- the sharp layer: zoomed in, what you see is drawn from the biggest picture straight onto a canvas the
     size of the screen at the screen's own pixel density, so text is as sharp as Eenadu's picture allows ---------- */
  const cvRef=useRef(null),pics=useRef({}),drawRef=useRef(()=>{});
  const [pic,setPic]=useState(null); // what the page under you is drawn from: {kind:'high'|'medium'|'loading', w, h}
  /* drawn from the page picture that has the text (…_mr.jpg). Eenadu's XHighResolution picture is bigger but holds only the
     photos and boxes, no text (their own viewer draws the words separately), so it isn't used. */
  const picOf=pg=>{const hu='',cache=pics.current;
    const get=u=>{let im=cache[u];if(!im){im=new Image();im.referrerPolicy='no-referrer';im.decoding='async';
      im.onload=()=>{im._ok=1;imgOk[u]=1;requestAnimationFrame(()=>drawRef.current())};im.onerror=()=>{im._bad=1;requestAnimationFrame(()=>drawRef.current())};im.src=u;cache[u]=im}return im};
    const hi=hu?get(hu):null;if(hi&&hi._ok)return{im:hi,kind:'high'};
    const mr=get(pg.img);if(mr._ok)return{im:mr,kind:hi&&!hi._bad?'loading':'medium'};return null};
  drawRef.current=()=>{const cv=cvRef.current;if(!cv)return;const c=V.current;
    if(TR.current||c.z<=1.02||c.anim){cv.style.display='none';return}
    const dpr=Math.min(3,window.devicePixelRatio||1),W=VP.current.w,H=VP.current.h,cw=Math.round(W*dpr),ch=Math.round(H*dpr);
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch}
    const ctx=cv.getContext('2d');ctx.clearRect(0,0,cw,ch);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    const ids=sheetOf(cur),{bw,bh}=BR.current,pw=bw*c.z/ids.length,ph=bh*c.z;let info=null,ok=true;
    ids.forEach((i,k)=>{const got=pages[i]&&picOf(pages[i]);if(!got){ok=false;return}const im=got.im,nw=im.naturalWidth,nh=im.naturalHeight;
      if(!info)info={kind:got.kind,w:nw,h:nh};
      const x0=c.tx+k*pw,y0=c.ty,vx0=Math.max(0,x0),vy0=Math.max(0,y0),vx1=Math.min(W,x0+pw),vy1=Math.min(H,y0+ph);if(vx1<=vx0||vy1<=vy0)return;
      ctx.drawImage(im,(vx0-x0)/pw*nw,(vy0-y0)/ph*nh,(vx1-vx0)/pw*nw,(vy1-vy0)/ph*nh,vx0*dpr,vy0*dpr,(vx1-vx0)*dpr,(vy1-vy0)*dpr)});
    cv.style.display=ok?'block':'none';
    if(info)setPic(o=>o&&o.kind===info.kind&&o.w===info.w?o:info)};
  useEffect(()=>{drawRef.current();if(v.anim){const t=setTimeout(()=>drawRef.current(),330);return()=>clearTimeout(t)}},[v,turn,vp.w,vp.h,cur,aspect]);
  /* big pictures take a lot of memory: keep only the ones for the pages on screen and either side */
  useEffect(()=>{setPic(null);const keep={};[prevOf(cur),cur,nextOf(cur)].forEach(sh=>{if(sh<0||sh>=n)return;sheetOf(sh).forEach(i=>{const pg=pages[i];if(pg){keep[pg.img]=1;const hu=hiOf(pg);if(hu)keep[hu]=1}})});
    Object.keys(pics.current).forEach(u=>{if(!keep[u]){try{pics.current[u].src=''}catch(e){}delete pics.current[u]}})},[cur]);
  useEffect(()=>()=>{Object.keys(pics.current).forEach(u=>{try{pics.current[u].src=''}catch(e){}});pics.current={}},[]);

  /* ---------- drawing ---------- */
  const filter=[prefs.crisp?'contrast(1.16) brightness(1.03)':'',prefs.sepia?'sepia(.32)':'',prefs.dim?'brightness('+(1-prefs.dim).toFixed(2)+')':''].filter(Boolean).join(' ')||'none';
  const dark=isDarkTheme(T.id);const stageBg=dark?'#0d0d0f':T.id==='sepia'?'#d9cfb9':'#dcdce1';
  const ease=anim=>anim?'transform '+dur+'ms cubic-bezier(.3,.6,.2,1), opacity '+dur+'ms ease':'none';
  const sheetBox=(s,z,extra,kids)=>{const ids=sheetOf(s),b=base(ids.length);
    return h('div',{key:'sheet'+s,style:Object.assign({position:'absolute',left:0,top:0,width:b.bw*z,height:b.bh*z,display:'flex',filter},extra)},
      ids.map(i=>h(PageImg,{key:i,pg:pages[i],hi:false,w:b.bw*z/ids.length,hgt:b.bh*z})),kids||null)};
  const fitPos=s=>{const b=base(sheetOf(s).length);return{x:(vp.w-b.bw)/2,y:(vp.h-b.bh)/2}};
  const shadow='0 8px 34px rgba(0,0,0,'+(dark?.55:.28)+')';
  let layers;
  if(turn&&curl){
    const p0=turn.p,an=turn.anim,dirN=turn.dir>0,under=dirN?nextOf(cur):cur,leafS=dirN?cur:prevOf(cur);
    const ang=dirN?-180*p0:-180*(1-p0),lift=dirN?p0:1-p0,uf=fitPos(under),lf=fitPos(leafS);const lb=base(sheetOf(leafS).length);
    layers=[
      sheetBox(under,1,{transform:'translate3d('+uf.x+'px,'+uf.y+'px,0)',boxShadow:shadow},
        h('div',{style:{position:'absolute',inset:0,background:'#000',opacity:.35*(1-lift),transition:ease(an),pointerEvents:'none'}})),
      h('div',{key:'leaf'+leafS,style:{position:'absolute',left:0,top:0,width:lb.bw,height:lb.bh,transformOrigin:'0 50%',transformStyle:'preserve-3d',WebkitTransformStyle:'preserve-3d',
          transform:'translate3d('+lf.x+'px,'+lf.y+'px,0) rotateY('+ang+'deg)',transition:ease(an),willChange:'transform'}},
        sheetBox(leafS,1,{backfaceVisibility:'hidden',WebkitBackfaceVisibility:'hidden',boxShadow:'0 10px 40px rgba(0,0,0,'+(.25+.3*Math.sin(Math.PI*lift))+')'},
          h('div',{style:{position:'absolute',inset:0,pointerEvents:'none',transition:ease(an),
            background:'linear-gradient(90deg,rgba(0,0,0,'+(.04+.1*lift)+') 0%,rgba(0,0,0,0) 30%,rgba(255,255,255,'+(.22*lift)+') 78%,rgba(0,0,0,'+(.32*lift)+') 100%)'}})),
        /* the back of the leaf: thin newsprint, the page showing through */
        h('div',{style:{position:'absolute',inset:0,transform:'rotateY(180deg)',backfaceVisibility:'hidden',WebkitBackfaceVisibility:'hidden',background:'#f2efe8',overflow:'hidden',boxShadow:shadow}},
          h('div',{style:{position:'absolute',inset:0,transform:'scaleX(-1)',opacity:.13,filter:'grayscale(1)'}},sheetBox(leafS,1,{filter:'none'})),
          h('div',{style:{position:'absolute',inset:0,background:'linear-gradient(270deg,rgba(0,0,0,.18),rgba(0,0,0,0) 35%)'}})))];
  }else if(turn){
    const p0=turn.p,an=turn.anim,dirN=turn.dir>0,other=dirN?nextOf(cur):prevOf(cur),cf=fitPos(cur),of=fitPos(other),W=vp.w;
    layers=[sheetBox(cur,1,{transform:'translate3d('+(cf.x-turn.dir*p0*W)+'px,'+cf.y+'px,0)',transition:ease(an),boxShadow:shadow}),
      other>=0&&other<n?sheetBox(other,1,{transform:'translate3d('+(of.x+turn.dir*(1-p0)*W)+'px,'+of.y+'px,0)',transition:ease(an),boxShadow:shadow}):null];
  }else{
    layers=[sheetBox(cur,v.zc,{transform:'translate3d('+v.tx+'px,'+v.ty+'px,0) scale('+(v.z/v.zc)+')',transformOrigin:'0 0',
      transition:v.anim?'transform 280ms cubic-bezier(.2,.85,.25,1)':'none',boxShadow:shadow,willChange:Math.abs(v.z-v.zc)>.001?'transform':'auto'})];
  }
  const ids=sheetOf(cur);const pageLabel=ids.length>1?'Pages '+(+pages[ids[0]].no)+'–'+(+pages[ids[1]].no):'Page '+(pages[cur]?+pages[cur].no:1);
  const barBg=A(T.bg,.88);const blur={backdropFilter:'blur(16px) saturate(1.4)',WebkitBackdropFilter:'blur(16px) saturate(1.4)'};
  const rb=(label,icon,fn,extra)=>h('button',{onClick:e=>{e.stopPropagation();fn()},'aria-label':label,title:label,className:'act90',
    style:Object.assign({minWidth:40,height:40,borderRadius:20,display:'flex',alignItems:'center',justifyContent:'center',color:T.fg,background:A(T.fg,.08),fontSize:13.5,fontWeight:750},extra||{})},icon);
  const thumbsRef=useRef(null);
  useEffect(()=>{const el=thumbsRef.current&&thumbsRef.current.querySelector('[data-on="1"]');if(el&&el.scrollIntoView)try{el.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'})}catch(e){}},[cur,chrome]);
  const stop=e=>e.stopPropagation();

  return ReactDOM.createPortal(h('div',{role:'dialog','aria-label':'Paper reader',style:{position:'fixed',inset:0,zIndex:1160,background:stageBg,color:T.fg,overflow:'hidden',animation:'insta-news-fade .2s ease'}},
    h('div',{style:{position:'absolute',inset:0,perspective:'2400px',perspectiveOrigin:'50% 50%',pointerEvents:'none'}},layers),
    h('canvas',{ref:cvRef,'aria-hidden':true,style:{position:'absolute',left:0,top:0,width:vp.w,height:vp.h,display:'none',pointerEvents:'none',filter}}),
    v.z>1.02&&pic&&pic.kind==='loading'&&!turn?h('div',{style:{position:'absolute',left:'50%',bottom:chrome?'calc(150px + env(safe-area-inset-bottom))':'calc(24px + env(safe-area-inset-bottom))',transform:'translateX(-50%)',
      padding:'7px 13px',borderRadius:16,background:'rgba(0,0,0,.66)',color:'#fff',fontSize:12.5,fontWeight:700,pointerEvents:'none'}},'Loading the sharp picture…'):null,
    /* the touch surface stays put while the pages under it change, so a gesture never loses its finger */
    h('div',{onTouchStart:onTS,onClick,onMouseDown:onMD,onWheel,style:{position:'absolute',inset:0,touchAction:'none',cursor:v.z>1.02?'grab':'default'}}),
    /* top bar */
    h('div',{onTouchStart:stop,onClick:stop,style:Object.assign({position:'absolute',left:0,right:0,top:0,display:'flex',alignItems:'center',gap:6,padding:'calc(6px + env(safe-area-inset-top)) 10px 8px 4px',
        background:barBg,borderBottom:'1px solid '+A(T.fg,.08),transform:chrome?'none':'translateY(-110%)',transition:'transform .25s ease'},blur)},
      h('button',{onClick:()=>{vib(5);close()},'aria-label':'Back',className:'act90',style:{display:'flex',alignItems:'center',gap:2,padding:'8px 10px 8px 6px',color:T.accent,fontSize:16.5,fontWeight:650,flexShrink:0}},
        h('span',{style:{display:'flex'}},Icons.back(22)),'Back'),
      h('div',{style:{flex:1,minWidth:0,textAlign:'center'}},
        h('div',{style:Object.assign({fontSize:14.5,fontWeight:800},ellip)},EDS[ed].name),
        h('div',{style:Object.assign({fontSize:11.5,color:T.sub},ellip)},pageLabel+' of '+n+(p.date?' · '+p.date:''))),
      rb('All pages',I_GRID(18),()=>{vib(5);setGrid(true)}),
      rb('Reading settings','Aa',()=>{vib(5);setPanel(x=>!x)},{marginLeft:6,padding:'0 4px',fontFamily:"'Lora',Georgia,serif"})),
    /* bottom bar: zoom and pages */
    h('div',{onTouchStart:stop,onClick:stop,style:Object.assign({position:'absolute',left:0,right:0,bottom:0,padding:'8px 0 calc(8px + env(safe-area-inset-bottom))',
        background:barBg,borderTop:'1px solid '+A(T.fg,.08),transform:chrome?'none':'translateY(110%)',transition:'transform .25s ease'},blur)},
      h('div',{style:{display:'flex',alignItems:'center',justifyContent:'center',gap:8,padding:'0 12px 8px'}},
        rb('Zoom out',I_MINUS(18),()=>zoomBy(1/1.5)),
        h('span',{'aria-live':'polite',style:{minWidth:56,textAlign:'center',fontSize:13.5,fontWeight:750,fontVariantNumeric:'tabular-nums'}},Math.round(v.z*100)+'%'),
        rb('Zoom in',I_PLUS(18),()=>zoomBy(1.5)),
        rb('Fit the page','Fit',()=>{vib(4);fit(true)},{padding:'0 14px',marginLeft:4}),
        rb('Stories on this page as text',h('span',{style:{display:'flex',alignItems:'center',gap:5}},svgI(['M5 6h14','M5 10h14','M5 14h10','M5 18h8'],16),'Text'),()=>{vib(5);setOnPage(true)},{padding:'0 13px',marginLeft:4})),
      h('div',{ref:thumbsRef,className:'sy',style:{display:'flex',gap:8,overflowX:'auto',padding:'0 12px',scrollbarWidth:'none'}},
        pages.map((x,i)=>{const on=sheetOf(cur).indexOf(i)>-1;return h('button',{key:x.no,'data-on':on?'1':'0',onClick:()=>{vib(4);goTo(i)},'aria-label':'Page '+(+x.no),
          style:{flexShrink:0,textAlign:'center',fontSize:10,fontWeight:750,color:on?T.accent:T.sub}},
          h('img',{src:x.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',style:{width:34,height:52,objectFit:'cover',display:'block',borderRadius:3,marginBottom:2,border:'2px solid '+(on?T.accent:'transparent'),opacity:on?1:.75,background:'#fff'}}),+x.no)}))),
    showPill?h('div',{style:{position:'absolute',top:'calc(12px + env(safe-area-inset-top))',left:'50%',transform:'translateX(-50%)',padding:'6px 12px',borderRadius:16,background:'rgba(0,0,0,.62)',color:'#fff',fontSize:12.5,fontWeight:750,pointerEvents:'none'}},
      pageLabel+' / '+n):null,
    /* Aa: reading settings */
    panel?h('div',{onTouchStart:stop,onClick:stop,style:Object.assign({position:'absolute',right:10,top:'calc(64px + env(safe-area-inset-top))',width:'min(320px, calc(100vw - 20px))',boxSizing:'border-box',
        borderRadius:R(18),background:A(T.sheet||T.bg,.96),boxShadow:'0 14px 40px rgba(0,0,0,.35)',padding:14,display:'flex',flexDirection:'column',gap:12},blur)},
      h('div',{style:{fontSize:12.5,lineHeight:1.45,padding:'9px 11px',borderRadius:R(12),background:A(T.fg,.06)}},
        h('div',{style:{fontWeight:800,color:T.fg}},'Page picture'+(pic?': '+pic.w+' × '+pic.h+' px':'')),
        h('div',{style:{color:T.sub,marginTop:2}},'Eenadu sends the page text only at this size, so past about 2× zoom letters get soft. Their bigger picture has no text in it.')),
      h('div',null,h('div',{style:{fontSize:11.5,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:.5,marginBottom:6}},'Page turn'),
        h(Seg,{T,small:true,value:prefs.turn,onPick:k=>setPref({turn:k}),items:[['curl','Curl'],['slide','Slide']]}),
        spread?h('div',{style:{fontSize:11.5,color:T.sub,marginTop:5}},'Two pages side by side slide.'):null),
      h('div',{style:{display:'flex',alignItems:'center',gap:10}},h('div',{style:{flex:1}},h('div',{style:{fontSize:15,fontWeight:650}},'Crisp text'),h('div',{style:{fontSize:12,color:T.sub}},'Darker, sharper ink')),
        h(Sw,{T,on:prefs.crisp,label:'Crisp text',onToggle:x=>setPref({crisp:x})})),
      h('div',{style:{display:'flex',alignItems:'center',gap:10}},h('div',{style:{flex:1}},h('div',{style:{fontSize:15,fontWeight:650}},'Sepia'),h('div',{style:{fontSize:12,color:T.sub}},'Warmer paper for night')),
        h(Sw,{T,on:prefs.sepia,label:'Sepia',onToggle:x=>setPref({sepia:x})})),
      h('label',{style:{display:'block'}},h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:15,fontWeight:650}},'Dim the page',h('span',{style:{fontSize:12.5,color:T.sub,fontWeight:600}},prefs.dim?Math.round(prefs.dim*100)+'%':'Off')),
        h('input',{type:'range',min:0,max:.5,step:.05,value:prefs.dim,onChange:e=>setPref({dim:+e.target.value}),'aria-label':'Dim the page',style:{width:'100%',marginTop:6,accentColor:T.accent}})),
      h('button',{onClick:()=>{vib(5);openOutside(eenaduEditionUrl(ed,p.date))},className:'act95',style:{height:40,borderRadius:R(12),background:A(T.fg,.07),color:T.fg,fontSize:13.5,fontWeight:700}},'Open the official e-paper ›')):null,
    /* this page's stories as clean text: by the page's section and edition (Eenadu doesn't say where articles sit) */
    onPage?(()=>{const sp=storiesForPage(ed,cur,pages[cur]);const no=pages[cur]?+pages[cur].no:cur+1;
      return h('div',{onTouchStart:stop,onClick:stop,style:{position:'absolute',inset:0,background:T.bg,display:'flex',flexDirection:'column',animation:'insta-news-fade .18s ease'}},
        h('div',{style:{display:'flex',alignItems:'center',padding:'calc(8px + env(safe-area-inset-top)) 12px 8px 16px',borderBottom:'1px solid '+T.hair}},
          h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:17,fontWeight:800}},'Page '+no+' as text'),
            h('div',{style:Object.assign({fontSize:12.5,color:T.sub,marginTop:1},ellip)},sp.title+' · '+EDS[ed].name)),
          rb('Close',Icons.x(18),()=>setOnPage(false))),
        h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'6px 16px calc(20px + env(safe-area-inset-bottom))'}},
          sp.exact?null:h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,padding:'8px 2px 4px'}},'Eenadu doesn’t say which stories are on this page, so these are today’s print stories of your edition.'),
          sp.list.length?sp.list.map((x,i)=>h('button',{key:x.id,onClick:()=>{vib(5);setStory(x)},className:'act98',style:{display:'block',width:'100%',textAlign:'left',padding:'12px 2px',borderTop:i?'1px solid '+T.hair:'none',color:T.fg}},
              h('span',{style:Object.assign({fontFamily:fontFor(x.title),fontSize:16,fontWeight:700,lineHeight:1.45},clamp2)},x.title),
              h('span',{style:Object.assign({display:'block',fontSize:12,color:T.sub,marginTop:3},ellip)},[x.topic,x.front?'Front page':x.print?'In print':'',readMap[x.id]?'Read ✓':''].filter(Boolean).join(' · '))))
            :h('div',{style:{fontSize:14,color:T.sub,padding:'30px 4px',textAlign:'center'}},'Today’s stories haven’t loaded yet. Pull Newspaper to refresh.')))})():null,
    story?h(StorySheet,{T,s:story,ctx:ctx||{},z:1180,onClose:()=>setStory(null)}):null,
    /* all pages */
    grid?h('div',{onTouchStart:stop,onClick:stop,style:{position:'absolute',inset:0,background:T.bg,display:'flex',flexDirection:'column',animation:'insta-news-fade .18s ease'}},
      h('div',{style:{display:'flex',alignItems:'center',padding:'calc(8px + env(safe-area-inset-top)) 12px 8px 16px',borderBottom:'1px solid '+T.hair}},
        h('div',{style:{flex:1,fontSize:17,fontWeight:800}},'All pages',h('span',{style:{fontSize:13,color:T.sub,fontWeight:600,marginLeft:8}},n+' · '+EDS[ed].name)),
        rb('Close',Icons.x(18),()=>setGrid(false))),
      h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'14px 14px calc(20px + env(safe-area-inset-bottom))',display:'grid',gridTemplateColumns:'repeat('+(vp.w>=700?5:3)+', minmax(0,1fr))',gap:'14px 12px',alignContent:'start'}},
        pages.map((x,i)=>{const on=sheetOf(cur).indexOf(i)>-1;return h('button',{key:x.no,onClick:()=>{vib(5);setGrid(false);goTo(i)},'aria-label':'Page '+(+x.no),style:{textAlign:'center',color:on?T.accent:T.sub,fontSize:12,fontWeight:750}},
          h('img',{src:x.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',style:{width:'100%',aspectRatio:String(aspect),objectFit:'cover',display:'block',borderRadius:4,background:'#fff',boxShadow:'0 2px 10px rgba(0,0,0,.18)',outline:on?'3px solid '+T.accent:'none',outlineOffset:2,marginBottom:5}}),+x.no)}))):null),document.body);
}

function Paper({T,ed,setEd,ctx}){
  const st=useStore();const p=st.paper[ed]||{};
  const ref=useRef(null);const hgt=useFill(ref,92);const [pg,setPg]=useState(0);
  useEffect(()=>{loadPaper(ed).then(()=>prepareEdition(ed));setPg(0);if(ref.current)ref.current.scrollLeft=0},[ed]);
  const go=i=>{const el=ref.current;if(el)el.scrollTo({left:i*el.clientWidth,behavior:'smooth'})};
  const [rd,setRd]=useState(null);
  const pages=p.pages||[];
  return h('div',{style:{padding:'0 16px'}},
    h('div',{style:{display:'flex',gap:10,alignItems:'center',marginBottom:10}},
      h('div',{style:{flex:1}},h(Seg,{T,small:true,items:[['hyd','Greater Hyderabad'],['ap','Andhra Pradesh']],value:ed,onPick:setEd}))),
    h(SigninBar,{T,k:'ee',readUrl:eenaduEditionUrl(ed,p.date),label:EDS[ed].name+(p.date?' · '+p.date:'')}),
    h('div',{ref,onScroll:e=>{const el=e.currentTarget;const k=Math.round(el.scrollLeft/el.clientWidth);if(k!==pg)setPg(k)},className:'sy',
      style:{height:hgt-188,display:'flex',overflowX:'auto',scrollSnapType:'x mandatory',WebkitOverflowScrolling:'touch',borderRadius:R(12),background:T.card}},
      p.loading&&!pages.length?h('div',{style:{margin:'auto',color:T.sub,fontSize:14}},'Opening today’s paper…'):
      p.err?h('div',{style:{margin:'auto',color:T.sub,fontSize:14,padding:20,textAlign:'center'}},p.err):
      pages.map((x,i)=>h('div',{key:x.no,style:{flex:'0 0 100%',scrollSnapAlign:'center',display:'flex',alignItems:'center',justifyContent:'center',padding:6,boxSizing:'border-box'}},
        Math.abs(i-pg)<=1?h('img',{src:x.img,alt:'Page '+x.no,referrerPolicy:'no-referrer',onClick:()=>{vib(5);setRd(i)},
          style:{maxWidth:'100%',maxHeight:'100%',objectFit:'contain',borderRadius:4,boxShadow:'0 4px 18px rgba(0,0,0,.3)',background:'#fff',cursor:'zoom-in'}}):null))),
    pages.length?h('div',{style:{display:'flex',gap:8,overflowX:'auto',padding:'10px 0 2px'},className:'sy'},
      pages.map((x,i)=>h('button',{key:x.no,onClick:()=>go(i),style:{flexShrink:0,textAlign:'center',fontSize:10,fontWeight:700,color:i===pg?T.accent:T.sub}},
        h('img',{src:x.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',style:{width:40,height:62,objectFit:'cover',display:'block',borderRadius:3,marginBottom:3,border:'2px solid '+(i===pg?T.accent:'transparent'),opacity:i===pg?1:.75}}),+x.no))):null,
    h('div',{style:{fontSize:11.5,color:T.sub,textAlign:'center',marginTop:6}},pages.length?'Page '+(pages[pg]?+pages[pg].no:1)+' of '+pages.length+' · '+(p.date||'')+' · tap a page to zoom and read':''),
    rd!=null&&pages.length?h(PaperReader,{T,ed,p,start:rd,ctx,onClose:i=>{setRd(null);if(i!=null&&i!==pg)requestAnimationFrame(()=>{const el=ref.current;if(el)el.scrollLeft=i*el.clientWidth})}}):null);
}

/* ============================== Your papers (Topics tab) ============================== */
function Topics({T,st,prefs,setPrefs}){
  const pool=useMemo(()=>everyStory(st).filter(s=>prefs.papers[pk(s)]),[st.v,prefs.papers]);
  const counts=useMemo(()=>{const c={};pool.forEach(s=>s.topics.forEach(t=>{c[t]=(c[t]||0)+1}));return c},[pool]);
  const sel=prefs.topics;
  const toggle=t=>{vib(4);const cur=sel&&sel.length?sel.slice():[];const i=cur.indexOf(t);if(i>-1)cur.splice(i,1);else cur.push(t);setPrefs({topics:cur.length?cur:null})};
  const sec=(l,right)=>h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:11.5,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:.6,margin:'18px 0 8px'}},l,right||null);
  const feat=(t,kind)=>h('span',{key:t,style:{fontSize:10.5,fontWeight:700,padding:'3px 7px',borderRadius:6,
    background:kind==='ok'?'rgba(48,209,88,.13)':kind==='lock'?'rgba(255,159,10,.15)':A(T.fg,.06),color:kind==='ok'?'#1d8a3c':kind==='lock'?'#a35a00':T.sub}},t);
  const INFO={ee:[['Full stories free','ok'],['Front page + trending','ok'],['Page images','ok']],
    th:[['Headlines + summaries free','ok'],['Full stories on its site','ok'],['E-paper: subscription','lock']],
    bs:[['Headlines + summaries free','ok'],['Some stories premium','lock'],['E-paper: subscription','lock']]};
  const SUB={ee:'Telugu · Greater Hyderabad + Andhra Pradesh',th:'English · latest national and state news',bs:'English · business, economy and markets'};
  const paperCard=k=>{const on=!!prefs.papers[k];const n=listOf(st,k).length;
    return h('div',{key:k,style:{borderRadius:R(16),background:T.card,padding:'11px 13px',marginBottom:9,opacity:on?1:.7}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10}},h(Mark,{k,size:34}),
        h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:15,fontWeight:800}},PAPERS[k].name+(n?' · '+n:'')),h('div',{style:{fontSize:11.5,color:T.sub,marginTop:1}},SUB[k]||(PAPERS[k].lang==='te'?'Telugu':'English')+(PAPERS[k].home?' · '+PAPERS[k].home:'')+(on&&!n?' · arrives with the next update':''))),
        h('button',{onClick:()=>{vib(5);const p=Object.assign({},prefs.papers,{[k]:!on});if(!PAPER_KEYS.some(x=>p[x]))return;setPrefs({papers:p});if(!on)refresh(true)},'aria-label':(on?'Hide ':'Show ')+PAPERS[k].name,
          style:{width:44,height:26,borderRadius:13,background:on?'#30d158':A(T.fg,.18),position:'relative',flexShrink:0}},
          h('span',{style:{position:'absolute',top:3,left:on?21:3,width:20,height:20,borderRadius:10,background:'#fff',transition:'left .2s'}}))),
      !INFO[k]?null:h('div',{style:{display:'flex',gap:5,flexWrap:'wrap',marginTop:9}},INFO[k].map(([t,kind])=>feat(t,kind))))};
  const edCard=k=>{const on=!!(prefs.eds||{})[k];
    return h('button',{key:k,onClick:()=>{vib(4);const n=Object.assign({},prefs.eds,{[k]:!on});if(!n.hyd&&!n.ap)return;setPrefs({eds:n})},className:'act98',
      style:{flex:1,textAlign:'left',borderRadius:R(14),padding:'9px 11px',background:on?A(T.accent,.12):T.card,border:'1.5px solid '+(on?T.accent:'transparent'),color:T.fg,fontSize:13.5,fontWeight:750,
        display:'flex',justifyContent:'space-between',alignItems:'center',gap:6}},EDS[k].name,on?h('span',{style:{color:T.accent,display:'flex'}},Icons.checkCircle(17,true)):null)};
  const radio=(k,l,sub)=>h('button',{key:k,onClick:()=>{vib(4);setPrefs({order:k})},className:'act98',style:{display:'flex',alignItems:'center',width:'100%',padding:'11px 13px',borderTop:k==='trend'?'none':'1px solid '+T.hair,color:T.fg,fontSize:14.5,fontWeight:600,textAlign:'left'}},
    h('span',{style:{flex:1}},l),h('span',{style:{fontSize:12.5,color:T.sub,fontWeight:500,marginRight:10}},sub),
    h('span',{style:{width:19,height:19,borderRadius:10,boxSizing:'border-box',border:prefs.order===k?'6px solid '+T.accent:'2px solid '+T.hair}}));
  return h('div',{style:{padding:'0 16px 10px'}},
    sec('Your papers'),PAPER_KEYS.map(paperCard),
    prefs.papers.ee?h(Fragment,null,sec('Eenadu editions'),h('div',{style:{display:'flex',gap:9}},edCard('hyd'),edCard('ap'))):null,
    sec('Language'),h(Seg,{T,items:[['te','తెలుగు'],['en','English'],['both','Both']],value:prefs.lang,onPick:l=>setPrefs({lang:l})}),
    sec('Your topics',h('span',{style:{textTransform:'none',letterSpacing:0}},h('button',{onClick:()=>setPrefs({topics:null}),style:{color:T.accent,fontWeight:700,fontSize:12.5}},'Clear'))),
    h('div',{style:{fontSize:12.5,color:T.sub,margin:'-2px 0 9px',lineHeight:1.45}},sel&&sel.length?'Your topics show as chips above the shorts: tap one to read only that.':'Pick topics to keep. They show as chips above the shorts; none picked shows everything.'),
    h('div',{style:{display:'flex',flexWrap:'wrap',gap:7}},
      TOPICS.filter(t=>counts[t]).map(t=>{const on=!!(sel&&sel.indexOf(t)>-1);const c=TOPIC_COL[t]||T.accent;
        return h('button',{key:t,onClick:()=>toggle(t),className:'act95',style:{display:'flex',alignItems:'center',gap:6,padding:'7px 10px',borderRadius:R(10),fontSize:13,fontWeight:650,
          background:on?A(c,.18):T.card,color:on?T.fg:A(T.fg,.75),border:'1px solid '+(on?A(c,.55):'transparent')}},
          h('span',{style:{width:7,height:7,borderRadius:4,background:c}}),t,h('span',{style:{fontSize:11,fontWeight:800,color:T.sub}},counts[t]))})),
    sec('Order shorts by'),
    h('div',{style:{background:T.card,borderRadius:R(14),overflow:'hidden'}},radio('trend','Most covered','papers + front page + trending'),radio('paper','Paper first','front pages, then print'),radio('latest','Latest','newest first')),
    h('div',{style:{fontSize:12,color:T.sub,lineHeight:1.5,marginTop:14}},'Shorts refresh when you open this tab (at most every 40 minutes). Headlines and summaries are each paper’s own; translations are free machine translations.'));
}

/* ============================== the screen ============================== */
function NewsScreen({T,S,ctx}){
  const st=useStore();const [prefs,setPrefs]=usePrefs();
  useEffect(()=>{markSeen();return markSeen},[]);
  const [tab,setTab]=useState(()=>{try{return sessionStorage.getItem('insta_news_tab')||'shorts'}catch(x){return'shorts'}});
  const [quick,setQuickS]=useState(()=>{try{return sessionStorage.getItem('insta_news_quick')||null}catch(x){return null}});
  const [open,setOpenS]=useState(null),[story,setStory]=useState(null),[cmp,setCmp]=useState(null),[ed,setEd]=useState(()=>{try{const v=sessionStorage.getItem('insta_news_ed');sessionStorage.removeItem('insta_news_ed');return v==='ap'?'ap':'hyd'}catch(x){return'hyd'}});
  const pickTab=t=>{setTab(t);try{sessionStorage.setItem('insta_news_tab',t)}catch(x){}};
  const setQuick=q=>{setQuickS(q);try{if(q)sessionStorage.setItem('insta_news_quick',q);else sessionStorage.removeItem('insta_news_quick')}catch(x){}};
  useEffect(()=>{refresh(false)},[]);
  useEffect(()=>{const f=()=>{pickTab('shorts');const el=document.querySelector('[data-news-scroll]');if(el)el.scrollTo({top:0,behavior:'smooth'})};
    window.addEventListener('insta-news-top',f);return()=>window.removeEventListener('insta-news-top',f)},[]);
  const list=useMemo(()=>entriesFor(st,prefs,quick).slice(0,MAX_SHORTS),[st.v,prefs,quick]);
  /* the chips: your topics, or else the day's biggest ones in this paper */
  const chipItems=useMemo(()=>{const base=entriesFor(st,prefs,null);const c={};base.forEach(e=>e.s.topics.forEach(t=>{c[t]=(c[t]||0)+1}));
    const picked=prefs.topics&&prefs.topics.length?prefs.topics:TOPICS.filter(t=>c[t]).slice(0,9);
    const items=picked.filter(t=>c[t]).map(t=>[t,c[t]]);if(quick&&!items.some(x=>x[0]===quick))items.unshift([quick,c[quick]||0]);return items},[st.v,prefs,quick]);
  const counts=useMemo(()=>({all:allEntries(st,prefs,null).length,...PAPER_KEYS.reduce((o,k)=>{o[k]=k==='ee'?visible(st.stories||[],prefs).length:listOf(st,k).length;return o},{})}),[st.v,prefs]);
  const ago=st.at?Math.round((Date.now()-st.at)/MIN):null;
  const pp=(k,label,n)=>{const on=prefs.paper===k;
    return h('button',{key:k,onClick:()=>{vib(5);setPrefs({paper:k})},className:'act95',style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'5px 10px 5px 5px',borderRadius:20,fontSize:12.5,fontWeight:750,whiteSpace:'nowrap',
      background:on?(isDarkTheme(T.id)?A(T.fg,.14):'#fff'):A(T.fg,.05),border:'1.5px solid '+(on?T.accent:'transparent'),color:T.fg,boxShadow:on&&!isDarkTheme(T.id)?'0 2px 8px rgba(0,0,0,.08)':'none'}},
      k==='all'?h('span',{style:{width:20,height:20,borderRadius:6,background:'linear-gradient(135deg,#4f5bd5,#8b5cf6)',color:'#fff',fontSize:9,fontWeight:800,display:'inline-flex',alignItems:'center',justifyContent:'center'}},'All'):h(Mark,{k,size:20}),
      label,n?h('span',{style:{fontSize:10.5,fontWeight:800,color:T.sub}},n):null)};
  const switcher=h('div',{className:'sy',style:{display:'flex',gap:7,overflowX:'auto',padding:'0 16px 9px',scrollbarWidth:'none'}},
    pp('all','All papers',counts.all),PAPER_KEYS.filter(k=>prefs.papers[k]&&(counts[k]||PAPER_KEYS.indexOf(k)<3||prefs.paper===k)).map(k=>pp(k,PAPERS[k].name,counts[k])));
  const head=h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'0 16px 9px'}},
    h('div',{style:{flex:1}},h(Seg,{T,small:true,value:tab,onPick:pickTab,items:[['shorts','Shorts'],['big','Big today'],['paper','Paper'],['topics','Topics']]})),
    h('button',{onClick:()=>{vib(6);refresh(true)},'aria-label':'Refresh','title':st.at?'Updated '+(ago<1?'just now':ago+' min ago'):'Refresh',className:'act90',
      style:{width:36,height:36,borderRadius:18,background:T.card,color:T.fg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,animation:st.loading?'insta-news-spin 1s linear infinite':'none'}},Icons.refresh(17)));
  const empty=!everyStory(st).length;
  const status=st.err&&empty?h('div',{style:{margin:'30px 20px',textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.5}},st.err,
      h('div',null,h('button',{onClick:()=>refresh(true),style:{marginTop:12,color:T.accent,fontWeight:700}},'Try again')))
    :empty?h('div',{style:{margin:'40px 20px',textAlign:'center',color:T.sub,fontSize:14}},st.note||'Fetching today’s papers…'):null;
  const openCompare=e=>{vib(5);setCmp(e)};
  const onPaper=s=>{if(pk(s)==='ee'){setEd(s.eds&&s.eds[0]||(s.state==='ap'?'ap':'hyd'));pickTab('paper')}else{setPrefs({paper:pk(s)});pickTab('paper')}};
  const chips=tab==='shorts'||tab==='big'?h(QuickChips,{T,items:chipItems,value:quick,onPick:setQuick,onEdit:()=>pickTab('topics')}):null;
  let body;
  if(tab==='topics')body=h(Topics,{T,st,prefs,setPrefs});
  else if(tab==='paper')body=prefs.paper!=='all'&&prefs.paper!=='ee'?h(EPaperLink,{T,k:prefs.paper,ctx}):h(Paper,{T,ed,setEd,ctx});
  else if(status)body=status;
  else if(tab==='big')body=h(BigToday,{T,list,open,setOpen:setOpenS,onOpen:setStory,onCompare:openCompare,all:prefs.paper==='all'});
  else body=h('div',{style:{padding:'0 10px'}},h(Shorts,{T,list,prefs,setPrefs,ctx,onOpen:setStory,onCompare:openCompare,onPaper}));
  return h(Fragment,null,
    switcher,head,chips,
    st.note&&!empty&&tab!=='topics'&&tab!=='paper'?h('div',{style:{fontSize:11.5,color:T.sub,padding:'0 18px 6px'}},st.note):null,
    body,
    cmp?h(Compare,{T,S,e:cmp,prefs,onClose:()=>setCmp(null),onOpen:s=>setStory(s)}):null,
    story?h(StorySheet,{T,s:story,ctx,onClose:()=>setStory(null)}):null);
}
/* The Hindu and Business Standard keep their e-papers for subscribers */
function EPaperLink({T,k,ctx}){
  if(!PAPERS[k].epaper)return h('div',{style:{margin:'10px 16px',borderRadius:R(18),background:T.card,padding:'20px 18px',textAlign:'center'}},
    h('div',{style:{display:'flex',justifyContent:'center'}},h(Mark,{k,size:44})),h('div',{style:{fontSize:17,fontWeight:800,margin:'12px 0 14px'}},PAPERS[k].name),
    h('button',{onClick:()=>openOutside('https://www.'+PAPERS[k].site.replace('timesofindia.indiatimes','timesofindia').replace('economictimes.indiatimes','economictimes')),className:'act95',style:{minHeight:44,padding:'0 18px',borderRadius:R(12),background:T.accent,color:T.onAccent||'#fff',fontWeight:750,fontSize:14.5}},'Open its website ›'));
  return h('div',{style:{margin:'10px 16px',borderRadius:R(18),background:T.card,padding:'20px 18px',textAlign:'center'}},
    h('div',{style:{display:'flex',justifyContent:'center'}},h(Mark,{k,size:44})),
    h('div',{style:{fontSize:17,fontWeight:800,marginTop:12}},PAPERS[k].name+' e-paper'),
    h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5,marginTop:6,marginBottom:14}},'Its pages are for subscribers. Sign in with your own account to read them; the shorts here use its free headlines and summaries.'),
    h(SigninBar,{T,k,readUrl:PAPERS[k].epaper,label:PAPERS[k].name}));
}

/* ============================== ready before you read ==============================
   While the app is open (once every few hours), the full text of the top 25 stories of each paper you read and
   today's e-paper of your edition (every page, the medium and the high-resolution picture) are saved on the phone in
   Cache Storage (insta-day-<date>; sw.js serves the pictures from it). Older days are deleted. So stories and the paper
   reader open at once next time, offline too. */
const dayCache=()=>'insta-day-'+istDateStr(0).split('/').reverse().join('-');
async function pool2(items,n,fn){const q=items.slice();await Promise.all(Array.from({length:n},async()=>{while(q.length){const x=q.shift();try{await fn(x)}catch(e){}}}))}
let prepping={};
async function prepareEdition(ed){
  if(prepping[ed]||!window.caches)return;const key=dayCache();
  const ready=lsGet('insta_news_ready',{});if(ready[ed]===key)return;
  prepping[ed]=true;
  try{
    await loadPaper(ed);
    const pg=((store.st.paper||{})[ed]||{}).pages||[];if(!pg.length)return;
    const c=await caches.open(key);const urls=[];pg.forEach(x=>{if(x.img)urls.push(x.img)});
    let done=0;const tell=()=>set({prep:Object.assign({},store.st.prep,{[ed]:{done:Math.round(done/urls.length*pg.length),total:pg.length}})});tell();
    await pool2(urls,2,async u=>{try{if(!(await c.match(u))){const r=await fetch(u,{mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer'});if(r&&(r.ok||r.type==='opaque'))await c.put(u,r)}}finally{done++;if(done%3===0||done===urls.length)tell()}});
    const r2=lsGet('insta_news_ready',{});r2[ed]=key;lsSet('insta_news_ready',r2);tell();
  }finally{prepping[ed]=false}
}
let prepStories=0;
async function prepareToday(){
  if(!window.caches||Date.now()-prepStories<3*HOUR)return;prepStories=Date.now();
  try{const key=dayCache();const ks=await caches.keys();await Promise.all(ks.filter(k=>k.startsWith('insta-day-')&&k!==key).map(k=>caches.delete(k)))}catch(e){}
  const p=prefsNow();const seenIds={},todo=[];
  PAPER_KEYS.filter(k=>p.papers[k]).forEach(k=>entriesFor(store.st,Object.assign({},p,{paper:k,order:'trend'})).filter(e=>!e.s.gn).slice(0,MORE_KEYS.indexOf(k)>-1?4:25).forEach(e=>{if(!seenIds[e.s.id]){seenIds[e.s.id]=1;todo.push(e.s)}}));
  await pool2(todo,2,async x=>{if(!artCache[x.id])await getArticle(x)});
  await prepareEdition(lsGet('insta_news_wed','hyd')==='ap'?'ap':'hyd');
}
const readyLabel=(st,ed)=>{const pr=(st.prep||{})[ed];if(pr&&pr.done<pr.total)return'Saving for offline '+pr.done+'/'+pr.total;
  return lsGet('insta_news_ready',{})[ed]===dayCache()?'Saved on this phone ✓':''};

/* ============================== Home widget ============================== */
/* Home widgets: E-paper and Top stories (below, after the helpers they share). */
const SEEN_KEY='insta_news_seen_v1',READ_KEY='insta_news_read_v1';
/* stories you opened (from the widget, or their full story): the widget leaves them out. Kept 4 days. */
let readMap=lsGet(READ_KEY,{});
function markRead(ids){const now=Date.now();let ch=false;(ids||[]).forEach(id=>{if(id!=null&&!readMap[id]){readMap[id]=now;ch=true}});if(!ch)return;
  Object.keys(readMap).forEach(k=>{if(now-readMap[k]>4*24*HOUR)delete readMap[k]});lsSet(READ_KEY,readMap);set({})}
const isReadE=e=>!!(readMap[e.s.id]||(e.c&&e.c.members.some(m=>readMap[m.id])));
function markSeen(){const st=store.st;const ids=everyStory(st).map(s=>String(s.id));if(ids.length)lsSet(SEEN_KEY,{at:Date.now(),ids})}
const ageLabel=s=>{if(s.ts){const m=Math.max(1,Math.round((Date.now()-s.ts)/MIN));return m<60?m+'m':m<1440?Math.round(m/60)+'h':Math.round(m/1440)+'d'}
  return s.front?'Front page':s.print?'In print':s.time||''};
function widgetPicks(st,p,n,paper){
  const all=entriesFor(st,Object.assign({},p,{paper:paper||'all',order:'trend'})).filter(e=>!isReadE(e));
  const per={},out=[],rest=[];
  for(const e of all){if(out.length>=n)break;const t=e.s.topic||'';if((per[t]||0)<2){per[t]=(per[t]||0)+1;out.push(e)}else rest.push(e)}
  return out.concat(rest).slice(0,n);
}
const W_BGS=[['paper','Newsprint','Warm paper tone with a masthead rule'],['ink','Ink blue','A faint blue tint'],['photo','Photo masthead','Today’s lead photo behind the title'],['plain','Plain','The same card as your other widgets']];
function widgetBg(T,k){
  const th=T.id==='sepia'?'sepia':T.id==='black'?'black':isDarkTheme(T.id)?'dark':'light';
  if(k==='paper')return{dark:'#2b2720',black:'#17150f',light:'#f6f0e3',sepia:'#efe3c9'}[th];
  if(k==='ink')return{dark:'#18202c',black:'#0b111b',light:'#eaf0f8',sepia:'#e6e3d8'}[th];
  return T.card;
}
const LANGS=[['te','తె'],['en','EN'],['both','Both']];
const clamp2={display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'};
const ellip={whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'};
/* Two Home widgets (Edit Home adds, moves or removes each):
   - E-paper (kind 'epaper'): today's Eenadu e-paper of your edition, small: front page, date, pages, Hyderabad / Andhra,
     whether it's saved on the phone, Read › (Paper tab on that edition). Large adds the next pages.
   - Top stories (kind 'eenadu'): the day's top stories as a plain list, headline and one quiet line (paper · topic ·
     time). All / Eenadu / Business Std / The Hindu above it (remembered). Eenadu follows తె / EN / Both; the English
     papers stay English. A story you open leaves the list. S · M · L = 2 · 4 · 6 stories. */
const FILTER_KEY='insta_news_wfilter_';
const PAPER_NAME=PAPER_KEYS.reduce((o,k)=>{o[k]=PAPERS[k].name;return o},{});
const ED_KEY='insta_news_wed';
const widgetBox=(T,bg,kids,label)=>h('section',{'aria-label':label,style:{margin:'0 16px 14px',background:bg,borderRadius:R(22),overflow:'hidden',position:'relative',color:T.fg}},kids);
const bgOfW=(T,w)=>widgetBg(T,W_BGS.some(b=>b[0]===(w.cfg||{}).bg)?w.cfg.bg:'paper');
function useNewsBoot(){useEffect(()=>{let t=0;Promise.resolve(refresh(false)).then(()=>{t=setTimeout(prepareToday,4000)});return()=>clearTimeout(t)},[])}

/* Home's minimise button (home-widgets.js) */
const minBtn=style=>window.InstaHomeWidgets?h(window.InstaHomeWidgets.MinBtn,{style}):null;

function EpaperWidget({T,w,ctx}){
  const st=useStore();useNewsBoot();
  const [prefs,setPrefs]=usePrefs();
  const [ed,setEdS]=useState(()=>lsGet(ED_KEY,'hyd')==='ap'?'ap':'hyd');const setEd=k=>{setEdS(k);lsSet(ED_KEY,k)};
  useEffect(()=>{loadPaper(ed);const back=()=>{if(!document.hidden){refresh(false);loadPaper(ed)}};
    document.addEventListener('visibilitychange',back);return()=>document.removeEventListener('visibilitychange',back)},[ed]);
  const p=(st.paper||{})[ed]||{};const pages=p.pages||[];const pg=pages[0];
  const src=useLoaded(pg?[pg.img,pg.thumb].filter(Boolean):[]);
  const size=w.size||'m',bg=bgOfW(T,w),chip=A(T.fg,.07);
  const old=p.date&&dnum(p.date)<dnum(istDateStr(0));
  const saved=readyLabel(st,ed);
  const open=()=>{vib(5);try{sessionStorage.setItem('insta_news_tab','paper');sessionStorage.setItem('insta_news_ed',ed)}catch(e){}
    if(prefs.paper!=='all'&&prefs.paper!=='ee')setPrefs({paper:'all'});ctx.openScope('news')};
  const pic=(wd,hg)=>h('button',{onClick:open,'aria-label':'Open today’s '+EDS[ed].name+' e-paper',className:'act97',
      style:{position:'relative',width:wd,height:hg,flexShrink:0,borderRadius:R(5),overflow:'hidden',background:'#fff',boxShadow:'0 3px 10px rgba(0,0,0,.18)'}},
    src?h('img',{src,alt:'',referrerPolicy:'no-referrer',draggable:false,style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',objectPosition:'top center'}})
      :h('span',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'#999',fontSize:10,padding:4,textAlign:'center'}},p.loading?'…':p.err?'Not now':''));
  const edPick=h('div',{role:'group','aria-label':'Edition',style:{display:'flex',padding:2,borderRadius:R(13),background:chip}},
    [['hyd','Hyderabad'],['ap','Andhra']].map(([k,l])=>h('button',{key:k,'aria-pressed':ed===k,onClick:e=>{e.stopPropagation();vib(4);setEd(k)},
      style:{height:30,padding:'0 11px',borderRadius:R(11),fontSize:12.5,fontWeight:750,background:ed===k?T.fg:'transparent',color:ed===k?T.bg:T.sub}},l)));
  const line2=[p.date||'',pages.length?pages.length+' pages':''].filter(Boolean).join(' · ');
  const status=p.loading&&old?'Looking for today’s paper…':old?(p.why==='notyet'?'Yesterday’s paper · today’s isn’t out yet':p.why==='blocked'?'Yesterday’s paper · couldn’t reach Eenadu today':'Yesterday’s paper · looking for today’s'):saved;
  const retry=old&&!p.loading&&p.why!=='notyet'?h('button',{onClick:e=>{e.stopPropagation();vib(5);loadPaper(ed,true)},className:'act95',style:{marginLeft:6,fontSize:11.5,fontWeight:800,color:T.accent||'#0a84ff'}},'Try again'):null;
  if(size==='s')return widgetBox(T,bg,h('div',{style:{display:'flex',alignItems:'center',paddingRight:14,color:T.fg}},h('button',{onClick:open,className:'act98',style:{display:'flex',alignItems:'center',gap:12,flex:1,minWidth:0,padding:'11px 8px 11px 14px',textAlign:'left',color:T.fg}},
    pic(34,52),h('span',{style:{flex:1,minWidth:0}},h('span',{style:Object.assign({display:'block',fontSize:15,fontWeight:750},ellip)},'Today’s e-paper'),
      h('span',{style:Object.assign({display:'block',fontSize:12,color:T.sub,marginTop:1},ellip)},EDS[ed].name+(line2?' · '+line2:''))),
    h('span',{style:{fontSize:13,fontWeight:750,color:T.accent||'#0a84ff',flexShrink:0}},'Read ›')),minBtn()),'E-paper');
  const big=size==='l';
  return widgetBox(T,bg,h('div',{style:{padding:'13px 14px 13px'}},
    h('div',{style:{display:'flex',gap:13,alignItems:'stretch'}},
      pic(big?92:74,big?144:116),
      h('div',{style:{flex:1,minWidth:0,display:'flex',flexDirection:'column',gap:6}},
        h('div',null,h('div',{style:{display:'flex',alignItems:'center',fontSize:16,fontWeight:800,fontFamily:"'Lora',Georgia,serif"}},h('span',{style:{flex:1,minWidth:0}},'Today’s e-paper'),minBtn({margin:'-12px -8px -12px 0'})),
          h('div',{style:Object.assign({fontSize:12,color:T.sub,marginTop:2},ellip)},EDS[ed].name+(line2?' · '+line2:'')),
          status?h('div',{style:{display:'flex',alignItems:'center',marginTop:2,minWidth:0}},h('span',{style:Object.assign({fontSize:11.5,fontWeight:700,minWidth:0,color:old?'#b45309':/✓/.test(status)?'#2f9e44':T.sub},ellip)},status),retry):null),
        h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:'auto'}},edPick,
          h('button',{onClick:open,className:'act95',style:{marginLeft:'auto',height:34,padding:'0 14px',borderRadius:R(17),background:T.fg,color:T.bg,fontSize:13,fontWeight:800,flexShrink:0}},'Read ›')))),
    big&&pages.length>1?h('div',{style:{display:'flex',gap:7,marginTop:11}},pages.slice(1,7).map(x=>h('button',{key:x.no,onClick:open,'aria-label':'Page '+(+x.no),className:'act95',style:{flex:1,minWidth:0,textAlign:'center',fontSize:10,fontWeight:700,color:T.sub}},
      h('img',{src:x.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',draggable:false,style:{display:'block',width:'100%',aspectRatio:'0.64',objectFit:'cover',objectPosition:'top',borderRadius:R(3),background:'#fff',boxShadow:'0 1px 5px rgba(0,0,0,.14)',marginBottom:2}}),+x.no))):null),'E-paper');
}

function Widget({T,w,ctx}){
  const st=useStore();const [prefs,setPrefs]=usePrefs();useNewsBoot();
  const size=w.size||'l',n=size==='s'?2:size==='m'?4:6,lang=prefs.lang,big=size==='l';
  const papers=PAPER_KEYS.filter(k=>prefs.papers[k]);
  const [flt,setFltS]=useState(()=>{const v=lsGet(FILTER_KEY+w.id,'all');return v==='all'||papers.indexOf(v)>-1?v:'all'});
  const setFlt=k=>{vib(4);setFltS(k);lsSet(FILTER_KEY+w.id,k)};
  const list=useMemo(()=>widgetPicks(st,prefs,n,flt==='all'?'all':flt),[st.v,prefs,n,flt]);
  const seen=useMemo(()=>{const v=lsGet(SEEN_KEY,null);return v&&v.ids?{at:v.at,ids:new Set(v.ids)}:null},[st.v]);
  const newCount=useMemo(()=>seen?entriesFor(st,Object.assign({},prefs,{paper:'all'})).filter(e=>!seen.ids.has(String(e.s.id))).length:null,[st.v,prefs,seen]);
  useEffect(()=>{list.forEach(e=>{if(isTe(e.s)&&texts(e.s,lang,'').need)wantEn(e.s,e.s.desc)})},[list.map(e=>e.s.id).join(),lang]);
  const bgK=W_BGS.some(b=>b[0]===(w.cfg||{}).bg)?w.cfg.bg:'paper',bg=bgK==='photo'?T.card:widgetBg(T,bgK);
  const line=A(T.fg,.1),chip=A(T.fg,.07),serif=bgK==='paper'?"'Lora',Georgia,serif":undefined;
  const openNews=(k,e)=>{if(e)markRead([e.s.id].concat(e.c?e.c.members.map(m=>m.id):[]));vib(5);
    try{sessionStorage.setItem('insta_news_tab','shorts');sessionStorage.removeItem('insta_news_quick')}catch(x){}
    if(prefs.paper!==k)setPrefs({paper:k});if(e)openStory(e.s.id);ctx.openScope('news')};
  const date=new Date().toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});
  const sub=[date,newCount?(newCount>30?'30+':newCount)+' new':newCount===0?'All caught up':''].filter(Boolean).join(' · ');
  const txOf=e=>isTe(e.s)?texts(e.s,lang,''):{big:e.s.title};
  const head=h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'13px 14px 0'}},
    h('button',{onClick:()=>openNews(flt,null),className:'act98',style:{flex:1,minWidth:0,textAlign:'left',color:T.fg}},
      h('span',{style:{display:'block',fontSize:15,fontWeight:800,fontFamily:serif}},'Top stories'),
      h('span',{style:Object.assign({display:'block',fontSize:11.5,color:T.sub,marginTop:1},ellip)},sub)),
    big&&(flt==='all'||flt==='ee')?h('div',{role:'group','aria-label':'Eenadu headline language',style:{display:'flex',padding:2,borderRadius:R(14),flexShrink:0,background:chip}},
      [['te','తె'],['en','EN']].map(([k,l])=>{const on=lang===k||(lang==='both'&&k==='te');return h('button',{key:k,'aria-pressed':on,onClick:()=>{vib(4);setPrefs({lang:k})},
        style:{height:26,padding:'0 9px',borderRadius:R(12),fontSize:k==='te'?12.5:11.5,fontWeight:750,fontFamily:k==='te'?TE_FONT:undefined,background:on?T.fg:'transparent',color:on?T.bg:T.sub}},l)})):null,minBtn());
  const filters=papers.length>1?h('div',{role:'tablist','aria-label':'Paper',className:'sy',style:{display:'flex',gap:6,overflowX:'auto',padding:'10px 14px 2px',scrollbarWidth:'none'}},
    [['all','All']].concat(papers.map(k=>[k,k==='bs'?'Business Std':PAPER_NAME[k]])).map(([k,l])=>{const on=flt===k;
      return h('button',{key:k,role:'tab','aria-selected':on,onClick:()=>setFlt(k),className:'act95',style:{flexShrink:0,height:30,padding:'0 12px',borderRadius:R(15),fontSize:12.5,fontWeight:700,whiteSpace:'nowrap',
        background:on?T.fg:chip,color:on?T.bg:T.fg}},l)})):null;
  const rows=list.length?list.map((e,i)=>{const s=e.s,tx=txOf(e);
      const meta=[e.c&&e.c.papers.length>1?e.c.papers.length+' papers':PAPER_NAME[pk(s)],s.topic,ageLabel(s)].filter(Boolean).join(' · ');
      return h('button',{key:s.id,onClick:()=>openNews(flt==='all'?pk(s):flt,e),className:'act98',style:{display:'block',width:'100%',textAlign:'left',padding:'10px 0',borderTop:i?'1px solid '+line:'none',color:T.fg}},
        h('span',{style:Object.assign({fontFamily:fontFor(tx.big),fontSize:size==='s'?14.5:15,fontWeight:700,lineHeight:hasTelugu(tx.big)?1.45:1.3,color:T.fg},clamp2)},tx.big),
        h('span',{style:Object.assign({display:'block',fontSize:11.5,color:T.sub,marginTop:3},ellip)},meta))})
    :[h('div',{key:'e',style:{padding:'14px 0',fontSize:13,color:T.sub}},st.err&&!(st.stories||[]).length?'Couldn’t load today’s papers.':(st.stories||[]).length?'You’ve read the top stories here ✓':'Fetching today’s papers…')];
  return widgetBox(T,bg,h(Fragment,null,head,filters,
    h('div',{style:{padding:'4px 14px '+(big?'4px':'10px')}},rows),
    big?h('button',{onClick:()=>openNews(flt,null),className:'act97',style:{display:'block',width:'calc(100% - 28px)',margin:'2px 14px 12px',height:38,borderRadius:R(12),background:chip,color:T.fg,fontSize:13,fontWeight:750}},'All stories ›'):null),'Top stories');
}

try{if(!document.getElementById('insta-news-css')){const st=document.createElement('style');st.id='insta-news-css';
  st.textContent='@keyframes insta-news-spin{to{transform:rotate(360deg)}}@keyframes insta-news-in{from{transform:translateX(28px);opacity:.4}to{transform:none;opacity:1}}@keyframes insta-news-fade{from{opacity:0}to{opacity:1}}';document.head.appendChild(st);
  /* one Telugu face everywhere (phones fall back to their own until it arrives) */
  const ln=document.createElement('link');ln.rel='stylesheet';ln.href='https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;700;800&display=swap';document.head.appendChild(ln)}}catch(e){}
window.InstaNews={NewsScreen,Widget,EpaperWidget,W_BGS,refresh,topStories,openStory,useStore,
  /* the pieces front-page.js builds the Front Page widget from */
  _kit:{usePrefs,prefsNow,useNewsBoot,useBackClose,entriesFor,clusters,getArticle,wantEn,enOf,bigImg,ageLabel,hasTelugu,fontFor,markRead,now:()=>store.st,isRead:id=>!!readMap[id],readIds:()=>new Set(Object.keys(readMap)),pk,PAPERS,PAPER_KEYS,listOf,isTe,TOPIC_COL,Img,StorySheet,Compare},
  _st:()=>store.st,_parse:parseList,_article:parseArticle,_papers:PAPERS,_rss:parseRss,_finishEn:finishEn,_more:moreFrom,_moreKeys:MORE_KEYS,_gnUrl:gnUrl,_clusters:clusters,_set:set,_entries:entriesFor,_finish:finish,_absorb:absorb,_pages:PAGES};
})();
