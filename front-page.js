/* Evolve — Home › Front Page: the news widget
   News on top, Trending as its own dark section below.
   - Six layouts, picked in the widget (kept in cfg.layout): List (plain rows, Trending too: nothing slides) · Peek (cards with the next one showing) · Stack (swipe left = next,
     right = save) · Cover (one big cover with a strip of pictures) · Papers (a page per newspaper) · Slim.
   - Tabs: All · Telugu · English · Papers (every paper by name, and on/off) · Saved (news saved in your Library). The papers take turns.
   - Tap a story: the full-screen short-news reader, swipe up for the next one, through all of today's stories.
     It opens the full story in the app, the original in the in-app browser, the same story in the other papers and Compare.
   - Trending: Google's top searches in India (trending.js), the fastest posts from your accounts, and Eenadu's own trending
     list, taking turns. All · News · Videos. Videos play in My Routine's player.
   S = Slim without the layout row · M · L = taller pictures.
   Stories you opened are left out the next time Home opens; ones you hide stay hidden for 4 days.
   Loaded after paper-shorts.js (its store and pieces come from InstaNews._kit) and before app.js. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useLayoutEffect,useMemo,useRef}=React;
const HOUR=3600000,DAY=24*HOUR,MAX=150,N0=12,AUTO=6000;
const LAYOUTS=[['list','List'],['peek','Peek'],['stack','Stack'],['cover','Cover'],['papers','Papers'],['slim','Slim']];
const LANG_KEY='insta_fp_lang',HID_KEY='insta_fp_hidden',TAB_KEY='insta_fp_tab_',SAVED_KEY='insta_fp_saved',BIG_KEY='insta_fp_big';
const A=(c,a)=>typeof hexA==='function'?hexA(c,a):c;
const vib=n=>{try{vibrate&&vibrate(n)}catch(e){}};
const get=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const calm=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
const K=()=>window.InstaNews._kit;
/* links open inside the app, in its own browser */
const openLink=u=>{if(window.instaOpenInApp)window.instaOpenInApp(u);else window.open(u,'_blank','noopener')};
const clampI=(i,n)=>Math.max(0,Math.min(n-1,i));

/* ---------- icons ---------- */
const ic=(d,s,fill)=>h('svg',{width:s||21,height:s||21,viewBox:'0 0 24 24',fill:fill?'currentColor':'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},[].concat(d).map((x,i)=>h('path',{key:i,d:x})));
const I={play:s=>ic('M8 5l11 7-11 7z',s),pause:s=>ic(['M8 5v14','M16 5v14'],s),dots:()=>h('svg',{width:21,height:21,viewBox:'0 0 24 24',stroke:'currentColor',strokeWidth:3.5,strokeLinecap:'round','aria-hidden':true},h('path',{d:'M5 12h.01M12 12h.01M19 12h.01'})),
  listen:()=>ic(['M4 9v6h4l5 4V5L8 9z','M16.5 9a4 4 0 0 1 0 6'],21),save:on=>ic('M6 4h12v16l-6-4-6 4z',21,on),x:()=>ic(['M6 6l12 12','M18 6L6 18'],21),back:()=>ic('M15 5l-7 7 7 7',22),out:()=>ic(['M9 7h8v8','M17 7L7 17'],16)};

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

/* a search's news in English or Telugu (Google also sends Hindi, Bengali, Tamil…) */
const readable=x=>x.news.filter(n=>!/[\u0900-\u0BFF\u0C80-\u0DFF\u0600-\u06FF]/.test(n.title));
/* a video's own words up to its first link: after that come sponsors and socials */
const about=t=>{const x=t.split(/https?:\/\/|www\./)[0].replace(/[-_=*]{4,}[\s\S]*$/,'').slice(0,500);return x.length===t.length||x.length>=90?x.replace(/[^.!?…।]*:\s*$/,'').trim():''};
/* one shape for everything a card or the reader shows */
function view(d,lang){
  const k=K();
  if(d.t==='news'){const s=d.e.s,p=k.pk(s),P=k.PAPERS[p],c=k.clusters(k.now()).byStory[s.id]||d.e.c,art=d.art||{};
    const TE=k.isTe(s),tr=TE&&lang!=='te'?k.enOf(s):null,desc=s.desc||art.desc||(art.paras||[])[0]||'';
    const why=[];if(s.trendRank)why.push(['No. '+s.trendRank,'on Eenadu’s trending list']);if(c)why.push([c.papers.length+' papers','ran this story']);
    if(s.front)why.push(['Front page',s.state==='ap'?'Andhra Pradesh edition':'Telangana edition']);else if(s.print)why.push(['In print','in today’s paper']);
    if(s.ts)why.push([new Date(s.ts).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}),new Date(s.ts).toDateString()===new Date().toDateString()?'today':new Date(s.ts).toLocaleDateString([],{day:'numeric',month:'short'})]);
    return{id:String(s.id),kind:'news',url:s.url,title:tr&&tr.t||s.title,desc:tr&&tr.s||(tr&&tr.t?'':desc),wait:TE&&lang!=='te'&&!(tr&&tr.t),src:{name:P.name,mark:P.mark,col:P.col},
      img:p==='ee'?k.bigImg(s):s.img,fb:s.img,tint:k.TOPIC_COL[s.topic],when:k.ageLabel(s)||s.topic,why:why.slice(0,2),s,c,gn:!!s.gn,
      others:c?c.members.filter(m=>k.pk(m)!==p).filter((m,i,a)=>a.findIndex(x=>k.pk(x)===k.pk(m))===i):[]}}
  if(d.t==='saved'){const a=d.a,p=hostPaper(a.url),P=k.PAPERS[p];
    return{id:'a:'+a.id,kind:a.isVideo?'video':'saved',url:a.url,title:a.title||a.url,desc:a.excerpt||String(a.text||'').slice(0,400),src:P?{name:P.name,mark:P.mark,col:P.col}:{name:a.source||siteOf(a.url),mark:(a.source||siteOf(a.url)||'•')[0].toUpperCase(),col:'#6b3fa0'},
      img:a.image,when:'Saved',why:a.readMin?[[a.readMin+' min','to read'],['Saved','in your Library']]:[],artId:a.id,others:[]}}
  if(d.t==='search'){const x=d.x,n=readable(x)[0]||{};
    return{id:'g:'+x.term,kind:'search',url:n.url||'https://www.google.com/search?q='+encodeURIComponent(x.term),title:n.title||x.term,desc:'People in India are searching Google for “'+x.term+'”.'+(n.source?' '+n.source+' has the story.':''),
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

/* plain rows, for the List layout: news (source and time) and Trending (rank and why) */
function Rows({items,rank,onOpen,more,onMore}){
  return h('div',{className:'fp-rows'},items.map((v,i)=>h('button',{key:v.id,className:'fp-rw'+(rank?' fp-rk':''),onClick:()=>onOpen(i)},rank?h('span',{className:'fp-n'},i+1):null,
      h('span',null,h('b',{className:'fp-h',style:{fontFamily:tf(v.title)}},v.title),h('span',{className:'fp-by'},h(Src,{v}),h('small',null,rank?v.line:v.when))),h(Pic,{v:{img:v.fb||v.img,src:v.src,tint:v.tint}}))),
    more?h('button',{className:'fp-all fp-more',onClick:onMore},'Show more'):null);
}

/* ---------- Trending ---------- */
function useTrending(ctx,st,hidden){
  const [gs,setGs]=useState([]);const TR=window.InstaTrending;
  useEffect(()=>{let live=true;if(!TR||!TR.searchTrends)return;const go=()=>TR.searchTrends('IN').then(l=>{if(live)setGs(l)}).catch(()=>{});go();
    const back=()=>{if(!document.hidden)go()};document.addEventListener('visibilitychange',back);return()=>{live=false;document.removeEventListener('visibilitychange',back)}},[]);
  const posts=useMemo(()=>{if(!TR||!TR.rankWindow)return[];const b=ctx.brief||{},now=Date.now(),m=new Map();
    (b.items||[]).forEach(it=>{if(it.muted)return;((((b.feeds||{})[it.id])||{}).entries||[]).forEach(e=>{const t=e&&e.publishedMs||0;if(!e||!e.url||m.has(e.url)||t<now-30*DAY||t>now+HOUR)return;m.set(e.url,{e,it})})});
    const known=[...m.values()];let r=TR.rankWindow(known,DAY,now);if(r.posts.length<8)r=TR.rankWindow(known,3*DAY,now);
    const per={};return r.posts.sort((a,c)=>c.trend-a.trend).map(p=>{const t=p.vph?null:r.topics.find(x=>p._t.has(x.match)&&x.accounts>1);return p.vph||t?{t:'post',p,why:t?t.accounts+' accounts on “'+t.term+'”':''}:null})
      .filter(x=>x&&(per[x.p.it.id]=(per[x.p.it.id]||0)+1)<=2).slice(0,24)},[ctx.brief&&ctx.brief.feeds,ctx.brief&&ctx.brief.items]);
  const top=useMemo(()=>(st.stories||[]).filter(s=>s.trendRank).sort((a,b)=>a.trendRank-b.trendRank).map(s=>({t:'news',e:{s,c:null}})),[st.at,(st.stories||[]).length]);
  return useMemo(()=>{const q=[gs.filter(x=>!x.news.length||readable(x).length).map(x=>({t:'search',x})),posts,top].map(l=>l.filter(d=>!hidden[idOf(d)])),out=[];
    for(let i=0;i<24;i++)q.forEach(l=>{if(l[i])out.push(l[i])});return out},[gs,posts,top,hidden]);
}
const idOf=d=>d.t==='news'?String(d.e.s.id):d.t==='saved'?'a:'+d.a.id:d.t==='search'?'g:'+d.x.term:'p:'+d.p.e.url;
const isVid=d=>d.t==='post'&&window.InstaTrending.util.isYt(d.p);
function Trending({list,lang,flat,onOpen,onAll}){
  const [n,setN]=useState(5);
  const ref=useRef(null),[f,setF]=useState('All');useMouseDrag(ref,'x',stepX);
  const l=list.filter(d=>f==='All'||(f==='Videos')===isVid(d)).slice(0,12);
  /* the searches arrive after the rest: stay on No. 1 until you slide */
  const slid=useRef(false),first=l[0]&&idOf(l[0]);useLayoutEffect(()=>{if(!slid.current&&ref.current)ref.current.scrollLeft=0},[first]);
  const card=d=>{const v=view(d,lang);v.line=d.t==='news'?'No. '+d.e.s.trendRank+' on its trending list':v.reason;return v};
  return h('div',{className:'fp-tr',role:'region','aria-label':'Trending'},
    h('div',{className:'fp-thd'},h('h3',{className:'fp-h'},'Trending'),h('div',{role:'group','aria-label':'Show'},['All','News','Videos'].map(x=>h('button',{key:x,'aria-pressed':f===x,onClick:()=>{vib(4);setF(x);setN(5);if(ref.current)ref.current.scrollLeft=0}},x)))),
    flat&&l.length?h(Fragment,null,h(Rows,{items:l.slice(0,n).map(card),rank:true,onOpen:i=>onOpen(l,i),more:n<l.length,onMore:()=>{vib(4);setN(12)}}),n>=l.length?h('button',{className:'fp-all fp-more',onClick:onAll},'See all trending ›'):null):
    h('div',{ref,className:'fp-tl',onPointerDown:()=>{slid.current=true},onWheel:()=>{slid.current=true}},l.map((d,i)=>{const v=card(d);
      return h('button',{key:v.id,onClick:()=>onOpen(l,i)},h('span',{className:'fp-n'},i+1),h('span',null,h('strong',{style:{fontFamily:tf(v.title)}},v.title),h('small',{className:'fp-who'},v.src.name),h('small',null,v.line)),h(Pic,{v}))}),
      l.length?h('button',{className:'fp-tall',onClick:onAll},'See all trending ›'):h('p',{className:'fp-tnone'},f==='Videos'?'No videos yet. Add YouTube channels in My Routine and the fastest ones show here.':'Nothing trending yet.')));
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
  const main=v=>{vib(6);speak(null);if(v.gn)openLink(v.url);else if(v.kind==='news')setFull(v.s);else if(v.artId)ctx.openArticle(v.artId);else if(v.p){const ps=list.filter(d=>d.t==='post').map(d=>d.p);ctx.watch(ps,ps.indexOf(v.p))}else openLink(v.url)};
  const card=(d,j)=>{const v=view(Object.assign({art:d.t==='news'&&arts[d.e.s.id]},d),lang),on=talk===v.id;
    return h(Fragment,null,
      h('div',{className:'fp-p',onClick:()=>main(v)},h(Pic,{v}),v.p&&v.kind==='video'?h('span',{className:'fp-pl'},I.play(26)):null),
      h('div',{className:'fp-bd'},h('div',{className:'fp-y'},h(Src,{v}),h('span',{className:'fp-when'},v.when)),
        h('h2',{className:'fp-h',style:{fontFamily:tf(v.title)}},v.title),
        v.wait?h('small',null,'Translating to English…'):null,
        v.desc?h(Desc,{text:v.desc,big}):null,
        v.why.length?h('div',{className:'fp-why'},v.why.map((x,q)=>h('div',{key:q},h('b',null,x[0]),x[1]))):null,
        v.others.length||(v.links||[]).length?h('div',{className:'fp-al'},h('span',null,'Also in'),v.others.slice(0,3).map(m=>h('button',{key:m.id,onClick:()=>{vib(5);m.gn?openLink(m.url):setFull(m)}},k.PAPERS[k.pk(m)].name)),
          (v.links||[]).map(l=>h('button',{key:l.url,onClick:()=>{vib(5);openLink(l.url)}},l.name)),v.c&&v.others.length?h('button',{onClick:()=>{vib(5);setCmp({s:v.s,c:v.c})}},v.others.length>3?'All '+v.c.papers.length+' papers':'Compare'):null):null,
        h('div',{className:'fp-lk'},
          v.kind==='search'||v.gn?null:h('button',{className:'fp-go',onClick:()=>main(v)},v.kind==='news'?'Full story':v.kind==='saved'?'Read':v.kind==='video'?'Watch':'Open'),
          h('button',{className:v.kind==='search'||v.gn?'fp-go':'fp-ln',onClick:()=>{vib(5);speak(null);openLink(v.url)}},h('span',null,v.kind==='search'||v.gn?'Read at '+v.src.name:v.kind==='video'?'YouTube':v.app||v.src.name),I.out()),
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

/* ---------- the widget ---------- */
function Widget({T,w,ctx,onCfg}){
  const k=K(),st=window.InstaNews.useStore(),[prefs,setPrefs]=k.usePrefs();k.useNewsBoot();
  useEffect(()=>{const f=()=>{if(!document.hidden)window.InstaNews.refresh(false)};document.addEventListener('visibilitychange',f);return()=>document.removeEventListener('visibilitychange',f)},[]);
  const cfg=w.cfg||{},size=w.size||'m',ly=size==='s'?'slim':LAYOUTS.some(x=>x[0]===cfg.layout)?cfg.layout:'cover';
  const papers=k.PAPER_KEYS.filter(x=>prefs.papers[x]&&k.listOf(st,x).length),[pick,setPick]=useState(false);
  const [tab,setTabS]=useState(()=>get(TAB_KEY+w.id,'all'));const tb=tab==='saved'||GROUPS[tab]||papers.includes(tab)?tab:'all',onePaper=papers.includes(tb);
  const [lang,setLangS]=useState(()=>get(LANG_KEY,prefs.lang==='te'?'te':'en'));const flipLang=()=>{vib(5);const n=lang==='te'?'en':'te';put(LANG_KEY,n);setLangS(n)};
  const [hidden,setHidden]=useState(()=>{const o=get(HID_KEY,{}),now=Date.now();Object.keys(o).forEach(x=>{if(now-o[x]>4*DAY)delete o[x]});return o});const saveHidden=o=>{put(HID_KEY,o);setHidden(o)};
  const [cur,setCur]=useState({}),[auto,setAuto]=useState(false),[menu,setMenu]=useState(false),[undo,setUndo]=useState(null),[rd,setRd]=useState(null),[talk,setTalk]=useState('');
  /* stories opened before Home did are left out; the ones you open now stay put (green) until next time */
  const old=useRef(null);if(!old.current)old.current=k.readIds();
  const [savedUrls,setSavedUrls]=useState(()=>get(SAVED_KEY,[]));
  const lib=(ctx.data&&ctx.data.articles)||[];
  const saved=useMemo(()=>{const f=new Set(savedUrls);return lib.filter(a=>!a.routineOnly&&!a.archived&&!a.isEdition&&a.url&&(hostPaper(a.url)||f.has(a.url))).sort((a,b)=>(b.addedAt||0)-(a.addedAt||0)).slice(0,60).map(a=>({t:'saved',a}))},[lib,savedUrls]);
  const nKey=[st.at,...papers.map(x=>k.listOf(st,x).length)].join(),newsFor=p=>{let l=pickNews(st,prefs,p,id=>old.current.has(String(id)));if(l.length<4)l=pickNews(st,prefs,p,()=>false);return l.map(e=>({t:'news',e}))};
  /* the order is worked out once per refresh; hiding a story only takes it out */
  const order=useMemo(()=>tb==='saved'?saved:newsFor(tb),[nKey,prefs,tb,tb==='saved'?saved:0]),list=useMemo(()=>order.filter(d=>!hidden[idOf(d)]),[order,hidden]);
  const pages=useMemo(()=>ly==='papers'?papers.map(p=>({k:p,list:newsFor(p).filter(d=>!hidden[idOf(d)])})):[],[ly,nKey,prefs,hidden]);
  const [nl,setNl]=useState(6);
  const at=Math.max(0,list.findIndex(d=>idOf(d)===cur[tb])),shown=Math.min(list.length,Math.max(N0,at+3));
  const items=list.slice(0,ly==='list'?nl:shown).map(d=>view(d,lang)),now=items[at],flat=ly==='papers'||ly==='list';
  const setAt=i=>{if(list[i])setCur(c=>Object.assign({},c,{[tb]:idOf(list[i])}))};
  const trend=useTrending(ctx,st,hidden);
  /* English headlines for the Eenadu stories on screen */
  const near=ly==='papers'?pages.slice(0,3).flatMap(g=>k.PAPERS[g.k].lang==='te'?g.list.slice(0,3):[]):ly==='list'?list.slice(0,nl):list.slice(at,at+3),want=(lang==='te'?[]:near.concat(trend.filter(d=>d.t==='news').slice(0,4))).filter(d=>d.t==='news'&&k.isTe(d.e.s));
  useEffect(()=>{want.forEach(d=>k.wantEn(d.e.s,d.e.s.desc))},[want.map(idOf).join()]);
  /* listen */
  const talkId=useRef(0);
  const speak=v=>{const me=++talkId.current;try{speechSynthesis.cancel()}catch(e){}setTalk('');if(!v)return;vib(5);
    const no=()=>{if(me===talkId.current){setTalk('');ctx.toast&&ctx.toast('Listening isn’t available on this device')}};
    try{const te=k.hasTelugu(v.title),u=new SpeechSynthesisUtterance(v.title+'. '+(v.desc||''));u.lang=te?'te-IN':'en-IN';const vo=(speechSynthesis.getVoices()||[]).find(x=>(x.lang||'').toLowerCase().startsWith(te?'te':'en'));if(vo)u.voice=vo;
      u.onend=()=>{if(me===talkId.current)setTalk('')};u.onerror=e=>{if(!/interrupted|canceled/.test(e.error))no()};setTalk(v.id);speechSynthesis.speak(u)}catch(e){no()}};
  useEffect(()=>()=>{if(talkId.current)try{speechSynthesis.cancel()}catch(e){}},[]);
  /* save: into your Library; tap again to take it out */
  const isSaved=v=>!!v&&(!!v.artId||ctx.trendProps.isSaved(v.url));
  const toggle=v=>{vib(6);if(isSaved(v)){ctx.unsaveUrl&&ctx.unsaveUrl(v.url);return}const u=[v.url].concat(savedUrls.filter(x=>x!==v.url)).slice(0,200);put(SAVED_KEY,u);setSavedUrls(u);
    ctx.trendProps.onSave(v.p||{e:{url:v.url,title:v.title,image:v.fb||v.img},it:{name:v.src.name}})};
  const hide=v=>{vib(6);speak(null);const i=at;saveHidden(Object.assign({},hidden,{[v.id]:Date.now()}));setUndo(v.id);const nx=list[i+1]||list[i-1];if(nx)setCur(c=>Object.assign({},c,{[tb]:idOf(nx)}))};
  useEffect(()=>{if(!undo)return;const t=setTimeout(()=>setUndo(null),5000);return()=>clearTimeout(t)},[undo]);
  /* auto-play: waits while Home is hidden, scrolled away or a story is open */
  const box=useRef(null),bar=useRef(null),canAuto=auto&&!flat&&items.length>1&&!rd;
  useEffect(()=>{if(!canAuto)return;let t=0;const iv=setInterval(()=>{const r=box.current&&box.current.getBoundingClientRect();if(document.hidden||!r||r.bottom<80||r.top>innerHeight-80||document.querySelector('[role=dialog]'))return;
    t+=200;if(bar.current)bar.current.style.width=Math.min(100,t/AUTO*100)+'%';if(t>=AUTO)setAt((at+1)%items.length)},200);return()=>clearInterval(iv)},[canAuto,at,items.length,tb]);
  const pct=canAuto?0:items.length?(at+1)/items.length*100:0;
  useEffect(()=>{if(bar.current)bar.current.style.width=pct+'%'});
  const open=(l,i,label,onBack)=>{vib(6);speak(null);setMenu(false);setAuto(false);setRd({list:l.slice(0,MAX),i,label,onBack})};
  const openNews=p=>{vib(5);setMenu(false);try{sessionStorage.setItem('insta_news_tab','shorts');sessionStorage.removeItem('insta_news_quick')}catch(e){}if(prefs.paper!==p)setPrefs({paper:p});ctx.openScope('news')};
  const dark=typeof isDarkTheme==='function'&&isDarkTheme(T.id);
  const vars={'--bg':T.bg,'--ink':T.fg,'--sub':T.meta||T.sub,'--card':T.card,'--in':A(T.fg,dark?.11:.07),'--line':A(T.fg,.13),'--red':'#c4161c','--mark':dark?'#ff6b6b':'#c4161c','--night':dark?'#211e1d':'#141414'};
  const setTab=id=>{speak(null);put(TAB_KEY+w.id,id);setTabS(id);setNl(6)};
  const tabs=[['all','All'],['te','Telugu'],['en','English'],['pick',onePaper?k.PAPERS[tb].name:'Papers'],['saved','Saved']];
  const ago=st.at?Math.max(0,Math.round((Date.now()-st.at)/60000)):null;
  const Lay=ly==='stack'?Stack:Slider;
  const news=ly==='papers'?h(Papers,{key:'pp',pages:pages.map(g=>({k:g.k,items:g.list.slice(0,size==='l'?5:3).map(d=>view(d,lang))})),onAll:openNews,onOpen:(j,i)=>open(pages[j].list,i,k.PAPERS[pages[j].k].name)})
    :ly==='list'&&items.length?h(Rows,{key:'ls'+tb,items,onOpen:i=>open(list,i,tb==='saved'?'Saved':'News'),more:nl<Math.min(list.length,60),onMore:()=>{vib(4);setNl(nl+6)}})
    :items.length?h(Fragment,null,
      h(Lay,{key:ly+tb,items,at,peek:ly==='peek',label:'Top stories',onAt:i=>{if(talk)speak(null);setAt(i)},onOpen:i=>open(list,i,tb==='saved'?'Saved':'News',n=>setAt(n)),onSave:v=>{if(!isSaved(v))toggle(v)}}),
      ly==='cover'?h(Film,{items,at,read:id=>k.isRead(id),onPick:i=>{vib(4);setAt(i)}}):null,
      h('div',{className:'fp-pr','aria-hidden':true},h('i',{ref:bar})),
      size==='s'?null:h('div',{className:'fp-ac'},h('button',{className:'fp-go',onClick:()=>open(list,at,tb==='saved'?'Saved':'News',n=>setAt(n))},'Read here'),
        h('button',{className:'fp-ic','aria-label':'Listen','aria-pressed':talk===now.id,onClick:()=>speak(talk===now.id?null:now)},I.listen()),
        h('button',{className:'fp-ic','aria-label':'Save','aria-pressed':isSaved(now),onClick:()=>toggle(now)},I.save(isSaved(now))),
        tb==='saved'?null:h('button',{className:'fp-ic','aria-label':'Hide this story',onClick:()=>hide(now)},I.x())))
    :h('div',{className:'fp-empty'},tb==='saved'?'News you save shows up here.':st.loading||!st.at&&!st.err?'Fetching today’s papers…':h(Fragment,null,st.err||'No stories here right now.',h('button',{className:'fp-ln',onClick:()=>window.InstaNews.refresh(true)},'Try again')));
  return h('section',{ref:box,className:'fp fp-w fp-'+ly+' fp-z'+size,style:vars,'aria-label':'Front Page',onKeyDown:e=>{if(e.key==='Escape')setMenu(false)}},
    h('div',{className:'fp-hd'},h('div',null,h('h2',{className:'fp-h'},'Front Page'),h('small',null,st.loading?'Updating…':ago==null?'Today’s news':ago<2?'Updated just now':ago<90?'Updated '+ago+' min ago':'Updated '+Math.round(ago/60)+' h ago')),
      h('button',{className:'fp-ic fp-tx','aria-label':'Telugu headlines in Telugu','aria-pressed':lang==='te',onClick:flipLang},'తె'),
      flat?null:h('button',{className:'fp-ic','aria-label':'Play stories automatically','aria-pressed':auto,onClick:()=>{vib(5);setAuto(!auto)}},auto?I.pause():I.play()),
      h('button',{className:'fp-ic','aria-label':'More options','aria-expanded':menu,onClick:()=>{vib(5);setMenu(!menu)}},I.dots())),
    menu?h(Fragment,null,h('div',{className:'fp-sc',onClick:()=>setMenu(false)}),h('div',{className:'fp-mn'},
      h('button',{onClick:()=>{setMenu(false);window.InstaNews.refresh(true)}},'Refresh news'),h('button',{onClick:()=>openNews('all')},'Open Newspaper'),
      size==='s'?null:h('button',{onClick:()=>{setMenu(false);onCfg({noRow:!cfg.noRow})}},cfg.noRow?'Show layout options':'Hide layout options'),
      Object.keys(hidden).length?h('button',{onClick:()=>{setMenu(false);saveHidden({})}},'Bring back hidden stories'):null)):null,
    size==='s'||cfg.noRow?null:h('div',{className:'fp-ly',role:'group','aria-label':'Layout'},LAYOUTS.map(([id,name])=>h('button',{key:id,'aria-pressed':ly===id,onClick:()=>{vib(5);speak(null);onCfg({layout:id})}},name))),
    ly==='papers'||size==='s'?null:h('div',{className:'fp-tb',role:'group','aria-label':'Newspaper',style:{gridTemplateColumns:'auto auto auto minmax(0,1fr) auto'}},tabs.map(([id,name])=>h('button',{key:id,'aria-pressed':id==='pick'?onePaper:tb===id,'aria-haspopup':id==='pick'?'dialog':undefined,onClick:()=>{vib(4);id==='pick'?setPick(true):setTab(id)}},id==='pick'?h(Fragment,null,h('span',null,name),h('i',{'aria-hidden':true},'▾')):name))),
    news,
    undo?h('div',{className:'fp-to',role:'status'},h('span',null,'Story hidden'),h('button',{onClick:()=>{const o=Object.assign({},hidden);delete o[undo];saveHidden(o);setCur(c=>Object.assign({},c,{[tb]:undo}));setUndo(null)}},'Undo')):null,
    h(Trending,{list:trend,lang,flat:ly==='list',onOpen:(l,i)=>open(l,i,'Trending'),onAll:()=>{vib(5);ctx.trendProps.onSeeAll()}}),
    pick?h(PaperPick,{T,vars,cur:tb,prefs,setPrefs,st,onPick:id=>{setPick(false);setTab(id)},onClose:()=>setPick(false)}):null,
    rd?h(Reader,{T,vars,list:rd.list,start:rd.i,label:rd.label,lang,setLang:flipLang,ctx,isSaved,onSave:toggle,talk,speak,onClose:i=>{speak(null);rd.onBack&&rd.onBack(i);setRd(null)}}):null);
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
.fp-w{position:relative;margin:0 16px 14px;background:var(--card);border-radius:26px;overflow:hidden}
.fp-hd{display:flex;align-items:center;gap:7px;padding:11px 12px 4px 16px}.fp-hd>div{flex:1;min-width:0}.fp-hd .fp-h{font-size:24px;white-space:nowrap}.fp-hd small{display:block}
.fp .fp-ic{width:44px;height:44px;border-radius:22px;background:var(--in);display:grid;place-items:center;flex:none}.fp .fp-ic[aria-pressed=true]{background:var(--red);color:#fff}.fp-tx{font-weight:700;font-size:16px}
.fp-ly{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;margin:4px 12px 6px}.fp-ly button{text-align:center;border-radius:12px;background:var(--in);font-weight:700;font-size:13px}.fp-ly [aria-pressed=true]{background:var(--red);color:#fff}
.fp-pt{overflow-x:auto;overflow-y:hidden;scrollbar-width:none}.fp-pt::-webkit-scrollbar{display:none}.fp-tb,.fp-pt{display:grid;margin:0 12px 10px;border-bottom:1px solid var(--line);position:relative}.fp-tb button{text-align:center;font-size:14px;font-weight:700;color:var(--sub);border-bottom:3px solid transparent;margin-bottom:-1px}.fp-tb [aria-pressed=true]{color:var(--ink);border-color:var(--mark)}
.fp-sl,.fp-tl,.fp-film{display:flex;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:none}.fp-sl::-webkit-scrollbar,.fp-tl::-webkit-scrollbar,.fp-film::-webkit-scrollbar,.fp-fd::-webkit-scrollbar{display:none}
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
.fp-rows{padding:0 16px 4px}.fp-by{display:flex;align-items:center;gap:8px;margin-top:6px;min-width:0}.fp-by small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp-by .fp-src{font-size:13px;gap:6px;flex:0 1 auto}.fp-by .fp-src i{width:20px;height:20px;border-radius:6px;font-size:10px}.fp .fp-rw.fp-rk{grid-template-columns:24px minmax(0,1fr) 72px}.fp-rk .fp-n{font-size:22px}.fp-tr .fp-rows{padding-top:0}.fp-tr .fp-rw{border-color:#fff2}.fp-tr .fp-by{flex-wrap:wrap;gap:3px 8px}.fp-tr .fp-by small{color:#ffb3b1;font-weight:600}.fp-by .fp-src{max-width:100%;flex-shrink:0}.fp-tr .fp-all{color:#ff9d9b}.fp-tr>.fp-more{padding:0 16px}
.fp-tb button{display:flex;justify-content:center;align-items:center;gap:3px;min-width:0;padding:0 9px}.fp-tb button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fp-tb i{font-style:normal;font-size:12px}
.fp-pk{padding:0 16px calc(18px + env(safe-area-inset-bottom))}.fp-pk h3{font-size:13px;color:var(--sub);margin:12px 0 7px}.fp-pg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fp-pg button{display:flex;align-items:center;justify-content:space-between;gap:6px;background:var(--in);border-radius:14px;padding:9px 10px;min-height:50px;box-shadow:inset 0 0 0 2px transparent}.fp-pg [aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--mark)}.fp-pg .fp-src>span{white-space:normal;line-height:1.2;font-size:13.5px}.fp-pg .fp-off{opacity:.55}.fp-pk>.fp-ln{width:100%;margin-top:14px}
.fp-empty{padding:26px 16px 30px;color:var(--sub);font-size:15px;display:grid;gap:12px}
.fp-sc{position:fixed;inset:0;z-index:4}.fp-mn{position:absolute;right:12px;top:60px;z-index:5;background:var(--bg);border-radius:16px;padding:6px 0;box-shadow:0 10px 30px #0006;width:230px}.fp-mn button{display:block;width:100%;padding:0 16px;font-weight:600;font-size:15px}
.fp-to{position:absolute;left:14px;right:14px;top:300px;z-index:4;background:var(--ink);color:var(--bg);border-radius:16px;padding:2px 4px 2px 16px;display:flex;align-items:center;font-size:14px}.fp-to span{flex:1}.fp-to button{padding:0 14px;font-weight:700}
.fp-tr{background:var(--night);color:#fff;padding:9px 0 15px}.fp-thd{display:flex;align-items:center;justify-content:space-between;padding:0 6px 6px 16px}.fp-thd .fp-h{font-size:21px}.fp-thd button{padding:0 10px;font-size:14px;font-weight:700;color:#bdb7b2}.fp-thd [aria-pressed=true]{color:#fff;text-decoration:underline;text-decoration-color:#ff5a5f;text-decoration-thickness:3px;text-underline-offset:7px}
.fp-tl{gap:10px;padding:2px 12px;scroll-snap-type:x mandatory;scroll-padding-left:12px}.fp .fp-tl button{flex:0 0 288px;height:114px;display:grid;grid-template-columns:auto minmax(0,1fr) 76px;gap:10px;align-items:center;background:#322e2c;border-radius:18px;padding-left:12px;overflow:hidden;scroll-snap-align:start}.fp-n{font:700 36px/1 Lora,Georgia,serif;min-width:24px}
.fp-tl .fp-pic{position:relative;inset:auto;height:114px}.fp-tl strong{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-size:14.5px;line-height:1.35;margin-bottom:4px}.fp .fp-tl small{display:block;color:#ffb3b1;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp .fp-tl .fp-who{color:#d9d4cf}.fp .fp-tl .fp-tall{flex-basis:150px;display:grid;grid-template-columns:1fr;place-items:center;padding:0 14px;font-weight:700;text-align:center}.fp-tnone{color:#d9d4cf;font-size:14px;padding:14px 4px}
.fp-in{position:fixed;inset:0;z-index:58;background:var(--bg);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);animation:fp-up .26s cubic-bezier(.2,.8,.2,1)}@keyframes fp-up{from{transform:translateY(60px);opacity:0}}
.fp-it{display:flex;align-items:center;gap:8px;padding:6px 12px 8px;flex:none}.fp-it>span{flex:1;font-weight:700;font-size:15px}
.fp-fd{flex:1;min-height:0;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none}.fp-fd>article{height:100%;scroll-snap-align:start;scroll-snap-stop:always;display:flex;flex-direction:column;overflow:hidden}
.fp-p{position:relative;flex:0 0 31%;cursor:pointer}.fp-pl{position:absolute;inset:0;margin:auto;width:60px;height:60px;border-radius:30px;background:#000a;color:#fff;display:grid;place-items:center}
.fp-bd{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:14px 18px calc(10px + env(safe-area-inset-bottom))}.fp-bd>*{flex:none}.fp-bd>.fp-h{font-size:22px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.fp-bd>p{flex:0 1 auto;min-height:0;font-size:16px;line-height:25px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:7}.fp-big .fp-bd>.fp-h{font-size:25px}.fp-big .fp-bd>p{font-size:19px;line-height:29px;-webkit-line-clamp:6}
.fp-why{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fp-why div{background:var(--in);border-radius:14px;padding:8px 12px;font-size:13px;line-height:1.35}.fp-why b{display:block;font-size:18px}
.fp-al{display:flex;flex-wrap:wrap;gap:0 14px;align-items:center;font-size:14px}.fp-al button{font-weight:700;text-decoration:underline;text-underline-offset:4px}.fp-lk{margin-top:auto;display:flex;gap:7px}.fp-up{text-align:center}
@media(max-width:350px){.fp .fp-lk .fp-go{padding:0 8px;font-size:14px}.fp .fp-lk .fp-ln{padding:0 6px}.fp-lk .fp-ln svg{display:none}.fp .fp-lk .fp-ln span{font-size:12px}.fp-hd .fp-h{font-size:19px}.fp-hd small{white-space:nowrap;font-size:12px}.fp-ly{grid-template-columns:repeat(3,minmax(0,1fr))}.fp-tb button{font-size:13px;padding:0 6px}}
@media(max-height:700px){.fp-p{flex-basis:23%}.fp-bd{gap:7px;padding-top:10px}.fp-bd>p{-webkit-line-clamp:4}.fp-big .fp-p{flex-basis:14%}.fp-big .fp-bd>p{-webkit-line-clamp:3}.fp-bd>.fp-h{-webkit-line-clamp:3}}
@media(prefers-reduced-motion:reduce){.fp *,.fp-in{transition:none!important;animation:none!important}}`;
try{if(!document.getElementById('insta-fp-css')){const s=document.createElement('style');s.id='insta-fp-css';s.textContent=CSS;document.head.appendChild(s)}}catch(e){}
window.InstaFrontPage={Widget,LAYOUTS,_pick:pickNews,_view:view};
})();
