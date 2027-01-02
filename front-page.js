/* Evolve — Home › Front Page (news) and All trending
   Two cards, one under the other: the news, then Trending. All trending is the second card as a widget of its own; while it is
   on Home, Front Page leaves its copy out.
   - Seven layouts, in the ⋯ menu (kept in cfg.layout): Brief (the top story as a cover, two beside each other, then short rows; the default) · List (plain rows) ·
     Peek (cards with the next one showing) · Stack (swipe left = next, right = save) · Cover (one big cover with a strip of
     pictures) · Papers (a page per newspaper) · Slim. Brief, List and Papers don't slide the news.
   - Tabs: All · New (since you last looked) · Big stories (the ones most papers ran) · Following (words and topics you pick,
     kept in cfg.follow) · Telugu · English · Papers (every paper by name, and on/off) · Saved (news saved in your Library).
   - 🔍 searches every story of today's papers; a search can be followed.
   - Play the headlines: reads the list aloud, one story after the other.
   - ⌃ minimises the widget, or only its Trending card (cfg.trMin).
   - Tap a story: the full-screen short-news reader, swipe up for the next one, through all of today's stories.
     It opens the full story in the app, the original in the in-app browser, the same story in the other papers and Compare.
   - Trending: one ranked list of everything (trend-all.js), India or World, with how each entry moved. Videos play in
     My Routine's player.
   S = Slim · M · L = taller pictures and more rows.
   Stories you opened are left out the next time Home opens; ones you hide stay hidden for 4 days.
   Loaded after paper-shorts.js (its store and pieces come from InstaNews._kit) and trend-all.js, before app.js. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useLayoutEffect,useMemo,useRef}=React;
const HOUR=3600000,DAY=24*HOUR,MAX=150,N0=12,AUTO=6000;
const LAYOUTS=[['brief','Brief'],['list','List'],['peek','Peek'],['stack','Stack'],['cover','Cover'],['papers','Papers'],['slim','Slim']];
const LANG_KEY='insta_fp_lang',HID_KEY='insta_fp_hidden',TAB_KEY='insta_fp_tab_',SAVED_KEY='insta_fp_saved',BIG_KEY='insta_fp_big',SEEN_KEY='insta_fp_last',REG_KEY='insta_hot_region';
const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
const vib=n=>{try{vibrate&&vibrate(n)}catch(e){}};
const get=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const calm=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
const K=()=>window.InstaNews._kit;
/* links open inside the app, in its own browser */
const openLink=u=>{if(window.instaOpenInApp)window.instaOpenInApp(u);else window.open(u,'_blank','noopener')};
/* Home's minimise (home-widgets.js) */
const minBtn=()=>window.InstaHomeWidgets?h(window.InstaHomeWidgets.MinBtn,{style:{margin:0}}):null;
const clampI=(i,n)=>Math.max(0,Math.min(n-1,i));

/* ---------- icons ---------- */
const ic=(d,s,fill)=>h('svg',{width:s||21,height:s||21,viewBox:'0 0 24 24',fill:fill?'currentColor':'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},[].concat(d).map((x,i)=>h('path',{key:i,d:x})));
const I={play:s=>ic('M8 5l11 7-11 7z',s),pause:s=>ic(['M8 5v14','M16 5v14'],s),dots:()=>h('svg',{width:21,height:21,viewBox:'0 0 24 24',stroke:'currentColor',strokeWidth:3.5,strokeLinecap:'round','aria-hidden':true},h('path',{d:'M5 12h.01M12 12h.01M19 12h.01'})),
  find:()=>ic(['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z','M20 20l-4-4'],21),next:()=>ic(['M6 5l9 7-9 7z','M18 5v14'],20),listen:()=>ic(['M4 9v6h4l5 4V5L8 9z','M16.5 9a4 4 0 0 1 0 6'],21),save:on=>ic('M6 4h12v16l-6-4-6 4z',21,on),x:()=>ic(['M6 6l12 12','M18 6L6 18'],21),back:()=>ic('M15 5l-7 7 7 7',22),out:()=>ic(['M9 7h8v8','M17 7L7 17'],16)};

/* ---------- mouse: drag a scroller like a finger does (phones scroll it themselves) ---------- */
function useMouseDrag(ref,axis,step){
  const moved=useRef(false);
  useEffect(()=>{const el=ref.current;if(!el)return;let p=null,at0=0,timer=0;const X=axis==='x',pos=e=>X?e.clientX:e.clientY,P=X?'scrollLeft':'scrollTop';
    const down=e=>{moved.current=false;if(e.pointerType!=='mouse'||e.button)return;p=pos(e);at0=el[P];clearTimeout(timer)};
    const move=e=>{if(p==null)return;const d=pos(e)-p;if(Math.abs(d)>5){moved.current=true;el.style.scrollSnapType='none'}if(moved.current)el[P]=at0-d};
    const up=e=>{if(p==null)return;const d=p-pos(e);p=null;if(!moved.current)return;const s=step(el)||1,b=Math.round(at0/s),i=Math.max(0,Math.abs(d)>40?(Math.abs(d)>s?Math.round(el[P]/s):b+(d>0?1:-1)):b);
      el.scrollTo({[X?'left':'top']:i*s,behavior:calm()?'auto':'smooth'});timer=setTimeout(()=>{el.style.scrollSnapType='';moved.current=false},420)};
    const click=e=>{if(moved.current){e.stopPropagation();e.preventDefault()}};
    el.addEventListener('pointerdown',down);window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);el.addEventListener('click',click,true);
    return()=>{clearTimeout(timer);el.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);el.removeEventListener('click',click,true)}},[]);
}
const stepX=el=>el.children.length>1?el.children[1].offsetLeft-el.children[0].offsetLeft:el.clientWidth;

/* ---------- which stories, in what order ---------- */
/* All, Telugu, English: the papers take turns. Next comes the best story among the papers that haven't had one of the last few
   places, at most two on one topic among the first ones. One paper: its best first. */
const GROUPS={all:{},te:{lang:'te'},en:{lang:'en'}};
function pickNews(st,prefs,paper,skip){
  const k=K(),all=k.entriesFor(st,Object.assign({},prefs,{paper:!paper||GROUPS[paper]?'all':paper,lang:(GROUPS[paper]||{}).lang||prefs.lang,order:'trend'})).filter(e=>!skip(e.s.id));
  if(paper&&!GROUPS[paper])return all.slice(0,MAX);
  const q={},lang=(GROUPS[paper]||{}).lang;all.forEach(e=>{const p=k.pk(e.s);if(!lang||k.PAPERS[p].lang===lang)(q[p]=q[p]||[]).push(e)});
  const gap=Math.min(6,Object.keys(q).length-1),total=Object.values(q).reduce((a,l)=>a+l.length,0),last=[],out=[],per={};
  while(out.length<Math.min(MAX,total)){
    const have=Object.keys(q).filter(x=>q[x].length),rest=have.filter(x=>last.indexOf(x)<0),key=(rest.length?rest:have).sort((a,b)=>q[b][0].score-q[a][0].score)[0];last.push(key);if(last.length>gap)last.shift();
    const l=q[key];let j=0;if(out.length<N0){j=l.findIndex(e=>(per[e.s.topic]||0)<2);if(j<0)j=0}
    const e=l.splice(j,1)[0];per[e.s.topic]=(per[e.s.topic]||0)+1;out.push(e)}
  return out;
}
const siteOf=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return''}};
const hostPaper=u=>{const s=siteOf(u),k=K();return k.PAPER_KEYS.find(p=>s===k.PAPERS[p].site||s.endsWith('.'+k.PAPERS[p].site))||''};

const readable=x=>window.InstaHot.readable(x);
/* every story of the papers that are on, whatever topics the Newspaper tab is set to */
const everyEntry=(st,prefs)=>K().entriesFor(st,Object.assign({},prefs,{paper:'all',order:'trend',topics:[]}));
/* the words of a story, in all its tellings; Eenadu's links carry an English slug, so English words find Telugu stories */
const WORDS=new WeakMap();
const wordsOf=e=>{const k=K(),N=window.InstaHot._norm;return(e.c?e.c.members:[e.s]).map(s=>{let t=WORDS.get(s);if(!t){let u=s.url||'';try{u=decodeURIComponent(u)}catch(x){}t=N(s.title+' '+(s.desc||'')+' '+u.replace(/^https?:\/\/[^/]+/,''));WORDS.set(s,t)}const en=k.enOf(s);return en&&en.t?t+N(en.t):t}).join('')};
const clean=q=>window.InstaHot._norm(q).trim();
const found=(t,q)=>clean(q).split(' ').every(w=>t.indexOf(' '+w)>=0); // search: the start of each word is enough
const follows=(e,q)=>{const w=clean(q);if(!w)return false;if(e.s.topics&&e.s.topics.some(t=>t.toLowerCase()===w))return true;const t=wordsOf(e);return t.indexOf(' '+w+' ')>=0||t.indexOf(' '+w+'s ')>=0||(K().hasTelugu(w)&&t.indexOf(' '+w)>=0)};
/* a video's own words up to its first link: after that come sponsors and socials */
const about=t=>{const x=t.split(/https?:\/\/|www\./)[0].replace(/[-_=*]{4,}[\s\S]*$/,'').slice(0,500);return x.length===t.length||x.length>=90?x.replace(/[^.!?…।]*:\s*$/,'').trim():''};
/* one shape for everything a card or the reader shows */
const wikiLine=w=>window.InstaTrending.util.fmtN(w.views)+' reads';
/* what an entry says about itself in a list of trending things */
function lineOf(d,v){const U=window.InstaTrending.util;
  return d.t==='news'?(d.e.c&&d.e.c.papers.length>1?d.e.c.papers.length+' papers':'No. '+d.e.s.trendRank+' on Eenadu’s list'):d.t==='search'?(d.x.trafficLabel||'Rising')+' searches':d.t==='wiki'?wikiLine(d.w)
    :d.t==='hn'?d.n.points+' points':d.p.vph?U.fmtN(d.p.vph)+' views an hour':d.why||v&&v.reason||''}
const SRC_NAME={search:'Google searches',wiki:'Wikipedia',hn:'Hacker News'};
/* the same subject elsewhere: [{name, url, s (a story of your papers)}] */
const elsewhere=d=>(d.more||[]).map(m=>m.t==='news'?{name:K().PAPERS[K().pk(m.e.s)].name,url:m.e.s.url,s:m.e.s}:m.t==='wiki'?{name:'Wikipedia',url:m.w.url}:m.t==='hn'?{name:'Hacker News',url:m.n.url}
  :m.t==='post'?{name:window.InstaTrending.util.nameOf(m.p.it),url:m.p.e.url}:{name:'Google',url:'https://www.google.com/search?q='+encodeURIComponent(m.x.term)}).filter((l,i,a)=>a.findIndex(x=>x.name===l.name)===i).slice(0,4);
function view(d,lang){const v=viewOf(d,lang);if(d.more&&d.more.length)v.links=(v.links||[]).concat(elsewhere(d).filter(l=>!(v.links||[]).some(x=>x.name===l.name)));return v}
function viewOf(d,lang){
  const k=K();
  if(d.t==='wiki'){const w=d.w;return{id:window.InstaHot.idOf(d),kind:'wiki',url:w.url,title:w.title,desc:(w.about?w.about+'. ':'')+w.text,src:{name:'Wikipedia',mark:'W',col:'#4a5560'},img:w.img,when:'',spark:w.past,out:true,
      why:[[window.InstaTrending.util.fmtN(w.views),'reads in a day'],w.up>=1.3?[(w.up>=10?Math.round(w.up):Math.round(w.up*10)/10)+'×','its usual reads']:null].filter(Boolean),others:[]}}
  if(d.t==='hn'){const n=d.n;return{id:window.InstaHot.idOf(d),kind:'hn',url:n.url,title:n.title,desc:'People who work in tech are discussing this on Hacker News.',src:{name:n.url===n.talk?'Hacker News':siteOf(n.url),mark:'HN',col:'#d4570a'},img:'',when:window.InstaTrending.util.ago(n.at),out:true,
      why:[[String(n.points),'points'],[String(n.comments),'comments']],links:n.url===n.talk?[]:[{name:'The discussion',url:n.talk}],others:[]}}
  if(d.t==='news'){const s=d.e.s,p=k.pk(s),P=k.PAPERS[p],c=k.clusters(k.now()).byStory[s.id]||d.e.c,art=d.art||{};
    const TE=k.isTe(s),tr=TE&&lang!=='te'?k.enOf(s):null,desc=s.desc||art.desc||(art.paras||[])[0]||'';
    const why=[];if(s.trendRank)why.push(['No. '+s.trendRank,'on Eenadu’s trending list']);if(c)why.push([c.papers.length+' papers','ran this story']);
    if(s.front)why.push(['Front page',s.state==='ap'?'Andhra Pradesh edition':'Telangana edition']);else if(s.print)why.push(['In print','in today’s paper']);
    if(s.ts)why.push([new Date(s.ts).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}),new Date(s.ts).toDateString()===new Date().toDateString()?'today':new Date(s.ts).toLocaleDateString([],{day:'numeric',month:'short'})]);
    return{id:String(s.id),kind:'news',url:s.url,title:tr&&tr.t||s.title,desc:tr&&tr.s||(tr&&tr.t?'':desc),wait:TE&&lang!=='te'&&!(tr&&tr.t),src:{name:P.name,mark:P.mark,col:P.col},
      img:p==='ee'?k.bigImg(s):s.img,fb:s.img,tint:k.TOPIC_COL[s.topic],when:k.ageLabel(s)||s.topic,why:why.slice(0,2),s,c,gn:!!s.gn,out:!!s.gn,papers:c&&c.papers,
      others:c?c.members.filter(m=>k.pk(m)!==p).filter((m,i,a)=>a.findIndex(x=>k.pk(x)===k.pk(m))===i):[]}}
  if(d.t==='saved'){const a=d.a,p=hostPaper(a.url),P=k.PAPERS[p];
    return{id:'a:'+a.id,kind:a.isVideo?'video':'saved',url:a.url,title:a.title||a.url,desc:a.excerpt||String(a.text||'').slice(0,400),src:P?{name:P.name,mark:P.mark,col:P.col}:{name:a.source||siteOf(a.url),mark:(a.source||siteOf(a.url)||'•')[0].toUpperCase(),col:'#6b3fa0'},
      img:a.image,when:'Saved',why:a.readMin?[[a.readMin+' min','to read'],['Saved','in your Library']]:[],artId:a.id,others:[]}}
  if(d.t==='search'){const x=d.x,n=readable(x)[0]||{};
    return{id:'g:'+x.term,kind:'search',out:true,url:n.url||'https://www.google.com/search?q='+encodeURIComponent(x.term),title:n.title||x.term,desc:'People in India are searching Google for “'+x.term+'”.'+(n.source?' '+n.source+' has the story.':''),
      src:{name:n.source||'Google searches',mark:'G',col:'#1a73e8'},img:n.pic||x.pic,when:'',reason:(x.trafficLabel||'Rising')+' searches',why:[[x.trafficLabel||'Rising','Google searches in India']].concat(readable(x).length>1?[[readable(x).length+' outlets','among those covering it']]:[]),
      links:readable(x).slice(1,4).map(m=>({name:m.source||siteOf(m.url),url:m.url})),others:[]}}
  /* a post from your accounts */
  const p=d.p,U=window.InstaTrending.util,app=U.src(p.it),yt=U.isYt(p),why=[];
  if(p.vph)why.push([U.fmtN(p.vph),'views an hour'],[U.fmtN(p.views),'views so far']);
  if(p.ratio>=1.5)why.splice(1,1,[(Math.round(p.ratio*10)/10)+'×','this channel’s usual views']);
  return{id:'p:'+p.e.url,kind:yt?'video':'post',url:p.e.url,title:U.titleOf(p),desc:about(U.stripHtml(p.e.excerpt||p.e.caption||''))||(yt?'New video from '+U.nameOf(p.it)+'.':''),
    src:{name:U.nameOf(p.it),mark:yt?'▶':(U.nameOf(p.it).replace(/^@/,'')[0]||'•').toUpperCase(),col:yt?'#c4161c':'#6b3fa0'},app:U.appLabel(app),img:U.thumbOf(p),when:U.ago(p.e.publishedMs),
    reason:p.vph?U.fmtN(p.vph)+' views an hour':d.why,why:why.length?why:[[d.why,'among the accounts you follow']],p,others:[]};
}
const Src=({v})=>h('span',{className:'fp-src'},h('i',{style:{background:v.src.col}},v.src.mark),h('span',null,v.src.name));
const tf=t=>K().fontFor(t);
function Pic({v,style}){const Img=K().Img;return h('div',{className:'fp-pic',style},h(Img,{src:v.img,fallback:v.fb,tint:v.tint||v.src.col,style:{position:'absolute',inset:0}}),
  !v.img?h('span',{className:'fp-nopic','aria-hidden':true},v.src.mark):null)}

/* ---------- the news part ---------- */
function Face({v}){return h(Fragment,null,h(Pic,{v}),h('div',{className:'fp-fade'},h('h3',{className:'fp-h',style:{fontFamily:tf(v.title)}},v.title),h('div',{className:'fp-y'},h(Src,{v}),h('span',{className:'fp-when'},v.when))))}

function Slider({items,at,onAt,onOpen,label,peek}){
  const ref=useRef(null),target=useRef(null),T0=useRef(0);useMouseDrag(ref,'x',stepX);
  const paint=()=>{const el=ref.current;if(!el||calm())return;const p=el.scrollLeft/(stepX(el)||1);
    [].forEach.call(el.children,(a,k)=>{const d=p-k;if(Math.abs(d)>1.6)return;const ph=a.querySelector('.fp-pic');if(ph)ph.style.transform='translateX('+Math.max(-1,Math.min(1,d))*7+'%) scale(1.15)';
      a.style.transform=peek?'scale('+(1-Math.min(1,Math.abs(d))*.07)+')':''})};
  useLayoutEffect(()=>{const el=ref.current;if(!el)return;el.style.scrollBehavior='auto';el.scrollLeft=at*stepX(el);paint();
    const rs=()=>{el.scrollLeft=atR.current*stepX(el)};window.addEventListener('resize',rs);return()=>window.removeEventListener('resize',rs)},[peek]);
  const atR=useRef(at);atR.current=at;
  useEffect(()=>{const el=ref.current;if(!el)return;const s=stepX(el)||1;if(target.current==null&&Math.round(el.scrollLeft/s)===at){paint();return}
    target.current=at;clearTimeout(T0.current);T0.current=setTimeout(()=>{target.current=null},800);el.scrollTo({left:at*s,behavior:calm()||Math.abs(el.scrollLeft/s-at)>3?'auto':'smooth'})},[at,items.length]);
  useEffect(()=>()=>{clearTimeout(T0.current);clearTimeout(T1.current)},[]);
  /* a story came out or went back in: browsers re-centre on the card they were on, so hold the place we want */
  const hold=useRef(false),T1=useRef(0),ids=items.map(v=>v.id).join(),ids0=useRef(ids);
  useLayoutEffect(()=>{if(ids0.current===ids)return;ids0.current=ids;const el=ref.current,fix=()=>{el.scrollTo({left:atR.current*stepX(el),behavior:'auto'});paint()};
    hold.current=true;clearTimeout(T0.current);target.current=null;fix();requestAnimationFrame(fix);clearTimeout(T1.current);T1.current=setTimeout(()=>{fix();hold.current=false},160)},[ids]);
  const onScroll=()=>{paint();if(hold.current)return;const el=ref.current,i=clampI(Math.round(el.scrollLeft/(stepX(el)||1)),items.length);
    if(target.current!=null){if(i===target.current)target.current=null;return}if(i!==atR.current)onAt(i)};
  return h('div',{ref,className:'fp-sl',onScroll,onPointerDown:()=>{target.current=null},tabIndex:0,role:'group','aria-label':label+'. Slide sideways.',
      onKeyDown:e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();onAt(clampI(at+d,items.length))}if(e.key==='Enter')onOpen(at)}},
    items.map((v,i)=>h('article',{key:v.id,onClick:()=>onOpen(i),'aria-label':v.src.name+': '+v.title},Math.abs(i-at)<=2?h(Face,{v}):null)));
}

function Stack({items,at,onAt,onOpen,onSave}){
  const top=useRef(null),g=useRef({x:null,d:0,busy:false}),T0=useRef(0),n=items.length;
  useEffect(()=>()=>clearTimeout(T0.current),[]);
  const put=(d,anim)=>{const c=top.current;if(!c)return;c.style.transition=anim?'transform .22s ease':'none';c.style.transform=d?'translateX('+d+'px) rotate('+d/22+'deg)':'none';
    const st=c.querySelectorAll('.fp-stamp'),q=Math.min(1,Math.abs(d)/110);if(st[0]){st[0].style.opacity=d>0?q:0;st[1].style.opacity=d<0?q:0}};
  const fly=v=>{if(g.current.busy)return;g.current.busy=true;vib(6);if(v>0)onSave(items[at]);const c=top.current;
    if(c){c.style.transition='transform .24s ease-in,opacity .24s';c.style.transform='translateX('+v*460+'px) rotate('+v*16+'deg)';c.style.opacity=0}
    T0.current=setTimeout(()=>{g.current.busy=false;if(n===1){if(c)c.style.opacity=1;put(0,true)}else onAt((at+1)%n)},calm()?0:230)};
  const down=e=>{if(g.current.busy||e.button)return;g.current.x=e.clientX;g.current.d=0;try{e.currentTarget.setPointerCapture(e.pointerId)}catch(_){}} ;
  const move=e=>{if(g.current.x==null)return;g.current.d=e.clientX-g.current.x;if(Math.abs(g.current.d)>4)put(g.current.d)};
  const up=()=>{if(g.current.x==null)return;const d=g.current.d;g.current.x=null;if(Math.abs(d)>80)fly(d>0?1:-1);else if(Math.abs(d)<5)onOpen(at);else put(0,true)};
  return h('div',{className:'fp-stk',tabIndex:0,role:'group','aria-label':'Story cards. Slide left for the next one, right to save.',
      onKeyDown:e=>{if(e.key==='ArrowLeft'){e.preventDefault();fly(-1)}if(e.key==='ArrowRight'){e.preventDefault();fly(1)}if(e.key==='Enter')onOpen(at)}},
    [2,1,0].filter(d=>d<n).map(d=>{const v=items[(at+d)%n];
      return h('article',Object.assign({key:v.id,'aria-hidden':d>0,style:{transform:d?'translateY('+d*11+'px) scale('+(1-d*.05)+')':'none',transition:'transform .22s ease'}},
        d?{}:{ref:top,onPointerDown:down,onPointerMove:move,onPointerUp:up,onPointerCancel:()=>{g.current.x=null;put(0,true)},'aria-label':v.src.name+': '+v.title}),
        h(Face,{v}),d?null:h(Fragment,null,h('span',{className:'fp-stamp',style:{left:16,background:'#1a7f42'}},'Save'),h('span',{className:'fp-stamp',style:{right:16}},'Next')))}));
}

function Papers({pages,onOpen,onAll}){
  const ref=useRef(null),bar=useRef(null),tabs=useRef(null),[cur,setCur]=useState(0);useMouseDrag(tabs,'x',()=>92);useMouseDrag(ref,'x',el=>el.clientWidth);const PP=K().PAPERS;
  useEffect(()=>{const el=tabs.current,b=el&&el.children[cur];if(b)el.scrollTo({left:b.offsetLeft-(el.clientWidth-b.offsetWidth)/2,behavior:calm()?'auto':'smooth'})},[cur]);
  const onScroll=()=>{const el=ref.current,p=el.scrollLeft/(el.clientWidth||1);if(bar.current)bar.current.style.transform='translateX('+p*100+'%)';const i=Math.round(p);if(i!==cur)setCur(i)};
  const to=i=>{vib(4);ref.current.scrollTo({left:i*ref.current.clientWidth,behavior:calm()?'auto':'smooth'})};
  return h(Fragment,null,
    h('div',{ref:tabs,className:'fp-pt',role:'group','aria-label':'Newspapers',style:{gridTemplateColumns:'repeat('+pages.length+',minmax(92px,1fr))'}},pages.map((g,i)=>h('button',{key:g.k,onClick:()=>to(i),'aria-pressed':cur===i},
      h('span',{className:'fp-src'},h('i',{style:{background:PP[g.k].col}},PP[g.k].mark)),h('span',null,PP[g.k].name))),h('b',{ref:bar,style:{width:'max(92px,'+100/pages.length+'%)'}})),
    h('div',{ref,className:'fp-sl',onScroll,tabIndex:0,'aria-label':'Slide sideways to change paper'},pages.map((g,j)=>h('section',{key:g.k},Math.abs(j-cur)>1?null:
      g.items.map((v,i)=>h('button',{key:v.id,className:'fp-rw',onClick:()=>onOpen(j,i)},h('span',null,h('b',{className:'fp-h',style:{fontFamily:tf(v.title)}},v.title),h('small',null,v.when)),h(Pic,{v}))),
      !g.items.length?h('p',{className:'fp-empty'},'Nothing new here right now.'):null,
      h('button',{className:'fp-all',onClick:()=>onAll(g.k)},'All of '+PP[g.k].name+' ›')))));
}

/* the papers that ran a story: their marks, one over the other, and how many */
function Ran({papers}){const PP=K().PAPERS;return h('span',{className:'fp-ran'},h('span',{'aria-hidden':true},papers.slice(0,4).map(p=>h('i',{key:p,style:{background:PP[p].col}},PP[p].mark))),papers.length+' papers')}
/* five days of reads */
function Spark({pts}){const m=Math.max(...pts)||1,n=pts.length-1||1;return h('svg',{className:'fp-spk',viewBox:'0 0 40 14',width:40,height:14,'aria-hidden':true},h('polyline',{points:pts.map((v,i)=>(1+i/n*38).toFixed(1)+','+(13-v/m*12).toFixed(1)).join(' '),fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round'}))}
const Move=({m})=>m==null?null:m==='new'?h('em',{className:'fp-mv fp-mn1'},'New'):h('em',{className:'fp-mv '+(m>0?'fp-mu':'fp-md'),'aria-label':(m>0?'Up ':'Down ')+Math.abs(m)},(m>0?'▲':'▼')+Math.abs(m));
/* plain rows: news (source or how many papers, and time) and Trending (rank, how it moved, why) */
function Rows({items,rank,onOpen,more,onMore,fresh,talk}){
  return h('div',{className:'fp-rows'},items.map((v,i)=>{const on=talk===v.id,isNew=fresh&&v.s&&fresh(v.s);
      return h('button',{key:v.id,className:'fp-rw'+(rank?' fp-rk':'')+(on?' fp-on':''),onClick:()=>onOpen(i)},
        rank?h('span',{className:'fp-n'},i+1,h(Move,{m:v.move})):null,
        h('span',{className:'fp-tt'},h('b',{className:'fp-h',style:{fontFamily:tf(v.title)}},isNew?h('i',{className:'fp-dot',role:'img','aria-label':'New. '}):null,v.title),
          h('span',{className:'fp-by'},!rank&&v.papers&&v.papers.length>1?h(Ran,{papers:v.papers}):h(Src,{v}),h('small',null,rank?v.line:v.when),rank&&v.spark?h(Spark,{pts:v.spark}):null)),
        h(Pic,{v:{img:v.fb||v.img,src:v.src,tint:v.tint}}))}),
    more?h('button',{className:'fp-all fp-more',onClick:onMore},'Show more'):null);
}

/* Brief: a cover, a pair, then short rows */
function Brief({items,onOpen,fresh,talk}){
  const by=v=>h('span',{className:'fp-by'},v.papers&&v.papers.length>1?h(Ran,{papers:v.papers}):h(Src,{v}),h('small',null,v.when));
  const head=v=>h('b',{className:'fp-h',style:{fontFamily:tf(v.title)}},v.s&&fresh(v.s)?h('i',{className:'fp-dot',role:'img','aria-label':'New. '}):null,v.title);
  const [top,...rest]=items,duo=rest.length>=2?rest.slice(0,2):[],rows=rest.slice(duo.length),on=v=>talk===v.id?' fp-on':'';
  return h('div',{className:'fp-bf'},
    h('button',{key:top.id,className:'fp-hero'+on(top),onClick:()=>onOpen(0)},h(Pic,{v:top}),h('span',{className:'fp-hc'},head(top),by(top))),
    duo.length?h('div',{className:'fp-duo'},duo.map((v,i)=>h('button',{key:v.id,className:on(v).trim(),onClick:()=>onOpen(i+1)},h(Pic,{v}),head(v),by(v)))):null,
    rows.length?h(Rows,{items:rows,fresh,talk,onOpen:i=>onOpen(i+1+duo.length)}):null);
}

/* ---------- Trending ---------- */
const idOf=d=>window.InstaHot.idOf(d);
/* entries: every story of today's papers. moreAtStart: a widget of its own shows more rows */
function Trending({ctx,st,prefs,hidden,lang,onOpen,onAll,rows}){
  const [region,setRegS]=useState(()=>get(REG_KEY,'IN')==='global'?'global':'IN'),setReg=r=>{vib(4);put(REG_KEY,r);setRegS(r);setF('all');setN(rows)};
  const [f,setF]=useState('all'),[n,setN]=useState(rows);useEffect(()=>setN(rows),[rows]);
  const k=K(),chips=useRef(null);useMouseDrag(chips,'x',()=>1);
  const entries=useMemo(()=>everyEntry(st,prefs),[st.at,(st.stories||[]).length,prefs]);
  const hot=window.InstaHot.useHot({brief:ctx.brief,entries,enOf:k.enOf,hidden,region});
  const kinds=window.InstaHot.KINDS.filter(([x])=>(hot.byKind[x]||[]).length),ff=f==='all'||kinds.some(x=>x[0]===f)?f:'all';
  const l=(ff==='all'?hot.list:hot.byKind[ff]).slice(0,40),shown=l.slice(0,n);
  const te=lang==='te'?[]:shown.filter(d=>d.t==='news'&&k.isTe(d.e.s));useEffect(()=>{te.forEach(d=>k.wantEn(d.e.s,d.e.s.desc))},[te.map(idOf).join()]);
  const card=d=>{const v=view(d,lang),other=[...new Set((d.more||[]).filter(m=>m.t!==d.t).map(m=>m.t))].map(t=>{const m=d.more.find(x=>x.t===t);return t==='post'?window.InstaTrending.util.nameOf(m.p.it):lineOf(m)+(t==='wiki'?' on Wikipedia':'')});
    v.line=[lineOf(d,v)].concat(other.slice(0,2)).join(' · ');v.move=ff==='all'?hot.moves[v.id]:null;return v};
  return h('div',{className:'fp-card fp-tr',role:'region','aria-label':'Trending'},
    h('div',{className:'fp-thd'},h('h3',{className:'fp-h'},'Trending'),h('div',{role:'group','aria-label':'Where'},[['IN','India'],['global','World']].map(([x,name])=>h('button',{key:x,'aria-pressed':region===x,onClick:()=>{if(x!==region)setReg(x)}},name))),minBtn()),
    h('div',{ref:chips,className:'fp-ch',role:'group','aria-label':'Show'},[['all','All']].concat(kinds).map(([x,name])=>h('button',{key:x,'aria-pressed':ff===x,onClick:()=>{vib(4);setF(x);setN(rows)}},h('span',null,name)))),
    l.length?h(Fragment,null,h(Rows,{items:shown.map(card),rank:true,onOpen:i=>onOpen(l,i)}),
        h('div',{className:'fp-tft'},n<l.length?h('button',{onClick:()=>{vib(4);setN(n+10)}},'Show more'):null,onAll?h('button',{onClick:onAll},'In your feeds ›'):null))
      :h('p',{className:'fp-tnone'},hot.ready?'Nothing trending could be loaded. Check your connection and open Home again.':'Finding what’s trending…'));
}

/* ---------- the short-news reader: full screen, swipe up ---------- */
/* as many whole lines as fit */
function Desc({text,big}){const ref=useRef(null);
  useLayoutEffect(()=>{const el=ref.current,fit=()=>{el.style.webkitLineClamp='';const lh=parseFloat(getComputedStyle(el).lineHeight)||25;el.style.visibility=el.scrollHeight>el.clientHeight+1&&el.clientHeight<lh-1?'hidden':'';if(el.scrollHeight>el.clientHeight+1)el.style.webkitLineClamp=Math.max(1,Math.floor((el.clientHeight+1)/lh))};fit();window.addEventListener('resize',fit);return()=>window.removeEventListener('resize',fit)},[text,big]);
  return h('p',{ref,style:{fontFamily:tf(text)}},text)}
function Reader({T,vars,list,start,label,lang,setLang,ctx,isSaved,onSave,talk,speak,onClose}){
  const k=K(),ref=useRef(null),[i,setI]=useState(start),iR=useRef(start),[big,setBigS]=useState(()=>!!get(BIG_KEY,false)),[arts,setArts]=useState({}),[full,setFull]=useState(null),[cmp,setCmp]=useState(null);
  k.useBackClose(()=>onClose(iR.current));useMouseDrag(ref,'y',el=>el.clientHeight);
  const go=n=>{const el=ref.current;el.scrollTo({top:clampI(n,list.length)*el.clientHeight,behavior:calm()?'auto':'smooth'})};
  useLayoutEffect(()=>{const el=ref.current;el.scrollTop=start*el.clientHeight;el.focus({preventScroll:true});const rs=()=>{el.scrollTop=iR.current*el.clientHeight};window.addEventListener('resize',rs);return()=>window.removeEventListener('resize',rs)},[]);
  useEffect(()=>{const d=list[i];if(d.t==='news')k.markRead([d.e.s.id]);
    [i,i+1].forEach(j=>{const x=list[j];if(!x||x.t!=='news')return;const s=x.e.s,a=arts[s.id];
      if(!s.desc&&!a&&!s.gn)k.getArticle(s).then(r=>setArts(m=>Object.assign({},m,{[s.id]:r}))).catch(()=>{});
      if(k.isTe(s)&&lang!=='te'&&(s.desc||a||s.gn))k.wantEn(s,s.desc||(a&&(a.desc||a.paras[0]))||'')})},[i,lang,arts]);
  const onScroll=()=>{const el=ref.current,n=clampI(Math.round(el.scrollTop/(el.clientHeight||1)),list.length);if(n!==iR.current){iR.current=n;setI(n);speak(null)}};
  const main=v=>{vib(6);speak(null);if(v.out)openLink(v.url);else if(v.kind==='news')setFull(v.s);else if(v.artId)ctx.openArticle(v.artId);else if(v.p){const ps=list.filter(d=>d.t==='post').map(d=>d.p);ctx.watch(ps,ps.indexOf(v.p))}else openLink(v.url)};
  const card=(d,j)=>{const v=view(Object.assign({art:d.t==='news'&&arts[d.e.s.id]},d),lang),on=talk===v.id;
    return h(Fragment,null,
      h('div',{className:'fp-p',onClick:()=>main(v)},h(Pic,{v}),v.p&&v.kind==='video'?h('span',{className:'fp-pl'},I.play(26)):null),
      h('div',{className:'fp-bd'},h('div',{className:'fp-y'},h(Src,{v}),v.spark?h(Spark,{pts:v.spark}):h('span',{className:'fp-when'},v.when)),
        h('h2',{className:'fp-h',style:{fontFamily:tf(v.title)}},v.title),
        v.wait?h('small',null,'Translating to English…'):null,
        v.desc?h(Desc,{text:v.desc,big}):null,
        v.why.length?h('div',{className:'fp-why'},v.why.map((x,q)=>h('div',{key:q},h('b',null,x[0]),x[1]))):null,
        v.others.length||(v.links||[]).length?h('div',{className:'fp-al'},h('span',null,'Also in'),v.others.slice(0,3).map(m=>h('button',{key:m.id,onClick:()=>{vib(5);m.gn?openLink(m.url):setFull(m)}},k.PAPERS[k.pk(m)].name)),
          (v.links||[]).map(l=>h('button',{key:l.url,onClick:()=>{vib(5);l.s&&!l.s.gn?setFull(l.s):openLink(l.url)}},l.name)),v.c&&v.others.length?h('button',{onClick:()=>{vib(5);setCmp({s:v.s,c:v.c})}},v.others.length>3?'All '+v.c.papers.length+' papers':'Compare'):null):null,
        h('div',{className:'fp-lk'},
          v.out?null:h('button',{className:'fp-go',onClick:()=>main(v)},v.kind==='news'?'Full story':v.kind==='saved'?'Read':v.kind==='video'?'Watch':'Open'),
          h('button',{className:v.out?'fp-go':'fp-ln',onClick:()=>{vib(5);speak(null);openLink(v.url)}},h('span',null,v.out?'Read at '+v.src.name:v.kind==='video'?'YouTube':v.app||v.src.name),I.out()),
          h('button',{className:'fp-ic','aria-label':'Listen','aria-pressed':on,onClick:()=>speak(on?null:v)},I.listen()),
          h('button',{className:'fp-ic','aria-label':'Save','aria-pressed':isSaved(v),onClick:()=>onSave(v)},I.save(isSaved(v)))),
        h('small',{className:'fp-up'},j<list.length-1?'Swipe up for the next story':'That’s the last one')))};
  const stop=e=>e.stopPropagation(); /* React sends a portal's events to Home too: holding here must not open Edit Home */
  return ReactDOM.createPortal(h('div',{className:'fp fp-in'+(big?' fp-big':''),style:vars,role:'dialog','aria-modal':true,'aria-label':'Short news',onPointerDown:stop,onTouchStart:stop,onTouchMove:stop,onTouchEnd:stop,onClick:stop,
      onKeyDown:e=>{e.stopPropagation();if(full||cmp)return;const d=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;if(d){e.preventDefault();go(iR.current+d)}if(e.key==='Escape')onClose(iR.current)}},
    h('div',{className:'fp-it'},h('button',{className:'fp-ic','aria-label':'Back to Home',onClick:()=>{vib(5);onClose(iR.current)}},I.back()),h('span',{'aria-live':'polite'},label+' '+(i+1)+' of '+list.length),
      h('button',{className:'fp-ic fp-tx','aria-label':'Telugu headlines in Telugu','aria-pressed':lang==='te',onClick:setLang},'తె'),
      h('button',{className:'fp-ic fp-tx','aria-label':big?'Smaller text':'Larger text',onClick:()=>{vib(4);put(BIG_KEY,!big);setBigS(!big)}},big?'A−':'A+')),
    h('div',{ref,className:'fp-fd',onScroll,tabIndex:-1},list.map((d,j)=>h('article',{key:idOf(d)},Math.abs(j-i)<=2?card(d,j):null))),
    cmp?h(k.Compare,{T,S:ctx.S,e:cmp,prefs:k.prefsNow(),onClose:()=>setCmp(null),onOpen:m=>m.gn?openLink(m.url):setFull(m)}):null,
    full?h(k.StorySheet,{T,s:full,ctx,onClose:()=>setFull(null),z:1160}):null),document.querySelector('.appframe')||document.body);
}

/* ---------- every paper by name: tap one to read only that, or turn papers on and off ---------- */
function PaperPick({T,vars,cur,prefs,setPrefs,st,onPick,onClose}){
  const k=K(),[edit,setEdit]=useState(false),on=x=>!!prefs.papers[x];
  const flip=x=>{const p=Object.assign({},prefs.papers,{[x]:!on(x)});if(!k.PAPER_KEYS.some(y=>p[y]))return;vib(5);setPrefs({papers:p})};
  const stop=e=>e.stopPropagation(),n=x=>k.listOf(st,x).length;
  return h('div',{onPointerDown:stop,onClick:stop},h(Sheet,{portal:true,T,title:edit?'Papers on and off':'Read one paper',onClose,z:95,maxH:'86%'},h('div',{className:'fp fp-pk',style:vars,onPointerDown:stop},
    [['te','Telugu'],['en','English']].map(([l,name])=>{const ks=k.PAPER_KEYS.filter(x=>k.PAPERS[x].lang===l&&(edit||(on(x)&&n(x))));return ks.length?h(Fragment,{key:l},h('h3',null,name),h('div',{className:'fp-pg'},ks.map(x=>{const P=k.PAPERS[x];
      return h('button',{key:x,'aria-pressed':edit?on(x):cur===x,className:edit&&!on(x)?'fp-off':undefined,onClick:()=>{if(edit)flip(x);else{vib(5);onPick(x)}}},h('span',{className:'fp-src'},h('i',{style:{background:P.col}},P.mark),h('span',null,P.name)),
        h('small',null,edit?(on(x)?'On':'Off'):n(x)))}))):null}),
    h('button',{className:'fp-ln',onClick:()=>{vib(4);setEdit(!edit)}},edit?'Done':'Turn papers on or off'))));
}

/* ---------- what both widgets share: language, hidden stories, listening, saving, the reader ---------- */
function useReading({T,ctx,prefs}){
  const k=K();
  const [lang,setLangS]=useState(()=>get(LANG_KEY,prefs.lang==='te'?'te':'en'));const flipLang=()=>{vib(5);const n=lang==='te'?'en':'te';put(LANG_KEY,n);setLangS(n)};
  const [hidden,setHidden]=useState(()=>{const o=get(HID_KEY,{}),now=Date.now();Object.keys(o).forEach(x=>{if(now-o[x]>4*DAY)delete o[x]});return o});const saveHidden=o=>{put(HID_KEY,o);setHidden(o)};
  const [savedUrls,setSavedUrls]=useState(()=>get(SAVED_KEY,[])),[rd,setRd]=useState(null);
  /* listen: one story, or (Play the headlines) the whole list, one after the other */
  const [talk,setTalk]=useState(''),[play,setPlay]=useState(null),talkId=useRef(0);
  const say=(v,text,then)=>{const me=++talkId.current;try{speechSynthesis.cancel()}catch(e){}setTalk('');if(!v){setPlay(null);return}
    const no=()=>{if(me===talkId.current){setTalk('');setPlay(null);ctx.toast&&ctx.toast('Listening isn’t available on this device')}};
    try{const te=k.hasTelugu(v.title),u=new SpeechSynthesisUtterance(text);u.lang=te?'te-IN':'en-IN';const vo=(speechSynthesis.getVoices()||[]).find(x=>(x.lang||'').toLowerCase().startsWith(te?'te':'en'));if(vo)u.voice=vo;
      u.onend=()=>{if(me!==talkId.current)return;setTalk('');if(then)then()};u.onerror=e=>{if(!/interrupted|canceled/.test(e.error))no()};setTalk(v.id);speechSynthesis.speak(u)}catch(e){no()}};
  const speak=v=>{setPlay(null);if(v)vib(5);say(v,v&&v.title+'. '+(v.desc||''))};
  const playFrom=(list,i)=>{if(i>=list.length){say(null);return}const v=view(list[i],lang);if(list[i].t==='news')k.markRead([list[i].e.s.id]);setPlay({list,i,title:v.title});
    say(v,v.src.name+'. '+v.title+'. '+String(v.desc||'').split(/(?<=[.!?।])\s/).slice(0,2).join(' ').slice(0,260),()=>playFrom(list,i+1))};
  useEffect(()=>()=>{if(talkId.current){talkId.current++;try{speechSynthesis.cancel()}catch(e){}}},[]);
  /* save: into your Library; tap again to take it out */
  const isSaved=v=>!!v&&(!!v.artId||ctx.trendProps.isSaved(v.url));
  const toggle=v=>{vib(6);if(isSaved(v)){ctx.unsaveUrl&&ctx.unsaveUrl(v.url);return}const u=[v.url].concat(savedUrls.filter(x=>x!==v.url)).slice(0,200);put(SAVED_KEY,u);setSavedUrls(u);
    ctx.trendProps.onSave(v.p||{e:{url:v.url,title:v.title,image:v.fb||v.img},it:{name:v.src.name}})};
  const dark=typeof isDarkTheme==='function'&&isDarkTheme(T.id);
  const vars={'--bg':T.bg,'--ink':T.fg,'--sub':T.meta||T.sub,'--card':T.card,'--in':A(T.fg,dark?.11:.07),'--line':A(T.fg,.13),'--red':'#c4161c','--mark':dark?'#ff6b6b':'#c4161c','--up':dark?'#5fd38a':'#1a7f42'};
  const open=(l,i,label,onBack)=>{vib(6);speak(null);const from=Math.max(0,Math.min(i,l.length-MAX));setRd({list:l.slice(from,from+MAX),i:i-from,label,onBack:onBack&&(j=>onBack(j+from))})};
  const reader=rd?h(Reader,{T,vars,list:rd.list,start:rd.i,label:rd.label,lang,setLang:flipLang,ctx,isSaved,onSave:toggle,talk,speak,onClose:i=>{speak(null);rd.onBack&&rd.onBack(i);setRd(null)}}):null;
  const player=play?h('div',{className:'fp-plr',role:'status'},h('span',null,h('small',null,'Playing '+(play.i+1)+' of '+play.list.length),h('b',{style:{fontFamily:tf(play.title)}},play.title)),
    h('button',{className:'fp-ic','aria-label':'Next headline',onClick:()=>{vib(4);playFrom(play.list,play.i+1)}},I.next()),h('button',{className:'fp-ic','aria-label':'Stop',onClick:()=>{vib(4);speak(null)}},I.x())):null;
  return{lang,flipLang,hidden,saveHidden,savedUrls,talk,speak,play,playFrom,player,isSaved,toggle,vars,open,rd,reader};
}

/* ---------- new since you last looked ---------- */
/* kept: the papers' time and Eenadu's newest number when you last saw Home, and the ones from the visit before. Coming back within ten minutes is the same visit. */
function useFresh(st){
  const mark=()=>({at:st.at||0,id:(st.stories||[]).reduce((m,s)=>Math.max(m,+s.id||0),0)});
  const [base,setBase]=useState(()=>{const o=get(SEEN_KEY,null);return o?(Date.now()-o.t<10*60000?o.base||null:{at:o.at,id:o.id}):null}),b=useRef(base);b.current=base;
  const note=()=>{const m=mark();if(m.at)put(SEEN_KEY,Object.assign(m,{t:Date.now(),base:b.current}))},noteR=useRef(note);noteR.current=note;
  useEffect(()=>{noteR.current()},[st.at,base]);
  useEffect(()=>{const f=()=>{if(document.hidden){noteR.current();return}const o=get(SEEN_KEY,null);if(o&&Date.now()-o.t>=10*60000)setBase({at:o.at,id:o.id})};document.addEventListener('visibilitychange',f);return()=>{document.removeEventListener('visibilitychange',f);noteR.current()}},[]);
  const fresh=useMemo(()=>s=>!!base&&(s.ts?s.ts>base.at:!s.paper||s.paper==='ee'?+s.id>base.id:false),[base]);
  return{fresh,since:base&&base.at};
}

/* ---------- Following: the words and topics you follow ---------- */
function Follow({list,onSet,ideas}){
  const [v,setV]=useState(''),add=t=>{t=t.trim().slice(0,40);if(!clean(t))return;vib(5);setV('');if(!list.some(x=>clean(x)===clean(t)))onSet(list.concat(t))};
  return h('div',{className:'fp-fo'},
    list.length?h('div',{className:'fp-tags'},list.map(t=>h('button',{key:t,'aria-label':'Stop following '+t,onClick:()=>{vib(5);onSet(list.filter(x=>x!==t))}},t,h('span',{'aria-hidden':true},'✕')))):h('p',null,'Follow a person, a team, a place or anything else, and every paper’s stories about it come together here.'),
    h('form',{onSubmit:e=>{e.preventDefault();add(v)}},h('input',{value:v,onChange:e=>setV(e.target.value),placeholder:'Virat Kohli, gold price, Hyderabad…','aria-label':'A word or name to follow',enterKeyHint:'done',autoCorrect:'off'}),h('button',{className:'fp-go',type:'submit',disabled:!clean(v)},'Follow')),
    ideas.length?h('div',{className:'fp-tags fp-idea'},h('small',null,'In today’s news'),ideas.map(t=>h('button',{key:t,onClick:()=>add(t)},'+ '+t))):null);
}

/* ---------- the widget ---------- */
const TOPIC_IDEAS=['Hyderabad','Telangana','Cricket','Gold','AI','Elections','Cinema','Jobs','Weather','Health','Business'];
function Widget({T,w,ctx,onCfg}){
  const k=K(),st=window.InstaNews.useStore(),[prefs,setPrefs]=k.usePrefs();k.useNewsBoot();
  useEffect(()=>{const f=()=>{if(!document.hidden)window.InstaNews.refresh(false)};document.addEventListener('visibilitychange',f);return()=>document.removeEventListener('visibilitychange',f)},[]);
  const R=useReading({T,ctx,prefs}),{lang,flipLang,hidden,saveHidden,savedUrls,talk,speak,isSaved,toggle,vars}=R,{fresh,since}=useFresh(st);
  const cfg=w.cfg||{},size=w.size||'m',ly=size==='s'?'slim':LAYOUTS.some(x=>x[0]===cfg.layout)?cfg.layout:'brief',follow=cfg.follow||[];
  const papers=k.PAPER_KEYS.filter(x=>prefs.papers[x]&&k.listOf(st,x).length),[pick,setPick]=useState(false);
  const [tab,setTabS]=useState(()=>{const t=get(TAB_KEY+w.id,'all');return t==='new'?'all':t}),tb=['saved','new','big','follow'].includes(tab)||GROUPS[tab]||papers.includes(tab)?tab:'all',onePaper=papers.includes(tb);
  const [cur,setCur]=useState({}),[auto,setAuto]=useState(false),[menu,setMenu]=useState(false),[undo,setUndo]=useState(null),[q,setQ]=useState(null);
  /* stories opened before Home did are left out; the ones you open now stay put (green) until next time */
  const old=useRef(null);if(!old.current)old.current=k.readIds();
  const lib=(ctx.data&&ctx.data.articles)||[];
  const saved=useMemo(()=>{const f=new Set(savedUrls);return lib.filter(a=>!a.routineOnly&&!a.archived&&!a.isEdition&&a.url&&(hostPaper(a.url)||f.has(a.url))).sort((a,b)=>(b.addedAt||0)-(a.addedAt||0)).slice(0,60).map(a=>({t:'saved',a}))},[lib,savedUrls]);
  const nKey=[st.at,...papers.map(x=>k.listOf(st,x).length)].join(),asNews=l=>l.map(e=>({t:'news',e}));
  const newsFor=p=>{let l=pickNews(st,prefs,p,id=>old.current.has(String(id)));if(l.length<4)l=pickNews(st,prefs,p,()=>false);return asNews(l)};
  const every=useMemo(()=>everyEntry(st,prefs),[nKey,prefs]);
  const newList=useMemo(()=>since?asNews(every.filter(e=>fresh(e.s)).slice(0,MAX)):[],[every,fresh,since]);
  const listFor=t=>t==='saved'?saved:t==='new'?newList:t==='big'?asNews(every.filter(e=>e.c).sort((a,b)=>b.c.papers.length-a.c.papers.length||b.score-a.score).slice(0,60))
    :t==='follow'?asNews(follow.length?every.filter(e=>follow.some(x=>follows(e,x))).slice(0,MAX):[]):newsFor(t);
  /* the order is worked out once per refresh; hiding a story only takes it out */
  const order=useMemo(()=>listFor(tb),[nKey,prefs,tb,tb==='saved'?saved:0,tb==='new'?newList:0,tb==='follow'?follow.join('|'):0]),list=useMemo(()=>order.filter(d=>!hidden[idOf(d)]),[order,hidden]);
  const ideas=useMemo(()=>tb!=='follow'?[]:TOPIC_IDEAS.filter(t=>!follow.some(x=>clean(x)===clean(t))).map(t=>[t,every.filter(e=>follows(e,t)).length]).filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]).slice(0,7).map(x=>x[0]),[tb,every,follow.join('|')]);
  const pages=useMemo(()=>ly==='papers'?papers.map(p=>({k:p,list:newsFor(p).filter(d=>!hidden[idOf(d)])})):[],[ly,nKey,prefs,hidden]);
  const rowsN=size==='l'?10:6,[nl,setNl]=useState(rowsN);useEffect(()=>setNl(rowsN),[rowsN]);
  const flat=ly==='papers'||ly==='list'||ly==='brief';
  const at=Math.max(0,list.findIndex(d=>idOf(d)===cur[tb])),shown=Math.min(list.length,Math.max(N0,at+3));
  const items=list.slice(0,flat?nl:shown).map(d=>view(d,lang)),now=items[at];
  const setAt=i=>{if(list[i])setCur(c=>Object.assign({},c,{[tb]:idOf(list[i])}))};
  /* search */
  const hits=useMemo(()=>q&&clean(q).length>1?asNews(every.filter(e=>found(wordsOf(e),q)).slice(0,60)):[],[q,every]),hitViews=hits.slice(0,nl).map(d=>view(d,lang));
  /* English headlines for the Telugu stories on screen */
  const near=q!=null?hits.slice(0,nl):ly==='papers'?pages.slice(0,3).flatMap(g=>k.PAPERS[g.k].lang==='te'?g.list.slice(0,3):[]):flat?list.slice(0,nl):list.slice(at,at+3),want=(lang==='te'?[]:near).filter(d=>d.t==='news'&&k.isTe(d.e.s));
  useEffect(()=>{want.forEach(d=>k.wantEn(d.e.s,d.e.s.desc))},[want.map(idOf).join()]);
  const hide=v=>{vib(6);speak(null);const i=at;saveHidden(Object.assign({},hidden,{[v.id]:Date.now()}));setUndo(v.id);const nx=list[i+1]||list[i-1];if(nx)setCur(c=>Object.assign({},c,{[tb]:idOf(nx)}))};
  useEffect(()=>{if(!undo)return;const t=setTimeout(()=>setUndo(null),5000);return()=>clearTimeout(t)},[undo]);
  /* auto-play: waits while Home is hidden, scrolled away or a story is open */
  const box=useRef(null),bar=useRef(null),canAuto=auto&&!flat&&q==null&&items.length>1&&!R.rd;
  useEffect(()=>{if(!canAuto)return;let t=0;const iv=setInterval(()=>{const r=box.current&&box.current.getBoundingClientRect();if(document.hidden||!r||r.bottom<80||r.top>innerHeight-80||document.querySelector('[role=dialog]'))return;
    t+=200;if(bar.current)bar.current.style.width=Math.min(100,t/AUTO*100)+'%';if(t>=AUTO)setAt((at+1)%items.length)},200);return()=>clearInterval(iv)},[canAuto,at,items.length,tb]);
  const pct=canAuto?0:items.length?(at+1)/items.length*100:0;
  useEffect(()=>{if(bar.current)bar.current.style.width=pct+'%'});
  const open=(l,i,label,onBack)=>{setMenu(false);setAuto(false);R.open(l,i,label,onBack)};
  const openNews=p=>{vib(5);setMenu(false);try{sessionStorage.setItem('insta_news_tab','shorts');sessionStorage.removeItem('insta_news_quick')}catch(e){}if(prefs.paper!==p)setPrefs({paper:p});ctx.openScope('news')};
  const setTab=id=>{speak(null);put(TAB_KEY+w.id,id);setTabS(id);setNl(rowsN)},setFollow=l=>onCfg({follow:l});
  const tabs=[['all','All'],newList.length?['new','New '+(newList.length>99?'99+':newList.length)]:null,['big','Big stories'],['follow','Following'],['te','Telugu'],['en','English'],['pick',onePaper?k.PAPERS[tb].name:'Papers'],['saved','Saved']].filter(Boolean);
  const tabRef=useRef(null);useMouseDrag(tabRef,'x',()=>1);useEffect(()=>{const el=tabRef.current,b=el&&el.querySelector('[aria-pressed=true]');if(b&&(b.offsetLeft<el.scrollLeft||b.offsetLeft+b.offsetWidth>el.scrollLeft+el.clientWidth))el.scrollLeft=b.offsetLeft-60},[tb,size]);
  const ago=st.at?Math.max(0,Math.round((Date.now()-st.at)/60000)):null,label=tb==='saved'?'Saved':tb==='big'?'Big stories':tb==='follow'?'Following':tb==='new'?'New':'News';
  const Lay=ly==='stack'?Stack:Slider;
  const listen=l=>l.length>1&&!R.play&&size!=='s'?h('button',{className:'fp-ln',onClick:()=>{vib(5);R.playFrom(l.slice(0,15),0)}},I.listen(),h('span',null,'Play headlines')):null;
  const nothing=tb==='saved'?'News you save shows up here.':tb==='follow'&&st.at?(follow.length?'Nothing about '+(follow.length>1?'these':follow[0])+' in today’s papers yet.':null):tb==='big'&&st.at?'No story is in several papers yet.':tb==='new'&&st.at?'You’ve seen everything new.':'';
  const searching=q!=null;
  const news=searching?h(Fragment,{key:'q'},hits.length?h(Rows,{items:hitViews,onOpen:i=>open(hits,i,'Search'),fresh,more:nl<hits.length,onMore:()=>{vib(4);setNl(nl+10)}}):clean(q).length>1?h('div',{className:'fp-empty'},'No story in today’s papers mentions “'+q.trim()+'”.'):null,
      clean(q).length>1?h('div',{className:'fp-ac'},h('button',{className:'fp-ln',onClick:()=>{const t=q.trim();if(!follow.some(x=>clean(x)===clean(t)))setFollow(follow.concat(t.slice(0,40)));setQ(null);setTab('follow')}},h('span',null,'Follow “'+q.trim()+'”'))):null)
    :ly==='papers'?h(Papers,{key:'pp',pages:pages.map(g=>({k:g.k,items:g.list.slice(0,size==='l'?5:3).map(d=>view(d,lang))})),onAll:openNews,onOpen:(j,i)=>open(pages[j].list,i,k.PAPERS[pages[j].k].name)})
    :h(Fragment,{key:'n'+ly+tb},tb==='follow'&&size!=='s'?h(Follow,{list:follow,onSet:setFollow,ideas}):null,
      flat&&items.length?h(Fragment,null,h(ly==='brief'?Brief:Rows,{items,fresh,talk,onOpen:i=>open(list,i,label)}),
        h('div',{className:'fp-ac'},nl<Math.min(list.length,60)?h('button',{className:'fp-ln',onClick:()=>{vib(4);setNl(nl+6)}},'Show more'):null,listen(list)))
      :items.length?h(Fragment,null,
        h(Lay,{key:ly+tb,items,at,peek:ly==='peek',label:'Top stories',onAt:i=>{if(talk&&!R.play)speak(null);setAt(i)},onOpen:i=>open(list,i,label,n=>setAt(n)),onSave:v=>{if(!isSaved(v))toggle(v)}}),
        ly==='cover'?h(Film,{items,at,read:id=>k.isRead(id),onPick:i=>{vib(4);setAt(i)}}):null,
        h('div',{className:'fp-pr','aria-hidden':true},h('i',{ref:bar})),
        size==='s'?null:h('div',{className:'fp-ac'},h('button',{className:'fp-go',onClick:()=>open(list,at,label,n=>setAt(n))},'Read here'),
          h('button',{className:'fp-ic','aria-label':'Listen','aria-pressed':talk===now.id,onClick:()=>speak(talk===now.id?null:now)},I.listen()),
          h('button',{className:'fp-ic','aria-label':'Save','aria-pressed':isSaved(now),onClick:()=>toggle(now)},I.save(isSaved(now))),
          tb==='saved'?null:h('button',{className:'fp-ic','aria-label':'Hide this story',onClick:()=>hide(now)},I.x())))
      :nothing===null?null:h('div',{className:'fp-empty'},nothing||(st.loading||!st.at&&!st.err?'Fetching today’s papers…':h(Fragment,null,st.err||'No stories here right now.',h('button',{className:'fp-ln',onClick:()=>window.InstaNews.refresh(true)},'Try again')))));
  const upd=st.loading?'Updating…':ago==null?'Today’s news':ago<2?'Just now':ago<90?ago+' min ago':Math.round(ago/60)+' h ago';
  const HW=window.InstaHomeWidgets;
  const mItem=(name,fn)=>h('button',{onClick:()=>{setMenu(false);fn()}},name);
  return h('section',{ref:box,className:'fp fp-w fp-'+ly+' fp-z'+size,style:vars,'aria-label':'Front Page',onKeyDown:e=>{if(e.key==='Escape'){setMenu(false);setQ(null)}}},
    h('div',{className:'fp-card'},searching?h('div',{className:'fp-hd fp-qq'},h('input',{type:'search',value:q,autoFocus:true,onChange:e=>{setQ(e.target.value);setNl(rowsN)},placeholder:'Search today’s papers','aria-label':'Search today’s papers',enterKeyHint:'search',autoCorrect:'off'}),h('button',{className:'fp-ic','aria-label':'Close search',onClick:()=>{vib(4);setQ(null);setNl(rowsN)}},I.x()))
    :h('div',{className:'fp-hd'},h('div',null,h('h2',{className:'fp-h'},'Front Page'),h('small',null,new Date().toLocaleDateString([],{weekday:'short',day:'numeric',month:'short'})+' · '+upd)),
      h('button',{className:'fp-ic','aria-label':'Search the news',onClick:()=>{vib(5);speak(null);setMenu(false);setNl(rowsN);setQ('')}},I.find()),
      h('button',{className:'fp-ic fp-tx','aria-label':'Telugu headlines in Telugu','aria-pressed':lang==='te',onClick:flipLang},'తె'),
      h('button',{className:'fp-ic','aria-label':'Layout and more','aria-expanded':menu,onClick:()=>{vib(5);setMenu(!menu)}},I.dots()),minBtn()),
    ly==='papers'||size==='s'||searching?null:h('div',{ref:tabRef,className:'fp-tb',role:'group','aria-label':'Which news'},tabs.map(([id,name])=>h('button',{key:id,'aria-pressed':id==='pick'?onePaper:tb===id,'aria-haspopup':id==='pick'?'dialog':undefined,onClick:()=>{vib(4);id==='pick'?setPick(true):setTab(id)}},h('span',null,name,id==='pick'?h('i',{'aria-hidden':true},' ▾'):null)))),
    news,R.player),
    menu?h(Fragment,null,h('div',{className:'fp-sc',onClick:()=>setMenu(false)}),h('div',{className:'fp-mn'},
      size==='s'?null:h('div',{className:'fp-ly',role:'group','aria-label':'Layout'},LAYOUTS.map(([id,name])=>h('button',{key:id,'aria-pressed':ly===id,onClick:()=>{vib(5);speak(null);setMenu(false);onCfg({layout:id})}},name))),
      flat||items.length<2?null:mItem(auto?'Stop moving on by itself':'Move on by itself',()=>{vib(5);setAuto(!auto)}),
      mItem('Refresh news',()=>window.InstaNews.refresh(true)),h('button',{onClick:()=>openNews('all')},'Open Newspaper'),
      Object.keys(hidden).length?mItem('Bring back hidden stories',()=>saveHidden({})):null)):null,
    undo?h('div',{className:'fp-to',role:'status'},h('span',null,'Story hidden'),h('button',{onClick:()=>{const o=Object.assign({},hidden);delete o[undo];saveHidden(o);setCur(c=>Object.assign({},c,{[tb]:undo}));setUndo(null)}},'Undo')):null,
    ctx.hasHot||searching?null:cfg.trMin?h(HW.MinBar,{T,name:'Trending',ic:'flame',col:'#ff6b3d',style:{width:'100%',margin:0},onOpen:()=>onCfg({trMin:false})}):h(HW.MinCtx.Provider,{value:{name:'Trending',fn:()=>onCfg({trMin:true})}},h(Trending,{ctx,st,prefs,hidden,lang,rows:size==='s'?3:size==='l'?8:5,onOpen:(l,i)=>open(l,i,'Trending'),onAll:()=>{vib(5);ctx.trendProps.onSeeAll()}})),
    pick?h(PaperPick,{T,vars,cur:tb,prefs,setPrefs,st,onPick:id=>{setPick(false);setTab(id)},onClose:()=>setPick(false)}):null,
    R.reader);
}

/* ---------- All trending, as a widget of its own ---------- */
function HotWidget({T,w,ctx}){
  const k=K(),st=window.InstaNews.useStore(),[prefs]=k.usePrefs();k.useNewsBoot();const R=useReading({T,ctx,prefs});
  return h('section',{className:'fp fp-w fp-hot',style:R.vars,'aria-label':'All trending'},
    h(Trending,{ctx,st,prefs,hidden:R.hidden,lang:R.lang,rows:w.size==='s'?3:w.size==='l'?15:8,onOpen:(l,i)=>R.open(l,i,'Trending'),onAll:()=>{vib(5);ctx.trendProps.onSeeAll()}}),R.reader);
}
function Film({items,at,read,onPick}){
  const ref=useRef(null);
  useEffect(()=>{const el=ref.current,b=el&&el.children[at];if(b)el.scrollTo({left:b.offsetLeft-el.clientWidth/2+40,behavior:calm()?'auto':'smooth'})},[at]);
  return h('div',{ref,className:'fp-film'},items.map((v,i)=>h('button',{key:v.id,'aria-label':'Story '+(i+1)+': '+v.title,'aria-current':i===at,className:v.s&&read(v.id)?'fp-seen':undefined,onClick:()=>onPick(i)},h(Pic,{v:{img:v.fb||v.img,src:v.src,tint:v.tint}}),h('em',null,i+1))));
}

const CSS=`
.fp,.fp *{box-sizing:border-box}.fp>*{min-width:0}.fp{color:var(--ink)}
.fp button{min-height:44px;touch-action:manipulation;text-align:left}.fp :focus-visible{outline:3px solid #2f7de1;outline-offset:-3px}.fp :focus:not(:focus-visible),.fp .fp-fd:focus{outline:none}
.fp-h{font-family:Lora,Georgia,serif;font-weight:700;line-height:1.2;margin:0;text-wrap:balance;overflow-wrap:anywhere}.fp p{margin:0}.fp small{font-size:13px;color:var(--sub)}
.fp-w{position:relative;margin:0 16px 14px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}.fp-card{background:var(--card);border-radius:28px;overflow:hidden;min-width:0}
.fp-hd{display:flex;align-items:center;padding:14px 8px 2px 18px}.fp-hd>div{flex:1;min-width:0}.fp-hd .fp-h{font-size:27px;letter-spacing:-.4px;line-height:1.15;white-space:nowrap}.fp-hd small{display:block;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp .fp-hd>.fp-ic:not([aria-pressed=true]){background:none}
.fp .fp-ic{width:44px;height:44px;border-radius:22px;background:var(--in);display:grid;place-items:center;flex:none}.fp .fp-ic[aria-pressed=true]{background:var(--red);color:#fff}.fp-tx{font-weight:700;font-size:16px}
.fp .fp-ly{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:6px 10px 10px;border-bottom:1px solid var(--line);margin-bottom:4px}.fp .fp-mn .fp-ly button{padding:0;text-align:center;border-radius:12px;background:var(--in);font-weight:700;font-size:13px}.fp .fp-mn .fp-ly [aria-pressed=true]{background:var(--red);color:#fff}
.fp-pt{overflow-x:auto;overflow-y:hidden;scrollbar-width:none}.fp-pt::-webkit-scrollbar{display:none}.fp-tb,.fp-ch{display:flex;overflow-x:auto;scrollbar-width:none;padding:2px 12px 8px}.fp-tb::-webkit-scrollbar,.fp-ch::-webkit-scrollbar{display:none}.fp-tb button,.fp-ch button{flex:none;display:flex;align-items:center;font-size:14px;font-weight:650;color:var(--sub)}.fp-tb button>span,.fp-ch button>span{padding:7px 13px;border-radius:17px;white-space:nowrap}.fp-tb [aria-pressed=true]>span,.fp-ch [aria-pressed=true]>span{background:var(--ink);color:var(--bg)}.fp-tb i{font-style:normal;font-size:11px}.fp-pt{display:grid}.fp-pt{margin:0 12px 10px;border-bottom:1px solid var(--line);position:relative}
.fp-sl,.fp-film{display:flex;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:none}.fp-sl::-webkit-scrollbar,.fp-film::-webkit-scrollbar,.fp-fd::-webkit-scrollbar{display:none}
.fp-sl{scroll-snap-type:x mandatory}.fp-sl>article{flex:none;width:100%;height:280px;scroll-snap-align:center;scroll-snap-stop:always;position:relative;overflow:hidden;color:#fff;background:#222;cursor:pointer}.fp-zl .fp-sl>article{height:340px}
.fp-pic{position:absolute;inset:0;overflow:hidden}.fp-sl>article>.fp-pic{will-change:transform}.fp-nopic{position:absolute;inset:0;display:grid;place-items:center;color:#fff9;font-size:30px;font-weight:800}
.fp-fade{position:absolute;inset:auto 0 0;padding:80px 16px 14px;background:linear-gradient(#0000,#000c 45%,#000e);display:grid;gap:8px}.fp-fade .fp-h{font-size:23px;line-height:1.26;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.fp-y{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13.5px;font-weight:600}.fp-when{white-space:nowrap}
.fp-src{display:inline-flex;align-items:center;gap:7px;font-weight:700;font-size:14px;min-width:0}.fp-src>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp-src i{width:24px;height:24px;border-radius:7px;display:grid;place-items:center;color:#fff;font-size:10.5px;letter-spacing:-.3px;font-style:normal;flex:none;box-shadow:0 0 0 1px #fff5}
.fp-peek .fp-sl{padding:3px 8%;gap:12px}.fp-peek .fp-sl>article{border-radius:22px}.fp-slim .fp-sl>article{height:118px}.fp-slim .fp-fade{inset:0;padding:10px 16px;align-content:center;background:linear-gradient(90deg,#000d 40%,#0006)}.fp-slim .fp-fade .fp-h{font-size:18px;-webkit-line-clamp:2}
.fp-film{gap:6px;padding:10px 12px 4px}.fp-film button{flex:none;width:46px;height:46px;position:relative;border-radius:11px;overflow:hidden;transition:width .25s}.fp-film [aria-current=true]{width:80px;box-shadow:inset 0 0 0 3px var(--red)}.fp-film [aria-current=true] .fp-pic{inset:3px;border-radius:8px}
.fp-film em{position:absolute;left:0;bottom:0;background:#000b;color:#fff;font:700 12px/19px system-ui;min-width:20px;text-align:center;border-radius:0 8px 0 0}.fp-film .fp-seen em{background:#1a7f42}
.fp-pr{height:4px;margin:8px 12px 6px;border-radius:2px;background:var(--line);overflow:hidden}.fp-pr i{display:block;height:100%;width:0;background:var(--mark)}.fp-zs .fp-pr{margin-bottom:12px}
.fp-ac{display:flex;gap:7px;padding:4px 12px 13px}.fp .fp-go{flex:1.2;background:var(--red);color:#fff;border-radius:22px;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center;gap:5px;padding:0 12px;min-width:0;white-space:nowrap}
.fp .fp-ln{flex:1;background:var(--in);border-radius:22px;font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;gap:4px;padding:0 10px;min-width:0}.fp-ln span,.fp-go span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fp-ln svg,.fp-go svg{flex:none}.fp .fp-lk .fp-ln span{white-space:normal;font-size:13px;line-height:1.15;text-align:center}
.fp-stk{position:relative;height:302px;margin:0 18px;touch-action:pan-y}.fp-zl .fp-stk{height:362px}.fp-stk article{position:absolute;inset:0 0 22px;border-radius:22px;overflow:hidden;color:#fff;background:#222;box-shadow:0 5px 16px #0003;transform-origin:50% 100%;cursor:grab}.fp-stamp{position:absolute;top:16px;padding:6px 14px;border-radius:20px;font-weight:700;background:#141414;color:#fff;opacity:0}
.fp-pt{margin-bottom:0}.fp-pt button{display:grid;justify-items:center;gap:4px;padding:6px 2px 8px;font-size:13px;font-weight:700;color:var(--sub)}.fp-pt [aria-pressed=true]{color:var(--ink)}.fp-pt button>span:last-child{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp-pt b{position:absolute;left:0;bottom:0;height:3px;background:var(--mark)}
.fp-sl>section{flex:none;width:100%;scroll-snap-align:center;scroll-snap-stop:always;padding:2px 16px 8px}.fp .fp-rw{display:grid;grid-template-columns:minmax(0,1fr) 84px;gap:12px;align-items:center;width:100%;min-height:88px;padding:10px 0;border-bottom:1px solid var(--line)}.fp-rw .fp-h{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-size:16.5px;line-height:1.3}.fp-rw .fp-pic{position:relative;inset:auto;height:66px;border-radius:12px}.fp-all{color:var(--mark);font-weight:700;font-size:14px}
.fp-rows{padding:0 16px 4px}.fp-by{display:flex;align-items:center;gap:8px;margin-top:6px;min-width:0}.fp-by small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp-by .fp-src{font-size:13px;gap:6px;flex:0 1 auto}.fp-by .fp-src i{width:20px;height:20px;border-radius:6px;font-size:10px}.fp .fp-rw.fp-rk{grid-template-columns:30px minmax(0,1fr) 60px}.fp-rk .fp-n{font-size:22px;text-align:center}.fp .fp-rk{min-height:78px}.fp-rk .fp-pic{height:60px;border-radius:14px}.fp-rk .fp-h{-webkit-line-clamp:2;font-size:16px}.fp-tr .fp-by small{color:var(--mark);font-weight:600}.fp-by .fp-src{max-width:100%;flex-shrink:0}
.fp-pk{padding:0 16px calc(18px + env(safe-area-inset-bottom))}.fp-pk h3{font-size:13px;color:var(--sub);margin:12px 0 7px}.fp-pg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fp-pg button{display:flex;align-items:center;justify-content:space-between;gap:6px;background:var(--in);border-radius:14px;padding:9px 10px;min-height:50px;box-shadow:inset 0 0 0 2px transparent}.fp-pg [aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--mark)}.fp-pg .fp-src>span{white-space:normal;line-height:1.2;font-size:13.5px}.fp-pg .fp-off{opacity:.55}.fp-pk>.fp-ln{width:100%;margin-top:14px}
.fp-empty{padding:26px 16px 30px;color:var(--sub);font-size:15px;display:grid;gap:12px}
.fp-sc{position:fixed;inset:0;z-index:4}.fp-mn{position:absolute;right:12px;top:60px;z-index:5;background:var(--bg);border-radius:16px;padding:6px 0;box-shadow:0 10px 30px #0006;width:264px}.fp-mn button{display:block;width:100%;padding:0 16px;font-weight:600;font-size:15px}
.fp-to{position:absolute;left:14px;right:14px;top:300px;z-index:4;background:var(--ink);color:var(--bg);border-radius:16px;padding:2px 4px 2px 16px;display:flex;align-items:center;font-size:14px}.fp-to span{flex:1}.fp-to button{padding:0 14px;font-weight:700}
.fp-thd{display:flex;align-items:center;justify-content:space-between;padding:12px 12px 2px 18px}.fp-thd .fp-h{font-size:22px;letter-spacing:-.3px}.fp-thd .fp-h{flex:1}.fp-thd>div{display:flex;background:var(--in);border-radius:22px}.fp .fp-thd button{padding:0 14px;border-radius:22px;font-size:14px;font-weight:700;color:var(--sub)}.fp .fp-thd [aria-pressed=true]{background:var(--ink);color:var(--bg)}
.fp-n{font:700 36px/1 Lora,Georgia,serif;min-width:24px}
.fp .fp-tnone{color:var(--sub);font-size:14px;padding:14px 16px}
.fp-in{position:fixed;inset:0;z-index:58;background:var(--bg);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);animation:fp-up .26s cubic-bezier(.2,.8,.2,1)}@keyframes fp-up{from{transform:translateY(60px);opacity:0}}
.fp-it{display:flex;align-items:center;gap:8px;padding:6px 12px 8px;flex:none}.fp-it>span{flex:1;font-weight:700;font-size:15px}
.fp-fd{flex:1;min-height:0;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none}.fp-fd>article{height:100%;scroll-snap-align:start;scroll-snap-stop:always;display:flex;flex-direction:column;overflow:hidden}
.fp-p{position:relative;flex:0 0 31%;cursor:pointer}.fp-pl{position:absolute;inset:0;margin:auto;width:60px;height:60px;border-radius:30px;background:#000a;color:#fff;display:grid;place-items:center}
.fp-bd{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:14px 18px calc(10px + env(safe-area-inset-bottom))}.fp-bd>*{flex:none}.fp-bd>.fp-h{font-size:22px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.fp-bd>p{flex:0 1 auto;min-height:0;font-size:16px;line-height:25px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:7}.fp-big .fp-bd>.fp-h{font-size:25px}.fp-big .fp-bd>p{font-size:19px;line-height:29px;-webkit-line-clamp:6}
.fp-why{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fp-why div{background:var(--in);border-radius:14px;padding:8px 12px;font-size:13px;line-height:1.35}.fp-why b{display:block;font-size:18px}
.fp-al{display:flex;flex-wrap:wrap;gap:0 14px;align-items:center;font-size:14px}.fp-al button{font-weight:700;text-decoration:underline;text-underline-offset:4px}.fp-lk{margin-top:auto;display:flex;gap:7px}.fp-up{text-align:center}
.fp-bf{padding:0 10px}.fp .fp-hero{position:relative;display:block;width:100%;height:330px;border-radius:22px;overflow:hidden;color:#fff;background:#222}.fp-zl .fp-hero{height:390px}
.fp-hc{position:absolute;inset:auto 0 0;display:block;padding:96px 16px 15px;background:linear-gradient(#0000,#0009 42%,#000d)}.fp-hc .fp-h{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;font-size:25px;line-height:1.24;letter-spacing:-.2px}.fp-hc .fp-by{margin-top:10px}.fp .fp-hc small{color:#fffc}.fp-hc .fp-ran i{box-shadow:0 0 0 2px #0009}
.fp-duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}.fp-duo button{display:flex;flex-direction:column;min-width:0;padding:0 0 8px}.fp-duo .fp-pic{position:relative;inset:auto;flex:none;width:100%;height:112px;border-radius:18px;margin-bottom:9px}.fp-duo .fp-h{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;font-size:16px;line-height:1.3;padding:0 4px}.fp-duo .fp-by{margin-top:auto;padding:7px 4px 0}
.fp-duo .fp-ran i:nth-child(n+3){display:none}.fp-rk .fp-by{flex-wrap:nowrap!important}.fp-tr .fp-rk .fp-by .fp-src{flex:0 1 auto;min-width:56px}.fp-tr .fp-rk .fp-by small{flex:0 0 auto;max-width:calc(100% - 64px)}
.fp-bf .fp-rows{padding:0 4px;border-top:1px solid var(--line);margin-top:6px}.fp-ac .fp-ln{min-height:44px}
.fp-rows>button:last-child{border-bottom:0}.fp-on .fp-h{color:var(--mark)}.fp-hero.fp-on .fp-h{color:#ffb3b1}.fp-dot{display:inline-block;width:9px;height:9px;border-radius:5px;background:#2f7de1;margin:0 7px 1px 0}
.fp-ran{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:700;white-space:nowrap;flex:none}.fp-ran>span{display:flex}.fp-ran i{width:20px;height:20px;border-radius:6px;display:grid;place-items:center;color:#fff;font-size:10px;font-style:normal;letter-spacing:-.3px;box-shadow:0 0 0 2px var(--card)}.fp-ran i+i{margin-left:-5px}
.fp-mv{display:block;font:700 11.5px/1 system-ui;margin-top:6px;white-space:nowrap}.fp-mu{color:var(--up)}.fp-md{color:var(--sub)}.fp-mn1{color:var(--mark)}.fp-spk{flex:none;color:var(--mark)}.fp-bd .fp-spk{color:var(--mark);width:60px;height:21px}
.fp-tft{display:flex;gap:8px;padding:10px 16px 0}.fp-tft button{flex:1;min-width:0;text-align:center;border-radius:22px;background:var(--in);font-size:14px;font-weight:700;padding:0 8px}.fp-tr{padding-bottom:16px}
.fp input{flex:1;min-width:0;height:44px;border:0;border-radius:14px;background:var(--in);color:var(--ink);padding:0 14px;font-size:16px;-webkit-appearance:none}.fp input::placeholder{color:var(--sub)}.fp-qq{padding:11px 12px 9px}
.fp-fo{padding:2px 16px 8px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px}.fp-fo p{font-size:14.5px;line-height:1.45;color:var(--sub)}.fp-fo form{display:flex;gap:8px}.fp .fp-fo .fp-go{flex:none;padding:0 18px}.fp-go:disabled{opacity:.45}.fp-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.fp-tags button{display:flex;align-items:center;gap:8px;padding:0 14px;border-radius:22px;background:var(--ink);color:var(--bg);font-size:14px;font-weight:700}.fp-idea button{background:var(--in);color:var(--ink)}.fp-idea small{flex:1 1 100%}
.fp-plr{display:flex;align-items:center;gap:8px;margin:0 12px 13px;padding:8px 8px 8px 16px;border-radius:18px;background:var(--in)}.fp-plr>span{flex:1;min-width:0}.fp-plr b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp-plr small{display:block}
.fp-empty{padding-top:16px}
@media(max-width:350px){.fp .fp-hd>.fp-ic{width:37px}.fp-hd{padding-left:14px}.fp .fp-lk .fp-go{padding:0 8px;font-size:14px}.fp .fp-lk .fp-ln{padding:0 6px}.fp-lk .fp-ln svg{display:none}.fp .fp-lk .fp-ln span{font-size:12px}.fp-hd .fp-h{font-size:19px}.fp-hd small{white-space:nowrap;font-size:12px}}
@media(max-height:700px){.fp-p{flex-basis:23%}.fp-bd{gap:7px;padding-top:10px}.fp-bd>p{-webkit-line-clamp:4}.fp-big .fp-p{flex-basis:14%}.fp-big .fp-bd>p{-webkit-line-clamp:3}.fp-bd>.fp-h{-webkit-line-clamp:3}}
@media(prefers-reduced-motion:reduce){.fp *,.fp-in{transition:none!important;animation:none!important}}`;
try{if(!document.getElementById('insta-fp-css')){const s=document.createElement('style');s.id='insta-fp-css';s.textContent=CSS;document.head.appendChild(s)}}catch(e){}
window.InstaFrontPage={Widget,HotWidget,LAYOUTS,_pick:pickNews,_view:view};
})();
