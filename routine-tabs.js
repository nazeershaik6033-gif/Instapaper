/* Instapaper — My Routine › tabs: Feed · Reels · Legacy · Accounts
   - RoutineTabBar: the underlined tab row with a search button (dark over the full-screen feed, themed on pages)
   - RoutineSearch: the search field it opens; each tab filters its own content with it
   - ControlPill + ControlSheet: ♥ Favorites, All, and everything that used to sit on top of the feed (period, app, group, day, refresh,
     playlist / paper) lives in one bottom sheet, opened from a small pill at the bottom of the screen
   - AccountsView: every account and channel you follow. Add pastes one link or many (each one's app recognised); a tap opens one sheet
     that saves as you change it (name, link, group, shown/hidden, delete); swipe a row left to hide or delete, right to move it; hold to
     select several; delete and hide can be undone; "Needs attention" on top lists what isn't working, with Fix all. With a GitHub token
     changes reach the feed job by themselves; without one the card on top sets it up in place.
   Loaded before app.js; app.js globals (h, Icons, Sheet, ARow, SRC_DEF, SRC_ICON, srcOf, hasFeed, …) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useMemo,useRef}=React;
const TABS=[['feed','Feed'],['reels','Reels'],['accounts','Accounts'],['legacy','Legacy']];
const PINK='#d62976';
const toBody=el=>window.ReactDOM&&ReactDOM.createPortal?ReactDOM.createPortal(el,document.body):el;

/* ---------- tab row ---------- */
function RoutineTabBar({T,tabs,active,onTab,onSearch,searchOn,dark,badges,even,trail}){
  /* even: the tabs share the width equally, active one in pink with a pink underline (the routine's own header) */
  const fg=dark?'#fff':T.fg,sub=dark?'rgba(255,255,255,.55)':T.sub,hair=dark?'rgba(255,255,255,.12)':T.hair,acc=dark||even?PINK:T.accent;
  return h('div',{role:'tablist','aria-label':'My Routine',style:{display:'flex',alignItems:'flex-end',height:44,padding:'0 6px 0 8px',borderBottom:'1px solid '+hair}},
    h('div',{className:'sx',style:{display:'flex',alignItems:'flex-end',gap:0,minWidth:0,flex:1,overflowX:'auto',height:'100%'}},
      (tabs||TABS).map(([k,l])=>{const on=active===k,n=badges&&badges[k];
        return h('button',{key:k,role:'tab','aria-selected':on,onClick:()=>onTab(k),className:'act95',
          style:{position:'relative',flexShrink:0,flex:even?1:'none',justifyContent:'center',display:'flex',alignItems:'center',gap:4,padding:'0 10px 11px',fontSize:even?16:15.5,fontWeight:on?750:600,color:on?(even?PINK:fg):sub,whiteSpace:'nowrap',transition:'color 200ms ease'}},
          l,n?h('span',{style:{fontSize:10.5,fontWeight:800,color:acc,alignSelf:'flex-start',marginTop:-2}},n>99?'99+':String(n)):null,
          h('span',{style:{position:'absolute',left:even?'22%':10,right:even?'22%':10,bottom:-1,height:even?3:2.5,borderRadius:2,background:acc,transform:on?'scaleX(1)':'scaleX(0)',transition:'transform 220ms cubic-bezier(.2,.9,.2,1)'}}))})),
    !onSearch?null:h('button',{onClick:onSearch,'aria-label':searchOn?'Close search':'Search','aria-pressed':!!searchOn,className:'act90',
      style:{flexShrink:0,alignSelf:'center',width:36,height:36,borderRadius:skR(18),display:'flex',alignItems:'center',justifyContent:'center',
        background:searchOn?(dark?'#fff':T.fg):(dark?'rgba(255,255,255,.12)':T.card),color:searchOn?(dark?'#000':T.bg):fg}},
      searchOn?Icons.x(17):Icons.search(17)),
    trail||null);
}

/* ---------- search field ---------- */
function RoutineSearch({T,dark,value,onChange,placeholder}){
  const ref=useRef(null);
  useEffect(()=>{const t=setTimeout(()=>{try{ref.current&&ref.current.focus({preventScroll:true})}catch(e){}},60);return()=>clearTimeout(t)},[]);
  const fg=dark?'#fff':T.fg,sub=dark?'rgba(255,255,255,.55)':T.sub;
  return h('div',{style:{padding:'8px 12px 6px'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:9,borderRadius:skR(12),padding:'9px 12px',background:dark?'rgba(255,255,255,.12)':T.search,border:'1px solid '+(value?(dark?'rgba(255,255,255,.5)':T.accent):(dark?'rgba(255,255,255,.12)':T.hair))}},
      h('span',{style:{display:'flex',color:sub,flexShrink:0}},Icons.search(16)),
      h('input',{ref,value,onChange:e=>onChange(e.target.value),placeholder,autoCapitalize:'none',autoCorrect:'off',spellCheck:false,enterKeyHint:'search',
        style:{flex:1,minWidth:0,border:'none',background:'transparent',color:fg,fontSize:15.5,outline:'none'}}),
      value?h('button',{onClick:()=>onChange(''),'aria-label':'Clear search',className:'act90',style:{display:'flex',color:sub,flexShrink:0}},Icons.x(16)):null));
}

/* ---------- the pill at the bottom that opens the controls ---------- */
const SLIDERS=s=>h('svg',{width:s,height:s,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round'},
  h('path',{d:'M4 7h9M17 7h3M4 17h3M11 17h9'}),h('circle',{cx:15,cy:7,r:2.2}),h('circle',{cx:9,cy:17,r:2.2}));
function ControlPill({T,parts,busy,dot,onClick,hidden,onHome,onAll,allOn,onFav,favOn}){
  /* glass in the app's own colours: light frosted on light themes, dark on dark */
  const dk=!T||isDarkTheme(T.id);
  const glass={background:dk?'rgba(28,28,32,.78)':hexA(T.bg,.82),backdropFilter:'blur(18px) saturate(170%)',WebkitBackdropFilter:'blur(18px) saturate(170%)',
    border:'1px solid '+(dk?'rgba(255,255,255,.14)':hexA(T.fg,.08)),color:dk?'#fff':T.fg,boxShadow:dk?'0 10px 28px rgba(0,0,0,.5)':'0 10px 30px rgba(0,0,0,.12),0 1px 3px rgba(0,0,0,.06)'};
  return h('div',{className:'rt-pill',style:{position:'fixed',zIndex:6,left:'50%',bottom:'calc(16px + env(safe-area-inset-bottom))',maxWidth:'calc(100vw - 24px)',display:'flex',alignItems:'center',gap:8,
      transform:hidden?'translate(-50%,96px)':'translate(-50%,0)',opacity:hidden?0:1,transition:'transform 460ms var(--spring), opacity 260ms ease',willChange:'transform'}},
    onHome?h('button',{onClick:onHome,'aria-label':'Home screen',title:'Home',className:'act90',
      style:Object.assign({},glass,{flexShrink:0,width:44,height:44,borderRadius:skR(22),display:'flex',alignItems:'center',justifyContent:'center'})},Icons.home?Icons.home(19):'⌂'):null,
    /* ♥ Favorites: the accounts you picked from every app, their newspaper and Manage; tap again to leave */
    onFav?h('button',{onClick:onFav,'aria-label':favOn?'Leave Favorites':'Favorites','aria-pressed':!!favOn,title:'Favorites',className:'act90',
      style:Object.assign({},glass,{flexShrink:0,width:44,height:44,borderRadius:skR(22),display:'flex',alignItems:'center',justifyContent:'center'},
        favOn?{background:'#e0245e',color:'#fff',border:'1px solid #e0245e'}:{})},Icons.heart(19,!!favOn)):null,
    /* All: every app's posts together, grouped by app; tap again to go back to the app you were on */
    onAll?h('button',{onClick:onAll,'aria-label':allOn?'Back to one app':'All apps','aria-pressed':!!allOn,title:'All apps',className:'act90',
      style:Object.assign({},glass,{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:44,padding:'0 14px 0 12px',borderRadius:skR(22),fontSize:13.5,fontWeight:700},
        allOn?{background:dk?'#fff':T.fg,color:dk?'#111':T.bg}:{})},SRC_ICON.all(18),'All'):null,
    h('button',{onClick,'aria-label':'Show options: '+parts.filter(Boolean).join(', '),className:'act95',
      style:Object.assign({},glass,{minWidth:0,display:'flex',alignItems:'center',gap:8,padding:'0 16px',height:44,borderRadius:skR(22),fontSize:13.5,fontWeight:650,whiteSpace:'nowrap'})},
      h('span',{style:{width:7,height:7,borderRadius:4,flexShrink:0,background:dot||'#4a7fd4',animation:busy?'spk 900ms linear infinite':'none'}}),
      h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',minWidth:0}},parts.filter(Boolean).map((p,i)=>h(Fragment,{key:i},i?h('span',{style:{opacity:.45,margin:'0 6px'}},'·'):null,p))),
      h('span',{style:{display:'flex',opacity:.85,flexShrink:0}},SLIDERS(15))));
}

/* ---------- the bottom sheet with every control ---------- */
function ControlSheet(props){
  /* picking an app, group, period or day applies it and closes the sheet: one tap, back to the feed */
  const pc=fn=>v=>{fn(v);props.onClose()};
  return ControlSheetBody(Object.assign({},props,{onApp:pc(props.onApp),onGroup:pc(props.onGroup),onSlot:pc(props.onSlot),onDay:pc(props.onDay)}));
}
function ControlSheetBody({T,title,apps,appK,onApp,groups,grpK,onGroup,slots,slotK,activeSlotId,onSlot,onEditSlots,days,dayK,onDay,todayN,status,statusBad,refreshing,onRefresh,onFix,actions,onClose}){
  const lbl=t=>h('div',{style:{fontSize:11,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:T.sub,margin:'16px 2px 9px'}},t);
  const chip=(key,label,on,fn,n,dot)=>h('button',{key,onClick:fn,'aria-pressed':!!on,className:'act95',
    style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:'0 13px',borderRadius:skR(11),fontSize:13.5,fontWeight:on?700:600,whiteSpace:'nowrap',
      background:on?T.fg:T.card,color:on?T.bg:T.fg,transition:'background 140ms,color 140ms'}},
    dot?h('span',{style:{width:7,height:7,borderRadius:4,background:dot,flexShrink:0}}):null,label,
    n?h('span',{style:{fontSize:11,fontWeight:800,opacity:on?.75:.55}},n>99?'99+':String(n)):null);
  const row=children=>h('div',{className:'sx',style:{display:'flex',gap:7,overflowX:'auto',paddingBottom:2,flexWrap:'wrap'}},children);
  return h(Sheet,{portal:true,T,onClose,title:title||'Show in Feed',z:80,maxH:'88%'},
    h('div',{style:{padding:'0 18px calc(18px + env(safe-area-inset-bottom))'}},
      apps.length>1?h(Fragment,null,lbl('Apps'),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:'12px 8px'}},
          apps.map(a=>{const on=a.k===appK;
            return h('button',{key:a.k,onClick:()=>onApp(a.k),'aria-pressed':on,className:'act95',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:6,color:T.fg,fontSize:12,fontWeight:on?700:500}},
              h('span',{style:{position:'relative',width:58,height:58,borderRadius:skR(18),display:'flex',alignItems:'center',justifyContent:'center',background:on?T.fg:T.card,color:on?T.bg:T.fg,transition:'background 140ms'}},
                (SRC_ICON[a.k]||SRC_ICON.web)(23),
                a.n?h('span',{style:{position:'absolute',top:-5,right:-6,minWidth:20,height:20,padding:'0 6px',borderRadius:skR(10),background:PINK,color:'#fff',fontSize:10.5,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid '+T.sheet}},a.n>99?'99+':a.n):null),
              a.l)}))):null,
      groups&&groups.length?h(Fragment,null,lbl('Groups'),row([chip('all','All',grpK==='all',()=>onGroup('all'))].concat(groups.map(g=>chip(g.id,g.name,grpK===g.id,()=>onGroup(g.id),g.n,g.color))))):null,
      slots&&slots.length?h(Fragment,null,lbl('Period'),row([chip('_now','Now',!slotK,()=>onSlot(null))].concat(slots.map(s=>chip(s.id,s.name+(s.id===activeSlotId?' •':''),slotK===s.id,()=>onSlot(s.id))))
        .concat(onEditSlots?[h('button',{key:'_e',onClick:onEditSlots,className:'act95','aria-label':'Edit periods',style:{flexShrink:0,height:34,padding:'0 11px',borderRadius:skR(11),color:T.accent,fontSize:13,fontWeight:650}},'Edit')]:[]))):null,
      days?h(Fragment,null,lbl('Day'),row([chip('_today','Today',!dayK,()=>onDay(null),todayN)].concat(days.map(d=>chip(d.key,d.label,dayK===d.key,()=>onDay(d.key),d.n))))):null,
      h('div',{style:{display:'flex',gap:8,marginTop:20}},
        h('button',{onClick:onRefresh,disabled:refreshing,className:'act95',style:{flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:7,padding:'12px',borderRadius:skR(13),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:700,opacity:refreshing?.6:1}},
          h('span',{style:{display:'flex',animation:refreshing?'spk 900ms linear infinite':'none'}},Icons.refresh(16)),refreshing?'Refreshing…':'Refresh')),
      h('div',{style:{fontSize:12,color:statusBad?T.danger:T.sub,textAlign:'center',marginTop:9,lineHeight:1.45}},status,
        onFix?h('button',{onClick:onFix,style:{color:T.accent,fontWeight:650,fontSize:12,marginLeft:6}},'Fix'):null),
      actions&&actions.filter(Boolean).length?h('div',{style:{marginTop:14,borderRadius:skR(14),background:T.card,overflow:'hidden'}},
        actions.filter(Boolean).map((a,i)=>h('button',{key:i,onClick:a.onClick,className:'act98',style:{display:'flex',alignItems:'center',gap:13,width:'100%',textAlign:'left',padding:'12px 14px',color:T.fg,borderTop:i?'1px solid '+T.hair:'none'}},
          h('span',{style:{display:'flex',color:T.meta,flexShrink:0}},a.icon),
          h('span',{style:{flex:1,minWidth:0}},h('span',{style:{display:'block',fontSize:14.5,fontWeight:600}},a.label),a.sub?h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:1}},a.sub):null),
          h('span',{style:{display:'flex',color:T.hair}},Icons.chevR(14))))):null));
}

/* ---------- Accounts ---------- */
const PLAT_OF_URL=u=>/youtu\.?be/i.test(u)?'youtube':/instagram\.com/i.test(u)?'instagram':/(^|\/\/|\.)(x|twitter)\.com/i.test(u)?'x':/(^|\/\/)(t|telegram)\.me\//i.test(u)?'telegram':/threads\.(net|com)/i.test(u)?'threads':/bsky\.app/i.test(u)?'bluesky':/reddit\.com/i.test(u)?'reddit':/substack\.com/i.test(u)?'substack':'';
const platName=k=>((SRC_DEF.find(x=>x[0]===k)||[0,k])[1]);
const cleanName=it=>String(it.name||'').replace(/\s·\s(Instagram|X|Threads|Bluesky|Mastodon|Reddit|Telegram|YouTube|Substack)$/,'');
const keyOf=it=>{const p=srcOf(it);const hd=String(it.socialHandle||it.handle||it.channelId||it.url||'').replace(/^@/,'').toLowerCase();return p+':'+hd};
/* the free-feed index the GitHub job publishes (each bridged account's status), read once per minute at most */
let ixCache={at:0,j:null,p:null};
function loadIndex(force){
  if(!force&&ixCache.j&&Date.now()-ixCache.at<60000)return Promise.resolve(ixCache.j);
  if(ixCache.p)return ixCache.p;
  ixCache.p=fetchWithTimeout(socialFeedIndexUrl(),{cache:'no-store'},9000).then(r=>r.ok?r.json():null).then(j=>{ixCache={at:Date.now(),j,p:null};return j},()=>{ixCache.p=null;return ixCache.j});
  return ixCache.p;
}

function AccountsView({T,S,brief,items,groups,feeds,query,onBrief,onSetting,onAdd,onEdit,onMove,onDelete,onOpen,onConnect,onAutoFeed,toastFn,padBottom,bulkReq}){
  const [plat,setPlat]=useState('all');
  const [sel,setSel]=useState(null);           // ids ticked in Select mode
  const [open,setOpen]=useState(null);         // id of the account whose sheet is open
  const [adding,setAdding]=useState(null);     // the Add sheet: {text, plat (for plain @handles), groupId}
  useEffect(()=>{if(bulkReq)setAdding({text:'',plat:'instagram',groupId:''})},[bulkReq]); // FeedDeck › + › Bulk import
  const [moveMany,setMoveMany]=useState(null); // ids to move
  const [swipe,setSwipe]=useState(null);       // {id, x}: a row slid open
  const [undo,setUndo]=useState(null);         // {text, run}: the last delete / mute, for a few seconds
  const [ix,setIx]=useState(ixCache.j);
  const [ixFailed,setIxFailed]=useState(false);
  const [setup,setSetup]=useState(false);      // the GitHub token box, opened from the sync card
  const sync=typeof useSourcesSync==='function'?useSourcesSync():{};
  const token=!!(S&&S.ghToken);
  /* sent through a GitHub issue (no token): remember when, and keep re-checking the job's list each minute until it lists them */
  const [sentAt,setSentAtS]=useState(()=>{try{return+localStorage.getItem('insta_acct_sent')||0}catch(e){return 0}});
  const setSentAt=v=>{setSentAtS(v);try{v?localStorage.setItem('insta_acct_sent',String(v)):localStorage.removeItem('insta_acct_sent')}catch(e){}};
  useEffect(()=>{let alive=true;loadIndex(false).then(j=>{if(!alive)return;setIx(j);setIxFailed(!j)});return()=>{alive=false}},[sync.state]);
  useEffect(()=>{if(!sentAt&&sync.state!=='building')return;let alive=true;
    const iv=setInterval(()=>loadIndex(true).then(j=>{if(alive&&j){setIx(j);setIxFailed(false)}}),60000);
    return()=>{alive=false;clearInterval(iv)}},[sentAt,sync.state]);
  useEffect(()=>{if(!undo)return;const t=setTimeout(()=>setUndo(null),6000);return()=>clearTimeout(t)},[undo]);
  const nPosts=(n,w)=>n+' '+(n===1?w:w+'s');
  const q=String(query||'').trim().toLowerCase();
  const all=items.map(it=>typeof fixSocialItem==='function'?fixSocialItem(it):it).filter(it=>srcOf(it)!=='web');
  const plats=SRC_DEF.filter(([k])=>k!=='web'&&all.some(it=>srcOf(it)===k));
  const pk=plat==='muted'||plat==='all'||plats.some(([k])=>k===plat)?plat:'all';
  const hd=it=>{if(it.socialHandle)return'@'+String(it.socialHandle).replace(/^@/,'');if(it.kind==='telegram'&&it.handle)return'@'+it.handle;
    const m=String(it.url||'').match(/youtube\.com\/(@[\w.\-]+)/);return m?m[1]:it.kind==='youtube'?'YouTube channel':domainOf(it.url||'')};
  const gName=id=>{const g=groups.find(x=>x.id===id);return g?g.name:''};
  /* is this account's content reaching the app? */
  const ixAcct=it=>{const p=srcOf(it),h0=bridgedHandle(it).toLowerCase();return ix&&(ix.accounts||[]).find(a=>a.platform===p&&String(a.handle||'').toLowerCase()===h0)};
  const statusOf=it=>{
    if(it.muted)return{tone:'mute',text:'Hidden · its posts don’t show in Feed and Reels'};
    const p=srcOf(it);const c=feeds[it.id];const n=c&&c.entries?c.entries.length:0;
    if(BRIDGED_PLATS[p]&&!bridgedHandle(it))return{tone:'wait',text:'App shortcut · opens '+platName(p)+', no account to follow'};
    if(BRIDGED_PLATS[p]){
      const a=ixAcct(it);
      if(!ix)return n?{tone:'ok',text:nPosts(n,'post')}:{tone:'wait',text:ixFailed?'No posts yet':'Checking…'};
      if(!a)return n?{tone:'ok',text:nPosts(n,'post')+' · straight from '+platName(p)+(token?'':' · not on GitHub yet'),fix:token?null:'sync'}
        :{tone:'warn',text:token?'Posts arrive in about 2 minutes':'Not on your GitHub feed job yet',fix:token?null:'sync'};
      if(a.status==='ok')return{tone:a.stale?'warn':'ok',text:nPosts(a.posts||n,'post')+' · via '+(a.via||'free feed')+(a.stale?' · last good copy':''),fix:a.stale?'backup':null};
      return{tone:'bad',text:'The free feed is blocked for this account',fix:'backup'};
    }
    if(p==='youtube'&&!it.channelId&&!n)return Date.now()-(it.addedAt||0)>5*60000?{tone:'warn',text:'Couldn’t find this channel · check its link',fix:'edit'}:{tone:'wait',text:'Finding the channel…'};
    if(hasFeed(it))return n?{tone:'ok',text:nPosts(n,p==='youtube'?'video':'post')+(c.fetchedAt?' · '+fmtAgo(c.fetchedAt):'')}:{tone:'wait',text:'No posts fetched yet'};
    if(p==='youtube')return{tone:'warn',text:'Couldn’t find this channel · check its link',fix:'edit'};
    return{tone:'warn',text:'Profile only · no feed',fix:'auto'};
  };
  const unsynced=all.filter(it=>!it.muted&&BRIDGED_PLATS[srcOf(it)]&&bridgedHandle(it)&&ix&&!ixAcct(it));
  useEffect(()=>{if(sentAt&&ix&&!unsynced.length)setSentAt(0)},[ix,unsynced.length]);
  const shown=all.filter(it=>(pk==='all'?true:pk==='muted'?!!it.muted:srcOf(it)===pk)&&(!q||((it.name||'')+' '+hd(it)+' '+gName(it.groupId)+' '+platName(srcOf(it))).toLowerCase().indexOf(q)>=0))
    .sort((a,b)=>(!!a.muted-!!b.muted)||String(a.name||'').localeCompare(String(b.name||''),undefined,{sensitivity:'base'}));
  /* the ones that need you: shown on top, with one button that fixes what can be fixed without you */
  const broken=all.filter(it=>{const st=statusOf(it);return!it.muted&&(st.tone==='warn'||st.tone==='bad')});
  /* sections: by app on All, by group inside one app */
  const sections=useMemo(()=>{
    const m=new Map();const keyF=pk==='all'||pk==='muted'?(it=>'p:'+srcOf(it)):(it=>'g:'+(groups.some(g=>g.id===it.groupId)?it.groupId:''));
    shown.forEach(it=>{const k=keyF(it);if(!m.has(k))m.set(k,[]);m.get(k).push(it)});
    const out=[...m.entries()].map(([k,list])=>({k,list,title:k.startsWith('p:')?platName(k.slice(2)):(gName(k.slice(2))||'Not in a group')}));
    const ord=k=>k.startsWith('p:')?SRC_DEF.findIndex(x=>x[0]===k.slice(2)):(k==='g:'?1e6:groups.findIndex(g=>'g:'+g.id===k));
    return out.sort((a,b)=>ord(a.k)-ord(b.k));
  },[shown.map(x=>x.id+(x.muted?'m':'')+x.groupId).join(),pk]);

  /* ---------- changes: each one is saved at once; deleting and hiding can be undone for a few seconds ---------- */
  const setMuted=(ids,on)=>{const before=all.filter(x=>ids.includes(x.id)).map(x=>[x.id,!!x.muted]);
    onBrief(b=>({...b,items:(b.items||[]).map(x=>ids.includes(x.id)?{...x,muted:on||undefined}:x)}));
    setUndo({text:(on?'Hidden ':'Showing ')+(ids.length===1?(cleanName(all.find(x=>x.id===ids[0])||{})||'1 account'):ids.length+' accounts'),
      run:()=>onBrief(b=>({...b,items:(b.items||[]).map(x=>{const p=before.find(y=>y[0]===x.id);return p?{...x,muted:p[1]||undefined}:x})}))})};
  const del=ids=>{const gone=(brief.items||[]).filter(x=>ids.includes(x.id)),fd={};ids.forEach(id=>{if(feeds[id])fd[id]=feeds[id]});
    onDelete(ids);setSel(null);setOpen(null);
    setUndo({text:'Deleted '+(ids.length===1?(cleanName(gone[0]||{})||'1 account'):ids.length+' accounts'),
      run:()=>onBrief(b=>({...b,items:(b.items||[]).concat(gone.filter(g=>!(b.items||[]).some(x=>x.id===g.id))),feeds:{...(b.feeds||{}),...fd}}))})};
  const moveTo=(ids,gid)=>{const s=new Set(ids);onBrief(b=>({...b,items:b.items.map(x=>s.has(x.id)?{...x,groupId:gid||null}:x)}));toastFn(gid?'Moved to '+gName(gid):'Moved out of its group')};
  const newGroup=(it,name)=>{const nm=String(name||'').trim();if(!nm)return;const p=platOfItem(it);
    const ex=groups.find(g=>(g.platform||null)===(p||null)&&String(g.name||'').trim().toLowerCase()===nm.toLowerCase());
    if(ex){moveTo([it.id],ex.id);return}
    const ng=p?{id:uid(),name:nm,platform:p}:{id:uid(),name:nm};
    onBrief(b=>({...b,groups:(b.groups||[]).concat([ng]),items:b.items.map(x=>x.id===it.id?{...x,groupId:ng.id}:x)}));toastFn('Moved to '+nm)};
  const doSync=()=>{
    if(!hasSources(brief))return;
    if(GH_TOKEN_NOW){syncSourcesNow(brief).then(()=>toastFn('Sent ✓ Their posts arrive in about 2 minutes'),e=>toastFn(String(e&&e.message||e)))}
    else if(setupServerRefresh(brief,toastFn))setSentAt(Date.now());
  };
  const fix=(it,how)=>{if(how==='sync'){if(token)doSync();else setSetup(true)}else if(how==='backup')onConnect(it);else if(how==='auto')onAutoFeed(it);else if(how==='edit')setOpen(it.id)};
  const fixAll=()=>{let n=0,sent=false;broken.forEach(it=>{const f=statusOf(it).fix;if(f==='auto'){onAutoFeed(it);n++}else if(f==='sync'&&!sent){sent=true;n++}});
    if(sent){if(token)doSync();else setSetup(true)}
    const left=broken.filter(it=>{const f=statusOf(it).fix;return f==='backup'||f==='edit'}).length;
    toastFn(n?'Fixing '+n+(left?' · '+left+' need you (tap them)':''):left?'These need you: tap each one':'Nothing to fix')};
  const TONE={ok:'#2f9e44',warn:'#d97706',bad:T.danger,wait:T.sub,mute:T.sub};
  const FIXL={sync:'Send',backup:'Backup',auto:'Turn on',edit:'Edit'};

  const pchip=(k,label,n)=>{const on=pk===k;return h('button',{key:k,onClick:()=>{setPlat(k);setSel(null)},'aria-pressed':on,className:'act95',
    style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:'0 12px',borderRadius:skR(17),fontSize:13.5,fontWeight:on?700:600,whiteSpace:'nowrap',
      background:on?T.fg:'transparent',color:on?T.bg:T.meta,border:'1px solid '+(on?T.fg:T.hair)}},
    SRC_ICON[k]?h('span',{style:{display:'flex'}},SRC_ICON[k](14)):null,label,h('span',{style:{fontSize:11.5,opacity:.55,fontWeight:700}},String(n)))};
  const tbtn=(label,icon,fn,primary)=>h('button',{onClick:fn,className:'act95',style:{flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:6,height:40,borderRadius:skR(12),fontSize:13.5,fontWeight:650,
    background:primary?T.fg:T.card,color:primary?T.bg:T.fg}},icon,label);

  /* ---------- a row: tap = its sheet · swipe left = Hide / Delete · swipe right = Move · long-press = Select ---------- */
  const SW_R=148,SW_L=84;
  const tch=useRef(null);
  const onTS=(e,id)=>{const t=e.touches[0];tch.current={id,x0:t.clientX,y0:t.clientY,base:swipe&&swipe.id===id?swipe.x:0,on:false,lp:setTimeout(()=>{if(tch.current&&!tch.current.on){tch.current.lp=0;tch.current.done=true;
      if(navigator.vibrate)try{navigator.vibrate(12)}catch(x){}setSwipe(null);setSel(c=>(c||[]).includes(id)?c:(c||[]).concat([id]))}},520)};
    if(swipe&&swipe.id!==id)setSwipe(null)};
  const onTM=e=>{const s=tch.current;if(!s||sel)return;const t=e.touches[0];const dx=t.clientX-s.x0,dy=t.clientY-s.y0;
    if(!s.on){if(Math.abs(dx)>10||Math.abs(dy)>10){clearTimeout(s.lp);s.lp=0}if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.3)s.on=true;else return}
    setSwipe({id:s.id,x:Math.max(-SW_R-30,Math.min(SW_L+30,s.base+dx)),drag:true})};
  const onTE=()=>{const s=tch.current;tch.current=null;if(!s)return;clearTimeout(s.lp);if(!s.on)return;s.swiped=true;
    setSwipe(w=>{if(!w)return null;const x=w.x;return x<-56?{id:w.id,x:-SW_R}:x>44?{id:w.id,x:SW_L}:null})};
  const actBtn=(label,icon,bg,fn,w)=>h('button',{onClick:e=>{e.stopPropagation();setSwipe(null);fn()},className:'act95',
    style:{width:w,height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,background:bg,color:'#fff',fontSize:11.5,fontWeight:700}},icon,label);
  const rowEl=it=>{
    const st=statusOf(it),on=!!(sel&&sel.includes(it.id)),nm=cleanName(it)||'Account';
    const x=swipe&&swipe.id===it.id?swipe.x:0;
    return h('div',{key:it.id,style:{position:'relative',borderRadius:skR(12),overflow:'hidden'}},
      x?h('div',{style:{position:'absolute',inset:0,display:'flex',justifyContent:x>0?'flex-start':'flex-end'}},
        x>0?actBtn('Move',Icons.folder(18),T.accent,()=>setMoveMany([it.id]),SW_L)
          :h(Fragment,null,actBtn(it.muted?'Show':'Hide',Icons.bell(18,!!it.muted),'#8e8e93',()=>setMuted([it.id],!it.muted),SW_R/2),actBtn('Delete',Icons.trash(18),T.danger,()=>del([it.id]),SW_R/2))):null,
      h('div',{role:'button',tabIndex:0,'aria-label':nm+', '+st.text,
          onClick:()=>{if(x){setSwipe(null);return}if(tch.current&&tch.current.done)return;sel?setSel(c=>{const y=c||[];return y.includes(it.id)?y.filter(z=>z!==it.id):y.concat([it.id])}):setOpen(it.id)},
          onKeyDown:e=>{if(e.key==='Enter')setOpen(it.id)},
          onTouchStart:e=>onTS(e,it.id),onTouchMove:onTM,onTouchEnd:onTE,onTouchCancel:onTE,
          onContextMenu:e=>{e.preventDefault();setSel(c=>(c||[]).includes(it.id)?c:(c||[]).concat([it.id]))},className:'act98',
        style:{position:'relative',display:'flex',alignItems:'center',gap:12,padding:'10px 6px',background:on?hexA(T.accent,.08):(x?T.bg:'transparent'),opacity:it.muted?.55:1,cursor:'pointer',
          transform:x?'translateX('+x+'px)':'none',transition:swipe&&swipe.drag?'none':'transform .22s ease',touchAction:'pan-y'}},
        sel?h('span',{style:{width:22,height:22,borderRadius:skR(11),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid '+(on?T.accent:T.hair),background:on?T.accent:'transparent',color:T.onAccent}},on?Icons.check(13):null):null,
        h('span',{style:{position:'relative',width:44,height:44,borderRadius:skR(22),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:groupColor(it.id),color:'#fff',fontSize:17,fontWeight:800}},
          h('span',{style:{position:'absolute',inset:0,borderRadius:'50%',overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center'}},
            h(window.AvatarPic,{it,fallback:nm.replace(/^@/,'').charAt(0).toUpperCase()})),
          h('span',{style:{position:'absolute',right:-3,bottom:-3,width:19,height:19,borderRadius:skR(10),background:T.bg,display:'flex',alignItems:'center',justifyContent:'center',color:T.meta}},(SRC_ICON[srcOf(it)]||SRC_ICON.web)(12))),
        h('span',{style:{flex:1,minWidth:0}},
          h('span',{style:{display:'block',fontSize:15,fontWeight:650,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},nm),
          h('span',{style:{display:'block',fontSize:12.5,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',marginTop:1}},[hd(it),pk==='all'||pk==='muted'?gName(it.groupId):platName(srcOf(it))].filter(Boolean).join(' · ')),
          h('span',{style:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:TONE[st.tone],marginTop:2,fontWeight:600,overflow:'hidden',whiteSpace:'nowrap'}},
            h('span',{style:{width:6,height:6,borderRadius:3,background:TONE[st.tone],flexShrink:0}}),h('span',{style:{overflow:'hidden',textOverflow:'ellipsis'}},st.text))),
        !sel&&st.fix?h('button',{onClick:e=>{e.stopPropagation();fix(it,st.fix)},className:'act95',style:{flexShrink:0,padding:'7px 12px',borderRadius:skR(14),fontSize:12.5,fontWeight:700,background:hexA(T.accent,.12),color:T.accent}},FIXL[st.fix]):null,
        !sel&&!st.fix?h('span',{style:{display:'flex',color:T.hair,flexShrink:0}},Icons.chevR(15)):null));
  };

  const ids=sel||[];
  const selPlats=[...new Set(ids.map(id=>{const it=all.find(x=>x.id===id);return it?platOfItem(it):null}))];
  const groupsFor=its=>{const ps=[...new Set(its.map(platOfItem))];return ps.length===1?groups.filter(g=>(g.platform||null)===(ps[0]||null)):[]};
  const moveGroups=ids2=>groupsFor(ids2.map(id=>all.find(x=>x.id===id)).filter(Boolean));
  const syncing=sync.state==='sending'||sync.state==='building';
  const cur=open?all.find(x=>x.id===open):null;

  return h('div',{style:{padding:'0 12px'}},
    /* GitHub: with a token, changes go by themselves (a status line while they do); without one, the one-minute setup */
    token?(syncing||(sync.state==='error'&&sync.err)?h('div',{style:{display:'flex',alignItems:'center',gap:10,margin:'10px 2px 4px',padding:'10px 12px',borderRadius:skR(12),background:sync.state==='error'?hexA(T.danger,.1):T.card}},
        syncing&&typeof Spinner==='function'?h(Spinner,{T,size:15}):h('span',{style:{width:9,height:9,borderRadius:5,flexShrink:0,background:sync.state==='error'?T.danger:'#2f9e44'}}),
        h('span',{style:{flex:1,fontSize:13,color:T.fg,lineHeight:1.4}},sync.state==='error'?sync.err:'Saving your accounts to GitHub… new Instagram, X and Threads posts arrive in about 2 minutes'),
        sync.state==='error'?h('button',{onClick:doSync,style:{fontSize:13,fontWeight:700,color:T.accent}},'Try again'):null):null)
    :unsynced.length?h('div',{style:{margin:'10px 2px 6px',padding:'12px 14px',borderRadius:skR(14),background:hexA('#d97706',.12)}},
      h('div',{style:{fontSize:14,fontWeight:700,color:T.fg,marginBottom:3}},'Connect GitHub once, and every change saves by itself'),
      h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5}},unsynced.slice(0,3).map(it=>cleanName(it)||hd(it)).join(', ')+(unsynced.length>3?' and '+(unsynced.length-3)+' more':'')+
        (unsynced.length===1?' is':' are')+' waiting for your GitHub feed job (Instagram, X and Threads come through it). With a token the app sends changes a few seconds after you make them; without one you have to submit a GitHub page each time.'),
      h('div',{style:{display:'flex',gap:8,marginTop:10}},
        h('button',{onClick:()=>setSetup(true),className:'act95',style:{padding:'9px 14px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:13.5,fontWeight:700}},'Set up (1 minute)'),
        h('button',{onClick:doSync,className:'act95',style:{padding:'9px 12px',borderRadius:skR(11),background:'transparent',color:T.fg,fontSize:13,fontWeight:600}},sentAt?'Send again':'Send without a token'))):null,
    h('div',{className:'sx',style:{display:'flex',gap:7,overflowX:'auto',padding:'10px 2px 8px'}},
      pchip('all','All',all.length),
      plats.map(([k,l])=>pchip(k,k==='x'?'X':l,all.filter(it=>srcOf(it)===k).length)),
      all.some(it=>it.muted)?pchip('muted','Hidden',all.filter(it=>it.muted).length):null),
    h('div',{style:{display:'flex',gap:8,padding:'2px 2px 8px'}},
      sel?h(Fragment,null,
          tbtn(ids.length===shown.length&&ids.length?'None':'All',null,()=>setSel(ids.length===shown.length?[]:shown.map(x=>x.id))),
          broken.length?tbtn('Broken',null,()=>setSel(broken.map(x=>x.id))):null,
          tbtn('Done',null,()=>setSel(null),true))
        :h(Fragment,null,
          tbtn('Add accounts',Icons.plus(16),()=>setAdding({text:'',plat:pk==='all'||pk==='muted'?'instagram':pk,groupId:''}),true),
          tbtn('Select',Icons.checkCircle(15),()=>setSel([])))),
    !sel&&!q&&pk==='all'&&broken.length?h('div',{style:{margin:'2px 0 10px',padding:'8px 6px 4px',borderRadius:skR(14),background:hexA('#d97706',.08)}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'2px 6px 4px'}},
        h('span',{style:{flex:1,fontSize:11.5,fontWeight:800,letterSpacing:'.07em',textTransform:'uppercase',color:'#b45309'}},'Needs attention · '+broken.length),
        h('button',{onClick:fixAll,className:'act95',style:{padding:'6px 12px',borderRadius:skR(13),background:T.fg,color:T.bg,fontSize:12.5,fontWeight:700}},'Fix all')),
      broken.slice(0,6).map(rowEl),
      broken.length>6?h('div',{style:{fontSize:12.5,color:T.sub,padding:'4px 8px 6px'}},'and '+(broken.length-6)+' more below'):null):null,
    !shown.length?h('div',{style:{textAlign:'center',color:T.sub,fontSize:14,padding:'36px 20px',lineHeight:1.55}},q?'No accounts match “'+String(query).trim()+'”.':'No accounts here yet. Tap Add accounts and paste one link or many.'):null,
    sections.map(s=>h('div',{key:s.k,style:{marginBottom:6}},
      h('div',{style:{position:'sticky',top:0,zIndex:2,background:T.bar,...(window.InstaSkins?InstaSkins.frost(T):{}),display:'flex',alignItems:'center',gap:8,padding:'12px 6px 6px',borderBottom:'1px solid '+T.hair,marginBottom:2}},
        h('span',{style:{flex:1,fontSize:11.5,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:T.meta}},s.title+'  ·  '+s.list.length)),
      s.list.map(rowEl))),
    !sel&&shown.length?h('div',{style:{textAlign:'center',fontSize:12,color:T.sub,padding:'10px 0 0'}},'Swipe an account left to hide or delete, right to move it · hold to select several'):null,
    h('div',{style:{height:padBottom||'calc(120px + env(safe-area-inset-bottom))'}}),

    /* select bar */
    sel?toBody(h('div',{className:'fdin',style:{position:'fixed',left:12,right:12,bottom:'calc('+((typeof NAV_LIFT==='number'?NAV_LIFT:74)+8)+'px + env(safe-area-inset-bottom))',zIndex:45,background:T.sheet,border:'1px solid '+T.hair,borderRadius:skR(18),boxShadow:'0 10px 30px rgba(0,0,0,.25)',display:'flex',alignItems:'center',gap:8,padding:'8px 8px 8px 12px'}},
      h('span',{style:{flex:1,minWidth:0,fontSize:14,fontWeight:650,color:T.fg,paddingLeft:4}},ids.length+' selected'),
      h('button',{disabled:!ids.length,onClick:()=>{setMuted(ids,!ids.every(id=>(all.find(x=>x.id===id)||{}).muted));setSel(null)},className:'act95',style:{padding:'8px 11px',borderRadius:skR(12),background:T.card,color:T.fg,fontSize:13,fontWeight:650,opacity:ids.length?1:.4}},
        ids.length&&ids.every(id=>(all.find(x=>x.id===id)||{}).muted)?'Show':'Hide'),
      h('button',{disabled:!ids.length||selPlats.length!==1,onClick:()=>setMoveMany(ids),className:'act95',title:selPlats.length>1?'Pick accounts from one app to move them together':'',style:{padding:'8px 11px',borderRadius:skR(12),background:T.card,color:T.fg,fontSize:13,fontWeight:650,opacity:ids.length&&selPlats.length===1?1:.4}},'Move'),
      h('button',{disabled:!ids.length,onClick:()=>del(ids),'aria-label':'Delete selected',className:'act95',style:{display:'flex',padding:'8px 9px',borderRadius:skR(12),background:hexA(T.danger,.12),color:T.danger,opacity:ids.length?1:.4}},Icons.trash(17)))):null,

    /* undo: the last delete or hide */
    undo?toBody(h('div',{role:'status',className:'fdin',style:{position:'fixed',left:'50%',transform:'translateX(-50%)',bottom:'calc('+((typeof NAV_LIFT==='number'?NAV_LIFT:74)+(sel?78:12))+'px + env(safe-area-inset-bottom))',zIndex:46,
        display:'flex',alignItems:'center',gap:14,padding:'10px 10px 10px 16px',borderRadius:skR(16),background:'rgba(28,28,30,.94)',color:'#fff',boxShadow:'0 10px 30px rgba(0,0,0,.3)',maxWidth:'calc(100vw - 32px)'}},
      h('span',{style:{fontSize:14,fontWeight:600,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},undo.text),
      h('button',{onClick:()=>{undo.run();setUndo(null);toastFn('Undone')},className:'act95',style:{padding:'6px 12px',borderRadius:skR(12),background:'rgba(255,255,255,.16)',color:'#fff',fontSize:13.5,fontWeight:750}},'Undo'))):null,

    /* one account: everything on one sheet, saved as you change it */
    cur?h(AccountSheet,{T,it:cur,st:statusOf(cur),hd:hd(cur),groups:groupsFor([cur]),gName,TONE,FIXL,onClose:()=>setOpen(null),
      onRename:name=>onBrief(b=>({...b,items:b.items.map(x=>x.id===cur.id?{...x,name}:x)})),
      onLink:raw=>{const p=PLAT_OF_URL(raw)||srcOf(cur);const k=p==='youtube'?'youtube':p==='telegram'?'telegram':'social';
        onAdd(null,{id:cur.id,groupId:cur.groupId,kind:k,platform:k==='social'?p:undefined,name:cur.name,url:raw})},
      onGroup:gid=>moveTo([cur.id],gid),onNewGroup:nm=>newGroup(cur,nm),onMute:on=>setMuted([cur.id],on),
      onFix:()=>fix(cur,statusOf(cur).fix),onOpenIt:()=>onOpen(cur),onBackup:BRIDGED_PLATS[srcOf(cur)]?()=>onConnect(cur):null,onDelete:()=>del([cur.id])}):null,

    /* add: paste one link or many; each one's app is recognised from its link, plain @handles use the app picked */
    adding?h(Sheet,{portal:true,T,title:'Add accounts',onClose:()=>setAdding(null),z:80,maxH:'90%'},(()=>{
      const tokens=String(adding.text||'').split(/[\n,;]+|\s{2,}|\s+(?=https?:\/\/|@)/).map(s=>s.trim()).filter(Boolean);
      const have=new Set(all.map(keyOf));
      const parsed=tokens.map(t=>{const byLink=PLAT_OF_URL(t);const p=byLink||adding.plat;
        const handle=p==='youtube'?t:p==='telegram'?(tgHandle(t)||t.replace(/^@/,'')):socialHandle(p,t);
        const k=p+':'+String(handle).replace(/^@/,'').toLowerCase();return{t,p,handle,plain:!byLink,dup:have.has(k)}});
      const fresh=[];const seenK=new Set();parsed.forEach(x=>{const k=x.p+':'+String(x.handle).toLowerCase();if(!x.dup&&x.handle&&!seenK.has(k)){seenK.add(k);fresh.push(x)}});
      const anyPlain=parsed.some(x=>x.plain);
      const ps=[...new Set(fresh.map(x=>x.p))];const gs=ps.length===1?groups.filter(g=>(g.platform||null)===(ps[0]==='youtube'?null:ps[0])):[];
      const go=()=>{fresh.forEach(x=>onAdd(null,{kind:x.p==='youtube'?'youtube':x.p==='telegram'?'telegram':'social',platform:x.p==='youtube'||x.p==='telegram'?undefined:x.p,url:x.t,name:'',groupId:adding.groupId&&gs.some(g=>g.id===adding.groupId)?adding.groupId:null}));
        const slow=fresh.filter(x=>x.p==='instagram'||x.p==='threads').length;
        toastFn('Added '+fresh.length+' account'+(fresh.length===1?'':'s')+(slow?(token?' · Instagram/Threads posts in about 2 minutes':' · connect GitHub for Instagram/Threads posts'):' · loading their posts'));setAdding(null)};
      const pb=k=>h('button',{key:k,onClick:()=>setAdding({...adding,plat:k,groupId:''}),className:'act95',style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'7px 12px',borderRadius:skR(16),fontSize:13,fontWeight:650,
        background:adding.plat===k?T.fg:T.card,color:adding.plat===k?T.bg:T.fg}},SRC_ICON[k]?SRC_ICON[k](13):null,platName(k));
      return h('div',{style:{padding:'0 18px calc(18px + env(safe-area-inset-bottom))'}},
        h('textarea',{value:adding.text,onChange:e=>setAdding({...adding,text:e.target.value}),rows:4,autoFocus:true,autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          placeholder:'Paste a link or @handle — or many, one per line\nyoutube.com/@finshots\nhttps://www.instagram.com/drvikranta/\nt.me/someChannel',
          'aria-label':'Links or handles',style:{width:'100%',boxSizing:'border-box',padding:'11px 13px',borderRadius:skR(12),border:'1px solid '+T.hair,background:T.card,color:T.fg,fontSize:15,lineHeight:1.5,resize:'vertical'}}),
        anyPlain?h(Fragment,null,h('div',{style:{fontSize:12.5,color:T.sub,margin:'10px 2px 6px'}},'@handles without a link are on:'),
          h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto'}},['instagram','x','youtube','telegram','threads','bluesky','reddit','substack'].map(pb))):null,
        fresh.length?h('div',{style:{marginTop:10,display:'flex',flexDirection:'column',gap:4}},fresh.slice(0,8).map(x=>h('div',{key:x.p+x.handle,style:{display:'flex',alignItems:'center',gap:8,fontSize:13.5,color:T.fg}},
            h('span',{style:{display:'flex',color:T.meta}},(SRC_ICON[x.p]||SRC_ICON.web)(14)),h('span',{style:{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},x.p==='youtube'?x.t.replace(/^https?:\/\/(www\.)?/,''):'@'+String(x.handle).replace(/^@/,'')),
            h('span',{style:{fontSize:11.5,color:T.sub}},platName(x.p)))),
          fresh.length>8?h('div',{style:{fontSize:12.5,color:T.sub}},'and '+(fresh.length-8)+' more'):null):null,
        parsed.length-fresh.length?h('div',{style:{fontSize:12.5,color:T.sub,marginTop:6}},(parsed.length-fresh.length)+' already followed or repeated'):null,
        gs.length?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',margin:'10px 0 0'}},
          h('span',{style:{fontSize:12.5,color:T.sub,alignSelf:'center',flexShrink:0,marginRight:2}},'Into group:'),
          [{id:'',name:'None'}].concat(gs).map(g=>h('button',{key:g.id||'_n',onClick:()=>setAdding({...adding,groupId:g.id}),className:'act95',style:{flexShrink:0,padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:650,background:adding.groupId===g.id?T.fg:T.card,color:adding.groupId===g.id?T.bg:T.fg}},g.name))):null,
        h('button',{onClick:go,disabled:!fresh.length,className:'act96',style:{width:'100%',marginTop:14,padding:'13px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:15,fontWeight:700,opacity:fresh.length?1:.4}},fresh.length?'Add '+fresh.length+' account'+(fresh.length===1?'':'s'):'Add'));
    })()):null,

    /* move to a group */
    moveMany?h(Sheet,{portal:true,T,title:'Move '+(moveMany.length===1?'to group':moveMany.length+' to group'),onClose:()=>setMoveMany(null),z:82},
      h(ARow,{T,icon:Icons.x(21),label:'No group',onClick:()=>{moveTo(moveMany,null);setMoveMany(null);setSel(null)}}),
      moveGroups(moveMany).map(g=>h(ARow,{key:g.id,T,icon:Icons.folder(21),label:g.name,onClick:()=>{moveTo(moveMany,g.id);setMoveMany(null);setSel(null)}})),
      moveGroups(moveMany).length?null:h('div',{style:{padding:'12px 20px 18px',color:T.sub,fontSize:13.5,lineHeight:1.5}},'No groups for this app yet. Tap the account and type a new group name.')):null,

    /* GitHub token, from the sync card */
    setup&&typeof SourcesSyncBox==='function'?h(Sheet,{portal:true,T,title:'Save changes to GitHub by themselves',onClose:()=>setSetup(false),z:84,maxH:'90%'},
      h('div',{style:{paddingTop:4}},h(SourcesSyncBox,{T,S,brief,set:p=>{onSetting&&onSetting(p);if(p&&p.ghToken)setSetup(false)},toastFn}))):null);
}

/* one account on one sheet: name, link, group, shown or hidden, open, backup, delete. Every change is saved as you
   make it (the name and link when you leave the field), so there is no Save button. */
function AccountSheet({T,it,st,hd,groups,gName,TONE,FIXL,onClose,onRename,onLink,onGroup,onNewGroup,onMute,onFix,onOpenIt,onBackup,onDelete}){
  const p=srcOf(it);
  const linkOf=x=>x.socialHandle?'@'+String(x.socialHandle).replace(/^@/,''):x.kind==='telegram'&&x.handle?'t.me/'+x.handle:String(x.url||'').replace(/^https?:\/\/(www\.)?/,'');
  const [name,setName]=useState(it.name||'');const [link,setLink]=useState(linkOf(it));
  const [ng,setNg]=useState(null);const [sure,setSure]=useState(false);const [saved,setSaved]=useState('');
  useEffect(()=>{setName(it.name||'');setLink(linkOf(it))},[it.id]);
  useEffect(()=>{if(!saved)return;const t=setTimeout(()=>setSaved(''),1600);return()=>clearTimeout(t)},[saved]);
  useEffect(()=>{if(!sure)return;const t=setTimeout(()=>setSure(false),3500);return()=>clearTimeout(t)},[sure]);
  const saveName=()=>{const v=name.trim();if(v&&v!==(it.name||'')){onRename(v);setSaved('Name saved ✓')}};
  const saveLink=()=>{const v=link.trim();if(v&&v!==linkOf(it)){onLink(v);setSaved('Link saved ✓ · reloading its posts')}};
  const inp={width:'100%',boxSizing:'border-box',padding:'11px 12px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.card,color:T.fg,fontSize:15.5};
  const lbl=t=>h('div',{style:{fontSize:11.5,fontWeight:800,letterSpacing:'.06em',textTransform:'uppercase',color:T.meta,margin:'14px 2px 6px'}},t);
  const chip=(id,label,on,fn)=>h('button',{key:id||'_none',onClick:fn,'aria-pressed':on,className:'act95',style:{flexShrink:0,padding:'8px 13px',borderRadius:skR(16),fontSize:13.5,fontWeight:650,whiteSpace:'nowrap',
    background:on?T.fg:T.card,color:on?T.bg:T.fg,border:'1px solid '+(on?T.fg:T.hair)}},label);
  const btn=(label,icon,fn,danger)=>h('button',{onClick:fn,className:'act95',style:{flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:6,height:42,borderRadius:skR(12),fontSize:13.5,fontWeight:650,
    background:danger?hexA(T.danger,sure?1:.12):T.card,color:danger?(sure?'#fff':T.danger):T.fg}},icon,label);
  return h(Sheet,{portal:true,T,onClose,z:80,maxH:'92%'},
    h('div',{style:{padding:'2px 18px calc(18px + env(safe-area-inset-bottom))'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:12}},
        h('span',{style:{position:'relative',width:52,height:52,borderRadius:'50%',overflow:'hidden',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:groupColor(it.id),color:'#fff',fontWeight:800,fontSize:20}},
          h(window.AvatarPic,{it,fallback:(cleanName(it)||'A').replace(/^@/,'').charAt(0).toUpperCase()})),
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontSize:17,fontWeight:750,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},cleanName(it)||hd),
          h('div',{style:{display:'flex',alignItems:'center',gap:6,fontSize:12.5,color:TONE[st.tone],fontWeight:600,marginTop:2}},
            h('span',{style:{width:7,height:7,borderRadius:4,background:TONE[st.tone],flexShrink:0}}),h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},saved||st.text))),
        st.fix?h('button',{onClick:onFix,className:'act95',style:{flexShrink:0,padding:'8px 13px',borderRadius:skR(14),fontSize:13,fontWeight:700,background:T.accent,color:T.onAccent||'#fff'}},FIXL[st.fix]):null),
      lbl('Name'),
      h('input',{value:name,onChange:e=>setName(e.target.value),onBlur:saveName,onKeyDown:e=>{if(e.key==='Enter')e.currentTarget.blur()},enterKeyHint:'done','aria-label':'Name',style:inp}),
      lbl('Link or @handle'),
      h('input',{value:link,onChange:e=>setLink(e.target.value),onBlur:saveLink,onKeyDown:e=>{if(e.key==='Enter')e.currentTarget.blur()},enterKeyHint:'done',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,'aria-label':'Link or handle',style:inp}),
      h('div',{style:{fontSize:12,color:T.sub,margin:'5px 2px 0'}},'Paste any link: its app ('+platName(p)+' now) is recognised by itself.'),
      lbl('Group'),
      h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',paddingBottom:2}},
        chip('','None',!it.groupId||!groups.some(g=>g.id===it.groupId),()=>onGroup(null)),
        groups.map(g=>chip(g.id,g.name,it.groupId===g.id,()=>onGroup(g.id))),
        ng==null?chip('_new','+ New',false,()=>setNg('')):null),
      ng!=null?h('div',{style:{display:'flex',gap:8,marginTop:8}},
        h('input',{value:ng,onChange:e=>setNg(e.target.value),autoFocus:true,placeholder:'New group name',onKeyDown:e=>{if(e.key==='Enter'&&ng.trim()){onNewGroup(ng);setNg(null)}},style:{...inp,flex:1}}),
        h('button',{onClick:()=>{if(ng.trim())onNewGroup(ng);setNg(null)},className:'act95',style:{padding:'0 16px',borderRadius:skR(11),background:T.fg,color:T.bg,fontWeight:700}},ng.trim()?'Add':'Cancel')):null,
      h('div',{style:{display:'flex',alignItems:'center',gap:12,marginTop:16,padding:'12px 14px',borderRadius:skR(12),background:T.card}},
        h('div',{style:{flex:1}},h('div',{style:{fontSize:15,fontWeight:650,color:T.fg}},'Show its posts'),h('div',{style:{fontSize:12,color:T.sub,marginTop:1}},'Off: hidden from Feed and Reels, kept here')),
        h('button',{role:'switch','aria-checked':!it.muted,'aria-label':'Show its posts',onClick:()=>onMute(!it.muted),
          style:{width:50,height:30,borderRadius:15,flexShrink:0,background:!it.muted?'#34c759':hexA(T.fg,.2),position:'relative',transition:'background .2s'}},
          h('span',{style:{position:'absolute',top:3,left:!it.muted?23:3,width:24,height:24,borderRadius:12,background:'#fff',boxShadow:'0 1px 3px rgba(0,0,0,.3)',transition:'left .2s'}}))),
      h('div',{style:{display:'flex',gap:8,marginTop:14}},
        btn(p==='youtube'?'Open channel':'Open profile',Icons.external(16),onOpenIt),
        onBackup?btn(it.feedUrl?'Backup ✓':'Backup feed',Icons.bolt?Icons.bolt(16):Icons.plus(16),onBackup):null,
        btn(sure?'Tap to delete':'Delete',Icons.trash(16),()=>{if(sure)onDelete();else setSure(true)},true))));
}

/* ---------- one search for all of My Routine ----------
   Every app, every tab, every day the app still holds: accounts (name / handle), videos and posts (title, caption,
   text). Tap an account to see just its posts here; a video opens the video viewer with the other video results;
   a post opens as it does in the feed. */
function RoutineSearchResults({T,items,feeds,query,seen,padTop,padBottom,onOpenPost,onPlay,inline}){
  const [acct,setAcct]=useState(null);const [all,setAll]=useState({});
  useEffect(()=>{setAcct(null);setAll({})},[query]);
  const terms=String(query||'').toLowerCase().split(/\s+/).filter(Boolean);
  const hit=txt=>{const t=txt.toLowerCase();return terms.every(w=>t.indexOf(w)>=0)};
  const isVid=p=>window.InstaRoutine&&window.InstaRoutine.isVideoPost?window.InstaRoutine.isVideoPost(p):/youtu/.test(p.e.url||'');
  const res=useMemo(()=>{
    const accts=[],posts=[];const seenU=new Set();
    items.forEach(it=>{
      const p=srcOf(it);if(p==='web')return;
      const who=cleanName(it)+' '+String(it.socialHandle||it.handle||'')+' '+platName(p);
      const es=((feeds[it.id]||{}).entries)||[];
      if(terms.length&&hit(who))accts.push({it,n:es.length});
      es.forEach(e=>{if(!e||!e.url||seenU.has(e.url))return;
        if(acct?it.id!==acct:!(terms.length&&hit(who+' '+(e.title||'')+' '+(e.caption||'')+' '+(e.excerpt||''))))return;
        seenU.add(e.url);posts.push({e,it,isNew:false})});
    });
    posts.sort((a,b)=>(b.e.publishedMs||0)-(a.e.publishedMs||0));
    return{accts,videos:posts.filter(isVid),others:posts.filter(p=>!isVid(p))};
  },[query,acct,items,feeds]);
  const acctIt=acct?items.find(x=>x.id===acct):null;
  const head=(t,n)=>h('div',{style:{display:'flex',alignItems:'baseline',gap:8,margin:'18px 16px 8px'}},
    h('span',{style:{fontSize:12,fontWeight:750,letterSpacing:'.07em',textTransform:'uppercase',color:T.sub}},t),h('span',{style:{fontSize:12,color:T.sub}},String(n)));
  const ago=ms=>ms?fmtAgo(ms):'';
  const row=(p,i,list,video)=>{const e=p.e,it=p.it,done=!!(seen||{})[e.url];
    return h('button',{key:e.url,onClick:()=>video?onPlay(list,i):onOpenPost(p),className:'act98',style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'9px 16px',color:T.fg,opacity:done?.6:1}},
      h('span',{style:{position:'relative',width:video?96:56,height:56,borderRadius:skR(10),overflow:'hidden',flexShrink:0,background:T.card,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub}},
        e.thumb?h('img',{src:e.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:x=>{x.target.style.display='none'},style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}}):(SRC_ICON[srcOf(it)]||SRC_ICON.web)(20),
        video?h('span',{style:{position:'absolute',right:4,bottom:4,width:20,height:20,borderRadius:skR(10),background:'rgba(0,0,0,.6)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center'}},Icons.play(10,true)):null),
      h('span',{style:{flex:1,minWidth:0}},
        h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:14.5,fontWeight:600,lineHeight:1.3}},cleanEntryTitle(e.title,it.name)||e.caption||'Post'),
        h('span',{style:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:T.sub,marginTop:3,whiteSpace:'nowrap',overflow:'hidden'}},
          h('span',{style:{display:'flex',flexShrink:0}},(SRC_ICON[srcOf(it)]||SRC_ICON.web)(12)),
          h('span',{style:{overflow:'hidden',textOverflow:'ellipsis'}},[cleanName(it),ago(e.publishedMs),done?'Done':''].filter(Boolean).join(' · ')))))};
  const section=(k,title,list,video)=>{if(!list.length)return null;const lim=all[k]?list.length:(video?6:8);
    return h(Fragment,{key:k},head(title,list.length),list.slice(0,lim).map((p,i)=>row(p,i,list,video)),
      list.length>lim?h('button',{onClick:()=>setAll(a=>Object.assign({},a,{[k]:true})),className:'act95',style:{margin:'2px 16px 4px',fontSize:13.5,fontWeight:650,color:T.accent}},'Show all '+list.length):null)};
  const none=!res.accts.length&&!res.videos.length&&!res.others.length;
  return h('div',{className:'sy',style:{position:inline?'relative':'absolute',inset:inline?'auto':0,overflowY:inline?'visible':'auto',WebkitOverflowScrolling:'touch',background:T.bgFx,color:T.fg,fontFamily:UIF,
      padding:'calc('+(padTop||0)+'px + env(safe-area-inset-top)) 0 '+(padBottom||'calc(90px + env(safe-area-inset-bottom))')}},
    h('div',{style:{maxWidth:620,margin:'0 auto'}},
      acctIt?h('div',{style:{display:'flex',alignItems:'center',gap:8,margin:'12px 16px 0'}},
        h('button',{onClick:()=>setAcct(null),className:'act95',style:{display:'flex',alignItems:'center',gap:7,height:32,padding:'0 12px',borderRadius:skR(16),background:T.fg,color:T.bg,fontSize:13,fontWeight:700}},
          (SRC_ICON[srcOf(acctIt)]||SRC_ICON.web)(13),cleanName(acctIt),Icons.x(13))):null,
      !acct&&res.accts.length?h(Fragment,null,head('Accounts',res.accts.length),
        h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',padding:'0 12px 4px'}},
          res.accts.slice(0,30).map(({it,n})=>h('button',{key:it.id,onClick:()=>setAcct(it.id),className:'act95',style:{flexShrink:0,width:74,display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.fg}},
            h('span',{style:{position:'relative',width:56,height:56,borderRadius:skR(28),overflow:'hidden',background:groupColor(it.id),color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:800,fontSize:20}},
              h(AvatarPic,{it,fallback:(cleanName(it)||'?').charAt(0).toUpperCase()}),
              h('span',{style:{position:'absolute',right:0,bottom:0,width:20,height:20,borderRadius:skR(10),background:T.bg,color:T.fg,display:'flex',alignItems:'center',justifyContent:'center'}},(SRC_ICON[srcOf(it)]||SRC_ICON.web)(11))),
            h('span',{style:{fontSize:11.5,fontWeight:600,maxWidth:74,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},cleanName(it)),
            h('span',{style:{fontSize:10.5,color:T.sub,marginTop:-3}},n+' post'+(n===1?'':'s')))))):null,
      section('v','Videos',res.videos,true),
      section('p','Posts',res.others,false),
      none?h('div',{style:{textAlign:'center',padding:'60px 30px',color:T.sub,fontSize:14,lineHeight:1.5}},terms.length?'Nothing in My Routine matches “'+query.trim()+'”.':'Type to search every app, account, video and post in My Routine.'):null));
}

/* ---------- group picker (Add item): every group in the app, a search box, and "Create" ----------
   Type a letter and the groups with it show (names starting with it first). Groups of the same name in several
   apps show once, with their apps under it; picking one files the account under that name in its own app
   (the routine makes the app's own group if it has none yet). value: a group id; newName: a group to create */
function GroupPicker({T,groups,value,newName,onPick,onNew}){
  const [q,setQ]=useState('');const [open,setOpen]=useState(false);
  const plat=k=>!k?'YouTube':k==='x'?'X':((typeof SRC_DEF!=='undefined'&&SRC_DEF.find(x=>x[0]===k))||[0,k])[1];
  const uniq=useMemo(()=>{const m=new Map();(groups||[]).forEach(g=>{const n=String(g.name||'').trim();if(!n)return;const k=n.toLowerCase();
    if(!m.has(k))m.set(k,{id:g.id,name:n,apps:[]});const e=m.get(k);const a=plat(g.platform);if(!e.apps.includes(a))e.apps.push(a)});
    return[...m.values()].sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}))},[groups]);
  const cur=value?(groups||[]).find(g=>g.id===value):null;
  const ql=q.trim().toLowerCase();
  const hits=ql?uniq.filter(g=>g.name.toLowerCase().indexOf(ql)>=0).sort((a,b)=>(b.name.toLowerCase().startsWith(ql)-a.name.toLowerCase().startsWith(ql))):uniq;
  const exact=ql&&uniq.some(g=>g.name.toLowerCase()===ql);
  const pick=g=>{onPick(g.id);setQ('');setOpen(false)};
  const chosen=cur?cur.name:(newName||'');
  return h('div',{style:{marginBottom:12}},
    h('div',{style:{fontSize:12,fontWeight:700,color:T.sub,margin:'0 2px 6px',letterSpacing:'.03em',textTransform:'uppercase'}},'Group'),
    chosen&&!open?h('div',{style:{display:'flex',alignItems:'center',gap:8}},
      h('span',{style:{display:'flex',alignItems:'center',gap:6,padding:'8px 12px',borderRadius:skR(16),background:T.fg,color:T.bg,fontSize:14,fontWeight:650,maxWidth:'70%',overflow:'hidden'}},
        Icons.folder?Icons.folder(15):null,h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},chosen),newName&&!cur?h('span',{style:{opacity:.6,fontSize:12}},' · new'):null),
      h('button',{onClick:()=>{setOpen(true)},className:'act95',style:{fontSize:13.5,fontWeight:650,color:T.accent,padding:'6px 4px'}},'Change'),
      h('button',{onClick:()=>{onPick(null);onNew('')},'aria-label':'No group',className:'act90',style:{display:'flex',color:T.sub,padding:4}},Icons.x(16))):
    h(Fragment,null,
      h('div',{style:{display:'flex',alignItems:'center',gap:9,borderRadius:skR(10),padding:'10px 12px',background:T.card,border:'1px solid '+(open?T.accent:T.hair)}},
        h('span',{style:{display:'flex',color:T.sub,flexShrink:0}},Icons.search(16)),
        h('input',{value:q,onChange:e=>{setQ(e.target.value);setOpen(true)},onFocus:()=>setOpen(true),placeholder:'Search or create a group ('+uniq.length+' in the app)',autoCapitalize:'words',autoCorrect:'off',spellCheck:false,
          onKeyDown:e=>{if(e.key==='Enter'){e.preventDefault();if(hits[0]&&(exact||hits.length===1))pick(hits.find(g=>g.name.toLowerCase()===ql)||hits[0]);else if(ql){onNew(q.trim());onPick(null);setQ('');setOpen(false)}}},
          style:{flex:1,minWidth:0,border:'none',background:'transparent',color:T.fg,fontSize:15,outline:'none'}}),
        open?h('button',{onClick:()=>{setQ('');setOpen(false)},'aria-label':'Close',className:'act90',style:{display:'flex',color:T.sub}},Icons.x(16)):null),
      open?h('div',{className:'sy',style:{maxHeight:220,overflowY:'auto',marginTop:6,borderRadius:skR(10),border:'1px solid '+T.hair,background:T.card}},
        ql&&!exact?h('button',{onClick:()=>{onNew(q.trim());onPick(null);setQ('');setOpen(false)},className:'act98',
          style:{display:'flex',alignItems:'center',gap:8,width:'100%',padding:'11px 12px',textAlign:'left',color:T.accent,fontSize:14.5,fontWeight:650,borderBottom:hits.length?'1px solid '+T.hair:'none'}},Icons.plus(16),'Create “'+q.trim()+'”'):null,
        hits.map(g=>{const on=chosen&&chosen.toLowerCase()===g.name.toLowerCase();
          return h('button',{key:g.id,onClick:()=>pick(g),className:'act98',style:{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'10px 12px',textAlign:'left',color:T.fg,borderTop:'1px solid '+T.hair}},
            h('span',{style:{display:'flex',color:T.sub}},Icons.folder?Icons.folder(16):null),
            h('span',{style:{flex:1,minWidth:0}},
              h('span',{style:{display:'block',fontSize:14.5,fontWeight:on?750:550}},ql?(()=>{const n=g.name,i=n.toLowerCase().indexOf(ql);return h(Fragment,null,n.slice(0,i),h('b',{style:{color:T.accent}},n.slice(i,i+ql.length)),n.slice(i+ql.length))})():g.name),
              h('span',{style:{display:'block',fontSize:11.5,color:T.sub}},g.apps.join(' · '))),
            on?h('span',{style:{color:T.accent,display:'flex'}},Icons.check?Icons.check(16):'✓'):null)}),
        !hits.length&&!ql?h('div',{style:{padding:'12px',fontSize:13.5,color:T.sub}},'No groups yet. Type a name to create one.'):null):null));
}

/* ---------- Manage › Groups (FeedDeck): every group by app — rename, reorder, show / hide its column, delete ----------
   A group is a FeedDeck column ('g:'+id). Hiding it here is the same as Hide column in the deck. Deleting a group
   keeps its accounts (they move to "other" for their app). */
function GroupsManage({T,S,brief,groups,items,onBrief,onSetting,toastFn}){
  const [ren,setRen]=useState(null);const [del,setDel]=useState(null);
  const fd=(S&&S.feedDeck)||{};const hidden=new Set(Array.isArray(fd.hidden)?fd.hidden:[]);
  const setHidden=(id,on)=>{const hs=new Set(hidden);on?hs.add(id):hs.delete(id);onSetting&&onSetting({feedDeck:Object.assign({},fd,{hidden:[...hs]})})};
  const apps=(typeof SRC_DEF!=='undefined'?SRC_DEF:[]).filter(([k])=>k!=='web');
  const platOf=k=>k==='youtube'?null:k;
  const inApp=k=>(groups||[]).filter(g=>(g.platform||null)===platOf(k));
  const count=g=>(items||[]).filter(it=>it.groupId===g.id).length;
  const move=(g,d,list)=>onBrief(b=>{const gs=(b.groups||[]).slice();const ids=list.map(x=>x.id),k=ids.indexOf(g.id),nb=ids[k+d];if(k<0||!nb)return b;
    const i=gs.findIndex(x=>x.id===g.id),j=gs.findIndex(x=>x.id===nb);[gs[i],gs[j]]=[gs[j],gs[i]];return{...b,groups:gs}});
  const ib=(icon,label,fn,dis,color)=>h('button',{onClick:fn,disabled:dis,'aria-label':label,title:label,className:'act90',style:{display:'flex',padding:7,color:color||T.fg,opacity:dis?.25:1}},icon);
  const sections=apps.map(([k,l])=>[k,l,inApp(k)]).filter(x=>x[2].length);
  return h('div',{style:{padding:'6px 0 calc(110px + env(safe-area-inset-bottom))',maxWidth:620,margin:'0 auto'}},
    h('div',{style:{padding:'4px 18px 10px',fontSize:13,color:T.sub,lineHeight:1.45}},'Each group is a column in FeedDeck. Rename, reorder, hide or show its column, or delete it (its accounts stay).'),
    !sections.length?h('div',{style:{padding:'30px 20px',textAlign:'center',color:T.sub,fontSize:14}},'No groups yet. Use + → New group.'):null,
    sections.map(([k,l,list])=>h('div',{key:k,style:{marginBottom:14}},
      h('div',{style:{display:'flex',alignItems:'center',gap:6,padding:'6px 18px',fontSize:12.5,fontWeight:800,letterSpacing:'.04em',textTransform:'uppercase',color:T.sub}},
        (SRC_ICON[k]||SRC_ICON.web)(13),k==='x'?'X':l,h('span',{style:{fontWeight:600}},'· '+list.length)),
      list.map((g,i)=>{const cid='g:'+g.id,off=hidden.has(cid),n=count(g);
        return h('div',{key:g.id,style:{display:'flex',alignItems:'center',gap:6,padding:'6px 8px 6px 18px',opacity:off?.5:1}},
          h('span',{style:{display:'flex',color:T.sub,flexShrink:0}},Icons.folder(18)),
          ren&&ren.id===g.id?h('input',{value:ren.name,autoFocus:true,onChange:e=>setRen({...ren,name:e.target.value}),
              onKeyDown:e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape')setRen(null)},
              onBlur:()=>{const nm=ren.name.trim();if(nm&&nm!==g.name){onBrief(b=>({...b,groups:(b.groups||[]).map(x=>x.id===g.id?{...x,name:nm}:x)}));toastFn&&toastFn('Renamed to '+nm)}setRen(null)},
              style:{flex:1,minWidth:0,border:'1px solid '+T.accent,background:T.card,color:T.fg,borderRadius:skR(8),padding:'7px 9px',fontSize:15}}):
          h('button',{onClick:()=>setRen({id:g.id,name:g.name||''}),className:'act98',style:{flex:1,minWidth:0,textAlign:'left',color:T.fg}},
            h('span',{style:{display:'block',fontSize:15,fontWeight:650,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},g.name||'Untitled'),
            h('span',{style:{display:'block',fontSize:12,color:T.sub}},n+' account'+(n===1?'':'s')+(off?' · column hidden':'')+' · tap to rename')),
          ib(h('span',{style:{display:'flex',transform:'rotate(-90deg)'}},Icons.chevR(16)),'Move up',()=>move(g,-1,list),i===0),
          ib(h('span',{style:{display:'flex',transform:'rotate(90deg)'}},Icons.chevR(16)),'Move down',()=>move(g,1,list),i===list.length-1),
          ib(Svg({size:19},P('M2.8 12S6.2 5.6 12 5.6 21.2 12 21.2 12 17.8 18.4 12 18.4 2.8 12 2.8 12Z'),h('circle',{cx:12,cy:12,r:2.9,stroke:'currentColor',strokeWidth:1.7,fill:'none'}),off?P('M4 4l16 16'):null),
            off?'Show column':'Hide column',()=>{setHidden(cid,!off);toastFn&&toastFn(off?'Column shown':'Column hidden')}),
          ib(Icons.trash(17),'Delete group',()=>setDel(g),false,T.danger))}))),
    del?toBody(h(Sheet,{portal:true,T,title:'Delete “'+(del.name||'group')+'”?',onClose:()=>setDel(null),z:90},
      h('div',{style:{padding:'0 20px 12px',fontSize:13.5,color:T.sub,lineHeight:1.5}},count(del)?'Its '+count(del)+' account'+(count(del)===1?'':'s')+' stay, without a group.':'It has no accounts.'),
      h(ARow,{T,icon:Icons.trash(21),label:'Delete group',danger:true,onClick:()=>{const id=del.id;setDel(null);
        onBrief(b=>({...b,groups:(b.groups||[]).filter(x=>x.id!==id),items:(b.items||[]).map(x=>x.groupId===id?{...x,groupId:null}:x)}));toastFn&&toastFn('Group deleted')}}))):null);
}

window.InstaRoutineTabs={RoutineTabBar,RoutineSearch,ControlPill,ControlSheet,AccountsView,RoutineSearchResults,GroupPicker,GroupsManage,TABS};
})();
