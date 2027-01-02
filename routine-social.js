/* Instapaper — My Routine › Social: social-app updates in an Instagram-style form
   - Feed cards for photo and text posts (avatar ring when new · picture · actions · caption with "more")
   - Video posts (Instagram reels, X / Telegram videos) open a full-screen Reels viewer: swipe up for the
     next one, actions down the right side, account + caption at the bottom
   - 💬 caption & your private notes · ➤ share · ✓ done · ⋯ About this post (AI summary, ask, open, save, copy)
   Instagram's own likes/comments need your account, so the actions work inside this app.
   Loaded before app.js; app.js globals (h, Icons, Sheet, aiChat, shareText, openExternalUrl…) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useRef,useMemo}=React;

const PLAT={
  instagram:{label:'Instagram',c:'#d6249f'},x:{label:'X',c:'#111'},threads:{label:'Threads',c:'#101010'},bluesky:{label:'Bluesky',c:'#1185fe'},
  mastodon:{label:'Mastodon',c:'#6364ff'},reddit:{label:'Reddit',c:'#ff4500'},telegram:{label:'Telegram',c:'#229ED9'},
  substack:{label:'Substack',c:'#ff6719'}
};
/* overlays render on <body>: My Routine's full-screen layer is its own stacking context, under the bottom bar */
const toBody=el=>window.ReactDOM&&ReactDOM.createPortal?ReactDOM.createPortal(el,document.body):el;
const IG_RING='linear-gradient(45deg,#feda75,#fa7e1e 30%,#d62976 60%,#962fbf 80%,#4f5bd5)';
/* page colours follow the app theme (set by SocialFeed / Reels as they render); chips and buttons that sit on top of
   pictures keep their light-on-dark glass so they stay readable over any photo */
let Q=null;
function useQ(T){const dk=!T||(typeof isDarkTheme==='function'?isDarkTheme(T.id):true);const fg=T?T.fg:'#ffffff',bg=T?T.bg:'#000000';
  Q={dk,bg,fg,a:x=>typeof hexA==='function'?hexA(fg,x):'rgba(255,255,255,'+x+')',card:T?(dk?(T.id==='black'?'#121215':T.card):T.card):'#141416',
    text:dk?'linear-gradient(135deg,#22222a,#121216)':'linear-gradient(135deg,'+(T?T.card:'#eee')+','+(T?T.search:'#ddd')+')',ok:dk?'#34c759':'#1f9d55',
    shade:x=>dk?'rgba(0,0,0,'+x+')':(typeof hexA==='function'?hexA(bg,x):'rgba(255,255,255,'+x+')')};return Q}
const q=()=>Q||useQ(null);
/* which social app (if any) an item in My Routine belongs to */
function platformOf(it){
  if(!it)return null;if(it.platform&&PLAT[it.platform])return it.platform;if(it.kind==='telegram')return'telegram';
  const u=String(it.feedUrl||'')+' '+String(it.url||'');
  if(/instagram\.com|\/instagram\//i.test(u))return'instagram';
  if(/(^|\/\/|\.)(x|twitter)\.com|\/twitter\//i.test(u))return'x';
  if(/threads\.net|\/threads\//i.test(u))return'threads';
  if(/bsky\.app/i.test(u))return'bluesky';
  if(/reddit\.com/i.test(u))return'reddit';
  if(/substack\.com/i.test(u))return'substack';
  if(/(^|\/\/)(t|telegram)\.me\//i.test(u))return'telegram';
  if(/\/@[\w.]+(\.rss)?\b/.test(u)&&!/youtube/i.test(u))return'mastodon';
  return null;
}
const isSocial=it=>!!platformOf(it);
function isVideoPost(p){
  const e=p&&p.e;if(!e)return false;
  if(e.video)return true;
  if(/(youtube\.com\/(watch|shorts)|youtu\.be\/)/i.test(e.url||''))return true; // YouTube in the feed layout
  if(/instagram\.com\/(?:[\w.]+\/)?(reel|reels|tv)\//i.test(e.url||''))return true;
  if(/video_thumb|amplify_video|ext_tw_video/i.test(e.thumb||''))return true;
  return false;
}
/* an embeddable player for the post, where the platform offers one */
function embedOf(p){
  const u=(p&&p.e&&p.e.url)||'';let m;
  if((m=/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/i.exec(u)))return'https://www.youtube.com/embed/'+m[1]+'?playsinline=1&autoplay=1&rel=0';
  if((m=/instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i.exec(u)))return'https://www.instagram.com/'+(m[1]==='p'?'p':'reel')+'/'+m[2]+'/embed/';
  if((m=/(?:x|twitter)\.com\/[\w]+\/status\/(\d+)/i.exec(u)))return'https://platform.twitter.com/embed/Tweet.html?id='+m[1]+'&theme=dark&dnt=true';
  if((m=/t\.me\/([\w]+)\/(\d+)/i.exec(u)))return'https://t.me/'+m[1]+'/'+m[2]+'?embed=1&mode=tme&dark=1';
  return'';
}
const ago=ms=>{if(!ms)return'';const d=Date.now()-ms;if(d<60000)return'now';if(d<3600000)return Math.round(d/60000)+'m';if(d<86400000)return Math.round(d/3600000)+'h';if(d<7*86400000)return Math.round(d/86400000)+'d';
  return new Date(ms).toLocaleDateString([],{day:'numeric',month:'short'})};
const captionOf=e=>{const c=String(e.caption||'').trim(),x=String(e.excerpt||'').trim(),t=String(e.title||'').trim();
  const best=[c,x,t].sort((a,b)=>b.length-a.length)[0]||'';return best.replace(/^📷 Media post$/,'')};
const handleOf=it=>{const h0=it.socialHandle||it.handle||'';return h0?(/^r\//.test(h0)?h0:'@'+String(h0).replace(/^@/,'')):''};
const displayName=it=>String(it.name||handleOf(it)||'Account').replace(/\s·\s(Instagram|X|Threads|Bluesky|Mastodon|Reddit|Telegram|Substack)$/,'');

const SI={ /* outline icons in Instagram's spirit */
  comment:s=>Svg({size:s},P('M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5A8.4 8.4 0 1 1 20.5 11.6Z')),
  send:s=>Svg({size:s},P('M21 3.5 10.2 14.3'),P('M21 3.5 14.4 20.5l-4.2-6.2L3.5 10.1 21 3.5Z')),
  done:(s,on)=>Svg({size:s},on?h('circle',{cx:12,cy:12,r:9,fill:'currentColor'}):h('circle',{cx:12,cy:12,r:8.6,stroke:'currentColor',strokeWidth:1.8,fill:'none'}),
    h('path',{d:'M8 12.3l2.7 2.7L16.2 9.5',stroke:on?'#000':'currentColor',strokeWidth:2,fill:'none',strokeLinecap:'round',strokeLinejoin:'round'})),
  reel:s=>Svg({size:s},h('rect',{x:3.5,y:3.5,width:17,height:17,rx:4.5,stroke:'currentColor',strokeWidth:1.7}),P('M3.8 8.4h16.4M8.6 3.8l2.6 4.6M14.2 3.8l2.6 4.6'),h('path',{d:'M10.4 11.6v4.8l4.2-2.4-4.2-2.4Z',fill:'currentColor'})),
  dots:s=>Svg({size:s},h('circle',{cx:5.5,cy:12,r:1.6,fill:'currentColor'}),h('circle',{cx:12,cy:12,r:1.6,fill:'currentColor'}),h('circle',{cx:18.5,cy:12,r:1.6,fill:'currentColor'}))
};

function Avatar({it,size,ring,seen}){
  const p=platformOf(it)||'instagram',c=(PLAT[p]||PLAT.instagram).c;const s=size||34;
  const letter=(displayName(it).replace(/^@/,'')[0]||'?').toUpperCase();
  return h('span',{style:{width:s+6,height:s+6,borderRadius:'50%',padding:2,background:ring?(seen?q().a(.28):IG_RING):'transparent',display:'inline-flex',flexShrink:0,boxSizing:'border-box'}},
    h('span',{style:{width:'100%',height:'100%',borderRadius:'50%',background:q().bg,padding:2,boxSizing:'border-box',display:'flex'}},
      h('span',{style:{flex:1,borderRadius:'50%',background:c,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:800,fontSize:Math.round(s*.42),overflow:'hidden',border:p==='x'||p==='threads'?'1px solid #333':'none'}},
        window.AvatarPic?h(window.AvatarPic,{it,fallback:letter}):letter)));
}

/* ---------- sheets ---------- */
function CaptionSheet({T,p,note,onNote,onOpen,onClose}){
  const [t,setT]=useState(note||'');const e=p.e,it=p.it,pl=PLAT[platformOf(it)]||{label:''};
  const save=()=>{if((note||'')!==t)onNote(e.url,t.trim())};
  return h(Sheet,{T,onClose:()=>{save();onClose()},title:null,z:72,maxH:'86%'},
    h('div',{style:{padding:'4px 18px 18px'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:12}},h(Avatar,{it,size:30}),
        h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:14.5,fontWeight:700}},displayName(it)),h('div',{style:{fontSize:12,color:T.sub}},pl.label+(e.publishedMs?' · '+ago(e.publishedMs):'')+(e.author?' · '+e.author:'')))),
      h('div',{style:{fontSize:15,lineHeight:1.55,whiteSpace:'pre-wrap',wordBreak:'break-word'}},captionOf(e)||'No caption.'),
      h('button',{onClick:()=>{save();onOpen(p)},className:'act95',style:{marginTop:10,fontSize:13,fontWeight:650,color:T.accent}},'Open post →'),
      h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:T.sub,margin:'18px 0 6px'}},'Your notes'),
      h('textarea',{value:t,onChange:x=>setT(x.target.value),onBlur:save,rows:4,placeholder:'Private notes on this post — only on this phone',
        style:{width:'100%',boxSizing:'border-box',padding:'11px 13px',borderRadius:skR(12),border:'1px solid '+T.hair,background:T.card,color:T.fg,fontSize:15,fontFamily:UIF,resize:'vertical'}}),
      h('div',{style:{fontSize:12,color:T.sub,lineHeight:1.5,marginTop:8}},pl.label+' comments and likes need your account, so they stay in the '+pl.label+' app.')));
}
const aboutCache=new Map();
function AboutSheet({T,S,p,done,saved,onDone,onSave,onOpen,onClose,toastFn,onShare,onCaption}){
  const e=p.e,it=p.it,pl=PLAT[platformOf(it)]||{label:/youtu\.?be/i.test(e.url||'')?'YouTube':'post'};
  const ready=typeof aiReady==='function'&&aiReady(S||{})&&S.aiProvider!=='claude';
  const [sum,setSum]=useState(aboutCache.get(e.url)||'');const [busy,setBusy]=useState('');const [q,setQ]=useState('');const [ans,setAns]=useState([]);
  const ctx='Platform: '+pl.label+'\nAccount: '+displayName(it)+(e.author?' ('+e.author+')':'')+'\nPosted: '+(e.publishedMs?new Date(e.publishedMs).toDateString():'unknown')+'\nLink: '+e.url+'\nCaption / text:\n'+captionOf(e);
  const sys='You explain social media posts briefly and neutrally. Use only the post details given; if they are thin, say what can and can’t be told. Answer in '+((S&&S.aiLang)||'English')+'.';
  useEffect(()=>{if(!ready||sum)return;let dead=false;setBusy('Summarizing…');
    aiChat(S,[{role:'system',content:sys},{role:'user',content:'In 2–3 sentences, what is this post about and why might it matter?\n\n'+ctx}],500,w=>setBusy(String(w||'Summarizing…')))
      .then(o=>{if(dead)return;const t=String(o||'');aboutCache.set(e.url,t);setSum(t)}).catch(er=>{if(!dead)setSum('⚠︎ '+((er&&er.message)||'Couldn’t summarize'))}).finally(()=>{if(!dead)setBusy('')});
    return()=>{dead=true}},[]);
  const ask=async()=>{const qq=q.trim();if(!qq)return;setQ('');
    if(S&&S.aiProvider==='claude'){openInClaude(qq+'\n\n'+ctx,toastFn);return}
    if(!ready){toastFn&&toastFn('Turn on AI in Settings → AI Assistant first');return}
    setBusy('Thinking…');try{const o=await aiChat(S,[{role:'system',content:sys},{role:'user',content:ctx+'\n\nQuestion: '+qq}],700,w=>setBusy(String(w||'Thinking…')));setAns(a=>a.concat([{q:qq,a:String(o||'')}]))}
    catch(er){setAns(a=>a.concat([{q:qq,a:'⚠︎ '+((er&&er.message)||'Something went wrong')}]))}setBusy('')};
  const md=t=>{try{return mdToHtml(t)}catch(x){return t}};
  const row=(icon,label,fn,danger)=>h('button',{onClick:fn,className:'act98',style:{display:'flex',alignItems:'center',gap:14,width:'100%',padding:'13px 16px',textAlign:'left',color:danger?T.danger:T.fg,fontSize:15,borderTop:'0.5px solid '+T.hair}},h('span',{style:{display:'flex',color:danger?T.danger:T.fg}},icon),label);
  return h(Sheet,{T,onClose,title:null,z:72,maxH:'88%'},
    h('div',{style:{padding:'2px 16px 16px'}},
      h('div',{style:{fontSize:16,fontWeight:700,margin:'2px 2px 8px'}},'About this post'),
      ready||S&&S.aiProvider==='claude'?h('div',{style:{fontSize:14.5,lineHeight:1.5,margin:'0 2px'}},
          busy&&!sum?h('div',{style:{display:'flex',alignItems:'center',gap:8,color:T.sub}},h(Spinner,{T,size:14}),busy):sum?h('div',{className:'bkai',dangerouslySetInnerHTML:{__html:md(sum)}}):
          S&&S.aiProvider==='claude'?h('div',{style:{color:T.sub,fontSize:13.5}},'Ask below — the Claude app opens with this post.'):null)
        :h('div',{style:{fontSize:13,color:T.sub,lineHeight:1.5,margin:'0 2px'}},'Turn on AI in Settings → AI Assistant for a quick summary of each post.'),
      ans.map((x,i)=>h('div',{key:i,style:{marginTop:12}},h('div',{style:{fontSize:13,fontWeight:700,color:T.sub}},x.q),h('div',{className:'bkai',style:{fontSize:14.5,lineHeight:1.5},dangerouslySetInnerHTML:{__html:md(x.a)}}))),
      busy&&sum?h('div',{style:{display:'flex',alignItems:'center',gap:8,color:T.sub,fontSize:13,marginTop:10}},h(Spinner,{T,size:13}),busy):null,
      h('div',{style:{display:'flex',alignItems:'center',gap:8,margin:'14px 0 14px',padding:'4px 4px 4px 14px',borderRadius:skR(22),background:T.card}},
        h('span',{style:{display:'flex',color:'#a855f7'}},Icons.ai(17)),
        h('input',{value:q,onChange:x=>setQ(x.target.value),onKeyDown:x=>{if(x.key==='Enter')ask()},placeholder:'Ask about this post…',enterKeyHint:'send',style:{flex:1,minWidth:0,border:'none',background:'transparent',color:T.fg,fontSize:15.5,outline:'none',padding:'8px 0'}}),
        h('button',{onClick:ask,'aria-label':'Ask',className:'act90',style:{width:34,height:34,borderRadius:skR(17),display:'flex',alignItems:'center',justifyContent:'center',color:q.trim()?T.fg:T.sub}},Icons.send(16))),
      h('div',{style:{borderRadius:skR(14),background:T.card,overflow:'hidden'}},
        onCaption?row(SI.comment(19),'Caption & notes',()=>{onClose();onCaption(p)}):null,
        onShare?row(SI.send(19),'Share',()=>{onClose();onShare(p)}):null,
        row(Icons.external?Icons.external(19):Icons.globe(19),'Open in '+(pl.label||'the app'),()=>{onClose();openExternalUrl(e.url)}),
        row(Icons.globe(19),'View here',()=>{onClose();onOpen(p)}),
        row(Icons.download(19),saved?'Saved to library':'Save to library',()=>{if(!saved)onSave(p);onClose()})),
      h('div',{style:{borderRadius:skR(14),background:T.card,overflow:'hidden',marginTop:10}},
        row(Icons.copy(19),'Copy link',()=>{try{navigator.clipboard.writeText(e.url)}catch(x){}toastFn&&toastFn('Link copied');onClose()}),
        row(Icons.checkCircle?Icons.checkCircle(19,done):SI.done(19,false),done?'Mark as not done':'Mark as done',()=>{onDone(p);onClose()}))));
}

/* ---------- Reels viewer (video posts) ----------
   One flat black behind every video. On top, like a music player's now-playing screen: ⌄ to close,
   two tabs in the middle — ▶ the video (this view) and 📄 the article (the app's reader for the video: title,
   player, transcript, AI, everything) — then Done and ⋯ More. More holds the rest (share, caption & notes,
   AI about this post, open, save, copy link), so nothing sits twice on screen. */
const REEL_BG='#000'; // flat black behind everything: page, top bar and bottom bar are one colour
const CHEV_DOWN=s=>Svg({size:s},P('M6 9.5l6 6 6-6'));
const DOC_ICON=s=>Svg({size:s},h('rect',{x:5,y:3.5,width:14,height:17,rx:2.6,stroke:'currentColor',strokeWidth:1.8,fill:'none'}),P('M9 8.5h6M9 12h6M9 15.5h4'));
/* play: start the first one at once (it was opened by tapping a play button) */
function Reels({T,posts,start,play,isDone,onDone,onAction,onClose,onArticle,articleUrl}){
  useQ(T);
  /* always light-on-dark over the gradient, whatever the app theme */
  const P={dk:true,fg:'#fff',bg:'#000',a:x=>'rgba(255,255,255,'+x+')',ok:'#7ee29a',shade:x=>'rgba(0,0,0,'+x+')'};
  const ref=useRef(null);const [idx,setIdx]=useState(start||0);const [playing,setPlaying]=useState(play?start||0:null);const [more,setMore]=useState(false);
  const [vidFail,setVidFail]=useState({});const [onlyApp,setOnlyApp]=useState(-1);
  useEffect(()=>{const el=ref.current;if(el)el.scrollTop=(start||0)*el.clientHeight},[]);
  const onScroll=()=>{const el=ref.current;if(!el)return;const i=Math.round(el.scrollTop/Math.max(1,el.clientHeight));if(i!==idx){setIdx(i);setPlaying(null);setMore(false);setOnlyApp(-1)}};
  const cur=posts[idx]||posts[0];
  const isYt=!!(cur&&/youtu\.?be/i.test(cur.e.url||''));
  const artOn=!!(cur&&articleUrl&&articleUrl===cur.e.url);
  const curDone=!!(cur&&isDone(cur));
  const close=()=>{if(artOn&&onArticle)onArticle(null);onClose()};
  /* YouTube Music style: no capsule; the open tab sits on a soft pill, the other is a dimmer icon */
  const tabBtn=(on,icon,label,fn)=>h('button',{onClick:fn,role:'tab','aria-selected':on,'aria-label':label,className:'act95',
    style:{width:58,height:38,borderRadius:skR(19),display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',opacity:on?1:.55,
      background:on?'rgba(255,255,255,.13)':'transparent',transition:'background 200ms, opacity 200ms'}},icon);
  const iconBtn={width:42,height:42,borderRadius:skR(21),display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',flexShrink:0};
  const doneIcon=curDone
    ?h('svg',{width:25,height:25,viewBox:'0 0 24 24','aria-hidden':true},h('circle',{cx:12,cy:12,r:10,fill:'#3ddc84'}),h('path',{d:'M7.6 12.3l3 3 5.8-6',fill:'none',stroke:'#05210f',strokeWidth:2.2,strokeLinecap:'round',strokeLinejoin:'round'}))
    :h('svg',{width:25,height:25,viewBox:'0 0 24 24','aria-hidden':true},h('circle',{cx:12,cy:12,r:9.2,fill:'none',stroke:'currentColor',strokeWidth:1.7}),h('path',{d:'M7.8 12.3l2.9 2.9 5.5-5.7',fill:'none',stroke:'currentColor',strokeWidth:1.9,strokeLinecap:'round',strokeLinejoin:'round'}));
  const moreIcon=h('svg',{width:24,height:24,viewBox:'0 0 24 24','aria-hidden':true},[5,12,19].map(y=>h('circle',{key:y,cx:12,cy:y,r:1.9,fill:'currentColor'})));
  /* the top bar sits on <body> above the reader, so it stays put when the 📄 tab raises the article over the video.
     Over the video it has no strip of its own; over the article it is the same flat black as the page, so the
     text scrolls under it with no visible band */
  const topBar=cur?toBody(h('div',{role:'toolbar','aria-label':'Video',style:{position:'fixed',left:0,right:0,top:0,zIndex:63,padding:'calc(6px + env(safe-area-inset-top)) 8px '+(artOn?'16px':'6px'),
      display:'flex',alignItems:'center',gap:4,color:'#fff',fontFamily:UIF,pointerEvents:'none',
      background:artOn?'#000':'transparent'}},
    h('button',{onClick:close,'aria-label':'Close',className:'act90',style:Object.assign({},iconBtn,{pointerEvents:'auto'})},CHEV_DOWN(26)),
    h('div',{style:{flex:1,display:'flex',justifyContent:'center',minWidth:0}},
      isYt&&onArticle?h('div',{role:'tablist',style:{display:'flex',gap:6,pointerEvents:'auto'}},
        tabBtn(!artOn,Icons.play(18,true),'Video',()=>{if(artOn)onArticle(null)}),
        tabBtn(artOn,DOC_ICON(20),'Article and transcript',()=>{if(!artOn)onArticle(cur)}))
      :h('span',{style:{fontSize:12.5,opacity:.6}},(idx+1)+' / '+posts.length)),
    h('button',{onClick:()=>onDone(cur),'aria-pressed':curDone,'aria-label':curDone?'Done · mark as not done':'Mark as done',title:curDone?'Done':'Mark as done',className:'act90',
      style:Object.assign({},iconBtn,{pointerEvents:'auto'})},doneIcon),
    h('button',{onClick:()=>onAction('about',cur),'aria-label':'More',className:'act90',style:Object.assign({},iconBtn,{pointerEvents:'auto'})},moreIcon))):null;
  return h('div',{className:'fdin',style:{position:'fixed',inset:0,zIndex:60,background:REEL_BG,color:P.fg,fontFamily:UIF}},
    topBar,
    h('div',{ref,onScroll,style:{position:'absolute',inset:0,overflowY:'auto',scrollSnapType:'y mandatory',WebkitOverflowScrolling:'touch'}},
      posts.map((p,i)=>{const e=p.e,it=p.it,near=Math.abs(i-idx)<=1,done=isDone(p),emb=embedOf(p),pl=PLAT[platformOf(it)]||{label:/youtu/.test(e.url||'')?'YouTube':''},cap=captionOf(e);
        /* the video's own address plays right here; an Instagram reel without one would only open the Instagram app,
           so say that instead; other embeds are sandboxed so they can't jump out of the app either */
        const macVs=platformOf(it)==='instagram'&&window.macReelSrc?window.macReelSrc(e.url):''; // reels from your Mac (install-mac.sh)
        const vs=vidFail[e.url]?'':(e.videoSrc||macVs);const igOnly=!vs&&platformOf(it)==='instagram';
        const startPlay=()=>{if(vs||(emb&&!igOnly))setPlaying(i);else if(igOnly)setOnlyApp(i);else onAction('open',p)};
        const box={position:'absolute',left:0,right:0,top:'calc(60px + env(safe-area-inset-top))',width:'100%',height:'calc(100% - 210px - env(safe-area-inset-top) - env(safe-area-inset-bottom))'};
        return h('div',{key:e.url+i,style:{position:'relative',height:'100%',scrollSnapAlign:'start',scrollSnapStop:'always',overflow:'hidden'}},
          playing===i&&vs?h('video',{src:vs,autoPlay:true,controls:true,playsInline:true,onError:()=>{setVidFail(f=>Object.assign({},f,{[e.url]:1}));setPlaying(null);setOnlyApp(i)},
            style:Object.assign({},box,{objectFit:'contain',background:'#000'})}):
          playing===i&&emb?h('iframe',{src:emb,sandbox:'allow-scripts allow-same-origin allow-presentation',allow:'autoplay; encrypted-media; picture-in-picture; fullscreen',allowFullScreen:true,style:Object.assign({},box,{border:0,background:'#000'})}):
          h(Fragment,null,onlyApp===i?h('div',{style:{position:'absolute',left:12,right:12,bottom:'calc(160px + env(safe-area-inset-bottom))',zIndex:3,display:'flex',alignItems:'center',gap:10,padding:'9px 10px 9px 14px',borderRadius:skR(16),background:'rgba(0,0,0,.72)',backdropFilter:'blur(12px)',WebkitBackdropFilter:'blur(12px)'}},
            h('div',{style:{flex:1,minWidth:0,fontSize:13,lineHeight:1.35}},h('b',null,'Plays only in Instagram'),h('br'),h('span',{style:{opacity:.7}},vidFail[e.url]&&macVs?'Your Mac couldn’t get this one.':'Turn on your Mac to watch reels here.')),
            h('button',{onClick:()=>{setOnlyApp(-1);onAction('open',p)},className:'act95',style:{padding:'9px 14px',borderRadius:skR(20),background:'#fff',color:'#000',fontWeight:700,fontSize:13.5}},'▶ Watch'),
            h('button',{onClick:()=>setOnlyApp(-1),'aria-label':'Close',style:{color:'#fff',opacity:.7,display:'flex',padding:4}},Icons.x(16))):null,
          h('button',{onClick:startPlay,'aria-label':'Play',style:Object.assign({},box,{display:'flex',alignItems:'center',justifyContent:'center',padding:'0 18px'})},
            near&&e.thumb?h('img',{src:e.thumb,alt:'',referrerPolicy:'no-referrer',onError:x=>{x.target.style.display='none'},style:{position:'absolute',left:18,right:18,top:0,bottom:0,width:'calc(100% - 36px)',height:'100%',objectFit:'contain',borderRadius:skR(14)}}):null,
            h('span',{style:{position:'relative',width:72,height:72,borderRadius:skR(36),background:'rgba(0,0,0,.45)',display:'flex',alignItems:'center',justifyContent:'center',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)'}},Icons.play(30,true)))),
          /* account + caption (Done and More are in the top bar) */
          h('div',{style:{position:'absolute',left:0,right:0,bottom:'calc(26px + env(safe-area-inset-bottom))',padding:'0 18px',zIndex:2}},
            h('div',{style:{display:'flex',alignItems:'center',gap:9}},h(Avatar,{it,size:28}),
              h('span',{style:{fontSize:14.5,fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},displayName(it)),
              pl.label?h('span',{style:{fontSize:11.5,padding:'2px 7px',borderRadius:skR(6),border:'1px solid '+P.a(.5),fontWeight:600,flexShrink:0}},pl.label):null),
            cap?h('button',{onClick:()=>more&&i===idx?onAction('caption',p):setMore(true),style:{display:'block',textAlign:'left',color:P.fg,fontSize:14,lineHeight:1.42,marginTop:9,width:'100%'}},
              more&&i===idx?h('span',{style:{display:'-webkit-box',WebkitLineClamp:7,WebkitBoxOrient:'vertical',overflow:'hidden'}},cap)
                :h(Fragment,null,cap.length>90?cap.slice(0,88).replace(/\s+\S*$/,'')+'… ':cap+' ',cap.length>90?h('span',{style:{opacity:.6}},'more'):null)):null,
            h('div',{style:{fontSize:12,opacity:.6,marginTop:6}},(p.isNew&&!done?'New · ':'')+ago(e.publishedMs)+(done?' · Done':''))));
      })));
}

/* ---------- feed links: free feeds turn on with one tap; Instagram / X / Threads get a free bridge feed from
   the GitHub feed job, with an RSS.app link as the backup for accounts the bridges can't reach ---------- */
const FREE_FEED={telegram:1,reddit:1,bluesky:1,mastodon:1,substack:1};
function FeedSetup({T,platform,accounts,onAutoFeed,onSetFeed,onProfile,onClose,toastFn}){
  const pl=PLAT[platform]||{label:'this app'};const free=!!FREE_FEED[platform];
  const [busy,setBusy]=useState(null);
  const auto=async a=>{setBusy(a.it.id);await onAutoFeed(a.it);setBusy(null)};
  /* free platforms: accounts with no feed yet; bridged ones: accounts the free bridge isn't bringing posts for */
  const waiting=accounts.filter(a=>free?!a.feed:!a.entries);
  const connect=a=>{if(!window.openFeedConnect)return;const ids=(a?(waiting.some(x=>x.it.id===a.it.id)?waiting:[a]):waiting).map(x=>x.it.id);window.openFeedConnect(ids,a&&a.it.id);onClose&&onClose()};
  const pill=(label,fn,primary,key)=>h('button',{key,onClick:fn,className:'act95',style:{padding:'8px 12px',borderRadius:skR(16),fontSize:13,fontWeight:650,background:primary?T.fg:T.card,color:primary?T.bg:T.fg}},label);
  return h(Sheet,{T,onClose,title:'New posts from '+pl.label,z:74,maxH:'88%'},
    h('div',{style:{padding:'0 18px 18px'}},
      h('div',{style:{fontSize:13,color:T.sub,lineHeight:1.5,marginBottom:10}},free?pl.label+' has free public feeds — turn one on per account to get New counts and posts here.':
        pl.label+' has no public feed, so your GitHub feed job makes one for each account for free (FxTwitter for X, RSS-Bridge, RSSHub), every 15 minutes, once your sources are synced. If '+pl.label+' blocks it for an account, add an RSS.app link as a backup. Without posts, the account still opens as a live profile.'),
      !free&&waiting.length>1?h('button',{onClick:()=>connect(null),className:'act95',style:{width:'100%',padding:'12px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:650,marginBottom:6}},'Add RSS.app backup for '+waiting.length+' accounts'):null,
      accounts.map(a=>h('div',{key:a.it.id,style:{padding:'12px 0',borderTop:'1px solid '+T.hair}},
        h('div',{style:{display:'flex',alignItems:'center',gap:10}},h(Avatar,{it:a.it,size:30}),
          h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:14.5,fontWeight:650,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},displayName(a.it)),
            h('div',{style:{fontSize:12,color:a.feed&&!a.entries?T.danger:T.sub}},a.feed?(a.entries?a.entries+' posts in its feed'+(!free&&a.it.feedUrl?' · RSS.app backup set':''):free?'Feed linked but not returning posts':'Free feed not reachable yet'+(a.it.feedUrl?' · RSS.app backup set':'')):'No feed yet')),
          busy===a.it.id?h(Spinner,{T,size:16}):null),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}},
          free?pill(a.feed?'Reconnect feed':'Turn on feed',()=>auto(a),true,'f')
            /* the same guided RSS.app flow as Settings → Social RSS feed */
            :pill(a.it.feedUrl?'Change RSS.app backup':'Add RSS.app backup',()=>connect(a),!a.entries,'c'),
          pill('Live profile',()=>onProfile(a.it),false,'v')))),
      !accounts.length?h('div',{style:{fontSize:13,color:T.sub}},'All accounts here are connected.'):null));
}

/* ---------- the feed ---------- */
function SocialFeed({T,S,posts:allPosts,accounts,platform,isDone,onDone,isSaved,onSave,onOpen,onProfile,onSetFeed,onAutoFeed,notesOf,onNote,toastFn,padTop,padBottom,hidden,emptyHint,look,scrollRef,noReelsBanner,onFixFeeds,sectionOf,sectionHead,onArticle,articleUrl,onSubscribe,isFav,onFav,topSlot}){
  const [open,setOpen]=useState({});const [sheet,setSheet]=useState(null);const [reels,setReels]=useState(null);const [acct,setAcct]=useState(null);const [setup,setSetup]=useState(false);
  const [subSheet,setSubSheet]=useState(null); // the account whose name was tapped: Subscribe / Unsubscribe sheet
  accounts=accounts||[];const P=useQ(T);
  const posts=acct?allPosts.filter(p=>p.it.id===acct):allPosts;
  const videos=useMemo(()=>posts.filter(p=>!p.card&&isVideoPost(p)),[posts]);
  const needFeed=accounts.filter(a=>!a.unsub&&(!a.feed||!a.entries));
  const liveN=accounts.filter(a=>!a.unsub).length;
  /* story-style account circles: gradient ring = new posts · tap to show only that account (or its live profile if it has no feed yet) */
  /* tap the picture = only that account's posts · tap the NAME (or long-press) = Subscribe / Unsubscribe.
     Unsubscribed accounts stay in their group's row, dimmed, with their updates hidden */
  const lp=useRef({t:0,fired:false});
  const tile=a=>{const on=acct===a.it.id;const handle=displayName(a.it).replace(/^@/,'');const off=!!a.unsub;
    const openSub=ev=>{if(ev)ev.stopPropagation();if(onSubscribe){vibrate&&vibrate(6);setSubSheet(a.it)}};
    return h('div',{key:a.it.id,role:'button',tabIndex:0,'aria-pressed':on,'aria-label':handle+(off?', unsubscribed':''),className:'act95',
      onClick:()=>{if(lp.current.fired){lp.current.fired=false;return}if(off){openSub();return}if(a.posts){setAcct(on?null:a.it.id)}else if(onProfile)onProfile(a.it)},
      onTouchStart:()=>{clearTimeout(lp.current.t);lp.current.fired=false;lp.current.t=setTimeout(()=>{lp.current.fired=true;openSub()},520)},
      onTouchEnd:()=>clearTimeout(lp.current.t),onTouchMove:()=>clearTimeout(lp.current.t),
      style:{display:'flex',flexDirection:'column',alignItems:'center',gap:5,width:66,flexShrink:0,color:P.fg,cursor:'pointer',opacity:off?.38:(acct&&!on?.45:1),filter:off?'grayscale(1)':'none'}},
      h(Avatar,{it:a.it,size:52,ring:!off,seen:!a.newN}),
      h('button',{onClick:openSub,'aria-label':'Subscription for '+handle,style:{fontSize:11,maxWidth:66,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontWeight:on?700:500,color:P.fg,textDecoration:onSubscribe?'underline dotted rgba(127,127,127,.6)':'none',textUnderlineOffset:3}},handle),
      off?h('span',{style:{fontSize:9.5,opacity:.8,marginTop:-3}},'Unsubscribed'):
      !a.feed||!a.entries?h('span',{style:{fontSize:9.5,opacity:.55,marginTop:-3}},'profile'):null)};
  const acctOn=acct?accounts.find(a=>a.it.id===acct):null;
  /* the picked account's name on top of its posts: tap it for Subscribe / Unsubscribe */
  const acctHead=acctOn&&onSubscribe?h('div',{style:{display:'flex',alignItems:'center',gap:10,margin:'0 12px 14px',padding:'8px 10px',borderRadius:skR(14),background:P.card}},
    h(Avatar,{it:acctOn.it,size:34}),
    h('button',{onClick:()=>setSubSheet(acctOn.it),className:'act98',style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:6,color:P.fg,textAlign:'left'}},
      h('span',{style:{fontSize:15.5,fontWeight:750,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},displayName(acctOn.it)),
      h('svg',{width:14,height:14,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2.2,strokeLinecap:'round',strokeLinejoin:'round',style:{flexShrink:0,opacity:.6}},h('path',{d:'M6 9.5l6 6 6-6'}))),
    h('span',{style:{fontSize:12,fontWeight:700,color:P.ok}},'Subscribed'),
    h('button',{onClick:()=>setAcct(null),'aria-label':'Show every account',className:'act90',style:{display:'flex',padding:4,color:P.a(.6)}},Icons.x(16))):null;
  const subEl=subSheet&&onSubscribe&&typeof Sheet==='function'?(()=>{const it=subSheet;const off=!!it.muted;const fav=isFav?isFav(it):false;
    const close=fn=>()=>{setSubSheet(null);fn()};
    return toBody(h(Sheet,{portal:true,T,title:displayName(it),onClose:()=>setSubSheet(null),z:90},
      h('div',{style:{padding:'2px 20px 12px',fontSize:13,color:T.sub,lineHeight:1.45}},off?'Unsubscribed · its updates are hidden. It stays in its group, dimmed.':'Subscribed · its new posts show in Feed, Reels and Favorites.'),
      h(ARow,{T,icon:Icons.bell(21,false),label:'Subscribe',sub:off?'Show its updates again':'You get its updates',onClick:off?close(()=>onSubscribe(it,true)):()=>setSubSheet(null),
        right:!off?h('span',{style:{color:T.accent,display:'flex'}},Icons.check?Icons.check(18):'✓'):null}),
      h(ARow,{T,icon:Icons.bell(21,true),label:'Unsubscribe',danger:!off,sub:off?'Its updates are hidden now':'Hide its updates · the account is kept',onClick:!off?close(()=>{if(acct===it.id)setAcct(null);onSubscribe(it,false)}):()=>setSubSheet(null),
        right:off?h('span',{style:{color:T.accent,display:'flex'}},Icons.check?Icons.check(18):'✓'):null}),
      onFav?h(ARow,{T,icon:Icons.heart(21,fav),label:fav?'Remove from Favorites':'Add to Favorites',onClick:close(()=>onFav(it))}):null,
      onProfile?h(ARow,{T,icon:Icons.link?Icons.link(21):Icons.chevR(21),label:'Open profile',onClick:close(()=>onProfile(it))}):null))})():null;
  const act=(k,p)=>{if(k==='share')shareText(displayName(p.it)+' on '+((PLAT[platformOf(p.it)]||{}).label||''),'',p.e.url);else if(k==='open')onOpen(p);else setSheet({k,p})};
  const ib=(icon,label,fn,color)=>h('button',{onClick:fn,'aria-label':label,className:'act90',style:{display:'flex',padding:6,color:color||P.fg}},icon);
  /* the Feed tab's look: a rounded card per post, the account on a glass chip over the picture (like a story),
     the app's tag in the corner, then actions and the caption inside the card */
  const chipBg={background:'rgba(18,18,20,.6)'}; // no backdrop blur per card: it is what made long feeds stutter on iPhone
  const cardV=(p,i,{e,it,done,pl,vid,cap,note,exp})=>{
    const yt=/youtu/.test(e.url||'');
    const chip=h('span',{style:Object.assign({position:'absolute',left:10,top:10,zIndex:2,display:'flex',alignItems:'center',gap:8,maxWidth:'calc(100% - 92px)',padding:'4px 12px 4px 4px',borderRadius:skR(22)},chipBg)},
      h(Avatar,{it,size:24,ring:p.isNew&&!done}),
      h('span',{style:{minWidth:0,textAlign:'left',lineHeight:1.15}},
        h('span',{style:{display:'block',fontSize:13,fontWeight:700,color:'#fff',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},displayName(it)),
        h('span',{style:{display:'block',fontSize:10.5,color:'rgba(255,255,255,.75)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},(yt?'YouTube':pl.label)+(e.publishedMs?' · '+ago(e.publishedMs):'')+(p.isNew&&!done?' · New':''))));
    const tag=vid?h('span',{style:{position:'absolute',right:10,top:12,zIndex:2,padding:'3px 8px',borderRadius:skR(8),fontSize:10.5,fontWeight:800,letterSpacing:'.04em',color:'#fff',background:yt?'rgba(220,38,38,.92)':'rgba(214,41,118,.92)'}},yt?(isShortEntry(e)?'SHORT':'VIDEO'):'REEL'):null;
    const more=h('button',{onClick:ev=>{ev.stopPropagation();act('about',p)},'aria-label':'About this post',className:'act90',style:Object.assign({position:'absolute',right:10,bottom:10,zIndex:2,width:34,height:34,borderRadius:skR(17),display:'flex',alignItems:'center',justifyContent:'center',color:'#fff'},chipBg)},SI.dots(18));
    const media=e.thumb?h('div',{role:'button',tabIndex:0,onClick:()=>vid?setReels(Math.max(0,videos.indexOf(p))):onOpen(p),style:{position:'relative',display:'block',width:'100%',background:'#111',cursor:'pointer'}},
        h('img',{src:e.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:x=>{x.target.style.display='none'},style:{display:'block',width:'100%',aspectRatio:yt&&!isShortEntry(e)?'16 / 9':vid?'4 / 5':'auto',maxHeight:'62vh',minHeight:170,objectFit:'cover'}}),
        h('span',{style:{position:'absolute',left:0,right:0,top:0,height:70,background:'linear-gradient(to bottom,rgba(0,0,0,.35),transparent)'}}),
        chip,tag,more,
        vid?h('span',{style:{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',width:58,height:58,borderRadius:skR(29),background:'rgba(0,0,0,.38)',boxShadow:'0 0 0 1.5px rgba(255,255,255,.35) inset',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff'}},Icons.play(24,true)):null)
      :h('div',{role:'button',tabIndex:0,onClick:()=>onOpen(p),style:{position:'relative',display:'block',textAlign:'left',padding:'58px 18px 22px',background:P.text,color:P.fg,fontSize:17.5,lineHeight:1.45,fontWeight:500,whiteSpace:'pre-wrap',wordBreak:'break-word',cursor:'pointer'}},
        chip,more,h('span',{style:{display:'-webkit-box',WebkitLineClamp:8,WebkitBoxOrient:'vertical',overflow:'hidden'}},cap||e.title||'Post'));
    return h('article',{key:e.url+i,className:'rt-card',style:{animationDelay:Math.min(i,5)*45+'ms',margin:'0 12px 16px',borderRadius:skR(22),overflow:'hidden',background:P.card,boxShadow:P.dk?'none':'0 1px 2px rgba(0,0,0,.04),0 8px 24px rgba(0,0,0,.06)',opacity:done?.6:1,transition:'opacity 200ms'}},
      media,
      h('div',{style:{display:'flex',alignItems:'center',padding:'6px 8px 0'}},
        ib(SI.comment(23),'Caption and notes',()=>act('caption',p)),
        ib(SI.send(22),'Share',()=>act('share',p)),
        vid?ib(SI.reel(22),'Watch full screen',()=>setReels(Math.max(0,videos.indexOf(p)))):null,
        h('div',{style:{flex:1}}),
        h('button',{onClick:()=>onDone(p),'aria-label':done?'Mark as not done':'Mark as done',className:'act90',style:{display:'flex',alignItems:'center',gap:6,padding:'6px 8px',color:done?P.ok:P.fg,fontSize:13,fontWeight:650}},SI.done(23,done),done?'Done':'')),
      e.thumb&&cap?h('div',{style:{padding:'0 14px',fontSize:14,lineHeight:1.42,color:P.fg}},
        h('span',{style:exp?{whiteSpace:'pre-wrap',wordBreak:'break-word'}:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},h('b',null,displayName(it)+' '),cap),
        !exp&&cap.length>90?h('button',{onClick:()=>setOpen(o=>({...o,[e.url]:true})),style:{color:P.a(.55),fontSize:14}},'more'):null):null,
      h('button',{onClick:()=>act('caption',p),style:{display:'block',textAlign:'left',margin:'6px 14px 14px',fontSize:13,color:note?P.a(.7):P.a(.42)}},note?'📝 '+note.slice(0,120)+(note.length>120?'…':''):'Add a note…'));
  };
  const card=(p,i)=>{
    const e=p.e,it=p.it,done=isDone(p),pl=PLAT[platformOf(it)]||{label:''},vid=isVideoPost(p),cap=captionOf(e),note=notesOf(e.url),exp=!!open[e.url];
    if(p.card)return h('div',{key:'card'+it.id,style:{margin:'0 0 18px',padding:'14px',borderRadius:skR(16),background:P.card,display:'flex',alignItems:'center',gap:12}},
      h(Avatar,{it,size:40}),
      h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:14.5,fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},displayName(it)),
        h('div',{style:{fontSize:12,color:P.a(.55),marginTop:2}},pl.label+' · no feed link yet — add one in Manage for new posts here')),
      h('button',{onClick:()=>onOpen(p),className:'act95',style:{padding:'8px 12px',borderRadius:skR(10),background:P.fg,color:P.bg,fontSize:13,fontWeight:700,flexShrink:0}},'View'));
    if(look==='cards')return cardV(p,i,{e,it,done,pl,vid,cap,note,exp});
    return h('article',{key:e.url+i,style:{marginBottom:22,opacity:done?.62:1,transition:'opacity 200ms'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'0 12px 8px'}},
        h(Avatar,{it,size:32,ring:true,seen:done||!p.isNew}),
        h('div',{style:{flex:1,minWidth:0,lineHeight:1.25}},
          h('div',{style:{fontSize:14,fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},displayName(it)),
          h('div',{style:{fontSize:11.5,color:P.a(.55)}},pl.label+(e.publishedMs?' · '+ago(e.publishedMs):'')+(p.isNew&&!done?' · New':''))),
        ib(SI.dots(20),'About this post',()=>act('about',p))),
      e.thumb?h('button',{onClick:()=>vid?setReels(Math.max(0,videos.indexOf(p))):onOpen(p),style:{position:'relative',display:'block',width:'100%',background:'#111'}},
          h('img',{src:e.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:x=>{x.target.style.display='none'},style:{display:'block',width:'100%',aspectRatio:vid?'4 / 5':'auto',maxHeight:'68vh',minHeight:180,objectFit:'cover'}}),
          vid?h(Fragment,null,
            h('span',{style:{position:'absolute',right:10,top:10,display:'flex',color:'#fff',filter:'drop-shadow(0 1px 3px rgba(0,0,0,.6))'}},SI.reel(22)),
            h('span',{style:{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',width:62,height:62,borderRadius:skR(31),background:'rgba(0,0,0,.45)',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff'}},Icons.play(26,true))):null)
        :h('button',{onClick:()=>onOpen(p),style:{display:'block',width:'100%',textAlign:'left',padding:'22px 18px',background:P.text,color:P.fg,fontSize:18,lineHeight:1.45,fontWeight:500,whiteSpace:'pre-wrap',wordBreak:'break-word'}},
          h('span',{style:{display:'-webkit-box',WebkitLineClamp:8,WebkitBoxOrient:'vertical',overflow:'hidden'}},cap||e.title||'Post')),
      h('div',{style:{display:'flex',alignItems:'center',padding:'4px 6px 0'}},
        ib(SI.comment(25),'Caption and notes',()=>act('caption',p)),
        ib(SI.send(24),'Share',()=>act('share',p)),
        vid?ib(SI.reel(24),'Watch as reel',()=>setReels(Math.max(0,videos.indexOf(p)))):null,
        h('div',{style:{flex:1}}),
        h('button',{onClick:()=>onDone(p),'aria-label':done?'Mark as not done':'Mark as done',className:'act90',style:{display:'flex',alignItems:'center',gap:6,padding:'6px 8px',color:done?P.ok:P.fg,fontSize:13,fontWeight:650}},SI.done(25,done),done?'Done':'')),
      e.thumb&&cap?h('div',{style:{padding:'2px 14px 0',fontSize:14,lineHeight:1.42,color:P.fg}},
        h('span',{style:exp?{whiteSpace:'pre-wrap',wordBreak:'break-word'}:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},h('b',null,displayName(it)+' '),cap),
        !exp&&cap.length>90?h('button',{onClick:()=>setOpen(o=>({...o,[e.url]:true})),style:{color:P.a(.55),fontSize:14}},'more'):null):null,
      note?h('button',{onClick:()=>act('caption',p),style:{display:'block',textAlign:'left',margin:'6px 14px 0',fontSize:13,color:P.a(.7)}},'📝 '+note.slice(0,120)+(note.length>120?'…':'')):
        h('button',{onClick:()=>act('caption',p),style:{display:'block',margin:'6px 14px 0',fontSize:13,color:P.a(.45)}},'Add a note…'));
  };
  return h('div',{style:{position:'absolute',inset:0,background:P.bg,color:P.fg,display:hidden?'none':'block'}},
    h('div',{ref:scrollRef,className:'sy',style:{position:'absolute',inset:0,overflowY:'auto',WebkitOverflowScrolling:'touch',padding:'calc('+(padTop||96)+'px + env(safe-area-inset-top)) 0 '+(padBottom||'90px')}},
      h('div',{style:{maxWidth:520,margin:'0 auto'}},
        topSlot||null,
        accounts.length?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',padding:'4px 10px 8px'}},accounts.map(tile)):null,
        acctHead,
        needFeed.length&&onSetFeed?h('button',{onClick:()=>onFixFeeds?onFixFeeds():setSetup(true),style:{display:'block',margin:'0 14px 14px',fontSize:12.5,color:P.a(.6),textAlign:'left'}},
          needFeed.length+' of '+liveN+' account'+(liveN>1?'s':'')+' show'+(needFeed.length===1?'s':'')+' only a live profile · ',h('span',{style:{color:P.fg,fontWeight:650,textDecoration:'underline'}},'Get new posts')):null,
        videos.length&&!noReelsBanner?h('button',{onClick:()=>setReels(0),className:'act98',style:{display:'flex',alignItems:'center',gap:10,margin:'2px 12px 16px',padding:'10px 14px',borderRadius:skR(14),background:P.card,color:P.fg,width:'calc(100% - 24px)',textAlign:'left'}},
          h('span',{style:{display:'flex',width:34,height:34,borderRadius:skR(10),background:IG_RING,alignItems:'center',justifyContent:'center'}},SI.reel(19)),
          h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:14.5,fontWeight:700}},platform==='youtube'?'Videos':'Reels'),h('span',{style:{display:'block',fontSize:12,color:P.a(.55)}},videos.length+' video'+(videos.length>1?'s':'')+' · swipe through full screen')),
          Icons.chevR?Icons.chevR(16):null):null,
        /* All: a header before each app's posts (posts arrive already grouped by app) */
        sectionOf&&sectionHead?(()=>{const out=[];let cur=null;const cnt={};posts.forEach(p=>{const k=sectionOf(p);cnt[k]=(cnt[k]||0)+1});
          posts.forEach((p,i)=>{const k=sectionOf(p);if(k!==cur){cur=k;out.push(sectionHead(k,cnt[k]))}out.push(card(p,i))});return out})():posts.map(card),
        !posts.length?h('div',{style:{textAlign:'center',padding:accounts.length?'36px 30px':'60px 30px',color:P.a(.6),fontSize:14,lineHeight:1.55}},
          accounts.length?(needFeed.length&&needFeed.length===liveN?'Tap an account above to see its latest posts, or connect feeds to get them here with New counts.':(emptyHint||'No new posts.')):(emptyHint||'No accounts here yet — add them in Accounts.')):null)),
    reels!=null&&videos.length?toBody(h(Reels,{T,posts:videos,start:reels,isDone,onDone,onAction:act,onClose:()=>setReels(null),onArticle,articleUrl})):null,
    setup?toBody(h(FeedSetup,{T,platform,accounts:needFeed.length?needFeed:accounts,onAutoFeed,onSetFeed,onProfile:it=>{setSetup(false);onProfile(it)},onClose:()=>setSetup(false),toastFn})):null,
    sheet&&sheet.k==='caption'?toBody(h(CaptionSheet,{T,p:sheet.p,note:notesOf(sheet.p.e.url),onNote,onOpen:p=>{setSheet(null);onOpen(p)},onClose:()=>setSheet(null)})):null,
    sheet&&sheet.k==='about'?toBody(h(AboutSheet,{T,S,p:sheet.p,done:isDone(sheet.p),saved:isSaved(sheet.p.e),onDone,onSave,onOpen,onClose:()=>setSheet(null),toastFn,
      onShare:p=>act('share',p),onCaption:p=>setSheet({k:'caption',p})})):null,
    subEl);
}

/* its own name: window.InstaSocial belongs to social.js (the browser's YouTube / Instagram / X viewer) */
/* the video viewer on its own, with its More and caption sheets (used by My Routine's search results) */
function ReelsHost({T,S,posts,start,play,isDone,onDone,isSaved,onSave,onOpen,notesOf,onNote,toastFn,onClose,onArticle,articleUrl}){
  const [sheet,setSheet]=useState(null);
  const act=(k,p)=>{if(k==='share')shareText(displayName(p.it)+(platformOf(p.it)?' on '+((PLAT[platformOf(p.it)]||{}).label||''):''),'',p.e.url);else if(k==='open')onOpen(p);else setSheet({k,p})};
  return h(Fragment,null,
    toBody(h(Reels,{T,posts,start,play,isDone,onDone,onAction:act,onClose,onArticle,articleUrl})),
    sheet&&sheet.k==='caption'?toBody(h(CaptionSheet,{T,p:sheet.p,note:notesOf(sheet.p.e.url),onNote,onOpen:p=>{setSheet(null);onOpen(p)},onClose:()=>setSheet(null)})):null,
    sheet&&sheet.k==='about'?toBody(h(AboutSheet,{T,S,p:sheet.p,done:isDone(sheet.p),saved:isSaved(sheet.p.e),onDone,onSave,onOpen,onClose:()=>setSheet(null),toastFn,
      onShare:p=>act('share',p),onCaption:p=>setSheet({k:'caption',p})})):null);
}
window.InstaRoutine={SocialFeed,isSocial,platformOf,isVideoPost,Reels,ReelsHost};
})();
