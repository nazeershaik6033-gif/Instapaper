/* Instapaper — My Routine › Favorites
   The ♥ button in My Routine's bottom bar opens Favorites, which has three tabs:
   - Posts: only the accounts you picked, from every app (YouTube, Instagram, X, Telegram…), newest first
   - Newspaper: a newspaper-style front page for a From → To period (yesterday by default). The layout follows
     the Selfoss-Webfront "Morning Post" (github.com/MatthK/Selfoss-Webfront): a dark lead story, one card per
     section, then each section with its own heading band, a lead and a list of headlines. Sections are either
     your groups or topics (AI when a key is set in Settings → AI, otherwise keywords). Only the layout idea is
     reused; no code is copied.
   - Manage: add accounts from every app (search), reorder, remove; with suggestions on top
   Suggestions come from what you open and finish, how often an account posts, and which groups your favorites
   are in. With a Gemini or OpenRouter key, ✦ Ask AI ranks them too.
   Data lives in the routine (brief): favorites: [item ids, in order], favDismiss: [ids], favAi: {at, list:[{id, why}]}.
   Loaded before app.js; app.js globals (h, Icons, Sheet, ARow, SRC_DEF, SRC_ICON, srcOf, AvatarPic, fmtAgo, entryThumb,
   isShortEntry, cleanEntryTitle, hexA, isDarkTheme, vibrate, UIF, aiChat, ytIdOf) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useMemo,useRef}=React;

/* ---------- small helpers ---------- */
const appLabel=k=>k==='x'?'X':((typeof SRC_DEF!=='undefined'&&SRC_DEF.find(x=>x[0]===k))||[0,k])[1];
const nameOf=it=>String((it&&it.name)||'Account').replace(/\s·\s(YouTube|Instagram|X|Threads|Bluesky|Mastodon|Reddit|Telegram|Substack)$/,'');
const stripHtml=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
const titleOf=p=>{const t=stripHtml(p.e.title||'');const c=typeof cleanEntryTitle==='function'?cleanEntryTitle(t,p.it&&p.it.name):t;
  return(c||stripHtml(p.e.caption||p.e.excerpt||'').slice(0,110)||'Post').trim()};
const snippetOf=p=>{const t=titleOf(p);let s=stripHtml(p.e.excerpt||p.e.caption||p.e.description||'');if(s.startsWith(t))s=s.slice(t.length).replace(/^[\s—–\-:|·.,]+/,'').trim();return s};
const thumbOf=p=>(typeof entryThumb==='function'?entryThumb(p.e):p.e.thumb)||'';
const ago=ms=>ms?(typeof fmtAgo==='function'?fmtAgo(ms):new Date(ms).toLocaleString()):'';
const aiKeyed=S=>!!S&&(S.aiProvider==='gemini'?!!S.geminiKey:!!S.aiKey);
const pad2=n=>String(n).padStart(2,'0');
const toLocal=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())+'T'+pad2(d.getHours())+':'+pad2(d.getMinutes())};
const fromLocal=s=>{const t=new Date(s).getTime();return isNaN(t)?0:t};
const dayStart=(d,off)=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()+(off||0));return x.getTime()};
const PRESETS=[['yesterday','Yesterday'],['today','Today'],['week','Last 7 days'],['custom','Custom']];
const presetRange=k=>{const n=Date.now();
  if(k==='today')return[dayStart(n,0),n];
  if(k==='week')return[dayStart(n,-7),n];
  return[dayStart(n,-1),dayStart(n,0)-60000]}; // yesterday 00:00 → 23:59
const fmtRange=(a,b)=>{const o={weekday:'short',day:'numeric',month:'short'},t={hour:'numeric',minute:'2-digit'};const A=new Date(a),B=new Date(b);
  const same=A.toDateString()===B.toDateString();
  return A.toLocaleDateString(undefined,o)+' '+A.toLocaleTimeString(undefined,t)+' → '+(same?'':B.toLocaleDateString(undefined,o)+' ')+B.toLocaleTimeString(undefined,t)};
const favList=brief=>{const ids=(brief&&brief.favorites)||[];const have=new Set(((brief&&brief.items)||[]).map(x=>x.id));return ids.filter(id=>have.has(id))};
const toggleFav=(onBrief,id)=>onBrief(b=>{const f=(b.favorites||[]).slice();const i=f.indexOf(id);if(i>=0)f.splice(i,1);else f.push(id);return{...b,favorites:f}});
const Ava=({it,size})=>h('span',{style:{display:'flex',width:size,height:size,borderRadius:'50%',overflow:'hidden',flexShrink:0,background:'#888',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:800,fontSize:size*.4}},
  typeof AvatarPic==='function'?h(AvatarPic,{it,fallback:nameOf(it).replace(/^@/,'').charAt(0).toUpperCase()}):nameOf(it).charAt(0));
const appIcon=(k,s)=>typeof SRC_ICON!=='undefined'&&SRC_ICON[k]?SRC_ICON[k](s):null;
function parseJson(t){const s=String(t||'');const m=s.match(/\[[\s\S]*\]|\{[\s\S]*\}/);if(!m)return null;try{return JSON.parse(m[0])}catch(e){return null}}

/* ---------- suggestions ---------- */
/* each account that isn't a favorite gets a score from: posts of it you finished (Done) · how often it posted this
   week · how many favorites share its group. The reason shown is the strongest of the three */
function localSuggest({items,feeds,seen,briefLog,brief,groups}){
  const fav=new Set(favList(brief)),skip=new Set((brief&&brief.favDismiss)||[]);
  const gName=id=>{const g=(groups||[]).find(x=>x.id===id);return g?String(g.name||'').trim().toLowerCase():''};
  const favGroups={};(items||[]).filter(it=>fav.has(it.id)).forEach(it=>{const g=gName(it.groupId);if(g)(favGroups[g]=favGroups[g]||[]).push(nameOf(it))});
  const urls={};const add=(id,e)=>{if(!e||!e.url)return;(urls[id]=urls[id]||new Map()).set(e.url,e)};
  (items||[]).forEach(it=>((feeds[it.id]||{}).entries||[]).forEach(e=>add(it.id,e)));
  (briefLog||[]).slice(0,60).forEach(en=>(en.items||[]).forEach(i=>(i.entries||[]).forEach(e=>add(i.id,e))));
  const wk=Date.now()-7*86400000;
  return(items||[]).filter(it=>!fav.has(it.id)&&!skip.has(it.id)&&!it.muted).map(it=>{
    const es=[...((urls[it.id]||new Map()).values())];
    const done=es.filter(e=>seen[e.url]).length,recent=es.filter(e=>(e.publishedMs||0)>=wk).length;
    const g=gName(it.groupId),mates=g&&favGroups[g]?favGroups[g]:[];
    const score=done*3+Math.min(recent,10)+mates.length*2;
    const why=done>=2?'You finished '+done+' of its posts':mates.length?'In “'+((groups||[]).find(x=>x.id===it.groupId)||{}).name+'” with '+mates.slice(0,2).join(', '):recent?recent+' post'+(recent===1?'':'s')+' this week':'';
    return{it,score,why}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,12);
}
async function aiSuggest(S,{items,feeds,brief,groups}){
  const fav=new Set(favList(brief)),skip=new Set((brief&&brief.favDismiss)||[]);
  const gn=id=>((groups||[]).find(x=>x.id===id)||{}).name||'';
  const favs=(items||[]).filter(it=>fav.has(it.id)).map(it=>'- '+nameOf(it)+' ('+appLabel(srcOf(it))+(gn(it.groupId)?', '+gn(it.groupId):'')+')');
  const cands=(items||[]).filter(it=>!fav.has(it.id)&&!skip.has(it.id)&&!it.muted).slice(0,80);
  if(!cands.length)return[];
  const lines=cands.map((it,i)=>{const es=((feeds[it.id]||{}).entries||[]).slice(0,2).map(e=>stripHtml(e.title||e.caption||'').slice(0,80)).filter(Boolean);
    return i+'. '+nameOf(it)+' | '+appLabel(srcOf(it))+(gn(it.groupId)?' | group: '+gn(it.groupId):'')+(es.length?' | recent: '+es.join(' / '):'')});
  const out=await aiChat(S,[{role:'system',content:'You help a person choose which social media accounts belong in their Favorites. Reply with JSON only.'},
    {role:'user',content:'My favorites now:\n'+(favs.join('\n')||'(none yet)')+'\n\nOther accounts I follow:\n'+lines.join('\n')+
      '\n\nPick up to 8 of the other accounts that I would most likely want in Favorites, best first. Reply ONLY with a JSON array like [{"i":3,"why":"short reason, max 9 words"}].'}],700);
  const arr=parseJson(out);if(!Array.isArray(arr))throw new Error('The AI reply could not be read');
  return arr.map(x=>({id:(cands[Number(x.i)]||{}).id,why:String(x.why||'').slice(0,80)})).filter(x=>x.id);
}

function FavSuggest({T,S,brief,onBrief,items,feeds,seen,briefLog,groups,toastFn,title}){
  const [busy,setBusy]=useState(false);
  const local=useMemo(()=>localSuggest({items,feeds,seen,briefLog,brief,groups}),[items,feeds,seen,briefLog,brief.favorites,brief.favDismiss,groups]);
  const fav=new Set(favList(brief)),skip=new Set(brief.favDismiss||[]);
  const ai=((brief.favAi&&brief.favAi.list)||[]).map(x=>({it:(items||[]).find(i=>i.id===x.id),why:x.why,ai:true})).filter(x=>x.it&&!fav.has(x.it.id)&&!skip.has(x.it.id)&&!x.it.muted);
  const seenIds=new Set(ai.map(x=>x.it.id));
  const list=ai.concat(local.filter(x=>!seenIds.has(x.it.id))).slice(0,12);
  const askAi=async()=>{if(!aiKeyed(S)){toastFn&&toastFn('Add a Gemini or OpenRouter key in Settings → AI to ask AI');return}
    setBusy(true);try{const l=await aiSuggest(S,{items,feeds,brief,groups});onBrief(b=>({...b,favAi:{at:Date.now(),list:l}}));toastFn&&toastFn(l.length?'AI picked '+l.length+' accounts':'AI had no suggestions')}
    catch(e){toastFn&&toastFn('AI suggestions failed: '+(e&&e.message||'try again'))}finally{setBusy(false)}};
  const dk=isDarkTheme(T.id);
  return h('div',{style:{margin:'2px 0 14px'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'0 16px 8px'}},
      h('span',{style:{flex:1,fontSize:13,fontWeight:800,letterSpacing:'.04em',textTransform:'uppercase',color:T.sub}},title||'Suggested for Favorites'),
      h('button',{onClick:askAi,disabled:busy,className:'act95',style:{display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:700,
        background:aiKeyed(S)?(dk?'#fff':T.fg):hexA(T.fg,.07),color:aiKeyed(S)?(dk?'#111':T.bg):T.fg,opacity:busy?.6:1}},busy?'Thinking…':'✦ Ask AI')),
    list.length?h('div',{className:'sx',style:{display:'flex',gap:10,overflowX:'auto',padding:'0 16px 4px'}},
      list.map(({it,why,ai})=>h('div',{key:it.id,style:{flexShrink:0,width:150,borderRadius:skR(16),padding:'12px 10px 10px',background:T.card,position:'relative',display:'flex',flexDirection:'column',alignItems:'center',gap:6,textAlign:'center'}},
        h('button',{onClick:()=>onBrief(b=>({...b,favDismiss:(b.favDismiss||[]).concat([it.id])})),'aria-label':'Not interested',className:'act90',style:{position:'absolute',top:6,right:6,display:'flex',padding:3,color:T.sub}},Icons.x(14)),
        h(Ava,{it,size:48}),
        h('div',{style:{fontSize:13.5,fontWeight:700,color:T.fg,maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},nameOf(it)),
        h('div',{style:{display:'flex',alignItems:'center',gap:4,fontSize:11,color:T.sub}},appIcon(srcOf(it),11),appLabel(srcOf(it))),
        h('div',{style:{fontSize:11.5,lineHeight:1.3,color:T.meta||T.sub,minHeight:30,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},(ai?'✦ ':'')+(why||'')),
        h('button',{onClick:()=>{vibrate&&vibrate(6);toggleFav(onBrief,it.id);toastFn&&toastFn('Added '+nameOf(it)+' to Favorites')},className:'act95',
          style:{width:'100%',padding:'7px 0',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:13,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',gap:5}},Icons.plus(14),'Add'))))
    :h('div',{style:{padding:'0 16px',fontSize:13,color:T.sub,lineHeight:1.5}},'No suggestions yet. They appear as you open and finish posts'+(aiKeyed(S)?', or tap ✦ Ask AI.':'.')));
}

/* ---------- Manage: add from every app, reorder, remove ---------- */
function FavManage({T,S,brief,onBrief,items,feeds,seen,briefLog,groups,toastFn,padTop,padBottom}){
  const [q,setQ]=useState('');const [app,setApp]=useState('all');
  const favIds=favList(brief);const fav=new Set(favIds);
  const byId=id=>(items||[]).find(x=>x.id===id);
  const gName=id=>((groups||[]).find(g=>g.id===id)||{}).name||'';
  const move=(id,d)=>onBrief(b=>{const f=favList(b).slice();const i=f.indexOf(id),j=i+d;if(i<0||j<0||j>=f.length)return b;[f[i],f[j]]=[f[j],f[i]];return{...b,favorites:f}});
  const apps=[...new Set((items||[]).map(it=>srcOf(it)))].filter(k=>k!=='web');
  const ql=q.trim().toLowerCase();
  const cands=(items||[]).filter(it=>!fav.has(it.id)&&srcOf(it)!=='web'&&(app==='all'||srcOf(it)===app)&&
    (!ql||(nameOf(it)+' '+(it.socialHandle||it.handle||'')+' '+appLabel(srcOf(it))+' '+gName(it.groupId)).toLowerCase().indexOf(ql)>=0))
    .sort((a,b)=>nameOf(a).localeCompare(nameOf(b),undefined,{sensitivity:'base'})).slice(0,ql?200:60);
  const row=(it,right)=>h('div',{key:it.id,style:{display:'flex',alignItems:'center',gap:12,padding:'9px 16px',opacity:it.muted?.5:1}},
    h(Ava,{it,size:40}),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{fontSize:15,fontWeight:650,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},nameOf(it)),
      h('div',{style:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:T.sub,marginTop:1,whiteSpace:'nowrap',overflow:'hidden'}},appIcon(srcOf(it),12),
        [appLabel(srcOf(it)),gName(it.groupId),it.muted?'Unsubscribed':''].filter(Boolean).join(' · '))),
    right);
  const ib=(icon,label,fn,dis,color)=>h('button',{onClick:fn,disabled:dis,'aria-label':label,className:'act90',style:{display:'flex',padding:6,color:color||T.fg,opacity:dis?.25:1}},icon);
  const chip=(k,l)=>h('button',{key:k,onClick:()=>setApp(k),className:'act95',style:{flexShrink:0,display:'flex',alignItems:'center',gap:5,padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:700,
    background:app===k?T.fg:T.card,color:app===k?T.bg:T.fg}},k==='all'?null:appIcon(k,13),l);
  return h('div',{className:'sy',style:{position:'absolute',inset:0,overflowY:'auto',WebkitOverflowScrolling:'touch',padding:(typeof padTop==='string'?padTop:'calc('+padTop+'px + env(safe-area-inset-top))')+' 0 '+padBottom,background:T.bgFx,color:T.fg}},
    h('div',{style:{maxWidth:560,margin:'0 auto'}},
      h(FavSuggest,{T,S,brief,onBrief,items,feeds,seen,briefLog,groups,toastFn}),
      h('div',{style:{fontSize:13,fontWeight:800,letterSpacing:'.04em',textTransform:'uppercase',color:T.sub,padding:'8px 16px 4px'}},'Your favorites · '+favIds.length),
      favIds.length?favIds.map((id,i)=>{const it=byId(id);return it?row(it,h('span',{style:{display:'flex',alignItems:'center'}},
          ib(Icons.chevR?h('span',{style:{display:'flex',transform:'rotate(-90deg)'}},Icons.chevR(17)):'↑','Move up',()=>move(id,-1),i===0),
          ib(Icons.chevR?h('span',{style:{display:'flex',transform:'rotate(90deg)'}},Icons.chevR(17)):'↓','Move down',()=>move(id,1),i===favIds.length-1),
          ib(Icons.x(17),'Remove from Favorites',()=>{toggleFav(onBrief,id);toastFn&&toastFn('Removed from Favorites')},false,T.danger))):null})
      :h('div',{style:{padding:'4px 16px 10px',fontSize:13.5,color:T.sub,lineHeight:1.5}},'No favorites yet. Add accounts from any app below, or take a suggestion above.'),
      h('div',{style:{fontSize:13,fontWeight:800,letterSpacing:'.04em',textTransform:'uppercase',color:T.sub,padding:'18px 16px 8px'}},'Add accounts'),
      h('div',{style:{padding:'0 16px 8px'}},
        h('div',{style:{display:'flex',alignItems:'center',gap:9,borderRadius:skR(12),padding:'9px 12px',background:T.search,border:'1px solid '+(q?T.accent:T.hair)}},
          h('span',{style:{display:'flex',color:T.sub}},Icons.search(16)),
          h('input',{value:q,onChange:e=>setQ(e.target.value),placeholder:'Search accounts in every app',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
            style:{flex:1,minWidth:0,border:'none',background:'transparent',color:T.fg,fontSize:15.5,outline:'none'}}),
          q?h('button',{onClick:()=>setQ(''),'aria-label':'Clear search',className:'act90',style:{display:'flex',color:T.sub}},Icons.x(16)):null)),
      h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',padding:'0 16px 6px'}},chip('all','All apps'),apps.map(k=>chip(k,appLabel(k)))),
      cands.length?cands.map(it=>row(it,h('button',{onClick:()=>{vibrate&&vibrate(6);toggleFav(onBrief,it.id)},'aria-label':'Add '+nameOf(it)+' to Favorites',className:'act95',
          style:{display:'flex',alignItems:'center',gap:4,padding:'6px 12px',borderRadius:skR(14),background:T.fg,color:T.bg,fontSize:13,fontWeight:700}},Icons.plus(14),'Add')))
        :h('div',{style:{padding:'8px 16px',fontSize:13.5,color:T.sub}},ql?'No account matches “'+q+'”.':'Every account is already a favorite.')));
}

/* ---------- Newspaper ---------- */
const TOPICS=['World','India','Politics','Business','Technology','Science','Health','Sports','Entertainment','Lifestyle','Education','Other'];
const KW={World:/\b(war|ukraine|russia|china|gaza|israel|iran|un\b|nato|global|world|foreign|trump|biden|europe|pakistan|taiwan|ceasefire)/i,
  India:/\b(india|indian|delhi|mumbai|modi|telangana|andhra|hyderabad|bengaluru|kerala|tamil|lok sabha|rupee)/i,
  Politics:/\b(election|vote|parliament|minister|government|policy|party|congress|bjp|senate|president|law|court|supreme court)/i,
  Business:/\b(market|stock|shares|invest|econom|bank|rate cut|inflation|startup|company|business|finance|money|crypto|bitcoin|gdp|tax|nifty|sensex)/i,
  Technology:/\b(ai\b|tech|iphone|android|apple|google|microsoft|chip|software|app\b|gadget|laptop|robot|openai|claude|gemini|coding|programming|samsung|tesla)/i,
  Science:/\b(science|space|nasa|isro|research|study|physics|biology|climate|planet|quantum|discovery)/i,
  Health:/\b(health|fitness|diet|sleep|doctor|disease|mental|workout|nutrition|yoga|medical|cancer|heart)/i,
  Sports:/\b(cricket|football|ipl|match|goal|tennis|olympic|fifa|nba|f1\b|world cup|kohli|score)/i,
  Entertainment:/\b(movie|film|trailer|music|song|album|series|netflix|actor|actress|bollywood|tollywood|celebrity|show\b|review)/i,
  Lifestyle:/\b(travel|food|recipe|fashion|style|home|routine|vlog|life|habit|productiv|morning)/i,
  Education:/\b(learn|course|exam|student|lesson|tutorial|explained|how to|guide|upsc|study tips)/i};
const kwTopic=p=>{const t=titleOf(p)+' '+snippetOf(p).slice(0,300);for(const k of TOPICS)if(KW[k]&&KW[k].test(t))return k;return'Other'};
const SEC_C=['#c0392b','#1e8449','#2471a3','#7d3c98','#b9770e','#117a65','#a93226','#2e4053','#ca6f1e','#1a5276'];
const leadScore=(p,favRank)=>(/youtu/.test(p.e.url||'')&&!isShortEntry(p.e)?3:0)+(thumbOf(p)?1:0)+(titleOf(p).length>28?1:0)+(favRank>=0?Math.max(0,2-favRank*.2):0)+((p.e.publishedMs||0)/1e13);
const AI_CACHE='insta_fav_paper_ai';
const loadAiCache=()=>{try{return JSON.parse(localStorage.getItem(AI_CACHE)||'{}')||{}}catch(e){return{}}};
const saveAiCache=c=>{try{const ks=Object.keys(c);if(ks.length>12)ks.sort((a,b)=>(c[a].at||0)-(c[b].at||0)).slice(0,ks.length-12).forEach(k=>delete c[k]);localStorage.setItem(AI_CACHE,JSON.stringify(c))}catch(e){}};
async function aiTopics(S,posts){
  const lines=posts.slice(0,120).map((p,i)=>i+'. '+titleOf(p).slice(0,140)+' — '+nameOf(p.it)+(snippetOf(p)?' — '+snippetOf(p).slice(0,120):''));
  const out=await aiChat(S,[{role:'system',content:'You are the editor of a personal morning newspaper. Reply with JSON only.'},
    {role:'user',content:'Sort these posts into newspaper sections. Use only these sections: '+TOPICS.join(', ')+'.\nAlso pick the single most important post as the lead story.\n\n'+lines.join('\n')+
      '\n\nReply ONLY with JSON like {"lead":4,"t":{"0":"World","1":"Technology"}} with a section for every number.'}],1800);
  const j=parseJson(out);if(!j||typeof j!=='object'||!j.t)throw new Error('The AI reply could not be read');
  const topics={};Object.keys(j.t).forEach(k=>{const p=posts[Number(k)];const v=String(j.t[k]||'');if(p)topics[p.e.url]=TOPICS.find(x=>x.toLowerCase()===v.toLowerCase())||'Other'});
  const lp=posts[Number(j.lead)];return{topics,lead:lp?lp.e.url:'',at:Date.now()};
}

/* ---- the transcript newspaper ----
   Every YouTube video in the window is printed as a story made of its transcript: headline, byline,
   standfirst and the spoken words as paragraphs (the full transcript one tap away). Transcripts come from
   the video (saved), else the GitHub server copy, else the captions, and are saved with the video. Each
   story has a "Watch video" link that plays it inside the app. Other apps' posts print as briefs. */
const txTried={}; // url → when a transcript was last looked for without luck (no retry for 10 min)
const autoSent={}; // video id → sent to Whisper automatically this session (once each)
const AUTO_KEY='insta_fav_paper_auto';
const txBusy=j=>!!j&&(j.status==='queued'||j.status==='running');
const LANGS_KEY='insta_fav_paper_lang';
const PAPER_LANGS=['Telugu','Hindi','English'];
const INDIC_SERIF="'Noto Serif Telugu','Noto Serif Devanagari'";
const paras=t=>{const E=window.InstaEdition;return E&&E.paragraphsOf?E.paragraphsOf(t):String(t||'').split(/\n{2,}/).map(x=>x.trim()).filter(Boolean)};
const wordsOf=t=>(String(t||'').match(/\S+/g)||[]).length;
const ytOf=p=>typeof ytIdOf==='function'?ytIdOf(p.e.url):null;
const scriptName=t=>{const s=String(t||'').slice(0,3000);return /[ఀ-౿]/.test(s)?'Telugu':/[ऀ-ॿ]/.test(s)?'Hindi':'English'};

function FavPaper({T,S,brief,items,groups,favIds,getPosts,dataKey,isDone,onOpen,padTop,padBottom,toastFn,tx,onWatch}){
  const [preset,setPresetS]=useState(()=>{try{return localStorage.getItem('insta_fav_paper_p')||'yesterday'}catch(e){return'yesterday'}});
  const [custom,setCustom]=useState(()=>{const r=presetRange('yesterday');try{const c=JSON.parse(localStorage.getItem('insta_fav_paper_c')||'null');if(c&&c.from&&c.to)return c}catch(e){}return{from:toLocal(r[0]),to:toLocal(r[1])}});
  const [scope,setScopeS]=useState(()=>{try{return localStorage.getItem('insta_fav_paper_s')||'fav'}catch(e){return'fav'}});
  const [mode,setModeS]=useState(()=>{try{return localStorage.getItem('insta_fav_paper_m')||'groups'}catch(e){return'groups'}});
  const [lang,setLangS]=useState(()=>{try{return localStorage.getItem(LANGS_KEY)||'orig'}catch(e){return'orig'}});
  const [aiC,setAiC]=useState(loadAiCache);const [aiBusy,setAiBusy]=useState(false);const [aiErr,setAiErr]=useState('');
  const [tick,setTick]=useState(0); // the paper rolls over to the new "yesterday" at midnight
  const [txm,setTxm]=useState({}); // url → {st:'loading'|'ok'|'none', text}
  const [open,setOpen]=useState({}); // url → whole transcript shown
  const [trBusy,setTrBusy]=useState({}); // url → progress text while translating
  const [allBusy,setAllBusy]=useState(false);
  const [fOpen,setFOpenS]=useState(()=>{try{return localStorage.getItem('insta_fav_paper_f')==='1'}catch(e){return false}}); // filters shown, or folded into one line
  const [only,setOnly]=useState(''); // an account ring tapped: the paper shows only that account
  const [auto,setAutoS]=useState(()=>{try{return localStorage.getItem(AUTO_KEY)!=='0'}catch(e){return true}}); // send new videos to Whisper by itself
  const [gen,setGen]=useState(null); // {i,n,label} while Gemini works through the list
  const genStop=useRef(false);
  const [,setJobTick]=useState(0); // transcript jobs changed (queued → running → done)
  useEffect(()=>tx&&tx.subscribe?tx.subscribe(()=>setJobTick(t=>t+1)):undefined,[!!tx]);
  useEffect(()=>{const iv=setInterval(()=>setTick(t=>t+1),5*60000);return()=>clearInterval(iv)},[]);
  const alive=useRef(true);useEffect(()=>()=>{alive.current=false},[]);
  const keep=(k,v)=>{try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}};
  const setPreset=v=>{setPresetS(v);keep('insta_fav_paper_p',v)};const setScope=v=>{setScopeS(v);keep('insta_fav_paper_s',v)};const setMode=v=>{setModeS(v);keep('insta_fav_paper_m',v)};
  const setLang=v=>{setLangS(v);keep(LANGS_KEY,v)};
  const [from,to]=preset==='custom'?[fromLocal(custom.from),fromLocal(custom.to)]:presetRange(preset);
  const useFav=scope==='fav'&&favIds.length>0;
  const postsAll=useMemo(()=>from&&to&&to>from?getPosts(from,to,useFav?favIds:null).filter(p=>!p.card):[],[from,to,useFav,favIds.join(),tick,dataKey]);
  /* account rings: everyone who posted in this period, favorites first; a tapped ring narrows the paper to that account */
  const rings=useMemo(()=>{const m=new Map();postsAll.forEach(p=>{const r=m.get(p.it.id);if(r)r.n++;else m.set(p.it.id,{it:p.it,n:1,last:0});const r2=m.get(p.it.id);r2.last=Math.max(r2.last,p.e.publishedMs||0)});
    const fr=id=>{const i=favIds.indexOf(id);return i<0?1e9:i};
    return[...m.values()].sort((a,b)=>fr(a.it.id)-fr(b.it.id)||b.n-a.n||b.last-a.last)},[postsAll]);
  const onlyIt=only?(rings.find(r=>r.it.id===only)||{}).it:null;
  useEffect(()=>{if(only&&!onlyIt)setOnly('')},[only,!!onlyIt]);
  const posts=useMemo(()=>onlyIt?postsAll.filter(p=>p.it.id===only):postsAll,[postsAll,only,!!onlyIt]);
  const favRank=id=>favIds.indexOf(id);
  const gName=id=>{const g=(groups||[]).find(x=>x.id===id);return g?String(g.name||'').trim():''};
  /* transcripts */
  const vidPosts=useMemo(()=>posts.filter(p=>ytOf(p)),[posts]); // Shorts too: each prints as a (short) story
  const job=p=>tx&&tx.job?tx.job(p.e):null;
  const allVids=useMemo(()=>postsAll.filter(p=>ytOf(p)),[postsAll]); // transcripts load for the whole period, whichever ring is on
  const saved=p=>tx&&tx.get?tx.get(p.e):null;
  const txText=p=>{const g=saved(p);return g?g.text:((txm[p.e.url]||{}).text||'')};
  const txState=p=>txText(p)?'ok':((txm[p.e.url]||{}).st||(txTried[p.e.url]&&Date.now()-txTried[p.e.url]<10*60000?'none':'loading'));
  const vidKey=allVids.map(p=>p.e.url).join('|');
  useEffect(()=>{
    if(!tx||!tx.load)return;
    const need=allVids.filter(p=>!txText(p)&&!(txm[p.e.url]&&txm[p.e.url].st!=='loading')&&!(txTried[p.e.url]&&Date.now()-txTried[p.e.url]<10*60000)).slice(0,40);
    if(!need.length)return;
    let on=true,i=0;const fin=new Set();
    setTxm(m=>{const n={...m};need.forEach(p=>{n[p.e.url]={st:'loading'}});return n});
    const worker=async()=>{while(on&&i<need.length){const p=need[i++];let t='';try{t=await tx.load(p.e,p.it.name)}catch(e){}
      fin.add(p.e.url);if(!t)txTried[p.e.url]=Date.now();
      if(on&&alive.current)setTxm(m=>({...m,[p.e.url]:t?{st:'ok',text:t}:{st:'none'}}))}};
    worker();worker();
    return()=>{on=false;if(alive.current)setTxm(m=>{const n={...m};need.forEach(p=>{if(!fin.has(p.e.url)&&n[p.e.url]&&n[p.e.url].st==='loading')delete n[p.e.url]});return n})};
  },[vidKey,!!tx]);
  /* sections (AI topics or your groups) */
  const ck=mode==='ai'?posts.map(p=>p.e.url).join('|').length+':'+from+':'+to+':'+(useFav?'f':'a')+':'+posts.length:'';
  const aiHit=mode==='ai'?aiC[ck]:null;
  const runAi=async()=>{if(!posts.length)return;setAiBusy(true);setAiErr('');
    try{const r=await aiTopics(S,posts);const c=Object.assign({},loadAiCache(),{[ck]:r});saveAiCache(c);setAiC(c)}
    catch(e){setAiErr((e&&e.message)||'AI failed')}finally{setAiBusy(false)}};
  useEffect(()=>{if(mode==='ai'&&aiKeyed(S)&&posts.length&&!aiHit&&!aiBusy&&!aiErr)runAi()},[mode,ck]);
  const secOf=p=>mode==='ai'?((aiHit&&aiHit.topics[p.e.url])||kwTopic(p)):(gName(p.it.groupId)||'More');
  const txKey=vidPosts.map(p=>txText(p).length).join(',')+(tx&&tx.key||'');
  const paper=useMemo(()=>{
    if(!posts.length)return null;
    const ready=vidPosts.filter(p=>txText(p));
    const waiting=vidPosts.filter(p=>!txText(p));
    const briefs=posts.filter(p=>!vidPosts.includes(p));
    const m=new Map();ready.forEach(p=>{const k=secOf(p);if(!m.has(k))m.set(k,[]);m.get(k).push(p)});
    const score=p=>leadScore(p,favRank(p.it.id))+Math.min(3,wordsOf(txText(p))/1500);
    m.forEach(l=>l.sort((a,b)=>score(b)-score(a)));
    let secs=[...m.entries()].map(([name,list])=>({name,list}));
    secs.sort((a,b)=>(a.name==='More'||a.name==='Other')-(b.name==='More'||b.name==='Other')||b.list.length-a.list.length);
    secs.forEach((s,i)=>s.color=SEC_C[i%SEC_C.length]);
    let lead=aiHit&&aiHit.lead?ready.find(p=>p.e.url===aiHit.lead):null;
    if(!lead)lead=ready.slice().sort((a,b)=>score(b)-score(a))[0]||null;
    const leadSec=lead?secs.find(s=>s.list.includes(lead)):null;
    return{secs,lead,leadSec,ready,waiting,briefs};
  },[posts,mode,aiHit,groups,txKey]);
  /* reading language: the original, or a translation saved with each video */
  const trOf=p=>{const g=saved(p);return g&&g.tr?g.tr:{}};
  const textIn=p=>lang!=='orig'&&String(trOf(p)[lang]||'').trim()?trOf(p)[lang]:txText(p);
  const needsTr=p=>lang!=='orig'&&txText(p)&&!String(trOf(p)[lang]||'').trim()&&scriptName(txText(p))!==lang;
  const translateOne=async p=>{
    if(!tx||!tx.translate)return false;const u=p.e.url;
    setTrBusy(b=>({...b,[u]:'Translating…'}));
    try{await tx.translate(p.e,p.it.name,lang,msg=>alive.current&&setTrBusy(b=>({...b,[u]:msg})));return true}
    catch(e){toastFn&&toastFn((e&&e.message)||'Translation failed');return false}
    finally{if(alive.current)setTrBusy(b=>{const n={...b};delete n[u];return n})}
  };
  const translateAll=async()=>{if(!paper||allBusy)return;setAllBusy(true);
    let n=0;for(const p of paper.ready){if(!alive.current)break;if(needsTr(p)&&await translateOne(p))n++}
    if(alive.current){setAllBusy(false);toastFn&&toastFn(n?n+' stor'+(n===1?'y':'ies')+' translated into '+lang:'Nothing left to translate')}};
  /* paper colours: cream newsprint on light themes, dark newsprint on dark */
  const dk=isDarkTheme(T.id);
  const C=dk?{bg:'#0d0d0f',ink:'#ececee',card:'#17171a',hair:'#2a2a2e',meta:'#8c8c92',rule:'#ececee',field:'#17171a',body:'#d6d6da',link:'#ff8a7a'}
    :{bg:'#f6f3ec',ink:'#1b1b1b',card:'#ffffff',hair:'#e2ddd0',meta:'#857f73',rule:'#1b1b1b',field:'#ffffff',body:'#2b2925',link:'#a5281b'};
  const serif='Georgia,"Times New Roman",'+INDIC_SERIF+',serif';
  const meta=p=>[nameOf(p.it),appLabel(srcOf(p.it)),ago(p.e.publishedMs)].filter(Boolean).join(' · ');
  const done=p=>!!(isDone&&isDone(p));
  const watchList=paper?paper.ready.concat(paper.waiting):[];
  const watch=p=>{vibrate&&vibrate(5);const i=watchList.indexOf(p);if(onWatch&&i>=0)onWatch(watchList,i);else if(onWatch)onWatch([p],0);else onOpen(p)};
  const pill=(on,label,fn,key)=>h('button',{key:key||label,onClick:fn,'aria-pressed':on,className:'act95',style:{flexShrink:0,padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:700,fontFamily:UIF,
    background:on?C.ink:C.field,color:on?C.bg:C.ink,border:'1px solid '+(on?C.ink:C.hair)}},label);
  const inp={width:'100%',minWidth:0,boxSizing:'border-box',border:'1px solid '+C.hair,background:C.field,color:C.ink,borderRadius:skR(10),padding:'8px 8px',fontSize:13.5,fontFamily:UIF,colorScheme:dk?'dark':'light'};
  const img=(src,st)=>src?h('img',{src,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:e=>{e.target.style.display='none'},style:Object.assign({display:'block',objectFit:'cover',background:C.hair},st)}):null;
  const rowLabel=t=>h('span',{style:{fontFamily:UIF,fontSize:11.5,fontWeight:700,color:C.meta}},t);
  const playIco=sz=>h('svg',{width:sz,height:sz,viewBox:'0 0 24 24',fill:'currentColor'},h('path',{d:'M8 5.5v13l11-6.5z'}));
  const ready=paper?paper.ready.length:0,loadingN=paper?paper.waiting.filter(p=>txState(p)==='loading').length:0;
  /* generate transcripts for the period's videos that have none: Whisper on GitHub (token) → Gemini (key) → one GitHub issue */
  const engine=tx&&tx.can?(tx.can.gh?'whisper':tx.can.gemini?'gemini':'issue'):'';
  const runningN=paper?paper.waiting.filter(p=>txBusy(job(p))).length:0;
  const missing=paper?paper.waiting.filter(p=>txState(p)!=='loading'&&!txBusy(job(p))):[];
  const failedN=missing.filter(p=>{const j=job(p);return j&&j.status==='error'}).length;
  const generate=async(list,quiet)=>{
    if(!list.length||!tx||gen)return;vibrate&&vibrate(6);
    if(engine==='whisper'){let n=0,err='';
      for(const p of list){const vid=ytOf(p);autoSent[vid]=1;
        try{await tx.whisper(p.e,p.it.name);n++}catch(e){err=(e&&e.message)||'Couldn’t start it';break}}
      if(toastFn)toastFn(err?(n?'Started '+n+' · then: '+err:err):(quiet?'Sent ':'Started ')+n+' video'+(n===1?'':'s')+' to Whisper on GitHub — the paper fills in as they finish');
      return}
    if(engine==='gemini'){genStop.current=false;let n=0,err='';
      for(let i=0;i<list.length;i++){const p=list[i];if(genStop.current||!alive.current)break;
        setGen({i:i+1,n:list.length,label:titleOf(p)});
        try{const t=await tx.gemini(p.e,p.it.name,m=>alive.current&&setGen(g=>g&&{...g,label:m}));n++;
          if(alive.current)setTxm(m=>({...m,[p.e.url]:{st:'ok',text:t}}))}
        catch(e){err=(e&&e.message)||'Gemini failed';if(/key|quota|429|403/i.test(err))break}}
      if(alive.current)setGen(null);
      if(toastFn)toastFn(n?n+' transcript'+(n===1?'':'s')+' printed'+(err?' · '+err:''):(err||'Stopped'));
      return}
    const n=tx.requestBatch(list.map(p=>({e:p.e,name:p.it.name})));
    if(toastFn&&n)toastFn('Tap Submit on GitHub — the feed job transcribes '+n+' video'+(n===1?'':'s')+' (usually within 15 minutes)');
  };
  /* automatic: with a GitHub token, videos without captions go to Whisper by themselves (once each per session) */
  const autoList=engine==='whisper'&&auto?missing.filter(p=>{const v=ytOf(p);return!job(p)&&!autoSent[v]&&txState(p)==='none'}):[];
  const autoKey=autoList.map(ytOf).join();
  useEffect(()=>{if(!autoKey)return;const t=setTimeout(()=>generate(autoList.slice(0,12),true),1500);return()=>clearTimeout(t)},[autoKey]);
  const trLeft=paper?paper.ready.filter(needsTr).length:0;
  const head=h('div',{style:{padding:'4px 16px 10px',textAlign:'center',borderBottom:'3px double '+C.rule}},
    h('div',{style:{fontFamily:serif,fontStyle:'italic',fontWeight:700,fontSize:31,letterSpacing:'-.01em',lineHeight:1.05}},(brief&&brief.paperName)||'My Morning Post'),
    /* one line each, so the date never wraps into the counts */
    h('div',{style:{fontFamily:UIF,fontSize:11,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:C.meta,marginTop:8,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},fmtRange(from,to)),
    h('div',{style:{fontFamily:UIF,fontSize:10.5,fontWeight:600,letterSpacing:'.05em',textTransform:'uppercase',color:C.meta,marginTop:3}},
      ready+' transcript'+(ready===1?'':'s')+' · '+new Set(posts.map(p=>p.it.id)).size+' source'+(new Set(posts.map(p=>p.it.id)).size===1?'':'s')+(loadingN?' · '+loadingN+' printing…':'')+(runningN?' · '+runningN+' transcribing':'')),
    /* filters: folded into one line with a side arrow; tap to open them, tap again to fold them away */
    h('button',{onClick:()=>{vibrate&&vibrate(5);const v=!fOpen;setFOpenS(v);keep('insta_fav_paper_f',v?'1':'0')},'aria-expanded':fOpen,'aria-label':fOpen?'Hide filters':'Show filters',className:'act98',
      style:{display:'flex',alignItems:'center',gap:8,width:'100%',marginTop:12,padding:'8px 10px 8px 12px',borderRadius:skR(12),background:C.field,border:'1px solid '+C.hair,color:C.ink,fontFamily:UIF,textAlign:'left'}},
      h('span',{style:{display:'flex',flexShrink:0,color:C.meta}},typeof Icons!=='undefined'&&Icons.filter?Icons.filter(16):'Filters'),
      h('span',{style:{flex:1,minWidth:0,fontSize:12.5,fontWeight:650,letterSpacing:'-.01em',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},
        [(PRESETS.find(x=>x[0]===preset)||['',''])[1],mode==='ai'?'✦ AI topics':'My groups',scope==='fav'?'♥ Favorites':'All accounts',lang==='orig'?'Original':'文A '+lang].join(' · ')),
      h('span',{style:{display:'flex',flexShrink:0,color:C.meta,transition:'transform 220ms ease',transform:fOpen?'rotate(90deg)':'none'}},
        typeof Icons!=='undefined'&&Icons.chevR?Icons.chevR(16):'›')),
    fOpen?h('div',{className:'fdin'},
    h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',marginTop:10,justifyContent:'flex-start'}},PRESETS.map(([k,l])=>pill(preset===k,l,()=>setPreset(k),k))),
    preset==='custom'?h('div',{style:{display:'grid',gridTemplateColumns:'auto 1fr',alignItems:'center',gap:'6px 10px',marginTop:10,fontFamily:UIF,fontSize:12,fontWeight:700,color:C.meta,textAlign:'left'}},
      'From',h('input',{type:'datetime-local',value:custom.from,max:custom.to,onChange:e=>{const c={...custom,from:e.target.value};setCustom(c);keep('insta_fav_paper_c',c)},style:inp}),
      'To',h('input',{type:'datetime-local',value:custom.to,min:custom.from,onChange:e=>{const c={...custom,to:e.target.value};setCustom(c);keep('insta_fav_paper_c',c)},style:inp})):null,
    h('div',{style:{display:'grid',gridTemplateColumns:'auto 1fr',alignItems:'center',gap:'8px 10px',marginTop:10,textAlign:'left'}},
      rowLabel('Sections'),
      h('div',{style:{display:'flex',gap:6}},pill(mode==='groups','My groups',()=>setMode('groups')),pill(mode==='ai','✦ AI topics',()=>setMode('ai'))),
      rowLabel('Accounts'),
      h('div',{style:{display:'flex',gap:6}},pill(scope==='fav','♥ Favorites',()=>setScope('fav')),pill(scope==='all','All accounts',()=>setScope('all'))),
      rowLabel('文A Read in'),
      h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},pill(lang==='orig','Original',()=>setLang('orig'),'orig'),PAPER_LANGS.map(l=>pill(lang===l,l,()=>setLang(l),l)))),
    mode==='ai'?h('div',{style:{fontFamily:UIF,fontSize:11.5,color:C.meta,marginTop:8,textAlign:'left',lineHeight:1.4}},
      aiBusy?'✦ The AI is sorting '+posts.length+' stories into topics…':
      aiErr?h(Fragment,null,'AI topics failed ('+aiErr+') · sorted by keywords for now · ',h('button',{onClick:()=>{setAiErr('');runAi()},style:{color:C.ink,fontWeight:700,textDecoration:'underline',fontSize:11.5}},'Try again')):
      aiHit?h(Fragment,null,'✦ Sorted by AI · ',h('button',{onClick:runAi,style:{color:C.ink,fontWeight:700,textDecoration:'underline',fontSize:11.5}},'Sort again')):
      !aiKeyed(S)?'Sorted by keywords. For AI topics, add a Gemini or OpenRouter key in Settings → AI.':null):null,
    scope==='fav'&&!favIds.length?h('div',{style:{fontFamily:UIF,fontSize:11.5,color:C.meta,marginTop:8,textAlign:'left'}},'No favorites yet, so this paper uses all accounts.'):null):null,
    lang!=='orig'&&trLeft?h('button',{onClick:translateAll,disabled:allBusy,className:'act95',style:{display:'block',width:'100%',marginTop:10,padding:'9px 0',borderRadius:skR(10),fontFamily:UIF,fontSize:13,fontWeight:750,
      background:C.ink,color:C.bg,opacity:allBusy?.6:1}},allBusy?'Translating into '+lang+'…':'文A Translate '+trLeft+' stor'+(trLeft===1?'y':'ies')+' into '+lang):null);
  /* account rings: tap one to read only that account; tap it again (or Show all) for everyone */
  const GREEN='#2e9e5b';
  const ringsEl=rings.length>1?h('div',{style:{borderBottom:'1px solid '+C.hair}},
    h('div',{className:'sx',role:'tablist','aria-label':'Accounts in this paper',style:{display:'flex',gap:12,overflowX:'auto',padding:'12px 16px 10px'}},
      rings.map(r=>{const on=only===r.it.id,dim=only&&!on;
        return h('button',{key:r.it.id,role:'tab','aria-selected':on,onClick:()=>{vibrate&&vibrate(5);setOnly(on?'':r.it.id)},className:'act95',
          style:{flexShrink:0,width:64,display:'flex',flexDirection:'column',alignItems:'center',gap:5,opacity:dim?.45:1,transition:'opacity 160ms'}},
          h('span',{style:{position:'relative',display:'block'}},
            h('span',{style:{display:'block',width:58,height:58,borderRadius:'50%',padding:on?3:2.5,boxSizing:'border-box',
              background:on?C.link:(favRank(r.it.id)>=0?'conic-gradient(from 210deg,'+C.link+',#e8a33d,'+GREEN+','+C.link+')':C.hair)}},
              h('span',{style:{display:'flex',width:'100%',height:'100%',borderRadius:'50%',alignItems:'center',justifyContent:'center',background:C.bg}},h(Ava,{it:r.it,size:on?46:48}))),
            h('span',{style:{position:'absolute',top:-2,right:-4,minWidth:20,height:20,padding:'0 5px',boxSizing:'border-box',borderRadius:skR(10),background:GREEN,color:'#fff',border:'2px solid '+C.bg,
              fontFamily:UIF,fontSize:10.5,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center'}},r.n),
            h('span',{style:{position:'absolute',right:-2,bottom:0,display:'flex',width:18,height:18,borderRadius:skR(9),background:C.bg,alignItems:'center',justifyContent:'center'}},appIcon(srcOf(r.it),12))),
          h('span',{style:{maxWidth:64,fontFamily:UIF,fontSize:11,fontWeight:on?800:600,color:on?C.ink:C.meta,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},nameOf(r.it)))})),
    onlyIt?h('div',{style:{display:'flex',alignItems:'center',gap:8,margin:'0 16px 10px',padding:'7px 8px 7px 12px',borderRadius:skR(10),background:hexA(C.link,dk?.18:.08),fontFamily:UIF,fontSize:12.5,color:C.ink}},
      h('span',{style:{flex:1,minWidth:0,lineHeight:1.35}},'Showing only ',h('b',null,nameOf(onlyIt)),' · '+posts.length+' stor'+(posts.length===1?'y':'ies')),
      h('button',{onClick:()=>{vibrate&&vibrate(5);setOnly('')},className:'act95',style:{flexShrink:0,display:'flex',alignItems:'center',gap:4,padding:'4px 8px',borderRadius:skR(8),fontWeight:750,color:C.link}},'Show all',h('span',{'aria-hidden':true,style:{fontSize:14,lineHeight:1}},'✕'))):null):null;
  /* generate transcripts: follows the period (and ring) on screen */
  const engLabel=engine==='whisper'?'Whisper on GitHub · keeps going if you leave':engine==='gemini'?'Gemini · keep the app open while it works':'GitHub · one tap on Submit, then it runs by itself';
  const genEl=!paper||!tx||!engine||(!missing.length&&!runningN&&!gen)?null:h('div',{style:{margin:'12px 16px 4px',padding:'12px 12px 10px',borderRadius:skR(12),background:C.card,border:'1px solid '+C.hair,fontFamily:UIF}},
    gen?h(Fragment,null,
      h('div',{style:{display:'flex',alignItems:'center',gap:10}},
        h('span',{className:'spin',style:{width:16,height:16,borderRadius:skR(8),border:'2px solid '+C.hair,borderTopColor:C.ink,flexShrink:0}}),
        h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:13.5,fontWeight:750}},'Transcribing '+gen.i+' of '+gen.n+' with Gemini'),
          h('div',{style:{fontSize:11.5,color:C.meta,marginTop:2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},gen.label)),
        h('button',{onClick:()=>{genStop.current=true},className:'act95',style:{flexShrink:0,fontSize:12.5,fontWeight:750,color:C.link,padding:'4px 6px'}},'Stop')),
      h('div',{style:{height:4,borderRadius:2,background:C.hair,marginTop:10,overflow:'hidden'}},h('div',{style:{height:'100%',width:Math.round((gen.i-1)/gen.n*100)+'%',background:C.ink,transition:'width 300ms'}}))):
    h(Fragment,null,
      missing.length?h('button',{onClick:()=>generate(missing),className:'act95',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:7,width:'100%',padding:'10px 0',borderRadius:skR(10),background:C.ink,color:C.bg,fontSize:13.5,fontWeight:750}},
        '✦ Generate '+missing.length+' transcript'+(missing.length===1?'':'s')+(onlyIt?' for '+nameOf(onlyIt):'')):null,
      h('div',{style:{fontSize:11.5,color:C.meta,marginTop:missing.length?7:0,lineHeight:1.45,textAlign:'center'}},
        runningN?h('b',{style:{color:C.ink}},runningN+' transcribing on GitHub now · '):null,
        missing.length?(failedN?failedN+' failed before · ':'')+'Uses '+engLabel+'.':'They print here as they finish.'),
      engine==='whisper'?h('button',{onClick:()=>{const v=!auto;setAutoS(v);keep(AUTO_KEY,v?'1':'0');vibrate&&vibrate(5)},role:'switch','aria-checked':auto,className:'act98',
        style:{display:'flex',alignItems:'center',gap:10,width:'100%',marginTop:9,paddingTop:9,borderTop:'1px solid '+C.hair,textAlign:'left',color:C.ink}},
        h('span',{style:{flex:1,fontSize:12.5,lineHeight:1.4}},h('b',null,'Automatic'),h('span',{style:{color:C.meta}},' · videos without captions go to Whisper by themselves')),
        h('span',{style:{width:36,height:22,borderRadius:skR(11),background:auto?GREEN:C.hair,position:'relative',flexShrink:0,transition:'background 160ms'}},
          h('span',{style:{position:'absolute',top:2,left:auto?16:2,width:18,height:18,borderRadius:skR(9),background:'#fff',transition:'left 160ms'}}))):
      h('div',{style:{fontSize:11,color:C.meta,marginTop:7,lineHeight:1.45,textAlign:'center'}},'To make it automatic, add a GitHub token in Settings → AI → Video transcripts.')));
  /* one story: headline, byline, standfirst, the transcript as paragraphs, Watch video */
  const watchLink=(p,label)=>h('button',{onClick:()=>watch(p),className:'act95',style:{display:'inline-flex',alignItems:'center',gap:5,fontFamily:UIF,fontSize:13,fontWeight:750,color:C.link,padding:'4px 0'}},
    h('span',{style:{display:'flex',width:20,height:20,borderRadius:skR(10),background:C.link,color:C.bg,alignItems:'center',justifyContent:'center'}},playIco(11)),label||'Watch video');
  const story=(p,o)=>{
    const u=p.e.url,full=textIn(p),ps=paras(full),isOpen=!!open[u];
    const show=isOpen?ps:ps.slice(0,o.lead?5:2);
    const stand=lang==='orig'?snippetOf(p):''; // the video's own description, as the standfirst
    const w=wordsOf(full),mins=Math.max(1,Math.round(w/230));
    const trNow=lang!=='orig'&&String(trOf(p)[lang]||'').trim();
    const bodyP=(t,i)=>h('p',{key:i,style:{margin:'0 0 .8em',fontFamily:serif,fontSize:o.lead?16.5:15.5,lineHeight:1.62,color:C.body,textAlign:'justify',hyphens:'auto',WebkitHyphens:'auto'}},
      i===0&&o.lead?h(Fragment,null,h('span',{style:{float:'left',fontFamily:serif,fontWeight:700,fontSize:52,lineHeight:.82,padding:'6px 7px 0 0',color:C.ink}},t.charAt(0)),t.slice(1)):t);
    return h('article',{key:u,style:{padding:o.lead?'16px 16px 8px':'12px 0 10px',borderBottom:o.lead?'none':'1px solid '+C.hair,opacity:done(p)&&!o.lead?.85:1}},
      o.kicker?h('div',{style:{fontFamily:UIF,fontSize:10.5,fontWeight:800,letterSpacing:'.08em',textTransform:'uppercase',color:o.color||C.link,marginBottom:6}},o.kicker):null,
      h('h2',{style:{margin:0,fontFamily:serif,fontWeight:700,fontStyle:o.lead?'italic':'normal',fontSize:o.lead?27:19,lineHeight:1.14,color:C.ink,letterSpacing:'-.005em'}},titleOf(p)),
      h('div',{style:{fontFamily:UIF,fontSize:11.5,color:C.meta,margin:'7px 0 9px',display:'flex',flexWrap:'wrap',gap:'2px 8px'}},
        h('span',{style:{fontWeight:700,color:C.ink}},'By '+nameOf(p.it)),h('span',null,appLabel(srcOf(p.it))+' · '+ago(p.e.publishedMs)),h('span',null,mins+' min read'),
        trNow?h('span',{style:{fontWeight:700}},'文A '+lang):null),
      o.lead&&thumbOf(p)?h('figure',{style:{margin:'0 0 10px'}},
        h('div',{role:'button',tabIndex:0,onClick:()=>watch(p),className:'act98',style:{position:'relative',cursor:'pointer'}},img(thumbOf(p),{width:'100%',aspectRatio:'16 / 9',borderRadius:4}),
          h('span',{style:{position:'absolute',left:10,bottom:10,display:'flex',alignItems:'center',gap:6,padding:'6px 11px',borderRadius:skR(16),background:'rgba(0,0,0,.66)',color:'#fff',fontFamily:UIF,fontSize:12.5,fontWeight:700}},playIco(12),'Watch in app')),
        h('figcaption',{style:{fontFamily:UIF,fontSize:11,color:C.meta,marginTop:5}},'From the video by '+nameOf(p.it)+'. The story below is its transcript.')):null,
      stand&&o.lead?h('div',{style:{fontFamily:serif,fontStyle:'italic',fontSize:17,display:'-webkit-box',WebkitLineClamp:4,WebkitBoxOrient:'vertical',overflow:'hidden',lineHeight:1.45,color:C.ink,margin:'0 0 12px',paddingBottom:10,borderBottom:'1px solid '+C.hair}},stand):null,
      !o.lead&&thumbOf(p)&&o.pic?h('div',{role:'button',tabIndex:0,onClick:()=>watch(p),className:'act98',style:{float:'right',position:'relative',margin:'2px 0 6px 12px',cursor:'pointer'}},
        img(thumbOf(p),{width:112,height:63,borderRadius:4}),h('span',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'#fff'}},h('span',{style:{display:'flex',width:26,height:26,borderRadius:skR(13),background:'rgba(0,0,0,.55)',alignItems:'center',justifyContent:'center'}},playIco(13)))):null,
      show.map(bodyP),
      h('div',{style:{clear:'both'}}),
      trBusy[u]?h('div',{style:{fontFamily:UIF,fontSize:12.5,color:C.meta,margin:'2px 0 6px'}},trBusy[u]):
        needsTr(p)?h('button',{onClick:()=>translateOne(p),className:'act95',style:{fontFamily:UIF,fontSize:12.5,fontWeight:700,color:C.ink,textDecoration:'underline',margin:'0 0 6px'}},'文A Translate this story into '+lang):null,
      h('div',{style:{display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}},
        ps.length>show.length||isOpen&&ps.length>(o.lead?5:2)?h('button',{onClick:()=>setOpen(x=>({...x,[u]:!isOpen})),className:'act95',style:{fontFamily:UIF,fontSize:13,fontWeight:750,color:C.ink,padding:'4px 0'}},
          isOpen?'Show less ▴':'Continue reading · '+(ps.length-show.length)+' more paragraph'+(ps.length-show.length===1?'':'s')+' ▾'):null,
        watchLink(p)));
  };
  let body;
  if(!paper)body=h('div',{style:{padding:'50px 28px',textAlign:'center',fontFamily:UIF,color:C.meta,fontSize:14,lineHeight:1.55}},
    to<=from?'“To” has to be after “From”.':'Nothing was posted in this period'+(useFav?' by your favorites':'')+'. Try another period'+(useFav?' or All accounts':'')+'.');
  else{
    const {secs,lead,leadSec,waiting,briefs}=paper;
    const leadEl=lead?story(lead,{lead:true,kicker:'Lead story'+(leadSec?' · '+leadSec.name:''),color:leadSec&&leadSec.color}):
      h('div',{style:{padding:'40px 28px 20px',textAlign:'center',fontFamily:UIF,color:C.meta,fontSize:14,lineHeight:1.55}},
        loadingN?'Printing the transcripts of '+waiting.length+' video'+(waiting.length===1?'':'s')+'…':runningN?'Transcribing '+runningN+' video'+(runningN===1?'':'s')+' — the stories print here as they finish.':
        waiting.length?'No transcripts for these videos yet. Tap ✦ Generate above to make them.':'No transcripts for the videos in this period yet.');
    /* contents box: the sections and how many stories each has */
    const index=secs.length>1?h('div',{style:{margin:'4px 16px 14px',padding:'10px 12px',border:'1px solid '+C.rule,fontFamily:UIF}},
      h('div',{style:{fontSize:10.5,fontWeight:800,letterSpacing:'.08em',textTransform:'uppercase',marginBottom:6}},'Inside today'),
      secs.map(s=>h('button',{key:s.name,onClick:()=>{const el=document.getElementById('fp-sec-'+s.name.replace(/\W+/g,'_'));if(el)el.scrollIntoView({behavior:'smooth',block:'start'})},
        style:{display:'flex',width:'100%',justifyContent:'space-between',padding:'4px 0',fontSize:13,color:C.ink,borderTop:'1px dotted '+C.hair}},
        h('span',{style:{fontWeight:700,color:dk?C.ink:s.color}},s.name),h('span',{style:{color:C.meta}},s.list.length+' stor'+(s.list.length===1?'y':'ies'))))):null;
    const sections=secs.map(s=>{const rest=s.list.filter(p=>p!==lead);if(!rest.length)return null;
      return h('section',{key:s.name,id:'fp-sec-'+s.name.replace(/\W+/g,'_'),style:{margin:'0 16px 18px',borderTop:'2px solid '+C.rule,paddingTop:8,scrollMarginTop:typeof padTop==='number'?padTop:0}},
        h('div',{style:{fontFamily:serif,fontStyle:'italic',fontWeight:700,fontSize:19,padding:'6px 10px',borderRadius:skR(6),background:hexA(s.color,dk?.22:.1),color:dk?'#fff':s.color,display:'flex',justifyContent:'space-between',alignItems:'baseline'}},
          s.name,h('span',{style:{fontFamily:UIF,fontStyle:'normal',fontSize:11,fontWeight:700,color:C.meta}},s.list.length+' stor'+(s.list.length===1?'y':'ies'))),
        rest.map((p,i)=>story(p,{pic:true})))});
    /* videos whose transcript isn't here yet */
    const waitEl=waiting.length?h('section',{style:{margin:'0 16px 18px',borderTop:'2px solid '+C.rule,paddingTop:8}},
      h('div',{style:{fontFamily:UIF,fontSize:10.5,fontWeight:800,letterSpacing:'.08em',textTransform:'uppercase',color:C.meta,padding:'4px 0 2px'}},'Still to print · '+waiting.length),
      waiting.map(p=>{const st=txState(p);return h('div',{key:p.e.url,style:{display:'flex',alignItems:'flex-start',gap:10,padding:'9px 0',borderBottom:'1px solid '+C.hair}},
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontFamily:serif,fontSize:15,lineHeight:1.28,color:C.ink}},titleOf(p)),
          (()=>{const j=job(p),busy=txBusy(j),bad=j&&j.status==='error';
            return h('div',{style:{fontFamily:UIF,fontSize:11,color:bad?C.link:C.meta,marginTop:3}},meta(p)+(isShortEntry(p.e)?' · Short':'')+' · '+
              (st==='loading'?'getting the transcript…':busy?'transcribing'+(j.step?' — '+String(j.step).replace(/…$/,'')+'…':'…'):bad?'failed: '+(j.error||'no transcript'):'no transcript yet'))})(),
          h('div',{style:{display:'flex',gap:14,marginTop:4}},
            st!=='loading'&&!txBusy(job(p))&&tx&&tx.ask?h('button',{onClick:()=>tx.ask(p.e,p.it.name),className:'act95',style:{fontFamily:UIF,fontSize:12.5,fontWeight:750,color:C.ink,textDecoration:'underline',padding:'4px 0'}},'Get transcript'):null,
            watchLink(p,'Watch'))))})):null;
    /* other apps' posts: short briefs in words */
    const briefsEl=briefs.length?h('section',{style:{margin:'0 16px 18px',borderTop:'2px solid '+C.rule,paddingTop:8}},
      h('div',{style:{fontFamily:serif,fontStyle:'italic',fontWeight:700,fontSize:19,padding:'4px 0 2px'}},'In brief'),
      briefs.slice(0,60).map(p=>{const t=titleOf(p),sn=snippetOf(p);return h('div',{key:p.e.url,role:'button',tabIndex:0,onClick:()=>{vibrate&&vibrate(5);onOpen(p)},className:'act98',style:{padding:'8px 0',borderBottom:'1px solid '+C.hair,cursor:'pointer'}},
        h('div',{style:{fontFamily:serif,fontSize:15,fontWeight:700,lineHeight:1.28,color:C.ink}},t),
        sn&&sn!==t?h('div',{style:{fontFamily:serif,fontSize:14,lineHeight:1.45,color:C.body,marginTop:3,display:'-webkit-box',WebkitLineClamp:4,WebkitBoxOrient:'vertical',overflow:'hidden'}},sn):null,
        h('div',{style:{fontFamily:UIF,fontSize:10.5,color:C.meta,marginTop:3}},meta(p)))})):null;
    body=h(Fragment,null,leadEl,index,sections,waitEl,briefsEl,
      h('div',{style:{textAlign:'center',fontFamily:UIF,fontSize:11,color:C.meta,padding:'4px 20px 10px'}},'Stories are the videos’ transcripts · ▶ plays the video in the app'));
  }
  return h('div',{className:'sy',style:{position:'absolute',inset:0,overflowY:'auto',WebkitOverflowScrolling:'touch',background:C.bg,color:C.ink,padding:(typeof padTop==='string'?padTop:'calc('+padTop+'px + env(safe-area-inset-top))')+' 0 '+padBottom}},
    h('div',{style:{maxWidth:640,margin:'0 auto'}},head,ringsEl,genEl,body));
}

window.InstaFavorites={FavSuggest,FavManage,FavPaper,favList,toggleFav,TABS:[['posts','Posts']].concat(window.InstaTrending?[window.InstaTrending.TAB]:[],[['paper','Newspaper'],['manage','Manage']])};
})();
