/* Instapaper — My Routine › FeedDeck mode (Settings → My Routine → Layout → FeedDeck)
   A multi-column deck in the spirit of FeedDeck (github.com/feeddeck/feeddeck):
   - one column per group you made in My Routine, plus one per app for the accounts that aren't in a group
   - each column: header (icon · name · "N Sources / M Items" · refresh · unread-only eye · column menu),
     a search field with a filter, a row of its sources (tap one to see only it), and the newest posts as cards
     (source picture · name · app · time · unread dot · title · picture · text)
   - wide screens: columns side by side with a rail of column icons on the left (tap = jump to it)
   - phones: one column at a time with the column icons as a bottom tab bar (swipe sideways to change)
   It shows the same posts My Routine already fetched (no extra requests) and opens and marks them the same way.
   Default mode is untouched: this only renders when settings.feedDeckMode is on.
   Loaded before app.js; app.js globals (h, Icons, Svg, P, Sheet, ARow, shareText, SRC_DEF, SRC_ICON, srcOf, AvatarPic, fmtAgo,
   cleanEntryTitle, entryThumb, isShortEntry, hexA, isDarkTheme, vibrate, UIF) are used at call time. */
(function(){
'use strict';
const {Fragment,useState,useEffect,useRef,useMemo}=React;

const BRAND={all:'linear-gradient(135deg,#ff0033,#d6249f 50%,#229ED9)',youtube:'#ff0033',instagram:'#d6249f',x:'#16181c',telegram:'#229ED9',threads:'#16181c',reddit:'#ff4500',
  bluesky:'#1185fe',mastodon:'#6364ff',substack:'#ff6719',web:'#6a7ef0'};
const KIND={youtube:'YouTube',instagram:'Instagram',x:'X',telegram:'Telegram',threads:'Threads',reddit:'Reddit',bluesky:'Bluesky',
  mastodon:'Mastodon',substack:'Substack',web:'RSS'};
const FAV_PINK='#ff4d7d';
const PAGE=40;
const EMBED={youtube:1,instagram:1,x:1,telegram:1}; // apps whose posts play in the in-app viewer          // cards per column before "Show more"
const WIDE=760;         // px: from here on, columns sit side by side
const COL_W=360;

const eye=(s,off)=>Svg({size:s},P('M2.8 12S6.2 5.6 12 5.6 21.2 12 21.2 12 17.8 18.4 12 18.4 2.8 12 2.8 12Z'),
  h('circle',{cx:12,cy:12,r:2.9,stroke:'currentColor',strokeWidth:1.7}),off?P('M4 4l16 16'):null);
const FS_ENTER=s=>Svg({size:s},P('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'));
const FS_EXIT=s=>Svg({size:s},P('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'));
/* the Full screen button: a panel with a row of tabs at the bottom (what full screen shows) */
const FS_ROW=s=>Svg({size:s},P('M4 4h16v16H4z'),P('M4 15h16'),P('M9.3 15v5'),P('M14.7 15v5'));
const MANAGE_I=s=>Svg({size:s},P('M4 7h9M17 7h3M4 17h3M11 17h9'),h('circle',{cx:15,cy:7,r:2.2,stroke:'currentColor',strokeWidth:1.7,fill:'none'}),h('circle',{cx:9,cy:17,r:2.2,stroke:'currentColor',strokeWidth:1.7,fill:'none'}));
const chevL=s=>Svg({size:s},P('M14.5 5.5 8 12l6.5 6.5'));
const chevR=s=>Svg({size:s},P('M9.5 5.5 16 12l-6.5 6.5'));

const srcName=it=>String((it&&it.name)||'Source').replace(/\s·\s(YouTube|Instagram|X|Threads|Bluesky|Mastodon|Reddit|Telegram|Substack)$/,'');
const isVideo=(it,e)=>{const k=srcOf(it);if(k==='youtube')return true;const R=window.InstaRoutine;return!!(R&&R.isVideoPost&&R.isVideoPost({it,e}))||isShortEntry(e)};

/* the columns: your groups first (in the order you made them, app by app), then each app's accounts not in a group */
function buildColumns(items,groups){
  const cols=[];
  for(const [k,l] of SRC_DEF){
    if(k==='web')continue;
    const mine=items.filter(it=>srcOf(it)===k);
    if(!mine.length)continue;
    const used=new Set();
    for(const g of groups){
      const inG=mine.filter(it=>it.groupId===g.id);
      if(!inG.length)continue;
      inG.forEach(it=>used.add(it.id));
      cols.push({id:'g:'+g.id,title:g.name||l,app:k,items:inG});
    }
    const rest=mine.filter(it=>!used.has(it.id));
    if(rest.length)cols.push({id:'a:'+k,title:used.size?l+' · other':(k==='x'?'X':l),app:k,items:rest});
  }
  /* All: every app in one column, grouped by app (first in the bottom row; Home is in the column header) */
  const apps=new Set(cols.map(c=>c.app));
  if(apps.size>1)cols.unshift({id:'all',title:'All',app:'all',items:items.filter(it=>apps.has(srcOf(it)))});
  return cols;
}

function useWide(){
  const get=()=>typeof window!=='undefined'&&window.innerWidth>=WIDE;
  const [w,setW]=useState(get);
  useEffect(()=>{const f=()=>setW(get());window.addEventListener('resize',f);return()=>window.removeEventListener('resize',f)},[]);
  return w;
}

/* round icon of a column (its app's mark on the app's colour) */
function ColIcon({col,size}){
  const s=size||40;
  return h('span',{style:{width:s,height:s,borderRadius:'50%',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',
    background:col.app==='fav'?'#e0245e':(BRAND[col.app]||'#555'),color:'#fff',boxShadow:'0 0 0 2px rgba(255,255,255,.08)'}},col.app==='fav'?Icons.heart(Math.round(s*.5),true):(SRC_ICON[col.app]||SRC_ICON.web)(Math.round(s*.52)));
}
function SourcePic({it,size}){
  const s=size||34,name=srcName(it);
  return h('span',{style:{width:s,height:s,borderRadius:'50%',flexShrink:0,overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center',
    background:(typeof groupColor==='function'?groupColor(it.id):'#666'),color:'#fff',fontWeight:800,fontSize:Math.round(s*.42)}},
    h(AvatarPic,{it,fallback:name.charAt(0).toUpperCase()}));
}

/* ---------- one post ---------- */
function DeckCard({T,it,e,unread,onOpen,onToggleRead}){
  const [bad,setBad]=useState(false);
  const k=srcOf(it);
  const title=cleanEntryTitle(e.title,srcName(it))||'';
  const thumb=entryThumb(e);
  const text0=String(e.excerpt||e.caption||'').trim();
  const text=text0&&text0.slice(0,120)!==String(e.title||'').trim().slice(0,120)?text0:'';
  const vid=isVideo(it,e);
  return h('article',{style:{borderBottom:'1px solid '+T.hair,padding:'12px 12px 14px',background:unread?'transparent':hexA(T.fg,.02)}},
    h('div',{style:{display:'flex',alignItems:'center',gap:9,marginBottom:9}},
      h(SourcePic,{it,size:32}),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:12.5,fontWeight:700,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},srcName(it)),
        h('div',{style:{fontSize:10.5,fontWeight:600,color:T.sub,marginTop:1}},KIND[k]||'RSS')),
      h('span',{style:{fontSize:12.5,color:T.sub,flexShrink:0}},e.publishedMs?fmtAgo(e.publishedMs).replace(/ ago$/,''):''),
      h('button',{onClick:()=>onToggleRead(),'aria-label':unread?'Mark as read':'Mark as unread',title:unread?'Mark as read':'Mark as unread',className:'act90',
        style:{width:20,height:20,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},
        h('span',{style:{width:8,height:8,borderRadius:4,background:unread?'#3ddc97':'transparent',border:unread?'none':'1.5px solid '+hexA(T.fg,.3)}}))),
    h('div',{role:'button',tabIndex:0,onClick:onOpen,onKeyDown:ev=>{if(ev.key==='Enter')onOpen()},style:{cursor:'pointer'}},
      title?h('div',{style:{fontSize:15,fontWeight:700,lineHeight:1.35,color:T.fg,marginBottom:thumb&&!bad?10:(text?6:0),
        display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden',opacity:unread?1:.72}},title):null,
      thumb&&!bad?h('div',{style:{position:'relative',borderRadius:skR(6),overflow:'hidden',background:T.thumbBg||hexA(T.fg,.06),marginBottom:text?10:0}},
        h('img',{src:thumb,alt:'',loading:'lazy',decoding:'async',referrerPolicy:'no-referrer',onError:()=>setBad(true),
          style:{display:'block',width:'100%',maxHeight:k==='youtube'&&!isShortEntry(e)?220:300,aspectRatio:k==='youtube'&&!isShortEntry(e)?'16 / 9':'auto',objectFit:'cover'}}),
        vid?h('span',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',pointerEvents:'none',filter:'drop-shadow(0 1px 5px rgba(0,0,0,.7))'}},Icons.play(34,true)):null):null,
      text?h('div',{style:{fontSize:13.5,lineHeight:1.5,color:hexA(T.fg,.82),display:'-webkit-box',WebkitLineClamp:4,WebkitBoxOrient:'vertical',overflow:'hidden'}},text):null));
}

/* ---------- one column ---------- */
/* topRow: the group chips (phones, app bar mode); onFs/fsOn: ⛶ hides the bars; onScrollHide(bool): the header slides away while you scroll down */
function DeckColumn({T,col,feeds,seen,cfg,refreshing,onRefresh,onOpen,onSeen,onUnseen,onCfg,onMenu,width,fill,onHome,onExitFs,padBottom,onFav,favOn,topRow,onFs,fsOn,onScrollHide}){
  const [q,setQ]=useState('');
  const [only,setOnly]=useState(null);        // one source picked in the row
  const [kind,setKind]=useState('all');       // filter: all · pictures · videos
  const [kindOpen,setKindOpen]=useState(false);
  const [shown,setShown]=useState(PAGE);
  const unreadOnly=!!cfg.unreadOnly;
  const all=useMemo(()=>{
    const out=[];
    for(const it of col.items){const es=((feeds[it.id]||{}).entries)||[];for(const e of es)if(e&&e.url)out.push({it,e})}
    return out.sort((a,b)=>(b.e.publishedMs||0)-(a.e.publishedMs||0));
  },[col.items,feeds]);
  const ql=q.trim().toLowerCase();
  const isAll=col.app==='all';
  const appKeys=isAll?SRC_DEF.map(x=>x[0]).filter(k=>col.items.some(it=>srcOf(it)===k)):[];
  const list0=all.filter(p=>(!only||(isAll?srcOf(p.it)===only:p.it.id===only))&&(!unreadOnly||!seen[p.e.url])
    &&(kind==='all'||(kind==='videos'?isVideo(p.it,p.e):!!entryThumb(p.e)))
    &&(!ql||(srcName(p.it)+' '+(p.e.title||'')+' '+(p.e.excerpt||'')+' '+(p.e.caption||'')).toLowerCase().indexOf(ql)>=0));
  /* All: one section per app, in the bottom row's order; newest first inside each */
  const list=isAll&&!only?appKeys.reduce((o,k)=>o.concat(list0.filter(p=>srcOf(p.it)===k)),[]):list0;
  const unreadN=id=>all.filter(p=>(isAll?srcOf(p.it)===id:p.it.id===id)&&!seen[p.e.url]).length;
  const secHead=(p,i)=>{if(!isAll||only)return null;const k=srcOf(p.it);if(i&&srcOf(list[i-1].it)===k)return null;
    const n=list.filter(x=>srcOf(x.it)===k).length;
    return h('button',{key:'sec-'+k,onClick:()=>{vibrate(5);setOnly(k)},className:'act98',style:{display:'flex',alignItems:'center',gap:10,width:'100%',textAlign:'left',padding:'14px 14px 10px',color:T.fg,borderBottom:'1px solid '+T.hair}},
      h(ColIcon,{col:{app:k},size:30}),
      h('span',{style:{flex:1,fontSize:16,fontWeight:750}},KIND[k]||k,h('span',{style:{fontSize:12,fontWeight:500,color:T.sub,marginLeft:8}},n+' post'+(n===1?'':'s'))),
      h('span',{style:{fontSize:12.5,color:T.sub,display:'flex',alignItems:'center',gap:2}},'Only',Icons.chevR(13)))};
  const scRef=useRef(null);
  const [hid,setHidS]=useState(false);const lastY=useRef(0);
  const setHid=v=>{if(v!==hid){setHidS(v);onScrollHide&&onScrollHide(v)}};
  useEffect(()=>()=>{onScrollHide&&onScrollHide(false)},[]);
  const onScroll=onScrollHide?e=>{const y=e.currentTarget.scrollTop,d=y-lastY.current;if(Math.abs(d)<6)return;lastY.current=y;
    if(d>0&&y>90)setHid(true);else if(d<0||y<40)setHid(false)}:undefined;
  useEffect(()=>{setShown(PAGE);if(scRef.current)scRef.current.scrollTop=0},[only,kind,unreadOnly,ql]);
  const iconBtn=(label,icon,fn,on,spin,tint)=>h('button',{onClick:fn,'aria-label':label,title:label,'aria-pressed':on===undefined?undefined:!!on,className:'act90',
    style:{width:34,height:34,borderRadius:skR(17),display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,color:tint||(on?T.accent:T.fg),
      animation:spin?'fdspin 1s linear infinite':'none'}},icon);
  return h('section',{'aria-label':col.title,style:{width:fill?'100%':width,flexShrink:0,height:'100%',display:'flex',flexDirection:'column',background:T.bgIn,minWidth:0}},
    /* header (+ the group chips): slides away while you scroll down, back when you scroll up */
    h('div',{style:{flexShrink:0,overflow:'hidden',maxHeight:hid?0:240,transition:'max-height 260ms cubic-bezier(.2,.8,.2,1)'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'12px 8px 10px 12px',borderBottom:topRow?'none':'1px solid '+T.hair}},
      /* phones: Home sits here in the header (it used to be first in the bottom tab bar) */
      onHome?iconBtn('Home',Icons.home(19),onHome):null,
      h(ColIcon,{col,size:40}),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:17,fontWeight:750,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},col.title),
        h('div',{style:{fontSize:11,color:T.sub,marginTop:2}},col.items.length+' Source'+(col.items.length===1?'':'s')+' / '+all.length+' Item'+(all.length===1?'':'s'))),
      /* app bar mode: this header covers the app's, so the app's + is here too */
      onFs?iconBtn('Add',Icons.plus(21),()=>window.dispatchEvent(new Event('insta-add'))):null,
      iconBtn(refreshing?'Refreshing':'Refresh',Icons.refresh(19),onRefresh,undefined,refreshing),
      /* phones: ♥ Favorites sits here (it used to be first in the bottom bar); the hide-read eye now lives in the Filter menu */
      onFav?iconBtn(favOn?'Back to your columns':'Favorites',Icons.heart(20,favOn),onFav,favOn,false,favOn?FAV_PINK:undefined):null,
      onExitFs?iconBtn('Exit full screen',FS_EXIT(19),onExitFs):null,
      onFs?iconBtn(fsOn?'Show the bars':'Hide the bars',fsOn?FS_EXIT(19):FS_ENTER(19),onFs,fsOn):null,
      iconBtn('Column settings',Icons.gear(19),()=>onMenu(col))),
      topRow||null),
    h('div',{ref:scRef,onScroll,className:'fdscroll',style:{flex:1,minHeight:0,overflowY:'auto',WebkitOverflowScrolling:'touch',overscrollBehavior:'contain',paddingBottom:padBottom||0}},
      /* search + filter */
      h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'8px 10px 8px 14px',borderBottom:'1px solid '+T.hair}},
        h('span',{style:{display:'flex',color:T.sub}},Icons.search(18)),
        h('input',{value:q,onChange:ev=>setQ(ev.target.value),placeholder:'Search…','aria-label':'Search '+col.title,
          style:{flex:1,minWidth:0,background:'transparent',border:'none',outline:'none',color:T.fg,fontSize:15,padding:'8px 0',fontFamily:'inherit'}}),
        q?iconBtn('Clear search',Icons.x(17),()=>setQ('')):null,
        h('div',{style:{position:'relative'}},
          iconBtn('Filter',Icons.filter(18),()=>setKindOpen(o=>!o),kind!=='all'||unreadOnly),
          kindOpen?h('div',{role:'menu',style:{position:'absolute',right:0,top:38,zIndex:5,background:T.sheet||T.card,border:'1px solid '+T.hair,borderRadius:skR(12),
            boxShadow:'0 10px 30px rgba(0,0,0,.35)',padding:5,minWidth:190}},
            [['all','All posts'],['pictures','With pictures'],['videos','Videos']].map(([v,l])=>h('button',{key:v,role:'menuitemradio','aria-checked':kind===v,
              onClick:()=>{setKind(v);setKindOpen(false)},className:'act98',
              style:{display:'flex',width:'100%',alignItems:'center',justifyContent:'space-between',gap:10,padding:'9px 10px',borderRadius:skR(8),fontSize:14,color:T.fg,
                background:kind===v?hexA(T.fg,.08):'transparent',textAlign:'left'}},l,kind===v?Icons.check(15):null)),
            h('div',{role:'separator',style:{height:1,background:T.hair,margin:'4px 6px'}}),
            h('button',{role:'menuitemcheckbox','aria-checked':unreadOnly,onClick:()=>{onCfg({unreadOnly:!unreadOnly});setKindOpen(false)},className:'act98',
              style:{display:'flex',width:'100%',alignItems:'center',gap:9,padding:'9px 10px',borderRadius:skR(8),fontSize:14,color:T.fg,
                background:unreadOnly?hexA(T.fg,.08):'transparent',textAlign:'left'}},
              h('span',{style:{display:'flex',color:unreadOnly?T.accent:T.sub}},eye(17,true)),h('span',{style:{flex:1}},'Hide read posts'),unreadOnly?Icons.check(15):null)):null)),
      /* sources */
      h('div',{className:'sx',style:{display:'flex',gap:4,overflowX:'auto',padding:'12px 8px 10px',borderBottom:'1px solid '+T.hair}},
        isAll?appKeys.map(k=>{const on=only===k,n=unreadN(k);
          return h('button',{key:k,onClick:()=>{vibrate(5);setOnly(on?null:k)},'aria-pressed':on,title:(KIND[k]||k)+(n?' · '+n+' unread':''),className:'act95',
            style:{width:66,flexShrink:0,display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.fg,opacity:only&&!on?.5:1}},
            h('span',{style:{padding:2,borderRadius:'50%',background:on?T.accent:'transparent'}},h('span',{style:{display:'block',padding:2,borderRadius:'50%',background:T.bg}},h(ColIcon,{col:{app:k},size:42}))),
            h('span',{style:{fontSize:10.5,maxWidth:64,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontWeight:on?700:500}},KIND[k]||k))}):
        col.items.map(it=>{const on=only===it.id,n=unreadN(it.id);
          return h('button',{key:it.id,onClick:()=>{vibrate(5);setOnly(on?null:it.id)},'aria-pressed':on,title:srcName(it)+(n?' · '+n+' unread':''),className:'act95',
            style:{width:66,flexShrink:0,display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.fg,opacity:only&&!on?.5:1}},
            h('span',{style:{padding:2,borderRadius:'50%',background:on?T.accent:(n?'linear-gradient(45deg,#feda75,#fa7e1e 30%,#d62976 60%,#962fbf 80%,#4f5bd5)':'transparent')}},
              h('span',{style:{display:'block',padding:2,borderRadius:'50%',background:T.bg}},h(SourcePic,{it,size:42}))),
            h('span',{style:{fontSize:10.5,maxWidth:64,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontWeight:on?700:500}},srcName(it)))})),
      /* posts */
      list.length?list.slice(0,shown).map((p,i)=>h(Fragment,{key:p.it.id+'|'+p.e.url},secHead(p,i),h(DeckCard,{T,it:p.it,e:p.e,unread:!seen[p.e.url],
          onOpen:()=>onOpen(p.it,p.e,list),onToggleRead:()=>seen[p.e.url]?onUnseen([p.e.url]):onSeen([p.e.url])})))
        :h('div',{style:{padding:'36px 22px',textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.5}},
          all.length?'Nothing matches.':(refreshing?'Loading posts…':'No posts yet. They appear here once these sources are fetched.')),
      list.length>shown?h('button',{onClick:()=>setShown(n=>n+PAGE),className:'act95',
        style:{display:'block',margin:'14px auto 22px',padding:'10px 18px',borderRadius:skR(18),background:T.card,color:T.fg,fontSize:14,fontWeight:600}},
        'Show more ('+(list.length-shown)+')'):h('div',{style:{height:24}})));
}

/* ---------- the floating bar (phones) ----------
   The Home screen's bar, icons only: Home · + · Full screen · Manage (♥ Favorites now lives in each column's header). The screen you are on gets the
   soft filled circle; + is the Home screen's quiet outlined circle and opens Add account · Bulk import · New group.
   Shared by the deck, its Favorites and its Manage page. */
function FloatBar({T,active,onHome,onFs,onManage,onAddAccount,onBulkImport,onNewGroup,items}){
  const [plusOpen,setPlusOpen]=useState(false);
  const [newGroup,setNewGroup]=useState(null); // {name, app}
  const dark=isDarkTheme(T.id),fg=T.fg;
  const B=[['home','Home',Icons.home(22),onHome],['plus'],
    ['fs','Full screen',FS_ROW(22),onFs],['manage','Manage',MANAGE_I(22),onManage]].filter(b=>b[0]==='plus'||b[3]);
  const idx=B.findIndex(b=>b[0]===active);
  const W=58;
  const bar=h('nav',{'aria-label':'My Routine',style:{position:'fixed',left:0,right:0,bottom:'calc(8px + env(safe-area-inset-bottom))',zIndex:32,display:'flex',justifyContent:'center',padding:'0 14px',pointerEvents:'none'}},
    h('div',{style:{pointerEvents:'auto',padding:6,borderRadius:skR(30),background:dark?'rgba(30,30,34,.74)':hexA(T.bg,.8),
        backdropFilter:'saturate(180%) blur(24px)',WebkitBackdropFilter:'saturate(180%) blur(24px)',border:'0.5px solid '+(dark?'rgba(255,255,255,.13)':'rgba(0,0,0,.08)'),
        boxShadow:'0 10px 34px rgba(0,0,0,'+(dark?.5:.14)+'), inset 0 0.5px 0 rgba(255,255,255,'+(dark?.08:.6)+')'}},
      h('div',{style:{position:'relative',display:'flex',width:W*B.length}},
        idx>=0?h('div',{'aria-hidden':true,className:'navpill',style:{position:'absolute',top:0,bottom:0,left:0,width:W,transform:'translateX('+(idx*W)+'px)',pointerEvents:'none'}},
          h('span',{key:idx,className:'navgoo',style:{position:'absolute',top:0,bottom:0,left:3,right:3,borderRadius:skR(23),background:dark?'rgba(255,255,255,.14)':hexA(fg,.07)}})):null,
        B.map((b,i)=>{
          if(b[0]==='plus')return h('button',{key:'plus',onClick:()=>{vibrate(10);setPlusOpen(true)},'aria-label':'Add','aria-expanded':plusOpen,className:'navplusb',
            style:{position:'relative',width:W,flexShrink:0,height:46,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub}},
            h('span',{className:'navplus',style:{width:48,height:48,margin:'-1px 0',borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',
                background:hexA(fg,dark?.16:.09),color:T.sub,boxShadow:'inset 0 0 0 1px '+hexA(fg,dark?.18:.12)+(plusOpen?', 0 0 0 3px '+hexA(fg,.08):'')}},
              h('span',{style:{display:'flex',transform:plusOpen?'rotate(135deg)':'none',transition:'transform 520ms cubic-bezier(.3,1.5,.5,1)'}},Icons.plus(22))));
          const on=i===idx;
          return h('button',{key:b[0],onClick:()=>{vibrate(6);b[3]()},'aria-label':b[1],title:b[1],'aria-current':on?'page':undefined,className:'act90',
            style:{position:'relative',width:W,flexShrink:0,height:46,display:'flex',alignItems:'center',justifyContent:'center',color:on?fg:T.sub,transition:'color 260ms'}},
            h('span',{key:on?'on':'off',className:on?'tabpop':undefined,style:{display:'flex'}},b[2]));
        }))));
  const plusEl=plusOpen?h(Sheet,{portal:true,T,title:'Add',onClose:()=>setPlusOpen(false),z:90},
    h(ARow,{T,icon:Icons.plus(21),label:'Add account',sub:'YouTube, Instagram, X, Telegram and more · pick its group',onClick:()=>{setPlusOpen(false);onAddAccount&&onAddAccount()}}),
    h(ARow,{T,icon:Icons.download(21),label:'Bulk import',sub:'Paste many links or @handles at once',onClick:()=>{setPlusOpen(false);onBulkImport&&onBulkImport()}}),
    h(ARow,{T,icon:Icons.folder(21),label:'New group',sub:'A group becomes a column',onClick:()=>{setPlusOpen(false);setNewGroup({name:'',app:'youtube'})}})):null;
  const gApps=[...new Set(['youtube'].concat((items||[]).map(it=>srcOf(it))))].filter(k=>k!=='web');
  const newGroupEl=newGroup?h(Sheet,{portal:true,T,title:'New group',onClose:()=>setNewGroup(null),z:90},
    h('div',{style:{padding:'4px 18px 18px'}},
      h('input',{value:newGroup.name,autoFocus:true,onChange:e=>setNewGroup({...newGroup,name:e.target.value}),placeholder:'Group name (e.g. Tech News)',autoCapitalize:'words',
        style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:12}}),
      h('div',{style:{fontSize:12,fontWeight:700,color:T.sub,margin:'0 2px 6px',textTransform:'uppercase',letterSpacing:'.03em'}},'For accounts from'),
      h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',marginBottom:14}},gApps.map(k=>{const on=newGroup.app===k;
        return h('button',{key:k,onClick:()=>setNewGroup({...newGroup,app:k}),className:'act95',style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'7px 12px',borderRadius:skR(16),fontSize:13,fontWeight:650,
          background:on?T.fg:T.card,color:on?T.bg:T.fg}},(SRC_ICON[k]||SRC_ICON.web)(14),KIND[k]||k)})),
      h('button',{disabled:!newGroup.name.trim(),onClick:()=>{onNewGroup&&onNewGroup(newGroup.name.trim(),newGroup.app);setNewGroup(null)},className:'act96',
        style:{width:'100%',padding:13,borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:650,opacity:newGroup.name.trim()?1:.45}},'Create group'))):null;
  return h(Fragment,null,bar,plusEl,newGroupEl);
}

/* ---------- the deck ---------- */
function FeedDeckView({T,S,items,groups,feeds,seen,refreshing,statusText,onRefresh,onOpen,onSeen,onUnseen,onSetting,onHome,onManage,onSettings,onExit,onFavorites,favN,onAddAccount,onBulkImport,onNewGroup,isSaved,onSave,onArticle,articleUrl,
  favItems,favPaper,favManage,favEmpty,favTrend,onBars}){
  const wide=useWide();
  /* app bar mode (phones, onBars given): the app's bottom bar stays on My Routine; groups are a chip row on top;
     ⛶ hides the bars until tapped again, and scrolling down tucks them away for a moment */
  const appBar=!!onBars&&!wide;
  const cfg=(S&&S.feedDeck)||{};
  const allCols=useMemo(()=>buildColumns(items,groups),[items,groups]);
  /* your order (Move left / right), new columns at the end; hidden ones left out */
  const order=Array.isArray(cfg.order)?cfg.order:[];
  const hidden=new Set(Array.isArray(cfg.hidden)?cfg.hidden:[]);
  const pos=id=>{const i=order.indexOf(id);return i>=0?i:id==='all'?-1:1e4};
  const sorted=allCols.slice().sort((a,b)=>pos(a.id)-pos(b.id));
  const cols=sorted.filter(c=>!hidden.has(c.id));
  const colCfg=id=>((cfg.cols||{})[id])||{};
  const setCfg=patch=>onSetting&&onSetting({feedDeck:Object.assign({},cfg,patch)});
  const setColCfg=(id,patch)=>setCfg({cols:Object.assign({},cfg.cols||{},{[id]:Object.assign({},colCfg(id),patch)})});
  const [act,setActS]=useState(()=>{try{return localStorage.getItem('insta_fd_col')||''}catch(e){return''}});
  const setAct=id=>{setActS(id);try{localStorage.setItem('insta_fd_col',id)}catch(e){}};
  const active=cols.some(c=>c.id===act)?act:(cols[0]?cols[0].id:'');
  /* phones: My Routine opens on All with a floating bar (Home · + · ⛶ Full screen · Manage) and no column row; ♥ Favorites is in the column header.
     Full screen hides the floating bar and brings back the column row; ⤢ in the header (next to Home) leaves it */
  /* where My Routine opens (Settings → My Routine → Opens on): All in full screen (default), All with the floating bar,
     Favorites › Posts or Newspaper, or where you left it. Coming back from the deck's Manage page always returns where you were. */
  const [openOn]=useState(()=>{let back=false;try{back=sessionStorage.getItem('insta_fd_back')==='1';sessionStorage.removeItem('insta_fd_back')}catch(e){}
    const o=(S&&S.rtOpensOn)||'fs';return back||o==='last'?'':o});
  const [fs,setFsS]=useState(()=>{if(onBars)return false;if(openOn)return openOn==='fs';try{return localStorage.getItem('insta_fd_fs')==='1'}catch(e){return false}});
  const setFs=v=>{vibrate(6);setFsS(v);if(!onBars)try{localStorage.setItem('insta_fd_fs',v?'1':'0')}catch(e){}};
  const [tucked,setTucked]=useState(false);
  useEffect(()=>{if(onBars)onBars(appBar&&(fs||tucked))},[fs,tucked,appBar]);
  useEffect(()=>()=>{onBars&&onBars(false)},[]);
  /* the app bar's Routine button, tapped on My Routine, leaves Favorites for your columns */
  useEffect(()=>{if(!onBars)return;const f=()=>{setFavS(false);try{localStorage.setItem('insta_fd_fav','0')}catch(e){}};window.addEventListener('insta-routine-tab',f);return()=>window.removeEventListener('insta-routine-tab',f)},[]);
  useEffect(()=>{if((!fs||openOn==='fs')&&allCols.some(c=>c.id==='all')&&!hidden.has('all'))setActS('all')},[]); // opens on All
  /* ♥ Favorites lives inside the deck: Posts (a FeedDeck column of your favorite accounts) · Newspaper · Manage, same bar */
  const hasFav=!!(favPaper||favManage||favItems);
  const [fav,setFavS]=useState(()=>{if(openOn)return hasFav&&/^fav/.test(openOn);try{return hasFav&&localStorage.getItem('insta_fd_fav')==='1'}catch(e){return false}});
  const setFav=v=>{setFavS(v);try{localStorage.setItem('insta_fd_fav',v?'1':'0')}catch(e){}};
  const [favTab,setFavTabS]=useState(()=>{if(openOn==='favPosts')return'posts';if(openOn==='favPaper')return'paper';try{const v=localStorage.getItem('insta_fd_favtab');return['posts','trend','paper','manage'].includes(v)?v:'posts'}catch(e){return'posts'}});
  const setFavTab=v=>{setFavTabS(v);try{localStorage.setItem('insta_fd_favtab',v)}catch(e){}};
  const favCol=useMemo(()=>({id:'fav',title:'Favorites',app:'fav',items:favItems||[]}),[favItems]);
  const [menu,setMenu]=useState(null);
  const [hiddenSheet,setHiddenSheet]=useState(false);
  const deckRef=useRef(null);
  const jump=id=>{vibrate(5);setAct(id);
    if(wide&&deckRef.current){const el=deckRef.current.querySelector('[data-col="'+CSS.escape(id)+'"]');if(el)deckRef.current.scrollTo({left:el.offsetLeft-8,behavior:'smooth'})}};
  const move=(id,d)=>{const ids=sorted.map(c=>c.id),i=ids.indexOf(id),j=i+d;if(i<0||j<0||j>=ids.length)return;
    ids.splice(j,0,ids.splice(i,1)[0]);setCfg({order:ids})};
  const unreadOf=c=>{let n=0;for(const it of c.items)for(const e of(((feeds[it.id]||{}).entries)||[]))if(e&&e.url&&!seen[e.url])n++;return n};
  const markAll=c=>{const u=[];for(const it of c.items)for(const e of(((feeds[it.id]||{}).entries)||[]))if(e&&e.url&&!seen[e.url])u.push(e.url);onSeen(u)};
  /* Opening a post stays inside this app: YouTube, Instagram, X and Telegram posts play in the same in-app viewer
     the default Feed uses (their own embed players, sandboxed so they can't jump to the app), swiping through the
     column; any other link opens in the app's own browser. "Open in app" is still there, in ⋯, when you want it. */
  const [viewer,setViewer]=useState(null);   // {posts,start}
  const [about,setAbout]=useState(null);     // {p,k:'about'|'caption'}
  const inApp=(it,e)=>{if(window.instaOpenInApp)window.instaOpenInApp(e.url);else onOpen(it,e)};
  const open=(it,e,list)=>{onSeen([e.url]);
    const R=window.InstaRoutine;
    if(EMBED[srcOf(it)]&&R&&R.Reels){
      const ps=(list||[{it,e}]).filter(p=>EMBED[srcOf(p.it)]);
      let i=ps.findIndex(p=>p.e.url===e.url&&p.it.id===it.id);if(i<0){ps.unshift({it,e});i=0}
      const from=Math.max(0,i-30),win=ps.slice(from,from+120).map(p=>({it:p.it,e:Object.assign({},p.e,{thumb:entryThumb(p.e)}),isNew:!seen[p.e.url]}));
      setViewer({posts:win,start:i-from});return}
    inApp(it,e)};
  const viewerAct=(k,p)=>{if(k==='share')shareText(srcName(p.it),'',p.e.url);else if(k==='open')inApp(p.it,p.e);else setAbout({k,p})};

  /* phones: swipe sideways on a column to go to the next / previous one */
  const sw=useRef(null);
  const swipe=wide?{}:{
    onTouchStart:ev=>{const t=ev.touches[0];const inRow=ev.target&&ev.target.closest&&ev.target.closest('.sx,input');sw.current=inRow?null:{x:t.clientX,y:t.clientY}},
    onTouchEnd:ev=>{const s=sw.current;sw.current=null;if(!s)return;const t=ev.changedTouches[0];const dx=t.clientX-s.x,dy=t.clientY-s.y;
      if(Math.abs(dx)<80||Math.abs(dx)<Math.abs(dy)*1.8)return;const i=cols.findIndex(c=>c.id===active),n=i+(dx<0?1:-1);if(n>=0&&n<cols.length)jump(cols[n].id)}};

  const railBtn=(key,label,icon,fn,on,badge)=>h('button',{key,onClick:fn,'aria-label':label,title:label,'aria-current':on?'true':undefined,className:'act95',
    style:{position:'relative',display:'flex',flexDirection:'column',alignItems:'center',gap:5,width:wide?70:64,flexShrink:0,padding:wide?'8px 0':'6px 0 4px',color:on?T.accent:T.fg}},
    icon,h('span',{style:{fontSize:10.5,fontWeight:on?700:500,maxWidth:wide?66:60,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label),
    badge?h('span',{style:{position:'absolute',top:wide?4:2,right:wide?10:8,minWidth:16,height:16,padding:'0 4px',borderRadius:skR(8),background:'#3ddc97',color:'#04140c',fontSize:9.5,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center'}},badge>99?'99+':badge):null,
    !wide&&on?h('span',{style:{position:'absolute',left:14,right:14,bottom:-4,height:2.5,borderRadius:2,background:T.accent}}):null);
  const colBtn=c=>railBtn(c.id,c.title,h(ColIcon,{col:c,size:wide?42:30}),()=>{setFav(false);jump(c.id)},!fav&&c.id===active,unreadOf(c));
  const round=(icon)=>h('span',{style:{width:wide?42:30,height:wide?42:30,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',background:hexA(T.fg,.08)}},icon);
  /* ♥ Favorites: first in the bottom row (and the rail); opens Favorites · Posts / Newspaper / Manage */
  const favBtn=hasFav||onFavorites?railBtn('_fav','Favorites',h('span',{style:{width:wide?42:30,height:wide?42:30,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',background:'#e0245e',color:'#fff'}},Icons.heart(wide?20:16,true)),()=>{vibrate(5);if(hasFav)setFav(!fav);else onFavorites()},fav,favN||0):null;
  const tools=[
    railBtn('_add','Accounts',round(Icons.plus(wide?20:16)),onManage),
    railBtn('_set','Settings',round(Icons.gear(wide?20:16)),onSettings)];

  /* ♥ in each column's header (phones): opens Favorites, and taps back to the column you were on */
  const toggleFav=()=>{vibrate(5);if(hasFav)setFav(!fav);else onFavorites()};
  const favHeader=!wide&&!appBar&&(hasFav||onFavorites);
  /* app bar mode: ♥ Favorites · All · your groups, as chips under the header */
  const chipBtn=(k,label,on,fn,icon)=>h('button',{key:k,onClick:()=>{if(!on){vibrate(5);fn()}},'aria-pressed':on,className:'act95',
    style:{flexShrink:0,display:'flex',alignItems:'center',gap:5,height:34,padding:'0 13px',borderRadius:skR(17),fontSize:13.5,fontWeight:650,whiteSpace:'nowrap',
      background:on?T.fg:hexA(T.fg,.08),color:on?T.bg:T.fg}},icon||null,label);
  const chips=appBar&&!fs?h('div',{className:'sx',style:{display:'flex',gap:7,overflowX:'auto',padding:'0 12px 10px',borderBottom:'1px solid '+T.hair}},
    hasFav||onFavorites?chipBtn('_fav','Favorites',fav,()=>{if(hasFav)setFav(true);else onFavorites()},h('span',{style:{display:'flex',color:fav?FAV_PINK:FAV_PINK}},Icons.heart(13,true))):null,
    cols.map(c=>chipBtn(c.id,c.title,!fav&&c.id===active,()=>{setFav(false);jump(c.id)}))):null;
  const floatBar=h(FloatBar,{T,active:'',onHome:fav?()=>setFav(false):onHome,
    onFs:()=>{setFav(false);setFs(true)},onManage,onAddAccount,onBulkImport,onNewGroup,items});
  const column=(c,fill)=>h('div',{key:c.id,'data-col':c.id,style:{height:'100%',flexShrink:0,display:'flex',borderRadius:skR(wide?10:0),overflow:'hidden',
      width:fill?'100%':undefined,minWidth:0,
      border:wide?'1px solid '+T.hair:'none'},onClick:()=>{if(wide&&active!==c.id)setAct(c.id)}},
    h(DeckColumn,{T,col:c,feeds,seen,cfg:colCfg(c.id),refreshing,onRefresh,onOpen:open,onSeen,onUnseen,
      onCfg:p=>setColCfg(c.id,p),onFav:favHeader?toggleFav:null,favOn:fav,onMenu:setMenu,
      topRow:appBar&&fill&&c.id!=='fav'?chips:null, /* Favorites shows the chips above its tabs instead */onFs:appBar&&fill?()=>setFs(!fs):null,fsOn:fs,onScrollHide:appBar&&fill&&!fs?setTucked:null,width:Math.min(COL_W,(typeof window!=='undefined'?window.innerWidth:COL_W)-100),fill,onHome:!wide&&!appBar&&fill&&fs?onHome:null,onExitFs:!wide&&!appBar&&fill&&fs?()=>setFs(false):null,padBottom:!wide&&fill&&!fs?'calc(96px + env(safe-area-inset-bottom))':0}));

  const empty=h('div',{style:{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:14,padding:30,textAlign:'center',color:T.sub}},
    h('div',{style:{fontSize:17,fontWeight:700,color:T.fg}},allCols.length?'Every column is hidden':'No sources yet'),
    h('div',{style:{fontSize:14,lineHeight:1.5,maxWidth:320}},allCols.length?'Bring one back to see its posts.':'Add YouTube channels, Instagram or X accounts and more; each group becomes a column.'),
    h('button',{onClick:allCols.length?()=>setHiddenSheet(true):onManage,className:'act95',style:{padding:'11px 20px',borderRadius:skR(20),background:T.fg,color:T.bg,fontWeight:650,fontSize:14.5}},
      allCols.length?'Show hidden columns':'Add sources'));

  const cur=cols.find(c=>c.id===active);
  const RT=window.InstaRoutineTabs;
  const FTABS=[['posts','Posts']].concat(favTrend?[['trend','Trending']]:[],[['paper','Newspaper'],['manage','Manage']]);
  const favPadB=!wide&&!fs?'calc(96px + env(safe-area-inset-bottom))':'calc(16px + env(safe-area-inset-bottom))';
  const favPane=fav?h('div',{style:{flex:1,minWidth:0,minHeight:0,display:'flex',flexDirection:'column',background:T.bgIn,borderRadius:skR(wide?10:0),overflow:'hidden'}},
    appBar&&chips&&favTab!=='trend'?h('div',{style:{paddingTop:10}},chips):null, /* Trending has its own group chips: one row, not two */
    RT&&RT.RoutineTabBar?h(RT.RoutineTabBar,{T,tabs:FTABS,active:favTab,onTab:setFavTab,even:true,
      trail:favHeader&&(favTab!=='posts'||!favCol.items.length)?h('button',{onClick:toggleFav,'aria-label':'Back to your columns',title:'Back to your columns',className:'act90',
        style:{width:34,height:34,borderRadius:skR(17),flexShrink:0,alignSelf:'center',display:'flex',alignItems:'center',justifyContent:'center',color:FAV_PINK}},Icons.heart(20,true)):null}):
      h('div',{style:{display:'flex'}},FTABS.map(([k,l])=>h('button',{key:k,onClick:()=>setFavTab(k),style:{flex:1,padding:'12px 0',fontWeight:700,color:favTab===k?T.fg:T.sub}},l))),
    h('div',{key:'fav-'+favTab,style:{flex:1,minHeight:0,position:'relative',display:'flex'}},
      favTab==='paper'&&favPaper?favPaper('6px',favPadB):
      favTab==='manage'&&favManage?favManage('6px',favPadB):
      favTab==='trend'&&favTrend?favTrend('6px',favPadB):
      favCol.items.length?column(favCol,true):
      h('div',{className:'fdscroll',style:{flex:1,overflowY:'auto',paddingBottom:favPadB}},
        h('div',{style:{padding:'26px 22px 16px',textAlign:'center'}},
          h('div',{style:{fontSize:20,fontWeight:800,marginBottom:6}},'Your Favorites'),
          h('div',{style:{fontSize:14,color:T.sub,lineHeight:1.5,marginBottom:12}},'Pick the accounts you never want to miss, from YouTube, Instagram, X, Telegram and more. Their posts show here, and in a daily newspaper.'),
          h('button',{onClick:()=>setFavTab('manage'),className:'act95',style:{padding:'10px 20px',borderRadius:skR(20),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:700}},'Choose accounts')),
        favEmpty||null))):null;
  const menuEl=menu&&menu.id==='fav'?h(Sheet,{portal:true,T,title:'Favorites',onClose:()=>setMenu(null),z:90},
    h(ARow,{T,icon:Icons.checkCircle(21),label:'Mark all as read',sub:unreadOf(menu)+' unread',onClick:()=>{markAll(menu);setMenu(null)}}),
    h(ARow,{T,icon:Icons.refresh(21),label:refreshing?'Refreshing…':'Refresh now',sub:statusText||'Fetch the latest from every source',onClick:()=>{onRefresh();setMenu(null)}}),
    h(ARow,{T,icon:Icons.heart(21),label:'Manage favorites',sub:'Add, reorder or remove accounts',onClick:()=>{setMenu(null);setFavTab('manage')}}))
  :menu?h(Sheet,{portal:true,T,title:menu.title,onClose:()=>setMenu(null),z:90},
    h(ARow,{T,icon:Icons.checkCircle(21),label:'Mark all as read',sub:unreadOf(menu)+' unread in this column',onClick:()=>{markAll(menu);setMenu(null)}}),
    h(ARow,{T,icon:Icons.refresh(21),label:refreshing?'Refreshing…':'Refresh now',sub:statusText||'Fetch the latest from every source',onClick:()=>{onRefresh();setMenu(null)}}),
    h(ARow,{T,icon:chevL(21),label:'Move left',onClick:()=>{move(menu.id,-1);setMenu(null)}}),
    h(ARow,{T,icon:chevR(21),label:'Move right',onClick:()=>{move(menu.id,1);setMenu(null)}}),
    h(ARow,{T,icon:eye(21,true),label:'Hide this column',sub:'Bring it back from Settings in any column',onClick:()=>{setCfg({hidden:[...hidden,menu.id]});setMenu(null)}}),
    hidden.size?h(ARow,{T,icon:eye(21),label:'Show hidden columns',sub:hidden.size+' hidden',onClick:()=>{setMenu(null);setHiddenSheet(true)}}):null,
    h(ARow,{T,icon:Icons.pencil(21),label:'Manage accounts & groups',sub:'Groups you make become columns',onClick:()=>{setMenu(null);onManage()}}),
    h(ARow,{T,icon:Icons.home(21),label:'Back to the default layout',sub:'Settings → My Routine → Layout',onClick:()=>{setMenu(null);onExit()}})):null;
  const hiddenEl=hiddenSheet?h(Sheet,{portal:true,T,title:'Hidden columns',onClose:()=>setHiddenSheet(false),z:90},
    sorted.filter(c=>hidden.has(c.id)).map(c=>h(ARow,{key:c.id,T,icon:h(ColIcon,{col:c,size:26}),label:c.title,sub:'Tap to show again',
      onClick:()=>{const n=[...hidden].filter(x=>x!==c.id);setCfg({hidden:n});if(!n.length)setHiddenSheet(false)}})),
    !hidden.size?h('div',{style:{padding:'4px 20px 16px',color:T.sub,fontSize:14}},'Nothing hidden.'):null):null;

  const shell={position:'fixed',inset:0,zIndex:30,background:wide?(isDarkTheme(T.id)?'#0b0b0d':hexA(T.fg,.06)):T.bg,color:T.fg,fontFamily:UIF,display:'flex',
    flexDirection:wide?'row':'column',paddingTop:'env(safe-area-inset-top)'};
  return h(Fragment,null,
    h('style',null,'@keyframes fdspin{to{transform:rotate(360deg)}} .fdscroll::-webkit-scrollbar{width:6px} .fdscroll::-webkit-scrollbar-thumb{background:rgba(128,128,128,.35);border-radius:3px}'),
    wide?h('div',{style:shell,'data-noswipe':'1'},
      /* rail */
      h('nav',{'aria-label':'Columns',style:{width:82,flexShrink:0,display:'flex',flexDirection:'column',alignItems:'center',padding:'10px 0 calc(10px + env(safe-area-inset-bottom))',gap:2}},
        h('button',{onClick:onHome,'aria-label':'Home',title:'Home',className:'act95',style:{width:44,height:44,borderRadius:skR(14),marginBottom:12,display:'flex',alignItems:'center',justifyContent:'center',
          background:'linear-gradient(135deg,#3ddc97,#1f9d70)',color:'#04140c',fontWeight:900,fontSize:20,fontFamily:'Georgia,serif'}},'I'),
        h('div',{className:'fdscroll',style:{flex:1,minHeight:0,overflowY:'auto',display:'flex',flexDirection:'column',alignItems:'center',gap:2,width:'100%'}},favBtn,cols.map(colBtn)),
        tools),
      /* columns */
      fav?h('div',{style:{flex:1,minWidth:0,display:'flex',padding:'8px 8px calc(8px + env(safe-area-inset-bottom)) 0'}},favPane):
      cols.length?h('div',{ref:deckRef,className:'fdscroll',style:{flex:1,minWidth:0,display:'flex',gap:8,overflowX:'auto',overflowY:'hidden',padding:'8px 8px calc(8px + env(safe-area-inset-bottom)) 0'}},
        cols.map(c=>column(c,false))):empty)
    :h('div',Object.assign({style:shell,'data-noswipe':'1'},swipe),
      h('div',{style:{flex:1,minHeight:0,display:'flex'}},fav?favPane:cur?column(cur,true):empty),
      /* full screen: the column row at the bottom */
      fs&&!appBar?h('nav',{'aria-label':'Columns',className:'sx',style:{display:'flex',alignItems:'flex-end',gap:0,overflowX:'auto',borderTop:'1px solid '+T.hair,background:T.bg,
          padding:'6px 4px calc(6px + env(safe-area-inset-bottom))',flexShrink:0}},
        cols.map(colBtn),tools):null,
      /* otherwise: the floating bar */
      !fs&&!appBar?floatBar:null),
    menuEl,hiddenEl,
    viewer&&window.InstaRoutine&&window.InstaRoutine.Reels?ReactDOM.createPortal(h(window.InstaRoutine.Reels,{T,posts:viewer.posts,start:viewer.start,
      isDone:p=>!!seen[p.e.url],onDone:p=>seen[p.e.url]?onUnseen([p.e.url]):onSeen([p.e.url]),onAction:viewerAct,onClose:()=>{if(onArticle&&articleUrl)onArticle(null);setViewer(null)},onArticle,articleUrl}),document.body):null,
    about?(()=>{const p=about.p,read=!!seen[p.e.url],saved=!!(isSaved&&isSaved(p.e.url));
      const cap=String(p.e.caption||p.e.excerpt||p.e.title||'').trim();
      return h(Sheet,{portal:true,T,title:srcName(p.it),onClose:()=>setAbout(null),z:95,maxH:'85%'},
        about.k==='caption'&&cap?h('div',{style:{padding:'0 20px 12px',fontSize:15,lineHeight:1.55,whiteSpace:'pre-wrap',wordBreak:'break-word',color:T.fg}},cap):null,
        h(ARow,{T,icon:Icons.globe(21),label:'View here',sub:'In this app’s browser',onClick:()=>{setAbout(null);inApp(p.it,p.e)}}),
        onSave?h(ARow,{T,icon:Icons.bookmark(21),label:saved?'Saved':'Save to library',onClick:()=>{setAbout(null);if(!saved)onSave(p.e,p.it)}}):null,
        h(ARow,{T,icon:Icons.checkCircle(21),label:read?'Mark as unread':'Mark as read',onClick:()=>{setAbout(null);read?onUnseen([p.e.url]):onSeen([p.e.url])}}),
        h(ARow,{T,icon:Icons.send(21),label:'Share',onClick:()=>{setAbout(null);shareText(srcName(p.it),'',p.e.url)}}),
        h(ARow,{T,icon:Icons.external(21),label:'Open in '+(KIND[srcOf(p.it)]||'browser'),sub:'Leaves this app',onClick:()=>{setAbout(null);onOpen(p.it,p.e)}}))})():null);
}

window.InstaFeedDeck={FeedDeckView,buildColumns,FloatBar};
})();
