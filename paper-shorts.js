/* Evolve — Newspaper (Paper Shorts)
   The day's Eenadu as Inshorts-style shorts, on its own tab (the newspaper icon in the bottom bar).
   Where the news comes from
   - eenadu.net section pages (Telangana, Hyderabad, Andhra Pradesh, India, World, Sports, Cinema, Business…): every story's
     headline, photo and Eenadu's own one-paragraph summary. The full article is read from its page when you open it.
   - Which stories were printed: a story link carries a desk code; codes ending in 99 are the print edition's
     (18xx Telangana / Greater Hyderabad, 17xx Andhra Pradesh, others national pages in both editions).
   - How big a story is: printed or not, its place on eenadu.net's home page, Eenadu's own trending list (#1–#10)
     and the breaking-news list. These make the 🔥 score; "What's big today" shows each part as a coloured bar.
   - The paper itself: epaper.eenadu.net's page list (small page images — Eenadu keeps the full pages to its own site).
   - English: free Google Translate of the headline and summary (cached on this device).
   Everything is fetched through the feed proxy (Settings → Behavior → Feed proxy) or the public proxy pool.
   Screens: Shorts (swipe up for the next) · Big today · Paper · Topics.
   Also exports a Home widget (home-widgets.js kind 'eenadu').
   Loaded before app.js; app.js globals (h, Icons, skR, hexA, isDarkTheme, vibrate, fetchRawAcross, googleTranslate) are used at call time. */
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
const FIRST=6; // pages loaded before the first shorts show (home, trending, breaking, Telangana, Hyderabad, AP)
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

/* ============================== store ============================== */
const store={st:Object.assign({stories:[],at:0,loading:false,err:'',note:'',paper:{}},lsGet(KEY,{})),subs:new Set()};
store.st.loading=false;store.st.note='';
const set=p=>{store.st=Object.assign({},store.st,p);store.subs.forEach(f=>{try{f()}catch(e){}})};
function useStore(){const [,tick]=useState(0);useEffect(()=>{const f=()=>tick(x=>x+1);store.subs.add(f);return()=>{store.subs.delete(f)}},[]);return store.st}
const persist=()=>lsSet(KEY,{stories:store.st.stories,at:store.st.at});

async function getPage(path){
  const url=SITE+path;
  if(typeof fetchRawAcross!=='function')throw new Error('fetcher missing');
  return fetchRawAcross(url,t=>t.indexOf('telugu-news/')>-1,20000);
}
/* fold one page's links into the map */
function absorb(map,list,page){
  const [,topic,role]=page;
  list.forEach((it,i)=>{
    let s=map[it.id];
    if(!s){s=map[it.id]=Object.assign({},it,{topics:[],homePos:null,trendRank:null,breaking:'',seenOn:0});delete s.pos}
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
let running=null;
function refresh(force){
  if(running)return running;
  const st=store.st;
  if(!force&&st.stories.length&&Date.now()-st.at<40*MIN)return Promise.resolve();
  set({loading:true,err:'',note:'Fetching today’s Eenadu…'});
  const map={};let done=0,ok=0;
  const one=async page=>{
    try{const html=await getPage(page[0]);absorb(map,parseList(html),page);ok++}catch(e){}
    done++;
    if(done===FIRST&&ok){set({stories:finish(map),note:'Loading more sections…'})}
  };
  running=(async()=>{
    const queue=PAGES.slice();
    const worker=async()=>{while(queue.length){await one(queue.shift())}};
    await Promise.all([worker(),worker(),worker(),worker()]);
    if(ok){set({stories:finish(map),at:Date.now(),loading:false,note:'',err:''});persist()}
    else set({loading:false,note:'',err:'Couldn’t reach eenadu.net. Check your connection, or set your own feed proxy in Settings → Behavior.'});
  })().finally(()=>{running=null});
  return running;
}

/* ---------- article page (summary when a list had none, and the full story) ---------- */
const artCache={};
async function getArticle(s){
  if(artCache[s.id])return artCache[s.id];
  const html=await fetchRawAcross(s.url,t=>t.indexOf('og:title')>-1,20000);
  const meta=k=>unent((html.match(new RegExp('<meta property="og:'+k+'" content="([^"]*)"'))||[])[1]||'');
  const paras=[];const re=/<p[^>]*>([\s\S]*?)<\/p>/gi;let m;
  while((m=re.exec(html))){const t=clean(m[1]);if(t.length>30&&!/^గమనిక|For digital advertisements|Contact\s*:/i.test(t))paras.push(t)}
  const a={desc:meta('description'),img:meta('image'),paras};
  artCache[s.id]=a;return a;
}

/* ---------- English (free Google Translate, cached) ---------- */
const enCache=lsGet(EN_KEY,{});const enWait={};
function enOf(s){return enCache[s.id]||null}
function wantEn(s,summary){
  if(enCache[s.id]||enWait[s.id]||typeof googleTranslate!=='function')return;
  enWait[s.id]=googleTranslate(s.title+'\n\n'+(summary||''),'English').then(t=>{
    const i=t.indexOf('\n\n');enCache[s.id]={t:(i>-1?t.slice(0,i):t).trim(),s:(i>-1?t.slice(i+2):'').trim(),at:Date.now()};
    const ks=Object.keys(enCache);if(ks.length>400){ks.sort((a,b)=>enCache[a].at-enCache[b].at).slice(0,ks.length-400).forEach(k=>delete enCache[k])}
    lsSet(EN_KEY,enCache);set({});
  }).catch(()=>{}).finally(()=>{delete enWait[s.id]});
}

/* ---------- prefs ---------- */
const DEF_PREFS={eds:{hyd:true,ap:true},lang:'both',topics:null,order:'trend'};
function usePrefs(){
  const [p,setP]=useState(()=>Object.assign({},DEF_PREFS,lsGet(PREF_KEY,{})));
  const upd=patch=>setP(o=>{const n=Object.assign({},o,patch);lsSet(PREF_KEY,n);store.subs.forEach(f=>f());return n});
  return[p,upd];
}
const prefsNow=()=>Object.assign({},DEF_PREFS,lsGet(PREF_KEY,{}));
function visible(stories,p){
  const eds=p.eds||{};
  return stories.filter(s=>{
    if(!eds.ap&&(s.state==='ap'||s.sec==='andhra-pradesh'))return false;
    if(!eds.hyd&&(s.state==='tg'||s.sec==='telangana'))return false;
    if(p.topics&&p.topics.length&&!s.topics.some(t=>p.topics.indexOf(t)>-1))return false;
    return true;
  });
}
function ordered(list,order){
  const a=list.slice();
  if(order==='paper')a.sort((x,y)=>(y.front?1:0)-(x.front?1:0)||(x.front&&y.front?(x.frontRank-y.frontRank)||(x.state==='tg'?-1:1):0)||(y.print?1:0)-(x.print?1:0)||(y.score-x.score));
  else if(order==='latest')a.sort((x,y)=>(+y.id)-(+x.id));
  return a;
}
function topStories(n){return ordered(visible(store.st.stories,prefsNow()),'trend').slice(0,n||10)}
function openStory(id){try{sessionStorage.setItem(FOCUS_KEY,String(id))}catch(e){}}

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
function Img({src,style,fallback,tint}){
  const [bad,setBad]=useState(0);
  const srcs=[src,fallback].filter(Boolean);
  const c=tint||'#1f6f5c';
  if(bad>=srcs.length)return h('div',{'aria-hidden':true,style:Object.assign({background:'radial-gradient(120% 90% at 85% 15%,'+A(c,.75)+',transparent 60%),linear-gradient(135deg,#0b1513,'+A(c,.45)+')',position:'relative',overflow:'hidden'},style)},
    h('span',{style:{position:'absolute',right:-10,bottom:-34,fontFamily:TE_FONT,fontWeight:800,fontSize:150,lineHeight:1,color:'rgba(255,255,255,.07)'}},'ఈ'));
  return h('img',{src:srcs[bad],alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:()=>setBad(b=>b+1),style:Object.assign({objectFit:'cover',display:'block'},style)});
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
function StorySheet({T,s,onClose,ctx}){
  const [a,setA]=useState(artCache[s.id]||null),[err,setErr]=useState('');
  const [en,setEn]=useState(null),[busy,setBusy]=useState(false);
  useEffect(()=>{if(!a)getArticle(s).then(setA).catch(()=>setErr('Couldn’t load the story.'))},[s.id]);
  const toEn=async()=>{if(!a||busy)return;setBusy(true);try{setEn(await googleTranslate(a.paras.join('\n\n'),'English'))}catch(e){ctx.toast&&ctx.toast('Translation failed')}setBusy(false)};
  return h('div',{role:'dialog','aria-label':'Full story',style:{position:'fixed',inset:0,zIndex:80,background:T.bg,display:'flex',flexDirection:'column'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'calc(8px + env(safe-area-inset-top)) 12px 8px',borderBottom:'1px solid '+T.hair}},
      h('button',{onClick:onClose,'aria-label':'Close',className:'act90',style:{width:36,height:36,borderRadius:18,background:T.card,color:T.fg,display:'flex',alignItems:'center',justifyContent:'center'}},Icons.x(17)),
      h('div',{style:{flex:1,fontSize:13,color:T.sub,fontWeight:600}},'Eenadu · '+edLabel(s)),
      h('button',{onClick:toEn,className:'act95',style:{fontSize:13,fontWeight:700,color:T.accent,padding:'6px 8px'}},busy?'Translating…':en?'Telugu':'English'),
      h('button',{onClick:()=>ctx.openUrl&&ctx.openUrl(s.url),'aria-label':'Open on eenadu.net',className:'act90',style:{color:T.fg,display:'flex',padding:6}},Icons.external(19))),
    h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'0 0 calc(30px + env(safe-area-inset-bottom))'}},
      h(Img,{src:(a&&a.img)||bigImg(s),fallback:s.img,tint:TOPIC_COL[s.topic],style:{width:'100%',height:220}}),
      h('div',{style:{padding:'16px 18px 0'}},
        h(TopicTag,{s}),
        h('h1',{style:te(24,800,{margin:'8px 0 0',color:T.fg})},s.title),
        enOf(s)?h('div',{style:{fontSize:16,fontWeight:600,color:T.sub,marginTop:4}},enOf(s).t):null,
        err?h('p',{style:{color:T.sub,marginTop:16}},err):!a?h('p',{style:{color:T.sub,marginTop:16}},'Loading the story…'):
        en?h('div',{style:{marginTop:14}},en.split(/\n\n+/).map((t,i)=>h('p',{key:i,style:{fontSize:16.5,lineHeight:1.62,color:T.fg,margin:'0 0 12px'}},t))):
        h('div',{style:{marginTop:14}},a.paras.map((t,i)=>h('p',{key:i,style:te(17,i===0&&t.length<140?650:400,{lineHeight:1.72,color:T.fg,margin:'0 0 12px'})},t))))));
}

/* ============================== Shorts ============================== */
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
function ShortCard({T,s,i,n,hgt,lang,setLang,ctx,onOpen,onCompare,onPaper}){
  const [a,setA]=useState(artCache[s.id]||null);
  const summary=s.desc||(a&&(a.desc||a.paras[0]))||'';
  const en=enOf(s);
  useEffect(()=>{if(!s.desc&&!a)getArticle(s).then(setA).catch(()=>{})},[s.id]);
  useEffect(()=>{if(lang!=='te'&&summary!==undefined)wantEn(s,summary)},[s.id,lang,summary]);
  const imgH=Math.round(hgt*0.36);
  const listen=()=>{vib(5);const ok=speak(lang==='en'&&en?en.t+'. '+en.s:s.title+'. '+summary,lang==='en'&&en?'en':'te');if(!ok&&ctx.toast)ctx.toast('Listening isn’t available on this device')};
  const share=()=>{vib(5);try{if(navigator.share)navigator.share({title:s.title,url:s.url}).catch(()=>{});else{navigator.clipboard.writeText(s.url);ctx.toast&&ctx.toast('Link copied')}}catch(e){}};
  const act=(ic,label,fn)=>h('button',{onClick:fn,className:'act90',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:10.5,fontWeight:650,color:T.sub,width:58,padding:'2px 0'}},
    h('span',{style:{color:T.fg,display:'flex'}},ic),label);
  const showTe=lang!=='en',showEn=lang!=='te';
  return h('article',{'data-sid':s.id,style:{height:hgt,scrollSnapAlign:'start',scrollSnapStop:'always',display:'flex',flexDirection:'column',background:T.bg,position:'relative',overflow:'hidden'}},
    h('div',{style:{position:'relative',height:imgH,flexShrink:0}},
      h(Img,{src:bigImg(s),fallback:s.img,tint:TOPIC_COL[s.topic],style:{width:'100%',height:imgH}}),
      h('div',{style:{position:'absolute',inset:0,background:'linear-gradient(180deg,rgba(0,0,0,.45),rgba(0,0,0,0) 34%,rgba(0,0,0,0) 66%,rgba(0,0,0,.55))'}}),
      h('div',{style:{position:'absolute',top:10,left:12,right:12,display:'flex',justifyContent:'space-between',alignItems:'center'}},
        h('span',{style:{fontSize:11.5,fontWeight:800,color:'#fff',background:'rgba(0,0,0,.45)',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',padding:'4px 9px',borderRadius:8}},(i+1)+' / '+n),
        h('div',{style:{display:'flex',background:'rgba(0,0,0,.5)',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)',borderRadius:10,padding:3}},
          [['te','తె'],['en','EN'],['both','Both']].map(([k,l])=>h('button',{key:k,onClick:e=>{e.stopPropagation();vib(4);setLang(k)},
            style:{fontSize:12.5,fontWeight:750,padding:'4px 10px',borderRadius:8,color:lang===k?'#000':'rgba(255,255,255,.8)',background:lang===k?'#fff':'transparent',fontFamily:k==='te'?TE_FONT:undefined}},l)))),
      h('span',{style:{position:'absolute',bottom:10,left:12,fontSize:10.5,fontWeight:800,letterSpacing:.5,textTransform:'uppercase',color:'#fff',background:s.print?'rgba(79,140,255,.85)':'rgba(0,0,0,.55)',padding:'4px 8px',borderRadius:7}},
        edLabel(s)+(s.time?' · '+s.time:''))),
    h('div',{onClick:()=>onOpen(s),style:{flex:1,minHeight:0,padding:'12px 18px 0',overflow:'hidden',cursor:'pointer'}},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}},h(TopicTag,{s}),h(Heat,{s})),
      showTe?h('h2',{style:te(lang==='both'?22.5:24,800,{margin:'8px 0 0',color:T.fg,lineHeight:1.36})},s.title):null,
      showEn?h('div',{style:{fontSize:showTe?16:22,fontWeight:showTe?650:800,color:showTe?A(T.fg,.78):T.fg,lineHeight:1.3,marginTop:showTe?5:8}},en?en.t:h('span',{style:{color:T.sub,fontSize:13}},'Translating…')):null,
      showTe&&summary?h('p',{style:te(15,400,{lineHeight:1.62,color:A(T.fg,.92),margin:'10px 0 0',display:'-webkit-box',WebkitLineClamp:lang==='both'?4:7,WebkitBoxOrient:'vertical',overflow:'hidden'})},summary):null,
      showEn&&en&&en.s?h('p',{style:{fontSize:showTe?13.5:15.5,lineHeight:1.5,color:showTe?T.sub:A(T.fg,.92),margin:showTe?'8px 0 0':'10px 0 0',paddingTop:showTe?8:0,borderTop:showTe?'1px solid '+T.hair:'none',
        display:'-webkit-box',WebkitLineClamp:showTe?4:8,WebkitBoxOrient:'vertical',overflow:'hidden'}},en.s):null,
      !summary&&!a?h('p',{style:{fontSize:13,color:T.sub,marginTop:10}},'Loading summary…'):null),
    h('div',{style:{flexShrink:0,padding:'8px 14px 10px',borderTop:'1px solid '+T.hair,background:T.bg}},
      h('button',{onClick:()=>onOpen(s),className:'act98',style:{display:'flex',justifyContent:'space-between',width:'100%',fontSize:12.5,color:T.sub,padding:'2px 4px 8px'}},
        h('span',null,'Eenadu'+(s.trendRank?' · trending #'+s.trendRank:'')+(s.breaking?' · breaking':'')),h('b',{style:{color:T.accent}},'Full story ›')),
      h('div',{style:{display:'flex',justifyContent:'space-between'}},
        act(Icons.newspaper(19),'Paper',()=>onPaper(s)),act(Icons.chart(19),'Compare',()=>onCompare(s)),act(Icons.headphones(19),'Listen',listen),
        act(Icons.bookmark(19),'Save',()=>{vib(6);ctx.addUrl&&ctx.addUrl(s.url)}),act(Icons.share(19),'Share',share))));
}
function Shorts({T,list,prefs,setPrefs,ctx,onOpen,onCompare,onPaper}){
  const ref=useRef(null);const hgt=useFill(ref,92);
  const [idx,setIdx]=useState(0);
  useEffect(()=>{let id='';try{id=sessionStorage.getItem(FOCUS_KEY)||'';sessionStorage.removeItem(FOCUS_KEY)}catch(e){}
    if(!id||!ref.current)return;const k=list.findIndex(s=>s.id===id);if(k>0)requestAnimationFrame(()=>{if(ref.current)ref.current.scrollTop=k*hgt})},[list.length,hgt]);
  const onScroll=e=>{const k=Math.round(e.currentTarget.scrollTop/hgt);if(k!==idx)setIdx(k)};
  if(!list.length)return h('div',{ref,style:{padding:30,textAlign:'center',color:T.sub,fontSize:14}},'No stories match your topics. Pick more in Topics.');
  return h('div',{ref,onScroll,'data-news-scroll':1,className:'sy',style:{height:hgt,overflowY:'auto',scrollSnapType:'y mandatory',WebkitOverflowScrolling:'touch',overscrollBehavior:'contain',borderRadius:R(18)}},
    list.map((s,i)=>Math.abs(i-idx)<=3?h(ShortCard,{key:s.id,T,s,i,n:list.length,hgt,lang:prefs.lang,setLang:l=>setPrefs({lang:l}),ctx,onOpen,onCompare,onPaper})
      :h('div',{key:s.id,style:{height:hgt,scrollSnapAlign:'start'}})));
}

/* ============================== Big today ============================== */
function BigToday({T,list,open,setOpen,onOpen}){
  const top=list.slice(0,30);
  const dot=(c,l,dash)=>h('span',{style:{display:'flex',alignItems:'center',gap:5}},h('i',{style:{width:10,height:10,borderRadius:3,background:dash?'transparent':c,border:dash?'1px dashed '+c:'none'}}),l);
  const row=(l,v,on)=>h('div',{style:{display:'flex',justifyContent:'space-between',gap:10,fontSize:12.5,padding:'7px 0',borderTop:'1px solid '+T.hair,fontWeight:600}},
    h('span',null,l),h('span',{style:{color:on?T.fg:T.sub,fontWeight:500,textAlign:'right'}},on?h('span',{style:{color:'#30d158',marginRight:5}},'●'):null,v));
  return h('div',{style:{padding:'4px 16px 8px'}},
    h('div',{style:{display:'flex',gap:12,flexWrap:'wrap',fontSize:11,color:T.sub,fontWeight:650,margin:'4px 0 10px'}},
      dot(C_PRINT,'Print / front page'),dot(C_HOME,'eenadu.net home'),dot(C_TREND,'Trending list'),dot(C_BREAK,'Breaking'),dot(T.sub,'Other papers',true)),
    top.map((s,i)=>{const on=open===s.id;
      return h('div',{key:s.id,style:{padding:'10px 0',borderTop:i?'1px solid '+T.hair:'none'}},
        h('button',{onClick:()=>{vib(4);setOpen(on?null:s.id)},className:'act98',style:{display:'flex',gap:10,width:'100%',textAlign:'left',alignItems:'flex-start',color:T.fg}},
          h('span',{style:{width:18,fontSize:15,fontWeight:800,color:T.sub,textAlign:'center',flexShrink:0}},i+1),
          h('span',{style:{flex:1,minWidth:0}},
            h('span',{style:te(15.5,700,{display:'block',color:T.fg,lineHeight:1.38})},s.title),
            h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:2}},(enOf(s)?enOf(s).t+' · ':'')+s.topic),
            h('span',{style:{display:'block',marginTop:7}},h(Bars,{T,s}))),
          h('span',{style:{fontSize:17,fontWeight:800,flexShrink:0,paddingLeft:4}},s.score)),
        on?h('div',{style:{background:T.card,borderRadius:R(14),margin:'10px 0 2px 28px',padding:'2px 12px 6px'}},
          h('div',{style:{fontSize:11,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:.5,padding:'8px 0 4px'}},'How it was covered'),
          row('Greater Hyderabad edition',s.print&&s.eds.indexOf('hyd')>-1?(s.front?'Front page'+(s.frontRank===1?' lead':''):'In today’s paper'):'Not in print',s.print&&s.eds.indexOf('hyd')>-1),
          row('Andhra Pradesh edition',s.print&&s.eds.indexOf('ap')>-1?(s.front?'Front page'+(s.frontRank===1?' lead':''):'In today’s paper'):'Not in print',s.print&&s.eds.indexOf('ap')>-1),
          row('eenadu.net home page',s.homePos!=null?(s.front?'In the editions block':'Story #'+(s.homePos+1)+' from the top'):'Not on the home page',s.homePos!=null),
          row('Eenadu trending',s.trendRank?'#'+s.trendRank+' of 10':'—',!!s.trendRank),
          row('Breaking news',s.breaking?(s.breaking==='•'?'Yes':'At '+s.breaking):'—',!!s.breaking),
          h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:12.5,padding:'7px 0',borderTop:'1px solid '+T.hair,color:T.sub}},
            h('span',null,'Sakshi · Andhra Jyothy · more'),h('span',{style:{border:'1px dashed '+T.sub,borderRadius:6,padding:'1px 7px'}},'Coming next')),
          h('button',{onClick:()=>onOpen(s),className:'act95',style:{fontSize:13,fontWeight:700,color:T.accent,padding:'6px 0 2px'}},'Read the story ›')):null);
    }));
}

/* ============================== Paper (page images) ============================== */
const EDS={hyd:{id:3,name:'Greater Hyderabad'},ap:{id:2,name:'Andhra Pradesh'}};
async function loadPaper(ed){
  const cur=store.st.paper[ed];
  if(cur&&cur.pages&&Date.now()-cur.at<2*HOUR)return;
  set({paper:Object.assign({},store.st.paper,{[ed]:Object.assign({},cur,{loading:true,err:''})})});
  try{
    const isJson=t=>/^\s*\[/.test(t);
    const latest=JSON.parse(await fetchRawAcross('https://epaper.eenadu.net/Login/GetMailEditionPages?type=0&EditionId=0',isJson,20000));
    const row=latest.find(x=>x.editionID===EDS[ed].id)||latest[0];const date=row&&row.Date;
    if(!date)throw new Error('no date');
    const pages=JSON.parse(await fetchRawAcross('https://epaper.eenadu.net/Home/GetAllpages?editionid='+EDS[ed].id+'&editiondate='+encodeURIComponent(date),isJson,20000))
      .map(p=>({no:p.PageNo,img:p.HighResolution,thumb:p.LowResolution}));
    set({paper:Object.assign({},store.st.paper,{[ed]:{pages,date,at:Date.now(),loading:false}})});
  }catch(e){set({paper:Object.assign({},store.st.paper,{[ed]:{loading:false,err:'Couldn’t load the e-paper pages.'}})})}
}
function Paper({T,ed,setEd,ctx}){
  const st=useStore();const p=st.paper[ed]||{};
  const ref=useRef(null);const hgt=useFill(ref,92);const [pg,setPg]=useState(0);
  useEffect(()=>{loadPaper(ed);setPg(0);if(ref.current)ref.current.scrollLeft=0},[ed]);
  const go=i=>{const el=ref.current;if(el)el.scrollTo({left:i*el.clientWidth,behavior:'smooth'})};
  const pages=p.pages||[];
  return h('div',{style:{padding:'0 16px'}},
    h('div',{style:{display:'flex',gap:10,alignItems:'center',marginBottom:10}},
      h('div',{style:{flex:1}},h(Seg,{T,small:true,items:[['hyd','Greater Hyderabad'],['ap','Andhra Pradesh']],value:ed,onPick:setEd})),
      h('button',{onClick:()=>ctx.openUrl&&ctx.openUrl('https://epaper.eenadu.net/Home/Index?date='+encodeURIComponent(p.date||'')+'&eid='+EDS[ed].id),className:'act90','aria-label':'Open on epaper.eenadu.net',
        style:{display:'flex',color:T.fg,background:T.card,borderRadius:R(10),padding:8}},Icons.external(17))),
    h('div',{ref,onScroll:e=>{const el=e.currentTarget;const k=Math.round(el.scrollLeft/el.clientWidth);if(k!==pg)setPg(k)},className:'sy',
      style:{height:hgt-128,display:'flex',overflowX:'auto',scrollSnapType:'x mandatory',WebkitOverflowScrolling:'touch',borderRadius:R(12),background:T.card}},
      p.loading&&!pages.length?h('div',{style:{margin:'auto',color:T.sub,fontSize:14}},'Opening today’s paper…'):
      p.err?h('div',{style:{margin:'auto',color:T.sub,fontSize:14,padding:20,textAlign:'center'}},p.err):
      pages.map((x,i)=>h('div',{key:x.no,style:{flex:'0 0 100%',scrollSnapAlign:'center',display:'flex',alignItems:'center',justifyContent:'center',padding:6,boxSizing:'border-box'}},
        Math.abs(i-pg)<=1?h('img',{src:x.img,alt:'Page '+x.no,referrerPolicy:'no-referrer',style:{maxWidth:'100%',maxHeight:'100%',objectFit:'contain',borderRadius:4,boxShadow:'0 4px 18px rgba(0,0,0,.3)',background:'#fff'}}):null))),
    pages.length?h('div',{style:{display:'flex',gap:8,overflowX:'auto',padding:'10px 0 2px'},className:'sy'},
      pages.map((x,i)=>h('button',{key:x.no,onClick:()=>go(i),style:{flexShrink:0,textAlign:'center',fontSize:10,fontWeight:700,color:i===pg?T.accent:T.sub}},
        h('img',{src:x.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',style:{width:40,height:62,objectFit:'cover',display:'block',borderRadius:3,marginBottom:3,border:'2px solid '+(i===pg?T.accent:'transparent'),opacity:i===pg?1:.75}}),+x.no))):null,
    h('div',{style:{fontSize:11.5,color:T.sub,textAlign:'center',marginTop:6}},pages.length?'Page '+(pages[pg]?+pages[pg].no:1)+' of '+pages.length+' · '+(p.date||'')+' · small page images, as Eenadu shares them':''));
}

/* ============================== Topics ============================== */
function Topics({T,all,prefs,setPrefs}){
  const counts=useMemo(()=>{const c={};all.forEach(s=>s.topics.forEach(t=>{c[t]=(c[t]||0)+1}));return c},[all]);
  const sel=prefs.topics;const isOn=t=>!sel||!sel.length||sel.indexOf(t)>-1;
  const toggle=t=>{vib(4);const cur=sel&&sel.length?sel.slice():TOPICS.filter(x=>counts[x]);const i=cur.indexOf(t);if(i>-1)cur.splice(i,1);else cur.push(t);
    setPrefs({topics:cur.length>=TOPICS.filter(x=>counts[x]).length?null:cur})};
  const sec=(l,right)=>h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:11.5,fontWeight:800,color:T.sub,textTransform:'uppercase',letterSpacing:.6,margin:'18px 0 8px'}},l,right||null);
  const edCard=k=>{const on=!!(prefs.eds||{})[k];
    return h('button',{key:k,onClick:()=>{vib(4);const n=Object.assign({},prefs.eds,{[k]:!on});if(!n.hyd&&!n.ap)return;setPrefs({eds:n})},className:'act98',
      style:{flex:1,textAlign:'left',borderRadius:R(14),padding:'10px 11px',background:on?A(T.accent,.12):T.card,border:'1.5px solid '+(on?T.accent:'transparent'),color:T.fg}},
      h('div',{style:{fontSize:14,fontWeight:750,display:'flex',justifyContent:'space-between',gap:6}},EDS[k].name,on?h('span',{style:{color:T.accent,display:'flex'}},Icons.checkCircle(18,true)):null),
      h('div',{style:{fontSize:11.5,color:T.sub,marginTop:3}},k==='hyd'?'Telangana & Hyderabad print':'Andhra Pradesh print'))};
  const radio=(k,l,sub)=>h('button',{key:k,onClick:()=>{vib(4);setPrefs({order:k})},className:'act98',style:{display:'flex',alignItems:'center',width:'100%',padding:'11px 13px',borderTop:k==='trend'?'none':'1px solid '+T.hair,color:T.fg,fontSize:14.5,fontWeight:600,textAlign:'left'}},
    h('span',{style:{flex:1}},l),h('span',{style:{fontSize:12.5,color:T.sub,fontWeight:500,marginRight:10}},sub),
    h('span',{style:{width:19,height:19,borderRadius:10,boxSizing:'border-box',border:prefs.order===k?'6px solid '+T.accent:'2px solid '+T.hair}}));
  return h('div',{style:{padding:'0 16px 10px'}},
    sec('Editions'),h('div',{style:{display:'flex',gap:9}},edCard('hyd'),edCard('ap')),
    sec('Language'),h(Seg,{T,items:[['te','తెలుగు'],['en','English'],['both','Both']],value:prefs.lang,onPick:l=>setPrefs({lang:l})}),
    sec('Topics',h('span',{style:{textTransform:'none',letterSpacing:0}},
      h('button',{onClick:()=>setPrefs({topics:null}),style:{color:T.accent,fontWeight:700,fontSize:12.5}},'All'),' · ',
      h('button',{onClick:()=>setPrefs({topics:[]}),style:{color:T.accent,fontWeight:700,fontSize:12.5}},'None'))),
    sel&&sel.length===0?h('div',{style:{fontSize:12.5,color:T.sub,marginBottom:8}},'None picked shows everything. Tap the topics you want.'):null,
    h('div',{style:{display:'flex',flexWrap:'wrap',gap:7}},
      TOPICS.filter(t=>counts[t]).map(t=>{const on=sel&&sel.length?sel.indexOf(t)>-1:false;const c=TOPIC_COL[t]||T.accent;
        return h('button',{key:t,onClick:()=>toggle(t),className:'act95',style:{display:'flex',alignItems:'center',gap:6,padding:'7px 10px',borderRadius:R(10),fontSize:13,fontWeight:650,
          background:on?A(c,.18):T.card,color:on?T.fg:A(T.fg,.75),border:'1px solid '+(on?A(c,.55):'transparent')}},
          h('span',{style:{width:7,height:7,borderRadius:4,background:c}}),t,h('span',{style:{fontSize:11,fontWeight:800,color:T.sub}},counts[t]))})),
    sec('Order shorts by'),
    h('div',{style:{background:T.card,borderRadius:R(14),overflow:'hidden'}},radio('trend','Most trending','print + web'),radio('paper','Paper first','front pages, then print'),radio('latest','Latest','newest first')),
    h('div',{style:{fontSize:12,color:T.sub,lineHeight:1.5,marginTop:14}},'Shorts refresh when you open this tab (at most every 40 minutes). Headlines and summaries are Eenadu’s own; English is a free machine translation.'));
}

/* ============================== the screen ============================== */
function NewsScreen({T,S,ctx}){
  const st=useStore();const [prefs,setPrefs]=usePrefs();
  const [tab,setTab]=useState(()=>{try{return sessionStorage.getItem('insta_news_tab')||'shorts'}catch(e){return'shorts'}});
  const [open,setOpenS]=useState(null),[story,setStory]=useState(null),[ed,setEd]=useState('hyd');
  const pickTab=t=>{setTab(t);try{sessionStorage.setItem('insta_news_tab',t)}catch(e){}};
  useEffect(()=>{refresh(false)},[]);
  useEffect(()=>{const f=()=>{pickTab('shorts');const el=document.querySelector('[data-news-scroll]');if(el)el.scrollTo({top:0,behavior:'smooth'})};
    window.addEventListener('insta-news-top',f);return()=>window.removeEventListener('insta-news-top',f)},[]);
  const list=useMemo(()=>ordered(visible(st.stories,prefs),prefs.order).slice(0,MAX_SHORTS),[st.stories,prefs]);
  const big=useMemo(()=>visible(st.stories,Object.assign({},prefs,{topics:null})),[st.stories,prefs]);
  const ago=st.at?Math.round((Date.now()-st.at)/MIN):null;
  const head=h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'2px 16px 10px'}},
    h('div',{style:{flex:1}},h(Seg,{T,small:true,value:tab,onPick:pickTab,items:[['shorts','Shorts'],['big','Big today'],['paper','Paper'],['topics','Topics']]})),
    h('button',{onClick:()=>{vib(6);refresh(true)},'aria-label':'Refresh','title':st.at?'Updated '+(ago<1?'just now':ago+' min ago'):'Refresh',className:'act90',
      style:{width:36,height:36,borderRadius:18,background:T.card,color:T.fg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,animation:st.loading?'insta-news-spin 1s linear infinite':'none'}},Icons.refresh(17)));
  const status=st.err&&!st.stories.length?h('div',{style:{margin:'30px 20px',textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.5}},st.err,
      h('div',null,h('button',{onClick:()=>refresh(true),style:{marginTop:12,color:T.accent,fontWeight:700}},'Try again')))
    :!st.stories.length?h('div',{style:{margin:'40px 20px',textAlign:'center',color:T.sub,fontSize:14}},st.note||'Fetching today’s Eenadu…'):null;
  let body;
  if(tab==='topics')body=h(Topics,{T,all:st.stories,prefs,setPrefs});
  else if(tab==='paper')body=h(Paper,{T,ed,setEd,ctx});
  else if(status)body=status;
  else if(tab==='big')body=h(BigToday,{T,list:big,open,setOpen:setOpenS,onOpen:setStory});
  else body=h('div',{'data-news-shorts':1,style:{padding:'0 10px'}},h(Shorts,{T,list,prefs,setPrefs,ctx,onOpen:setStory,
    onCompare:s=>{pickTab('big');setOpenS(s.id)},onPaper:s=>{setEd(s.eds[0]||(s.state==='ap'?'ap':'hyd'));pickTab('paper')}}));
  return h(Fragment,null,
    head,
    st.note&&st.stories.length&&tab!=='topics'&&tab!=='paper'?h('div',{style:{fontSize:11.5,color:T.sub,padding:'0 18px 6px'}},st.note):null,
    body,
    story?h(StorySheet,{T,s:story,ctx,onClose:()=>setStory(null)}):null);
}

/* ============================== Home widget ============================== */
function Widget({T,w,ctx,Card}){
  const st=useStore();
  useEffect(()=>{refresh(false)},[]);
  const top=useMemo(()=>topStories(6),[st.stories]);
  const open=id=>{vib(5);if(id)openStory(id);try{sessionStorage.setItem('insta_news_tab','shorts')}catch(e){}ctx.openScope('news')};
  useEffect(()=>{top.slice(0,3).forEach(x=>wantEn(x,x.desc))},[top.map(x=>x.id).join()]);
  const s=top[0];const size=w.size||'l';
  if(!s)return h(Card,{T,k:'eenadu',sub:st.err?'Couldn’t reach eenadu.net':'Fetching today’s Eenadu…'},
    h('div',{style:{fontSize:13,color:T.sub}},st.err?h('button',{onClick:()=>refresh(true),style:{color:T.accent,fontWeight:700}},'Try again'):'One moment…'));
  if(size==='l')return h('section',{'aria-label':'Paper Shorts',style:{margin:'0 16px 14px',borderRadius:R(22),overflow:'hidden',position:'relative',height:250,background:T.card}},
    h(Img,{src:bigImg(s),fallback:s.img,tint:TOPIC_COL[s.topic],style:{position:'absolute',inset:0,width:'100%',height:'100%'}}),
    h('div',{style:{position:'absolute',inset:0,background:'linear-gradient(180deg,rgba(0,0,0,.35) 0%,rgba(0,0,0,0) 30%,rgba(0,0,0,.6) 58%,rgba(0,0,0,.95) 100%)'}}),
    h('button',{onClick:()=>open(s.id),style:{position:'absolute',inset:0,display:'flex',flexDirection:'column',padding:'13px 15px',textAlign:'left',color:'#fff'}},
      h('span',{style:{display:'flex',alignItems:'center',gap:7,fontSize:12,fontWeight:750,width:'100%'}},
        h('span',{style:{background:'#fff',color:'#1565c0',fontFamily:TE_FONT,fontWeight:800,borderRadius:6,padding:'1px 6px'}},'ఈనాడు'),'Paper Shorts',
        h('span',{style:{marginLeft:'auto',opacity:.85}},'🔥 '+s.score)),
      h('span',{style:{marginTop:'auto',fontSize:10.5,fontWeight:800,letterSpacing:.5,textTransform:'uppercase',color:'#9ff0c8'}},s.topics.slice(0,2).join(' · ')+' · '+edLabel(s)),
      h('span',{style:te(23,800,{color:'#fff',marginTop:5,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'})},s.title),
      enOf(s)?h('span',{style:{fontSize:13.5,color:'rgba(255,255,255,.82)',marginTop:3,display:'-webkit-box',WebkitLineClamp:1,WebkitBoxOrient:'vertical',overflow:'hidden'}},enOf(s).t):null,
      h('span',{style:{display:'flex',justifyContent:'flex-end',marginTop:10,width:'100%'}},
        h('span',{style:{background:'#fff',color:'#000',fontSize:12.5,fontWeight:750,borderRadius:20,padding:'6px 12px'}},'Read '+Math.min(MAX_SHORTS,visible(st.stories,prefsNow()).length)+' shorts ›'))));
  const rows=top.slice(0,size==='s'?1:3);
  return h(Card,{T,k:'eenadu',title:size==='s'?'Paper Shorts':'Big today',sub:'Eenadu · '+(prefsNow().eds.ap&&prefsNow().eds.hyd?'Hyd + AP':prefsNow().eds.ap?'Andhra Pradesh':'Greater Hyderabad'),onHead:()=>open(null)},
    rows.map((x,i)=>h('button',{key:x.id,onClick:()=>open(x.id),className:'act98',style:{display:'flex',gap:11,alignItems:'center',width:'100%',textAlign:'left',padding:'8px 0',borderTop:i?'1px solid '+T.hair:'none',color:T.fg}},
      size!=='s'?h('span',{style:{width:14,fontSize:15,fontWeight:800,color:T.sub,textAlign:'center'}},i+1):null,
      h('span',{style:{flex:1,minWidth:0}},
        h('span',{style:te(14.5,700,{display:'-webkit-box',WebkitLineClamp:size==='s'?3:1,WebkitBoxOrient:'vertical',overflow:'hidden',color:T.fg})},x.title),
        h('span',{style:{display:'block',fontSize:11.5,color:T.sub,marginTop:2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},
          (enOf(x)?enOf(x).t+' · ':'')+(x.trendRank?'Trending #'+x.trendRank:x.print?'In print':'eenadu.net'))),
      size!=='s'?h(Img,{src:x.img||bigImg(x),tint:TOPIC_COL[x.topic],style:{width:46,height:46,borderRadius:R(10),flexShrink:0}}):null)));
}

try{if(!document.getElementById('insta-news-css')){const st=document.createElement('style');st.id='insta-news-css';
  st.textContent='@keyframes insta-news-spin{to{transform:rotate(360deg)}}';document.head.appendChild(st);
  /* one Telugu face everywhere (phones fall back to their own until it arrives) */
  const ln=document.createElement('link');ln.rel='stylesheet';ln.href='https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;700;800&display=swap';document.head.appendChild(ln)}}catch(e){}
window.InstaNews={NewsScreen,Widget,refresh,topStories,openStory,useStore,_parse:parseList,_finish:finish,_absorb:absorb,_pages:PAGES};
})();
