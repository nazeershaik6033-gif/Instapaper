/* ============================== skins.js ==============================
   Interfaces you can switch between in Settings → Display & Motion → Interface.
   A skin never changes what the app can do: every screen and feature stays the same,
   only the look changes. Each skin has a light and a dark version; your theme choice
   (Light · Sepia → light, Dark · Black → dark) picks which one you see.

   How it works
   - The app builds its colour object T from THEMES (app.js) and passes T to every screen.
     InstaSkins.make() lays the skin's colours over T, so everything that reads T follows.
   - Extra tokens every skin defines (Classic keeps today's look):
       onAccent  text/icons on an accent-coloured fill
       bgFx      the full-screen backdrop (a colour, or colour + soft glows)
       bar       sticky headers and bars over that backdrop
       bgIn      in-flow fills that used the page colour (transparent over a backdrop)
       glass     true when bars and sheets are frosted (sheetFx: the see-through sheet colour)
       navBg / navBorder / navActive / navOn / navPlus / navPlusFg   the floating tab bar
   - skR(n) maps a corner radius (in Classic px) to the skin's roundness.
   - The UI font (--uif) and the headline font (--dsp) are CSS variables set per skin.
   Glass cards use a unique alpha (.101 dark, .661 light) so index.html's CSS can find them and
   add the bright glass rim without touching every card in the code.
   Hex-only tokens: bg, fg, accent and danger must stay 6-digit hex (hexA() mixes them). */
(function(){
const SYS="-apple-system,BlinkMacSystemFont,'SF Pro Text',system-ui,sans-serif";
const SYS_DSP="-apple-system,BlinkMacSystemFont,'SF Pro Display',system-ui,sans-serif";

const SKINS={
  classic:{id:'classic',label:'Classic',blurb:'The look you know: clean, white, serif headlines.',
    preview:['#ffffff','#f4f4f6','#1c1c1e','#3478c6'],
    radius:n=>n},
  glass:{id:'glass',label:'Liquid Glass',blurb:'Frosted cards and a floating glass bar over soft colour.',
    preview:['#120f2e','rgba(255,255,255,.16)','#ffffff','#7fd3ff'],
    uif:SYS,dsp:SYS_DSP,dspWeight:800,
    radius:n=>n<6||n>=99?n:Math.min(32,Math.round(n*1.4)),
    light:{bg:'#eef0fa',fg:'#15172c',sub:'#5f6480',meta:'#4b5070',hair:'rgba(21,23,44,.09)',
      card:'rgba(255,255,255,.661)',search:'rgba(255,255,255,.72)',sheet:'#f6f7fd',overlay:'rgba(21,23,44,.34)',
      menuBg:'#ffffff',menuFg:'#15172c',menuHair:'rgba(21,23,44,.08)',accent:'#4257f5',onAccent:'#ffffff',danger:'#e5484d',
      hl:'rgba(255,214,70,.45)',thumbBg:'rgba(21,23,44,.06)',statusbar:'#eef0fa',swatch:'#eef0fa',
      bgFx:'radial-gradient(70% 42% at 0% 0%,rgba(124,132,255,.42),transparent 72%),radial-gradient(60% 40% at 100% 34%,rgba(255,128,180,.30),transparent 72%),radial-gradient(70% 42% at 12% 100%,rgba(70,214,224,.30),transparent 72%),#eef0fa',
      bar:'rgba(238,240,250,.72)',bgIn:'transparent',glass:true,sheetFx:'rgba(246,247,253,.84)',menuFx:'rgba(255,255,255,.80)',
      navBg:'rgba(255,255,255,.62)',navBorder:'rgba(255,255,255,.8)',navActive:'rgba(21,23,44,.08)'},
    dark:{bg:'#120f2e',fg:'#ffffff',sub:'#a9a5cf',meta:'#cbc8e6',hair:'rgba(255,255,255,.13)',
      card:'rgba(255,255,255,.101)',search:'rgba(255,255,255,.12)',sheet:'#1c1842',overlay:'rgba(6,4,22,.55)',
      menuBg:'#241f52',menuFg:'#ffffff',menuHair:'rgba(255,255,255,.12)',accent:'#7fd3ff',onAccent:'#0b1030',danger:'#ff6b81',
      hl:'rgba(255,214,70,.32)',thumbBg:'rgba(255,255,255,.07)',statusbar:'#120f2e',swatch:'#120f2e',
      bgFx:'radial-gradient(75% 45% at 0% 0%,rgba(108,72,255,.70),transparent 72%),radial-gradient(65% 42% at 100% 36%,rgba(255,79,139,.42),transparent 72%),radial-gradient(75% 45% at 8% 100%,rgba(18,181,201,.42),transparent 72%),#120f2e',
      bar:'rgba(18,15,46,.62)',bgIn:'transparent',glass:true,sheetFx:'rgba(30,26,70,.80)',menuFx:'rgba(40,34,90,.80)',
      navBg:'rgba(255,255,255,.12)',navBorder:'rgba(255,255,255,.24)',navActive:'rgba(255,255,255,.16)'},
    black:{bg:'#000000',statusbar:'#000000',swatch:'#000000',sheet:'#14122b',
      bgFx:'radial-gradient(75% 45% at 0% 0%,rgba(108,72,255,.45),transparent 72%),radial-gradient(65% 42% at 100% 36%,rgba(255,79,139,.26),transparent 72%),radial-gradient(75% 45% at 8% 100%,rgba(18,181,201,.26),transparent 72%),#000000',
      bar:'rgba(0,0,0,.6)',sheetFx:'rgba(20,18,43,.84)'}}
};
SKINS.bento={id:'bento',label:'Dark Bento',blurb:'Bold tiles, big numbers and a lime accent.',
  preview:['#0a0b0a','#151715','#f2f5ef','#b6f55a'],
  uif:"'Inter',"+SYS,dsp:"'Space Grotesk','Inter',"+SYS,
  radius:n=>n<6||n>=99?n:Math.min(28,Math.round(n*1.25)),
  /* tiles are found by their colour (#151715 dark, #fffffe light) so index.html can give each a hairline edge */
  dark:{bg:'#0a0b0a',fg:'#f2f5ef',sub:'#8d948a',meta:'#b0b7ac',hair:'#232723',
    card:'#151715',search:'#151715',sheet:'#121412',overlay:'rgba(0,0,0,.62)',
    menuBg:'#1a1d1a',menuFg:'#f2f5ef',menuHair:'#2a2f2a',accent:'#b6f55a',onAccent:'#0a0b0a',danger:'#ff6b5c',
    hl:'rgba(182,245,90,.28)',thumbBg:'#1d201d',statusbar:'#0a0b0a',swatch:'#0a0b0a',
    bar:'#0a0b0a',
    navBg:'rgba(21,23,21,.92)',navBorder:'#2a2f2a',navActive:'rgba(182,245,90,.16)',navOn:'#b6f55a',navPlus:'#b6f55a',navPlusFg:'#0a0b0a'},
  light:{bg:'#f2f3ee',fg:'#0f110e',sub:'#666d62',meta:'#4b5248',hair:'#e0e3d9',
    card:'#fffffe',search:'#fffffe',sheet:'#ffffff',overlay:'rgba(15,17,14,.35)',
    menuBg:'#ffffff',menuFg:'#0f110e',menuHair:'#e6e8df',accent:'#4d7c0f',onAccent:'#ffffff',danger:'#d4372c',
    hl:'rgba(182,245,90,.55)',thumbBg:'#e8eae3',statusbar:'#f2f3ee',swatch:'#f2f3ee',
    bar:'#f2f3ee',
    navBg:'rgba(255,255,254,.94)',navBorder:'#e0e3d9',navActive:'#b6f55a',navOn:'#0f110e',navPlus:'#0f110e',navPlusFg:'#b6f55a'},
  black:{bg:'#000000',statusbar:'#000000',swatch:'#000000',bar:'#000000'}};
SKINS.editorial={id:'editorial',label:'Editorial',blurb:'Cream paper, serif headlines, a red accent.',
  preview:['#f6f1e7','#efe7d8','#1a1714','#c8371e'],
  uif:"'Inter',"+SYS,dsp:"'Newsreader','Playfair Display',Georgia,serif",
  /* sharp, printed corners; circles drawn as '50%' stay round */
  radius:n=>n<6||n>=99?n:Math.max(2,Math.round(n*0.33)),
  /* cards are found by their colour (#efe7d8 day, #1d1a15 night) so index.html can give each a hairline rule */
  light:{bg:'#f6f1e7',fg:'#1a1714',sub:'#6b6256',meta:'#4a433a',hair:'#d8cfbd',
    card:'#efe7d8',search:'#ece4d4',sheet:'#f9f5ee',overlay:'rgba(26,23,20,.4)',
    menuBg:'#fbf8f2',menuFg:'#1a1714',menuHair:'#e2d9c7',accent:'#c8371e',onAccent:'#fff8ee',danger:'#b42318',
    hl:'rgba(245,215,110,.6)',thumbBg:'#e7dfcf',statusbar:'#f6f1e7',swatch:'#f6f1e7',
    navBg:'rgba(246,241,231,.95)',navBorder:'#1a1714',navActive:'rgba(26,23,20,.08)',navOn:'#1a1714',navPlus:'#c8371e',navPlusFg:'#fff8ee'},
  dark:{bg:'#15130f',fg:'#ece4d6',sub:'#9c9282',meta:'#c2b8a6',hair:'#2e2a23',
    card:'#1d1a15',search:'#221e18',sheet:'#1b1814',overlay:'rgba(0,0,0,.6)',
    menuBg:'#24201a',menuFg:'#ece4d6',menuHair:'#332e26',accent:'#e5654a',onAccent:'#15130f',danger:'#ff7a66',
    hl:'rgba(245,215,110,.3)',thumbBg:'#26221b',statusbar:'#15130f',swatch:'#15130f',
    navBg:'rgba(21,19,15,.95)',navBorder:'#3a342b',navActive:'rgba(236,228,214,.1)',navOn:'#ece4d6',navPlus:'#e5654a',navPlusFg:'#15130f'},
  black:{bg:'#000000',statusbar:'#000000',swatch:'#000000'}};
SKINS.pastel={id:'pastel',label:'Soft Pastel',blurb:'Airy, rounded and calm, with soft lavender and mint.',
  preview:['#fbfaf8','#f4f2fd','#22212b','#6c5ce7'],
  uif:"'Plus Jakarta Sans',"+SYS,dsp:"'Plus Jakarta Sans',"+SYS,
  radius:n=>n<6||n>=99?n:Math.min(32,Math.round(n*1.5)),
  /* cards are found by their colour (#f4f2fd light, #211f2d dark) so index.html can float each on a soft shadow */
  light:{bg:'#fbfaf8',fg:'#22212b',sub:'#6d6b7a',meta:'#4f4d5c',hair:'#ecebf1',
    card:'#f4f2fd',search:'#f1eff5',sheet:'#ffffff',overlay:'rgba(34,33,43,.32)',
    menuBg:'#ffffff',menuFg:'#22212b',menuHair:'#efedf3',accent:'#6c5ce7',onAccent:'#ffffff',danger:'#d93a5f',
    hl:'rgba(255,214,120,.55)',thumbBg:'#eeebf7',statusbar:'#fbfaf8',swatch:'#fbfaf8',
    bgFx:'radial-gradient(70% 32% at 100% 0%,rgba(225,219,255,.9),transparent 72%),radial-gradient(70% 32% at 0% 100%,rgba(214,242,228,.85),transparent 72%),#fbfaf8',
    bgIn:'transparent',
    navBg:'rgba(255,255,255,.96)',navBorder:'rgba(34,33,43,.06)',navActive:'#ede9ff',navOn:'#6c5ce7',navPlus:'#6c5ce7',navPlusFg:'#ffffff'},
  dark:{bg:'#17161f',fg:'#efeef6',sub:'#9a98ab',meta:'#c4c2d4',hair:'#2a2936',
    card:'#211f2d',search:'#25233a',sheet:'#1d1b28',overlay:'rgba(0,0,0,.55)',
    menuBg:'#262435',menuFg:'#efeef6',menuHair:'#33313f',accent:'#a99cff',onAccent:'#17161f',danger:'#ff7a95',
    hl:'rgba(255,214,120,.3)',thumbBg:'#26243a',statusbar:'#17161f',swatch:'#17161f',
    bgFx:'radial-gradient(70% 32% at 100% 0%,rgba(108,92,231,.26),transparent 72%),radial-gradient(70% 32% at 0% 100%,rgba(47,138,99,.18),transparent 72%),#17161f',
    bgIn:'transparent',
    navBg:'rgba(33,31,45,.96)',navBorder:'rgba(255,255,255,.07)',navActive:'rgba(169,156,255,.18)',navOn:'#a99cff',navPlus:'#a99cff',navPlusFg:'#17161f'},
  black:{bg:'#000000',statusbar:'#000000',swatch:'#000000',bar:'#000000',
    bgFx:'radial-gradient(70% 32% at 100% 0%,rgba(108,92,231,.2),transparent 72%),#000000'}};
const ORDER=['classic','glass','bento','editorial','pastel'];

let cur=SKINS.classic;
/* corner radius in the current skin (n is the Classic value in px) */
window.skR=n=>typeof n==='number'?cur.radius(n):n;

const isDark=id=>id==='dark'||id==='black';
/* T0: the theme from THEMES; S: settings. Returns T with the skin laid over it. */
function make(T0,S,preview){
  const sk=SKINS[S&&S.skin]||SKINS.classic;
  if(!preview)cur=sk; /* a preview (the Interface picker) doesn't change the live roundness */
  const base={skin:sk.id,onAccent:'#ffffff',bgFx:T0.bg,bar:T0.bg,bgIn:T0.bg,glass:false,navBg:null,navBorder:null,navActive:null,navOn:null,navPlus:null,navPlusFg:null};
  if(sk.id==='classic')return Object.assign({},T0,base);
  const pal=sk[isDark(T0.id)?'dark':'light']||{};
  const extra=T0.id==='black'&&sk.black?sk.black:null;
  const T=Object.assign({},T0,base,pal,extra,{id:T0.id,label:T0.label,skin:sk.id});
  /* backdrop, bars and in-flow fills default to the skin's own page colour */
  const own=Object.assign({},pal,extra);
  ['bgFx','bar','bgIn'].forEach(k=>{if(own[k]==null)T[k]=T.bg});
  return T;
}
/* the frosted look for bars and sheets, as style props (empty in skins without glass) */
const frost=T=>T&&T.glass?{backdropFilter:'saturate(180%) blur(24px)',WebkitBackdropFilter:'saturate(180%) blur(24px)'}:{};
/* page-level: fonts, a class for CSS, and the colour behind the app */
function applyDoc(S,T){
  const r=document.documentElement,sk=SKINS[S&&S.skin]||SKINS.classic;
  Object.keys(SKINS).forEach(k=>r.classList.remove('skin-'+k));r.classList.add('skin-'+sk.id);
  if(sk.dsp)r.style.setProperty('--dsp',sk.dsp);else r.style.removeProperty('--dsp');
  if(sk.dspWeight)r.style.setProperty('--dspw',String(sk.dspWeight));else r.style.removeProperty('--dspw');
}
/* the UI font: your Display & Motion pick wins; otherwise the skin's own */
const uiFontFor=(S,fallback)=>{const sk=SKINS[S&&S.skin]||SKINS.classic;return S&&S.uiFont?fallback:(sk.uif||fallback)};

window.InstaSkins={SKINS,ORDER,make,frost,applyDoc,uiFontFor,isDark};
})();
