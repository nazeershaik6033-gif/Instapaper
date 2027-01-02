/* Evolve — premium reading app (PWA)
   All premium features unlocked, free forever. */
'use strict';
const {Fragment,useState,useEffect,useMemo,useRef,useCallback,useDeferredValue,createElement:ce}=React;
const h=(t,p,...c)=>ce(t,p,...c);

/* ============================== constants ============================== */
const STORE_KEY='instapaper_v1';
const APP_VERSION='1.4.0';
/* True when running inside the Naz Trades journal (embedded in an iframe).
   In that case the header shows a Back arrow that returns to the journal. */
const EMBEDDED=(()=>{try{return window.self!==window.parent}catch(e){return true}})();
const exitToHost=()=>{try{window.parent.postMessage({type:'arthveda-reader-back'},'*')}catch(e){}};

const THEMES={
  light:{id:'light',label:'Light',bg:'#ffffff',fg:'#1c1c1e',sub:'#9a9aa0',meta:'#76767c',hair:'#e8e8ec',card:'#f4f4f6',search:'#efeff1',sheet:'#ffffff',overlay:'rgba(0,0,0,.42)',menuBg:'#ffffff',menuFg:'#1c1c1e',menuHair:'#ececef',accent:'#3478c6',danger:'#d0342c',hl:'rgba(255,222,60,.5)',thumbBg:'#ececee',statusbar:'#ffffff',swatch:'#ffffff'},
  sepia:{id:'sepia',label:'Sepia',bg:'#f9f2e4',fg:'#39322a',sub:'#9d927c',meta:'#7e7361',hair:'#e9e0cc',card:'#f1e8d5',search:'#efe6d2',sheet:'#f9f2e4',overlay:'rgba(40,30,10,.42)',menuBg:'#f7efe0',menuFg:'#39322a',menuHair:'#e6dcc6',accent:'#9a6a31',danger:'#c04a3a',hl:'rgba(255,210,80,.5)',thumbBg:'#ece2cc',statusbar:'#f9f2e4',swatch:'#f9f2e4'},
  dark:{id:'dark',label:'Dark',bg:'#1c1c1e',fg:'#dededf',sub:'#7c7c82',meta:'#98989e',hair:'#2d2d30',card:'#26262a',search:'#2a2a2e',sheet:'#222226',overlay:'rgba(0,0,0,.55)',menuBg:'#2c2c30',menuFg:'#ededee',menuHair:'#3a3a3f',accent:'#7fb3e8',danger:'#e06a5e',hl:'rgba(255,214,70,.32)',thumbBg:'#2e2e33',statusbar:'#1c1c1e',swatch:'#1c1c1e'},
  black:{id:'black',label:'Black',bg:'#000000',fg:'#cfcfd1',sub:'#6e6e74',meta:'#8c8c92',hair:'#1d1d20',card:'#121215',search:'#1a1a1e',sheet:'#101013',overlay:'rgba(0,0,0,.62)',menuBg:'#1c1c20',menuFg:'#e6e6e8',menuHair:'#2c2c31',accent:'#7fb3e8',danger:'#e06a5e',hl:'rgba(255,214,70,.3)',thumbBg:'#17171b',statusbar:'#000000',swatch:'#000000'}
};
const isDarkTheme=t=>t==='dark'||t==='black';

const FONTS=[
  {id:'Lora',label:'Lora',css:"'Lora',Georgia,serif"},
  {id:'Georgia',label:'Georgia',css:"Georgia,'Times New Roman',serif"},
  {id:'Merriweather',label:'Merriweather',css:"'Merriweather',Georgia,serif"},
  {id:'PT Serif',label:'PT Serif',css:"'PT Serif',Georgia,serif"},
  {id:'Literata',label:'Literata',css:"'Literata',Georgia,serif"},
  {id:'Inter',label:'Inter',css:"'Inter',-apple-system,system-ui,sans-serif"},
  {id:'System',label:'San Francisco',css:"-apple-system,BlinkMacSystemFont,'SF Pro Text',system-ui,sans-serif"}
];
/* Indic fallbacks keep Telugu / Hindi text rendering beautifully in every font */
const INDIC_FALLBACK=",'Noto Serif Telugu','Noto Serif Devanagari'";
const fontCss=id=>{const f=FONTS.find(f=>f.id===id);return(f?f.css:FONTS[0].css)+INDIC_FALLBACK};
/* headlines follow the interface (skins.js sets --dsp); Classic keeps Playfair */
const WORDMARK="var(--dsp,'Playfair Display','Lora',Georgia,serif)";
/* the interface font is a CSS variable so Settings → Display & Motion can change it everywhere */
const UIF="var(--uif)";
const UI_FONTS={system:['San Francisco',"-apple-system,BlinkMacSystemFont,'SF Pro Text',system-ui,sans-serif"],inter:['Inter',"'Inter',-apple-system,system-ui,sans-serif"],rounded:['Rounded',"ui-rounded,'SF Pro Rounded',-apple-system,system-ui,sans-serif"],serif:['Serif',"ui-serif,'New York','Lora',Georgia,serif"]};
const UI_SIZES=[['small','Small',92],['default','Default',100],['large','Large',110],['xl','Extra large',122]];
/* a short burst of confetti (skipped when motion is off) */
function celebrate(){
  try{
    const r=document.documentElement;if(r.classList.contains('motion-off'))return;
    if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches&&!r.classList.contains('motion-forced'))return;
    const cols=['#ff3b30','#ff9500','#ffcc00','#34c759','#007aff','#af52de','#ff2d55'];
    for(let k=0;k<46;k++){const el=document.createElement('i');el.className='cff';
      el.style.left=(Math.random()*100)+'vw';el.style.background=cols[k%cols.length];el.style.animationDuration=(1.3+Math.random()*1.2)+'s';el.style.animationDelay=(Math.random()*.25)+'s';
      el.style.setProperty('--dx',((Math.random()-.5)*120)+'px');el.style.setProperty('--rot',((Math.random()-.5)*1080)+'deg');
      document.body.appendChild(el);setTimeout(()=>el.remove(),2900)}
  }catch(e){}
}

const DEFAULT_SETTINGS={skin:'glass',theme:'light',font:'Lora',fontSize:19,lineHeight:1.62,sort:'newest',filter:'all',typeFilter:'all',readFilter:'unread',hideRead:false,ttsRate:1,ttsVoice:'',wpm:380,justify:false,aiKey:'',aiModel:'deepseek/deepseek-r1-0528:free',aiLang:'English',aiProvider:'claude',geminiKey:'',geminiModel:'gemini-2.5-flash',briefRegion:'IN',briefCategory:'',blogSel:'',lenFilter:'',srcFilter:'',briefStarred:[],briefMuted:[],backupEvery:7,lastBackupAt:0,backupSnoozeUntil:0,homePage:'home',routineRailMax:false,routineLayout:'stories',ghToken:'',whisperModel:'small',whisperRunner:'github',
  /* in-app browser agent (browser.js) */
  agentProvider:'',agentModels:{},agent:{},anthropicKey:'',openaiKey:'',browserUseKey:'',jinaKey:'',browserView:'smart'};

/* models OpenRouter has retired — saved settings get migrated to the new default */
const DEAD_MODELS=['deepseek/deepseek-chat-v3-0324:free','deepseek/deepseek-r1:free'];

/* ============================== AI (OpenRouter) ============================== */
const AI_MODELS=[
  ['deepseek/deepseek-r1-0528:free','DeepSeek R1 0528 (free)'],
  ['deepseek/deepseek-r1-0528-qwen3-8b:free','DeepSeek R1 0528 Qwen3 8B (free)'],
  ['meta-llama/llama-3.3-70b-instruct:free','Llama 3.3 70B (free)'],
  ['qwen/qwen3-235b-a22b:free','Qwen3 235B (free)'],
  ['google/gemini-2.0-flash-exp:free','Gemini 2.0 Flash (free)'],
  ['mistralai/mistral-small-3.1-24b-instruct:free','Mistral Small 3.1 (free)'],
  ['deepseek/deepseek-chat-v3-0324','DeepSeek V3 (paid)'],
  ['openai/gpt-4o-mini','GPT-4o mini (paid)'],
  ['anthropic/claude-3.5-haiku','Claude 3.5 Haiku (paid)'],
  ['google/gemini-2.5-flash','Gemini 2.5 Flash (paid)']
];
const AI_LANGS=['Telugu','Hindi','English','Tamil','Kannada','Malayalam','Marathi','Bengali','Urdu','Spanish','French','German','Japanese','Chinese'];
const LANG_CODES={Telugu:'te',Hindi:'hi',English:'en',Tamil:'ta',Kannada:'kn',Malayalam:'ml',Marathi:'mr',Bengali:'bn',Urdu:'ur',Spanish:'es',French:'fr',German:'de',Japanese:'ja',Chinese:'zh'};
const REWRITE_STYLES=[['Simplify','Rewrite it in plain, simple language that anyone can understand'],['Shorten','Rewrite it at half the length, keeping every key idea'],['Expand','Rewrite it with richer detail and explanation'],['Make formal','Rewrite it in a formal, professional tone'],['Make casual','Rewrite it in a friendly, conversational tone'],['Bullet points','Rewrite it as well-organized bullet points']];

/* Indic + common language codes for TTS voice selection — stored as 'lang:xx-XX' in ttsVoice */
const INDIC_TTS_LANGS=[
  ['te-IN','Telugu'],['hi-IN','Hindi'],['ta-IN','Tamil'],['kn-IN','Kannada'],
  ['ml-IN','Malayalam'],['mr-IN','Marathi'],['bn-IN','Bengali'],['en-IN','English (India)'],
  ['en-US','English (US)'],['en-GB','English (UK)']
];

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Streams the reply (stream:true): bytes start flowing at once, so iPhone Safari never drops a long,
   silent request with "Load failed" while a slow free model thinks. */
async function openRouterChat(key,model,messages,maxTokens,onWait){
  let res;
  for(let attempt=0;;attempt++){
    try{res=await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions',{
      method:'POST',
      headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json','X-Title':'Evolve PWA'},
      body:JSON.stringify({model,messages:messages.map(m=>Array.isArray(m.content)?{...m,content:m.content.map(p=>p.type==='image'?{type:'image_url',image_url:{url:'data:'+p.mime+';base64,'+p.data}}:{type:'text',text:p.text||''})}:m),max_tokens:maxTokens||2048,temperature:0.4,stream:true})
    },120000)}
    catch(e){
      if(attempt<1&&!(e&&e.name==='AbortError')){if(onWait)onWait('Connection dropped — retrying…');await sleep(1500);continue}
      throw new Error(e&&e.name==='AbortError'?'OpenRouter took too long to answer — try again or pick a faster model in Settings → AI.':'Couldn’t reach OpenRouter ('+((e&&e.message)||'network error')+'). Check your connection — an ad-blocking DNS / VPN profile can also block openrouter.ai.');
    }
    if(res.status===429&&attempt<2){ // free tiers burst-limit easily — back off and retry
      const wait=(attempt+1)*6;
      if(onWait)onWait('Rate limited — retrying in '+wait+'s…');
      await sleep(wait*1000);
      continue;
    }
    break;
  }
  if(!res.ok){
    let msg='AI request failed ('+res.status+')';
    try{const j=await res.json();if(j&&j.error&&j.error.message)msg=String(j.error.message)}catch(e){}
    if(res.status===401)msg='Invalid OpenRouter API key — check it in the AI settings.';
    else if(res.status===402)msg='Out of OpenRouter credits — switch to a (free) model or top up.';
    else if(res.status===429)msg='OpenRouter rate limit. Free models allow ~20 requests/min and 50/day (1,000/day once you buy $10 credit one time). Wait a minute, pick another :free model, or switch to Google Gemini in Settings → AI.';
    if(/not a valid model/i.test(msg))msg+=' — Tip: rerank and embedding models can\'t chat. Pick a chat model in Settings → AI (e.g. Llama 3.3 70B free).';
    throw new Error(msg);
  }
  let out='',reasoning='';
  if(res.body&&/event-stream/i.test(res.headers.get('content-type')||'')){
    const rd=res.body.getReader(),dec=new TextDecoder();let buf='';
    for(;;){
      let chunk;try{chunk=await rd.read()}catch(e){if(out)break;throw new Error('The AI connection dropped — try again.')}
      if(chunk.done)break;buf+=dec.decode(chunk.value,{stream:true});let i;
      while((i=buf.indexOf('\n'))>=0){
        const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
        if(!line.startsWith('data:'))continue;const d=line.slice(5).trim();if(!d||d==='[DONE]')continue;
        let j;try{j=JSON.parse(d)}catch(e){continue}
        if(j.error)throw new Error(String(j.error.message||'AI error'));
        const c=j.choices&&j.choices[0];const dl=c&&(c.delta||c.message)||{};
        if(dl.content)out+=dl.content;else if(dl.reasoning)reasoning+=dl.reasoning;
      }
    }
    if(!out.trim())out=reasoning;
  }else{
    const j=await res.json();
    const m=j&&j.choices&&j.choices[0]&&j.choices[0].message;
    out=m&&m.content;
    if(!out||!String(out).trim())out=m&&m.reasoning; // some reasoning models put text here
  }
  out=String(out||'').replace(/<think>[\s\S]*?<\/think>/gi,'').trim(); // strip R1 thinking blocks
  if(!out)throw new Error('Empty AI response — try another model.');
  return out;
}

/* ---------- Google Gemini (direct API) ---------- */
const GEMINI_MODELS=[
  ['gemini-2.5-flash','Gemini 2.5 Flash (fast, free tier)'],
  ['gemini-2.5-pro','Gemini 2.5 Pro (best quality)'],
  ['gemini-2.5-flash-lite','Gemini 2.5 Flash-Lite (fastest)'],
  ['gemini-2.0-flash','Gemini 2.0 Flash']
];
async function geminiChat(key,model,messages,maxTokens,onWait){
  const sys=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
  const contents=messages.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'model':'user',
    parts:Array.isArray(m.content)?m.content.map(p=>p.type==='image'?{inline_data:{mime_type:p.mime,data:p.data}}:{text:p.text||''}):[{text:m.content}]}));
  const body={contents,generationConfig:{maxOutputTokens:maxTokens||2048,temperature:0.4}};
  if(sys)body.systemInstruction={parts:[{text:sys}]};
  let res;
  for(let attempt=0;;attempt++){
    res=await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent?key='+encodeURIComponent(key),
      {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},120000);
    if(res.status===429&&attempt<2){
      const wait=(attempt+1)*6;
      if(onWait)onWait('Rate limited — retrying in '+wait+'s…');
      await sleep(wait*1000);
      continue;
    }
    break;
  }
  if(!res.ok){
    let msg='Gemini request failed ('+res.status+')';
    try{const j=await res.json();if(j&&j.error&&j.error.message)msg=String(j.error.message)}catch(e){}
    if(res.status===400&&/api key/i.test(msg))msg='Invalid Gemini API key — check it in the AI settings.';
    else if(res.status===403)msg='This Gemini API key isn\'t allowed to use '+model+'.';
    else if(res.status===429)msg='Gemini free-tier quota hit — wait a minute and try again, or switch provider in Settings → AI.';
    throw new Error(msg);
  }
  const j=await res.json();
  const cand=j&&j.candidates&&j.candidates[0];
  const out=cand&&cand.content&&cand.content.parts?cand.content.parts.map(p=>p.text||'').join(''):'';
  if(!out.trim()){
    if(cand&&cand.finishReason==='SAFETY')throw new Error('Gemini blocked this content (safety filters) — try another model.');
    throw new Error('Empty Gemini response — try another model.');
  }
  return out.trim();
}

/* ---------- Gemini video understanding (YouTube URL) ----------
   Gemini can "watch" a YouTube video passed as a fileData part and return a
   transcript / summary / answer. Only Gemini supports this — text-only models
   (OpenRouter) cannot, so aiVideo requires the Gemini provider. */
/* Streams the reply (streamGenerateContent + SSE) so bytes keep flowing while
   Gemini watches the video. A plain request sits silent for minutes and iOS
   Safari drops it — that surfaced as the bare "Load failed" error. Network
   drops are retried once, then explained. */
async function geminiVideo(key,model,prompt,url,maxTokens,onWait){
  const body={contents:[{role:'user',parts:[{fileData:{fileUri:url}},{text:prompt}]}],generationConfig:{maxOutputTokens:maxTokens||4096,temperature:0.3}};
  const endpoint='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':streamGenerateContent?alt=sse&key='+encodeURIComponent(key);
  let res,netTries=0;
  for(let attempt=0;;attempt++){
    try{
      res=await fetchWithTimeout(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},240000);
    }catch(e){
      if(netTries++<1){if(onWait)onWait('Connection dropped — retrying…');await sleep(1500);attempt--;continue}
      throw new Error(e&&e.name==='AbortError'
        ?'Gemini took too long on this video. Try Whisper (Transcript → Whisper on my Mac) or a transcription website instead.'
        :'The connection to Gemini dropped ('+((e&&e.message)||'network error')+'). Keep the app open while it works, or use Whisper on your Mac, which keeps running when you leave.');
    }
    if(res.status===429&&attempt<2){
      const wait=(attempt+1)*6;
      if(onWait)onWait('Rate limited — retrying in '+wait+'s…');
      await sleep(wait*1000);
      continue;
    }
    break;
  }
  if(!res.ok){
    let msg='Gemini video request failed ('+res.status+')';
    try{const j=await res.json();const e=Array.isArray(j)?j[0]&&j[0].error:j&&j.error;if(e&&e.message)msg=String(e.message)}catch(e){}
    if(res.status===400&&/api key/i.test(msg))msg='Invalid Gemini API key — check it in Settings → AI.';
    else if(res.status===400)msg='Gemini couldn\'t read this video. It may be private, age-restricted, or region-locked.';
    else if(res.status===403)msg='This Gemini API key isn\'t allowed to use '+model+'.';
    else if(res.status===429)msg='Gemini free-tier quota hit — wait a minute and try again, or use Gemini 2.5 Flash in Settings → AI.';
    throw new Error(msg);
  }
  let out='',finish='',raw='';
  const eat=line=>{
    if(!line.startsWith('data:'))return;
    try{
      const j=JSON.parse(line.slice(5).trim());
      const c=j&&j.candidates&&j.candidates[0];
      if(c&&c.content&&c.content.parts)out+=c.content.parts.map(p=>p.text||'').join('');
      if(c&&c.finishReason)finish=c.finishReason;
    }catch(e){}
  };
  try{
    if(res.body&&res.body.getReader){
      const rd=res.body.getReader(),dec=new TextDecoder();
      for(;;){
        const{done,value}=await rd.read();
        if(done)break;
        raw+=dec.decode(value,{stream:true});
        let i;while((i=raw.indexOf('\n'))>=0){eat(raw.slice(0,i).replace(/\r$/,''));raw=raw.slice(i+1)}
        if(onWait&&out)onWait('Writing… '+out.split(/\s+/).length+' words');
      }
      eat(raw);
    }else (await res.text()).split('\n').forEach(eat);
  }catch(e){
    if(!out.trim())throw new Error('The connection to Gemini dropped while it was answering. Keep the app open and try again.');
  }
  if(!out.trim()){
    if(finish==='SAFETY')throw new Error('Gemini blocked this video (safety filters).');
    throw new Error('Empty response — the video may be too long for the free tier, or has no usable audio.');
  }
  return out.trim();
}
function aiVideo(S,prompt,url,maxTokens,onWait){
  if(S.aiProvider!=='gemini'||!S.geminiKey)
    return Promise.reject(new Error('Video AI is powered by Google Gemini. Open Settings → AI, switch to Gemini, and add a free key from aistudio.google.com/apikey.'));
  return geminiVideo(S.geminiKey,S.geminiModel||'gemini-2.5-flash',prompt,url,maxTokens,onWait);
}

/* ---------- Full transcript: Whisper on GitHub ----------
   The app starts .github/workflows/transcribe.yml (scripts/transcribe.py:
   pytubefix audio + faster-whisper, adapted from
   bulk_transcribe_youtube_videos_from_playlist). The job publishes
   t/<id>.json on the `transcripts-data` branch; the app polls the run and
   reads that file. Jobs live in localStorage so they survive closing the
   sheet or the app, and finished transcripts are saved to the library. */
const WHISPER_MODELS=[['tiny','Tiny','fastest, rough'],['base','Base','fast'],['small','Small','good balance'],['medium','Medium','more accurate, ~3× slower'],['large-v3','Large v3','best, very slow on CPU']];
const TRANSCRIBE_SITES=[
  {id:'turboscribe',name:'TurboScribe',sub:'Whisper accuracy · 3 free files a day · paste the link',url:()=>'https://turboscribe.ai/'},
  {id:'notegpt',name:'NoteGPT',sub:'Free · instant · transcript + summary · paste the link',url:()=>'https://notegpt.io/youtube-transcript-generator'},
  {id:'yt2t',name:'YouTubeToTranscript',sub:'Free · opens straight to this video',url:id=>'https://youtubetotranscript.com/transcript?v='+encodeURIComponent(id),direct:true},
  {id:'tactiq',name:'Tactiq',sub:'Free · instant · captions-based · paste the link',url:()=>'https://tactiq.io/tools/youtube-transcript'}
];
/* Get transcript: no website, no leaving the app. First YouTube's own captions (the caption track listed in the
   video page, read through the app's proxies), then the transcript website's page read the same way. Resolves to
   {text, src} or throws; the sheet then falls back to opening the website. */
const TX_RETURN_KEY='insta_tx_return';
async function fetchYouTubeTranscript(vid){
  const tidy=t=>String(t||'').replace(/\s+/g,' ').replace(/\s([,.!?;:])/g,'$1').trim();
  const asText=raw=>{
    try{const j=JSON.parse(raw);const segs=[];(j.events||[]).forEach(ev=>(ev.segs||[]).forEach(sg=>{if(sg.utf8)segs.push(sg.utf8)}));if(segs.length)return tidy(segs.join(' '))}catch(e){}
    const doc=new DOMParser().parseFromString(raw,'text/xml');const ts=[].slice.call(doc.getElementsByTagName('text')).concat([].slice.call(doc.getElementsByTagName('p')));
    return tidy(ts.map(n=>(n.textContent||'').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&')).join(' '));
  };
  /* 1. YouTube captions */
  try{
    const page=await fetchRawAcross('https://www.youtube.com/watch?v='+vid+'&hl=en',t=>/captionTracks/.test(t),15000);
    const m=/"captionTracks":(\[.*?\])\s*,\s*"(?:audioTracks|translationLanguages|defaultAudioTrackIndex)/.exec(page);
    if(m){
      const tracks=JSON.parse(m[1]);
      const pick=tracks.find(x=>/^en/.test(x.languageCode)&&x.kind!=='asr')||tracks.find(x=>/^en/.test(x.languageCode))||tracks.find(x=>x.kind!=='asr')||tracks[0];
      if(pick&&pick.baseUrl){
        const u=pick.baseUrl.replace(/\\u0026/g,'&');
        const raw=await fetchRawAcross(u+(u.includes('fmt=')?'':'&fmt=json3'),t=>t&&t.length>50,15000);
        const text=asText(raw);
        if(text.length>200)return{text,src:'YouTube captions'+(pick.kind==='asr'?' (auto)':'')+(pick.languageCode&&!/^en/.test(pick.languageCode)?' · '+pick.languageCode:'')};
      }
    }
  }catch(e){}
  /* 2. the transcript website's page, read in the background */
  try{
    const html=await fetchRawAcross('https://youtubetotranscript.com/transcript?v='+encodeURIComponent(vid),t=>/transcript/i.test(t)&&t.length>2000,18000);
    const doc=new DOMParser().parseFromString(html,'text/html');
    doc.querySelectorAll('script,style,nav,header,footer,button,noscript').forEach(n=>n.remove());
    let best='';
    doc.querySelectorAll('[id*="transcript" i],[class*="transcript" i]').forEach(n=>{const t=tidy(n.textContent);if(t.length>best.length)best=t});
    if(best.length>400)return{text:best,src:'YouTubeToTranscript'};
  }catch(e){}
  throw new Error('no captions');
}
/* ---------- automatic transcripts (after wendy7756/AI-Video-Transcriber, Apache-2.0) ----------
   The feed job transcribes every new long video from your YouTube channels on GitHub (scripts/transcribe.py:
   the video's captions first, otherwise Whisper) into t/auto-<id>.json on the transcripts-data branch. Opening
   a video reads that copy, else the captions straight from YouTube here; then, with an AI set up in
   Settings → AI, the transcript is tidied into paragraphs and summarised, with AI-Video-Transcriber's prompts. */
async function txServerCopy(vid){
  const{owner,repo}=repoSlug();
  try{const r=await fetchWithTimeout('https://raw.githubusercontent.com/'+owner+'/'+repo+'/transcripts-data/t/auto-'+vid+'.json?t='+Math.floor(Date.now()/60000),{cache:'no-store'},12000);
    return r.ok?await r.json():null}catch(e){return null}
}
const txSrcLabel=j=>j&&j.engine==='captions'?'YouTube captions'+(j.caption_kind==='auto'?' (auto)':'')+' · automatic':'Whisper'+(j&&j.model?' '+j.model:'')+' · automatic';
/* one video's automatic transcript, for the reader: '' (has one / not a video), 'server' / 'captions' (looking),
   'waiting' (the server is on it: checks every minute), 'none' or 'none:<why>' (nothing automatic: the manual options) */
const autoTxTried={};
function useAutoTranscript(a,patch){
  const vid=a&&a.isVideo?videoIdOf(a):'';
  const has=!!(a&&String(a.transcript||'').trim());
  const [st,setSt]=useState('');
  const pRef=useRef(patch);pRef.current=patch;
  useEffect(()=>{
    if(!vid||has){setSt('');return}
    let alive=true,timer=null;const t0=Date.now();
    const save=(text,src)=>{if(!alive||String(text||'').trim().length<80)return false;
      pRef.current(x=>String(x.transcript||'').trim()?{}:{transcript:String(text).trim(),transcriptSrc:src,transcriptAt:Date.now(),transcriptTr:{}});return true};
    const recent=!!(a.publishedAt&&Date.now()-a.publishedAt<48*3600e3);
    const poll=async()=>{
      const j=await txServerCopy(vid);if(!alive)return;
      if(j&&j.status==='done'&&save(j.text,txSrcLabel(j)))return;
      if(j&&j.status==='error'){setSt('none:'+(j.error||''));return}
      if(Date.now()-t0<45*60000){setSt('waiting');timer=setTimeout(poll,60000)}else setSt('none')};
    (async()=>{
      setSt('server');
      const j=await txServerCopy(vid);if(!alive)return;
      if(j&&j.status==='done'&&save(j.text,txSrcLabel(j)))return;
      /* captions read here, once per video per session (they go through public proxies) */
      if(!autoTxTried[vid]){autoTxTried[vid]=1;setSt('captions');
        try{const r=await fetchYouTubeTranscript(vid);if(!alive)return;if(save(r.text,r.src))return}catch(e){}}
      if(!alive)return;
      if(j&&j.status==='error')setSt('none:'+(j.error||''));
      else if(recent||(txStore.jobs[vid]&&Date.now()-(txStore.jobs[vid].startedAt||0)<3600e3)){setSt('waiting');timer=setTimeout(poll,60000)}
      else setSt('none');
    })();
    return()=>{alive=false;clearTimeout(timer)};
  },[vid,has]);
  return st;
}
/* start the server job for one video without a GitHub token: a prefilled "transcribe" issue (one tap on Submit);
   the feed loop starts the job within 10 minutes. With a token, the job starts straight away. */
async function txRequestServer(S,a,toastFn){
  const vid=videoIdOf(a);if(!vid)return;
  if(S.ghToken){try{await txStart(Object.assign({},S,{whisperRunner:'github'}),a);toastFn('Transcribing on GitHub — usually a few minutes')}catch(e){toastFn(e.message||'Couldn’t start it')}return}
  const{owner,repo}=repoSlug();
  const body='https://www.youtube.com/watch?v='+vid+'\n\n(Sent by the app: the feed job starts the "Transcribe video" workflow for this video. Just tap Submit.)';
  txStore.set(vid,{id:'auto-'+vid,vid,startedAt:Date.now(),status:'queued',where:'github',step:'Waiting for the feed job to start it…',articleId:a.id||null,title:a.title||''});
  openExternalUrl('https://github.com/'+owner+'/'+repo+'/issues/new?title='+encodeURIComponent('transcribe: '+vid)+'&body='+encodeURIComponent(body));
}
/* AI tidy-up and summary (AI-Video-Transcriber's prompts), with the AI from Settings → AI */
const txAiOk=S=>aiReady(S)&&(S.aiProvider||'openrouter')!=='claude';
const txNeedsTidy=t=>{const w=wordCount(t);if(w<60)return false;const marks=(String(t).match(/[.!?。！？]/g)||[]).length;return marks<w/45||!/\n\s*\n/.test(t)};
function txChunks(text,max){
  const sents=String(text).replace(/\s+/g,' ').match(/[^.!?。！？]+[.!?。！？]*\s*/g)||[String(text)];
  const out=[];let cur='';
  sents.forEach(s=>{
    if(s.length>max){const ws=s.split(' ');ws.forEach(w=>{if((cur+' '+w).length>max){out.push(cur.trim());cur=''}cur+=' '+w});return}
    if((cur+s).length>max){out.push(cur.trim());cur=''}cur+=s});
  if(cur.trim())out.push(cur.trim());
  return out.filter(Boolean);
}
const txPolishing={};
async function txAiPolish(S,a,patch,onStep){
  if(txPolishing[a.id])return;txPolishing[a.id]=1;
  try{
    let text=String(a.transcript||'').trim();if(!text)return;
    const step=m=>{try{onStep&&onStep(m)}catch(e){}};
    const canTidy=txNeedsTidy(text)&&!(a.highlights||[]).some(x=>x.src==='transcript')&&!Object.keys(a.transcriptTr||{}).some(k=>a.transcriptTr[k]);
    if(canTidy&&!a.transcriptRaw){
      const parts=txChunks(text,4000),out=[];
      for(let i=0;i<parts.length;i++){
        step(parts.length>1?'Tidying the transcript with AI · part '+(i+1)+' of '+parts.length+'…':'Tidying the transcript with AI…');
        const ctx=i?'\n\n(The text before this part ended with: "…'+out[i-1].slice(-100)+'")':'';
        out.push(String(await aiChat(S,[
          {role:'system',content:'You fix speech-to-text transcripts. Keep the original language: do not translate. Fix obvious recognition errors, add punctuation and capitals, remove filler repeats, and split the text into paragraphs of at most 400 characters, separated by blank lines. Keep every idea and the speaker\'s own words; keep pronouns (I, we, you) as spoken. Output only the corrected text.'},
          {role:'user',content:parts[i]+ctx}],4000,step)||'').trim()||parts[i]);
        if(i<parts.length-1)await sleep(1200);
      }
      const tidy=out.join('\n\n').trim();
      if(tidy.length>text.length*0.6){patch(x=>({transcriptRaw:x.transcript,transcript:tidy,transcriptSrc:(x.transcriptSrc||'Transcript')+' · tidied by AI',transcriptAt:Date.now()}));text=tidy}
    }
    step('Summarizing with AI…');
    const sum=String(await aiChat(S,[
      {role:'system',content:'You summarize video transcripts. Write in the same language as the transcript.'},
      {role:'user',content:'Summarize this video transcript in 180–450 words: first one or two sentences with the main point, then 3–7 key takeaways as "- " bullet points under a line "Key takeaways". Use only what the transcript says.\n\nTRANSCRIPT:\n'+text.slice(0,60000)}],1600,step)||'').trim();
    if(sum)patch({txSummary:{text:sum,at:Date.now(),model:aiModelLabel(S)}});
  }finally{delete txPolishing[a.id]}
}
/* FeedDeck: the page My Routine opens on (Settings → My Routine) */
const RT_OPENS=[['fs','All · Full screen','Every post, with the column row on top (default)'],['bar','All · Floating bar','Every post, with the Home-style bar at the bottom'],
  ['favPosts','Favorites · Posts','Only the accounts you love'],['favPaper','Favorites · Newspaper','Your favorites’ videos printed as a newspaper'],['last','Where I left it','The page you were on last time']];
const TX_GEMINI_PROMPT='Transcribe everything spoken in this video into clean, readable text in the language it is spoken. Use natural paragraphs. Do NOT add timestamps, speaker labels, or any commentary — output only the spoken words.';
const TX_WORKFLOW='transcribe.yml';
/* Where the Whisper job runs: your own Mac as a self-hosted runner (home
   internet, which YouTube doesn't block) or GitHub's servers (blocked). */
const txOnMac=S=>(S.whisperRunner||'github')==='mac';
const whisperLabel=S=>txOnMac(S)?'Whisper on my Mac':'Whisper on GitHub';
const TX_JOBS_KEY='insta_transcribe_jobs';
function videoIdOf(a){
  if(a&&a.videoId&&/^[A-Za-z0-9_-]{11}$/.test(a.videoId))return a.videoId;
  const m=String((a&&a.url)||a||'').match(/(?:v=|youtu\.be\/|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m?m[1]:'';
}
const txStore={
  jobs:(()=>{try{return JSON.parse(localStorage.getItem(TX_JOBS_KEY)||'{}')||{}}catch(e){return{}}})(),
  subs:new Set(),
  save(){try{localStorage.setItem(TX_JOBS_KEY,JSON.stringify(this.jobs))}catch(e){}this.subs.forEach(f=>{try{f()}catch(e){}})},
  set(vid,patch){this.jobs={...this.jobs,[vid]:patch===null?undefined:{...(this.jobs[vid]||{}),...patch}};if(patch===null)delete this.jobs[vid];
    const ids=Object.keys(this.jobs).sort((a,b)=>(this.jobs[b].startedAt||0)-(this.jobs[a].startedAt||0));
    ids.slice(60).forEach(k=>delete this.jobs[k]); // keep the newest 60 (the newspaper sends a batch at a time)
    this.save()}
};
function useTxJob(vid){
  const [,force]=useState(0);
  useEffect(()=>{const f=()=>force(x=>x+1);txStore.subs.add(f);return()=>txStore.subs.delete(f)},[]);
  return vid?txStore.jobs[vid]||null:null;
}
async function ghApi(S,path,init){
  const{owner,repo}=repoSlug();
  let res;
  try{
    res=await fetchWithTimeout('https://api.github.com/repos/'+owner+'/'+repo+path,Object.assign({},init,{headers:Object.assign({Authorization:'Bearer '+S.ghToken,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},init&&init.headers)}),25000);
  }catch(e){throw new Error('Couldn\'t reach GitHub — check your connection.')}
  if(res.status===401)throw new Error('GitHub token is invalid or expired — update it in Settings → AI → Video transcripts.');
  const fail=m=>{const err=new Error(m);err.status=res.status;return err};
  if(res.status===403)throw fail('GitHub token can\'t run workflows here. It needs access to '+owner+'/'+repo+' with "Actions: Read and write".');
  if(res.status===404)throw fail('GitHub can\'t find the "'+((init&&init.wfName)||'Transcribe video')+'" workflow in '+owner+'/'+repo+'. Make sure it is on the default branch and the token can see this repo.');
  if(!res.ok){let m='GitHub error '+res.status;try{const j=await res.json();if(j.message)m+=': '+j.message}catch(e){}throw fail(m)}
  return res;
}
let ghDefaultBranch='';
async function txStart(S,article){
  const vid=videoIdOf(article);
  if(!vid)throw new Error('This doesn\'t look like a YouTube video link.');
  if(!S.ghToken)throw new Error('Add a GitHub token in Settings → AI → Video transcripts first.');
  const id=vid+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const model=WHISPER_MODELS.some(m=>m[0]===S.whisperModel)?S.whisperModel:'small';
  /* The workflow file has to exist on the repo's default branch for GitHub to
     accept a dispatch, but the job runs from `main`, where the app and
     scripts/transcribe.py live. Fall back to the default branch if `main`
     is missing. */
  const dispatch=ref=>ghApi(S,'/actions/workflows/'+TX_WORKFLOW+'/dispatches',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({ref,inputs:{url:'https://www.youtube.com/watch?v='+vid,model,request_id:id,runner:txOnMac(S)?'mac':'github'}})});
  try{await dispatch('main')}
  catch(e){
    if(e.status!==422)throw e;
    if(!ghDefaultBranch){const r=await ghApi(S,'');ghDefaultBranch=(await r.json()).default_branch||'main'}
    if(ghDefaultBranch==='main')throw e;
    await dispatch(ghDefaultBranch);
  }
  txStore.set(vid,{id,vid,model,articleId:article.id||null,title:article.title||'',startedAt:Date.now(),status:'queued',where:txOnMac(S)?'mac':'github',step:txOnMac(S)?'Waiting for your Mac to pick it up…':'Waiting for a GitHub runner…',runUrl:'',error:'',text:'',saved:false});
  return id;
}
const txStepLabel=name=>/download|transcrib/i.test(name)?'Downloading audio and transcribing…':/install|python|cache/i.test(name)?'Setting up Whisper…':/publish/i.test(name)?'Almost done — publishing…':'Starting…';
async function txFetchResult(id,S){
  const{owner,repo}=repoSlug();
  try{
    const r=await fetchWithTimeout('https://raw.githubusercontent.com/'+owner+'/'+repo+'/transcripts-data/t/'+id+'.json?t='+Date.now(),{cache:'no-store'},20000);
    if(r.ok)return await r.json();
  }catch(e){}
  try{ // raw.githubusercontent can lag a minute behind a fresh push — ask the API too
    const r=await fetchWithTimeout('https://api.github.com/repos/'+owner+'/'+repo+'/contents/t/'+id+'.json?ref=transcripts-data',
      {headers:Object.assign({Accept:'application/vnd.github.raw'},S&&S.ghToken?{Authorization:'Bearer '+S.ghToken}:{}),cache:'no-store'},20000);
    if(r.ok)return JSON.parse(await r.text());
  }catch(e){}
  return null;
}
/* One polling pass over every unfinished job. */
async function txPoll(S){
  const open=Object.values(txStore.jobs).filter(j=>j.status==='queued'||j.status==='running');
  if(!open.length)return;
  if(!S.ghToken){ // started without a token (a "transcribe" issue the feed job picks up): just look for the result
    for(const j of open){
      const out=await txFetchResult(j.id,S);
      const fresh=out&&(!out.created||out.created*1000>(j.startedAt||0)-120000);
      if(out&&out.status==='done'){txStore.set(j.vid,{status:'done',text:out.text||'',language:out.language||'',duration:out.duration||0,step:''});continue}
      if(out&&out.status==='error'&&fresh){txStore.set(j.vid,{status:'error',error:out.error||'Transcription failed.',step:''});continue}
      if(Date.now()-(j.startedAt||0)>45*60000)txStore.set(j.vid,{status:'error',error:'No transcript after 45 minutes. Did you tap Submit on the GitHub page? The feed job starts it within 10 minutes of that.',step:''});
    }
    return;
  }
  let runs=[];
  try{const r=await ghApi(S,'/actions/workflows/'+TX_WORKFLOW+'/runs?event=workflow_dispatch&per_page=30');runs=(await r.json()).workflow_runs||[]}catch(e){}
  for(const j of open){
    const run=runs.find(r=>(r.display_title||r.name||'').indexOf(j.id)>=0);
    if(run){
      const patch={runUrl:run.html_url,status:run.status==='completed'?'running':(run.status==='queued'?'queued':'running')};
      if(run.status==='queued'&&j.where==='mac'&&Date.now()-j.startedAt>3*60000)patch.step='Still waiting for your Mac — is it awake with the runner running?';
      if(run.status==='in_progress'){
        try{
          const jr=await ghApi(S,'/actions/runs/'+run.id+'/jobs');
          const steps=(((await jr.json()).jobs||[])[0]||{}).steps||[];
          const cur=steps.find(s=>s.status==='in_progress');
          if(cur)patch.step=txStepLabel(cur.name);
        }catch(e){}
      }
      if(run.status==='completed'){
        const out=await txFetchResult(j.id,S);
        if(out&&out.status==='done'){txStore.set(j.vid,{status:'done',text:out.text||'',language:out.language||'',duration:out.duration||0,step:''});continue}
        if(out&&out.status==='error'){txStore.set(j.vid,{status:'error',error:out.error||'Transcription failed.',step:''});continue}
        if(run.conclusion&&run.conclusion!=='success'&&Date.now()-Date.parse(run.updated_at)>90000){
          txStore.set(j.vid,{status:'error',error:'The GitHub job '+run.conclusion+' without a result — open the run log for details.',step:''});continue}
        patch.step='Almost done — publishing…';
      }
      txStore.set(j.vid,patch);
    }else if(Date.now()-j.startedAt>20*60000){
      txStore.set(j.vid,{status:'error',error:'GitHub never started the job. Check the Actions tab of your repo'+(j.where==='mac'?' and that the runner on your Mac is running':'')+'.',step:''});
    }
  }
}
/* App-level poller: keeps checking while any job is open, saves finished
   transcripts to the library and toasts, even if the AI sheet was closed. */
function useTranscribePoller(S,onDone,toastFn){
  const sRef=useRef(S);sRef.current=S;
  const doneRef=useRef(onDone);doneRef.current=onDone;
  useEffect(()=>{
    const ids=()=>Object.values(txStore.jobs).map(j=>j.id).join();
    let stop=false,timer=null,running=false,known=ids();
    const tick=async()=>{
      if(stop||running)return;
      running=true;clearTimeout(timer);
      const pending=Object.values(txStore.jobs).some(j=>j.status==='queued'||j.status==='running');
      if(pending&&document.visibilityState==='visible'){try{await txPoll(sRef.current)}catch(e){}}
      Object.values(txStore.jobs).forEach(j=>{
        if(j.status==='done'&&!j.saved){txStore.set(j.vid,{saved:true});try{doneRef.current(j)}catch(e){}}
        if(j.status==='error'&&!j.notified){txStore.set(j.vid,{notified:true});toastFn('Transcript failed — open ✦ AI on the video for details')}
      });
      running=false;
      if(!stop)timer=setTimeout(tick,pending?12000:30000);
    };
    tick();
    const vis=()=>{if(document.visibilityState==='visible')tick()};
    document.addEventListener('visibilitychange',vis);
    // a newly started job: first check soon, the run takes a few seconds to appear
    const sub=()=>{const k=ids();if(k!==known){known=k;if(!running){clearTimeout(timer);timer=setTimeout(tick,5000)}}};
    txStore.subs.add(sub);
    return()=>{stop=true;clearTimeout(timer);document.removeEventListener('visibilitychange',vis);txStore.subs.delete(sub)};
  },[]);
}

/* live model catalog from OpenRouter — only models that can actually chat */
async function fetchOpenRouterModels(){
  const res=await fetchWithTimeout('https://openrouter.ai/api/v1/models',{},20000);
  if(!res.ok)throw new Error('model list failed ('+res.status+')');
  const j=await res.json();
  const list=(j.data||[]).filter(m=>{
    if(!m||!m.id)return false;
    if(/rerank|embed|guard|moderation/i.test(m.id))return false; // not chat models
    const a=m.architecture||{};
    const outs=a.output_modalities||[];
    if(outs.length&&outs.indexOf('text')<0)return false;
    return true;
  }).map(m=>({
    id:m.id,
    name:m.name||m.id,
    free:/:free$/.test(m.id)||!!(m.pricing&&m.pricing.prompt==='0'&&m.pricing.completion==='0')
  })).filter(m=>m.free); // free models only
  list.sort((a,b)=>a.name.localeCompare(b.name));
  if(!list.length)throw new Error('empty model list');
  return list;
}

/* one entry point for every AI feature — routes to the chosen provider */
function aiChat(S,messages,maxTokens,onWait){
  if(S.aiProvider==='gemini')return geminiChat(S.geminiKey,S.geminiModel||'gemini-2.5-flash',messages,maxTokens,onWait);
  return openRouterChat(S.aiKey,S.aiModel,messages,maxTokens,onWait);
}
const aiReady=S=>S.aiProvider==='claude'?true:S.aiProvider==='gemini'?!!S.geminiKey:!!S.aiKey;
function aiModelLabel(S){
  if(S.aiProvider==='claude')return chatName()+' app';
  if(S.aiProvider==='gemini'){const m=GEMINI_MODELS.find(x=>x[0]===S.geminiModel);return m?m[1]:(S.geminiModel||'Gemini')}
  const m=AI_MODELS.find(x=>x[0]===S.aiModel);return m?m[1]:S.aiModel;
}

/* ============================== password vault (AES-256-GCM, PBKDF2) ============================== */
const VAULT_ITER=310000;
function bufToB64(buf){const a=new Uint8Array(buf);let s='';for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)}
function b64ToBuf(s){const bin=atob(s);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a}
async function vaultKey(pass,salt,iter){
  const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function vaultEncrypt(pass,entries){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await vaultKey(pass,salt,VAULT_ITER);
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(entries)));
  return{v:1,iter:VAULT_ITER,salt:bufToB64(salt),iv:bufToB64(iv),ct:bufToB64(ct)};
}
async function vaultDecrypt(pass,blob){
  const key=await vaultKey(pass,b64ToBuf(blob.salt),blob.iter||VAULT_ITER);
  const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64ToBuf(blob.iv)},key,b64ToBuf(blob.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

/* Opens a URL in the system browser — reliable in PWA standalone mode on iOS where
   window.open() gets blocked as a popup. */
function openExternalUrl(url){
  try{
    const a=document.createElement('a');
    a.href=String(url);a.target='_blank';a.rel='noopener noreferrer';
    a.style.cssText='position:fixed;left:-9999px;top:-9999px';
    document.body.appendChild(a);a.click();
    setTimeout(()=>{try{document.body.removeChild(a)}catch(e){}},500);
  }catch(e){try{window.open(String(url),'_blank')}catch(e2){}}
}

/* ============================== in-app browser helpers ============================== */
/* the user's default search engine (Settings → Browser & Sites), kept current by App */
const SEARCH_PREFS={engine:'google',region:'in'};
function browserTarget(input){
  const t=String(input||'').trim();
  if(!t)return'';
  const X=window.InstaShields;const AE=X&&X.cfg().addrEngine&&X.ADDR_ENGINES[X.cfg().addrEngine];
  const E=window.InstaSearch&&window.InstaSearch.engines[SEARCH_PREFS.engine];
  const search=AE?AE.url(t):E?E.live(t,SEARCH_PREFS.region):'https://www.google.com/search?igu=1&q='+encodeURIComponent(t);
  if(/\s/.test(t)||!t.includes('.'))return search;
  return normalizeUrl(t)||search;
}
function faviconHost(siteOrUrl){
  let d=String(siteOrUrl||'');
  if(!/^https?:/i.test(d))d='https://'+d;
  return domainOf(d)||d.replace(/^https?:\/\//,'').split('/')[0];
}
/* Legacy single-shot icon, still used by the vault and settings lists. New code
   should use <SiteIcon>, which falls back instead of showing a blank square. */
function faviconUrl(siteOrUrl){
  return'https://www.google.com/s2/favicons?sz=64&domain='+encodeURIComponent(faviconHost(siteOrUrl));
}
/* Ordered icon sources, best quality first. Every one of these 404s when it has
   nothing, so a miss falls through to the next and finally to a letter tile —
   unlike Google's favicon service, which answers an unknown domain with a
   low-res generic globe that then upscales into a blur. */
function faviconSources(siteOrUrl){
  const host=faviconHost(siteOrUrl);
  if(!host)return[];
  return[
    'https://icons.duckduckgo.com/ip3/'+encodeURIComponent(host)+'.ico',
    'https://'+host+'/apple-touch-icon.png',
    'https://'+host+'/apple-touch-icon-precomposed.png',
    'https://'+host+'/favicon.ico'
  ];
}
const ICON_TINTS=['#d4574d','#cf7c2a','#b8912a','#5a9e4a','#2f9184','#3a7fc4','#6a63cf','#b0519a','#8a6a4c','#5d7183'];
function iconTint(seed){
  const s=String(seed||'?');
  let n=0;for(let i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))>>>0;
  return ICON_TINTS[n%ICON_TINTS.length];
}
/* First letters of the bookmark's own name, falling back to its domain.
   Connectors are skipped so "How to Geek" reads HG rather than HT. */
const MONO_SKIP=['to','of','the','and','a','an','for','in','on','at','my','de','la'];
function monogramOf(name,host){
  const src=String(name||'').trim()||String(host||'').replace(/\.[a-z.]+$/i,'');
  const words=src.split(/[\s._-]+/).filter(Boolean);
  if(!words.length)return'?';
  const strong=words.filter((w,i)=>i===0||!MONO_SKIP.includes(w.toLowerCase()));
  if(strong.length>1&&/^[A-Za-z0-9]/.test(strong[0])&&/^[A-Za-z0-9]/.test(strong[1]))
    return(strong[0][0]+strong[1][0]).toUpperCase();
  return strong[0].slice(0,2).toUpperCase();
}
/* A site icon that always renders something sharp: it walks faviconSources()
   and, when they are all exhausted (or return a degenerate 1px sprite), draws a
   tinted letter tile instead of the empty square the old <img> left behind. */
function SiteIcon({T,url,name,size,plate,radius}){
  const sources=useMemo(()=>faviconSources(url),[url]);
  const [i,setI]=useState(0);
  useEffect(()=>{setI(0)},[url]);
  const box=plate||size;
  const rad=radius==null?Math.round(box*0.28):radius;
  const host=faviconHost(url);
  const wrap=inner=>h('span',{style:{width:box,height:box,borderRadius:rad,flexShrink:0,overflow:'hidden',
    display:'flex',alignItems:'center',justifyContent:'center',background:T.card}},inner);
  if(i>=sources.length)
    return wrap(h('span',{style:{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',
      background:iconTint(host),color:'#fff',fontSize:Math.round(box*0.4),fontWeight:700,letterSpacing:'.01em'}},
      monogramOf(name,host)));
  return wrap(h('img',{src:sources[i],alt:'',draggable:false,loading:'lazy',
    style:{width:size,height:size,objectFit:'contain',borderRadius:Math.round(size*0.22)},
    onError:()=>setI(n=>n+1),
    /* a 1px tracking pixel or an empty .ico loads fine but shows nothing */
    onLoad:e=>{if(e.target.naturalWidth&&e.target.naturalWidth<12)setI(n=>n+1)}}));
}



/* detect Indic scripts so text-to-speech picks a matching voice (Telugu, Hindi, …) */
function detectSpeechLang(s){
  if(/[ఀ-౿]/.test(s))return'te-IN';
  if(/[ऀ-ॿ]/.test(s))return'hi-IN';
  if(/[஀-௿]/.test(s))return'ta-IN';
  if(/[ಀ-೿]/.test(s))return'kn-IN';
  if(/[ഀ-ൿ]/.test(s))return'ml-IN';
  if(/[ঀ-৿]/.test(s))return'bn-IN';
  if(/[؀-ۿ]/.test(s))return'ur-IN';
  return'';
}
function pickVoiceFor(lang,preferredName){
  try{
    const voices=speechSynthesis.getVoices();
    if(lang){
      const base=lang.split('-')[0].toLowerCase();
      return voices.find(v=>v.lang&&v.lang.toLowerCase()===lang.toLowerCase())||voices.find(v=>v.lang&&v.lang.toLowerCase().indexOf(base)===0)||null;
    }
    if(preferredName){
      // 'lang:xx-XX' sentinels → match by language code
      if(preferredName.startsWith('lang:')){
        const code=preferredName.slice(5);
        const base=code.split('-')[0].toLowerCase();
        return voices.find(v=>v.lang&&v.lang.toLowerCase()===code.toLowerCase())||voices.find(v=>v.lang&&v.lang.toLowerCase().startsWith(base))||null;
      }
      return voices.find(v=>v.name===preferredName)||null;
    }
  }catch(e){}
  return null;
}

/* ============================== tiny utils ============================== */
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function debounce(fn,ms){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}}
function domainOf(url){try{return new URL(url).hostname.replace(/^www\./,'')}catch(e){return''}}
function fmtDate(ts){if(!ts)return'';const d=new Date(ts);return d.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})}
function fmtDateShort(ts){if(!ts)return'';const d=new Date(ts);const o={day:'numeric',month:'short'};if(new Date().getFullYear()!==d.getFullYear())o.year='numeric';return d.toLocaleDateString(undefined,o)}
function timeAgo(ts){if(!ts)return'';const s=Math.max(0,(Date.now()-ts)/1000);
  if(s<60)return'just now';
  if(s<3600)return Math.floor(s/60)+'m ago';
  if(s<86400)return Math.floor(s/3600)+'h ago';
  if(s<604800)return Math.floor(s/86400)+'d ago';
  return fmtDate(ts);}
function escapeHtml(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function unescapeEnt(s){const d=document.createElement('textarea');d.innerHTML=s;return d.value}
function safeUrl(u){u=String(u||'').trim();return/^https?:\/\//i.test(u)?u:''}
function normalizeUrl(u){u=String(u||'').trim();if(!u)return'';if(!/^https?:\/\//i.test(u))u='https://'+u;try{new URL(u);return u}catch(e){return''}}

/* ---------- daily brief: youtube channel resolution + latest video (RSS) ---------- */
function ymd(d){const z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())}
function parseYtChannelId(url){const m=String(url||'').match(/channel\/(UC[\w-]{20,})/);return m?m[1]:''}
/* Turn anything a user might paste into a real YouTube page URL we can scrape:
   a full link, youtube.com/@handle, @handle, /c/Name, /user/Name, or a bare name. */
function ytTargetUrl(input){
  let s=String(input||'').trim();
  if(!s)return'';
  // explicit @handle with no domain  →  /@handle
  if(/^@[\w.\-]+$/.test(s))return'https://www.youtube.com/'+s;
  // contains a youtube domain already → just ensure a protocol
  if(/(?:^|\.)(?:youtube\.com|youtu\.be)\//i.test(s)||/youtube\.com|youtu\.be/i.test(s)){
    if(!/^https?:\/\//i.test(s))s='https://'+s.replace(/^\/+/,'');
    return s;
  }
  // bare token (no slash / space) → treat as a channel handle
  if(/^[\w.\-]+$/.test(s))return'https://www.youtube.com/@'+s.replace(/^@/,'');
  // some other URL
  if(!/^https?:\/\//i.test(s))s='https://'+s.replace(/^\/+/,'');
  return s;
}
function scanYtChannelId(raw){
  const m=String(raw||'').match(/"(?:channelId|externalId|browseId)":"(UC[\w-]{20,})"/)
    ||raw.match(/itemprop="(?:channelId|identifier)"\s+content="(UC[\w-]{20,})"/)
    ||raw.match(/rel="canonical"[^>]*href="[^"]*channel\/(UC[\w-]{20,})/)
    ||raw.match(/href="[^"]*channel\/(UC[\w-]{20,})"[^>]*rel="canonical"/)
    ||raw.match(/channel\/(UC[\w-]{20,})/);
  return m?m[1]:'';
}
/* YouTube's own resolve_url endpoint maps a handle/custom URL straight to a
   channel id as small JSON — and, unlike the public channel page, it isn't
   gated behind the cookie-consent wall that breaks scraping through proxies.
   Needs a POST, so route it through corsproxy.io (which forwards method+body). */
const YT_INNERTUBE_KEY='AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
async function resolveYtViaApi(pageUrl){
  const target='https://www.youtube.com/youtubei/v1/navigation/resolve_url?key='+YT_INNERTUBE_KEY+'&prettyPrint=false';
  const body=JSON.stringify({context:{client:{clientName:'WEB',clientVersion:'2.20240726.00.00',hl:'en',gl:'US'}},url:pageUrl});
  const wraps=[
    u=>['https://corsproxy.io/?url='+encodeURIComponent(u),{}],
    u=>['https://api.allorigins.win/raw?url='+encodeURIComponent(u),{}]
  ];
  for(const w of wraps){
    try{
      const [pu]=w(target);
      const res=await fetchWithTimeout(pu,{method:'POST',headers:{'Content-Type':'application/json'},body},20000);
      if(!res.ok)continue;
      const txt=await res.text();
      const m=txt.match(/"browseId":"(UC[\w-]{20,})"/)||txt.match(/"(?:channelId|externalId)":"(UC[\w-]{20,})"/);
      if(m)return m[1];
    }catch(e){}
  }
  return'';
}
/* Resolve a handle/name to its UC… channel id. Try the resolve_url API first
   (small, consent-proof), then fall back to scraping the page through every
   proxy and finally the Jina reader. */
async function resolveYtChannelId(url){
  const direct=parseYtChannelId(url);if(direct)return direct;
  const u=ytTargetUrl(url);if(!u)return'';
  const api=await resolveYtViaApi(u);if(api)return api;
  for(const p of PROXIES){
    try{
      const res=await fetchWithTimeout(p(u),{},25000);
      if(!res.ok)continue;
      const raw=await res.text();
      const id=scanYtChannelId(raw);
      if(id)return id;
    }catch(e){}
  }
  try{
    const res=await fetchWithTimeout('https://r.jina.ai/'+u,{},20000);
    if(res.ok){const id=scanYtChannelId(await res.text());if(id)return id}
  }catch(e){}
  return'';
}
const YT_OK=t=>/<entry[\s>]/i.test(t);
const ytFeedUrl=channelId=>'https://www.youtube.com/feeds/videos.xml?channel_id='+channelId;
async function fetchYtVideos(channelId){
  return parseYtText(await fetchRawAcross(ytFeedUrl(channelId),YT_OK,9000,()=>rss2jsonXml(ytFeedUrl(channelId),'yt')));
}
function parseYtText(raw){
  const doc=new DOMParser().parseFromString(raw,'text/xml');
  const entries=[].slice.call(doc.getElementsByTagName('entry'),0,20);
  return entries.map(entry=>{
    const tx=t=>{const n=entry.getElementsByTagName(t)[0];return n?(n.textContent||'').trim():''};
    const videoId=tx('yt:videoId')||tx('videoId');if(!videoId)return null;
    const tn=entry.getElementsByTagName('media:thumbnail')[0];
    const thumb=(tn&&tn.getAttribute('url'))||('https://i.ytimg.com/vi/'+videoId+'/hqdefault.jpg');
    const alt=[].slice.call(entry.getElementsByTagName('link')).map(l=>l.getAttribute('href')||'').find(x=>/youtube\.com\/(shorts|watch)/.test(x))||'';
    const st=entry.getElementsByTagName('media:statistics')[0];const views=st?+(st.getAttribute('views')||0):0;
    const desc=tx('media:description').replace(/\s+/g,' ').slice(0,260);
    return{videoId,title:tx('title'),publishedMs:Date.parse(tx('published'))||0,thumb,short:/\/shorts\//.test(alt)||undefined,desc:desc||undefined,views:views||undefined};
  }).filter(Boolean);
}
function tmin(t){const m=/^(\d{1,2}):(\d{2})/.exec(t||'');return m?(+m[1])*60+(+m[2]):0}
function fmtClock(t){const m=/^(\d{1,2}):(\d{2})/.exec(t||'00:00');if(!m)return t||'';let h=+m[1];const ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+m[2]+' '+ap}
/* Roll out every slot occurrence across yesterday→tomorrow, then locate, for the
   selected slot, its most recent boundary (≤ now), the previous boundary (window
   start), and the end of its window (next boundary, capped at now). */
function briefWindow(slots,selId,now){
  const sorted=(slots||[]).slice().sort((a,b)=>tmin(a.time)-tmin(b.time));
  if(!sorted.length)return null;
  const nowTs=now.getTime(),occ=[];
  for(let off=-1;off<=1;off++){const d=new Date(now);d.setDate(d.getDate()+off);
    for(const s of sorted){const t=new Date(d);t.setHours(0,0,0,0);t.setMinutes(tmin(s.time));occ.push({slot:s,ts:t.getTime(),date:ymd(t)})}}
  occ.sort((a,b)=>a.ts-b.ts);
  let activeIdx=-1;for(let i=0;i<occ.length;i++)if(occ[i].ts<=nowTs)activeIdx=i;
  const activeSlotId=activeIdx>=0?occ[activeIdx].slot.id:sorted[sorted.length-1].id;
  const sel=selId||activeSlotId;
  let iIdx=-1;for(let i=0;i<occ.length;i++)if(occ[i].slot.id===sel&&occ[i].ts<=nowTs)iIdx=i;
  if(iIdx<0){ // selected slot hasn't occurred yet today → upcoming
    const up=occ.find(o=>o.slot.id===sel&&o.ts>nowTs);
    return{activeSlotId,sel,future:up?up.ts:null,start:0,end:0,key:''};
  }
  const inst=occ[iIdx],prev=occ[iIdx-1],next=occ[iIdx+1];
  return{activeSlotId,sel,future:null,start:prev?prev.ts:0,end:next?Math.min(next.ts,nowTs):nowTs,key:inst.date+'#'+sel,instTs:inst.ts};
}
function tgHandle(url){
  const s=String(url||'').trim().replace(/^@/,'');
  const m=s.match(/(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z0-9_]{3,})/i);
  if(m)return m[1];
  if(/^[A-Za-z0-9_]{3,}$/.test(s))return s;
  return'';
}
/* True only for a URL that will actually resolve in a browser — a real host with
   a dot and no stray spaces. Guards against turning a plain name like
   "Diary of a CEO" into a dead link such as "https://Diary of a CEO". */
function isNavigableUrl(u){try{const x=new URL(String(u));return!!x.hostname&&x.hostname.includes('.')&&!/\s/.test(String(u))}catch(e){return false}}
/* Always return a link the routine item can open. If we can't build a real URL
   for the source, fall back to a search on the right platform so tapping the
   item lands on the channel/site instead of nothing. */
function routineOpenUrl(kind,raw,name){
  const q=String(name||raw||'').trim();
  const ytSearch='https://www.youtube.com/results?search_query='+encodeURIComponent(q);
  const webSearch='https://www.google.com/search?q='+encodeURIComponent(q);
  if(kind==='youtube'){
    // trust an explicit @handle or a real youtube.com/youtu.be link; otherwise
    // a guessed handle can 404, so send people to YouTube search results.
    const explicit=/^@[\w.\-]+$/.test(raw)||/youtube\.com|youtu\.be/i.test(raw);
    if(explicit){const u=ytTargetUrl(raw);if(isNavigableUrl(u))return u}
    return ytSearch;
  }
  if(kind==='telegram'){
    const hnd=tgHandle(raw);if(hnd)return'https://t.me/'+hnd;
    const u=normalizeUrl(raw);return isNavigableUrl(u)?u:webSearch;
  }
  const u=normalizeUrl(raw);return isNavigableUrl(u)?u:webSearch;
}
const TG_OK=t=>/tgme_widget_message/.test(t);
const tgFeedUrl=handle=>'https://t.me/s/'+encodeURIComponent(handle);
async function fetchTelegram(handle){ // public channel preview at t.me/s/<handle>
  return parseTelegramText(await fetchRawAcross(tgFeedUrl(handle),TG_OK,9000));
}
function parseTelegramText(raw){
  const doc=new DOMParser().parseFromString(raw,'text/html');
  const msgs=[].slice.call(doc.querySelectorAll('.tgme_widget_message'));
  return msgs.map(m=>{
    const post=m.getAttribute('data-post')||'';
    const te=m.querySelector('.tgme_widget_message_text');
    let title=te?(te.textContent||'').trim():'';
    const time=m.querySelector('time[datetime]');
    const publishedMs=time?Date.parse(time.getAttribute('datetime'))||0:0;
    let thumb='';const ph=m.querySelector('.tgme_widget_message_photo_wrap,.tgme_widget_message_video_thumb');
    if(ph){const mt=(ph.getAttribute('style')||'').match(/url\(['"]?(.*?)['"]?\)/);if(mt)thumb=mt[1]}
    if(!title)title=thumb?'📷 Media post':'Post';
    const video=!!m.querySelector('.tgme_widget_message_video_thumb,.tgme_widget_message_video_player');
    return{id:post||String(publishedMs),title:title.slice(0,220),caption:title.length>220?title.slice(0,420):'',url:post?'https://t.me/'+post:((m.querySelector('a.tgme_widget_message_date')||{}).href||'https://t.me/'),publishedMs,thumb,video:video||undefined};
  }).filter(e=>e.publishedMs).sort((a,b)=>b.publishedMs-a.publishedMs).slice(0,25);
}
/* a post's picture for the Blogs magazine: media:content / media:thumbnail / an image enclosure /
   itunes:image, else the first <img> in the post body */
function feedImage(n,body,link){
  const abs=u=>{try{return u?new URL(u,link||undefined).href:''}catch(e){return''}};
  const attr=(tag,a)=>{const es=n.getElementsByTagName(tag);for(let i=0;i<es.length;i++){const v=es[i].getAttribute(a);const ty=es[i].getAttribute('type')||es[i].getAttribute('medium')||'image';if(v&&/image/i.test(ty))return v}return''};
  let u=attr('media:content','url')||attr('media:thumbnail','url')||attr('enclosure','url')||attr('itunes:image','href');
  if(!u&&body){const m=/<img[^>]+src=["']([^"']+)["']/i.exec(body);if(m)u=m[1].replace(/&amp;/g,'&')}
  u=abs(u);
  return/^https:\/\//.test(u)&&!/(feeds\.feedburner|pixel|tracking|gravatar|\.gif(\?|$))/i.test(u)?u.slice(0,600):'';
}
/* a longer plain-text caption for social posts (kept short enough for local storage) */
function feedCaption(body){
  if(!body)return'';
  const t=String(body).replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;|&rsquo;/g,'’').replace(/&[a-z#0-9]+;/gi,' ')
    .replace(/[ \t]+/g,' ').replace(/\s*\n\s*/g,'\n').trim();
  return t.length<=185?'':(t.length>420?t.slice(0,417).replace(/\s+\S*$/,'')+'…':t);
}
function feedExcerpt(body){
  if(!body)return'';
  const t=String(body).replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;|&rsquo;/g,'’').replace(/&[a-z#0-9]+;/gi,' ').replace(/\s+/g,' ').trim();
  return t.length>180?t.slice(0,177).replace(/\s+\S*$/,'')+'…':t;
}
function parseRssText(raw){ // RSS <item> or Atom <entry> — news, blogs, Reddit, bridges
  const doc=new DOMParser().parseFromString(raw,'text/xml');
  let nodes=[].slice.call(doc.getElementsByTagName('item')),atom=false;
  if(!nodes.length){nodes=[].slice.call(doc.getElementsByTagName('entry'));atom=true}
  return nodes.slice(0,25).map(n=>{
    const tx=t=>{const e=n.getElementsByTagName(t)[0];return e?(e.textContent||'').trim():''};
    let link='';
    if(atom){const ls=n.getElementsByTagName('link');for(let i=0;i<ls.length;i++){if((ls[i].getAttribute('rel')||'alternate')==='alternate'){link=ls[i].getAttribute('href')||'';break}}if(!link&&ls[0])link=ls[0].getAttribute('href')||''}
    else link=tx('link')||tx('guid');
    const body=tx('content:encoded')||tx('content')||tx('description')||tx('summary');
    const ttl0=tx('title');
    return{id:link||ttl0,title:(ttl0||(feedExcerpt(body)||'').slice(0,160)||'Post').slice(0,220),url:link,publishedMs:Date.parse(tx('pubDate')||tx('published')||tx('updated')||tx('dc:date'))||0,
      thumb:feedImage(n,body,link),excerpt:feedExcerpt(body),author:(tx('dc:creator')||tx('name')||'').slice(0,60),
      caption:feedCaption(body),videoSrc:((/<(?:source|video)[^>]+src=["'](https?:[^"']+)["']/i.exec(body)||[])[1]||'').replace(/&amp;/g,'&').slice(0,2000)||undefined,
      video:/<video[\s>]|\.mp4\b|v\.redd\.it/i.test(body)||[].slice.call(n.getElementsByTagName('enclosure')).concat([].slice.call(n.getElementsByTagName('media:content'))).some(x=>/video/i.test((x.getAttribute('type')||'')+(x.getAttribute('medium')||'')))||undefined};
  }).filter(e=>e.url).sort((a,b)=>b.publishedMs-a.publishedMs);
}
async function fetchRss(url){
  const raw=await fetchRawAcross(url,t=>/<(?:item|entry)[\s>]/i.test(t),9000,()=>rss2jsonXml(url,'rss'));
  return parseRssText(raw);
}
/* Fast fetch for feed discovery: race a direct request against every CORS
   proxy in parallel (short timeout each) instead of trying them one at a
   time — trades completeness for speed, since discoverFeed may need to
   probe several candidate URLs before finding a feed. */
async function fetchFast(url,ms){
  ms=ms||9000;
  const attempt=async fetcher=>{
    const res=await fetcher();
    if(!res.ok)throw new Error('http '+res.status);
    const text=await res.text();
    if(!text)throw new Error('empty response');
    return text;
  };
  return await Promise.any([
    attempt(()=>fetchWithTimeout(url,{},ms)),
    ...CORS_PROXIES.map(p=>attempt(()=>fetchWithTimeout(p(url),{},ms)))
  ]);
}
/* Resolve a page-or-feed URL to its best RSS/Atom feed URL for the Blogs section,
   or '' if none can be found (caller then treats it as a homepage bookmark). */
const BLOG_FEED_PATHS=['/feed','/rss.xml','/atom.xml','/index.xml','/feed.xml','/rss','/feeds/posts/default'];
const looksLikeFeed=t=>/<rss[\s>]|<feed[\s>]|<rdf:RDF[\s>]|<(?:item|entry)[\s>]/i.test(t||'');
async function discoverFeed(url){
  const base=normalizeUrl(url);
  if(!base)return'';
  let html='';
  try{html=await fetchFast(base)}catch(e){html=''}
  // 1) the pasted URL is already a feed
  if(html&&looksLikeFeed(html)){try{if(parseRssText(html).length)return base}catch(e){}}
  // 2) autodiscover via <link rel="alternate" type="application/rss+xml|atom+xml">
  if(html){
    try{
      const doc=new DOMParser().parseFromString(html,'text/html');
      const links=doc.querySelectorAll('link[rel~="alternate"][type]');
      for(let i=0;i<links.length;i++){
        const type=(links[i].getAttribute('type')||'').toLowerCase();
        if(type.indexOf('rss')>=0||type.indexOf('atom')>=0||type.indexOf('xml')>=0){
          const abs=absUrl(links[i].getAttribute('href')||'',base);
          if(abs)return abs;
        }
      }
    }catch(e){}
  }
  // 3) probe common feed paths — all candidates in parallel, first valid one wins
  let origin='';try{origin=new URL(base).origin}catch(e){origin=''}
  if(origin){
    const settled=await Promise.allSettled(BLOG_FEED_PATHS.map(async p=>{
      const text=await fetchFast(origin+p,7000);
      if(!looksLikeFeed(text)||!parseRssText(text).length)throw new Error('not a feed');
      return origin+p;
    }));
    for(let i=0;i<BLOG_FEED_PATHS.length;i++){
      if(settled[i].status==='fulfilled')return settled[i].value;
    }
  }
  return'';
}
/* Instagram / X / Threads: the GitHub feed job makes each account's feed with a free bridge and publishes
   it as social-feed/accounts/<platform>-<handle>.xml (scripts/build-social-feed.mjs); the same posts sit in
   the server snapshot under "social:<platform>:<handle>". An RSS.app link on the account is the backup. */
const BRIDGED_PLATS={instagram:1,x:1,threads:1};
const bridgedHandle=it=>(it&&BRIDGED_PLATS[it.platform]&&String(it.socialHandle||it.handle||'').replace(/^@/,''))||'';
const acctSlug=h=>String(h||'').toLowerCase().replace(/^@/,'').replace(/[^a-z0-9._-]+/g,'_').slice(0,80);
const bridgedSnapKey=(p,hd)=>'social:'+p+':'+acctSlug(hd);
function bridgedFeedUrl(p,hd){const{owner,repo}=repoSlug();return'https://raw.githubusercontent.com/'+owner+'/'+repo+'/social-feed/accounts/'+p+'-'+acctSlug(hd)+'.xml'}
function hasFeed(it){return(it.kind==='youtube'&&it.channelId)||(it.kind==='telegram'&&it.handle)||(it.kind==='rss'&&it.feedUrl)||!!bridgedHandle(it)}
const ytEntries=vs=>vs.map(x=>({id:x.videoId,title:x.title,url:'https://www.youtube.com/watch?v='+x.videoId,publishedMs:x.publishedMs,thumb:x.thumb,short:x.short||undefined,excerpt:x.desc||undefined,views:x.views||undefined}));
const fmtViews=n=>!n?'':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1).replace(/\.0$/,'')+'M views':n>=1e3?(n/1e3).toFixed(n>=1e4?0:1).replace(/\.0$/,'')+'K views':n+' views';
const isShortEntry=e=>!!(e&&(e.short||/\/shorts\//.test(e.url||'')));
/* What to fetch and how to read it, for a source — shared by the one-by-one path and the batch path. */
function feedSpec(it){
  const bh=bridgedHandle(it);
  if(bh)return{url:bridgedFeedUrl(it.platform,bh),key:bridgedSnapKey(it.platform,bh),bridged:true,parse:parseRssText};
  if(it.kind==='youtube'&&it.channelId)return{url:ytFeedUrl(it.channelId),parse:raw=>ytEntries(parseYtText(raw))};
  if(it.kind==='telegram'&&it.handle)return{url:tgFeedUrl(it.handle),parse:parseTelegramText};
  if(it.kind==='rss'&&it.feedUrl)return{url:it.feedUrl,parse:parseRssText};
  return null;
}
/* One request to your own proxy for many feeds; the proxy fetches them in
   parallel at the edge. Resolves to {url: body}. Throws if the proxy has no
   batch endpoint, so callers can fall back to fetching one by one. */
async function fetchBatchViaOwnProxy(urls,ms){
  const base=getFeedProxy();if(!base)throw new Error('no own proxy');
  const root=base.replace(/[?&]?url=?$/,'').replace(/[?&]$/,'');
  const out={};
  for(let i=0;i<urls.length;i+=12){ // keep the request URL comfortably short
    const chunk=urls.slice(i,i+12);
    const res=await fetchWithTimeout(root+(root.includes('?')?'&':'?')+chunk.map(u=>'u='+encodeURIComponent(u)).join('&'),{},ms||15000);
    if(!res.ok)throw new Error('batch '+res.status);
    const j=await res.json();
    if(!j||!Array.isArray(j.results))throw new Error('no batch endpoint');
    j.results.forEach(r=>{if(r&&r.ok&&r.body)out[r.url]=r.body});
  }
  return out;
}
/* Server-side snapshot: .github/workflows/refresh-feeds.yml fetches every source
   from GitHub's servers and publishes feeds.json on the `feeds-data` branch.
   Reading it needs no proxy and is one small request. Resolves to
   {at, feeds:{url:{at,body}}} or null when it is not set up / unreachable. */
function repoSlug(){
  let owner='nazeershaik6033-gif',repo='Instapaper';
  try{const h=location.hostname;if(/\.github\.io$/i.test(h)){owner=h.split('.')[0];const seg=location.pathname.split('/')[1];if(seg)repo=seg}}catch(e){}
  return{owner,repo};
}
function feedsSnapshotUrl(){
  const{owner,repo}=repoSlug();
  return'https://raw.githubusercontent.com/'+owner+'/'+repo+'/feeds-data/feeds.json?t='+Math.floor(Date.now()/60000);
}
const SNAP_OK_KEY='insta_snapshot_ok';
const snapshotWasSeen=()=>{try{return localStorage.getItem(SNAP_OK_KEY)==='1'}catch(e){return false}};
/* Every feed URL the routine reads — what the GitHub job needs in routine-sources.json. */
function sourceUrlsOf(brief){
  return[...new Set(((brief&&brief.items)||[]).map(it=>{const sp=feedSpec(it);return sp&&!sp.bridged?sp.url:null}).filter(Boolean))];
}
/* One tap to set up (or update) server-side refresh. First time: GitHub's "new file" page with
   routine-sources.json already filled in — just press Commit. After that the file exists, so the
   list goes to the clipboard and the file's edit page opens to paste into. */
/* Social accounts (Telegram, Instagram, X, …) for your own RSS feed (scripts/build-social-feed.mjs).
   Instagram and X need an RSS.app link pasted into the account; without one they're listed so the
   app can say which ones are missing. */
/* An account added as a plain link (e.g. by "Add to My Routine") still belongs to its app: read the app and
   handle from the link, so it gets the same free feed, sync and status as one added by hand.
   A bare app shortcut (https://x.com, instagram.com) has no handle and stays a shortcut. */
const NOT_HANDLES=/^(p|reel|reels|tv|explore|stories|accounts|home|i|search|hashtag|share|intent|messages|notifications|settings|direct|about|legal|login|signup)$/i;
function socialFromLink(it){
  if(!it||it.platform||it.kind==='youtube'||it.kind==='telegram')return null;
  const u=String(it.url||it.feedUrl||'');let p='';
  if(/instagram\.com\//i.test(u))p='instagram';else if(/\/\/(www\.)?(x|twitter)\.com\//i.test(u))p='x';else if(/threads\.(net|com)\//i.test(u))p='threads';
  if(!p)return null;
  const m=/(?:instagram\.com|x\.com|twitter\.com|threads\.(?:net|com))\/@?([\w.]{1,40})\/?(?:[?#].*)?$/i.exec(u.trim());
  if(!m||NOT_HANDLES.test(m[1]))return null;
  return{platform:p,socialHandle:m[1].replace(/\.$/,'')};
}
const fixSocialItem=it=>{const f=socialFromLink(it);return f?{...it,...f}:it};
function socialAccountsOf(brief){
  const out=[],seen=new Set();
  ((brief&&brief.items)||[]).forEach(it0=>{
    const it=fixSocialItem(it0);let a=null;
    if(it.kind==='telegram'&&it.handle)a={id:it.id,platform:'telegram',handle:it.handle,name:it.name||'@'+it.handle,profile:'https://t.me/'+it.handle};
    else if(it.platform&&SOCIAL[it.platform]&&(it.socialHandle||it.handle||(it.kind==='rss'&&it.feedUrl)))a={id:it.id,platform:it.platform,handle:it.socialHandle||it.handle||'',name:it.name||'',profile:it.url||'',feed:it.kind==='rss'?(it.feedUrl||''):''};
    if(!a)return;const k=a.platform+':'+(a.handle||a.feed).toLowerCase();if(seen.has(k))return;seen.add(k);out.push(a);
  });
  return out;
}
/* auto-paper: the YouTube channels in the groups you picked (My Routine → ⋯ → Auto-paper); the feed job sends their new
   long videos to Whisper on your Mac (scripts/auto-transcribe.mjs) */
const autoChannelsOf=brief=>{const gs=new Set((brief&&brief.autoGroups)||[]);if(!gs.size)return[];
  return[...new Set(((brief&&brief.items)||[]).filter(it=>it.kind==='youtube'&&it.channelId&&gs.has(it.groupId)).map(it=>it.channelId))]};
const sourcesPayload=brief=>{const accounts=socialAccountsOf(brief).map(({id,...a})=>a);const auto=autoChannelsOf(brief);const o={urls:sourceUrlsOf(brief)};if(accounts.length)o.accounts=accounts;if(auto.length)o.auto=auto;return o};
const sourcesJson=brief=>JSON.stringify(sourcesPayload(brief),null,1);
/* the custom feed's links + each account's status, published by the server job */
function socialFeedIndexUrl(){const{owner,repo}=repoSlug();return'https://raw.githubusercontent.com/'+owner+'/'+repo+'/social-feed/index.json?t='+Math.floor(Date.now()/60000)}
/* ---------- profile pictures: channel logos / account pictures found by the GitHub job (scripts/fetch-avatars.mjs),
   published as social-feed/avatars.json (+ avatars/*.jpg for Instagram / X). Cached here, re-read at most hourly. ---------- */
const AV_KEY='insta_avatars_v1';
const avStore={map:(()=>{try{return JSON.parse(localStorage.getItem(AV_KEY)||'null')||{}}catch(e){return{}}})(),at:0,subs:new Set()};
function avatarBase(){const{owner,repo}=repoSlug();return'https://raw.githubusercontent.com/'+owner+'/'+repo+'/social-feed/'}
function loadAvatars(force){
  if(!force&&Date.now()-avStore.at<3600e3)return;avStore.at=Date.now();
  fetchWithTimeout(avatarBase()+'avatars.json?t='+Math.floor(Date.now()/3600e3),{cache:'no-store'},9000).then(r=>r.ok?r.json():null).then(j=>{
    if(!j||typeof j!=='object')return;avStore.map=j;try{localStorage.setItem(AV_KEY,JSON.stringify(j))}catch(e){}avStore.subs.forEach(f=>f())},()=>{});
}
function avatarKey(it0){
  const it=fixSocialItem(it0||{}),p=srcOf(it);
  if(p==='youtube')return it.channelId?'youtube:'+it.channelId:'';
  if(p==='telegram'){const hd=it.handle||tgHandle(it.url||'');return hd?'telegram:'+acctSlug(hd):''}
  const hd=bridgedHandle(it)||it.socialHandle;return hd?p+':'+acctSlug(hd):'';
}
function avatarOf(it){const k=avatarKey(it),o=k&&avStore.map[k];if(!o||!o.src)return'';return/^https?:/.test(o.src)?o.src:avatarBase()+o.src}
function useAvatars(){const [,f]=useState(0);useEffect(()=>{const g=()=>f(x=>x+1);avStore.subs.add(g);loadAvatars(false);return()=>avStore.subs.delete(g)},[]);return avStore.map}
/* the picture inside a ring, or the given fallback (a letter) when there is none or it fails to load */
function AvatarPic({it,fallback,style}){
  const u=avatarOf(it);const [bad,setBad]=useState('');
  if(!u||bad===u)return fallback;
  return h('img',{src:u,alt:'',loading:'lazy',decoding:'async',referrerPolicy:'no-referrer',onError:()=>setBad(u),draggable:false,
    style:Object.assign({width:'100%',height:'100%',borderRadius:'50%',objectFit:'cover',display:'block'},style||{})});
}
window.AvatarPic=AvatarPic;
function sourcesGithubUrl(brief,exists,inline){
  const{owner,repo}=repoSlug(),base='https://github.com/'+owner+'/'+repo;
  if(exists)return base+'/edit/main/routine-sources.json';
  const u=base+'/new/main?filename=routine-sources.json';
  return inline===false?u:u+'&value='+encodeURIComponent(sourcesJson(brief));
}
/* GitHub fails on very long query strings (a long source list opens a blank or error page),
   so past a safe length the list goes to the clipboard and the page opens empty to paste into. */
const GH_URL_MAX=3500;
/* One tap: GitHub opens a ready-made issue holding your sources; press "Submit new issue" and the
   server job applies it (and closes the issue) within 15 minutes. No file to edit, no token. */
const sourcesCompact=brief=>JSON.stringify(sourcesPayload(brief));
/* What actually travels to GitHub (issue link or workflow input): a short form so a long list still fits in a link.
   {"v":2,"yt":[channel ids],"u":[other feed urls],"a":[[app,handle,name?,feed?]],"auto":[...]}
   scripts/apply-sources.mjs turns it back into the full routine-sources.json (profile links rebuilt from the handle). */
/* which My Routine tab an app opens on: Settings → My Routine; social apps default to Reels, YouTube to Feed */
const routineDefaultTab=(S,app)=>{const v=((S&&S.routineDefaultTab)||{})[app];return v==='feed'||v==='reels'?v:(app==='youtube'||app==='web'||app==='all'?'feed':'reels')};
const WIRE_P={instagram:'i',x:'x',telegram:'t',threads:'th',bluesky:'b',mastodon:'m',reddit:'r',substack:'s'};
function sourcesWire(brief){
  const o=sourcesPayload(brief),yt=[],u=[];
  (o.urls||[]).forEach(x=>{const m=/^https:\/\/www\.youtube\.com\/feeds\/videos\.xml\?channel_id=([\w-]+)$/.exec(x);m?yt.push(m[1]):u.push(x)});
  const a=(o.accounts||[]).map(x=>{const nm=String(x.name||'').replace(/\s*·\s*\w+$/,'').trim();
    const row=[WIRE_P[x.platform]||x.platform,x.handle||''];const keepName=nm&&nm.replace(/^@/,'').toLowerCase()!==String(x.handle||'').toLowerCase();
    if(keepName||x.feed)row.push(keepName?nm:'');if(x.feed)row.push(x.feed);return row});
  const w={v:2};if(yt.length)w.yt=yt;if(u.length)w.u=u;if(a.length)w.a=a;if(o.auto&&o.auto.length)w.auto=o.auto;
  return JSON.stringify(w);
}
function sourcesIssueUrl(brief,withBody,wire){
  const{owner,repo}=repoSlug(),u='https://github.com/'+owner+'/'+repo+'/issues/new?title='+encodeURIComponent('sources: update');
  return withBody?u+'&body='+encodeURIComponent('```json\n'+(wire||sourcesWire(brief))+'\n```'):u;
}
/* ---------- what the feed server already has ----------
   The GitHub job only fetches what is in routine-sources.json on main. Everything else falls back to public
   proxies on the phone, which are often blocked — that is why sources "don't fetch". The app reads the server's
   list (raw.githubusercontent.com allows CORS), works out what is missing, and sends only the difference:
   a short "changes" issue fits in a link even when the whole list would not (the old route copied a long list
   to the clipboard, and an issue opened without pasting it came through empty). */
const srvStore={st:{at:0,j:null,err:''},subs:new Set(),p:null,
  set(p){this.st=Object.assign({},this.st,p);this.subs.forEach(f=>f())}};
function loadServerSources(force){
  if(!force&&srvStore.st.j&&Date.now()-srvStore.st.at<60000)return Promise.resolve(srvStore.st.j);
  if(srvStore.p)return srvStore.p;
  const{owner,repo}=repoSlug();
  srvStore.p=fetchWithTimeout('https://raw.githubusercontent.com/'+owner+'/'+repo+'/main/routine-sources.json?t='+Math.floor(Date.now()/30000),{cache:'no-store'},9000)
    .then(r=>r.ok?r.json():(r.status===404?{urls:[],accounts:[]}:null))
    .then(j=>{srvStore.p=null;if(j&&Array.isArray(j.urls)){srvStore.set({at:Date.now(),j,err:''});return j}srvStore.set({err:'unreadable'});return srvStore.st.j},
      e=>{srvStore.p=null;srvStore.set({err:String(e&&e.message||e)});return srvStore.st.j});
  return srvStore.p;
}
function useServerSources(){const [,f]=useState(0);useEffect(()=>{const g=()=>f(x=>x+1);srvStore.subs.add(g);loadServerSources(false);
  const iv=setInterval(()=>{if(!document.hidden)loadServerSources(false)},90000);return()=>{srvStore.subs.delete(g);clearInterval(iv)}},[]);return srvStore.st}
const acctKeyOf=a=>a.platform+':'+String(a.handle||a.feed||'').replace(/^@/,'').toLowerCase();
/* {add:{urls,accounts}, rm:{urls,accounts}} between the app's list and the server's; null when the server list is unknown */
function sourcesDiff(brief,server){
  if(!server)return null;
  const loc=sourcesPayload(brief);const lu=new Set(loc.urls||[]),su=new Set(server.urls||[]);
  const la=new Map((loc.accounts||[]).map(a=>[acctKeyOf(a),a])),sa=new Map((server.accounts||[]).map(a=>[acctKeyOf(a),a]));
  /* an account whose RSS.app backup link changed counts as an add (the job replaces it) */
  const addA=[...la].filter(([k,a])=>!sa.has(k)||(a.feed||'')!==(sa.get(k).feed||'')).map(x=>x[1]);
  const autoSame=JSON.stringify((loc.auto||[]).slice().sort())===JSON.stringify((server.auto||[]).slice().sort());
  return{add:{urls:[...lu].filter(u=>!su.has(u)),accounts:addA},rm:{urls:[...su].filter(u=>!lu.has(u)),accounts:[...sa].filter(([k])=>!la.has(k)).map(x=>x[1])},
    auto:loc.auto||[],autoSame};
}
const diffCount=d=>d?d.add.urls.length+d.add.accounts.length:0;
const diffEmpty=d=>!!d&&!diffCount(d)&&!d.rm.urls.length&&!d.rm.accounts.length&&d.autoSame;
/* the short form, as changes: {"v":3,"add":{"yt":[],"u":[],"a":[]},"rm":{…},"auto":[…]} — scripts/apply-sources.mjs merges it */
function sourcesDiffWire(d){
  const side=x=>{const yt=[],u=[];x.urls.forEach(v=>{const m=/^https:\/\/www\.youtube\.com\/feeds\/videos\.xml\?channel_id=([\w-]+)$/.exec(v);m?yt.push(m[1]):u.push(v)});
    const a=x.accounts.map(r=>{const row=[WIRE_P[r.platform]||r.platform,r.handle||''];if(r.feed)row.push('',r.feed);return row});
    const o={};if(yt.length)o.yt=yt;if(u.length)o.u=u;if(a.length)o.a=a;return o};
  const w={v:3,add:side(d.add),rm:side(d.rm)};if(!d.autoSame)w.auto=d.auto;
  return JSON.stringify(w);
}
/* which of the app's sources the server doesn't fetch yet (for the "not on the server" line and Accounts) */
function unsyncedIds(brief,server){
  if(!server)return new Set();
  const su=new Set(server.urls||[]),sa=new Set((server.accounts||[]).map(acctKeyOf));const out=new Set();
  ((brief&&brief.items)||[]).forEach(it0=>{const it=fixSocialItem(it0);const sp=feedSpec(it);if(!sp)return;
    if(!sp.bridged){if(!su.has(sp.url))out.add(it.id);return}
    if(!sa.has(it.platform+':'+String(bridgedHandle(it)).toLowerCase()))out.add(it.id)});
  return out;
}
/* ---------- sources sync ----------
   With a GitHub token (the same one transcripts use, "Actions: Read and write") the app sends your
   sources straight to the feed job: it starts the "Refresh feeds (every 15 min)" workflow with them as
   input, which writes routine-sources.json and rebuilds the feeds at once. No GitHub page, no issue.
   It runs by itself a few seconds after accounts, links or sources change. */
let GH_TOKEN_NOW=''; // App keeps this current
const LOOP_WF='refresh-feeds-loop.yml',SYNC_KEY='insta_sources_sync_v1';
const syncStore={
  st:(()=>{try{return JSON.parse(localStorage.getItem(SYNC_KEY)||'null')||{}}catch(e){return{}}})(),subs:new Set(),
  set(p){this.st=Object.assign({},this.st,p);try{localStorage.setItem(SYNC_KEY,JSON.stringify(this.st))}catch(e){}this.subs.forEach(f=>f())}
};
function useSourcesSync(){const [,f]=useState(0);useEffect(()=>{const g=()=>f(x=>x+1);syncStore.subs.add(g);return()=>syncStore.subs.delete(g)},[]);return syncStore.st}
const sourcesSig=brief=>{const t=sourcesCompact(brief);let n=0;for(let i=0;i<t.length;i++)n=(n*31+t.charCodeAt(i))|0;return String(n)};
const hasSources=brief=>!!(sourceUrlsOf(brief).length||socialAccountsOf(brief).length);
let syncWatchT=null;
async function syncSourcesNow(brief){
  if(!GH_TOKEN_NOW)throw new Error('Add a GitHub token first.');
  if(!hasSources(brief))throw new Error('Add a YouTube, Telegram, Instagram, X or Substack source first.');
  const body=sourcesWire(brief),sig=sourcesSig(brief);
  if(body.length>60000)throw new Error('Too many sources to send in one go. Use “Copy my sources” instead.');
  syncStore.set({state:'sending',sig,err:'',runUrl:''});
  const S={ghToken:GH_TOKEN_NOW};
  const send=ref=>ghApi(S,'/actions/workflows/'+LOOP_WF+'/dispatches',{method:'POST',wfName:'Refresh feeds (every 15 min)',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref,inputs:{sources:body}})});
  try{
    try{await send('main')}
    catch(e){
      if(e.status===422&&/unexpected input/i.test(e.message))throw new Error('The feed job on GitHub is older than this app. Merge the latest update into main, then tap Sync again.');
      if(e.status!==422)throw e;
      if(!ghDefaultBranch){const r=await ghApi(S,'');ghDefaultBranch=(await r.json()).default_branch||'main'}
      if(ghDefaultBranch==='main')throw e;
      await send(ghDefaultBranch);
    }
    syncStore.set({state:'building',sig,sentSig:sig,sentAt:Date.now(),appliedAt:0,err:'',runUrl:'',social:socialAccountsOf(brief).length>0});
    watchSync();
  }catch(e){syncStore.set({state:'error',sig,err:String(e&&e.message||e)});throw e}
}
/* follow the run: rejected (its apply step failed) or live (the feed was rebuilt after the apply step finished) */
function watchSync(){
  clearTimeout(syncWatchT);
  const tick=async()=>{
    const st=syncStore.st;if(st.state!=='building')return;
    const age=Date.now()-(st.sentAt||0);
    let after=st.appliedAt||0;
    if(GH_TOKEN_NOW)try{
      const r=await ghApi({ghToken:GH_TOKEN_NOW},'/actions/workflows/'+LOOP_WF+'/runs?event=workflow_dispatch&per_page=5',{wfName:'Refresh feeds (every 15 min)'});
      const run=((await r.json()).workflow_runs||[]).find(x=>Date.parse(x.created_at)>=st.sentAt-90000);
      if(run){
        const jr=await ghApi({ghToken:GH_TOKEN_NOW},'/actions/runs/'+run.id+'/jobs',{});
        const steps=(((await jr.json()).jobs||[])[0]||{}).steps||[];
        const ap=steps.find(x=>/apply sources/i.test(x.name));
        if(ap&&ap.conclusion==='failure'){syncStore.set({state:'error',err:'GitHub couldn’t apply your sources. Open the job log to see why.',runUrl:run.html_url});return}
        if(run.status==='completed'&&run.conclusion!=='success'&&run.conclusion!=='cancelled'){syncStore.set({state:'error',err:'The feed job stopped ('+run.conclusion+').',runUrl:run.html_url});return}
        if(ap&&ap.conclusion==='success'&&ap.completed_at)after=Date.parse(ap.completed_at);
        syncStore.set({runUrl:run.html_url,appliedAt:after});
      }
    }catch(e){}
    if(after){
      try{
        const r=await fetchWithTimeout(socialFeedIndexUrl(),{cache:'no-store'},9000);
        if(r.ok){const j=await r.json();if(j&&j.builtAt>=after){syncStore.set({state:'live',liveAt:j.builtAt,okN:(j.accounts||[]).filter(a=>a.status==='ok').length,allN:(j.accounts||[]).length});return}}
      }catch(e){}
      if(!st.social)try{const snap=await fetchFeedsSnapshot(true);if(snap&&+snap.at>=after){syncStore.set({state:'live',liveAt:+snap.at,okN:0,allN:0});return}}catch(e){}
    }
    if(age>12*60000){syncStore.set({state:'sent'});return} // applied, but nothing new published yet: stop asking
    syncWatchT=setTimeout(tick,age<120000?12000:30000);
  };
  syncWatchT=setTimeout(tick,15000);
}
if(syncStore.st.state==='building'||syncStore.st.state==='sending'){
  if(Date.now()-(syncStore.st.sentAt||0)<12*60000){syncStore.st.state='building';setTimeout(watchSync,3000)}else syncStore.st.state='sent';
}
/* App: send automatically a few seconds after the list changes (only with a token; a failed send waits for a tap) */
function useSourcesAutoSync(brief,token){
  const sig=sourcesSig(brief);
  useEffect(()=>{
    if(!token||!hasSources(brief))return;
    const st=syncStore.st;
    if(st.sentSig===sig||st.state==='sending'||(st.state==='error'&&st.sig===sig))return;
    const t=setTimeout(()=>{syncSourcesNow(brief).catch(()=>{})},6000);
    return()=>clearTimeout(t);
  },[sig,token]);
}
/* ---------- Miniflux: your own reader server (https://miniflux.app) ----------
   Settings → Miniflux: paste its address and an API key, and the app adds every My Routine source and blog to it
   (only what's missing; it never removes anything). Miniflux's API allows calls from any website, so this goes
   straight from the phone, no GitHub needed. Instagram / X / Threads / Telegram are added as the per-account feeds
   the GitHub job publishes (free bridge first, RSS.app backup), since Miniflux can't read those apps itself. */
const MF_KEY='insta_miniflux_v1';
const MF_INSTALL_CMD=(()=>{const{owner,repo}=repoSlug();return'curl -fsSL https://raw.githubusercontent.com/'+owner+'/'+repo+'/main/miniflux/install.sh | sudo bash'})();
const MF_INSTALL_MAC=(()=>{const{owner,repo}=repoSlug();return'curl -fsSL https://raw.githubusercontent.com/'+owner+'/'+repo+'/main/miniflux/install-mac.sh | bash'})();
const mfStore={
  st:(()=>{try{return JSON.parse(localStorage.getItem(MF_KEY)||'null')||{}}catch(e){return{}}})(),subs:new Set(),
  set(p){this.st=Object.assign({},this.st,p);try{localStorage.setItem(MF_KEY,JSON.stringify(this.st))}catch(e){}this.subs.forEach(f=>f())}
};
function useMiniflux(){const [,f]=useState(0);useEffect(()=>{const g=()=>f(x=>x+1);mfStore.subs.add(g);return()=>mfStore.subs.delete(g)},[]);return mfStore.st}
const mfBase=u=>{let v=String(u||'').trim().replace(/\/+$/,'').replace(/\/v1$/,'');if(v&&!/^https?:\/\//i.test(v))v='https://'+v;return v};
async function mfApi(cfg,path,opts){
  const base=mfBase(cfg.url);if(!base||!cfg.token)throw new Error('Add your Miniflux address and API key first.');
  if(/^http:\/\//i.test(base)&&location.protocol==='https:'&&!/^http:\/\/(localhost|127\.)/i.test(base))
    throw new Error('Use an https:// address for Miniflux. This app runs on https, and browsers block plain http from it.');
  let r;
  try{r=await fetchWithTimeout(base+'/v1'+path,Object.assign({},opts||{},{headers:{'X-Auth-Token':cfg.token,'Content-Type':'application/json'}}),20000)}
  catch(e){throw new Error(/\.ts\.net$/i.test(base.replace(/^https?:\/\//,''))
    ?'Can’t reach your Miniflux. Switch Tailscale on on this phone (signed in to the same account as your Mac), and check the Mac is on and awake.'
    :'Can’t reach '+base.replace(/^https?:\/\//,'')+'. Is Miniflux running, and is the address right?')}
  const t=await r.text();
  if(r.status===401||r.status===403)throw new Error('Miniflux refused the API key. Make a new one in Miniflux → Settings → API Keys.');
  if(!r.ok){let m='';try{m=JSON.parse(t).error_message||''}catch(e){}throw Object.assign(new Error(m||('Miniflux answered '+r.status)),{status:r.status})}
  return t?JSON.parse(t):null;
}
/* every feed that belongs in Miniflux, with its category */
async function minifluxWanted(data){
  const want=new Map(),add=(u,c)=>{if(u&&/^https?:\/\//i.test(u)&&!want.has(u))want.set(u,c)};
  let ix=null;try{const r=await fetchWithTimeout(socialFeedIndexUrl(),{cache:'no-store'},9000);if(r.ok)ix=await r.json()}catch(e){}
  let waiting=0;
  ((data.brief&&data.brief.items)||[]).forEach(it=>{
    const p=srcOf(it);
    if(p==='youtube'){if(it.channelId)add(ytFeedUrl(it.channelId),'YouTube');return}
    if(p==='telegram'||BRIDGED_PLATS[p]){
      const hd=p==='telegram'?(it.handle||tgHandle(it.url)):bridgedHandle(it);if(!hd)return;
      const st=ix&&(ix.accounts||[]).find(a=>a.platform===p&&String(a.handle||'').toLowerCase()===hd.toLowerCase());
      if(st&&st.status==='ok'&&st.accountFeed)add(st.accountFeed,PLAT_NAME[p]);else waiting++; // its feed isn't published yet
      return;
    }
    if(it.kind==='rss'&&it.feedUrl)add(it.feedUrl,PLAT_NAME[p]||'Web');
  });
  (data.feeds||[]).forEach(f=>{if(f.feedUrl)add(f.feedUrl,/substack/i.test(f.feedUrl)?'Substack':'Blogs')});
  return{want,waiting};
}
const minifluxSig=data=>{const t=sourcesCompact(data.brief||{})+'|'+(data.feeds||[]).map(f=>f.feedUrl||'').join(',');let n=0;for(let i=0;i<t.length;i++)n=(n*31+t.charCodeAt(i))|0;return String(n)};
let mfRunning=false;
async function minifluxSyncNow(data,cfg){
  if(mfRunning)return null;mfRunning=true;
  const sig=minifluxSig(data);
  mfStore.set({state:'sending',err:'',progress:''});
  try{
    const{want,waiting}=await minifluxWanted(data);
    const have=new Set((await mfApi(cfg,'/feeds')||[]).map(f=>f.feed_url));
    const cats=new Map((await mfApi(cfg,'/categories')||[]).map(c=>[String(c.title).toLowerCase(),c.id]));
    const catId=async t=>{const k=t.toLowerCase();if(!cats.has(k))cats.set(k,(await mfApi(cfg,'/categories',{method:'POST',body:JSON.stringify({title:t})})).id);return cats.get(k)};
    const todo=[...want].filter(([u])=>!have.has(u));let added=0;const failed=[];
    for(const[u,c]of todo){
      try{await mfApi(cfg,'/feeds',{method:'POST',body:JSON.stringify({feed_url:u,category_id:await catId(c)})});added++}
      catch(e){if(!(e.status===400&&/already|exist/i.test(e.message)))failed.push({url:u,why:e.message})}
      mfStore.set({progress:(added+failed.length)+' of '+todo.length});
    }
    const res={state:'done',at:Date.now(),added,failed:failed.length,failedList:failed.slice(0,8),total:want.size+0,inMiniflux:have.size+added,waiting,sig,progress:''};
    mfStore.set(res);return res;
  }catch(e){mfStore.set({state:'error',err:String(e&&e.message||e),errSig:sig,progress:''});throw e}
  finally{mfRunning=false}
}
/* App: once connected, add new sources a few seconds after they change (and retry accounts still waiting for their feed) */
function useMinifluxAutoSync(data,S){
  const sig=minifluxSig(data);
  useEffect(()=>{
    if(!S.mfUrl||!S.mfToken||S.mfAuto===false)return;
    const st=mfStore.st;
    if(st.state==='sending'||(st.state==='error'&&st.errSig===sig))return;
    if(st.sig===sig&&!(st.waiting&&Date.now()-(st.at||0)>30*60000))return;
    const t=setTimeout(()=>{minifluxSyncNow(data,{url:S.mfUrl,token:S.mfToken}).catch(()=>{})},8000);
    return()=>clearTimeout(t);
  },[sig,S.mfUrl,S.mfToken,S.mfAuto]);
}
/* Settings → Miniflux */
function MinifluxBox({T,S,data,set,toastFn}){
  const st=useMiniflux();
  const [url,setUrl]=useState(S.mfUrl||st.prefill||''),[tok,setTok]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[me,setMe]=useState(null);
  const cfg={url:S.mfUrl,token:S.mfToken};const on=!!(S.mfUrl&&S.mfToken);
  const small={fontSize:12.5,color:T.sub,lineHeight:1.55};
  const inp={width:'100%',boxSizing:'border-box',padding:'11px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:16,marginBottom:8};
  const btn=(primary)=>({padding:'11px 16px',borderRadius:skR(10),background:primary?T.accent:T.card,color:primary?T.onAccent:T.fg,fontSize:14.5,fontWeight:650,border:primary?'none':'1px solid '+T.hair});
  useEffect(()=>{if(!on)return;let alive=true;
    Promise.all([mfApi(cfg,'/me'),mfApi(cfg,'/feeds')]).then(([u,fs])=>{if(alive)setMe({name:u&&u.username,feeds:(fs||[]).length})},e=>{if(alive)setErr(e.message)});
    return()=>{alive=false}},[S.mfUrl,S.mfToken,st.at]);
  const connect=async()=>{
    const c={url:mfBase(url),token:tok.trim()};setBusy(true);setErr('');
    try{const u=await mfApi(c,'/me');set({mfUrl:c.url,mfToken:c.token,mfAuto:true});setTok('');setUrl(c.url);
      toastFn('Connected to Miniflux as '+(u&&u.username||'you')+'. Adding your sources…');
      setTimeout(()=>minifluxSyncNow(data,c).catch(()=>{}),300);
    }catch(e){setErr(e.message)}
    setBusy(false);
  };
  const syncNow=()=>minifluxSyncNow(data,cfg).then(r=>r&&toastFn('Miniflux: '+r.added+' added'+(r.failed?', '+r.failed+' failed':'')),e=>toastFn(String(e&&e.message||e)));
  const status=st.state==='sending'?'Adding your sources…'+(st.progress?' '+st.progress:'')
    :st.state==='error'?st.err
    :st.state==='done'?'Last sync '+fmtAgo(st.at)+': '+(st.added?st.added+' added':'nothing new to add')+(st.failed?', '+st.failed+' failed':'')+(st.waiting?'. '+(st.waiting===1?'1 social account is waiting for its free feed; it goes in once that’s published.':st.waiting+' social accounts are waiting for their free feeds; they go in once those are published.'):'.'):'';
  const{owner,repo}=repoSlug();
  const guide='https://github.com/'+owner+'/'+repo+'/blob/main/miniflux/README.md';
  return h('div',{style:{padding:'0 20px 16px'}},
    h('div',{style:{...small,marginBottom:12}},'Miniflux is a free, open-source feed reader you run yourself. Connect it here and the app adds every My Routine source and blog to it: YouTube, Substack, Telegram, Instagram, X and websites, sorted into categories. It only ever adds, never deletes. Read them in Miniflux’s web app, or in Reeder, NetNewsWire or ReadKit through Miniflux’s Fever / Google Reader API.'),
    on?h(Fragment,null,
      h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'12px',borderRadius:skR(12),background:T.card,border:'1px solid '+T.hair,marginBottom:10}},
        h('span',{style:{width:9,height:9,borderRadius:skR(5),flexShrink:0,background:err||st.state==='error'?'#c2410c':'#2f9e44'}}),
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontSize:14.5,fontWeight:650,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},S.mfUrl.replace(/^https?:\/\//,'')),
          h('div',{style:{fontSize:12.5,color:err?'#c2410c':T.sub}},err?err:me?'Connected as '+(me.name||'you')+' · '+me.feeds+(me.feeds===1?' feed':' feeds')+' in Miniflux':'Checking…'),
          /\.ts\.net/i.test(S.mfUrl)?h('div',{style:{fontSize:12.5,color:T.sub,marginTop:2}},'🎬 Reels from your Mac: '+((window.EVOLVE_REELS||{}).ok?'on (Instagram reels play in the app)':'not answering (Mac off, or run the install command again to add it)')):null)),
      status?h('div',{style:{display:'flex',gap:8,alignItems:'flex-start',...small,color:st.state==='error'?'#c2410c':T.sub,marginBottom:10}},st.state==='sending'?h(Spinner,{T,size:14}):null,h('span',null,status)):null,
      st.state==='done'&&st.failedList&&st.failedList.length?h('div',{style:{...small,marginBottom:10}},'Miniflux couldn’t read: ',st.failedList.map(f=>domainOf(f.url)||f.url).join(', ')):null,
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}},
        h('button',{onClick:syncNow,disabled:st.state==='sending',className:'act95',style:{...btn(true),opacity:st.state==='sending'?.5:1}},'Add my sources now'),
        h('button',{onClick:()=>openExternalUrl(S.mfUrl),className:'act95',style:btn(false)},'Open Miniflux ↗')),
      h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderTop:'1px solid '+T.hair}},
        h('div',{style:{flex:1}},h('div',{style:{fontSize:14.5}},'Keep Miniflux in sync'),h('div',{style:small},'New sources go in by themselves a few seconds after you add them.')),
        h('div',{style:{display:'flex',gap:4,padding:3,borderRadius:skR(10),background:T.search}},[[true,'On'],[false,'Off']].map(([v,l])=>h('button',{key:l,onClick:()=>set({mfAuto:v}),className:'act95',
          style:{padding:'6px 12px',borderRadius:skR(8),fontSize:13,fontWeight:650,background:(S.mfAuto!==false)===v?T.bg:'transparent',color:T.fg}},l)))),
      h('button',{onClick:()=>{set({mfUrl:'',mfToken:''});mfStore.set({state:'',err:'',sig:'',at:0});setMe(null);setErr('')},style:{fontSize:14,color:'#c2410c',padding:'10px 0'}},'Disconnect Miniflux'))
    :h(Fragment,null,
      h('div',{style:{fontSize:14,fontWeight:650,marginBottom:8}},'Connect your Miniflux'),
      h('input',{value:url,onChange:e=>{setUrl(e.target.value);setErr('')},placeholder:'https://reader.example.com',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,style:inp}),
      h('input',{type:'password',value:tok,onChange:e=>{setTok(e.target.value);setErr('')},placeholder:'API key (Miniflux → Settings → API Keys)',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,style:{...inp,fontFamily:'ui-monospace,monospace',fontSize:14}}),
      h('button',{onClick:connect,disabled:busy||!url.trim()||!tok.trim(),className:'act95',style:{...btn(true),width:'100%',opacity:busy||!url.trim()||!tok.trim()?.5:1}},busy?'Connecting…':'Connect & add my sources'),
      err?h('div',{style:{...small,color:'#c2410c',marginTop:8}},err):null,
      h('div',{style:{fontSize:14,fontWeight:650,margin:'20px 0 6px'}},'Don’t have Miniflux yet?'),
      h('div',{style:{...small,lineHeight:1.7}},
        h('b',{style:{color:T.fg}},'On your Mac (free, no card):'),' open Terminal and run this. It installs Miniflux, starts it whenever you log in, and gives it a private https address with Tailscale: only your own devices can open it, nothing is public. It prints a link that fills this page in. On this phone, install the free Tailscale app and sign in with the same account. Miniflux runs while the Mac is on; your feeds in this app don’t need it.',
        h('span',{onClick:()=>{copyText(MF_INSTALL_MAC);toastFn('Mac command copied')},style:{display:'block',margin:'4px 0 8px',padding:'8px 10px',borderRadius:skR(8),background:T.search,color:T.fg,fontFamily:'ui-monospace,monospace',fontSize:11.5,wordBreak:'break-all',cursor:'pointer'}},MF_INSTALL_MAC+'  ⧉'),
        h('b',{style:{color:T.fg}},'Or on an always-on cloud server:'),' run this on a fresh Ubuntu server (e.g. Oracle Cloud Always Free, which verifies a card).',
        h('span',{onClick:()=>{copyText(MF_INSTALL_CMD);toastFn('Server command copied')},style:{display:'block',margin:'4px 0 8px',padding:'8px 10px',borderRadius:skR(8),background:T.search,color:T.fg,fontFamily:'ui-monospace,monospace',fontSize:11.5,wordBreak:'break-all',cursor:'pointer'}},MF_INSTALL_CMD+'  ⧉'),
        'Then open your Miniflux, sign in, Settings → API Keys → Create a new API key, and paste it above.'),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}},
        h('button',{onClick:()=>openExternalUrl(guide),className:'act95',style:btn(false)},'Step-by-step guide ↗'),
        h('button',{onClick:()=>openExternalUrl('https://miniflux.app/docs/'),className:'act95',style:btn(false)},'Miniflux docs ↗')),
      h('div',{style:{...small,marginTop:10}},'Or use Miniflux’s hosted service at miniflux.app (paid yearly, no server to run).')));
}
const syncLabel=st=>st.state==='sending'?'Sending to GitHub…':st.state==='building'?'Sent ✓ Building your feed (about 1–2 minutes)…'
  :st.state==='live'?'Live ✓ Feed rebuilt '+fmtAgo(st.liveAt)+(st.allN?' · '+st.okN+' of '+st.allN+' accounts working':'')
  :st.state==='sent'?'Sent ✓ '+fmtAgo(st.sentAt)+'. The feed updates on its next pass.'
  :st.state==='error'?st.err:'';
function setupServerRefresh(brief,toastFn){
  if(!hasSources(brief)){toastFn&&toastFn('Add a YouTube, Telegram or RSS source first');return}
  if(GH_TOKEN_NOW){
    toastFn&&toastFn('Sending your sources to GitHub…');
    syncSourcesNow(brief).then(()=>toastFn&&toastFn('Sent ✓ Your feed rebuilds in about 2 minutes'),e=>toastFn&&toastFn(String(e&&e.message||e)));
    return true;
  }
  /* without a token: send only what changed since the server's list (read in the background, so this tap can
     still open GitHub straight away — a page opened after waiting on the network is blocked on iPhone) */
  const d=sourcesDiff(brief,srvStore.st.j);
  if(!srvStore.st.j)loadServerSources(true); // (the next tap will have it)
  if(d&&diffEmpty(d)){toastFn&&toastFn('Your feed server already has every source ✓');loadServerSources(true);return true}
  if(d){
    /* the full list or just the changes, whichever makes the shorter link (both leave the server matching the app) */
    const du=sourcesIssueUrl(brief,true,sourcesDiffWire(d)),fu=sourcesIssueUrl(brief,true);
    const u=fu.length<du.length?fu:du;
    if(u.length<=7600){
      try{localStorage.setItem('insta_acct_sent',String(Date.now()))}catch(e){}
      toastFn&&toastFn('On GitHub press “Submit new issue”. '+(diffCount(d)?diffCount(d)+' source'+(diffCount(d)===1?'':'s')+' start updating':'The list updates')+' within 10 minutes.');
      openExternalUrl(u);return true;
    }
  }
  const full=sourcesIssueUrl(brief,true),inline=full.length<=7600; // a very long list doesn't fit in a link: it is copied instead
  if(!inline){
    /* never open an empty issue without saying so out loud: an empty one is rejected by the job (#152) */
    copyText('```json\n'+sourcesWire(brief)+'\n```');
    if(!confirm('Your list is too long for a link, so it is copied.\n\nOn GitHub: tap the big box, choose Paste, then press “Submit new issue”.\n\nTip: add a GitHub token in Settings → My Routine and this happens by itself.'))return;
  }
  else toastFn&&toastFn('On GitHub press “Submit new issue”. It applies within 10 minutes.');
  openExternalUrl(inline?full:sourcesIssueUrl(brief,false));
  return true;
}
/* The snapshot only changes when the GitHub job runs (a few times a day), so a
   short in-memory memo keeps the every-minute background pass from pulling the
   whole file again and again. A manual Refresh bypasses it. */
let snapMemo={at:0,val:null},snapInflight=null;
async function fetchFeedsSnapshot(fresh){
  if(!fresh&&snapMemo.val&&Date.now()-snapMemo.at<3*60000)return snapMemo.val;
  if(snapInflight)return snapInflight; // two callers at once share one download
  snapInflight=fetchFeedsSnapshotNow().then(val=>{if(val)snapMemo={at:Date.now(),val};return val}).finally(()=>{snapInflight=null});
  return snapInflight;
}
async function fetchFeedsSnapshotNow(){
  try{
    const res=await fetchWithTimeout(feedsSnapshotUrl(),{cache:'no-store'},9000);
    if(!res.ok)return null;
    const j=await res.json();
    if(j&&j.feeds){try{localStorage.setItem(SNAP_OK_KEY,'1')}catch(e){}}
    return j&&j.feeds?{at:j.fetchedAt||0,feeds:j.feeds}:null;
  }catch(e){return null}
}
async function fetchFeed(it){
  const bh=bridgedHandle(it);
  if(bh){
    /* the server's free-bridge feed first (raw.githubusercontent.com allows CORS: no proxy needed), then the RSS.app backup */
    let status=0;
    try{const r=await fetchWithTimeout(bridgedFeedUrl(it.platform,bh)+'?t='+Math.floor(Date.now()/300000),{cache:'no-store'},9000);status=r.status;
      if(r.ok){const es=parseRssText(await r.text());if(es.length)return es}}catch(e){}
    if(it.feedUrl)return await fetchRss(it.feedUrl);
    /* X: its posts come straight from FxTwitter, so a new account shows them at once instead of after the job's next run */
    if(it.platform==='x'){try{const es=await fetchXDirect(bh);if(es&&es.length)return es}catch(e){}}
    /* no file yet: the server hasn't been sent this account, or the free bridges can't reach it right now.
       That's "no posts yet" (the account shows as a profile card), not a source that failed. */
    if(status===404)return[];
    return null;
  }
  if(it.kind==='youtube'&&it.channelId){const vs=await fetchYtVideos(it.channelId);return ytEntries(vs)}
  if(it.kind==='telegram'&&it.handle)return await fetchTelegram(it.handle);
  if(it.kind==='rss'&&it.feedUrl){
    /* Bluesky and Mastodon have public APIs that answer the browser directly: no proxy to be blocked */
    try{const d=await fetchDirectSocial(it);if(d&&d.length)return d}catch(e){}
    return await fetchRss(it.feedUrl);
  }
  return null;
}
/* ---------- X from the phone: FxTwitter's public API (what the feed job uses first), through your proxy ---------- */
async function fetchXDirect(handle){
  const hh=String(handle||'').replace(/^@/,'');if(!hh)return null;
  const txt=await fetchRawAcross('https://api.fxtwitter.com/2/profile/'+encodeURIComponent(hh)+'/statuses',t=>/"results"\s*:/.test(t),12000);
  let j;try{j=JSON.parse(txt)}catch(e){return null}
  const me=hh.toLowerCase();
  return(Array.isArray(j&&j.results)?j.results:[]).filter(t=>t&&t.url&&t.created_timestamp&&!(t.replying_to&&String((t.replying_to&&t.replying_to.screen_name)||t.replying_to||'').toLowerCase()!==me&&!t.reposted_by))
    .map(t=>{const ms=(t.media&&(t.media.all||[].concat(t.media.photos||[],t.media.videos||[])))||[];
      const pic=ms.find(x=>x.thumbnail_url||x.type==='photo')||{};const vid=ms.find(x=>x.type==='video'||x.type==='gif');
      const txt2=String((t.raw_text&&t.raw_text.text)||t.text||'').trim();
      return{id:String(t.id||t.url),title:(txt2||(ms.length?'📷 Media post':'Post')).slice(0,220),caption:txt2.length>220?txt2.slice(0,420):'',excerpt:txt2.slice(0,300),url:t.url,
        publishedMs:t.created_timestamp*1000,thumb:pic.thumbnail_url||(pic.type==='photo'?pic.url:'')||'',video:vid?true:undefined,videoSrc:vid?vid.url:undefined,author:(t.author&&t.author.name)||''}})
    .sort((a,b)=>b.publishedMs-a.publishedMs).slice(0,25);
}
/* ---------- direct feeds (no proxy): Bluesky's public AppView and any Mastodon server's API both allow CORS ---------- */
const stripTags=s=>{try{return(new DOMParser().parseFromString('<div>'+String(s||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>/gi,'\n\n')+'</div>','text/html').body.textContent||'').trim()}catch(e){return String(s||'').replace(/<[^>]+>/g,' ').trim()}};
async function fetchDirectSocial(it){
  const fu=String(it.feedUrl||'');let m;
  if(it.platform==='bluesky'||/bsky\.app\/profile\//i.test(fu)){
    const hd=(it.socialHandle||((m=/bsky\.app\/profile\/([^/?#]+)/i.exec(fu))&&m[1])||'').replace(/^@/,'');if(!hd)return null;
    const r=await fetchWithTimeout('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor='+encodeURIComponent(hd)+'&limit=30&filter=posts_no_replies',{},9000);
    if(!r.ok)return null;const j=await r.json();
    return(j.feed||[]).map(x=>{const p=x.post||{},rec=p.record||{},em=p.embed||{};const rk=String(p.uri||'').split('/').pop();
      const media=em.media||em;const img=(media.images&&media.images[0]&&(media.images[0].thumb||media.images[0].fullsize))||media.thumbnail||(media.external&&media.external.thumb)||'';
      const txt=String(rec.text||'').trim();const video=/video/i.test(media.$type||'');
      return{id:p.uri||rk,title:(txt||(img?'📷 Media post':'Post')).slice(0,220),caption:txt.length>220?txt.slice(0,420):'',excerpt:txt.slice(0,300),
        url:'https://bsky.app/profile/'+((p.author&&p.author.handle)||hd)+'/post/'+rk,publishedMs:Date.parse(rec.createdAt||p.indexedAt)||0,thumb:img,
        video:video||undefined,author:(p.author&&p.author.displayName)||''}}).filter(e=>e.publishedMs).sort((a,b)=>b.publishedMs-a.publishedMs).slice(0,25);
  }
  if(it.platform==='mastodon'||(m=/^https:\/\/([^/]+)\/@([\w.]+)\.rss$/i.exec(fu))){
    let host='',user='';
    if((m=/^https:\/\/([^/]+)\/@([\w.]+)/i.exec(fu))){host=m[1];user=m[2]}
    else if((m=/^@?([^@\s]+)@([^@\s]+)$/.exec(it.socialHandle||''))){user=m[1];host=m[2]}
    if(!host||!user)return null;
    const lr=await fetchWithTimeout('https://'+host+'/api/v1/accounts/lookup?acct='+encodeURIComponent(user),{},8000);if(!lr.ok)return null;
    const acc=await lr.json();if(!acc||!acc.id)return null;
    const sr=await fetchWithTimeout('https://'+host+'/api/v1/accounts/'+acc.id+'/statuses?limit=30&exclude_replies=true',{},9000);if(!sr.ok)return null;
    return(await sr.json()).map(s0=>{const s=s0.reblog||s0;const txt=stripTags(s.content);const ma=(s.media_attachments||[])[0]||null;
      const video=!!(ma&&/video|gifv/.test(ma.type));
      return{id:s0.id,title:(txt||(ma?'📷 Media post':'Post')).slice(0,220),caption:txt.length>220?txt.slice(0,420):'',excerpt:txt.slice(0,300),url:s.url||s0.url,
        publishedMs:Date.parse(s0.created_at)||0,thumb:ma?(ma.preview_url||''):'',videoSrc:video?(ma.url||undefined):undefined,video:video||undefined,author:(s.account&&s.account.display_name)||''}})
      .filter(e=>e.url&&e.publishedMs).sort((a,b)=>b.publishedMs-a.publishedMs).slice(0,25);
  }
  return null;
}
/* Adds a My Routine source from the top-level store updater (used by the AI
   "Add to My Routine" flow, which has no BriefView instance to call into). */
function addBriefSourceViaUpdate(update,f){
  const raw=(f.raw||'').trim();if(!raw)return null;
  const patch={kind:f.kind,channelId:'',handle:'',feedUrl:'',url:''};
  if(f.kind==='youtube'){patch.url=routineOpenUrl('youtube',raw,f.name)}
  else if(f.kind==='telegram'){patch.handle=tgHandle(raw);patch.url=routineOpenUrl('telegram',raw,f.name)}
  else if(f.kind==='rss'){patch.feedUrl=normalizeUrl(raw)||raw;patch.url=isNavigableUrl(patch.feedUrl)?patch.feedUrl:routineOpenUrl('link',raw,f.name)}
  else{patch.url=routineOpenUrl('link',raw,f.name)}
  let ytName='';if(f.kind==='youtube'){const hm=raw.match(/@([\w.\-]+)/)||(/^[\w.\-]+$/.test(raw)&&!/youtu/i.test(raw)?[null,raw]:null);if(hm)ytName='@'+hm[1]}
  patch.name=(f.name||'').trim()||(patch.handle?'@'+patch.handle:'')||ytName||domainOf(patch.url)||'Item';
  const itemId=uid();
  update(d=>({...d,brief:{...d.brief,items:(d.brief.items||[]).concat([fixSocialItem({id:itemId,groupId:f.groupId||null,addedAt:Date.now(),...patch})])}}));
  (async()=>{
    let cid='';
    if(f.kind==='youtube'){
      try{cid=await resolveYtChannelId(raw)}catch(e){}
      if(cid)update(d=>({...d,brief:{...d.brief,items:(d.brief.items||[]).map(x=>x.id===itemId?{...x,channelId:cid,url:'https://www.youtube.com/channel/'+cid}:x)}}));
    }
    const probe={kind:patch.kind,channelId:cid,handle:patch.handle,feedUrl:patch.feedUrl};
    if(hasFeed(probe)){try{const es=await fetchFeed(probe);if(es)update(d=>({...d,brief:{...d.brief,feeds:{...(d.brief.feeds||{}),[itemId]:{fetchedAt:Date.now(),entries:es}}}}))}catch(e){}}
  })();
  return{id:itemId,name:patch.name,kind:patch.kind,url:patch.url};
}
/* Ask the AI to turn a free-text description ("Vaibhav Sisinty's YouTube
   channel", a pasted link, "@handle") into a structured source the same
   shape saveItem() expects. Always returns {kind,query,name,group} or
   {error}. */
async function aiResolveSource(S,text){
  const out=await aiChat(S,[
    {role:'system',content:'You turn a short free-text description of a YouTube channel, Telegram channel, X/other social account, website, or RSS feed into a structured source to follow. Respond with ONLY a single-line compact JSON object, no markdown fences, no commentary, of the exact shape: {"kind":"youtube"|"telegram"|"rss"|"link","query":"...","name":"a short clean display name","group":"a short one-or-two-word category guess such as Social, Sports, Tech, News, Podcasts, Finance — empty string if unclear"}. CRITICAL — "query" must be something that opens directly in a browser, never a plain display name: for kind "youtube" give the channel\'s exact @handle (e.g. "@TheDiaryOfACEO") or its full youtube.com URL — never the human-readable name; for kind "telegram" give "@name" or a t.me/name URL; for kind "rss" give the full feed or site URL starting with https://; for kind "link" give the full https:// profile or homepage URL. Use your knowledge to recall the real handle/URL. If the input names a specific X/Instagram/Twitter/WhatsApp account with no usable feed, use kind "link" and query as its full profile URL. If the input is unusable or not a channel/account/site at all, respond with exactly {"error":"short reason"}.'},
    {role:'user',content:text}],300,()=>{});
  const m=out.match(/\{[\s\S]*\}/);
  if(!m)throw new Error('Could not understand that — try rephrasing');
  let obj;try{obj=JSON.parse(m[0])}catch(e){throw new Error('Could not understand that — try rephrasing')}
  if(obj.error)throw new Error(obj.error);
  if(!obj.query||!['youtube','telegram','rss','link'].includes(obj.kind))throw new Error('Could not understand that — try rephrasing');
  return obj;
}
/* Two periods, From → To: 12 AM – 12 PM and 12 PM – 12 AM. Each slot stores its From; its To is the next one's From,
   and the name is that range (kept in sync by periodName when times change). */
const BRIEF_SLOTS0=[{id:'p1',name:'12 AM – 12 PM',time:'00:00'},{id:'p2',name:'12 PM – 12 AM',time:'12:00'}];
const shortClock=t=>fmtClock(t).replace(':00 ',' ');
const periodName=(slots,s)=>{const ss=slots.slice().sort((a,b)=>tmin(a.time)-tmin(b.time));const i=ss.findIndex(x=>x.id===s.id);const nx=ss[(i+1)%ss.length]||s;return shortClock(s.time)+' – '+shortClock(nx.time)};
const renamePeriods=slots=>slots.map(s=>({...s,name:periodName(slots,s)}));
const BRIEF0={groups:[],items:[],slots:BRIEF_SLOTS0.map(s=>({...s})),done:{key:'',ids:[]},feeds:{},yt:{},seen:{}};
function extractFirstUrl(text){const m=String(text||'').match(/https?:\/\/[^\s"'<>]+/);return m?m[0]:''}
function htmlToText(html){const d=document.createElement('div');d.innerHTML=html;return(d.textContent||'').replace(/\s+/g,' ').trim()}
function countWords(text){const t=String(text||'').trim();return t?t.split(/\s+/).length:0}
function readMinutes(words){return Math.max(1,Math.round(words/220))}
function copyText(text){try{navigator.clipboard.writeText(text)}catch(e){try{const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta)}catch(e2){}}}
function shareText(title,text,url){if(navigator.share){navigator.share({title:title||'',text:text||'',url:url||undefined}).catch(()=>{})}else{copyText([title,text,url].filter(Boolean).join('\n'))}}
function vibrate(ms){try{if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}}
/* Hand a prompt to the Claude app / claude.ai — no API key, uses the user's own
   Claude subscription. On iOS a claude.ai link opens the installed app (else the
   site, already signed in). We also copy the full prompt so if the composer
   doesn't auto-fill, the user can paste it in one tap. */
/* Which chat app the no-key hand-offs open: Claude (default) or DeepSeek. Set from
   Settings → AI on every App render, so the labels below always match. */
let CHAT_APP='claude';
const chatName=()=>CHAT_APP==='deepseek'?'DeepSeek':'Claude';
const chatSite=()=>CHAT_APP==='deepseek'?'chat.deepseek.com':'claude.ai';
function openInClaude(prompt,toastFn,app){
  const text=String(prompt||'').trim();if(!text)return false;
  copyText(text);
  if((app||CHAT_APP)==='deepseek'){
    // DeepSeek has no link that pre-fills a message: the prompt is on the clipboard, paste it there
    openExternalUrl('https://chat.deepseek.com/');
    if(toastFn)toastFn('Prompt copied — paste it in DeepSeek');
    return true;
  }
  const capped=text.length>1500?text.slice(0,1500)+'\n\n[Full prompt copied to clipboard — paste to continue]':text;
  openExternalUrl('https://claude.ai/new?q='+encodeURIComponent(capped));
  if(toastFn)toastFn('Prompt copied — opening Claude. Paste it if it doesn’t appear.');
  return true;
}

/* ============================== markdown -> safe HTML ============================== */
function mdInline(s){
  s=s.replace(/!\[([^\]]*)\]\((\S+?)(?:\s+&quot;[^&]*&quot;)?\)/g,(m,alt,src)=>{
    const u=safeUrl(unescapeEnt(src));return u?'<img src="'+escapeHtml(u)+'" alt="'+alt+'" loading="lazy"/>':''});
  s=s.replace(/\[([^\]]+)\]\((\S+?)(?:\s+&quot;[^&]*&quot;)?\)/g,(m,t,href)=>{
    const u=safeUrl(unescapeEnt(href));return u?'<a href="'+escapeHtml(u)+'" target="_blank" rel="noopener">'+t+'</a>':t});
  s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  s=s.replace(/__([^_]+)__/g,'<strong>$1</strong>');
  s=s.replace(/(^|[\s(>])\*([^*\n]+)\*(?=$|[\s).,;:!?<])/g,'$1<em>$2</em>');
  s=s.replace(/`([^`]+)`/g,'<code>$1</code>');
  return s;
}
function mdToHtml(md){
  const lines=escapeHtml(String(md).replace(/\r/g,'')).split('\n');
  const out=[];let para=[],list=null,quote=[],code=null;
  const flushPara=()=>{if(para.length){const t=para.join(' ').trim();if(t)out.push('<p>'+mdInline(t)+'</p>');para=[]}};
  const flushList=()=>{if(list){out.push('<'+list.tag+'>'+list.items.map(i=>'<li>'+mdInline(i)+'</li>').join('')+'</'+list.tag+'>');list=null}};
  const flushQuote=()=>{if(quote.length){out.push('<blockquote><p>'+mdInline(quote.join(' '))+'</p></blockquote>');quote=[]}};
  const flushAll=()=>{flushPara();flushList();flushQuote()};
  for(let i=0;i<lines.length;i++){
    const ln=lines[i];
    if(code!==null){if(/^```/.test(ln)){out.push('<pre>'+code.join('\n')+'</pre>');code=null}else code.push(ln);continue}
    if(/^```/.test(ln)){flushAll();code=[];continue}
    if(/^\s*$/.test(ln)){flushAll();continue}
    let m;
    if(m=ln.match(/^(#{1,6})\s+(.*)$/)){flushAll();const lvl=Math.min(6,m[1].length+1);out.push('<h'+lvl+'>'+mdInline(m[2].replace(/\s*#+\s*$/,''))+'</h'+lvl+'>');continue}
    if(/^(\s*([-*_])\s*\2\s*\2[\s\2]*)$/.test(ln)){flushAll();out.push('<hr/>');continue}
    if(m=ln.match(/^\s*&gt;\s?(.*)$/)){flushPara();flushList();quote.push(m[1]);continue}
    if(m=ln.match(/^\s*[-*+]\s+(.*)$/)){flushPara();flushQuote();if(!list||list.tag!=='ul'){flushList();list={tag:'ul',items:[]}}list.items.push(m[1]);continue}
    if(m=ln.match(/^\s*\d+\.\s+(.*)$/)){flushPara();flushQuote();if(!list||list.tag!=='ol'){flushList();list={tag:'ol',items:[]}}list.items.push(m[1]);continue}
    flushList();flushQuote();para.push(ln.trim());
  }
  if(code!==null)out.push('<pre>'+code.join('\n')+'</pre>');
  flushAll();
  return out.join('\n');
}

/* ============================== HTML -> markdown (for the content editor) ============================== */
function htmlToMd(html){
  const doc=new DOMParser().parseFromString('<div>'+html+'</div>','text/html');
  const root=doc.body.firstChild;
  if(!root)return'';
  const inline=node=>{
    let s='';
    for(const c of node.childNodes){
      if(c.nodeType===3)s+=c.nodeValue;
      else if(c.nodeType===1){
        const t=c.tagName;
        if(t==='STRONG'||t==='B')s+='**'+inline(c)+'**';
        else if(t==='EM'||t==='I')s+='*'+inline(c)+'*';
        else if(t==='CODE')s+='`'+inline(c)+'`';
        else if(t==='A')s+='['+(inline(c)||'link')+']('+(c.getAttribute('href')||'')+')';
        else if(t==='IMG')s+='!['+(c.getAttribute('alt')||'')+']('+(c.getAttribute('src')||'')+')';
        else if(t==='BR')s+='\n';
        else s+=inline(c);
      }
    }
    return s;
  };
  const out=[];
  const walk=node=>{
    for(const c of Array.from(node.children||[])){
      const t=c.tagName;let m;
      if((m=/^H([1-6])$/.exec(t)))out.push('#'.repeat(Math.max(1,+m[1]-1))+' '+inline(c).replace(/\s+/g,' ').trim());
      else if(t==='P'){const s=inline(c).trim();if(s)out.push(s)}
      else if(t==='BLOCKQUOTE')out.push(inline(c).trim().split('\n').map(l=>'> '+l.trim()).filter(l=>l!=='>').join('\n'));
      else if(t==='UL')out.push(Array.from(c.children).map(li=>'- '+inline(li).replace(/\s+/g,' ').trim()).join('\n'));
      else if(t==='OL')out.push(Array.from(c.children).map((li,i)=>(i+1)+'. '+inline(li).replace(/\s+/g,' ').trim()).join('\n'));
      else if(t==='PRE')out.push('```\n'+c.textContent.replace(/\n*$/,'')+'\n```');
      else if(t==='HR')out.push('---');
      else if(t==='IMG')out.push('!['+(c.getAttribute('alt')||'')+']('+(c.getAttribute('src')||'')+')');
      else if(t==='FIGURE'||t==='DIV'||t==='SECTION'||t==='ARTICLE')walk(c);
      else{const s=inline(c).trim();if(s)out.push(s)}
    }
  };
  walk(root);
  return out.join('\n\n');
}

/* plain-text paragraphs of an article (used for chunked AI translation) */
function blockTexts(html){
  try{
    const doc=new DOMParser().parseFromString('<div>'+html+'</div>','text/html');
    const out=[];
    doc.body.firstChild.querySelectorAll('p,h2,h3,h4,h5,h6,li,blockquote,figcaption').forEach(n=>{
      if(n.tagName==='P'&&n.parentElement&&n.parentElement.closest('blockquote,li'))return;
      const t=(n.textContent||'').replace(/\s+/g,' ').trim();
      if(t)out.push(t);
    });
    if(out.length)return out;
  }catch(e){}
  const flat=htmlToText(html);
  return flat?[flat]:[];
}
function chunkParas(paras,max){
  max=max||2400;
  const chunks=[];let cur=[];let len=0;
  const flush=()=>{if(cur.length){chunks.push(cur.join('\n\n'));cur=[];len=0}};
  for(let p of paras){
    if(p.length>max){flush();while(p.length>max){chunks.push(p.slice(0,max));p=p.slice(max)}}
    if(len+p.length>max)flush();
    if(p)cur.push(p);len+=p.length+2;
  }
  flush();
  return chunks;
}

/* ============================== sentence + word tooling ============================== */
function toSentences(text){
  const clean=String(text||'').replace(/\s+/g,' ').trim();
  if(!clean)return[];
  let parts=clean.match(/[^.!?…]+[.!?…]+[""'')\]]*\s*|[^.!?…]+$/g)||[clean];
  parts=parts.map(p=>p.trim()).filter(Boolean);
  // merge very short fragments with the previous sentence
  const merged=[];
  for(const p of parts){
    if(merged.length&&(p.length<6||merged[merged.length-1].length<6))merged[merged.length-1]+=' '+p;
    else merged.push(p);
  }
  // keep utterances comfortably sized for speech engines
  const out=[];
  for(const s of merged){
    if(s.length<=260){out.push(s);continue}
    let rest=s;
    while(rest.length>260){
      let cut=rest.lastIndexOf(', ',250);if(cut<120)cut=rest.lastIndexOf(' ',250);if(cut<60)cut=250;
      out.push(rest.slice(0,cut+1).trim());rest=rest.slice(cut+1);
    }
    if(rest.trim())out.push(rest.trim());
  }
  return out;
}
function orpIndex(word){const n=word.replace(/[^A-Za-z0-9À-ɏ]/g,'').length||word.length;if(n<=1)return 0;if(n<=5)return 1;if(n<=9)return 2;if(n<=13)return 3;return 4}

/* ============================== article fetching ============================== */
function ytIdOf(url){const m=String(url||'').match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);return m?m[1]:null}

async function fetchWithTimeout(url,opts,ms){
  const ctrl=('AbortController'in window)?new AbortController():null;
  const t=ctrl?setTimeout(()=>ctrl.abort(),ms||20000):null;
  try{return await fetch(url,Object.assign({},opts,ctrl?{signal:ctrl.signal}:{}))}
  finally{if(t)clearTimeout(t)}
}

async function fetchViaJina(url){
  const res=await fetchWithTimeout('https://r.jina.ai/'+url,{},25000);
  if(!res.ok)throw new Error('reader '+res.status);
  const body=await res.text();
  if(!body||body.length<40)throw new Error('empty reader response');
  let title='',published='',md=body;
  const idx=body.indexOf('Markdown Content:');
  if(idx>-1){
    const head=body.slice(0,idx);md=body.slice(idx+'Markdown Content:'.length).replace(/^\n+/,'');
    const tm=head.match(/^Title:\s*(.+)$/m);if(tm)title=tm[1].trim();
    const pm=head.match(/^Published Time:\s*(.+)$/m);if(pm)published=pm[1].trim();
  }
  const html=mdToHtml(md);
  const text=htmlToText(html);
  if(text.length<120)throw new Error('reader returned too little text');
  // first image in content as hero candidate
  let image='';const im=html.match(/<img src="([^"]+)"/);if(im)image=unescapeEnt(im[1]);
  let publishedAt=0;if(published){const d=Date.parse(published);if(!isNaN(d))publishedAt=d}
  return{title,html,text,image,publishedAt,author:''};
}

const PROXIES=[u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),u=>'https://api.codetabs.com/v1/proxy/?quest='+encodeURIComponent(u),u=>'https://corsproxy.io/?url='+encodeURIComponent(u)];
/* Fetch a URL through the proxy pool — every proxy races in parallel and the
   first response that passes the `ok` validator wins, so one slow or dead
   proxy no longer stalls the load. The longest failing body is kept as a
   last-resort fallback. */
/* Optional own proxy (Settings → Behavior → Feed proxy, see worker/feed-proxy.js).
   When set it is tried first and alone — it is fast and not rate-limited — and
   the public pool is only the fallback. */
const FEED_PROXY_KEY='insta_feed_proxy';
const getFeedProxy=()=>{try{const v=(localStorage.getItem(FEED_PROXY_KEY)||'').trim();return/^https?:\/\//i.test(v)?v:''}catch(e){return''}};
async function fetchViaOwnProxy(url,ok,ms){
  const base=getFeedProxy();if(!base)throw new Error('no own proxy');
  const res=await fetchWithTimeout(base+(/[?&=]$/.test(base)?'':(base.includes('?')?'&url=':'?url='))+encodeURIComponent(url),{},ms);
  if(!res.ok)throw new Error('own proxy '+res.status);
  const text=await res.text();
  if(!text||(ok&&!ok(text)))throw new Error('own proxy bad body');
  return text;
}
/* The public pool: more proxies than any one of them is worth relying on, so the
   app keeps score of which ones answer on this device, tries the best first and
   rests a proxy that has just failed three times in a row for 30 minutes. */
const PROXY_DEFS=[
  {id:'allorigins',build:u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u)},
  {id:'codetabs',build:u=>'https://api.codetabs.com/v1/proxy/?quest='+encodeURIComponent(u)},
  {id:'corsproxy.io',build:u=>'https://corsproxy.io/?url='+encodeURIComponent(u)},
  {id:'corsproxy.org',build:u=>'https://corsproxy.org/?'+encodeURIComponent(u)},
  {id:'thingproxy',build:u=>'https://thingproxy.freeboard.io/fetch/'+u},
  {id:'cors.lol',build:u=>'https://api.cors.lol/?url='+encodeURIComponent(u)},
  {id:'fringe',build:u=>'https://cors-proxy.fringe.zone/'+u},
  {id:'allorigins-json',build:u=>'https://api.allorigins.win/get?url='+encodeURIComponent(u),
    unwrap:t=>{const j=JSON.parse(t);if(!j||typeof j.contents!=='string')throw new Error('no contents');return j.contents}},
];
const PROXY_STATS_KEY='insta_proxy_stats';
const proxyStats=()=>{try{return JSON.parse(localStorage.getItem(PROXY_STATS_KEY)||'{}')||{}}catch(e){return{}}};
function noteProxy(id,ok){
  try{
    const st=proxyStats(),e=st[id]||{ok:0,fail:0,streak:0,at:0};
    if(ok){e.ok++;e.streak=0}else{e.fail++;e.streak++;e.at=Date.now()}
    st[id]=e;localStorage.setItem(PROXY_STATS_KEY,JSON.stringify(st));
  }catch(e){}
}
function orderedProxyDefs(){
  const st=proxyStats(),now=Date.now();
  const score=d=>{const e=st[d.id];return e?(e.ok+1)/(e.ok+e.fail+2):.5};
  const resting=d=>{const e=st[d.id];return!!(e&&e.streak>=3&&now-e.at<30*60*1000)};
  const live=PROXY_DEFS.filter(d=>!resting(d));
  return(live.length?live:PROXY_DEFS).slice().sort((a,b)=>score(b)-score(a));
}
/* rss2json turns a feed into JSON from its own servers (cached ~1h), which gets
   past proxies that block us. Re-wrapped as XML so the normal parsers read it. */
async function rss2jsonXml(feedUrl,kind){
  const res=await fetchWithTimeout('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(feedUrl)+'&count=20',{},9000);
  if(!res.ok)throw new Error('rss2json '+res.status);
  const j=await res.json();
  if(!j||j.status!=='ok'||!Array.isArray(j.items)||!j.items.length)throw new Error('rss2json empty');
  const iso=d=>{const t=Date.parse(String(d||'').replace(' ','T')+(/[zZ]|[+-]\d\d:?\d\d$/.test(String(d||''))?'':'Z'));return isNaN(t)?'':new Date(t).toISOString()};
  if(kind==='yt'){
    const ents=j.items.map(it=>{
      const m=String(it.guid||'').match(/yt:video:([\w-]{11})/)||String(it.link||'').match(/[?&]v=([\w-]{11})/);if(!m)return'';
      return'<entry><yt:videoId>'+m[1]+'</yt:videoId><title>'+escapeHtml(it.title||'')+'</title><published>'+iso(it.pubDate)+'</published>'+(it.thumbnail?'<media:thumbnail url="'+escapeHtml(it.thumbnail)+'"/>':'')+'</entry>';
    }).join('');
    if(!ents)throw new Error('rss2json: no videos');
    return'<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">'+ents+'</feed>';
  }
  return'<?xml version="1.0"?><rss version="2.0"><channel>'+j.items.map(it=>'<item><title>'+escapeHtml(it.title||'')+'</title><link>'+escapeHtml(it.link||'')+'</link><pubDate>'+iso(it.pubDate)+'</pubDate></item>').join('')+'</channel></rss>';
}
function fetchRawAcross(url,ok,ms,alt){
  ms=ms||18000;
  const pool=()=>new Promise((resolve,reject)=>{
    const defs=orderedProxyDefs().slice();
    // last in line: a source-specific fallback (e.g. rss2json), same race rules as the proxies
    if(alt)defs.push({id:'alt',alt});
    let next=0,settled=0,best='',lastErr=null,done=false,timer=0;
    const end=()=>{done=true;clearInterval(timer)};
    const launch=()=>{if(!done&&next<defs.length)run(defs[next++])};
    const run=async d=>{
      let fault=true;
      try{
        let text;
        if(d.alt)text=await d.alt();
        else{
          const res=await fetchWithTimeout(d.build(url),{},ms);
          if(!res.ok){if(res.status===404||res.status===410)fault=false; // the source is gone, not the proxy's fault
            throw new Error('proxy '+res.status)}
          text=await res.text();
          if(d.unwrap)text=d.unwrap(text);
        }
        if(!text)throw new Error('empty proxy response');
        if(!ok||ok(text)){if(!d.alt)noteProxy(d.id,true);if(!done){end();resolve(text)}return}
        if(text.length>best.length)best=text;
        throw new Error('proxy body failed validation');
      }catch(e){if(!lastErr)lastErr=e;if(fault&&!d.alt)noteProxy(d.id,false)}
      finally{
        settled++;
        if(!done){
          if(settled===defs.length){end();best?resolve(best):reject(lastErr||new Error('all proxies failed'))}
          else launch(); // one failed: bring the next in at once
        }
      }
    };
    launch();timer=setInterval(launch,600); // and stagger a new one every 0.6s while earlier ones are still waiting
  });
  if(!getFeedProxy())return pool();
  return fetchViaOwnProxy(url,ok,ms).catch(()=>pool());
}
function fetchRawHtml(url){return fetchRawAcross(url,t=>t.length>200)}

const SAN_ALLOW={P:'p',H1:'h2',H2:'h2',H3:'h3',H4:'h4',H5:'h5',H6:'h6',BLOCKQUOTE:'blockquote',UL:'ul',OL:'ol',LI:'li',PRE:'pre',CODE:'code',EM:'em',I:'em',STRONG:'strong',B:'strong',A:'a',IMG:'img',FIGURE:'figure',FIGCAPTION:'figcaption',BR:'br',HR:'hr',MARK:'em',CITE:'cite',SUP:'sup',SUB:'sub'};
function absUrl(u,base){try{return new URL(u,base).href}catch(e){return''}}
function sanitizeNode(node,base){
  if(node.nodeType===3)return escapeHtml(node.nodeValue);
  if(node.nodeType!==1)return'';
  const tag=SAN_ALLOW[node.tagName];
  let kids='';
  for(const c of node.childNodes)kids+=sanitizeNode(c,base);
  if(!tag)return kids;
  if(tag==='br')return'<br/>';
  if(tag==='hr')return'<hr/>';
  if(tag==='img'){
    let src=node.getAttribute('src')||node.getAttribute('data-src')||node.getAttribute('data-lazy-src')||'';
    if(!src){const ss=node.getAttribute('srcset')||node.getAttribute('data-srcset')||'';if(ss)src=ss.split(',')[0].trim().split(/\s+/)[0]}
    src=absUrl(src,base);
    if(!/^https?:/.test(src))return'';
    const alt=escapeHtml(node.getAttribute('alt')||'');
    return'<img src="'+escapeHtml(src)+'" alt="'+alt+'" loading="lazy"/>';
  }
  if(tag==='a'){
    const href=absUrl(node.getAttribute('href')||'',base);
    if(!/^https?:/.test(href))return kids;
    return'<a href="'+escapeHtml(href)+'" target="_blank" rel="noopener">'+kids+'</a>';
  }
  if(!kids.trim()&&tag!=='figure')return'';
  return'<'+tag+'>'+kids+'</'+tag+'>';
}
function extractFromHtml(rawHtml,url){
  const doc=new DOMParser().parseFromString(rawHtml,'text/html');
  const meta=sel=>{const el=doc.querySelector(sel);return el?(el.getAttribute('content')||'').trim():''};
  const title=meta('meta[property="og:title"]')||meta('meta[name="twitter:title"]')||(doc.querySelector('title')?doc.querySelector('title').textContent.trim():'');
  const image=absUrl(meta('meta[property="og:image"]')||meta('meta[name="twitter:image"]')||'',url);
  const author=meta('meta[name="author"]')||meta('meta[property="article:author"]')||'';
  let publishedAt=0;const pub=meta('meta[property="article:published_time"]')||meta('meta[name="date"]');
  if(pub){const d=Date.parse(pub);if(!isNaN(d))publishedAt=d}
  doc.querySelectorAll('script,style,noscript,svg,form,iframe,nav,footer,header,aside,button,select,input,video,audio,[role="navigation"],[aria-hidden="true"],.ad,.ads,.advert,.share,.social,.comments,.related').forEach(n=>{try{n.remove()}catch(e){}});
  // pick the container with the densest paragraph text
  const scores=new Map();
  doc.body&&doc.body.querySelectorAll('p').forEach(p=>{
    const t=(p.textContent||'').trim();
    if(t.length<25)return;
    const sc=t.length+(t.match(/,/g)||[]).length*12;
    let par=p.parentElement,mult=1;
    while(par&&par!==doc.body&&mult>0.2){scores.set(par,(scores.get(par)||0)+sc*mult);mult*=0.5;par=par.parentElement}
  });
  let best=doc.body,bestScore=0;
  scores.forEach((sc,el)=>{if(sc>bestScore){bestScore=sc;best=el}});
  if(!best)throw new Error('no content found');
  let html=sanitizeNode(best,url).replace(/(<p>\s*<\/p>)+/g,'');
  const text=htmlToText(html);
  if(text.length<160)throw new Error('could not extract article text');
  return{title,html,text,image,author:typeof author==='string'?author.replace(/^https?:\/\/\S+$/,''):'',publishedAt};
}

async function fetchYouTubeMeta(url,id){
  let title='YouTube Video',author='';
  try{
    const res=await fetchWithTimeout('https://noembed.com/embed?url='+encodeURIComponent(url),{},12000);
    if(res.ok){const j=await res.json();if(j&&j.title){title=j.title;author=j.author_name||''}}
  }catch(e){}
  if(title==='YouTube Video'){
    try{
      const raw=await fetchRawHtml('https://www.youtube.com/oembed?url='+encodeURIComponent(url)+'&format=json');
      const j=JSON.parse(raw);if(j&&j.title){title=j.title;author=j.author_name||''}
    }catch(e){}
  }
  return{title,author,image:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'};
}

/* ---- social posts (X / Instagram / Telegram) saved as link cards ---- */
const PLATFORM_LABEL={x:'X',instagram:'Instagram',telegram:'Telegram'};
function socialOf(url){
  const u=String(url||'');
  let m;
  if(m=u.match(/(?:^|\/\/)(?:www\.)?(?:x\.com|twitter\.com|nitter\.[^/]+)\/([A-Za-z0-9_]{1,15})\b/i)){
    const h=m[1]; if(/^(home|search|explore|i|messages|notifications|settings|hashtag)$/i.test(h))return{platform:'x',handle:''}; return{platform:'x',handle:h};
  }
  if(/instagram\.com\/(?:p|reel|reels|tv)\//i.test(u))return{platform:'instagram',handle:''};
  if(m=u.match(/instagram\.com\/([A-Za-z0-9_.]{1,40})\/?(?:\?|$)/i))return{platform:'instagram',handle:m[1]};
  if(m=u.match(/(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z0-9_]{3,})/i)){
    if(/^(joinchat|s|share|proxy|addstickers)$/i.test(m[1]))return{platform:'telegram',handle:''}; return{platform:'telegram',handle:m[1]};
  }
  return null;
}
/* X / Twitter serves no metadata to browsers or proxies, so status links are
   read through the public fxtwitter / vxtwitter mirror APIs instead — that's
   what gives the WhatsApp-style card its real author, text, and photo. */
function xStatusOf(url){
  const m=String(url||'').match(/(?:\/\/|\.)(?:twitter\.com|x\.com)\/(?:i\/web\/status\/|(?:#!\/)?(\w{1,20})\/status(?:es)?\/)(\d+)/i);
  return m?{user:m[1]||'i',id:m[2]}:null;
}
async function fetchJsonAnyhow(url){
  try{
    const res=await fetchWithTimeout(url,{},15000);
    if(res.ok)return await res.json();
  }catch(e){}
  return JSON.parse(await fetchRawAcross(url,t=>/^\s*[{[]/.test(t)));
}
async function fetchXPost(st){
  let t=null;
  try{const j=await fetchJsonAnyhow('https://api.fxtwitter.com/'+st.user+'/status/'+st.id);t=j&&j.tweet}catch(e){}
  if(!t){
    try{
      const v=await fetchJsonAnyhow('https://api.vxtwitter.com/'+st.user+'/status/'+st.id);
      if(v&&(v.text||v.user_screen_name))t={
        text:v.text,
        author:{name:v.user_name,screen_name:v.user_screen_name,avatar_url:v.user_profile_image_url},
        media:{photos:(v.media_extended||[]).filter(m=>m.type==='image').map(m=>({url:m.url})),
               videos:(v.media_extended||[]).filter(m=>m.type!=='image').map(m=>({thumbnail_url:m.thumbnail_url}))},
        created_timestamp:v.date_epoch
      };
    }catch(e){}
  }
  if(!t)return null;
  const au=t.author||{},media=t.media||{};
  const photo=(media.photos||[])[0],video=(media.videos||[])[0];
  const handle=au.screen_name?'@'+au.screen_name:'';
  return{
    title:au.name&&handle?au.name+' ('+handle+') on X':(au.name||handle||'Post')+' on X',
    image:safeUrl((photo&&photo.url)||(video&&video.thumbnail_url)||au.avatar_url||''),
    desc:String(t.text||'').trim(),
    author:handle||au.name||'',
    publishedAt:t.created_timestamp?t.created_timestamp*1000:0
  };
}
// Best-effort Open Graph metadata for a social link; degrades to an empty card.
async function fetchSocialMeta(url){
  const st=xStatusOf(url);
  if(st){try{const p=await fetchXPost(st);if(p&&(p.title||p.image||p.desc))return p}catch(e){}}
  try{
    const raw=await fetchRawHtml(url);
    const doc=new DOMParser().parseFromString(raw,'text/html');
    const meta=sel=>{const el=doc.querySelector(sel);return el?(el.getAttribute('content')||'').trim():''};
    return{
      title:meta('meta[property="og:title"]')||meta('meta[name="twitter:title"]')||'',
      image:safeUrl(absUrl(meta('meta[property="og:image"]')||meta('meta[name="twitter:image"]')||'',url)),
      desc:meta('meta[property="og:description"]')||meta('meta[name="twitter:description"]')||meta('meta[name="description"]')||''
    };
  }catch(e){return{title:'',image:'',desc:''}}
}

/* returns a full article record (without id/folder) */
async function fetchArticleData(url){
  const vid=ytIdOf(url);
  if(vid){
    const m=await fetchYouTubeMeta(url,vid);
    return{url,title:m.title,source:'YouTube',author:m.author,image:m.image,html:'',text:'',excerpt:m.author?('Video by '+m.author):'Saved video',words:0,readMin:0,isVideo:true,videoId:vid,publishedAt:0};
  }
  const soc=socialOf(url);
  if(soc){
    const label=PLATFORM_LABEL[soc.platform]||'Post';
    const handle=soc.handle?('@'+soc.handle):'';
    const m=await fetchSocialMeta(url);
    return{url,
      title:(m.title||(handle?handle+' on '+label:label+' post')).trim(),
      source:label,author:m.author||handle,
      image:m.image||'',html:'',text:'',
      excerpt:(m.desc||'').slice(0,300).trim(),
      words:0,readMin:0,isVideo:false,videoId:null,
      isPost:true,platform:soc.platform,publishedAt:m.publishedAt||0};
  }
  let res=null,err1=null;
  try{res=await fetchViaJina(url)}catch(e){err1=e}
  if(!res){
    const raw=await fetchRawHtml(url); // throws if all proxies fail
    res=extractFromHtml(raw,url);
  }
  const text=res.text;
  const words=countWords(text);
  return{
    url,
    title:(res.title||domainOf(url)||'Untitled').trim(),
    source:domainOf(url),
    author:(res.author||'').trim(),
    image:safeUrl(res.image||''),
    html:res.html,text,
    excerpt:text.slice(0,220).trim(),
    words,readMin:readMinutes(words),
    isVideo:false,videoId:null,
    publishedAt:res.publishedAt||0
  };
}

/* ============================== daily brief (news) ============================== */
/* Regions to read the brief from — "Global" and "India" are the two headline
   regions; the rest let you pick any other country. */
const BRIEF_REGIONS=[
  {id:'global',label:'Global',flag:'🌐',hl:'en-US',gl:'US',ceid:'US:en'},
  {id:'IN',label:'India',flag:'🇮🇳',hl:'en-IN',gl:'IN',ceid:'IN:en'},
  {id:'US',label:'United States',flag:'🇺🇸',hl:'en-US',gl:'US',ceid:'US:en'},
  {id:'GB',label:'United Kingdom',flag:'🇬🇧',hl:'en-GB',gl:'GB',ceid:'GB:en'},
  {id:'AU',label:'Australia',flag:'🇦🇺',hl:'en-AU',gl:'AU',ceid:'AU:en'},
  {id:'CA',label:'Canada',flag:'🇨🇦',hl:'en-CA',gl:'CA',ceid:'CA:en'},
  {id:'SG',label:'Singapore',flag:'🇸🇬',hl:'en-SG',gl:'SG',ceid:'SG:en'},
  {id:'AE',label:'UAE',flag:'🇦🇪',hl:'en-AE',gl:'AE',ceid:'AE:en'}
];
/* News categories — empty topic id means Google News "Top stories". */
const BRIEF_CATEGORIES=[
  {id:'',label:'Top stories'},
  {id:'WORLD',label:'World'},
  {id:'NATION',label:'National'},
  {id:'BUSINESS',label:'Business'},
  {id:'TECHNOLOGY',label:'Technology'},
  {id:'SCIENCE',label:'Science'},
  {id:'HEALTH',label:'Health'},
  {id:'SPORTS',label:'Sports'},
  {id:'ENTERTAINMENT',label:'Entertainment'}
];
const briefRegion=id=>BRIEF_REGIONS.find(r=>r.id===id)||BRIEF_REGIONS[0];
/* Maps built-in topic IDs to human-readable search queries used when sources are filtered */
const TOPIC_TO_QUERY={'':'india','WORLD':'world news india','NATION':'india national','BUSINESS':'india business','TECHNOLOGY':'india technology','SCIENCE':'india science','HEALTH':'india health','SPORTS':'india sports','ENTERTAINMENT':'india entertainment'};
/* Preset Indian news sources shown in the Headlines customisation panel */
const PRESET_SOURCES=[
  {domain:'ndtv.com',label:'NDTV',rss:'https://feeds.feedburner.com/ndtvnews-top-stories',epaper:null},
  {domain:'thehindu.com',label:'The Hindu',rss:'https://www.thehindu.com/feeder/default.rss',epaper:'https://epaper.thehindu.com'},
  {domain:'hindustantimes.com',label:'Hindustan Times',rss:'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',epaper:'https://epaper.hindustantimes.com'},
  {domain:'timesofindia.indiatimes.com',label:'Times of India',rss:'https://timesofindia.indiatimes.com/rssfeedstopstories.cms',epaper:'https://epaper.timesofindia.com'},
  {domain:'economictimes.indiatimes.com',label:'Economic Times',rss:'https://economictimes.indiatimes.com/rssfeedstopstories.cms',epaper:'https://epaper.economictimes.com'},
  {domain:'indiatoday.in',label:'India Today',rss:null,epaper:null},
  {domain:'indianexpress.com',label:'Indian Express',rss:'https://indianexpress.com/feed/',epaper:'https://epaper.indianexpress.com'},
  {domain:'livemint.com',label:'Mint',rss:'https://www.livemint.com/rss/news',epaper:'https://epaper.livemint.com'},
  {domain:'business-standard.com',label:'Business Standard',rss:'https://www.business-standard.com/rss/home_page_top_stories.rss',epaper:'https://epaper.business-standard.com'},
  {domain:'thewire.in',label:'The Wire',rss:'https://thewire.in/feed',epaper:null},
  {domain:'scroll.in',label:'Scroll',rss:'https://scroll.in/feed',epaper:null},
  {domain:'theprint.in',label:'The Print',rss:'https://theprint.in/feed/',epaper:null},
  {domain:'moneycontrol.com',label:'MoneyControl',rss:null,epaper:null},
  {domain:'deccanherald.com',label:'Deccan Herald',rss:'https://www.deccanherald.com/rss/national.xml',epaper:'https://epaper.deccanherald.com'},
  {domain:'firstpost.com',label:'Firstpost',rss:'https://www.firstpost.com/rss/',epaper:null},
  {domain:'outlookindia.com',label:'Outlook India',rss:'https://www.outlookindia.com/feed/',epaper:'https://epaper.outlookindia.com'},
  {domain:'zeenews.india.com',label:'Zee News',rss:null,epaper:null},
  {domain:'news18.com',label:'News18',rss:null,epaper:null},
  {domain:'wionews.com',label:'WION',rss:'https://www.wionews.com/rss',epaper:null},
  {domain:'aninews.in',label:'ANI',rss:null,epaper:null},
  {domain:'eenadu.net',label:'Eenadu',rss:null,epaper:'https://epaper.eenadu.net'},
  {domain:'sakshi.com',label:'Sakshi',rss:null,epaper:'https://epaper.sakshi.com'},
  {domain:'andhrajyothy.com',label:'Andhra Jyothi',rss:null,epaper:'https://epaper.andhrajyothy.com'},
];
/* Direct RSS feeds from Indian news outlets — not blocked by proxies unlike Google News */
const DIRECT_FEEDS={
  '':['https://timesofindia.indiatimes.com/rssfeedstopstories.cms','https://www.thehindu.com/feeder/default.rss','https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml'],
  'NATION':['https://timesofindia.indiatimes.com/rssfeeds/296589292.cms','https://www.thehindu.com/news/national/feeder/default.rss'],
  'WORLD':['https://timesofindia.indiatimes.com/rssfeeds/296589297.cms','https://www.thehindu.com/news/international/feeder/default.rss'],
  'BUSINESS':['https://timesofindia.indiatimes.com/rssfeeds/1898055.cms','https://www.thehindu.com/business/feeder/default.rss'],
  'TECHNOLOGY':['https://timesofindia.indiatimes.com/rssfeeds/66949542.cms','https://www.thehindu.com/sci-tech/technology/feeder/default.rss'],
  'SCIENCE':['https://timesofindia.indiatimes.com/rssfeeds/32952.cms','https://www.thehindu.com/sci-tech/science/feeder/default.rss'],
  'HEALTH':['https://timesofindia.indiatimes.com/rssfeeds/3908999.cms'],
  'SPORTS':['https://timesofindia.indiatimes.com/rssfeeds/4719148.cms','https://www.thehindu.com/sport/feeder/default.rss'],
  'ENTERTAINMENT':['https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms'],
};
function briefFeedUrl(region,topic,sources,customQuery){
  const qs='hl='+region.hl+'&gl='+region.gl+'&ceid='+region.ceid;
  const activeSrc=(sources||[]).filter(s=>s.enabled);
  if(activeSrc.length||customQuery){
    const siteStr=activeSrc.map(s=>'site:'+s.domain).join(' OR ');
    const base=customQuery||(TOPIC_TO_QUERY[topic||'']||'india');
    const q=siteStr?base+' ('+siteStr+')':base;
    return'https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&'+qs;
  }
  return topic
    ?'https://news.google.com/rss/headlines/section/topic/'+topic+'?'+qs
    :'https://news.google.com/rss?'+qs;
}
/* Pull the best thumbnail out of an RSS <item>: media tags, enclosure, then any <img> in the body. */
function extractItemImage(it){
  const looksImg=u=>u&&/\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(u);
  const mc=it.getElementsByTagName('media:content');
  for(let i=0;i<mc.length;i++){const u=mc[i].getAttribute('url'),t=mc[i].getAttribute('type')||'',m=mc[i].getAttribute('medium')||'';if(u&&(/^image/.test(t)||m==='image'||looksImg(u)))return u;}
  const mt=it.getElementsByTagName('media:thumbnail');
  if(mt.length&&mt[0].getAttribute('url'))return mt[0].getAttribute('url');
  const enc=it.getElementsByTagName('enclosure');
  for(let i=0;i<enc.length;i++){const u=enc[i].getAttribute('url'),t=enc[i].getAttribute('type')||'';if(u&&(/^image/.test(t)||looksImg(u)))return u;}
  const body=((it.getElementsByTagName('description')[0]||{}).textContent||'')+((it.getElementsByTagName('content:encoded')[0]||{}).textContent||'');
  const m=body.match(/<img[^>]+src=["']([^"']+)["']/i);
  return m?m[1]:'';
}
/* Parse any standard RSS/Atom XML into clean headline items. */
function parseGNewsXml(xml,defaultSource){
  const doc=new DOMParser().parseFromString(xml,'text/xml');
  if(doc.querySelector('parsererror'))throw new Error('Could not read the news feed');
  const childText=(parent,tag)=>{const e=parent.getElementsByTagName(tag)[0];return e?e.textContent.trim():''};
  const items=[];
  const nodes=doc.getElementsByTagName('item');
  for(let i=0;i<nodes.length;i++){
    const it=nodes[i];
    const link=childText(it,'link')||childText(it,'guid');
    let title=childText(it,'title');
    if(!link||!title)continue;
    const srcEl=it.getElementsByTagName('source')[0];
    let source=srcEl?srcEl.textContent.trim():defaultSource||'';
    if(source&&title.endsWith(' - '+source))title=title.slice(0,-(source.length+3)).trim();
    else if(!source){const m=title.match(/^(.+) - ([^-]{2,40})$/);if(m){title=m[1].trim();source=m[2].trim()}}
    const pub=childText(it,'pubDate')||childText(it,'updated');
    let publishedAt=0;if(pub){const d=Date.parse(pub);if(!isNaN(d))publishedAt=d}
    const catEl=it.getElementsByTagName('category')[0];
    const category=catEl?catEl.textContent.trim():'';
    items.push({title,url:link,source,publishedAt,image:extractItemImage(it),category});
  }
  return items;
}
const CORS_PROXIES=[
  u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),
  u=>'https://api.codetabs.com/v1/proxy/?quest='+encodeURIComponent(u),
  u=>'https://corsproxy.io/?url='+encodeURIComponent(u),
  u=>'https://corsproxy.org/?'+encodeURIComponent(u),
  u=>'https://thingproxy.freeboard.io/fetch/'+u,
  u=>'https://api.cors.lol/?url='+encodeURIComponent(u),
  u=>'https://cors-proxy.fringe.zone/'+u,
  u=>'https://proxy.cors.sh/'+u,
];
/* Fetch one RSS URL through the proxy pool. Direct fetch first, then proxies, rss2json last (it caches). */
async function fetchOneFeed(feedUrl,defaultSource){
  /* Cache-bust so proxies re-fetch instead of serving stale content */
  const sep=feedUrl.includes('?')?'&':'?';
  const freshUrl=feedUrl+sep+'_t='+Date.now();
  const parseXml=async text=>{
    if(!text||text.length<100||!text.includes('<item>'))throw new Error('not rss');
    return parseGNewsXml(text,defaultSource);
  };
  const tryDirect=async()=>{
    const res=await fetchWithTimeout(freshUrl,{cache:'no-store'},8000);
    if(!res.ok)throw new Error('direct '+res.status);
    return parseXml(await res.text());
  };
  const tryProxy=async p=>{
    const res=await fetchWithTimeout(p(freshUrl),{},12000);
    if(!res.ok)throw new Error('proxy '+res.status);
    return parseXml(await res.text());
  };
  const tryRss2json=async()=>{
    const res=await fetchWithTimeout('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(feedUrl)+'&count=30',{},15000);
    if(!res.ok)throw new Error('rss2json '+res.status);
    const json=await res.json();
    if(json.status!=='ok'||!Array.isArray(json.items)||!json.items.length)throw new Error('rss2json empty');
    return json.items.map(it=>{
      let title=it.title||'';const source=it.author||defaultSource||'';
      if(source&&title.endsWith(' - '+source))title=title.slice(0,-(source.length+3)).trim();
      const image=it.thumbnail||(it.enclosure&&it.enclosure.link)||'';
      const category=Array.isArray(it.categories)&&it.categories.length?it.categories[0]:'';
      return{title,url:it.link,source,publishedAt:it.pubDate?new Date(it.pubDate).getTime():0,image,category};
    }).filter(it=>it.title&&it.url);
  };
  /* Try direct + all proxies in parallel; fall back to rss2json only if all fail */
  try{return await Promise.any([tryDirect(),...CORS_PROXIES.map(p=>tryProxy(p))]);}
  catch(e){return tryRss2json();}
}
/* Fetch headlines: tries direct Indian news RSS feeds first, Google News as fallback. */
/* Drop duplicate stories when several outlets' feeds are merged. Keeps the first
   (most recent, since callers sort by date) of any headlines that normalize equal. */
function dedupeHeadlines(items){
  const seen=new Set(),out=[];
  for(const it of items){
    const key=String(it.title||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    if(key&&seen.has(key))continue;
    if(key)seen.add(key);
    out.push(it);
  }
  return out;
}
async function fetchBrief(regionId,topic,sources,customQuery){
  const region=briefRegion(regionId);
  /* Enrich saved source entries that predate the rss: field by merging with PRESET_SOURCES */
  const srcMap=Object.fromEntries(PRESET_SOURCES.map(s=>[s.domain,s]));
  const enriched=(sources||[]).map(s=>s.rss!==undefined?s:{...srcMap[s.domain],...s});
  const activeSrc=enriched.filter(s=>s.enabled);
  /* When specific sources selected: fetch their RSS feeds directly */
  if(activeSrc.length&&!customQuery){
    const rssSrcs=activeSrc.filter(s=>s.rss);
    if(rssSrcs.length){
      const settled=await Promise.allSettled(rssSrcs.map(s=>fetchOneFeed(s.rss,s.label)));
      const all=[];
      settled.forEach(r=>{if(r.status==='fulfilled')all.push(...r.value)});
      if(all.length){
        all.sort((a,b)=>b.publishedAt-a.publishedAt);
        return dedupeHeadlines(all).slice(0,40);
      }
    }
    /* No RSS-capable sources among selection — fall through to default feeds */
  }
  /* Custom query: use Google News search */
  if(customQuery){
    const feedUrl=briefFeedUrl(region,topic,sources,customQuery);
    let items;
    try{items=await fetchOneFeed(feedUrl,'Google News')}
    catch(e){throw new Error('Could not load headlines — check your connection and try again')}
    if(!items.length)throw new Error('No stories found');
    return items;
  }
  /* Default: fetch all direct feeds in parallel and merge results */
  const directUrls=DIRECT_FEEDS[topic||'']||DIRECT_FEEDS[''];
  const sourceNames={'timesofindia.indiatimes.com':'Times of India','thehindu.com':'The Hindu','hindustantimes.com':'Hindustan Times'};
  const getSrc=u=>{const h=Object.keys(sourceNames).find(k=>u.includes(k));return sourceNames[h]||''};
  const settled=await Promise.allSettled(directUrls.map(u=>fetchOneFeed(u,getSrc(u))));
  const all=[];
  settled.forEach(r=>{if(r.status==='fulfilled')all.push(...r.value)});
  if(all.length){
    all.sort((a,b)=>b.publishedAt-a.publishedAt);
    return dedupeHeadlines(all).slice(0,40);
  }
  throw new Error('Could not load headlines — check your connection and try again');
}
/* headlines cache — the brief shows instantly from the last fetch and refreshes in the background */
const BRIEF_TTL=20*60*1000;
function briefCacheKey(regionId,sources){
  const en=(sources||[]).filter(s=>s.enabled).map(s=>s.domain).sort().join(',');
  return'brief_v2:'+(regionId||'IN')+':'+(en||'default');
}
function readBriefCache(regionId,sources){
  try{
    const c=JSON.parse(localStorage.getItem(briefCacheKey(regionId,sources))||'null');
    if(c&&Array.isArray(c.items)&&c.items.length)return c;
  }catch(e){}
  return null;
}
function writeBriefCache(regionId,sources,items){
  try{localStorage.setItem(briefCacheKey(regionId,sources),JSON.stringify({at:Date.now(),items}))}catch(e){}
}
/* cached-first load used by the story circles on Home */
async function loadBriefCached(regionId,sources){
  const c=readBriefCache(regionId,sources);
  if(c&&Date.now()-c.at<BRIEF_TTL)return c.items;
  try{
    const items=await fetchBrief(regionId,'',sources,null);
    writeBriefCache(regionId,sources,items);
    return items;
  }catch(e){
    if(c)return c.items; // stale headlines beat a spinner
    throw e;
  }
}

/* ============================== seed content ============================== */
const WELCOME_HTML=[
'<p><em>Welcome! This is your own premium reading app — every feature unlocked, no subscription, forever free.</em></p>',
'<h2>Save anything</h2>',
'<p>Tap the round <strong>+</strong> button on the home screen and paste any link. The article is downloaded, stripped of clutter, and stored on your device so you can read it <strong>offline</strong> — on airplanes, subways, elevators, anywhere. If a page still has unwanted bits, long-press it and choose <strong>Edit content</strong> to remove blocks or edit the text.</p>',
'<h2>AI superpowers</h2>',
'<p>Tap the <strong>✦ AI</strong> icon in the header (or inside any article) to <strong>summarize</strong>, <strong>translate</strong> into Telugu, Hindi and many other languages, <strong>rewrite</strong>, or <strong>ask questions</strong> about an article — powered by your own free OpenRouter API key (DeepSeek, Llama, and more). Translations can be saved as new articles and even read aloud in తెలుగు or हिन्दी.</p>',
'<p>YouTube links are saved as <strong>Videos</strong> with their thumbnail, ready to watch from the Videos folder.</p>',
'<h2>A reading experience you control</h2>',
'<p>Inside any article tap <strong>Aa</strong> to choose fonts, text size, line spacing, and four color themes — Light, Sepia, Dark, and Black.</p>',
'<h2>Highlights &amp; notes — unlimited</h2>',
'<p>Select any text in an article to <mark>highlight it</mark> or attach a note. Find that great quote you want to remember! Everything you mark is collected in the <strong>Notes</strong> section of the sidebar.</p>',
'<h2>Listen with text-to-speech</h2>',
'<p>Have articles narrated to you. Open an article, tap <strong>⋯ → Listen</strong>, turn up the volume and relax. Build a <strong>Playlist</strong> from the ○○○ menu to listen to multiple articles seamlessly, back to back.</p>',
'<h2>Speed reading</h2>',
'<p>Get through articles up to <strong>3× faster</strong>. Tap <strong>⋯ → Speed Read</strong> in any article and words are flashed one at a time at your chosen pace.</p>',
'<h2>Stay organized</h2>',
'<p>Create folders from the <strong>+</strong> button, tag articles, sort your list by date, length, or popularity, and use <strong>full-text search</strong> to find anything you have ever saved.</p>',
'<h2>Install on your home screen</h2>',
'<p>In Safari tap the Share button, then <strong>Add to Home Screen</strong>. The app opens full screen and works completely offline.</p>',
'<p>Happy reading!</p>'].join('\n');

function makeSeed(){
  const html=WELCOME_HTML,text=htmlToText(html),words=countWords(text);
  return{
    id:'welcome',url:'',title:'Welcome to Evolve',source:'Evolve',author:'your reading app',
    image:'',html,text,excerpt:text.slice(0,220),words,readMin:readMinutes(words),
    isVideo:false,videoId:null,publishedAt:Date.now(),addedAt:Date.now(),
    liked:false,archived:false,folderId:null,tags:[],progress:0,opens:0,highlights:[]
  };
}

/* ============================== storage ============================== */
/* The library lives in IndexedDB, one record per article plus one record for everything
   else (settings, folders, routine, feeds…). It used to be a single localStorage entry,
   which Safari caps at ~5 MB, so a few hundred saved articles hit "Storage is full".
   - Saves write only the articles that changed (updates are immutable, so a changed
     article is a new object), which keeps a 50 MB library as quick to save as a small one.
   - Everything in one save is one transaction: it lands completely or not at all.
   - iOS sometimes drops the database connection while the app is in the background;
     a failed save reconnects and tries again before giving up.
   - The old localStorage copy is moved over once, then freed.
   - If IndexedDB can't be opened at all (some private windows) the app falls back to
     localStorage as before. */
const STORE_DB='instapaper-store',META_KEY_IDB='meta';
let _storeDB=null,STORE_IDB=true,STORE_BOOT=null;
/* what IndexedDB holds right now: the meta record's text, and id → the article object last written */
const STORE_SAVED={meta:null,arts:new Map()};
function storeDB(){
  if(_storeDB)return _storeDB;
  const p=new Promise((res,rej)=>{
    let r;try{r=indexedDB.open(STORE_DB,1)}catch(e){return rej(e)}
    const to=setTimeout(()=>rej(new Error('IndexedDB open timed out')),5000); // an iOS bug can leave open() hanging
    r.onupgradeneeded=e=>{const db=e.target.result;
      if(!db.objectStoreNames.contains('kv'))db.createObjectStore('kv');
      if(!db.objectStoreNames.contains('articles'))db.createObjectStore('articles');
    };
    r.onsuccess=e=>{clearTimeout(to);const db=e.target.result;
      const drop=()=>{if(_storeDB===p)_storeDB=null;try{db.close()}catch(x){}};
      db.onclose=drop;db.onversionchange=drop; // reconnect on the next save
      res(db)};
    r.onerror=()=>{clearTimeout(to);rej(r.error)};
  });
  _storeDB=p;p.catch(()=>{if(_storeDB===p)_storeDB=null});
  return p;
}
const reqP=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
/* Reads the whole library. Resolves {meta, arts} or null when nothing is stored yet. */
function storeRead(){return storeDB().then(db=>{
  const t=db.transaction(['kv','articles'],'readonly');
  return Promise.all([reqP(t.objectStore('kv').get(META_KEY_IDB)),reqP(t.objectStore('articles').getAll())]);
}).then(([meta,arts])=>{
  if(typeof meta!=='string'||!meta)return null;
  return{meta,arts:arts||[]};
})}
/* Rebuild the plain library object from the stored records, and remember what is stored. */
function assembleStore(rec){
  const d=JSON.parse(rec.meta);
  const byId=new Map();
  rec.arts.forEach(s=>{try{const a=JSON.parse(s);if(a&&a.id!=null)byId.set(String(a.id),a)}catch(e){}});
  const order=Array.isArray(d.articleOrder)?d.articleOrder:[],extra=Array.isArray(d.articleExtra)?d.articleExtra:[];
  const out=[],used=new Set();
  order.forEach(k=>{
    if(k&&typeof k==='object'){const a=extra[k.x];if(a)out.push(a);return}
    const a=byId.get(String(k));if(a&&!used.has(String(k))){used.add(String(k));out.push(a)}
  });
  byId.forEach((a,id)=>{if(!used.has(id))out.push(a)}); // stored but missing from the order: keep it, never drop it
  delete d.articleOrder;delete d.articleExtra;d.articles=out;
  STORE_SAVED.meta=rec.meta;STORE_SAVED.arts=new Map();
  out.forEach(a=>{if(a&&a.id!=null&&!STORE_SAVED.arts.has(String(a.id)))STORE_SAVED.arts.set(String(a.id),a)});
  return d;
}
/* Write d to IndexedDB: changed/new articles, removed ones, and the meta record, in one transaction. */
function idbWrite(d){
  const arts=Array.isArray(d.articles)?d.articles:[];
  const prev=STORE_SAVED.arts,next=new Map(),order=[],extra=[],puts=[];
  arts.forEach(a=>{
    if(!a||a.id==null||next.has(String(a.id))){order.push({x:extra.length});extra.push(a);return} // no id or a duplicate id: keep it inside meta
    const id=String(a.id);next.set(id,a);order.push(id);
    if(prev.get(id)!==a)puts.push([id,JSON.stringify(a)]);
  });
  const dels=[];prev.forEach((a,id)=>{if(!next.has(id))dels.push(id)});
  const metaObj=Object.assign({},d,{articleOrder:order,articleExtra:extra});delete metaObj.articles;
  const meta=JSON.stringify(metaObj);
  if(!puts.length&&!dels.length&&meta===STORE_SAVED.meta)return Promise.resolve();
  return storeDB().then(db=>new Promise((res,rej)=>{
    const t=db.transaction(['kv','articles'],'readwrite'),as=t.objectStore('articles');
    puts.forEach(([id,s])=>as.put(s,id));dels.forEach(id=>as.delete(id));
    if(meta!==STORE_SAVED.meta)t.objectStore('kv').put(meta,META_KEY_IDB);
    t.oncomplete=()=>{STORE_SAVED.meta=meta;STORE_SAVED.arts=next;res()};
    t.onerror=e=>{e&&e.preventDefault&&e.preventDefault()};
    t.onabort=()=>rej(t.error||new Error('save aborted'));
  }));
}
function bootStore(){
  const fromLS=()=>{try{return localStorage.getItem(STORE_KEY)}catch(e){return null}};
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){} // ask not to be evicted
  return storeRead().then(rec=>{
    if(rec){STORE_BOOT=assembleStore(rec);return}
    const ls=fromLS();if(!ls)return;
    let d;try{d=JSON.parse(ls)}catch(e){return}
    STORE_BOOT=d;
    // first run with IndexedDB: copy the localStorage library over, and only then free localStorage
    return idbWrite(d).then(()=>{try{localStorage.removeItem(STORE_KEY)}catch(e){}},()=>{STORE_IDB=false});
  },()=>{STORE_IDB=false;try{STORE_BOOT=JSON.parse(fromLS()||'null')}catch(e){STORE_BOOT=null}});
}
const STORE_FULL_MSG='Your iPhone is out of space, so the latest changes couldn’t be saved. Free up some space (or delete old articles), and they’ll save again.';
const STORE_FAIL_MSG='Couldn’t save your latest changes. Close the app fully and open it again.';
const isQuota=e=>!!e&&(e.name==='QuotaExceededError'||e.code===22||/quota|space/i.test(String(e.message||'')));
const fmtBytes=n=>n>=1e9?(n/1e9).toFixed(1)+' GB':n>=1e6?(n/1e6).toFixed(n>=1e8?0:1)+' MB':Math.max(1,Math.round(n/1e3))+' KB';
/* Saves run one at a time, and a queued save that a newer one supersedes is skipped (the
   newer one carries its changes), so an old snapshot can never land after a newer one. */
let storeChain=Promise.resolve(),storeLatest=null;
function writeStore(d,onFail,onOk){
  if(STORE_IDB){
    storeLatest=d;
    storeChain=storeChain.then(()=>{
      if(storeLatest!==d)return;
      // a dropped connection (iOS does this to backgrounded apps) gets one fresh retry before we tell anyone
      return idbWrite(d).catch(e=>{if(isQuota(e))throw e;_storeDB=null;return idbWrite(storeLatest)})
        .then(()=>{onOk&&onOk()},e=>{console.warn('save failed',e);onFail&&onFail(isQuota(e)?STORE_FULL_MSG:STORE_FAIL_MSG)});
    });
    return;
  }
  try{localStorage.setItem(STORE_KEY,JSON.stringify(d));onOk&&onOk()}catch(e){onFail&&onFail('Storage is full. Delete some articles (or clear the archive in Settings) so new saves can be kept offline.')}
}
function loadStore(){
  let d=STORE_BOOT;
  STORE_BOOT=null; // it lives in React state from here on
  if(!d||typeof d!=='object')d={};
  /* interfaces (skins.js): an install from before them keeps the look it had (Classic) until you pick another */
  if(d.settings&&typeof d.settings==='object'&&Object.keys(d.settings).length&&!d.settings.skin)d.settings.skin='classic';
  d.settings=Object.assign({},DEFAULT_SETTINGS,d.settings||{});
  if(DEAD_MODELS.includes(d.settings.aiModel))d.settings.aiModel=DEFAULT_SETTINGS.aiModel;
  // The app now opens on Home / Library. Move existing installs over once;
  // Settings → Home page can still pick My Routine again afterwards.
  // Home by topic: "All" means everything (videos and posts too); the old articles-only default is lifted once
  if(!d.settings.homeTopicsV1){if(d.settings.typeFilter==='article')d.settings.typeFilter='all';d.settings.homeTopicsV1=true}
  // transcripts now run on GitHub by themselves (no Mac needed): move the old Mac default over once
  if(!d.settings.txGithubV1){d.settings.whisperRunner='github';d.settings.txGithubV1=true}
  if(!d.settings.homeDefaultV2){if(d.settings.homePage==='brief')d.settings.homePage='home';d.settings.homeDefaultV2=true}
  if(!d.settings.homeDefaultV3){if(!d.settings.homePage||d.settings.homePage==='home')d.settings.homePage='dash';d.settings.homeDefaultV3=true} // Home = widgets; Library = the reading list
  d.articles=Array.isArray(d.articles)?d.articles:[];
  d.folders=Array.isArray(d.folders)?d.folders:[];
  d.articles.forEach(a=>{a.tags=Array.isArray(a.tags)?a.tags:[];a.highlights=Array.isArray(a.highlights)?a.highlights:[]});
  // Once: videos that only came in to hold a transcript (no like, folder or tags) leave Home; Save brings one back
  if(!d.settings.routineOnlyV1){d.articles=d.articles.map(a=>(a.isVideo&&!a.isEdition&&!a.liked&&!a.folderId&&!a.tags.length&&((a.transcript&&String(a.transcript).trim())||(a.editions&&Object.keys(a.editions).length)))?{...a,routineOnly:true}:a);d.settings.routineOnlyV1=true}
  d.sites=Array.isArray(d.sites)?d.sites:[];
  d.siteFolders=Array.isArray(d.siteFolders)?d.siteFolders:[];
  d.siteHistory=Array.isArray(d.siteHistory)?d.siteHistory:[]; // browser visit log (most visited / history)
  d.feeds=Array.isArray(d.feeds)?d.feeds:[];
  d.feeds.forEach(f=>{if(typeof f.groupId==='undefined')f.groupId=null});
  d.blogGroups=Array.isArray(d.blogGroups)?d.blogGroups:[];
  if(!d.blogFeeds||typeof d.blogFeeds!=='object')d.blogFeeds={};
  if(!d.blogSeen||typeof d.blogSeen!=='object')d.blogSeen={};
  // Threads — topic timelines that mix notes, links, images & saved articles,
  // optionally auto-fed by an RSS source. entries are stored newest-first.
  d.threads=Array.isArray(d.threads)?d.threads:[];
  d.threads.forEach(t=>{t.entries=Array.isArray(t.entries)?t.entries:[]});
  if(!d.threadFeeds||typeof d.threadFeeds!=='object')d.threadFeeds={};
  if(!d.threadSeen||typeof d.threadSeen!=='object')d.threadSeen={};
  d.vault=d.vault&&d.vault.ct?d.vault:null;
  if(!d.brief||typeof d.brief!=='object')d.brief={};
  d.brief.groups=Array.isArray(d.brief.groups)?d.brief.groups:[];
  d.brief.items=Array.isArray(d.brief.items)?d.brief.items:[];
  d.brief.items=d.brief.items.map(fixSocialItem); // accounts saved as plain links get their app and handle
  if(!d.brief.seeded&&!d.brief.items.length){ // first run: seed a Social group
    const gid=uid(),now=Date.now();
    d.brief.groups=[{id:gid,name:'Social'}].concat(d.brief.groups);
    d.brief.items=[['YouTube','https://www.youtube.com'],['Telegram','https://web.telegram.org'],['Instagram','https://www.instagram.com'],['X','https://x.com'],['WhatsApp','https://web.whatsapp.com']]
      .map((s,i)=>({id:uid(),groupId:gid,kind:'link',name:s[0],url:s[1],channelId:'',addedAt:now+i}));
  }
  d.brief.seeded=true;
  if(!Array.isArray(d.brief.slots)||!d.brief.slots.length)d.brief.slots=BRIEF_SLOTS0.map(s=>({...s}));
  /* once: Morning / Afternoon / Night become two periods, 12 AM – 12 PM and 12 PM – 12 AM */
  if(!d.brief.periodsV1){d.brief.slots=BRIEF_SLOTS0.map(s=>({...s}));d.brief.periodsV1=true}
  d.brief.done=normalizeDone(d.brief.done);
  if(!d.brief.yt||typeof d.brief.yt!=='object')d.brief.yt={};
  if(!d.brief.feeds||typeof d.brief.feeds!=='object')d.brief.feeds={};
  if(!d.seeded){d.articles.unshift(makeSeed());d.seeded=true}
  // TURN — tilt-based pomodoro timer. presets are the 4 compass minutes (N,E,S,W).
  if(!d.turn||typeof d.turn!=='object')d.turn={};
  if(!Array.isArray(d.turn.presets)||d.turn.presets.length!==4)d.turn.presets=[5,20,75,45];
  if(!(d.turn.breakMin>0))d.turn.breakMin=5;
  if(!(d.turn.longMin>0))d.turn.longMin=15;
  if(!Array.isArray(d.turn.tags))d.turn.tags=['READING','DRAWING','WORKOUT','MEDITATION'];
  if(!Array.isArray(d.turn.records))d.turn.records=[];
  if(d.turn.theme!=='black')d.turn.theme='white';
  if(d.turn.session&&!(d.turn.session.startedAt>0))d.turn.session=null;
  return d;
}

/* ============================== media store (IndexedDB) ============================== */
/* Photos & files are far too large for localStorage, so their blobs + metadata live
   in IndexedDB. This subsystem is intentionally separate from the article store and is
   included in the backup file too (fullBackupBlob / restoreBackupExtra). */
const MEDIA_DB='instapaper-media',MEDIA_VER=1;
let _mediaDB=null;
function mediaDB(){
  if(_mediaDB)return _mediaDB;
  _mediaDB=new Promise((res,rej)=>{
    let r;try{r=indexedDB.open(MEDIA_DB,MEDIA_VER)}catch(e){return rej(e)}
    r.onupgradeneeded=e=>{const db=e.target.result;
      if(!db.objectStoreNames.contains('media'))db.createObjectStore('media',{keyPath:'id'});
      if(!db.objectStoreNames.contains('albums'))db.createObjectStore('albums',{keyPath:'id'});
    };
    r.onsuccess=e=>{const db=e.target.result;db.onclose=db.onversionchange=()=>{_mediaDB=null;try{db.close()}catch(x){}};res(db)};
    r.onerror=()=>{_mediaDB=null;rej(r.error)};
  });
  return _mediaDB;
}
/* iOS can drop the connection of a backgrounded app; a closed connection reopens once */
const idbRetry=f=>f().catch(e=>{if(e&&e.name==='InvalidStateError'){_mediaDB=null;return f()}throw e});
function idbAll(store){return idbRetry(()=>idbAll1(store))}
function idbPut(store,val){return idbRetry(()=>idbPut1(store,val))}
function idbDel(store,id){return idbRetry(()=>idbDel1(store,id))}
function idbAll1(store){return mediaDB().then(db=>new Promise((res,rej)=>{const r=db.transaction(store,'readonly').objectStore(store).getAll();r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(r.error)}))}
function idbPut1(store,val){return mediaDB().then(db=>new Promise((res,rej)=>{const t=db.transaction(store,'readwrite');t.objectStore(store).put(val);t.oncomplete=()=>res(val);t.onerror=()=>rej(t.error)}))}
function idbDel1(store,id){return mediaDB().then(db=>new Promise((res,rej)=>{const t=db.transaction(store,'readwrite');t.objectStore(store).delete(id);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)}))}

/* ---------- full backup: everything the app keeps on this phone, in one file ----------
   The file is the main store as before (so older versions can still read it) plus "_extra":
   every app setting kept per device (Past days, pinned items, streak, book and edition preferences…) and the
   photo / video and book databases, files included (as base64). It is built piece by piece into a Blob so a big
   photo library doesn't have to fit in one string. */
const BACKUP_DBS=[{name:'instapaper-media',version:1,stores:{media:'id',albums:'id'}},{name:'instapaper-books',version:1,stores:{books:'id',files:'id',parsed:'id'}}];
const BACKUP_SKIP_LS=/^(instapaper_v1|insta_avatars_v1|insta_proxy_stats|insta_last_error|insta_snapshot_ok)$/;
function openBackupDb(d){return new Promise((res,rej)=>{let r;try{r=indexedDB.open(d.name,d.version)}catch(e){return rej(e)}
  r.onupgradeneeded=e=>{const db=e.target.result;Object.keys(d.stores).forEach(n=>{if(!db.objectStoreNames.contains(n))db.createObjectStore(n,{keyPath:d.stores[n]})})};
  r.onsuccess=e=>res(e.target.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'))})}
const blobB64=b=>new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(String(fr.result).replace(/^data:[^,]*,/,''));fr.onerror=()=>rej(fr.error);fr.readAsDataURL(b)});
async function packValue(v){
  if(v instanceof Blob)return{__blob:{type:v.type||'',b64:await blobB64(v)}};
  if(v instanceof ArrayBuffer||ArrayBuffer.isView(v))return{__ab:await blobB64(new Blob([v]))};
  if(Array.isArray(v)){const o=[];for(const x of v)o.push(await packValue(x));return o}
  if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v))o[k]=await packValue(v[k]);return o}
  return v;
}
function unpackValue(v){
  if(Array.isArray(v))return v.map(unpackValue);
  if(v&&typeof v==='object'){
    if(v.__blob){const bin=atob(v.__blob.b64||'');const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:v.__blob.type||''})}
    if(typeof v.__ab==='string'){const bin=atob(v.__ab);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer}
    const o={};for(const k of Object.keys(v))o[k]=unpackValue(v[k]);return o;
  }
  return v;
}
async function fullBackupBlob(data,onStep){
  let blob=new Blob([]),parts=[],size=0;
  const push=t=>{parts.push(t);size+=t.length;if(size>2e6){blob=new Blob([blob].concat(parts));parts=[];size=0}};
  const head=JSON.stringify(data);push(head.slice(0,-1));
  const local={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&!BACKUP_SKIP_LS.test(k))local[k]=localStorage.getItem(k)}}catch(e){}
  push((head.length>2?',':'')+'"_extra":{"v":2,"at":'+Date.now()+',"local":'+JSON.stringify(local)+',"idb":[');
  const counts={};
  for(let di=0;di<BACKUP_DBS.length;di++){const d=BACKUP_DBS[di];
    push((di?',':'')+'{"name":'+JSON.stringify(d.name)+',"version":'+d.version+',"stores":[');
    let db=null;try{db=await openBackupDb(d)}catch(e){}
    const names=Object.keys(d.stores);
    for(let si=0;si<names.length;si++){const n=names[si];
      push((si?',':'')+'{"name":'+JSON.stringify(n)+',"keyPath":'+JSON.stringify(d.stores[n])+',"rows":[');
      let rows=[];if(db){try{rows=await new Promise((res,rej)=>{const r=db.transaction(n,'readonly').objectStore(n).getAll();r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(r.error)})}catch(e){rows=[]}}
      for(let i=0;i<rows.length;i++){onStep&&onStep(d.name.replace('instapaper-',''),i+1,rows.length);push((i?',':'')+JSON.stringify(await packValue(rows[i])))}
      counts[n]=rows.length;push(']}');
    }
    try{db&&db.close()}catch(e){}
    push(']}');
  }
  push(']}}');
  blob=new Blob([blob].concat(parts),{type:'application/json'});
  return{blob,counts};
}
async function restoreBackupExtra(x){
  if(!x||typeof x!=='object')return{local:0,rows:0};
  let nl=0,nr=0;
  Object.entries(x.local||{}).forEach(([k,v])=>{if(BACKUP_SKIP_LS.test(k)||typeof v!=='string')return;try{localStorage.setItem(k,v);nl++}catch(e){}});
  for(const d of x.idb||[]){
    const def=BACKUP_DBS.find(b=>b.name===d.name);if(!def)continue;
    let db;try{db=await openBackupDb(def)}catch(e){continue}
    for(const st of d.stores||[]){if(!def.stores[st.name])continue;
      const rows=(st.rows||[]).map(unpackValue);
      await new Promise(res=>{const t=db.transaction(st.name,'readwrite');const o=t.objectStore(st.name);rows.forEach(r=>{try{o.put(r);nr++}catch(e){}});t.oncomplete=res;t.onerror=res;t.onabort=res});
    }
    try{db.close()}catch(e){}
  }
  return{local:nl,rows:nr};
}

/* ============================== icons ============================== */
function Svg(props,...kids){
  return h('svg',Object.assign({xmlns:'http://www.w3.org/2000/svg',width:props.size||22,height:props.size||22,viewBox:props.vb||'0 0 24 24',fill:'none',style:Object.assign({display:'block',flexShrink:0},props.style||{})},{}),...kids);
}
function P(d,extra){return h('path',Object.assign({d,stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round'},extra||{}))}
const Icons={
  menu:s=>Svg({size:s},P('M3.5 6.5h17M3.5 12h17M3.5 17.5h17')),
  dots:s=>Svg({size:s},h('circle',{cx:5,cy:12,r:1.9,stroke:'currentColor',strokeWidth:1.5}),h('circle',{cx:12,cy:12,r:1.9,stroke:'currentColor',strokeWidth:1.5}),h('circle',{cx:19,cy:12,r:1.9,stroke:'currentColor',strokeWidth:1.5})),
  search:s=>Svg({size:s},h('circle',{cx:11,cy:11,r:6.5,stroke:'currentColor',strokeWidth:1.7}),P('M16 16l4.2 4.2')),
  home:s=>Svg({size:s},P('M4 11.2 12 4l8 7.2'),P('M5.8 9.8V20h12.4V9.8'),P('M10 20v-5h4v5')),
  heart:(s,fill)=>Svg({size:s},h('path',{d:'M12 20.2S4 14.8 4 9.6C4 6.9 6.1 5 8.5 5c1.5 0 2.8.8 3.5 2 .7-1.2 2-2 3.5-2C17.9 5 20 6.9 20 9.6c0 5.2-8 10.6-8 10.6Z',stroke:'currentColor',strokeWidth:1.7,strokeLinejoin:'round',fill:fill?'currentColor':'none'})),
  archive:s=>Svg({size:s},h('rect',{x:3.5,y:5,width:17,height:4.4,rx:1,stroke:'currentColor',strokeWidth:1.7}),P('M5.2 9.4V19h13.6V9.4'),P('M9.8 13h4.4')),
  video:s=>Svg({size:s},h('rect',{x:3.5,y:5.5,width:17,height:13,rx:2.6,stroke:'currentColor',strokeWidth:1.7}),h('path',{d:'M10.3 9.3v5.4l4.8-2.7-4.8-2.7Z',fill:'currentColor'})),
  notes:s=>Svg({size:s},P('M4 5.8C4 4.8 4.8 4 5.8 4h12.4c1 0 1.8.8 1.8 1.8v9.4c0 1-.8 1.8-1.8 1.8H9l-3.6 3v-3H5.8c-1 0-1.8-.8-1.8-1.8V5.8Z'),P('M8 8.6h8M8 12h5.5')),
  tag:s=>Svg({size:s},P('M4 5.5C4 4.7 4.7 4 5.5 4h5.2c.4 0 .8.2 1.1.4l7.7 7.7c.6.6.6 1.6 0 2.2l-5.2 5.2c-.6.6-1.6.6-2.2 0L4.4 11.8a1.6 1.6 0 0 1-.4-1.1V5.5Z'),h('circle',{cx:8.6,cy:8.6,r:1.3,fill:'currentColor'})),
  folder:s=>Svg({size:s},P('M3.5 7c0-1 .8-1.8 1.8-1.8h4l2 2.2h7.4c1 0 1.8.8 1.8 1.8v8c0 1-.8 1.8-1.8 1.8H5.3c-1 0-1.8-.8-1.8-1.8V7Z'),P('M3.5 10h17')),
  plus:s=>Svg({size:s},P('M12 4.5v15M4.5 12h15')),
  gear:s=>Svg({size:s},P('M12.22 2.5h-.44a1.9 1.9 0 0 0-1.9 1.9v.17a1.9 1.9 0 0 1-.95 1.64l-.41.24a1.9 1.9 0 0 1-1.9 0l-.14-.08a1.9 1.9 0 0 0-2.6.7l-.21.36a1.9 1.9 0 0 0 .7 2.6l.14.09a1.9 1.9 0 0 1 .95 1.63v.49a1.9 1.9 0 0 1-.95 1.65l-.14.08a1.9 1.9 0 0 0-.7 2.6l.21.36a1.9 1.9 0 0 0 2.6.7l.14-.08a1.9 1.9 0 0 1 1.9 0l.41.24a1.9 1.9 0 0 1 .95 1.64v.17a1.9 1.9 0 0 0 1.9 1.9h.44a1.9 1.9 0 0 0 1.9-1.9v-.17a1.9 1.9 0 0 1 .95-1.64l.41-.24a1.9 1.9 0 0 1 1.9 0l.14.08a1.9 1.9 0 0 0 2.6-.7l.21-.37a1.9 1.9 0 0 0-.7-2.6l-.14-.08a1.9 1.9 0 0 1-.95-1.65v-.48a1.9 1.9 0 0 1 .95-1.65l.14-.08a1.9 1.9 0 0 0 .7-2.6l-.21-.36a1.9 1.9 0 0 0-2.6-.7l-.14.08a1.9 1.9 0 0 1-1.9 0l-.41-.24a1.9 1.9 0 0 1-.95-1.64V4.4a1.9 1.9 0 0 0-1.9-1.9Z'),h('circle',{cx:12,cy:12,r:2.9,stroke:'currentColor',strokeWidth:1.7})),
  toTop:s=>Svg({size:s},P('M6 4.5h12M12 20V9M7.5 13.5 12 9l4.5 4.5')),
  toBottom:s=>Svg({size:s},P('M6 19.5h12M12 4v11M7.5 10.5 12 15l4.5-4.5')),
  collapseAll:s=>Svg({size:s},P('M7 4.5 12 9l5-4.5M7 19.5 12 15l5 4.5')),
  expandAll:s=>Svg({size:s},P('M7 8.5 12 4l5 4.5M7 15.5l5 4.5 5-4.5')),
  back:s=>Svg({size:s},P('M14.5 5.5 8 12l6.5 6.5')),
  chevR:s=>Svg({size:s},P('M9.5 5.5 16 12l-6.5 6.5')),
  chevD:s=>Svg({size:s},P('M5.5 9.5 12 16l6.5-6.5')),
  share:s=>Svg({size:s},P('M12 3.5v11M8.2 7 12 3.3 15.8 7'),P('M6.5 11H5.8C4.8 11 4 11.8 4 12.8v6c0 1 .8 1.8 1.8 1.8h12.4c1 0 1.8-.8 1.8-1.8v-6c0-1-.8-1.8-1.8-1.8h-.7')),
  play:(s,fill)=>Svg({size:s},h('path',{d:'M7.5 5.2v13.6L19 12 7.5 5.2Z',fill:fill?'currentColor':'none',stroke:'currentColor',strokeWidth:1.7,strokeLinejoin:'round'})),
  pause:s=>Svg({size:s},h('rect',{x:6.4,y:5,width:3.6,height:14,rx:1,fill:'currentColor'}),h('rect',{x:14,y:5,width:3.6,height:14,rx:1,fill:'currentColor'})),
  skipB:s=>Svg({size:s},h('path',{d:'M19 6.5v11L11.5 12 19 6.5Z',fill:'currentColor'}),h('rect',{x:5.5,y:6,width:2.2,height:12,rx:1,fill:'currentColor'})),
  skipF:s=>Svg({size:s},h('path',{d:'M5 6.5v11L12.5 12 5 6.5Z',fill:'currentColor'}),h('rect',{x:16.3,y:6,width:2.2,height:12,rx:1,fill:'currentColor'})),
  headphones:s=>Svg({size:s},P('M4.5 17v-4.5a7.5 7.5 0 0 1 15 0V17'),P('M4.5 13.8h2.2c.7 0 1.3.6 1.3 1.3v3.1c0 .7-.6 1.3-1.3 1.3H5.8c-.7 0-1.3-.6-1.3-1.3v-4.4ZM19.5 13.8h-2.2c-.7 0-1.3.6-1.3 1.3v3.1c0 .7.6 1.3 1.3 1.3h.9c.7 0 1.3-.6 1.3-1.3v-4.4Z')),
  bolt:s=>Svg({size:s},P('M13 3 5.5 13.5h5L11 21l7.5-10.5h-5L13 3Z')),
  sort:s=>Svg({size:s},P('M8 5v14M8 5 4.8 8.2M8 5l3.2 3.2'),P('M16 19V5M16 19l-3.2-3.2M16 19l3.2-3.2')),
  filter:s=>Svg({size:s},P('M4 7h16M7 12h10M10 17h4')),
  calendar:s=>Svg({size:s},h('rect',{x:3.5,y:5,width:17,height:15,rx:2.2,stroke:'currentColor',strokeWidth:1.7}),P('M3.5 9.5h17M8 3.2v3.6M16 3.2v3.6')),
  sun:s=>Svg({size:s},h('circle',{cx:12,cy:12,r:4.2,stroke:'currentColor',strokeWidth:1.7}),P('M12 2.6v2.4M12 19v2.4M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M2.6 12h2.4M19 12h2.4M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7')),
  flame:s=>Svg({size:s},h('path',{d:'M12 2.5c.7 2.6-.8 4-2 5.2C8.8 9 7.8 10.6 7.8 12.6a4.2 4.2 0 0 0 8.4 0c0-1.2-.4-2.3-1.1-3.2 1 .4 1.8 1.2 2.2 2.5C18.4 8.7 16.5 5.2 12 2.5Z',fill:'currentColor',stroke:'none'})),
  bell:(s,fill)=>Svg({size:s},h('path',{d:'M6 9.5a6 6 0 0 1 12 0c0 4.5 1.2 5.8 1.8 6.5H4.2C4.8 15.3 6 14 6 9.5Z',fill:fill?'currentColor':'none',stroke:'currentColor',strokeWidth:1.7,strokeLinejoin:'round'}),P('M10 19.5a2 2 0 0 0 4 0')),
  chart:s=>Svg({size:s},P('M4 4v16h16'),h('rect',{x:7,y:11,width:3,height:6,rx:1,fill:'currentColor'}),h('rect',{x:12,y:8,width:3,height:9,rx:1,fill:'currentColor'}),h('rect',{x:17,y:5,width:3,height:12,rx:1,fill:'currentColor'})),
  newspaper:s=>Svg({size:s},P('M4 5.5h12.5v13H5.3c-.7 0-1.3-.6-1.3-1.3V5.5Z'),P('M16.5 8.5H19c.6 0 1 .4 1 1v7.7c0 .7-.6 1.3-1.3 1.3'),P('M6.8 8.5h6.9M6.8 11.5h6.9M6.8 14.5h4.4')),
  phone:s=>Svg({size:s},h('rect',{x:6.5,y:2.5,width:11,height:19,rx:2.6,stroke:'currentColor',strokeWidth:1.7}),P('M10.5 18.6h3')),
  send:s=>Svg({size:s},h('path',{d:'M21 4 3 11l6 2.4L11 20l3.2-4.6L21 4Z',fill:'none',stroke:'currentColor',strokeWidth:1.6,strokeLinejoin:'round'}),P('M21 4 9.4 13.4')),
  rss:s=>Svg({size:s},h('circle',{cx:6,cy:18,r:1.6,fill:'currentColor'}),P('M5 11.5a7.5 7.5 0 0 1 7.5 7.5M5 5.5a13.5 13.5 0 0 1 13.5 13.5')),
  checkCircle:(s,fill)=>Svg({size:s},h('circle',{cx:12,cy:12,r:8.5,stroke:'currentColor',strokeWidth:1.7,fill:fill?'currentColor':'none'}),fill?P('M8.5 12.2l2.4 2.4 4.6-4.8',{stroke:'#fff',strokeWidth:2}):P('M8.5 12.2l2.4 2.4 4.6-4.8')),
  playlist:s=>Svg({size:s},P('M4 6.5h11M4 11h11M4 15.5h6'),h('circle',{cx:16.7,cy:16.8,r:2.3,stroke:'currentColor',strokeWidth:1.6}),P('M19 16.8V9.5l2.5-.8')),
  trash:s=>Svg({size:s},P('M4.5 6.5h15M9.5 6V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V6'),P('M6.3 6.5 7 19c.05.9.8 1.5 1.7 1.5h6.6c.9 0 1.65-.6 1.7-1.5l.7-12.5'),P('M10 10.5v6M14 10.5v6')),
  pencil:s=>Svg({size:s},P('M14.5 5.5 18.5 9.5M4.5 19.5l.8-3.6L16.5 4.7c.7-.7 1.9-.7 2.6 0l.2.2c.7.7.7 1.9 0 2.6L8.1 18.7l-3.6.8Z')),
  x:s=>Svg({size:s},P('M6 6l12 12M18 6 6 18')),
  link:s=>Svg({size:s},P('M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 1 0-5.7-5.7L11.6 6.7'),P('M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 1 0 5.7 5.7l1.5-1.5')),
  copy:s=>Svg({size:s},h('rect',{x:8.5,y:8.5,width:11,height:11,rx:2,stroke:'currentColor',strokeWidth:1.7}),P('M5.5 14.5h-.2A1.8 1.8 0 0 1 3.5 12.7V5.3c0-1 .8-1.8 1.8-1.8h7.4c1 0 1.8.8 1.8 1.8v.2')),
  check:s=>Svg({size:s},P('M5 12.5l4.5 4.5L19 7.5')),
  highlight:s=>Svg({size:s},P('M8.5 13.5 5 17v2.5h6L14.5 16'),P('M9 13l7.8-7.8c.7-.7 1.9-.7 2.6 0l.2.2-.2-.2c.7.7.7 1.9 0 2.6L11.6 15.6 9 13Z')),
  note:s=>Svg({size:s},P('M5 5.8C5 4.8 5.8 4 6.8 4h10.4c1 0 1.8.8 1.8 1.8v8.9L14.7 19H6.8c-1 0-1.8-.8-1.8-1.8V5.8Z'),P('M14.7 19v-4.3H19')),
  moon:s=>Svg({size:s},P('M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z')),
  globe:s=>Svg({size:s},h('circle',{cx:12,cy:12,r:8.5,stroke:'currentColor',strokeWidth:1.7}),P('M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5s1.2-6.2 3.6-8.5Z')),
  download:s=>Svg({size:s},P('M12 4v11M8 11.2 12 15.2 16 11.2'),P('M4.5 16.5v2c0 1 .8 1.8 1.8 1.8h11.4c1 0 1.8-.8 1.8-1.8v-2')),
  upload:s=>Svg({size:s},P('M12 15V4M8 7.8 12 3.8 16 7.8'),P('M4.5 16.5v2c0 1 .8 1.8 1.8 1.8h11.4c1 0 1.8-.8 1.8-1.8v-2')),
  ai:s=>Svg({size:s},P('M11 3.8 12.7 8.6 17.5 10.3 12.7 12 11 16.8 9.3 12 4.5 10.3 9.3 8.6 11 3.8Z'),P('M18 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z',{strokeWidth:1.4})),
  contrast:s=>Svg({size:s},h('circle',{cx:12,cy:12,r:8.5,stroke:'currentColor',strokeWidth:1.7}),h('path',{d:'M12 3.5a8.5 8.5 0 0 1 0 17V3.5Z',fill:'currentColor'})),
  blocks:s=>Svg({size:s},h('rect',{x:4,y:4,width:16,height:6.5,rx:1.5,stroke:'currentColor',strokeWidth:1.7}),h('rect',{x:4,y:13.5,width:9,height:6.5,rx:1.5,stroke:'currentColor',strokeWidth:1.7}),P('M16.5 15.2l3 3M19.5 15.2l-3 3')),
  refresh:s=>Svg({size:s},P('M19.5 12a7.5 7.5 0 1 1-2.2-5.3'),P('M19.6 3.6v3.6h-3.6')),
  external:s=>Svg({size:s},P('M9.5 5H6.8C5.8 5 5 5.8 5 6.8v10.4c0 1 .8 1.8 1.8 1.8h10.4c1 0 1.8-.8 1.8-1.8V14.5'),P('M13.5 4.5h6v6'),P('M19 5l-7.5 7.5')),
  key:s=>Svg({size:s},h('circle',{cx:8,cy:15,r:4,stroke:'currentColor',strokeWidth:1.7}),P('M11 12 19.5 3.5M16 7l2.5 2.5M13.5 9.5l1.8 1.8')),
  image:s=>Svg({size:s},h('rect',{x:3.5,y:4.5,width:17,height:15,rx:2.4,stroke:'currentColor',strokeWidth:1.7}),h('circle',{cx:8.5,cy:9.5,r:1.6,stroke:'currentColor',strokeWidth:1.5}),P('M4 16.5 9 12l3.5 3 3-2.5 4.5 4')),
  camera:s=>Svg({size:s},P('M3.5 8.5c0-1 .8-1.8 1.8-1.8h2L9 4.5h6L16.7 6.7h2c1 0 1.8.8 1.8 1.8v9c0 1-.8 1.8-1.8 1.8H5.3c-1 0-1.8-.8-1.8-1.8v-9Z'),h('circle',{cx:12,cy:12.5,r:3.4,stroke:'currentColor',strokeWidth:1.7})),
  file:s=>Svg({size:s},P('M6.5 4c0-.8.7-1.5 1.5-1.5h5l4 4V20c0 .8-.7 1.5-1.5 1.5H8c-.8 0-1.5-.7-1.5-1.5V4Z'),P('M13 2.5V6.5h4')),
  bookmark:(s,fill)=>Svg({size:s},h('path',{d:'M7 4.2h10v15.6l-5-3.6-5 3.6V4.2Z',fill:fill?'currentColor':'none',stroke:'currentColor',strokeWidth:1.7,strokeLinejoin:'round'})),
  pin:(s,fill)=>Svg({size:s},h('path',{d:'M9 3.5h6l-.8 5 2.8 3.2H7l2.8-3.2-.8-5Z',fill:fill?'currentColor':'none',stroke:'currentColor',strokeWidth:1.6,strokeLinejoin:'round'}),P('M12 11.7V20')),
  crop:s=>Svg({size:s},P('M6.5 2.5v15h15'),P('M2.5 6.5h15v15')),
  rotate:s=>Svg({size:s},P('M20 11a8 8 0 1 0-2.3 5.6'),P('M20 5v6h-6')),
  clock:s=>Svg({size:s},h('circle',{cx:12,cy:12,r:8.5,stroke:'currentColor',strokeWidth:1.7}),P('M12 7.2V12l3.2 2')),
  drag:s=>Svg({size:s},h('circle',{cx:8,cy:7,r:1.5,fill:'currentColor'}),h('circle',{cx:16,cy:7,r:1.5,fill:'currentColor'}),h('circle',{cx:8,cy:12,r:1.5,fill:'currentColor'}),h('circle',{cx:16,cy:12,r:1.5,fill:'currentColor'}),h('circle',{cx:8,cy:17,r:1.5,fill:'currentColor'}),h('circle',{cx:16,cy:17,r:1.5,fill:'currentColor'})),
  news:s=>Svg({size:s},P('M4 6.2C4 5.5 4.5 5 5.2 5h11.6c.7 0 1.2.5 1.2 1.2V18a1.8 1.8 0 0 0 1.8 1.8H6.8A2.8 2.8 0 0 1 4 17V6.2Z'),P('M7 8.5h7M7 12h7M7 15.5h4'),P('M18 9.5h1.5c.6 0 1 .4 1 1V18')),
  thread:s=>Svg({size:s},h('circle',{cx:6,cy:6,r:2.2,stroke:'currentColor',strokeWidth:1.7}),h('circle',{cx:6,cy:18,r:2.2,stroke:'currentColor',strokeWidth:1.7}),P('M6 8.2v7.6'),P('M11 6h9M11 18h9M11 12h6')),
  star:(s,fill)=>Svg({size:s},h('path',{d:'M12 3.6l2.5 5.1 5.6.8-4.05 3.95.96 5.6L12 16.4l-5.01 2.65.96-5.6L3.9 9.5l5.6-.8L12 3.6Z',stroke:'currentColor',strokeWidth:1.6,strokeLinejoin:'round',fill:fill?'currentColor':'none'})),
  mute:s=>Svg({size:s},P('M4.5 9.5v5h3l4 3.5v-12l-4 3.5h-3Z'),P('M15.5 9.5l4 5M19.5 9.5l-4 5')),
  compass:s=>Svg({size:s},h('circle',{cx:12,cy:12,r:8.5,stroke:'currentColor',strokeWidth:1.7}),P('M12 3.5v2.6M12 17.9v2.6M3.5 12h2.6M17.9 12h2.6'),h('circle',{cx:12,cy:12,r:2.1,fill:'currentColor'}))
};
/* ============================== shared UI ============================== */
const iconBtnS={width:42,height:42,display:'flex',alignItems:'center',justifyContent:'center',borderRadius:skR(10),flexShrink:0};
const SAFE_T='env(safe-area-inset-top)';
const SAFE_B='env(safe-area-inset-bottom)';
/* bottom-anchored fixed elements: with the page stretched to the real height (index.html) the
   plain safe-area inset is correct */
const SAFE_BF='env(safe-area-inset-bottom)';

function useLongPress(cb){
  const ref=useRef({t:null,x:0,y:0,fired:false});
  const clear=()=>{if(ref.current.t){clearTimeout(ref.current.t);ref.current.t=null}};
  return{
    onTouchStart:e=>{const t=e.touches[0];ref.current.x=t.clientX;ref.current.y=t.clientY;ref.current.fired=false;clear();ref.current.t=setTimeout(()=>{ref.current.fired=true;vibrate(10);cb()},480)},
    onTouchMove:e=>{const t=e.touches[0];if(Math.abs(t.clientX-ref.current.x)>10||Math.abs(t.clientY-ref.current.y)>10)clear()},
    onTouchEnd:clear,
    onMouseDown:()=>{ref.current.fired=false;clear();ref.current.t=setTimeout(()=>{ref.current.fired=true;cb()},480)},
    onMouseUp:clear,onMouseLeave:clear,
    onContextMenu:e=>{e.preventDefault()},
    firedRef:ref
  };
}

/* Every sheet renders on <body>, above the floating tab bar and full-screen layers (editions sit at 400).
   Inside the page they were trapped: iOS makes the scrolling list (-webkit-overflow-scrolling) its own
   stacking layer, so the tab bar covered them, and an animated parent pinned them to the page. */
function Sheet({T,onClose,title,children,maxH,z,portal,inline}){
  if(!inline)return ReactDOM.createPortal(h(Sheet,{T,onClose,title,children,maxH,z:1000+(z||70),inline:true}),document.body);
  return h('div',{style:{position:'fixed',inset:0,zIndex:z||70}},
    h('div',{onClick:onClose,className:'fdin',style:{position:'absolute',inset:0,background:T.overlay}}),
    h('div',{className:'shn',style:{position:'absolute',left:0,right:0,bottom:0,background:T.sheetFx||T.sheet,...(window.InstaSkins?InstaSkins.frost(T):{}),color:T.fg,borderRadius:skR(16)+'px '+skR(16)+'px 0 0',maxHeight:maxH||'88%',display:'flex',flexDirection:'column',boxShadow:'0 -8px 40px rgba(0,0,0,.25)'}},
      h('div',{style:{width:38,height:5,borderRadius:3,background:T.hair,margin:'8px auto 0',flexShrink:0}}),
      title?h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 18px 6px',flexShrink:0}},
        h('div',{style:{fontSize:18,fontWeight:600,fontFamily:UIF}},title),
        h('button',{onClick:onClose,className:'act90 trt',style:Object.assign({},iconBtnS,{color:T.sub})},Icons.x(20))):null,
      h('div',{className:'sy',style:{overflowY:'auto',flex:'0 1 auto',paddingBottom:'calc(6px + '+SAFE_B+')'}},children)
    ));
}

function ARow({T,icon,label,sub,danger,onClick,right,active}){
  return h('button',{onClick,className:'act98 trc',style:{display:'flex',alignItems:'center',gap:16,width:'100%',padding:'15px 20px',textAlign:'left',color:danger?T.danger:T.fg,borderBottom:'1px solid '+T.hair}},
    icon?h('span',{style:{color:danger?T.danger:T.meta,display:'flex'}},icon):null,
    h('span',{style:{flex:1,minWidth:0}},
      h('span',{style:{display:'block',fontSize:16.5,fontWeight:active?600:400,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label),
      sub?h('span',{style:{display:'block',fontSize:12.5,color:T.sub,marginTop:2}},sub):null),
    right||null);
}

/* AssistiveTouch-style quick-action grid (the restyled "+" popup) */
/* "+" menu: a frosted panel in the app's theme, with duotone icons on soft rounded tiles that pop in one by one */
const duo=(d,extra)=>[h('path',Object.assign({d,fill:'currentColor',fillOpacity:.16,stroke:'none'},extra||{})),P(d,extra)];
const AddIcons={
  link:s=>Svg({size:s},P('M9.6 14.4a3.6 3.6 0 0 0 5.1 0l3.4-3.4a3.6 3.6 0 0 0-5.1-5.1l-1.2 1.2'),P('M14.4 9.6a3.6 3.6 0 0 0-5.1 0l-3.4 3.4a3.6 3.6 0 0 0 5.1 5.1l1.2-1.2')),
  note:s=>Svg({size:s},...duo('M6.2 3.8h11.6c1.3 0 2.4 1.1 2.4 2.4v8.2l-5.8 5.8H6.2c-1.3 0-2.4-1.1-2.4-2.4V6.2c0-1.3 1.1-2.4 2.4-2.4Z'),P('M14.4 20.2v-3.4c0-1.3 1.1-2.4 2.4-2.4h3.4'),P('M7.8 8.6h8.4M7.8 12h5')),
  camera:s=>Svg({size:s},...duo('M3.8 9c0-1.3 1.1-2.4 2.4-2.4h1.5l1.4-2h5.8l1.4 2h1.5c1.3 0 2.4 1.1 2.4 2.4v8.4c0 1.3-1.1 2.4-2.4 2.4H6.2c-1.3 0-2.4-1.1-2.4-2.4V9Z'),h('circle',{cx:12,cy:13,r:3.3,stroke:'currentColor',strokeWidth:1.7,fill:'none'})),
  photos:s=>Svg({size:s},P('M7.5 3.8h9.8c1.6 0 2.9 1.3 2.9 2.9v9.8'),...duo('M3.8 9.8c0-1.3 1.1-2.4 2.4-2.4h7.8c1.3 0 2.4 1.1 2.4 2.4v8c0 1.3-1.1 2.4-2.4 2.4H6.2c-1.3 0-2.4-1.1-2.4-2.4v-8Z'),P('M4 17.4l3.6-3.4 2.6 2.4 1.8-1.6 4.1 3.6'),h('circle',{cx:12.4,cy:11.2,r:1.2,fill:'currentColor'})),
  files:s=>Svg({size:s},...duo('M6.2 2.8h6.6l5 5v11.4c0 1.1-.9 2-2 2H6.2c-1.1 0-2-.9-2-2V4.8c0-1.1.9-2 2-2Z'),P('M12.6 3v3.6c0 .7.6 1.2 1.2 1.2h3.8'),P('M7.8 12.4h6.4M7.8 15.8h4.4')),
  scan:s=>Svg({size:s},P('M4 8.2V6.4C4 5.1 5.1 4 6.4 4h1.8M15.8 4h1.8C18.9 4 20 5.1 20 6.4v1.8M20 15.8v1.8c0 1.3-1.1 2.4-2.4 2.4h-1.8M8.2 20H6.4C5.1 20 4 18.9 4 17.6v-1.8'),...duo('M7.6 8.2h8.8v7.6H7.6z'),P('M9.6 10.6h4.8M9.6 13.4h3.2')),
  docs:s=>Svg({size:s},...duo('M5 5.6C5 4.7 5.7 4 6.6 4h7.2L19 9.2v9.2c0 .9-.7 1.6-1.6 1.6H6.6c-.9 0-1.6-.7-1.6-1.6V5.6Z'),P('M13.6 4.2V8c0 .7.5 1.2 1.2 1.2h4'),h('circle',{cx:11,cy:14,r:2.6,stroke:'currentColor',strokeWidth:1.7,fill:'none'}),P('M13 16l2.2 2.2')),
  folder:s=>Svg({size:s},...duo('M3.6 7.2c0-1.3 1.1-2.4 2.4-2.4h3.3l2.1 2.2h6.6c1.3 0 2.4 1.1 2.4 2.4v7.6c0 1.3-1.1 2.4-2.4 2.4H6c-1.3 0-2.4-1.1-2.4-2.4V7.2Z'),P('M12 10.6v5M9.5 13.1h5'))
};
function TouchGrid({T,onClose,actions,anchorBottom,anchorTop,center,cols}){
  const dark=isDarkTheme(T.id);
  return h('div',{style:{position:'fixed',inset:0,zIndex:75}},
    h('div',{onClick:onClose,className:'fdin',style:{position:'absolute',inset:0,background:dark?'rgba(0,0,0,.45)':'rgba(0,0,0,.18)'}}),
    h('div',{className:'ppin',style:{position:'fixed',right:center?0:14,left:center?0:'auto',margin:center?'0 auto':0,transformOrigin:anchorTop?'top right':center?'bottom center':'bottom right',bottom:anchorTop?'auto':anchorBottom,top:anchorTop,
      width:cols===4?'min(94vw,372px)':'min(84vw,316px)',background:dark?'rgba(34,34,38,.86)':hexA(T.bg,.86),color:T.fg,backdropFilter:'saturate(180%) blur(28px)',WebkitBackdropFilter:'saturate(180%) blur(28px)',
      border:'0.5px solid '+(dark?'rgba(255,255,255,.12)':'rgba(0,0,0,.08)'),borderRadius:skR(26),padding:'14px 8px 10px',
      boxShadow:'0 18px 50px rgba(0,0,0,'+(dark?.55:.18)+'), inset 0 0.5px 0 rgba(255,255,255,'+(dark?.08:.7)+')',
      display:'grid',gridTemplateColumns:'repeat('+(cols||3)+',1fr)',rowGap:4}},
      actions.map((a,i)=>h('button',{key:i,onClick:()=>{onClose();a.onClick()},className:'act90 trt addtile',
        style:{display:'flex',flexDirection:'column',alignItems:'center',gap:7,padding:'8px 2px',color:T.fg,animationDelay:(40+i*35)+'ms'}},
        h('span',{style:{width:54,height:54,borderRadius:skR(18),background:dark?'rgba(255,255,255,.09)':hexA(T.fg,.06),border:'0.5px solid '+(dark?'rgba(255,255,255,.08)':hexA(T.fg,.06)),
          display:'flex',alignItems:'center',justifyContent:'center',color:T.fg}},a.icon),
        h('span',{style:{fontSize:11.5,fontWeight:560,textAlign:'center',lineHeight:1.15,color:T.fg,opacity:.88,maxWidth:84}},a.label)))));
}

function PrimaryBtn({T,label,onClick,danger,disabled,style}){
  return h('button',{onClick,disabled,className:'act98 trc',style:Object.assign({display:'block',width:'calc(100% - 40px)',margin:'14px 20px 0',padding:'15px',borderRadius:skR(12),background:danger?T.danger:T.fg,color:danger?'#fff':T.bg,fontSize:16.5,fontWeight:600,opacity:disabled?0.45:1,textAlign:'center'},style||{})},label);
}

function Toast({T,toast}){
  if(!toast)return null;
  return h('div',{className:'fdin',style:{position:'fixed',left:0,right:0,bottom:'calc(34px + '+SAFE_BF+')',display:'flex',justifyContent:'center',zIndex:2000,pointerEvents:'none'}},
    h('div',{style:{background:isDarkTheme(T.id)?'#3a3a3f':'#26262a',color:'#f2f2f3',padding:'11px 20px',borderRadius:skR(24),fontSize:14.5,fontWeight:500,maxWidth:'82%',boxShadow:'0 6px 24px rgba(0,0,0,.3)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},toast));
}

function Spinner({T,size}){
  const s=size||18;
  return h('span',{className:'spin',style:{width:s,height:s,borderRadius:'50%',border:'2.5px solid '+T.hair,borderTopColor:T.fg,display:'inline-block',flexShrink:0}});
}

/* gentle home-screen nudge to export a backup when one is due */
function BackupBanner({T,never,onExport,onLater}){
  return h('div',{className:'fdin',style:{margin:'2px 16px 10px',padding:'8px 8px 8px 10px',borderRadius:skR(18),background:T.card,boxShadow:'inset 0 0 0 1px '+hexA(T.fg,.04),display:'flex',alignItems:'center',gap:11}},
    h('span',{style:{width:34,height:34,borderRadius:skR(11),background:hexA(T.accent,.13),color:T.accent,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},Icons.download(18)),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{fontSize:13.5,fontWeight:650,letterSpacing:'-.005em'}},never?'Back up your library':'Time to back up'),
      h('div',{style:{fontSize:11.5,color:T.meta,marginTop:1,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},'It lives only on this device')),
    h('button',{onClick:onExport,className:'act95',style:{flexShrink:0,padding:'8px 14px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:13,fontWeight:650}},'Export'),
    h('button',{onClick:onLater,'aria-label':'Remind me later',className:'act90',style:{flexShrink:0,padding:'6px',color:T.sub,display:'flex'}},Icons.x(15)));
}

/* ============================== article row ============================== */
function ArticleRow({a,T,scopeType,onOpen,onLongPress,onSwipeLeft,onSwipeRight,selecting,selected,onToggleSelect,snippet,disabledSelect,onMarkDone,premium}){
  const [dx,setDx]=useState(0);
  const drag=useRef({x:0,y:0,lock:null,moved:false});
  const lp=useRef(null);
  const clearLp=()=>{if(lp.current){clearTimeout(lp.current);lp.current=null}};
  const leftAction=scopeType==='archive'?{label:'Unarchive',bg:'#4a90d9'}:{label:'Archive',bg:'#3f9d63'};
  const fired=useRef(false);

  const start=e=>{
    const t=e.touches?e.touches[0]:e;
    drag.current={x:t.clientX,y:t.clientY,lock:null,moved:false};
    fired.current=false;
    if(!selecting){clearLp();lp.current=setTimeout(()=>{fired.current=true;vibrate(10);onLongPress()},480)}
  };
  const move=e=>{
    const t=e.touches?e.touches[0]:e;
    const ddx=t.clientX-drag.current.x,ddy=t.clientY-drag.current.y;
    if(Math.abs(ddx)>8||Math.abs(ddy)>8){drag.current.moved=true;clearLp()}
    if(!e.touches)return;
    if(!drag.current.lock){
      if(Math.abs(ddx)>14&&Math.abs(ddx)>Math.abs(ddy)*1.4)drag.current.lock='h';
      else if(Math.abs(ddy)>12)drag.current.lock='v';
    }
    if(drag.current.lock==='h'&&!selecting)setDx(clamp(ddx,-130,130));
  };
  const end=()=>{
    clearLp();
    if(drag.current.lock==='h'&&!selecting){
      if(dx<=-72)onSwipeLeft();
      else if(dx>=72)onSwipeRight();
    }
    setDx(0);drag.current.lock=null;
  };
  const click=()=>{
    if(fired.current||drag.current.moved)return;
    if(selecting){if(!disabledSelect)onToggleSelect()}
    else onOpen();
  };
  const prog=a.progress||0;
  const done=prog>=0.97;
  let footer;
  if(a.isPost)footer='Open post';
  else if(a.isVideo)footer=done?'Watched':'Video';
  else if(done)footer='Completed';
  else if(prog>0.01)footer=Math.round(prog*100)+'% · '+a.readMin+' min read';
  else footer=a.words?a.readMin+' min read':'Saved link';
  const metaLine=[a.source,a.author?('by '+a.author):''].filter(Boolean).join(' · ');
  const isCard=!!(a.isPost&&a.image); // social posts with media render as a WhatsApp-style rich card
  const pr=!!premium&&!isCard; // premium Home: an editorial list (source eyebrow, serif headline, square thumb, hairline dividers)

  // eenadu-style card: headline + right thumbnail + meta only — no body/excerpt text.
  return h('div',{style:{position:'relative',padding:pr?'0 18px':'5px 12px',background:T.bgIn,overflow:'hidden'}},
    dx!==0?h('div',{style:{position:'absolute',top:pr?6:5,bottom:pr?6:5,left:12,right:12,borderRadius:skR(pr?16:13),display:'flex',alignItems:'center',justifyContent:dx<0?'flex-end':'flex-start',padding:'0 22px',background:dx<0?leftAction.bg:'#d4564a',color:'#fff',fontSize:14,fontWeight:600}},dx<0?leftAction.label:(a.liked?'Unlike':'Like')):null,
    h('div',{onTouchStart:start,onTouchMove:move,onTouchEnd:end,onMouseDown:start,onMouseMove:e=>{if(e.buttons)move(e)},onMouseUp:end,onMouseLeave:clearLp,onClick:click,onContextMenu:e=>{e.preventDefault();if(!selecting)onLongPress()},
      style:{display:'flex',gap:pr?14:12,padding:isCard?0:pr?'16px 2px':'13px 14px',borderRadius:skR(pr?0:13),border:pr?'none':'1px solid '+T.hair,borderBottom:'1px solid '+T.hair,background:pr?T.bg:T.card,overflow:'hidden',boxShadow:pr?'none':'0 1px 3px rgba(0,0,0,.05)',transform:'translateX('+dx+'px)',transition:drag.current.lock==='h'?'none':'transform 220ms cubic-bezier(.2,.9,.2,1)',touchAction:'pan-y',cursor:'pointer',opacity:selecting&&disabledSelect?0.35:1}},
      selecting?h('div',{style:{display:'flex',alignItems:'center',color:selected?T.accent:T.sub,flexShrink:0,paddingLeft:isCard?12:0}},Icons.checkCircle(24,selected)):null,
      isCard?h('div',{style:{flex:1,minWidth:0}},
        h('img',{src:a.image,alt:'',loading:'lazy',style:{width:'100%',aspectRatio:'1.91 / 1',objectFit:'cover',display:'block',background:T.thumbBg},onError:e=>{e.target.style.display='none'}}),
        h('div',{style:{padding:'11px 14px 12px'}},
          h('div',{style:{fontSize:15.5,fontWeight:650,lineHeight:1.35,color:T.fg,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title),
          snippet?h('div',{style:{fontSize:13.5,color:T.meta,lineHeight:1.45,marginTop:4,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},snippet):null,
          h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:9,fontSize:12,color:T.sub}},
            h('span',{style:{display:'flex'}},Icons.link(13)),
            h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},domainOf(a.url)||a.source),
            h('span',{style:{flexShrink:0,color:T.accent,fontWeight:600}},timeAgo(a.addedAt)),
            a.pinned?h('span',{style:{color:T.accent,display:'flex',flexShrink:0}},Icons.pin(12,true)):null,
            a.liked?h('span',{style:{color:'#d4564a',display:'flex'}},Icons.heart(12,true)):null,
            a.tags.slice(0,2).map(t=>h('span',{key:t,style:{color:T.accent,flexShrink:0}},'#'+t))
          )
        )
      ):h('div',{style:{flex:1,minWidth:0,display:'flex',flexDirection:'column',justifyContent:'space-between'}},
        h('div',null,
          pr&&(a.source||a.author)?h('div',{style:{fontSize:10.5,fontWeight:750,letterSpacing:'.12em',textTransform:'uppercase',color:T.sub,marginBottom:5,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},a.source||a.author):null,
          h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:pr?17:16.5,fontWeight:600,lineHeight:pr?1.3:1.32,letterSpacing:pr?'-.005em':undefined,color:T.fg,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title),
          snippet?h('div',{style:{fontSize:13,color:T.meta,lineHeight:1.45,marginTop:5,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},snippet):null),
        h('div',null,
          h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:7,fontSize:11.5,color:T.sub}},
            metaLine&&!pr?h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:'55%'}},metaLine):null,
            a.addedAt?h('span',{style:{whiteSpace:'nowrap',color:pr?T.sub:T.accent,fontWeight:pr?500:600}},timeAgo(a.addedAt)):null,
            pr&&a.addedAt?h('span',{'aria-hidden':true,style:{width:3,height:3,borderRadius:2,background:T.sub,opacity:.7,flexShrink:0}}):null,
            a.pinned?h('span',{style:{color:T.accent,display:'flex'}},Icons.pin(12,true)):null,
            a.liked?h('span',{style:{color:'#d4564a',display:'flex'}},Icons.heart(12,true)):null,
            h('span',{style:{whiteSpace:'nowrap'}},footer),
            a.highlights.length?h('span',{style:{display:'flex',alignItems:'center',gap:3}},Icons.highlight(12),String(a.highlights.length)):null,
            a.tags.slice(0,pr?1:2).map(t=>h('span',{key:t,style:pr?{color:T.accent,fontWeight:650,padding:'2px 7px',borderRadius:skR(8),background:hexA(T.accent,.1),whiteSpace:'nowrap'}:{color:T.accent}},(pr?'':'#')+t))
          ),
          !done&&prog>0.01?h('div',{style:{height:pr?3:2.5,background:T.hair,borderRadius:2,marginTop:pr?9:7,overflow:'hidden',maxWidth:120}},h('div',{style:{height:'100%',width:(prog*100)+'%',background:pr?T.accent:T.sub,borderRadius:2}})):null)
      ),
      !isCard&&(a.image||a.isVideo)?h('div',{style:{width:pr?86:92,height:pr?86:72,borderRadius:skR(pr?16:8),boxShadow:pr?'0 8px 18px -12px rgba(0,0,0,.5)':'none',background:T.thumbBg,flexShrink:0,position:'relative',overflow:'hidden',alignSelf:'center'}},
        a.image?h('img',{src:a.image,alt:'',loading:'lazy',style:{width:'100%',height:'100%',objectFit:'cover',display:'block'},onError:e=>{e.target.style.display='none'}}):null,
        a.isVideo?h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center'}},
          h('div',{style:{width:30,height:30,borderRadius:'50%',background:'rgba(0,0,0,.55)',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',paddingLeft:2}},Icons.play(15,true))):null,
        a.isVideo&&onMarkDone?h('button',{onTouchStart:e=>e.stopPropagation(),onTouchEnd:e=>{e.stopPropagation();onMarkDone()},onMouseDown:e=>e.stopPropagation(),onClick:e=>{e.stopPropagation();onMarkDone()},style:{position:'absolute',bottom:3,right:3,padding:0,width:22,height:22,display:'flex',alignItems:'center',justifyContent:'center',color:done?T.accent:'rgba(255,255,255,.9)',filter:done?'none':'drop-shadow(0 1px 2px rgba(0,0,0,.6))'}},Icons.checkCircle(20,done)):null
      ):null
    ));
}

/* ============================== sidebar ============================== */
function SidebarItem({T,icon,label,active,onClick,lp}){
  return h('button',Object.assign({onClick,className:'act98 trc',style:{display:'flex',alignItems:'center',gap:18,width:'100%',padding:'16px 22px',textAlign:'left',color:T.fg,borderBottom:'1px solid '+T.hair}},lp||{}),
    h('span',{style:{color:T.fg,display:'flex'}},icon),
    h('span',{style:{fontSize:16.5,fontWeight:active?650:400}},label));
}
function FolderItem({T,folder,active,onClick,onLongPress}){
  const lp=useLongPress(onLongPress);
  return h('button',{onClick:()=>{if(!lp.firedRef.current.fired)onClick()},onTouchStart:lp.onTouchStart,onTouchMove:lp.onTouchMove,onTouchEnd:lp.onTouchEnd,onMouseDown:lp.onMouseDown,onMouseUp:lp.onMouseUp,onMouseLeave:lp.onMouseLeave,onContextMenu:e=>{e.preventDefault();onLongPress()},
    className:'act98 trc',style:{display:'flex',alignItems:'center',gap:18,width:'100%',padding:'16px 22px',textAlign:'left',color:T.fg,borderBottom:'1px solid '+T.hair}},
    h('span',{style:{display:'flex'}},Icons.folder(22)),
    h('span',{style:{fontSize:16.5,fontWeight:active?650:400,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},folder.name));
}

/* Books live in Blogs, under a "Books" chip beside "All posts" (books.js) */
function showBooksShelf(){try{localStorage.setItem('insta_blogs_cat','books');localStorage.setItem('insta_blogs_mode','mag')}catch(e){}window.dispatchEvent(new Event('insta-books-show'))}

/* Bottom navigation: a frosted capsule floating above the bottom edge, icons only, with your widgets in the middle (+ is in the header).
   Compact (it hugs its five icons). A highlight pill glides (with a little squash-and-stretch) to the active tab. */
/* the Library button: a shelf of books */
const libIcon=s=>Svg({size:s},P('M5 4.5h3.6v15H5z'),P('M10.3 4.5h3.6v15h-3.6z'),P('M15.6 5.6l3.4-.9 3 14.2-3.4.9z'));
/* the middle button: your widgets (Home) */
const widgetsIcon=s=>Svg({size:s},P('M5.5 4h4A1.5 1.5 0 0 1 11 5.5v6A1.5 1.5 0 0 1 9.5 13h-4A1.5 1.5 0 0 1 4 11.5v-6A1.5 1.5 0 0 1 5.5 4z'),P('M15.5 4h3A1.5 1.5 0 0 1 20 5.5v2A1.5 1.5 0 0 1 18.5 9h-3A1.5 1.5 0 0 1 14 7.5v-2A1.5 1.5 0 0 1 15.5 4z'),P('M15.5 12h3a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-5a1.5 1.5 0 0 1 1.5-1.5z'),P('M5.5 16h4a1.5 1.5 0 0 1 1.5 1.5v1A1.5 1.5 0 0 1 9.5 20h-4A1.5 1.5 0 0 1 4 18.5v-1A1.5 1.5 0 0 1 5.5 16z'));
const NAV_ITEMS=[['news','Newspaper',s=>Icons.newspaper(s)],['brief','My Routine',s=>Icons.play(s)],['dash','Widgets',s=>widgetsIcon(s)],['home','Library',s=>libIcon(s)],['blogs','Blogs',s=>Icons.rss(s)]];
const NAV_BTN=58; /* each slot; the capsule hugs its icons (≈300px) so it floats free of the screen edges */
const NAV_LIFT=74; /* px from the safe-area edge to just above the capsule — for content and the mini player */
function FloatingNav({T,active,onTab,overVideo,hidden}){
  const dark=overVideo||isDarkTheme(T.id);
  const idx=NAV_ITEMS.findIndex(n=>n[0]===active);
  const fg=overVideo?'#ffffff':T.fg;
  return h('nav',{'aria-label':'Sections','aria-hidden':hidden?true:undefined,style:{position:'fixed',left:0,right:0,bottom:'calc(8px + '+SAFE_BF+')',zIndex:35,
      display:'flex',justifyContent:'center',padding:'0 14px',pointerEvents:'none',
      transform:hidden?'translateY(calc(100% + 24px))':'none',transition:'transform 280ms cubic-bezier(.2,.8,.2,1)'}},
    h('div',{style:{pointerEvents:hidden?'none':'auto',width:'auto',padding:6,borderRadius:skR(30),
        background:T.navBg&&!overVideo?T.navBg:dark?'rgba(30,30,34,.74)':hexA(T.bg,.8),backdropFilter:'saturate(180%) blur(24px)',WebkitBackdropFilter:'saturate(180%) blur(24px)',
        border:(T.navBorder&&!overVideo?'1px':'0.5px')+' solid '+(T.navBorder&&!overVideo?T.navBorder:dark?'rgba(255,255,255,.13)':'rgba(0,0,0,.08)'),
        boxShadow:'0 10px 34px rgba(0,0,0,'+(dark?.5:.14)+'), inset 0 0.5px 0 rgba(255,255,255,'+(dark?.08:.6)+')'}},
      h('div',{style:{position:'relative',display:'flex',width:NAV_BTN*NAV_ITEMS.length}},
        idx>=0?h('div',{'aria-hidden':true,className:'navpill',style:{position:'absolute',top:0,bottom:0,left:0,width:'20%',transform:'translateX('+(idx*100)+'%)',pointerEvents:'none'}},
          h('span',{key:idx,className:'navgoo',style:{position:'absolute',top:0,bottom:0,left:3,right:3,borderRadius:skR(23),background:T.navActive&&!overVideo?T.navActive:dark?'rgba(255,255,255,.14)':hexA(T.fg,.07)}})):null,
        NAV_ITEMS.map(([k,l,ic],i)=>{const on=i===idx;
          return h('button',{key:k,onClick:()=>{vibrate(6);onTab(k)},'aria-label':l,title:l,'aria-current':on?'page':undefined,className:'act90',
            style:{position:'relative',width:NAV_BTN,flexShrink:0,height:46,display:'flex',alignItems:'center',justifyContent:'center',color:on?(T.navOn&&!overVideo?T.navOn:fg):(overVideo?'rgba(255,255,255,.62)':T.sub),transition:'color 260ms'}},
            h('span',{key:on?'on':'off',className:on?'tabpop':undefined,style:{display:'flex'}},ic(k==='brief'?19:22)));
        }))));
}
/* Sidebar: a floating frosted card (~270px). Header with today's summary, a search that filters the menu
   (or searches the library), sections Read · Follow · Library · Folders that fold, live counts, and an
   Edit mode to reorder or hide items. Browse · Focus · Edit · Settings sit in a bottom row. */
function sidebarCounts(d){
  const arts=(d.articles||[]).filter(a=>!a.routineOnly);
  const unread=arts.filter(a=>!a.archived&&!a.isPost&&(a.progress||0)<0.97).length;
  const folders={};arts.forEach(a=>{if(a.folderId&&!a.archived)folders[a.folderId]=(folders[a.folderId]||0)+1});
  let routine=0;const b=d.brief||{};const seen=b.seen||{};const since=Date.now()-86400000;const live=new Set((b.items||[]).map(i=>i.id));
  Object.keys(b.feeds||{}).forEach(id=>{if(!live.has(id))return;const c=b.feeds[id];(c&&c.entries||[]).forEach(e=>{if(e&&e.url&&(e.publishedMs||0)>=since&&!seen[e.url])routine++})});
  let blogs=0;const bs=d.blogSeen||{};(d.feeds||[]).forEach(f=>{const c=(d.blogFeeds||{})[f.id];const s=bs[f.id]||0;if(c&&c.entries)c.entries.forEach(e=>{if((e.publishedMs||0)>s)blogs++})});
  let books=0;try{books=((window.InstaBooks&&window.InstaBooks.Store.list)||[]).filter(x=>x.shelf==='reading').length}catch(e){}
  return{unread,folders,routine,blogs,books,liked:arts.filter(a=>a.liked).length};
}
const SIDE_KEY='insta_sidebar_v2';
const loadSide=()=>{try{return Object.assign({folded:[],hidden:[],order:{}},JSON.parse(localStorage.getItem(SIDE_KEY)||'{}'))}catch(e){return{folded:[],hidden:[],order:{}}}};
const bookIcon=s=>Svg({size:s},P('M4.5 5.2c0-.7.6-1.2 1.3-1.2H11c.6 0 1 .4 1 1v14.6c0-.8-.7-1.4-1.5-1.4H5.8c-.7 0-1.3-.6-1.3-1.3V5.2Z'),P('M19.5 5.2c0-.7-.6-1.2-1.3-1.2H13c-.6 0-1 .4-1 1v14.6c0-.8.7-1.4 1.5-1.4h4.7c.7 0 1.3-.6 1.3-1.3V5.2Z'));
const FOLDER_DOTS=['#f2a33a','#5b8def','#34c759','#bf5af2','#ff6482','#30b0c7','#ffcc00','#8e8e93'];
function SideRow({T,icon,dot,label,count,active,onClick,onLongPress,edit,hidden,onUp,onDown,onToggle}){
  const lp=useLongPress(onLongPress||(()=>{}));
  const tap=()=>{if(edit)return;if(onLongPress&&lp.firedRef.current.fired)return;onClick&&onClick()};
  const on=active&&!edit;
  return h('div',{style:{display:'flex',alignItems:'center',gap:4,opacity:edit&&hidden?.4:1}},
    h('button',Object.assign({onClick:tap,className:'act98','aria-current':on?'page':undefined,
      style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:12,height:40,padding:'0 11px',borderRadius:skR(12),textAlign:'left',
        background:on?T.fg:'transparent',color:on?T.bg:T.fg,transition:'background 140ms'}},onLongPress&&!edit?{onTouchStart:lp.onTouchStart,onTouchMove:lp.onTouchMove,onTouchEnd:lp.onTouchEnd,onMouseDown:lp.onMouseDown,onMouseUp:lp.onMouseUp,onMouseLeave:lp.onMouseLeave,onContextMenu:e=>{e.preventDefault();onLongPress()}}:{}),
      dot?h('span',{style:{width:9,height:9,borderRadius:3,background:dot,flexShrink:0,margin:'0 5px'}}):h('span',{style:{display:'flex',flexShrink:0,opacity:on?1:.85}},icon),
      h('span',{style:{flex:1,minWidth:0,fontSize:15,fontWeight:on?650:450,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label),
      count&&!edit?h('span',{style:{fontSize:12,fontWeight:700,color:on?T.bg:T.sub,opacity:on?.75:1,flexShrink:0}},count>999?'999+':count):null),
    edit?h(Fragment,null,
      h('button',{onClick:onUp,'aria-label':'Move up',className:'act90',style:{width:28,height:32,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub,transform:'rotate(-90deg)'}},Icons.chevR(15)),
      h('button',{onClick:onDown,'aria-label':'Move down',className:'act90',style:{width:28,height:32,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub,transform:'rotate(90deg)'}},Icons.chevR(15)),
      h('button',{onClick:onToggle,'aria-label':hidden?'Show':'Hide',className:'act90',style:{width:32,height:32,display:'flex',alignItems:'center',justifyContent:'center',color:hidden?T.sub:T.accent,fontSize:16}},hidden?'○':'●')):null);
}
function Sidebar({T,scope,folders,counts,onScope,onClose,onFolderLongPress,onBrowse,onSettings,z}){
  const is=(t,id)=>scope.type===t&&(id===undefined||scope.id===id);
  const go=(t,id)=>{onScope({type:t,id});onClose()};
  const [q,setQ]=useState('');
  const [lay,setLayS]=useState(loadSide);const [edit,setEdit]=useState(false);
  const setLay=f=>setLayS(prev=>{const n=f(prev);try{localStorage.setItem(SIDE_KEY,JSON.stringify(n))}catch(e){}return n});
  const c=counts||{};
  const ITEMS={
    dash:{icon:Icons.home(20),label:'Home',active:is('dash'),onClick:()=>go('dash')},
    news:{icon:Icons.newspaper(20),label:'Newspaper',active:is('news'),onClick:()=>go('news')},
    home:{icon:libIcon(20),label:'Library',active:is('home'),count:c.unread,onClick:()=>go('home')},
    insights:{icon:Icons.chart(20),label:'Insights',active:is('insights'),onClick:()=>go('insights')},
    liked:{icon:Icons.heart(20),label:'Liked',active:is('liked'),onClick:()=>go('liked')},
    archive:{icon:Icons.archive(20),label:'Archive',active:is('archive'),onClick:()=>go('archive')},
    brief:{icon:Icons.play(18),label:'My Routine',active:is('brief'),count:c.routine,onClick:()=>go('brief')},
    headlines:{icon:Icons.newspaper(20),label:'Headlines',active:is('headlines'),onClick:()=>go('headlines')},
    social:{icon:Icons.compass(20),label:'Social feed',active:false,onClick:()=>{onClose();window.dispatchEvent(new Event('insta-social-open'))}},
    blogs:{icon:Icons.rss(20),label:'Blogs',active:is('blogs'),count:c.blogs,onClick:()=>{try{localStorage.setItem('insta_blogs_cat','all')}catch(e){}go('blogs')}},
    books:{icon:bookIcon(20),label:'Books',active:false,count:c.books,onClick:()=>{showBooksShelf();go('blogs')}},
    scans:{icon:Icons.file(20),label:'Scans & Docs',active:false,onClick:()=>{onClose();window.dispatchEvent(new Event('insta-scans-open'))}},
    photos:{icon:Icons.image(20),label:'Photos',active:is('photos'),onClick:()=>go('photos')},
    notes:{icon:Icons.notes(20),label:'Notes',active:is('notes'),onClick:()=>go('notes')},
    threads:{icon:Icons.thread(20),label:'Threads',active:is('threads'),onClick:()=>go('threads')},
    tags:{icon:Icons.tag(20),label:'Tags',active:is('tags'),onClick:()=>go('tags')}
  };
  const SECTIONS=[['read','Read',['dash','news','home','insights','liked','archive']],['follow','Follow',['brief','headlines','blogs','social']],['library','Library',['books','scans','photos','notes','threads','tags']]];
  const ordered=(sec,keys)=>{const o=(lay.order[sec]||[]).filter(k=>keys.includes(k));return o.concat(keys.filter(k=>!o.includes(k)))};
  const fOrder=ordered('folders',folders.map(f=>f.id));
  const move=(sec,keys,k,d)=>setLay(p=>{const arr=ordered(sec,keys);const i=arr.indexOf(k),j=i+d;if(j<0||j>=arr.length)return p;[arr[i],arr[j]]=[arr[j],arr[i]];return{...p,order:{...p.order,[sec]:arr}}});
  const toggleHide=k=>setLay(p=>({...p,hidden:p.hidden.includes(k)?p.hidden.filter(x=>x!==k):p.hidden.concat(k)}));
  const toggleFold=s=>setLay(p=>({...p,folded:p.folded.includes(s)?p.folded.filter(x=>x!==s):p.folded.concat(s)}));
  const ql=q.trim().toLowerCase();const match=l=>!ql||l.toLowerCase().includes(ql);
  const secHead=(id,label,n)=>h('button',{onClick:()=>!ql&&toggleFold(id),className:'act98','aria-expanded':!lay.folded.includes(id),
    style:{display:'flex',alignItems:'center',width:'100%',padding:'12px 11px 4px',fontSize:11,fontWeight:700,letterSpacing:'.09em',textTransform:'uppercase',color:T.sub}},
    h('span',{style:{flex:1,textAlign:'left'}},label),
    lay.folded.includes(id)&&!ql&&n?h('span',{style:{fontSize:11,fontWeight:700,marginRight:8,letterSpacing:0}},n):null,
    h('span',{style:{display:'flex',transform:lay.folded.includes(id)&&!ql?'rotate(0deg)':'rotate(90deg)',transition:'transform 160ms'}},Icons.chevR(13)));
  const sections=SECTIONS.map(([sid,slabel,keys])=>{
    const list=ordered(sid,keys).filter(k=>(edit||!lay.hidden.includes(k))&&match(ITEMS[k].label));
    if(!list.length)return null;const folded=lay.folded.includes(sid)&&!ql&&!edit;
    const n=list.reduce((m,k)=>m+(ITEMS[k].count||0),0);
    return h('div',{key:sid},secHead(sid,slabel,n),folded?null:list.map(k=>h(SideRow,Object.assign({key:k,T,edit,hidden:lay.hidden.includes(k),onUp:()=>move(sid,keys,k,-1),onDown:()=>move(sid,keys,k,1),onToggle:()=>toggleHide(k)},ITEMS[k]))));
  });
  const fList=fOrder.map(id=>folders.find(f=>f.id===id)).filter(f=>f&&(edit||!lay.hidden.includes('f:'+f.id))&&match(f.name));
  const fFolded=lay.folded.includes('folders')&&!ql&&!edit;
  const anyMatch=sections.some(Boolean)||fList.length;
  const tool=(icon,label,fn,on)=>h('button',{onClick:fn,'aria-label':label,className:'act90',style:{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:3,padding:'6px 0',color:on?T.accent:T.fg,fontSize:10.5,fontWeight:600}},
    h('span',{style:{display:'flex',opacity:.85}},icon),label);
  const sum=[c.unread?c.unread+' unread':null,c.routine?c.routine+' new today':null].filter(Boolean).join(' · ')||'All caught up';
  const dark=typeof isDarkTheme==='function'&&isDarkTheme(T.id);
  return h('div',{style:{position:'fixed',inset:0,zIndex:z||60}},
    h('div',{onClick:onClose,className:'fdin',style:{position:'absolute',inset:0,background:'rgba(0,0,0,.28)'}}),
    h('nav',{'aria-label':'Menu',className:'slid',style:{position:'absolute',left:10,top:'calc(10px + '+SAFE_T+')',bottom:'calc(10px + '+SAFE_B+')',width:'min(80vw, 272px)',
        borderRadius:skR(24),background:dark?'rgba(34,34,38,.92)':hexA(T.bg,.92),backdropFilter:'saturate(180%) blur(26px)',WebkitBackdropFilter:'saturate(180%) blur(26px)',
        border:'0.5px solid '+(dark?'rgba(255,255,255,.1)':'rgba(0,0,0,.06)'),boxShadow:'0 20px 60px rgba(0,0,0,.28)',color:T.fg,display:'flex',flexDirection:'column',overflow:'hidden'}},
      h('div',{style:{flexShrink:0,display:'flex',alignItems:'center',gap:11,padding:'16px 14px 10px'}},
        h('span',{style:{width:36,height:36,borderRadius:skR(11),background:T.fg,color:T.bg,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'Georgia,serif',fontWeight:800,fontSize:19,flexShrink:0}},'I'),
        h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:16,fontWeight:750,letterSpacing:'-.01em'}},'Evolve'),
          h('div',{style:{fontSize:12,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},sum)),
        edit?h('button',{onClick:()=>setEdit(false),className:'act95',style:{padding:'6px 12px',borderRadius:skR(14),background:T.fg,color:T.bg,fontSize:13,fontWeight:700}},'Done'):null),
      edit?h('div',{style:{flexShrink:0,padding:'0 14px 8px',fontSize:12,color:T.sub,lineHeight:1.45}},'Use the arrows to reorder and ● / ○ to show or hide. Folded sections open while editing.'):
      h('div',{style:{flexShrink:0,padding:'0 10px 4px'}},
        h('div',{style:{display:'flex',alignItems:'center',gap:8,background:T.search||T.card,borderRadius:skR(12),padding:'8px 11px'}},
          h('span',{style:{color:T.sub,display:'flex'}},Icons.search(16)),
          h('input',{value:q,onChange:e=>setQ(e.target.value),onKeyDown:e=>{if(e.key==='Enter'&&q.trim())go('search')},placeholder:'Search',autoCapitalize:'none',autoCorrect:'off',enterKeyHint:'search',
            style:{flex:1,border:'none',background:'transparent',color:T.fg,fontSize:15.5,minWidth:0,outline:'none'}}),
          q?h('button',{onClick:()=>setQ(''),'aria-label':'Clear',className:'act90',style:{color:T.sub,display:'flex',padding:2}},Icons.x(15)):null)),
      h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'0 8px 10px'}},
        ql?h(SideRow,{T,icon:Icons.search(19),label:'Search library for “'+q.trim()+'”',onClick:()=>go('search')}):null,
        sections,
        folders.length&&(fList.length||!ql)?h('div',null,
          secHead('folders','Folders',fList.reduce((m,f)=>m+((c.folders||{})[f.id]||0),0)),
          fFolded?null:fList.map((f,i)=>h(SideRow,{key:f.id,T,dot:FOLDER_DOTS[i%FOLDER_DOTS.length],label:f.name,count:(c.folders||{})[f.id],active:is('folder',f.id),
            onClick:()=>go('folder',f.id),onLongPress:()=>onFolderLongPress(f),edit,hidden:lay.hidden.includes('f:'+f.id),
            onUp:()=>move('folders',folders.map(x=>x.id),f.id,-1),onDown:()=>move('folders',folders.map(x=>x.id),f.id,1),onToggle:()=>toggleHide('f:'+f.id)}))):null,
        ql&&!anyMatch?h('div',{style:{padding:'8px 12px',color:T.sub,fontSize:13.5}},'No menu items match — tap above to search your library.'):null),
      h('div',{style:{flexShrink:0,display:'flex',borderTop:'0.5px solid '+T.hair,padding:'4px 6px 6px'}},
        tool(Icons.globe(19),'Browse',()=>{onClose();onBrowse()}),
        tool(Icons.compass(19),'Focus',()=>go('turn'),is('turn')),
        tool(Icons.pencil(18),edit?'Done':'Edit',()=>{setEdit(e=>!e);setQ('')},edit),
        tool(Icons.gear(19),'Settings',()=>{onClose();onSettings()}))));
}

/* ============================== collapsible group header ============================== */
function CollapsibleGroup({T,label,badge,children,defaultOpen}){
  const [open,setOpen]=useState(defaultOpen!==false);
  return h('div',null,
    h('button',{onClick:()=>setOpen(o=>!o),className:'act98',style:{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'12px 16px',textAlign:'left',background:T.card,borderBottom:'1px solid '+T.hair,color:T.fg}},
      h('span',{style:{display:'flex',color:T.sub,transform:open?'rotate(90deg)':'none',transition:'transform 180ms'}},Icons.chevR(15)),
      h('span',{style:{flex:1,fontSize:14,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label),
      badge>0?h('span',{style:{background:T.accent,color:T.onAccent,borderRadius:skR(10),padding:'1px 7px',fontSize:11.5,fontWeight:700,minWidth:20,textAlign:'center',flexShrink:0}},String(badge)):null
    ),
    open?children:null);
}

/* ============================== My Routine (Videos grouped by channel) ============================== */
function MyRoutine({T,videos,onOpen,onLongPress,onMarkDone,onSwipeLeft,onSwipeRight,selectState,onToggleSelect}){
  const channels=useMemo(()=>{
    const map=new Map();
    videos.forEach(v=>{const k=v.source||'Other';if(!map.has(k))map.set(k,[]);map.get(k).push(v)});
    return[...map.entries()].map(([name,vids])=>({name,videos:vids,newCount:vids.filter(v=>(v.progress||0)<0.97).length}));
  },[videos]);
  return h('div',null,channels.map(ch=>h(CollapsibleGroup,{key:ch.name,T,label:ch.name,badge:ch.newCount},
    ch.videos.map(v=>h(ArticleRow,{key:v.id,a:v,T,scopeType:'videos',
      onOpen:()=>onOpen(v.id),onLongPress:()=>onLongPress(v.id),
      onMarkDone:()=>onMarkDone(v.id,(v.progress||0)>=0.97?0:1),
      onSwipeLeft:()=>onSwipeLeft(v),onSwipeRight:()=>onSwipeRight(v),
      selecting:!!selectState,selected:selectState?selectState.ids.includes(v.id):false,
      disabledSelect:selectState&&selectState.mode==='playlist'&&(v.isVideo||!v.text),
      onToggleSelect:()=>onToggleSelect(v.id)}))
  )));
}

/* ============================== Grouped Archive / History ============================== */
function GroupedArchive({T,articles,onOpen,onLongPress,onSwipeLeft,onSwipeRight,selectState,onToggleSelect}){
  const groups=useMemo(()=>{
    const d=new Date();d.setHours(0,0,0,0);const today=d.getTime();
    const buckets=[
      {key:'today',label:'Today',items:[]},
      {key:'yesterday',label:'Yesterday',items:[]},
      {key:'week',label:'This week',items:[]},
      {key:'month',label:'This month',items:[]},
      {key:'older',label:'Older',items:[]}
    ];
    articles.forEach(a=>{
      const t=a.addedAt||0;
      if(t>=today)buckets[0].items.push(a);
      else if(t>=today-86400000)buckets[1].items.push(a);
      else if(t>=today-6*86400000)buckets[2].items.push(a);
      else if(t>=today-29*86400000)buckets[3].items.push(a);
      else buckets[4].items.push(a);
    });
    return buckets.filter(b=>b.items.length);
  },[articles]);
  return h('div',null,groups.map((g,i)=>h(CollapsibleGroup,{key:g.key,T,label:g.label,badge:0,defaultOpen:i===0},
    g.items.map(a=>h(ArticleRow,{key:a.id,a,T,scopeType:'archive',
      onOpen:()=>onOpen(a.id),onLongPress:()=>onLongPress(a.id),
      onSwipeLeft:()=>onSwipeLeft(a),onSwipeRight:()=>onSwipeRight(a),
      selecting:!!selectState,selected:selectState?selectState.ids.includes(a.id):false,
      disabledSelect:selectState&&selectState.mode==='playlist'&&(a.isVideo||!a.text),
      onToggleSelect:()=>onToggleSelect(a.id)}))
  )));
}

/* ============================== ooo menu ============================== */
const SORTS=[['newest','Newest first'],['oldest','Oldest first'],['longest','Longest'],['shortest','Shortest'],['popular','Most popular'],['title','Title A–Z']];
const FILTERS=[['all','All'],['unread','Unread'],['liked','Liked'],['articles','Articles'],['videos','Videos'],['completed','Completed']];

function MenuPopover({T,settings,onPick,onSelectMode,onPlaylistMode,onSettings,showListOps,onClose}){
  const [open,setOpen]=useState(null);
  const row=(label,iconRight,onClick,opts)=>h('button',{onClick,className:'act98',style:{display:'flex',alignItems:'center',width:'100%',padding:'13px 16px',color:T.menuFg,textAlign:'left',borderBottom:'1px solid '+T.menuHair,gap:10}},
    opts&&opts.chev?h('span',{style:{display:'flex',transform:open===opts.chev?'rotate(90deg)':'none',transition:'transform 160ms',color:T.menuFg}},Icons.chevR(15)):null,
    h('span',{style:{flex:1,fontSize:16}},label),
    h('span',{style:{display:'flex',color:T.menuFg,opacity:.85}},iconRight||null));
  const sub=(items,key,active)=>open===key?h('div',{className:'fdin'},items.map(([v,l])=>h('button',{key:v,onClick:()=>onPick(key,v),className:'act98',style:{display:'flex',alignItems:'center',width:'100%',padding:'11px 16px 11px 42px',color:T.menuFg,textAlign:'left',gap:10,borderBottom:'1px solid '+T.menuHair,fontSize:15,opacity:v===active?1:.78,fontWeight:v===active?600:400}},
    h('span',{style:{flex:1}},l),v===active?h('span',{style:{display:'flex'}},Icons.check(16)):null))):null;
  return h('div',{style:{position:'fixed',inset:0,zIndex:55}},
    h('div',{onClick:onClose,style:{position:'absolute',inset:0}}),
    h('div',{className:'fdin',style:{position:'absolute',top:'calc(54px + '+SAFE_T+')',right:10,width:248,background:T.menuFx||T.menuBg,...(window.InstaSkins?InstaSkins.frost(T):{}),borderRadius:skR(13),overflow:'hidden',boxShadow:'0 10px 44px rgba(0,0,0,.4)',maxHeight:'70vh',overflowY:'auto'}},
      showListOps?h(Fragment,null,
        row('Sort',Icons.sort(19),()=>setOpen(open==='sort'?null:'sort'),{chev:'sort'}),
        sub(SORTS,'sort',settings.sort),
        row('Select',Icons.checkCircle(19),onSelectMode),
        row('Playlist',Icons.playlist(19),onPlaylistMode)):null,
      row('Settings',Icons.gear(19),onSettings)
    ));
}

/* ============================== add link sheet ============================== */
function AddSheet({T,folders,prefill,defaultFolder,onSave,onSaveStub,onClose}){
  const [url,setUrl]=useState(prefill||'');
  const [folderId,setFolderId]=useState(defaultFolder||null);
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState('');
  const inputRef=useRef(null);
  useEffect(()=>{const t=setTimeout(()=>{if(inputRef.current&&!prefill)inputRef.current.focus()},250);return()=>clearTimeout(t)},[]);
  const doPaste=async()=>{try{const t=await navigator.clipboard.readText();const u=extractFirstUrl(t)||t.trim();if(u)setUrl(u)}catch(e){setErr('Clipboard unavailable — paste manually.')}};
  const doSave=async()=>{
    const u=normalizeUrl(url);
    if(!u){setErr('Please enter a valid link.');return}
    setErr('');setBusy(true);
    try{await onSave(u,folderId)}
    catch(e){setBusy(false);setErr('Could not download this page'+(e&&e.message?' ('+e.message+')':'')+'. You can still save the link and try again later.')}
  };
  const chip=(id,name)=>h('button',{key:id||'home',onClick:()=>setFolderId(id),className:'act95 trc',style:{padding:'8px 14px',borderRadius:skR(18),fontSize:13.5,fontWeight:500,background:folderId===id?T.fg:T.card,color:folderId===id?T.bg:T.fg,flexShrink:0}},name);
  return h(Sheet,{T,onClose:busy?()=>{}:onClose,title:'Save a link'},
    h('div',{style:{padding:'4px 20px 0'}},
      h('div',{style:{display:'flex',gap:8,alignItems:'center'}},
        h('input',{ref:inputRef,value:url,onChange:e=>{setUrl(e.target.value);setErr('')},placeholder:'https://…',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,disabled:busy,
          onKeyDown:e=>{if(e.key==='Enter')doSave()},
          style:{flex:1,padding:'13px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15.5,minWidth:0}}),
        h('button',{onClick:doPaste,disabled:busy,className:'act95',style:{padding:'12px 14px',borderRadius:skR(11),background:T.card,color:T.fg,fontSize:14,fontWeight:600,flexShrink:0}},'Paste')),
      h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',marginTop:14,paddingBottom:2}},
        chip(null,'Home'),folders.map(f=>chip(f.id,f.name))),
      err?h('div',{style:{marginTop:12,fontSize:13.5,color:T.danger,lineHeight:1.45}},err):null,
      busy?h('div',{style:{display:'flex',alignItems:'center',gap:10,marginTop:16,color:T.meta,fontSize:14.5}},h(Spinner,{T}),'Downloading and cleaning up the article…'):null),
    h(PrimaryBtn,{T,label:busy?'Saving…':'Save',onClick:doSave,disabled:busy||!url.trim()}),
    err&&!busy?h('button',{onClick:()=>onSaveStub(normalizeUrl(url),folderId),className:'act98',style:{display:'block',width:'100%',padding:'14px',marginTop:4,color:T.accent,fontSize:15,fontWeight:500,textAlign:'center'}},'Save link without content'):null);
}

/* ============================== note to self (WhatsApp "message yourself") ============================== */
function QuickNoteSheet({T,onSave,onClose}){
  const [text,setText]=useState('');
  return h(Sheet,{T,onClose,title:'Note to self'},
    h('div',{style:{padding:'4px 20px 0'}},
      h('textarea',{value:text,onChange:e=>setText(e.target.value),rows:6,autoFocus:true,
        placeholder:'Jot down a thought, an idea, a quote — it’s saved like an article, searchable and readable offline.',
        style:{width:'100%',padding:'13px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15.5,lineHeight:1.55,resize:'vertical',fontFamily:"'Lora',Georgia,serif",minHeight:150}}),
      h('div',{style:{fontSize:11.5,color:T.sub,marginTop:8,lineHeight:1.5}},'Formatting: **bold** · *italic* · # heading · - list · blank line = new paragraph')),
    h(PrimaryBtn,{T,label:'Save note',disabled:!text.trim(),onClick:()=>onSave(text.trim())}));
}

/* ============================== folder / move / tags / confirm sheets ============================== */
function FolderEditSheet({T,folder,onSave,onDelete,onClose}){
  const [name,setName]=useState(folder?folder.name:'');
  return h(Sheet,{T,onClose,title:folder?'Edit folder':'New folder'},
    h('div',{style:{padding:'4px 20px 0'}},
      h('input',{value:name,onChange:e=>setName(e.target.value),placeholder:'Folder name',autoFocus:!folder,
        onKeyDown:e=>{if(e.key==='Enter'&&name.trim())onSave(name.trim())},
        style:{width:'100%',padding:'13px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:16}})),
    h(PrimaryBtn,{T,label:folder?'Save':'Create folder',onClick:()=>onSave(name.trim()),disabled:!name.trim()}),
    folder?h('button',{onClick:onDelete,className:'act98',style:{display:'block',width:'100%',padding:'14px',marginTop:4,color:T.danger,fontSize:15,fontWeight:500,textAlign:'center'}},'Delete folder'):null);
}

function MoveSheet({T,folders,onMove,onNewFolder,onClose,count}){
  return h(Sheet,{T,onClose,title:'Move '+(count>1?count+' articles':'to folder')},
    h(ARow,{T,icon:Icons.home(21),label:'Home',onClick:()=>onMove(null)}),
    folders.map(f=>h(ARow,{key:f.id,T,icon:Icons.folder(21),label:f.name,onClick:()=>onMove(f.id)})),
    h(ARow,{T,icon:Icons.plus(21),label:'New folder…',onClick:onNewFolder}));
}

function TagsSheet({T,article,allTags,onSave,onClose}){
  const [tags,setTags]=useState(article.tags.slice());
  const [input,setInput]=useState('');
  const norm=t=>String(t||'').trim().replace(/^#/,'').toLowerCase().replace(/\s+/g,'-');
  const add=t=>{t=norm(t);if(t&&!tags.includes(t))setTags([...tags,t]);setInput('')};
  const sugg=allTags.filter(t=>!tags.includes(t)&&(!input||t.startsWith(input.toLowerCase()))).slice(0,12);
  return h(Sheet,{T,onClose,title:'Tags'},
    h('div',{style:{padding:'4px 20px 0'}},
      tags.length?h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginBottom:14}},
        tags.map(t=>h('button',{key:t,onClick:()=>setTags(tags.filter(x=>x!==t)),className:'act95',style:{display:'flex',alignItems:'center',gap:6,padding:'7px 12px',borderRadius:skR(16),background:T.fg,color:T.bg,fontSize:13.5,fontWeight:500}},'#'+t,Icons.x(13)))):h('div',{style:{fontSize:13.5,color:T.sub,marginBottom:14}},'No tags yet — add one below.'),
      h('div',{style:{display:'flex',gap:8}},
        h('input',{value:input,onChange:e=>setInput(e.target.value),placeholder:'Add a tag…',autoCapitalize:'none',
          onKeyDown:e=>{if(e.key==='Enter')add(input)},
          style:{flex:1,padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15}}),
        h('button',{onClick:()=>add(input),disabled:!input.trim(),className:'act95',style:{padding:'12px 16px',borderRadius:skR(11),background:T.card,color:T.fg,fontSize:14,fontWeight:600,opacity:input.trim()?1:.4}},'Add')),
      sugg.length?h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',marginTop:12}},
        sugg.map(t=>h('button',{key:t,onClick:()=>add(t),className:'act95',style:{padding:'7px 12px',borderRadius:skR(16),background:T.card,color:T.meta,fontSize:13,flexShrink:0}},'#'+t))):null),
    h(PrimaryBtn,{T,label:'Save',onClick:()=>{const t=norm(input);onSave(t&&!tags.includes(t)?[...tags,t]:tags)}}));
}

function ConfirmSheet({T,title,message,confirmLabel,onConfirm,onClose}){
  return h(Sheet,{T,onClose,title},
    message?h('div',{style:{padding:'2px 20px 4px',fontSize:14.5,color:T.meta,lineHeight:1.5}},message):null,
    h(PrimaryBtn,{T,label:confirmLabel,danger:true,onClick:onConfirm}),
    h('button',{onClick:onClose,className:'act98',style:{display:'block',width:'100%',padding:'14px',marginTop:4,color:T.meta,fontSize:15.5,fontWeight:500,textAlign:'center'}},'Cancel'));
}

/* ============================== article action sheet ============================== */
function ArticleSheet({T,a,reading,onAction,onClose}){
  const act=k=>()=>onAction(k);
  return h(Sheet,{T,onClose},
    h('div',{style:{padding:'6px 20px 12px',borderBottom:'1px solid '+T.hair}},
      h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:17,fontWeight:600,lineHeight:1.3}},a.title),
      h('div',{style:{fontSize:12.5,color:T.sub,marginTop:3}},a.source||'')),
    h(ARow,{T,icon:Icons.checkCircle(21,(a.progress||0)>=0.97),label:(a.progress||0)>=0.97?(a.isVideo?'Mark as unwatched':'Mark as unread'):(a.isVideo?'Mark as watched':'Mark as read'),onClick:act('read')}),
    h(ARow,{T,icon:Icons.search(21),label:reading?'Search in article':'Search',sub:reading?'Find words in this article':'Search all your articles, posts and videos',onClick:act('search')}),
    h(ARow,{T,icon:Icons.pin(21,a.pinned),label:a.pinned?'Unpin':'Pin to top',onClick:act('pin')}),
    h(ARow,{T,icon:Icons.heart(21,a.liked),label:a.liked?'Unlike':'Like',onClick:act('like')}),
    h(ARow,{T,icon:Icons.archive(21),label:a.archived?'Move to Home':'Archive',onClick:act('archive')}),
    h(ARow,{T,icon:Icons.folder(21),label:'Move to folder…',onClick:act('move')}),
    h(ARow,{T,icon:Icons.tag(21),label:'Edit tags…',onClick:act('tags')}),
    h(ARow,{T,icon:Icons.calendar(21),label:'Edit date',sub:a.addedAt?('Saved '+fmtDate(a.addedAt)):'Set the saved date',onClick:act('date')}),
    !a.isVideo&&a.text?h(ARow,{T,icon:Icons.headphones(21),label:'Listen',sub:'Text-to-speech',onClick:act('listen')}):null,
    !a.isVideo&&a.text?h(ARow,{T,icon:Icons.bolt(21),label:'Speed read',sub:'Up to 3× faster',onClick:act('speed')}):null,
    !a.isVideo&&a.html?h(ARow,{T,icon:Icons.pencil(21),label:'Edit content',sub:'Remove unwanted parts or edit the text',onClick:act('edit')}):null,
    !a.isVideo&&a.text?h(ARow,{T,icon:Icons.ai(21),label:'AI assist',sub:'Summarize · Translate · Rewrite · Ask',onClick:act('ai')}):null,
    a.isVideo?h(ARow,{T,icon:Icons.ai(21),label:'AI assist',sub:'Summarize · Ask · Listen',onClick:act('ai')}):null,
    h(ARow,{T,icon:Icons.share(21),label:'Share…',onClick:act('share')}),
    !a.isVideo&&(a.html||a.text)?h(ARow,{T,icon:Icons.download(21),label:'Export as Markdown',sub:'A .md file with title, tags and fields',onClick:act('md')}):null,
    a.url?h(ARow,{T,icon:Icons.copy(21),label:'Copy link',onClick:act('copy')}):null,
    a.url?h(ARow,{T,icon:Icons.globe(21),label:'Open original',onClick:act('open')}):null,
    h(ARow,{T,icon:Icons.trash(21),label:'Delete',danger:true,onClick:act('delete')}));
}

function DateSheet({T,article,onClose,onSave}){
  const pad=n=>String(n).padStart(2,'0');
  const init=article.addedAt?new Date(article.addedAt):new Date();
  const [val,setVal]=useState(init.getFullYear()+'-'+pad(init.getMonth()+1)+'-'+pad(init.getDate()));
  return h(Sheet,{T,onClose,title:'Edit date'},
    h('div',{style:{padding:'4px 20px calc(18px + '+SAFE_B+')'}},
      h('div',{style:{fontSize:13,color:T.sub,marginBottom:12,lineHeight:1.45}},'The date this entry shows as saved on. Changing it also re-sorts the list when sorted by date.'),
      h('input',{type:'date',value:val,onChange:e=>setVal(e.target.value),
        style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:14}}),
      h('button',{onClick:()=>{const d=val?new Date(val+'T12:00:00'):null;onSave(d&&!isNaN(d.getTime())?d.getTime():(article.addedAt||Date.now()))},className:'act96',
        style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600}},'Save date')));
}

/* ============================== highlight sheet ============================== */
function HighlightSheet({T,article,hl,onSaveNote,onDelete,onClose}){
  const [note,setNote]=useState(hl.note||'');
  return h(Sheet,{T,onClose,title:'Highlight'},
    h('div',{style:{padding:'2px 20px 0'}},
      h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:15.5,lineHeight:1.55,padding:'12px 14px',borderLeft:'3px solid #e8c547',background:T.card,borderRadius:'0 10px 10px 0',maxHeight:150,overflowY:'auto'}},hl.text),
      h('div',{style:{fontSize:12,color:T.sub,marginTop:8,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},article.title),
      h('textarea',{value:note,onChange:e=>setNote(e.target.value),placeholder:'Add a note…',rows:3,
        style:{width:'100%',marginTop:14,padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15,lineHeight:1.5,resize:'none',fontFamily:UIF}})),
    h(PrimaryBtn,{T,label:'Save note',onClick:()=>onSaveNote(note.trim())}),
    h('div',{style:{display:'flex',justifyContent:'center',gap:26,marginTop:10}},
      h('button',{onClick:()=>{shareText('',('"'+hl.text+'"')+(note?'\n\n'+note:''),article.url)},className:'act95',style:{color:T.meta,display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5}},Icons.share(20),'Share'),
      h('button',{onClick:()=>{copyText('"'+hl.text+'"'+(article.url?' — '+article.url:''))},className:'act95',style:{color:T.meta,display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5}},Icons.copy(20),'Copy'),
      h('button',{onClick:onDelete,className:'act95',style:{color:T.danger,display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5}},Icons.trash(20),'Delete')));
}
/* ============================== highlight engine ============================== */
function unwrapMarks(root){
  root.querySelectorAll('mark.hl').forEach(m=>{
    const p=m.parentNode;if(!p)return;
    while(m.firstChild)p.insertBefore(m.firstChild,m);
    p.removeChild(m);
  });
  root.normalize();
}
function buildTextIndex(root){
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null);
  const entries=[];let norm='',last=' ',node;
  while((node=walker.nextNode())){
    const raw=node.nodeValue;
    for(let i=0;i<raw.length;i++){
      const ch=raw[i];
      if(/\s/.test(ch)){if(last!==' '){norm+=' ';entries.push({node,off:i});last=' '}}
      else{norm+=ch;entries.push({node,off:i});last=ch}
    }
  }
  return{norm,entries};
}
function fixReaderMedia(root){
  // Scraped article HTML often carries fixed pixel widths (old <table> layouts,
  // embed <iframe>s, <img width="900">) that force horizontal scroll on a phone.
  // Bootstrap's img-fluid/table-responsive utilities are built exactly for this.
  if(!root)return;
  root.querySelectorAll('img,video').forEach(el=>{
    el.classList.add('img-fluid');
    el.loading='lazy';el.decoding='async';
  });
  root.querySelectorAll('iframe,embed,object').forEach(el=>el.classList.add('w-100'));
  root.querySelectorAll('table').forEach(t=>{
    if(t.parentElement&&t.parentElement.classList.contains('table-responsive'))return;
    const wrap=document.createElement('div');
    wrap.className='table-responsive';
    t.parentNode.insertBefore(wrap,t);
    wrap.appendChild(t);
  });
}
function applyHighlights(root,highlights){
  unwrapMarks(root);
  for(const hl of highlights){
    const t=String(hl.text||'').replace(/\s+/g,' ').trim();
    if(!t)continue;
    try{
      const{norm,entries}=buildTextIndex(root);
      const i=norm.indexOf(t);
      if(i<0)continue;
      const s=entries[i],e=entries[i+t.length-1];
      const nodes=[];const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null);
      let n,started=false;
      while((n=walker.nextNode())){
        if(n===s.node)started=true;
        if(started)nodes.push(n);
        if(n===e.node)break;
      }
      for(const nd of nodes){
        let target=nd,st=(nd===s.node?s.off:0),en=(nd===e.node?e.off+1:nd.nodeValue.length);
        if(en<=st)continue;
        if(st>0){target=target.splitText(st);en-=st}
        if(en<target.nodeValue.length)target.splitText(en);
        if(!target.nodeValue.trim())continue;
        const mark=document.createElement('mark');
        mark.className='hl'+(hl.note?' hln':'');
        mark.setAttribute('data-hid',hl.id);
        target.parentNode.insertBefore(mark,target);
        mark.appendChild(target);
      }
    }catch(err){/* a highlight that cannot be re-anchored stays available in Notes */}
  }
}

/* ============================== Aa appearance popover ============================== */
function AaPopover({T,S,update,onClose}){
  const set=p=>update(d=>({...d,settings:{...d.settings,...p}}));
  const spacingBtn=(lh,label)=>h('button',{key:label,onClick:()=>set({lineHeight:lh}),className:'act95 trc',style:{flex:1,padding:'10px 0',borderRadius:skR(10),background:Math.abs(S.lineHeight-lh)<0.01?T.card:'transparent',color:T.menuFg,display:'flex',flexDirection:'column',alignItems:'center',gap:3}},
    h('span',{style:{display:'flex',flexDirection:'column',gap:label==='tight'?2:label==='normal'?3.5:5}},[0,1,2].map(i=>h('span',{key:i,style:{width:22,height:1.6,background:'currentColor',display:'block'}}))));
  return h('div',{style:{position:'fixed',inset:0,zIndex:65}},
    h('div',{onClick:onClose,style:{position:'absolute',inset:0}}),
    h('div',{className:'shn',style:{position:'absolute',left:10,right:10,bottom:'calc(64px + '+SAFE_B+')',background:T.menuFx||T.menuBg,...(window.InstaSkins?InstaSkins.frost(T):{}),color:T.menuFg,borderRadius:skR(16),boxShadow:'0 12px 48px rgba(0,0,0,.4)',padding:'16px 16px 14px',maxWidth:430,margin:'0 auto'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,marginBottom:14}},
        h('button',{onClick:()=>set({fontSize:clamp(S.fontSize-1,15,26)}),className:'act95',style:{flex:1,padding:'11px 0',borderRadius:skR(10),background:T.card,color:T.menuFg,fontSize:14,fontFamily:'Georgia,serif'}},'A'),
        h('div',{style:{fontSize:13,color:T.sub,minWidth:42,textAlign:'center'}},S.fontSize+'px'),
        h('button',{onClick:()=>set({fontSize:clamp(S.fontSize+1,15,26)}),className:'act95',style:{flex:1,padding:'8px 0',borderRadius:skR(10),background:T.card,color:T.menuFg,fontSize:21,fontFamily:'Georgia,serif'}},'A')),
      h('div',{style:{fontSize:11,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'0 2px 8px'}},'Presets'),
      h('div',{className:'sx',style:{display:'flex',gap:7,overflowX:'auto',marginBottom:14,paddingBottom:2}},
        [['Book','Lora',19,1.7],['Newspaper','PT Serif',18,1.55],['Modern','Inter',17,1.6],['Large print','Merriweather',23,1.85]].map(([l,f,sz,lh])=>{const on=S.font===f&&S.fontSize===sz&&Math.abs(S.lineHeight-lh)<.01;
          return h('button',{key:l,onClick:()=>set({font:f,fontSize:sz,lineHeight:lh}),className:'act95',style:{flexShrink:0,padding:'9px 13px',borderRadius:skR(12),background:on?T.menuFg:T.card,color:on?T.menuBg:T.menuFg,fontFamily:fontCss(f),fontSize:14.5,fontWeight:600}},l)})),
      h('div',{style:{display:'flex',gap:6,marginBottom:14,background:T.card,borderRadius:skR(11),padding:3}},
        [['magazine','Magazine'],['classic','Classic']].map(([k,l])=>{const on=(S.readerLayout||'magazine')===k;return h('button',{key:k,onClick:()=>set({readerLayout:k}),className:'act95',style:{flex:1,padding:'8px 0',borderRadius:skR(9),fontSize:13.5,fontWeight:650,background:on?T.menuBg:'transparent',color:on?T.menuFg:T.sub,boxShadow:on?'0 1px 4px rgba(0,0,0,.15)':'none'}},l)})),
      h('div',{style:{display:'flex',gap:8,marginBottom:14}},spacingBtn(1.45,'tight'),spacingBtn(1.62,'normal'),spacingBtn(1.85,'loose')),
      h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',marginBottom:16,paddingBottom:2}},
        FONTS.map(f=>h('button',{key:f.id,onClick:()=>set({font:f.id}),className:'act95 trc',style:{padding:'9px 15px',borderRadius:skR(10),background:S.font===f.id?T.card:'transparent',border:'1px solid '+(S.font===f.id?T.sub:T.menuHair),color:T.menuFg,fontSize:14.5,fontFamily:f.css,flexShrink:0,whiteSpace:'nowrap'}},f.label))),
      h('div',{style:{display:'flex',justifyContent:'space-around'}},
        Object.values(THEMES).map(t=>h('button',{key:t.id,onClick:()=>set({theme:t.id}),className:'act90 trt',style:{width:40,height:40,borderRadius:'50%',background:t.swatch,border:S.theme===t.id?('2.5px solid '+T.accent):('1.5px solid '+(t.id==='light'?'#d5d5d8':T.menuHair)),display:'flex',alignItems:'center',justifyContent:'center',color:t.fg,fontFamily:'Georgia,serif',fontSize:15}},'A')))
    ));
}

/* ============================== reader ============================== */
/* opened from a video's 📄 tab: the page takes the video view's flat black whatever the app theme, so the
   top bar, the page and the bottom bar are one colour (one screen, two tabs) */
const STACK_BG='#000'; // flat black, the same as the video view and its top bar
const stackTheme=T=>Object.assign({skin:T.skin,onAccent:'#ffffff',bgFx:'#000000',bar:'#000000',bgIn:'#000000'},THEMES.black,{id:'black',fg:'#ececee',meta:'#a1a1a7',sub:'#86868c',card:'rgba(255,255,255,.07)',search:'rgba(255,255,255,.09)',
  hair:'rgba(255,255,255,.09)',menuBg:'#1c1c1f',sheet:'#141416'});
function Reader({a,T:T0,S,patch,onAction,toastFn,addHighlight,onHighlightTap,onRetry,findReq,more,onOpenMore,stack}){
  const T=useMemo(()=>stack?stackTheme(T0):T0,[stack?1:0,T0]);
  const stackTop=stack?stack.top:0; // opened from a video's 📄 tab: above the video, under its top bar
  useEffect(()=>{ // Home insights: time spent reading / watching
    const iv=setInterval(()=>{if(window.InstaStats)window.InstaStats.tick(!!a.isVideo,15)},15000);
    return()=>clearInterval(iv);
  },[a.id]);
  const scrollRef=useRef(null),contentRef=useRef(null);
  const [aaOpen,setAaOpen]=useState(false);
  const [txOpen,setTxOpen]=useState(false); // video transcript window
  const [txFull,setTxFull]=useState(null); // {tab} — full-screen transcript
  const txJob=useTxJob(a.isVideo?videoIdOf(a):'');
  const autoTx=useAutoTranscript(a,patch); // the transcript, fetched by itself (server copy, then captions)
  const [polish,setPolish]=useState(''); // AI tidy-up / summary in progress
  const hasTx=!!(a.isVideo&&String(a.transcript||'').trim());
  useEffect(()=>{
    if(!hasTx||a.txSummary||!txAiOk(S)||S.txAutoAI===false)return;
    let alive=true;txAiPolish(S,a,patch,m=>{if(alive)setPolish(m)}).catch(e=>{if(alive)toastFn('AI summary: '+((e&&e.message)||'failed'))}).finally(()=>{if(alive)setPolish('')});
    return()=>{alive=false};
  },[a.id,hasTx,!!a.txSummary]);
  const [selbar,setSelbar]=useState(null);
  const [retrying,setRetrying]=useState(false);
  const [find,setFind]=useState(null); // {q} — find-in-article bar
  const [findPos,setFindPos]=useState({count:0,idx:0});
  const findMarks=useRef([]);
  const [blockPopup,setBlockPopup]=useState(null); // {el,top,left} — long-pressed a non-text block (image/embed/table)
  const blockPress=useRef({t:null,x:0,y:0,el:null});
  const restored=useRef(null),lastSaved=useRef(a.progress||0);
  const pendingProgress=useRef(null),progressTimer=useRef(null);

  // the top-level child of contentRef (a "block") that contains a given node — same
  // unit EditBlocksSheet works on, so removing one here stays consistent with that flow.
  const findBlockEl=node=>{
    const root=contentRef.current;
    let el=node;
    while(el&&el.nodeType!==1)el=el.parentNode;
    while(el&&el!==root&&el.parentNode!==root)el=el.parentNode;
    return(el&&el!==root)?el:null;
  };
  const removeBlockEl=blockEl=>{
    const root=contentRef.current;
    if(!root||!blockEl)return;
    const html=Array.from(root.children).filter(c=>c!==blockEl).map(c=>c.outerHTML).join('\n');
    const text=htmlToText(html);
    if(!text){toastFn("Can't remove the last block");return}
    const words=countWords(text);
    patch({html,text,excerpt:text.slice(0,220),words,readMin:readMinutes(words)});
    toastFn('Block removed');
  };
  // mode: 'above' keeps blockEl and everything after it; 'below' keeps blockEl and everything before it —
  // same range-clear EditBlocksSheet's long-press menu offers, for junk lists (e.g. a wall of "Gold Rate…"
  // links) that need clearing in bulk rather than one block at a time.
  const removeBlockRange=(blockEl,mode)=>{
    const root=contentRef.current;
    if(!root||!blockEl)return;
    const children=Array.from(root.children);
    const idx=children.indexOf(blockEl);
    if(idx<0)return;
    const kept=mode==='above'?children.slice(idx):children.slice(0,idx+1);
    const html=kept.map(c=>c.outerHTML).join('\n');
    const text=htmlToText(html);
    if(!text){toastFn("That would remove everything — not saved");return}
    const words=countWords(text);
    patch({html,text,excerpt:text.slice(0,220),words,readMin:readMinutes(words)});
    toastFn(mode==='above'?'Removed everything above':'Removed everything below');
  };

  useEffect(()=>()=>{ // flush any pending progress write when switching articles or closing
    clearTimeout(progressTimer.current);
    if(pendingProgress.current!=null){patch({progress:pendingProgress.current});pendingProgress.current=null}
  },[a.id]);

  useEffect(()=>{ // restore reading position once per article
    if(restored.current===a.id)return;
    restored.current=a.id;
    lastSaved.current=a.progress||0;
    requestAnimationFrame(()=>{
      const el=scrollRef.current;if(!el)return;
      const max=el.scrollHeight-el.clientHeight;
      if(max>0&&a.progress>0.01&&a.progress<0.97)el.scrollTop=a.progress*max;
    });
  },[a.id]);

  useEffect(()=>{ // tame oversized scraped media, then re-anchor highlights
    const el=contentRef.current;
    if(el&&a.html){fixReaderMedia(el);applyHighlights(el,a.highlights)}
  },[a.id,a.html,a.highlights]);

  useEffect(()=>{ // selection toolbar
    let t=null;
    const onSel=()=>{clearTimeout(t);t=setTimeout(()=>{
      const sel=window.getSelection();
      if(sel&&!sel.isCollapsed&&sel.rangeCount&&contentRef.current&&contentRef.current.contains(sel.anchorNode)){
        const text=sel.toString().replace(/\s+/g,' ').trim();
        if(text.length>1){
          const r=sel.getRangeAt(0).getBoundingClientRect();
          setSelbar({top:Math.max(r.top-56,56),left:clamp(r.left+r.width/2,110,window.innerWidth-110),text,blockEl:findBlockEl(sel.anchorNode)});
          return;
        }
      }
      setSelbar(null);
    },220)};
    document.addEventListener('selectionchange',onSel);
    return()=>{document.removeEventListener('selectionchange',onSel);clearTimeout(t)};
  },[a.id]);

  const onScroll=()=>{
    const el=scrollRef.current;if(!el)return;
    if(selbar)setSelbar(null);
    if(blockPopup)setBlockPopup(null);
    const max=el.scrollHeight-el.clientHeight;
    /* a video page is short (player + transcript label): scrolling it, or the page shifting when the transcript
       sheet closes, used to count as "read to the end" and auto-archive the video. Videos are only marked watched
       when you say so; and a page too short to scroll says nothing about reading. */
    if(a.isVideo||max<=4)return;
    const p=clamp(el.scrollTop/max,0,1);
    if(Math.abs(p-lastSaved.current)>0.02||(p>=0.97&&lastSaved.current<0.97)){
      lastSaved.current=p;
      // debounce the actual (app-wide) state write until the scroll gesture settles —
      // writing on every threshold tick forces a full app re-render mid-scroll, fighting
      // the browser's native momentum scrolling and making it feel stuttery.
      pendingProgress.current=p;
      clearTimeout(progressTimer.current);
      progressTimer.current=setTimeout(()=>{patch({progress:pendingProgress.current});pendingProgress.current=null},300);
    }
  };

  /* ---------- find in article ---------- */
  const clearFinds=()=>{
    const root=contentRef.current;
    findMarks.current=[];
    if(!root)return;
    root.querySelectorAll('mark.fnd').forEach(m=>{const p=m.parentNode;if(!p)return;while(m.firstChild)p.insertBefore(m.firstChild,m);p.removeChild(m)});
    root.normalize();
  };
  const gotoMatch=(i,marks)=>{
    const ms=marks||findMarks.current;
    ms.forEach((m,j)=>m.classList.toggle('cur',j===i));
    const m=ms[i],el=scrollRef.current;
    if(m&&el){
      const r=m.getBoundingClientRect(),er=el.getBoundingClientRect();
      el.scrollTo({top:el.scrollTop+r.top-er.top-er.height*0.35,behavior:'smooth'});
    }
  };
  const runFind=q=>{
    clearFinds();
    const root=contentRef.current;
    if(!root||!q||q.trim().length<2){setFindPos({count:0,idx:0});return}
    const needle=q.trim().toLowerCase();
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null);
    const texts=[];let n;
    while((n=walker.nextNode()))texts.push(n);
    const marks=[];
    for(const node of texts){
      if(marks.length>=200)break;
      let t=node;
      while(t&&marks.length<200){
        const i=t.nodeValue.toLowerCase().indexOf(needle);
        if(i<0)break;
        const hit=t.splitText(i);
        t=hit.splitText(needle.length);
        const m=document.createElement('mark');
        m.className='fnd';
        hit.parentNode.insertBefore(m,hit);
        m.appendChild(hit);
        marks.push(m);
      }
    }
    findMarks.current=marks;
    setFindPos({count:marks.length,idx:0});
    if(marks.length)gotoMatch(0,marks);
  };
  const navFind=dir=>{
    const c=findPos.count;if(!c)return;
    const i=(findPos.idx+dir+c)%c;
    setFindPos(s=>({...s,idx:i}));
    gotoMatch(i);
  };
  const closeFind=()=>{clearFinds();setFind(null);setFindPos({count:0,idx:0})};
  useEffect(()=>{if(findReq)setFind(f=>f||{q:''})},[findReq]);
  useEffect(()=>{ // debounce the actual DOM walk while typing
    if(!find)return;
    const t=setTimeout(()=>runFind(find.q),250);
    return()=>clearTimeout(t);
  },[find&&find.q]);
  useEffect(()=>{setFind(null);setFindPos({count:0,idx:0});findMarks.current=[]},[a.id]); // reset when switching articles
  useEffect(()=>{setBlockPopup(null);setSelbar(null)},[a.id,a.html]); // stale block/selection refs after content changes

  const clearSel=()=>{try{window.getSelection().removeAllRanges()}catch(e){}setSelbar(null)};
  const selAct=kind=>{
    const text=selbar.text;
    if(kind==='hl')addHighlight(text,false);
    else if(kind==='note')addHighlight(text,true);
    else if(kind==='copy'){copyText(text);toastFn('Copied')}
    else if(kind==='share')shareText(a.title,'"'+text+'"',a.url);
    else if(kind==='remove')removeBlockEl(selbar.blockEl);
    clearSel();
  };

  /* long-press a block with no selectable text (image/embed/table/divider) to remove it directly */
  const clearBlockPress=()=>{if(blockPress.current.t){clearTimeout(blockPress.current.t);blockPress.current.t=null}};
  const startBlockPress=e=>{
    const t=e.touches?e.touches[0]:e;
    blockPress.current.x=t.clientX;blockPress.current.y=t.clientY;
    blockPress.current.el=findBlockEl(e.target);
    clearBlockPress();
    if(!blockPress.current.el)return;
    blockPress.current.t=setTimeout(()=>{
      const sel=window.getSelection();
      if(sel&&!sel.isCollapsed)return; // text selection already claimed this press — let Highlight/Note/Copy/Remove win instead
      const el=blockPress.current.el;
      vibrate(10);
      const r=el.getBoundingClientRect();
      setBlockPopup({el,top:Math.max(r.top-134,56),left:clamp(r.left+r.width/2,110,window.innerWidth-110)});
    },480);
  };
  const moveBlockPress=e=>{
    if(!e.touches)return;
    const t=e.touches[0];
    if(Math.abs(t.clientX-blockPress.current.x)>10||Math.abs(t.clientY-blockPress.current.y)>10)clearBlockPress();
  };

  const doRetry=async()=>{setRetrying(true);try{await onRetry()}catch(e){toastFn('Still couldn\'t download this page')}setRetrying(false)};

  const tb=(icon,onClick,opts)=>h('button',{onClick,className:'act90 trt',style:Object.assign({},iconBtnS,{color:(opts&&opts.color)||T.fg})},icon);
  const heroDupe=(a.image&&a.html&&a.html.indexOf(escapeHtml(a.image))>-1)||!!a.scan; /* a scan's image is only a list thumbnail */
  const metaBits=[a.source,a.author?'by '+a.author:'',a.publishedAt?'on '+fmtDate(a.publishedAt):''].filter(Boolean).join(' · ');
  /* Magazine layout (modelled on the Dribbble "Blog page" article): a centred header with a source
     pill, a big bold title, the summary and an author line, a rounded hero, magazine typography and
     a "Read More" row at the end. Classic keeps the original plain header (Aa → Layout). */
  const mag=(S.readerLayout||'magazine')!=='classic';
  const SANS="'Inter',-apple-system,BlinkMacSystemFont,system-ui,sans-serif";
  const kicker=a.isEdition?'Edition':a.isVideo?(a.author||'YouTube'):(a.tags&&a.tags[0]&&a.tags[0]!=='edition'?'#'+a.tags[0]:a.source||domainOf(a.url)||'Article');
  const readMins=a.isVideo?0:(a.readMin||Math.max(1,Math.round((a.words||0)/230)));
  const dek=!a.isVideo&&a.excerpt&&a.html&&!/^Saved (video|link)/.test(a.excerpt)&&a.html.replace(/<[^>]+>/g,' ').indexOf(a.excerpt.slice(0,60))<0?a.excerpt:'';
  const magHeader=h('header',{style:{textAlign:'center',padding:'6px 0 4px'}},
    h('span',{style:{display:'inline-block',padding:'6px 14px',borderRadius:999,border:'1px solid '+T.hair,fontFamily:SANS,fontSize:12,fontWeight:600,color:T.meta,maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},kicker),
    h('h1',{style:{fontFamily:SANS,fontSize:Math.min(S.fontSize+12,34),fontWeight:800,letterSpacing:'-.025em',lineHeight:1.14,margin:'16px 0 0',color:T.fg,userSelect:'text',WebkitUserSelect:'text'}},a.title),
    dek?h('p',{style:{fontFamily:SANS,fontSize:15,lineHeight:1.55,color:T.meta,margin:'12px auto 0',maxWidth:520,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},dek):null,
    h('div',{style:{display:'flex',alignItems:'center',justifyContent:'center',gap:10,margin:'18px 0 22px',fontFamily:SANS,fontSize:13,color:T.meta,flexWrap:'wrap'}},
      a.url?h('img',{src:faviconUrl(a.url),alt:'',style:{width:28,height:28,borderRadius:skR(14),background:T.card,padding:4,objectFit:'contain'},onError:e=>{e.target.style.display='none'}}):null,
      h('span',{style:{fontWeight:650,color:T.fg}},a.author||a.source||domainOf(a.url)||''),
      a.publishedAt||a.addedAt?h('span',null,'· '+fmtDate(a.publishedAt||a.addedAt)):null,
      readMins?h('span',null,'· '+readMins+' min read'):null));
  const moreList=Array.isArray(more)?more:[];
  const readMore=mag&&moreList.length?h('section',{style:{margin:'46px 0 0',paddingTop:30,borderTop:'1px solid '+T.hair}},
    h('div',{style:{textAlign:'center',marginBottom:18}},
      h('div',{style:{fontFamily:SANS,fontSize:24,fontWeight:800,letterSpacing:'-.02em',color:T.fg}},'Read More'),
      h('div',{style:{fontFamily:SANS,fontSize:13,color:T.meta,marginTop:6}},(moreList[0].kind==='blog'?'More from '+moreList[0].label+' and your library':'More from your library'))),
    h('div',{className:'sx',style:{display:'flex',gap:12,overflowX:'auto',margin:'0 -22px',padding:'0 22px 6px'}},
      moreList.map((m,i)=>h('button',{key:m.url+i,onClick:()=>onOpenMore&&onOpenMore(m),className:'act98',style:{flexShrink:0,width:'min(64vw,230px)',textAlign:'left',color:T.fg,fontFamily:SANS}},
        h('div',{style:{position:'relative',width:'100%',paddingTop:'72%',borderRadius:skR(16),overflow:'hidden',background:T.card}},
          m.image?h('img',{src:m.image,alt:'',loading:'lazy',referrerPolicy:'no-referrer',style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'},onError:e=>{e.target.style.display='none'}}):
            h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'flex-end',padding:12,background:'linear-gradient(145deg,'+T.card+','+T.hair+')',fontWeight:750,fontSize:15,color:T.meta}},m.label)),
        h('div',{style:{fontSize:11.5,color:T.sub,marginTop:9,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},m.label),
        h('div',{style:{fontSize:14.5,fontWeight:650,lineHeight:1.3,letterSpacing:'-.01em',marginTop:3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},m.title),
        m.date?h('div',{style:{fontSize:11.5,color:T.sub,marginTop:5}},fmtDate(m.date)):null)))):null;

  return h('div',{style:{position:'fixed',inset:0,zIndex:stack?stack.z:40,background:stack?STACK_BG:T.bg,color:T.fg,display:'flex',flexDirection:'column'},className:'fdin'},
    h('div',{style:{position:'absolute',top:0,left:0,right:0,height:'calc('+(2+stackTop)+'px + '+SAFE_T+')',zIndex:5,background:stack?'transparent':T.bg}},
      h('div',{style:{position:'absolute',bottom:0,left:0,height:2,width:((a.progress||0)*100)+'%',background:T.sub,transition:'width 300ms'}})),
    find?h('div',{className:'fdin',style:{position:'absolute',top:'calc('+(8+stackTop)+'px + '+SAFE_T+')',left:10,right:10,zIndex:45,display:'flex',alignItems:'center',gap:6,background:T.menuFx||T.menuBg,...(window.InstaSkins?InstaSkins.frost(T):{}),border:'1px solid '+T.hair,borderRadius:skR(12),padding:'6px 10px',boxShadow:'0 8px 30px rgba(0,0,0,.28)'}},
      h('span',{style:{display:'flex',color:T.sub,flexShrink:0}},Icons.search(16)),
      h('input',{autoFocus:true,value:find.q,onChange:e=>setFind({q:e.target.value}),placeholder:'Find in article',enterKeyHint:'search',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
        onKeyDown:e=>{if(e.key==='Enter'){e.preventDefault();navFind(1)}else if(e.key==='Escape')closeFind()},
        style:{flex:1,minWidth:0,border:'none',background:'transparent',color:T.menuFg||T.fg,fontSize:16,padding:'4px 0'}}),
      h('span',{style:{fontSize:12.5,color:T.sub,flexShrink:0,minWidth:34,textAlign:'center'}},findPos.count?((findPos.idx+1)+'/'+findPos.count):(find.q.trim().length>1?'0/0':'')),
      h('button',{onClick:()=>navFind(-1),'aria-label':'Previous match',className:'act90',style:{display:'flex',color:findPos.count?(T.menuFg||T.fg):T.sub,padding:5,transform:'rotate(-90deg)'}},Icons.chevR(18)),
      h('button',{onClick:()=>navFind(1),'aria-label':'Next match',className:'act90',style:{display:'flex',color:findPos.count?(T.menuFg||T.fg):T.sub,padding:5,transform:'rotate(90deg)'}},Icons.chevR(18)),
      h('button',{onClick:closeFind,'aria-label':'Close find bar',className:'act90',style:{display:'flex',color:T.sub,padding:5}},Icons.x(18))):null,
    h('div',{ref:scrollRef,onScroll,className:'sy',
      onClick:e=>{const m=e.target.closest?e.target.closest('mark.hl'):null;if(m){e.preventDefault();onHighlightTap(m.getAttribute('data-hid'))}},
      style:{flex:1,overflowY:'auto',WebkitOverflowScrolling:'touch',paddingTop:'calc('+(26+stackTop)+'px + '+SAFE_T+')',paddingBottom:'calc(76px + '+SAFE_B+')'}},
      h('div',{style:{maxWidth:660,margin:'0 auto',padding:'0 22px'}},
        mag?magHeader:h('h1',{style:{fontFamily:fontCss(S.font),fontSize:Math.min(S.fontSize+8,30),fontWeight:700,lineHeight:1.25,margin:'0 0 10px',color:T.fg,userSelect:'text',WebkitUserSelect:'text'}},a.title),
        mag?null:metaBits?h('div',{style:{fontSize:13,color:T.meta,marginBottom:22,lineHeight:1.5}},metaBits):h('div',{style:{height:10}}),
        a.fields&&window.InstaOCR?h(window.InstaOCR.FieldsCard,{T,a}):null,
        a.isVideo?h('div',null,
          h('div',{style:{position:'relative',paddingTop:'56.25%',borderRadius:skR(10),overflow:'hidden',background:'#000',marginBottom:18}},
            h('iframe',{src:'https://www.youtube-nocookie.com/embed/'+a.videoId+'?playsinline=1',allow:'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',allowFullScreen:true,style:{position:'absolute',inset:0,width:'100%',height:'100%',border:0}})),
          a.author?h('div',{style:{fontSize:14.5,color:T.meta,marginBottom:14}},a.author):null,
          a.url?h('a',{href:a.url,target:'_blank',rel:'noopener',style:{color:T.accent,fontSize:14}},'Watch on YouTube'):null,
          /* Transcript label: a preview of the saved transcript, or a prompt to get one */
          (()=>{
            const t=(a.transcript||'').trim();
            const running=txJob&&(txJob.status==='queued'||txJob.status==='running');
            const nTr=Object.keys(a.transcriptTr||{}).filter(k=>a.transcriptTr[k]).length;
            const nHl=(a.highlights||[]).filter(x=>x.src==='transcript').length;
            const pctRead=Math.round((((a.transcriptPos||{})._orig)||0)*100);
            return h('div',{role:'button',tabIndex:0,onClick:()=>setTxOpen(true),className:'act98',style:{display:'block',width:'100%',textAlign:'left',marginTop:22,padding:'13px 15px',borderRadius:skR(12),background:T.card,color:T.fg,cursor:'pointer'}},
              h('div',{style:{display:'flex',alignItems:'center',gap:8}},
                h('span',{style:{display:'flex',color:T.meta}},Icons.notes(17)),
                h('span',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,flex:1}},
                  'Transcript'+(t?' · '+wordCount(t).toLocaleString()+' words':'')+(nTr?' · '+nTr+' translation'+(nTr>1?'s':''):'')+(nHl?' · '+nHl+' highlight'+(nHl>1?'s':''):'')+(t&&pctRead?' · '+pctRead+'% read':'')),
                running||(!t&&/^(server|captions|waiting)$/.test(autoTx))?h(Spinner,{T,size:13})
                  :t?h('button',{onClick:e=>{e.stopPropagation();setTxFull({tab:''})},'aria-label':'Open transcript full screen',className:'act90',style:{display:'flex',color:T.meta,padding:4,margin:-4}},expandIcon(17))
                  :h('span',{style:{display:'flex',color:T.sub}},Icons.chevR(15))),
              t?h('div',{style:{marginTop:8,fontFamily:fontCss(S.font),fontSize:15,lineHeight:1.55,color:T.meta,display:'-webkit-box',WebkitLineClamp:4,WebkitBoxOrient:'vertical',overflow:'hidden',whiteSpace:'pre-line'}},t)
               :h('div',{style:{marginTop:6,fontSize:13.5,color:T.meta,lineHeight:1.45}},
                  running?'Transcribing'+(txJob.where==='mac'?' on your Mac':' on GitHub')+' — '+(txJob.step||'working…')
                  :autoTx==='server'?'Getting the transcript automatically…'
                  :autoTx==='captions'?'Reading the video’s captions…'
                  :autoTx==='waiting'?'Being transcribed automatically on GitHub (new videos are done by themselves). It shows up here when ready.'
                  :h(Fragment,null,(/^none:/.test(autoTx)?'Automatic transcript failed: '+autoTx.slice(5,180)+' ':'No automatic transcript for this one. ')+'Get it with Gemini, Whisper, TurboScribe and more, or paste one.',
                    h('button',{onClick:e=>{e.stopPropagation();txRequestServer(S,a,toastFn)},className:'act95',style:{display:'block',marginTop:9,padding:'7px 12px',borderRadius:skR(9),background:T.fg,color:T.bg,fontSize:13,fontWeight:650}},'Transcribe on GitHub'))));
          })(),
          /* AI summary of the transcript (Settings → AI), with the tidy-up before it */
          hasTx&&(a.txSummary||polish||!txAiOk(S))?h('div',{style:{marginTop:12,padding:'13px 15px',borderRadius:skR(12),background:T.card,color:T.fg}},
            h('div',{style:{display:'flex',alignItems:'center',gap:8}},
              h('span',{style:{display:'flex',color:T.meta}},Icons.ai(17)),
              h('span',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,flex:1}},'AI summary'),
              polish?h(Spinner,{T,size:13}):a.txSummary&&txAiOk(S)?h('button',{onClick:()=>{patch({txSummary:null})},'aria-label':'Summarize again',className:'act90',style:{display:'flex',color:T.meta,padding:4,margin:-4}},Icons.refresh(15)):null),
            polish?h('div',{style:{marginTop:6,fontSize:13.5,color:T.meta}},polish)
            :a.txSummary?h('div',{style:{marginTop:8,fontFamily:fontCss(S.font),fontSize:15,lineHeight:1.6,color:T.fg,whiteSpace:'pre-wrap',userSelect:'text',WebkitUserSelect:'text'}},
              String(a.txSummary.text).replace(/^#+\s*/gm,'').replace(/\*\*(.+?)\*\*/g,'$1'))
            :h('div',{style:{marginTop:6,fontSize:13.5,color:T.meta,lineHeight:1.45}},'Add an AI in Settings → AI (Gemini or OpenRouter, free) to get a tidy transcript and a summary here automatically.')):null
        ):null,
        !a.isVideo&&!heroDupe&&a.image?h('img',{src:a.image,alt:'',style:mag?{width:'calc(100% + 12px)',margin:'0 -6px 28px',aspectRatio:'16 / 10',objectFit:'cover',borderRadius:skR(20),display:'block',boxShadow:'0 10px 30px rgba(0,0,0,.10)'}:{width:'100%',borderRadius:skR(8),marginBottom:22,display:'block'},onError:e=>{e.target.style.display='none'}}):null,
        !a.isVideo&&a.html?h('div',{ref:contentRef,className:'rc'+(mag?' mag':''),
          onTouchStart:startBlockPress,onTouchMove:moveBlockPress,onTouchEnd:clearBlockPress,
          onMouseDown:startBlockPress,onMouseUp:clearBlockPress,onMouseLeave:clearBlockPress,
          style:{fontFamily:fontCss(S.font),fontSize:S.fontSize,lineHeight:S.lineHeight,color:T.fg,
            '--accent':T.accent,'--hl':T.hl,'--hair':T.hair,'--card':T.card,'--meta':T.meta},
          dangerouslySetInnerHTML:{__html:a.html}}):null,
        !a.isVideo&&!a.html?h('div',{style:{padding:'34px 0',textAlign:'center'}},
          h('div',{style:{color:T.sub,marginBottom:6,display:'flex',justifyContent:'center'}},Icons.download(34)),
          h('div',{style:{fontSize:15.5,fontWeight:600,marginBottom:6}},'No offline copy yet'),
          h('div',{style:{fontSize:13.5,color:T.meta,lineHeight:1.5,marginBottom:18}},'This link was saved without its content. Download it now to read offline.'),
          h('button',{onClick:doRetry,disabled:retrying,className:'act95',style:{padding:'12px 26px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600,display:'inline-flex',alignItems:'center',gap:8}},retrying?h(Spinner,{T,size:15}):null,retrying?'Downloading…':'Download article'),
          a.url?h('div',{style:{marginTop:14}},h('a',{href:a.url,target:'_blank',rel:'noopener',style:{color:T.accent,fontSize:14}},'Open original page')):null
        ):null,
        a.url&&a.html&&!a.isVideo?h('div',{style:mag?{margin:'36px 0 0',display:'flex',justifyContent:'center',gap:10,flexWrap:'wrap',fontFamily:SANS}:{margin:'34px 0 0',paddingTop:18,borderTop:'1px solid '+T.hair}},
          mag?h(Fragment,null,
            h('a',{href:a.url,target:'_blank',rel:'noopener',style:{padding:'10px 18px',borderRadius:999,border:'1px solid '+T.hair,color:T.fg,fontSize:13.5,fontWeight:600,textDecoration:'none'}},'View original ↗'),
            h('button',{onClick:()=>shareText(a.title,'',a.url),className:'act95',style:{padding:'10px 18px',borderRadius:999,background:T.fg,color:T.bg,fontSize:13.5,fontWeight:600}},'Share article'))
          :h('a',{href:a.url,target:'_blank',rel:'noopener',style:{color:T.accent,fontSize:14}},'View original · '+(a.source||a.url))):null,
        readMore
      )),
    selbar?h('div',{className:'fdin',style:{position:'fixed',top:selbar.top,left:selbar.left,transform:'translateX(-50%)',zIndex:66,display:'flex',background:'#26262a',borderRadius:skR(11),overflow:'hidden',boxShadow:'0 6px 24px rgba(0,0,0,.35)'}},
      [['Highlight','hl'],['Note','note'],['Copy','copy'],['Share','share']].concat(selbar.blockEl?[['Remove','remove']]:[]).map(([l,k],i)=>h('button',{key:k,onClick:()=>selAct(k),style:{padding:'11px 14px',color:k==='remove'?'#ff6b5c':'#f2f2f3',fontSize:13.5,fontWeight:500,borderLeft:i?'1px solid #3a3a3f':'none'}},l))):null,
    blockPopup?h(Fragment,null,
      h('div',{onClick:()=>setBlockPopup(null),style:{position:'fixed',inset:0,zIndex:65}}),
      h('div',{className:'fdin',style:{position:'fixed',top:blockPopup.top,left:blockPopup.left,transform:'translateX(-50%)',zIndex:66,minWidth:200,background:'#26262a',borderRadius:skR(12),overflow:'hidden',boxShadow:'0 6px 24px rgba(0,0,0,.35)'}},
        [['Remove above',()=>removeBlockRange(blockPopup.el,'above'),h('span',{style:{display:'flex',transform:'rotate(-90deg)'}},Icons.chevR(15))],
         ['Remove this block',()=>removeBlockEl(blockPopup.el),Icons.trash(15)],
         ['Remove below',()=>removeBlockRange(blockPopup.el,'below'),h('span',{style:{display:'flex',transform:'rotate(90deg)'}},Icons.chevR(15))]
        ].map(([l,fn,icon],i)=>h('button',{key:l,onClick:()=>{fn();setBlockPopup(null)},
          style:{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'11px 14px',color:'#ff6b5c',fontSize:13.5,fontWeight:500,borderTop:i?'1px solid #3a3a3f':'none',textAlign:'left'}},
          icon,l)))):null,
    h('div',{style:Object.assign({position:'absolute',bottom:0,left:0,right:0,display:'flex',alignItems:'center',justifyContent:'space-around',background:T.bg,borderTop:'1px solid '+T.hair,padding:'5px 6px calc(5px + '+SAFE_B+')'},
      stack?{background:'#000',borderTop:'1px solid rgba(255,255,255,.08)'}:{})},
      tb(Icons.back(23),()=>onAction('close')),
      tb(Icons.heart(23,a.liked),()=>onAction('like'),{color:a.liked?'#d4564a':T.fg}),
      tb(Icons.archive(23),()=>onAction('archive')),
      h('button',{onClick:()=>setAaOpen(!aaOpen),className:'act90 trt',style:Object.assign({},iconBtnS,{color:T.fg,fontFamily:'Georgia,serif',fontSize:19,fontWeight:500})},'Aa'),
      (a.isVideo||a.text)?tb(Icons.ai(23),()=>onAction('ai')):null,
      tb(Icons.dots(23),()=>onAction('sheet'))),
    aaOpen?h(AaPopover,{T,S,update:onAction.update,onClose:()=>setAaOpen(false)}):null,
    txOpen&&a.isVideo?h(TranscriptSheet,{T,S,a,patch,update:onAction.update,toastFn,onClose:()=>setTxOpen(false),onMaximize:tab=>{setTxOpen(false);setTxFull({tab})},onNewspaper:()=>{setTxOpen(false);onAction('edition')}}):null,
    /* opened from a video's 📄 tab, the full-screen transcript goes above the video's top bar (else its Back button is hidden) */
    txFull&&a.isVideo?(stack?ReactDOM.createPortal(h(TranscriptView,{T,S,a,patch,addHighlight,onHighlightTap,toastFn,z:70,initialTab:txFull.tab,onClose:()=>setTxFull(null)}),document.body)
      :h(TranscriptView,{T,S,a,patch,addHighlight,onHighlightTap,toastFn,initialTab:txFull.tab,onClose:()=>setTxFull(null)})):null
  );
}

/* ============================== TTS player ============================== */
const RATES=[0.8,0.9,1,1.1,1.25,1.5,1.75,2];

function MiniPlayer({T,ui,title,onToggle,onNextArticle,onStop,onOpen,lift}){
  return h('div',{className:'shn',style:{position:'fixed',left:10,right:10,bottom:'calc('+(lift?NAV_LIFT:12)+'px + '+SAFE_BF+')',zIndex:50,background:'#26262a',color:'#f2f2f3',borderRadius:skR(14),display:'flex',alignItems:'center',padding:'8px 8px',boxShadow:'0 8px 30px rgba(0,0,0,.4)',gap:4}},
    h('button',{onClick:onToggle,className:'act90',style:Object.assign({},iconBtnS,{color:'#fff'})},ui.playing?Icons.pause(22):Icons.play(22,true)),
    h('div',{onClick:onOpen,style:{flex:1,minWidth:0,cursor:'pointer'}},
      h('div',{style:{fontSize:13.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},title),
      h('div',{style:{fontSize:11,color:'#9a9aa0',marginTop:1}},(ui.queue.length>1?('Article '+(ui.qi+1)+' of '+ui.queue.length+' · '):'')+(ui.total?Math.round((ui.si/Math.max(1,ui.total))*100)+'%':''))),
    ui.queue.length>1?h('button',{onClick:onNextArticle,className:'act90',style:Object.assign({},iconBtnS,{color:'#fff'})},Icons.skipF(20)):null,
    h('button',{onClick:onStop,className:'act90',style:Object.assign({},iconBtnS,{color:'#9a9aa0'})},Icons.x(19)));
}

function TTSPlayerSheet({T,ui,articles,settings,onToggle,onSkipSent,onJumpArticle,onJumpTo,onRate,onVoice,voices,onClose}){
  const cur=articles.find(x=>x.id===ui.queue[ui.qi]);
  if(!cur)return null;
  const pct=ui.total?Math.round((ui.si/ui.total)*100):0;
  return h(Sheet,{T,onClose,title:'Listening'},
    h('div',{style:{padding:'0 22px'}},
      h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:19,fontWeight:600,lineHeight:1.3}},cur.title),
      h('div',{style:{fontSize:13,color:T.sub,marginTop:4}},[cur.source,cur.readMin?cur.readMin+' min':''].filter(Boolean).join(' · ')),
      h('div',{style:{height:4,background:T.hair,borderRadius:3,marginTop:18,overflow:'hidden'}},
        h('div',{style:{height:'100%',width:pct+'%',background:T.accent,borderRadius:3,transition:'width 300ms'}})),
      h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:11.5,color:T.sub,marginTop:6}},
        h('span',null,'Sentence '+Math.min(ui.si+1,ui.total)+' of '+ui.total),
        h('span',null,pct+'%')),
      h('div',{style:{display:'flex',alignItems:'center',justifyContent:'center',gap:18,marginTop:22}},
        h('button',{onClick:()=>onJumpArticle(-1),disabled:ui.qi===0,className:'act90',style:Object.assign({},iconBtnS,{color:T.fg,opacity:ui.qi===0?.3:1})},Icons.skipB(24)),
        h('button',{onClick:()=>onSkipSent(-1),className:'act90',style:Object.assign({},iconBtnS,{color:T.fg})},Icons.back(22)),
        h('button',{onClick:onToggle,className:'act95',style:{width:66,height:66,borderRadius:'50%',background:T.fg,color:T.bg,display:'flex',alignItems:'center',justifyContent:'center',paddingLeft:ui.playing?0:4}},ui.playing?Icons.pause(28):Icons.play(28,true)),
        h('button',{onClick:()=>onSkipSent(1),className:'act90',style:Object.assign({},iconBtnS,{color:T.fg})},Icons.chevR(22)),
        h('button',{onClick:()=>onJumpArticle(1),disabled:ui.qi>=ui.queue.length-1,className:'act90',style:Object.assign({},iconBtnS,{color:T.fg,opacity:ui.qi>=ui.queue.length-1?.3:1})},Icons.skipF(24))),
      h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',marginTop:24,justifyContent:'safe center'}},
        RATES.map(r=>h('button',{key:r,onClick:()=>onRate(r),className:'act95 trc',style:{padding:'7px 13px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:settings.ttsRate===r?T.fg:T.card,color:settings.ttsRate===r?T.bg:T.meta,flexShrink:0}},r+'×'))),
      h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',marginTop:14,justifyContent:'safe center'}},
        [['','Default'],...INDIC_TTS_LANGS.map(([code,label])=>['lang:'+code,label])].map(([val,label])=>
          h('button',{key:val,onClick:()=>onVoice(val),className:'act95 trc',
            style:{padding:'6px 12px',borderRadius:skR(16),fontSize:12.5,fontWeight:600,flexShrink:0,
              background:(settings.ttsVoice||'')===(val)?T.fg:T.card,
              color:(settings.ttsVoice||'')===(val)?T.bg:T.meta}},label))),
      ui.queue.length>1?h('div',{style:{marginTop:20}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:6}},'Playlist'),
        ui.queue.map((id,i)=>{
          const qa=articles.find(x=>x.id===id);if(!qa)return null;
          return h('button',{key:id,onClick:()=>onJumpTo(i),className:'act98',style:{display:'flex',alignItems:'center',gap:12,width:'100%',padding:'11px 2px',textAlign:'left',borderBottom:'1px solid '+T.hair,color:i===ui.qi?T.accent:T.fg}},
            h('span',{style:{fontSize:12,color:T.sub,width:18,flexShrink:0}},String(i+1)),
            h('span',{style:{flex:1,fontSize:14.5,fontWeight:i===ui.qi?600:400,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},qa.title),
            i===ui.qi&&ui.playing?h('span',{style:{display:'flex',color:T.accent}},Icons.headphones(16)):null);
        })):null
    ));
}

/* ============================== speed reader ============================== */
function speedDelay(word,wpm){
  let m=1;
  if(word.length>9)m*=1.35;
  if(/[,;:—–]$/.test(word))m*=1.7;
  else if(/[.!?…][""')\]]*$/.test(word))m*=2.3;
  return(60000/wpm)*m;
}
function SpeedReader({a,T,S,onClose,onFinish,saveWpm}){
  const words=useMemo(()=>a.text.split(/\s+/).filter(Boolean),[a.id]);
  const [idx,setIdx]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [wpm,setWpm]=useState(S.wpm||380);
  const idxRef=useRef(0),playRef=useRef(false),tRef=useRef(null),wpmRef=useRef(wpm);
  wpmRef.current=wpm;
  const stop=()=>{playRef.current=false;setPlaying(false);if(tRef.current)clearTimeout(tRef.current)};
  const step=()=>{
    if(!playRef.current)return;
    const i=idxRef.current;
    if(i>=words.length-1){stop();onFinish();return}
    idxRef.current=i+1;setIdx(i+1);
    tRef.current=setTimeout(step,speedDelay(words[i+1],wpmRef.current));
  };
  const play=()=>{
    if(idxRef.current>=words.length-1){idxRef.current=0;setIdx(0)}
    playRef.current=true;setPlaying(true);
    tRef.current=setTimeout(step,speedDelay(words[idxRef.current],wpmRef.current));
  };
  const toggle=()=>{playing?stop():play()};
  const skip=d=>{const wasPlaying=playRef.current;stop();const n=clamp(idxRef.current+d,0,words.length-1);idxRef.current=n;setIdx(n);if(wasPlaying)play()};
  useEffect(()=>()=>{if(tRef.current)clearTimeout(tRef.current)},[]);
  const word=words[idx]||'';
  const o=orpIndex(word);
  const minLeft=Math.max(0,Math.round((words.length-idx)/wpm));
  const fsz=word.length>16?26:34;
  return h('div',{className:'fdin',style:{position:'fixed',inset:0,zIndex:85,background:T.bg,color:T.fg,display:'flex',flexDirection:'column'}},
    h('div',{style:{display:'flex',alignItems:'center',padding:'calc(8px + '+SAFE_T+') 8px 0'}},
      h('button',{onClick:()=>{stop();onClose()},className:'act90',style:Object.assign({},iconBtnS,{color:T.fg})},Icons.x(22)),
      h('div',{style:{flex:1,textAlign:'center',fontSize:13.5,color:T.meta,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',padding:'0 6px'}},a.title),
      h('div',{style:{width:42,textAlign:'center',fontSize:12.5,color:T.sub,flexShrink:0}},Math.round((idx/Math.max(1,words.length-1))*100)+'%')),
    h('div',{onClick:toggle,style:{flex:1,display:'flex',flexDirection:'column',justifyContent:'center',cursor:'pointer',padding:'0 14px'}},
      h('div',{style:{borderTop:'1px solid '+T.hair,position:'relative',height:0,marginBottom:28}},
        h('div',{style:{position:'absolute',left:'50%',top:-1,width:2,height:10,background:'#d0342c',transform:'translateX(-50%)'}})),
      h('div',{style:{display:'flex',alignItems:'baseline',fontFamily:fontCss(S.font),fontSize:fsz,fontWeight:500,minHeight:48}},
        h('span',{style:{flex:1,textAlign:'right',whiteSpace:'pre'}},word.slice(0,o)),
        h('span',{style:{color:'#d0342c',whiteSpace:'pre'}},word[o]||''),
        h('span',{style:{flex:1,textAlign:'left',whiteSpace:'pre'}},word.slice(o+1))),
      h('div',{style:{borderTop:'1px solid '+T.hair,position:'relative',height:0,marginTop:28}},
        h('div',{style:{position:'absolute',left:'50%',top:-9,width:2,height:10,background:'#d0342c',transform:'translateX(-50%)'}})),
      !playing?h('div',{style:{textAlign:'center',fontSize:12.5,color:T.sub,marginTop:30}},idx>=words.length-1&&idx>0?'Finished — tap to restart':'Tap to '+(idx>0?'resume':'start')):null),
    h('div',{style:{padding:'0 22px calc(20px + '+SAFE_B+')'}},
      h('div',{style:{height:3,background:T.hair,borderRadius:2,overflow:'hidden',marginBottom:18}},
        h('div',{style:{height:'100%',width:((idx/Math.max(1,words.length-1))*100)+'%',background:T.accent}})),
      h('div',{style:{display:'flex',alignItems:'center',justifyContent:'center',gap:26,marginBottom:18}},
        h('button',{onClick:()=>skip(-10),className:'act90',style:{color:T.meta,fontSize:13,fontWeight:600,padding:10}},'−10'),
        h('button',{onClick:toggle,className:'act95',style:{width:62,height:62,borderRadius:'50%',background:T.fg,color:T.bg,display:'flex',alignItems:'center',justifyContent:'center',paddingLeft:playing?0:4}},playing?Icons.pause(26):Icons.play(26,true)),
        h('button',{onClick:()=>skip(10),className:'act90',style:{color:T.meta,fontSize:13,fontWeight:600,padding:10}},'+10')),
      h('div',{style:{display:'flex',alignItems:'center',gap:14}},
        h('input',{type:'range',min:150,max:700,step:10,value:wpm,onChange:e=>{const v=+e.target.value;setWpm(v);saveWpm(v)},style:{flex:1,accentColor:T.accent}}),
        h('div',{style:{fontSize:12.5,color:T.meta,width:104,textAlign:'right',flexShrink:0}},wpm+' wpm · ~'+minLeft+' min')))
  );
}

/* ============================== daily brief view ============================== */
function HeadlinesConfig({T,initCats,initSrcs,onSave,onClose}){
  const [tab,setTab]=useState('cats');
  const [cats,setCats]=useState(initCats);
  const [srcs,setSrcs]=useState(initSrcs);
  const [newLabel,setNewLabel]=useState('');
  const [newQuery,setNewQuery]=useState('');
  const [newDomain,setNewDomain]=useState('');
  const [newSrcLabel,setNewSrcLabel]=useState('');
  const [newEpaper,setNewEpaper]=useState('');
  const toggleCat=id=>setCats(cs=>cs.map(c=>c.id===id?{...c,enabled:!c.enabled}:c));
  const deleteCat=id=>setCats(cs=>cs.filter(c=>c.id!==id));
  const addCat=()=>{const nm=newLabel.trim();if(!nm)return;setCats(cs=>cs.concat([{id:'custom_'+uid(),label:nm,enabled:true,custom:true,query:newQuery.trim()||nm}]));setNewLabel('');setNewQuery('')};
  const toggleSrc=d=>setSrcs(ss=>ss.map(s=>s.domain===d?{...s,enabled:!s.enabled}:s));
  const deleteSrc=d=>setSrcs(ss=>ss.filter(s=>s.domain!==d));
  const addSrc=()=>{const raw=newDomain.trim().replace(/^https?:\/\//,'').replace(/\/.*$/,'').toLowerCase();if(!raw)return;const l=newSrcLabel.trim()||raw;if(srcs.find(s=>s.domain===raw))return;const ep=newEpaper.trim()||null;setSrcs(ss=>ss.concat([{domain:raw,label:l,enabled:true,custom:true,epaper:ep}]));setNewDomain('');setNewSrcLabel('');setNewEpaper('')};
  const save=()=>{onSave({headlinesCategories:cats,headlinesSources:srcs});onClose()};
  const tabBtn=(label,key)=>h('button',{onClick:()=>setTab(key),className:'act95',style:{flex:1,padding:'9px',borderRadius:skR(11),fontSize:14,fontWeight:600,border:'none',background:tab===key?T.fg:T.card,color:tab===key?T.bg:T.sub}},label);
  const toggle=(on,onClick)=>h('button',{onClick,className:'act90',style:{width:44,height:26,borderRadius:skR(13),background:on?T.accent:T.hair,position:'relative',flexShrink:0,padding:0,display:'flex',alignItems:'center',transition:'background .2s'}},
    h('div',{style:{width:20,height:20,borderRadius:skR(10),background:'#fff',position:'absolute',left:on?20:3,transition:'left .2s',boxShadow:'0 1px 3px rgba(0,0,0,.25)'}}));
  const inp=(val,set,ph,opts)=>h('input',Object.assign({value:val,onChange:e=>set(e.target.value),placeholder:ph,style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'10px 12px',fontSize:14.5,marginBottom:8,boxSizing:'border-box'}},opts||{}));
  return h(Sheet,{T,title:'Customise Headlines',maxH:'94%',onClose},
    h('div',{style:{display:'flex',gap:8,padding:'0 16px 10px'}},tabBtn('Categories','cats'),tabBtn('Sources','srcs')),
    tab==='cats'?h('div',null,
      h('div',{style:{padding:'0 16px 8px',fontSize:12.5,color:T.sub,lineHeight:1.5}},'Toggle categories or add custom ones (e.g. "Cricket", "Politics").'),
      cats.map(c=>h('div',{key:c.id,style:{display:'flex',alignItems:'center',gap:12,padding:'13px 16px',borderBottom:'1px solid '+T.hair}},
        h('div',{style:{flex:1}},
          h('div',{style:{fontSize:15,color:T.fg}},c.label),
          c.custom&&c.query&&c.query!==c.label?h('div',{style:{fontSize:11.5,color:T.sub,marginTop:1}},c.query):null),
        c.custom?h('button',{onClick:()=>deleteCat(c.id),className:'act90',style:{display:'flex',color:T.danger,padding:4,marginRight:2}},Icons.trash(17)):null,
        toggle(c.enabled,()=>toggleCat(c.id)))),
      h('div',{style:{padding:'14px 16px',borderTop:'1px solid '+T.hair}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:T.sub,marginBottom:8}},'Add category'),
        inp(newLabel,setNewLabel,'Name  (e.g. Cricket)'),
        inp(newQuery,setNewQuery,'Search query — optional, defaults to name'),
        h('button',{onClick:addCat,disabled:!newLabel.trim(),className:'act96',style:{width:'100%',padding:'11px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:600,opacity:newLabel.trim()?1:0.4}},'Add category')))
    :h('div',null,
      h('div',{style:{padding:'0 16px 8px',fontSize:12.5,color:T.sub,lineHeight:1.5}},'Select news channels to filter by. When none are on, all sources are shown.'),
      srcs.map(s=>h('div',{key:s.domain,style:{display:'flex',alignItems:'center',gap:12,padding:'13px 16px',borderBottom:'1px solid '+T.hair}},
        h('div',{style:{flex:1}},
          h('div',{style:{fontSize:15,color:T.fg}},s.label),
          h('div',{style:{display:'flex',alignItems:'center',gap:6,marginTop:2,flexWrap:'wrap'}},
            h('a',{href:'https://'+s.domain,target:'_blank',rel:'noopener noreferrer',style:{display:'flex',alignItems:'center',gap:2,color:T.sub,fontSize:11.5,textDecoration:'none'},onClick:e=>e.stopPropagation()},
              s.domain,Icons.external(11)),
            s.epaper?h('a',{href:s.epaper,target:'_blank',rel:'noopener noreferrer',style:{display:'flex',alignItems:'center',gap:2,color:T.accent,fontSize:11.5,fontWeight:500,textDecoration:'none'},onClick:e=>e.stopPropagation()},
              'ePaper',Icons.external(11)):h('span',{style:{display:'flex',alignItems:'center',gap:2,color:T.sub,fontSize:11.5,opacity:.6}},'No ePaper'))),
        s.custom?h('button',{onClick:()=>deleteSrc(s.domain),className:'act90',style:{display:'flex',color:T.danger,padding:4,marginRight:2}},Icons.trash(17)):null,
        toggle(s.enabled,()=>toggleSrc(s.domain)))),
      h('div',{style:{padding:'14px 16px',borderTop:'1px solid '+T.hair}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:T.sub,marginBottom:8}},'Add source'),
        inp(newDomain,setNewDomain,'Domain  (e.g. theprint.in)',{inputMode:'url',autoCapitalize:'none',autoCorrect:'off'}),
        inp(newSrcLabel,setNewSrcLabel,'Display name  (e.g. The Print)'),
        inp(newEpaper,setNewEpaper,'ePaper URL  (optional)',{inputMode:'url',autoCapitalize:'none',autoCorrect:'off'}),
        h('button',{onClick:addSrc,disabled:!newDomain.trim(),className:'act96',style:{width:'100%',padding:'11px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:600,opacity:newDomain.trim()?1:0.4}},'Add source'))),
    h('div',{style:{padding:'16px',flexShrink:0}},
      h('button',{onClick:save,className:'act96',style:{width:'100%',padding:'13px',borderRadius:skR(12),background:T.accent,color:T.onAccent,fontSize:15,fontWeight:600}},'Save changes')));
}
/* stable key + colour-coded round avatar for a publisher/source name */
const srcKey=s=>String(s||'').trim().toLowerCase();
const SRC_COLORS=['#c0392b','#2980b9','#27ae60','#8e44ad','#d35400','#16a085','#2c3e50','#c2185b','#00838f','#6d4c41'];
function srcColor(name){const s=srcKey(name);let n=0;for(let i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))>>>0;return SRC_COLORS[n%SRC_COLORS.length]}
// canonical section order for grouping the brief; "Top Stories" is the catch-all
const BRIEF_SECTIONS=['Top Stories','World','Business','Technology','Sport','Entertainment','Health'];
const SECTION_TESTS=[
  ['Sport',/\b(cricket|ipl|odi|t20|football|fifa|olympics?|tennis|badminton|hockey|kabaddi|sports?|match|wickets?|innings|world cup|premier league)\b/],
  ['Business',/\b(business|market|sensex|nifty|stocks?|shares?|economy|gdp|rupee|rbi|inflation|startup|ipo|earnings|revenue|tariff|invest)\b/],
  ['Technology',/\b(tech|technology|artificial intelligence|smartphone|software|gadget|chip|semiconductor|internet|crypto|iphone|android|app launch)\b/],
  ['Entertainment',/\b(bollywood|hollywood|film|movie|actor|actress|box office|celebrity|ott|web series|trailer|singer|concert)\b/],
  ['Health',/\b(health|covid|virus|hospital|vaccine|disease|medical|doctor|outbreak|dengue)\b/],
  ['World',/\b(world|global|us |u\.s\.|china|russia|ukraine|israel|gaza|pakistan|europe|united nations|trump|putin|nato|foreign)\b/],
];
// classify a headline into one of BRIEF_SECTIONS using its <category> tag, then title keywords
function briefSection(it){
  const hay=((it.category||'')+' '+(it.title||'')).toLowerCase();
  for(const[name,re]of SECTION_TESTS)if(re.test(hay))return name;
  return 'Top Stories';
}
// resolve a publisher name (as it appears in a headline) to its domain, so we can pull a favicon
function srcDomain(name){
  const k=srcKey(name);if(!k)return'';
  const hit=PRESET_SOURCES.find(p=>srcKey(p.label)===k||p.domain.split('.')[0]===k.replace(/\s+/g,''));
  return hit?hit.domain:'';
}
// round avatar: real favicon when we can resolve the publisher, colour-initial fallback otherwise
function SrcAvatar({name,size,domain}){
  const s=size||34;
  const [failed,setFailed]=useState(false);
  const d=domain||srcDomain(name);
  const initial=h('span',{style:{width:s,height:s,borderRadius:'50%',flexShrink:0,background:srcColor(name),color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:WORDMARK,fontSize:s*0.46,fontWeight:600}},(String(name||'N').trim()[0]||'N').toUpperCase());
  if(!d||failed)return initial;
  return h('span',{style:{width:s,height:s,borderRadius:'50%',flexShrink:0,background:'#fff',display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',boxShadow:'inset 0 0 0 1px rgba(0,0,0,.06)'}},
    h('img',{src:faviconUrl(d),alt:'',width:Math.round(s*0.62),height:Math.round(s*0.62),loading:'lazy',style:{display:'block'},onError:()=>setFailed(true)}));
}
/* one headline row — colour avatar, source + time, title, and a thumbnail when the feed carries one;
   long-press to star/mute the source */
function BriefStoryRow({T,it,busy,dim,starred,onOpen,onLongPress}){
  const lp=useLongPress(onLongPress);
  const [imgOk,setImgOk]=useState(true);
  const showThumb=!!it.image&&imgOk;
  return h('div',{style:{padding:'5px 12px'}},
    h('button',Object.assign({onClick:onOpen},lp,{className:'act98',
      style:{display:'flex',gap:12,width:'100%',textAlign:'left',padding:'14px 14px 13px',borderRadius:skR(13),border:'1px solid '+T.hair,background:T.card,boxShadow:'0 1px 3px rgba(0,0,0,.05)',color:T.fg,alignItems:'flex-start',opacity:dim?0.5:1}}),
      h(SrcAvatar,{name:it.source,size:34}),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{display:'flex',alignItems:'center',gap:6,marginBottom:4,fontSize:11.5,color:T.sub,overflow:'hidden'}},
          it.source?h('span',{style:{fontWeight:600,color:T.meta,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:'58%'}},it.source):null,
          starred?h('span',{style:{color:'#e2a600',display:'flex',flexShrink:0}},Icons.star(11,true)):null,
          it.source&&it.publishedAt?h('span',null,'·'):null,
          it.publishedAt?h('span',{style:{flexShrink:0,color:T.accent,fontWeight:600}},timeAgo(it.publishedAt)):null),
        h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:16.5,fontWeight:600,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},it.title)),
      showThumb
        ?h('div',{style:{position:'relative',flexShrink:0,width:66,height:66}},
            h('img',{src:it.image,alt:'',loading:'lazy',onError:()=>setImgOk(false),
              style:{width:66,height:66,borderRadius:skR(10),objectFit:'cover',background:T.hair,display:'block'}}),
            busy?h('div',{style:{position:'absolute',inset:0,borderRadius:skR(10),background:'rgba(0,0,0,.45)',display:'flex',alignItems:'center',justifyContent:'center'}},h(Spinner,{T,size:18})):null)
        :h('div',{style:{flexShrink:0,width:22,display:'flex',justifyContent:'center',paddingTop:8,color:T.sub}},
            busy?h(Spinner,{T,size:17}):Icons.download(18))));
}
function BriefChips({T,options,selected,onSelect}){
  return h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',padding:'2px 16px 10px',flexShrink:0}},
    options.map(o=>{
      const active=o.id===selected;
      return h('button',{key:o.id||'_top',onClick:()=>onSelect(o.id),className:'act95 trc',
        style:{flexShrink:0,padding:'7px 14px',borderRadius:skR(18),fontSize:13.5,fontWeight:active?600:500,whiteSpace:'nowrap',
          background:active?T.fg:T.card,color:active?T.bg:T.fg,border:'1px solid '+(active?T.fg:T.hair)}},
        (o.flag?o.flag+' ':'')+o.label);
    }));
}
function DailyBrief({T,regionId,onConfig,onOpenItem,showRegion=true,headlinesCategories,headlinesSources,starred,muted,onOpenUrl}){
  const [items,setItems]=useState(null);
  const [err,setErr]=useState('');
  const [busyUrl,setBusyUrl]=useState('');
  const [configOpen,setConfigOpen]=useState(false);
  const [srcAction,setSrcAction]=useState(null); // source name for the star/mute sheet
  const [briefTab,setBriefTab]=useState('stories');
  const starList=starred||[],muteList=muted||[];
  const sset=new Set(starList.map(srcKey)),mset=new Set(muteList.map(srcKey));
  const toggleStar=name=>{const k=srcKey(name);onConfig({briefStarred:sset.has(k)?starList.filter(x=>srcKey(x)!==k):starList.concat([name])})};
  const toggleMute=name=>{const k=srcKey(name);onConfig({briefMuted:mset.has(k)?muteList.filter(x=>srcKey(x)!==k):muteList.concat([name])})};
  const reqRef=useRef(0);
  const allCats=headlinesCategories||BRIEF_CATEGORIES.map(c=>({...c,enabled:true,custom:false,query:''}));
  // saved source lists can predate fields (like epaper) later added to PRESET_SOURCES —
  // backfill those from the current master list without touching the user's own choices.
  const allSrcs=(headlinesSources||PRESET_SOURCES.map(s=>({...s,enabled:false,custom:false}))).map(s=>{
    const m=PRESET_SOURCES.find(p=>p.domain===s.domain);
    return m?{...s,rss:s.rss!=null?s.rss:m.rss,epaper:s.epaper!=null?s.epaper:m.epaper}:s;
  });
  const enabledSrcs=allSrcs.filter(s=>s.enabled);
  const load=useCallback(force=>{
    const id=++reqRef.current;
    setErr('');
    // cached headlines show instantly; the network refresh happens behind them
    const c=readBriefCache(regionId,headlinesSources);
    setItems(c?c.items:null);
    if(c&&Date.now()-c.at<BRIEF_TTL&&!force)return;
    fetchBrief(regionId,'',headlinesSources,null)
      .then(r=>{writeBriefCache(regionId,headlinesSources,r);if(id===reqRef.current)setItems(r)})
      .catch(e=>{if(id===reqRef.current&&!c){setErr((e&&e.message)||'Could not load the brief');setItems([])}});
  },[regionId,headlinesSources]);
  useEffect(()=>{load(false)},[load]);
  const region=briefRegion(regionId);
  const open=async it=>{if(busyUrl)return;setBusyUrl(it.url);try{await onOpenItem(it)}finally{setBusyUrl('')}};
  const openUrl=url=>{if(onOpenUrl)onOpenUrl(url)};
  let newsBody;
  if(items===null){
    newsBody=h('div',{style:{display:'flex',flexDirection:'column',alignItems:'center',gap:12,padding:'70px 40px',color:T.meta}},
      h(Spinner,{T,size:24}),
      h('div',{style:{fontSize:14}},'Gathering today\'s '+region.label+' headlines…'));
  }else if(err){
    newsBody=h('div',{style:{padding:'60px 40px',textAlign:'center',color:T.sub}},
      h('div',{style:{display:'flex',justifyContent:'center',marginBottom:14,opacity:.5}},Icons.newspaper(40)),
      h('div',{style:{fontSize:16.5,fontWeight:600,color:T.meta,marginBottom:6}},'Couldn\'t load the brief'),
      h('div',{style:{fontSize:13.5,lineHeight:1.5,marginBottom:18}},err+'. Check your connection and try again.'),
      h('button',{onClick:load,className:'act95',style:{display:'inline-flex',alignItems:'center',gap:8,padding:'11px 22px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:600}},Icons.refresh(17),'Try again'));
  }else{
    // hide muted publishers, then bucket the rest into sections (starred sources get their own group up top)
    const visible=items.filter(it=>!mset.has(srcKey(it.source)));
    const starredItems=visible.filter(it=>sset.has(srcKey(it.source)));
    const rest=visible.filter(it=>!sset.has(srcKey(it.source)));
    const bucket={};rest.forEach(it=>{const s=briefSection(it);(bucket[s]=bucket[s]||[]).push(it)});
    const groups=[];
    if(starredItems.length)groups.push({key:'starred',label:'★ Starred',items:starredItems});
    BRIEF_SECTIONS.forEach(s=>{if(bucket[s]&&bucket[s].length)groups.push({key:s,label:s,items:bucket[s]})});
    const rowFor=(it,i)=>h(BriefStoryRow,{key:it.url+i,T,it,busy:busyUrl===it.url,dim:busyUrl&&busyUrl!==it.url,
      starred:sset.has(srcKey(it.source)),onOpen:()=>open(it),onLongPress:()=>it.source&&setSrcAction(it.source)});
    // one section header + its rows; a single "Top Stories" group renders headerless (nothing to disambiguate)
    const sectionHeader=label=>h('div',{style:{position:'sticky',top:0,zIndex:1,background:T.bar,...(window.InstaSkins?InstaSkins.frost(T):{}),padding:'12px 20px 6px',fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:label[0]==='★'?'#e2a600':T.sub}},label);
    const onlyTop=groups.length===1&&groups[0].key==='Top Stories';
    newsBody=visible.length?h('div',{style:{padding:'5px 0'}},
      groups.map(g=>h('div',{key:g.key},onlyTop?null:sectionHeader(g.label),g.items.map(rowFor))),
      h('div',{style:{padding:'16px 24px 8px',textAlign:'center',fontSize:11.5,color:T.sub,lineHeight:1.5}},
        'Tap a story to save it · long-press to star ★ or mute a source.'))
    :h('div',{style:{padding:'54px 40px',textAlign:'center',color:T.sub}},
      h('div',{style:{display:'flex',justifyContent:'center',marginBottom:12,opacity:.5}},Icons.newspaper(38)),
      h('div',{style:{fontSize:15.5,fontWeight:600,color:T.meta,marginBottom:6}},'Everything here is muted'),
      h('div',{style:{fontSize:13,lineHeight:1.5}},'Long-press a story and un-mute its source to see headlines again.'));
  }
  const sourcesBody=enabledSrcs.length===0
    ?h('div',{style:{padding:'60px 40px',textAlign:'center',color:T.sub}},
        h('div',{style:{display:'flex',justifyContent:'center',marginBottom:14,opacity:.5}},Icons.newspaper(40)),
        h('div',{style:{fontSize:16,fontWeight:600,color:T.meta,marginBottom:6}},'No sources selected'),
        h('div',{style:{fontSize:13.5,lineHeight:1.5}},'Tap the settings icon above to choose your preferred news sources.'))
    :h('div',null,
        h('div',{style:{padding:'10px 16px 4px',fontSize:11.5,color:T.sub}},enabledSrcs.length+' source'+(enabledSrcs.length===1?'':'s')+' · tap a name to open its site'),
        enabledSrcs.map(s=>h('div',{key:s.domain,style:{display:'flex',alignItems:'center',gap:12,padding:'13px 16px',borderBottom:'1px solid '+T.hair}},
          h(SrcAvatar,{name:s.label,domain:s.domain,size:38}),
          h('button',{onClick:()=>openUrl('https://'+s.domain),className:'act98',style:{flex:1,minWidth:0,textAlign:'left',background:'none',border:'none',padding:0,color:T.fg}},
            h('div',{style:{fontSize:15.5,fontWeight:600,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},s.label),
            h('div',{style:{fontSize:12,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},s.domain)),
          h('button',{onClick:()=>openUrl('https://'+s.domain),'aria-label':'Open website',title:'Website',className:'act90',
            style:{display:'inline-flex',alignItems:'center',justifyContent:'center',width:34,height:34,borderRadius:skR(9),background:T.card,color:T.meta,flexShrink:0}},Icons.globe(16)),
          s.epaper?h('button',{onClick:()=>openUrl(s.epaper),className:'act95',
            style:{display:'inline-flex',alignItems:'center',gap:4,padding:'7px 11px',borderRadius:skR(9),background:T.card,color:T.accent,fontSize:12.5,fontWeight:600,flexShrink:0}},
            Icons.external(13),'ePaper'):null)));
  const tabBar=h('div',{style:{display:'flex',borderBottom:'1px solid '+T.hair}},
    [['Top Stories','stories'],['Sources','sources']].map(([label,key])=>{
      const active=briefTab===key;
      return h('button',{key,onClick:()=>setBriefTab(key),className:'act95',
        style:{flex:1,padding:'11px 8px',fontSize:14,fontWeight:active?600:500,
          color:active?T.accent:T.sub,background:'none',border:'none',
          borderBottom:'2px solid '+(active?T.accent:'transparent'),
          marginBottom:-1,transition:'color .15s,border-color .15s'}},label);
    }));
  return h('div',null,
    h(BriefStories,{T,S:{briefRegion:regionId},sources:headlinesSources||null,onRead:onOpenItem}),
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'2px 16px 8px',flexShrink:0}},
      showRegion?h('div',{style:{flex:1,fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},'Region'):h('div',{style:{flex:1}}),
      h('button',{onClick:()=>setConfigOpen(true),className:'act90 trt',style:Object.assign({},iconBtnS,{width:34,height:34,color:T.fg}),title:'Customise'},Icons.gear(18)),
      h('button',{onClick:()=>load(true),disabled:items===null,className:'act90 trt',style:Object.assign({},iconBtnS,{width:34,height:34,color:T.fg,opacity:items===null?0.4:1}),title:'Refresh'},Icons.refresh(18))),
    showRegion?h(BriefChips,{T,options:BRIEF_REGIONS,selected:regionId,onSelect:id=>onConfig({briefRegion:id})}):null,
    tabBar,
    h('div',null,briefTab==='stories'?newsBody:sourcesBody),
    configOpen?h(HeadlinesConfig,{T,initCats:allCats,initSrcs:allSrcs,onSave:onConfig,onClose:()=>setConfigOpen(false)}):null,
    srcAction?(()=>{const isStar=sset.has(srcKey(srcAction)),isMuted=mset.has(srcKey(srcAction));
      return h(Sheet,{T,onClose:()=>setSrcAction(null)},
        h('div',{style:{display:'flex',alignItems:'center',gap:12,padding:'4px 20px 14px',borderBottom:'1px solid '+T.hair}},
          h(SrcAvatar,{name:srcAction,size:38}),
          h('div',{style:{fontSize:16.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},srcAction)),
        h(ARow,{T,icon:Icons.star(21,isStar),label:isStar?'Unstar this source':'Star this source',
          sub:isStar?'Starred sources float to the top':'Float this source’s stories to the top',
          onClick:()=>{toggleStar(srcAction);setSrcAction(null)}}),
        h(ARow,{T,icon:Icons.mute(21),label:isMuted?'Un-mute this source':'Mute this source',danger:!isMuted,
          sub:isMuted?'Its stories are hidden right now':'Hide this source’s stories from the brief',
          onClick:()=>{toggleMute(srcAction);setSrcAction(null)}}));
    })():null);
}

/* ============================== story circles (WhatsApp Status-style headlines) ============================== */
function StoryViewer({T,items,index,onIndex,onClose,onRead}){
  const [busy,setBusy]=useState(false);
  const it=items[index];
  const next=()=>{index<items.length-1?onIndex(index+1):onClose()};
  const prev=()=>{if(index>0)onIndex(index-1)};
  useEffect(()=>{ // auto-advance like a status story
    if(busy)return;
    const t=setTimeout(next,8000);
    return()=>clearTimeout(t);
  },[index,busy]);
  const read=async()=>{
    if(busy)return;
    setBusy(true);
    try{await onRead(it)}finally{setBusy(false);onClose()}
  };
  if(!it)return null;
  return h('div',{className:'fdin',style:{position:'fixed',inset:0,zIndex:80,background:'linear-gradient(165deg,#232a38 0%,#12141c 70%,#0c0d12 100%)',color:'#f4f4f6',display:'flex',flexDirection:'column',fontFamily:UIF}},
    h('div',{style:{display:'flex',gap:4,padding:'calc(10px + '+SAFE_T+') 12px 0',flexShrink:0}},
      items.map((_,i)=>h('div',{key:i,style:{flex:1,height:2.5,borderRadius:2,background:i<index?'#f4f4f6':i===index?'rgba(244,244,246,.85)':'rgba(244,244,246,.28)'}}))),
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'12px 10px 0',flexShrink:0}},
      h('button',{onClick:onClose,'aria-label':'Back',className:'act90',style:Object.assign({},iconBtnS,{color:'#f4f4f6'})},Icons.back(24)),
      h('div',{style:{width:34,height:34,borderRadius:'50%',background:'rgba(255,255,255,.14)',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:WORDMARK,fontSize:16,flexShrink:0}},(it.source||'N')[0].toUpperCase()),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:13.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},it.source||'Headlines'),
        it.publishedAt?h('div',{style:{fontSize:11.5,color:'rgba(244,244,246,.6)'}},timeAgo(it.publishedAt)):null),
      h('button',{onClick:onClose,'aria-label':'Close',className:'act90',style:Object.assign({},iconBtnS,{color:'#f4f4f6'})},Icons.x(22))),
    h('div',{style:{flex:1,position:'relative',display:'flex',alignItems:'center',padding:'0 28px'}},
      h('div',{onClick:prev,style:{position:'absolute',left:0,top:0,bottom:0,width:'33%'}}),
      h('div',{onClick:next,style:{position:'absolute',right:0,top:0,bottom:0,width:'33%'}}),
      h('div',{style:{width:'100%',pointerEvents:'none'}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.08em',textTransform:'uppercase',color:'rgba(244,244,246,.55)',marginBottom:14}},'Story '+(index+1)+' of '+items.length),
        h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:26,fontWeight:600,lineHeight:1.32}},it.title))),
    h('div',{style:{padding:'0 22px calc(26px + '+SAFE_B+')',flexShrink:0}},
      h('button',{onClick:read,disabled:busy,className:'act95',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:9,width:'100%',padding:'15px',borderRadius:skR(13),background:'#f4f4f6',color:'#16181f',fontSize:15.5,fontWeight:650}},
        busy?h(Spinner,{T:THEMES.light,size:17}):Icons.download(18),busy?'Saving story…':'Save & read offline'),
      h('div',{style:{textAlign:'center',fontSize:11.5,color:'rgba(244,244,246,.5)',marginTop:12}},'Tap right for the next story · left to go back')));
}

function BriefStories({T,S,sources,onRead}){
  const [items,setItems]=useState(null); // null = loading
  const [open,setOpen]=useState(-1);
  const [seen,setSeen]=useState(()=>{try{return JSON.parse(localStorage.getItem('brief_seen_v1')||'[]')}catch(e){return[]}});
  useEffect(()=>{
    let alive=true;
    setItems(null);
    loadBriefCached(S.briefRegion||'IN',sources)
      .then(r=>{if(alive)setItems(r.slice(0,14))})
      .catch(()=>{if(alive)setItems([])});
    return()=>{alive=false};
  },[S.briefRegion,sources]);
  const markSeen=it=>{
    if(!it||seen.includes(it.url))return;
    const ns=[...seen,it.url].slice(-300);
    setSeen(ns);
    try{localStorage.setItem('brief_seen_v1',JSON.stringify(ns))}catch(e){}
  };
  useEffect(()=>{if(open>=0&&items)markSeen(items[open])},[open,items]);
  if(items&&!items.length)return null; // offline with no cache — hide the row quietly
  const circle=(it,i)=>{
    const unseen=!seen.includes(it.url);
    const dom=srcDomain(it.source);
    return h('button',{key:it.url+i,onClick:()=>setOpen(i),className:'act95',style:{width:66,flexShrink:0,display:'flex',flexDirection:'column',alignItems:'center',gap:5}},
      h('div',{style:{width:62,height:62,borderRadius:'50%',padding:2.5,background:unseen?'conic-gradient(from 210deg,'+T.accent+',#3f9d63,#e8c547,'+T.accent+')':T.hair}},
        h('div',{style:{position:'relative',width:'100%',height:'100%',borderRadius:'50%',background:srcColor(it.source),border:'2.5px solid '+T.bg,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:WORDMARK,fontSize:21,color:'#fff',overflow:'hidden'}},
          (it.source||'N')[0].toUpperCase(),
          dom?h('img',{src:faviconUrl(dom),alt:'',loading:'lazy',style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',background:'#fff'},onError:e=>{e.target.style.display='none'}}):null)),
      h('div',{style:{fontSize:10.5,color:unseen?T.meta:T.sub,fontWeight:unseen?600:400,maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},it.source||'News'));
  };
  return h('div',{style:{borderBottom:'1px solid '+T.hair,paddingBottom:4}},
    h('div',{style:{display:'flex',alignItems:'center',padding:'8px 16px 8px',fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},
      h('span',{style:{flex:1}},'Today’s stories')),
    h('div',{className:'sx',style:{display:'flex',gap:12,overflowX:'auto',padding:'0 16px 8px'}},
      items===null
        ?[0,1,2,3,4,5].map(i=>h('div',{key:i,style:{width:66,flexShrink:0,display:'flex',flexDirection:'column',alignItems:'center',gap:5}},
            h('div',{style:{width:62,height:62,borderRadius:'50%',background:T.card}}),
            h('div',{style:{width:44,height:8,borderRadius:4,background:T.card}})))
        :items.map(circle)),
    open>=0&&items?h(StoryViewer,{T,items,index:open,onIndex:setOpen,onClose:()=>setOpen(-1),onRead}):null);
}

/* ============================== blogs view ============================== */
/* Add / edit / reorder saved blogs; feed autodiscovery runs on save. */
/* one blog's row — favicon-less rss icon, name, "N new" badge, expand to preview posts */
function BlogFeedRow({T,f,entries,loading,newCount,collapsed,onToggleCollapse,onOpen,onVisitSite,onEntry,onLongPress,busyUrl}){
  const lp=useLongPress(onLongPress);
  if(!f.feedUrl){
    return h('div',Object.assign({},lp,{style:{display:'flex',gap:10,padding:'11px 4px',alignItems:'center'}}),
      h('div',{onClick:onOpen,style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:11,cursor:'pointer'}},
        h('span',{style:{width:32,height:32,borderRadius:skR(9),background:T.card,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',flexShrink:0}},
          h('img',{src:faviconUrl(f.site),alt:'',style:{width:19,height:19},onError:e=>{e.target.style.opacity=0}})),
        h('div',{style:{minWidth:0}},
          h('div',{style:{fontSize:14.5,fontWeight:500,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},f.name),
          h('div',{style:{fontSize:11.5,color:T.danger,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},'No feed — opens in browser'))),
      h('span',{onClick:onOpen,style:{color:T.sub,display:'flex',cursor:'pointer',flexShrink:0}},Icons.external(17)));
  }
  const es=entries||[];
  const card=e=>{const busy=busyUrl===e.url;return h('button',{key:e.id||e.url,onClick:()=>onEntry(e),disabled:busy,className:'act98',
    style:{display:'flex',gap:8,width:'100%',textAlign:'left',background:T.card,borderRadius:skR(10),overflow:'hidden',alignItems:'flex-start',padding:'8px 10px',opacity:busyUrl&&!busy?0.5:1}},
    h('span',{style:{color:'#e8801f',marginTop:1,flexShrink:0,display:'flex'}},Icons.rss(13)),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{fontSize:12.5,color:T.fg,lineHeight:1.35,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},e.title||'Untitled'),
      e.publishedMs?h('div',{style:{fontSize:11,color:T.sub,marginTop:3}},fmtDateShort(e.publishedMs)):null),
    h('span',{style:{flexShrink:0,color:T.sub,display:'flex',paddingTop:2}},busy?h(Spinner,{T,size:14}):Icons.download(15)));};
  return h('div',Object.assign({},lp,{style:{display:'flex',gap:8,padding:'10px 4px',alignItems:'flex-start'}}),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{display:'flex',alignItems:'center',gap:6}},
        h('div',{onClick:onToggleCollapse,style:{display:'flex',alignItems:'center',gap:6,cursor:'pointer',flex:1,minWidth:0}},
          h('span',{style:{color:'#e8801f',display:'flex',flexShrink:0}},Icons.rss(15)),
          h('div',{style:{fontSize:14,fontWeight:600,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},f.name),
          loading?h(Spinner,{T,size:12}):(newCount?h('span',{style:{flexShrink:0,fontSize:9,fontWeight:700,color:'#fff',background:'#e8801f',borderRadius:skR(5),padding:'2px 6px'}},newCount+' new'):null)),
        onVisitSite?h('button',{onClick:onVisitSite,className:'act90','aria-label':'Visit site',title:'Visit site',style:{display:'flex',flexShrink:0,color:T.sub,padding:3}},Icons.globe(15)):null,
        h('button',{onClick:onToggleCollapse,className:'act90',style:{display:'flex',flexShrink:0,color:T.sub,padding:2,transform:collapsed?'none':'rotate(90deg)',transition:'transform 160ms'}},Icons.chevR(13))),
      collapsed?null:(es.length?h('div',{style:{marginTop:7,display:'flex',flexDirection:'column',gap:6}},es.slice(0,8).map(card))
        :h('div',{style:{marginTop:5,fontSize:12,color:T.sub}},loading?'Loading…':'No posts found yet.'))));
}

/* "Ask Claude about my blogs" — hand recent posts to the Claude app, no API key */
function BlogsClaudeSheet({T,feeds,blogFeeds,seen,onClose,toastFn}){
  const [modes,setModes]=useState({summarize:true,newsletter:false});
  const groupsData=useMemo(()=>feeds.filter(f=>f.feedUrl).map(f=>{
    const c=blogFeeds[f.id];const since=seen[f.id]||0;
    const entries=(c&&c.entries?c.entries:[]).filter(e=>e.url).slice().sort((a,b)=>b.publishedMs-a.publishedMs).slice(0,8)
      .map(e=>({...e,isNew:e.publishedMs>since,sourceName:f.name}));
    return{feed:f,entries};
  }).filter(g=>g.entries.length),[feeds,blogFeeds,seen]);
  const [sel,setSel]=useState(null);
  useEffect(()=>{if(sel===null){const s=new Set();groupsData.forEach(g=>g.entries.forEach(e=>{if(e.isNew)s.add(e.url)}));setSel(s)}},[]);// eslint-disable-line
  const selSet=sel||new Set();
  const toggleEntry=url=>setSel(prev=>{const s=new Set(prev||[]);s.has(url)?s.delete(url):s.add(url);return s});
  const toggleMode=k=>setModes(m=>({...m,[k]:!m[k]}));
  const newCount=groupsData.reduce((n,g)=>n+g.entries.filter(e=>e.isNew).length,0);
  const selectAllNew=()=>{const s=new Set();groupsData.forEach(g=>g.entries.forEach(e=>{if(e.isNew)s.add(e.url)}));setSel(s)};
  const modeRow=(key,label,sub)=>h('button',{key,onClick:()=>toggleMode(key),className:'act95',style:{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'9px 4px',textAlign:'left'}},
    h('span',{style:{display:'flex',flexShrink:0,color:modes[key]?T.accent:T.sub}},Icons.checkCircle(21,modes[key])),
    h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:14.5,color:T.fg,fontWeight:500}},label),h('div',{style:{fontSize:12,color:T.sub,marginTop:1}},sub)));
  const entryRow=e=>h('button',{key:e.url,onClick:()=>toggleEntry(e.url),className:'act95',style:{display:'flex',alignItems:'flex-start',gap:9,width:'100%',padding:'6px 4px',textAlign:'left'}},
    h('span',{style:{display:'flex',flexShrink:0,color:selSet.has(e.url)?T.accent:T.sub,marginTop:1}},Icons.checkCircle(18,selSet.has(e.url))),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{fontSize:13.5,color:T.fg,lineHeight:1.35}},e.title||'Untitled'),
      e.isNew?h('span',{style:{fontSize:10,fontWeight:700,color:T.accent,letterSpacing:'.03em'}},'NEW'):null));
  const anyMode=modes.summarize||modes.newsletter;
  const doAsk=()=>{
    const chosen=[];groupsData.forEach(g=>g.entries.forEach(e=>{if(selSet.has(e.url))chosen.push(e)}));
    if(!chosen.length){toastFn('Pick at least one item');return}
    const instrParts=[];
    if(modes.summarize)instrParts.push('Summarize the key points across everything below, grouped by theme, as concise bullets.');
    if(modes.newsletter)instrParts.push('Compile everything into a polished, ready-to-send newsletter — a short friendly intro, one section per topic with a couple of sentences each, and a closing line.');
    if(!instrParts.length){toastFn('Pick what '+chatName()+' should do');return}
    const lines=chosen.map((e,i)=>(i+1)+'. '+e.sourceName+' — '+(e.title||'Untitled')+'\n   '+e.url);
    const p=instrParts.join(' ')+'\n\n----- MY BLOGS — SELECTED ITEMS ('+chosen.length+') -----\n'+lines.join('\n');
    if(openInClaude(p,toastFn))onClose();
  };
  return h(Sheet,{T,title:'Ask '+chatName()+' about my blogs',onClose},
    h('div',{style:{padding:'0 20px calc(18px + '+SAFE_B+')'}},
      h('div',{style:{fontSize:13,color:T.meta,marginBottom:12,lineHeight:1.5}},'Send your ',h('strong',{style:{color:T.fg}},'Blogs'),' updates to the ',h('strong',{style:{color:T.fg}},''+chatName()+' app'),' — no API key.'),
      h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:2}},'What should '+chatName()+' do?'),
      modeRow('summarize','Summarize','Key points across everything selected'),
      modeRow('newsletter','Newsletter','Compile into a ready-to-send newsletter'),
      groupsData.length?h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',margin:'18px 0 4px'}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},'Items · '+selSet.size+' selected'),
        h('div',{style:{display:'flex',gap:14}},
          h('button',{onClick:selectAllNew,style:{fontSize:12.5,color:T.accent,fontWeight:600}},'New ('+newCount+')'),
          h('button',{onClick:()=>setSel(new Set()),style:{fontSize:12.5,color:T.sub,fontWeight:600}},'Clear'))):null,
      groupsData.length?groupsData.map(g=>h('div',{key:g.feed.id,style:{marginBottom:8}},
        h('div',{style:{fontSize:12,fontWeight:600,color:T.meta,padding:'6px 0 2px'}},g.feed.name),
        g.entries.map(entryRow))):h('div',{style:{padding:'10px 0',fontSize:13.5,color:T.sub,lineHeight:1.5}},'No blog posts with recent updates yet — add blogs first.'),
      h(PrimaryBtn,{T,label:'Ask '+chatName()+'',disabled:!(anyMode&&selSet.size),style:{margin:'16px 0 0',width:'100%'},onClick:doAsk}),
      h('div',{style:{fontSize:11.5,color:T.sub,textAlign:'center',margin:'10px 0 4px',lineHeight:1.5}},'Opens the '+chatName()+' app if installed, otherwise '+chatSite()+'. The full list is copied to your clipboard as a backup.')));
}

/* ============================== Threads ============================== */
/* A Thread is a topic you follow over time (like an X thread of a developing
   story). Its timeline mixes four entry kinds — note / link / image / saved
   article — shown newest-first, and can optionally be auto-fed by an RSS
   source whose new posts appear inline alongside your own entries. */
const THREAD_COLORS=['#d4564a','#e8801f','#e0a020','#5cb85c','#2bb5a0','#3aa0e0','#6a7ef0','#9b59b6','#e0517f'];

/* merge a thread's manual entries with its cached feed items, newest-first */
function threadTimeline(thread,feedCache){
  const manual=(thread.entries||[]).map(e=>({...e,_ts:e.createdAt||0}));
  const feed=((feedCache&&feedCache.entries)||[]).map(e=>({
    id:'feed:'+(e.id||e.url),kind:'feed',url:e.url,title:e.title,image:e.image||'',
    source:thread.feedTitle||thread.site||domainOf(e.url||''),_ts:e.publishedMs||0,createdAt:e.publishedMs||0}));
  return manual.concat(feed).sort((a,b)=>b._ts-a._ts);
}

/* image entry — resolves the blob from the loaded media array by mediaId */
function ThreadImg({m,style,onClick,alt}){
  const [url,setUrl]=useState('');
  useEffect(()=>{if(!m||!m.blob){setUrl('');return}const u=URL.createObjectURL(m.blob);setUrl(u);return()=>URL.revokeObjectURL(u)},[m&&m.blob]);
  if(!url)return h('div',{onClick,style:Object.assign({background:'#8884'},style||{})});
  return h('img',{src:url,alt:alt||'',onClick,style:Object.assign({objectFit:'cover',display:'block'},style||{})});
}

/* one topic row in the list (own component so useLongPress obeys hook rules) */
function ThreadCard({T,thread,newCount,preview,onOpen,onLongPress}){
  const lp=useLongPress(onLongPress);
  const count=(thread.entries||[]).length;
  return h('button',Object.assign({onClick:onOpen,className:'act98',
    style:{display:'flex',gap:12,width:'100%',textAlign:'left',alignItems:'center',padding:'13px 14px',marginBottom:10,borderRadius:skR(14),border:'1px solid '+T.hair,background:T.card,color:T.fg}},lp),
    h('span',{style:{width:10,height:10,borderRadius:skR(5),flexShrink:0,background:thread.color||THREAD_COLORS[0]}}),
    h('div',{style:{flex:1,minWidth:0}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8}},
        h('div',{style:{fontSize:16,fontWeight:600,flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},thread.title),
        newCount?h('span',{style:{flexShrink:0,fontSize:9.5,fontWeight:700,color:'#fff',background:'#d4564a',borderRadius:999,padding:'2px 7px'}},newCount+' new'):null),
      h('div',{style:{fontSize:12.5,color:T.sub,marginTop:3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},preview),
      h('div',{style:{fontSize:11,color:T.sub,marginTop:4,display:'flex',gap:8,alignItems:'center'}},
        thread.feedUrl?h('span',{style:{display:'inline-flex',alignItems:'center',gap:3,color:'#e8801f'}},Icons.rss(11),'Live'):null,
        h('span',null,count+(count===1?' entry':' entries')),
        thread.updatedAt?h('span',null,'· '+timeAgo(thread.updatedAt)):null)),
    h('span',{style:{color:T.sub,display:'flex',flexShrink:0}},Icons.chevR(16)));
}

/* the topic list — cards you tap into, plus "＋ New topic" */
function ThreadsView({T,S,threads,threadFeeds,seen,media,articles,onThreads,onThreadFeeds,onSeen,addThreadImage,removeThreadMedia,onOpenItem,onOpenArticle,onBrowse,toastFn}){
  const [openId,setOpenId]=useState(null);
  const [form,setForm]=useState(null); // {id?,title,color,url}
  const [busy,setBusy]=useState(false);
  const [act,setAct]=useState(null); // thread for the action sheet

  useEffect(()=>{ // best-effort refresh of each thread's RSS source
    let live=true;
    (async()=>{for(const t of threads){
      if(!t.feedUrl)continue;
      const c=threadFeeds[t.id];if(c&&Date.now()-(c.fetchedAt||0)<20*60*1000)continue;
      try{const es=await fetchRss(t.feedUrl);if(es&&live)onThreadFeeds(m=>({...m,[t.id]:{fetchedAt:Date.now(),entries:es}}))}catch(e){}
    }})();
    return()=>{live=false};
  },[]);// eslint-disable-line

  const patchThread=(id,fn)=>onThreads(list=>list.map(t=>t.id===id?fn(t):t));
  const newCountFor=t=>{const c=threadFeeds[t.id];if(!c||!c.entries)return 0;const since=seen[t.id]||0;return c.entries.filter(e=>(e.publishedMs||0)>since).length};
  const openThread=id=>{setOpenId(id);onSeen(m=>({...m,[id]:Date.now()}))};

  const saveForm=async()=>{
    const title=(form.title||'').trim();if(!title){toastFn('Give the topic a name');return}
    const url=normalizeUrl(form.url||'');
    setBusy(true);
    let feedUrl='',site='';
    if(url){site=url;try{feedUrl=await discoverFeed(url)}catch(e){feedUrl=''}}
    setBusy(false);
    if(form.id){
      patchThread(form.id,t=>({...t,title,color:form.color,site:site||t.site||'',feedUrl:url?feedUrl:t.feedUrl}));
    }else{
      const id=uid();
      onThreads(list=>[{id,title,color:form.color,site,feedUrl,createdAt:Date.now(),updatedAt:Date.now(),entries:[]},...list]);
      onSeen(m=>({...m,[id]:Date.now()}));
      if(feedUrl){try{const es=await fetchRss(feedUrl);if(es)onThreadFeeds(m=>({...m,[id]:{fetchedAt:Date.now(),entries:es}}))}catch(e){}}
    }
    setForm(null);
  };
  const deleteThread=t=>{
    const imgIds=(t.entries||[]).filter(e=>e.kind==='image'&&e.mediaId).map(e=>e.mediaId);
    if(imgIds.length&&removeThreadMedia)removeThreadMedia(imgIds);
    onThreads(list=>list.filter(x=>x.id!==t.id));
    onThreadFeeds(m=>{const n={...m};delete n[t.id];return n});
    setAct(null);toastFn('Topic deleted');
  };

  if(openId){
    const thread=threads.find(t=>t.id===openId);
    if(!thread){setOpenId(null);return null}
    return h(ThreadDetail,{T,S,thread,feedCache:threadFeeds[thread.id],media,articles,
      onBack:()=>setOpenId(null),
      onPatch:fn=>patchThread(thread.id,fn),
      onEdit:()=>setForm({id:thread.id,title:thread.title,color:thread.color||THREAD_COLORS[0],url:thread.site||''}),
      addThreadImage,removeThreadMedia,onOpenItem,onOpenArticle,onBrowse,toastFn,
      formNode:form?h(ThreadForm,{T,form,setForm,busy,onSave:saveForm}):null});
  }

  const preview=t=>{
    const tl=threadTimeline(t,threadFeeds[t.id]);
    if(!tl.length)return'No entries yet';
    const e=tl[0];
    if(e.kind==='note')return e.text||'Note';
    if(e.kind==='image')return'📷 Photo';
    if(e.kind==='article'){const a=articles.find(x=>x.id===e.articleId);return a?a.title:'Saved article'}
    return e.title||e.url||'Link';
  };

  return h('div',null,
    h('div',{style:{display:'flex',gap:8,padding:'12px 14px 6px'}},
      h('button',{onClick:()=>setForm({title:'',color:THREAD_COLORS[0],url:''}),className:'act95',
        style:{display:'inline-flex',alignItems:'center',gap:7,padding:'9px 15px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14,fontWeight:600}},Icons.plus(17),'New topic')),
    threads.length?h('div',{style:{padding:'4px 14px 0'}},
      threads.map(t=>h(ThreadCard,{key:t.id,T,thread:t,newCount:newCountFor(t),preview:preview(t),
        onOpen:()=>openThread(t.id),onLongPress:()=>setAct(t)})),
      h('div',{style:{height:'calc(24px + '+SAFE_B+')'}}))
      :h(EmptyState,{T,icon:Icons.thread(40),title:'No topics yet',sub:'Create a topic to follow a series of events over time. Add notes, links, photos and saved articles — or attach a source to pull updates in automatically.'}),

    act?h(Sheet,{T,onClose:()=>setAct(null)},
      h('div',{style:{padding:'6px 20px 12px',borderBottom:'1px solid '+T.hair,fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},act.title),
      h(ARow,{T,icon:Icons.pencil(21),label:'Edit topic',onClick:()=>{const t=act;setAct(null);setForm({id:t.id,title:t.title,color:t.color||THREAD_COLORS[0],url:t.site||''})}}),
      h(ARow,{T,icon:Icons.trash(21),label:'Delete topic',danger:true,onClick:()=>deleteThread(act)})):null,

    form?h(ThreadForm,{T,form,setForm,busy,onSave:saveForm}):null);
}

/* create / edit a topic — name, colour, and an optional source URL */
function ThreadForm({T,form,setForm,busy,onSave}){
  const inp=(val,key,ph,opts)=>h('input',Object.assign({value:val,onChange:e=>setForm(f=>({...f,[key]:e.target.value})),placeholder:ph,
    style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'11px 12px',fontSize:15,marginBottom:10,boxSizing:'border-box'}},opts||{}));
  return h(Sheet,{T,onClose:()=>setForm(null),title:form.id?'Edit topic':'New topic'},
    h('div',{style:{padding:'6px 20px 20px'}},
      inp(form.title,'title','Topic name  (e.g. India Elections 2026)',{autoFocus:true}),
      h('div',{style:{display:'flex',gap:9,flexWrap:'wrap',margin:'2px 0 14px'}},
        THREAD_COLORS.map(c=>h('button',{key:c,onClick:()=>setForm(f=>({...f,color:c})),'aria-label':'Colour',
          style:{width:30,height:30,borderRadius:'50%',background:c,border:form.color===c?'3px solid '+T.fg:'3px solid transparent',flexShrink:0}}))),
      h('div',{style:{fontSize:12,color:T.sub,margin:'2px 0 6px'}},'Source (optional) — attach a website or RSS feed to auto-pull updates'),
      inp(form.url,'url','https://example.com  (optional)',{inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false}),
      h(PrimaryBtn,{T,label:busy?'Saving…':(form.id?'Save':'Create topic'),disabled:busy,style:{width:'100%',margin:'8px 0 0'},onClick:onSave})));
}

/* one entry in a topic's timeline (own component for hook-safe long-press) */
function ThreadEntryRow({T,entry:e,thread,media,articles,busyUrl,onOpenLink,onOpenArticle,onLongPress}){
  const lp=useLongPress(onLongPress||(()=>{}));
  const stamp=h('div',{style:{fontSize:11,color:T.sub,marginTop:6}},e.kind==='feed'?(e.source?e.source+' · ':'')+timeAgo(e._ts):timeAgo(e._ts||e.createdAt));
  let inner;
  if(e.kind==='note'){
    inner=h('div',{style:{fontSize:15,color:T.fg,lineHeight:1.55,whiteSpace:'pre-wrap',wordBreak:'break-word'}},e.text);
  }else if(e.kind==='image'){
    const m=media.find(x=>x.id===e.mediaId);
    inner=m?h(ThreadImg,{m,alt:e.caption||'',style:{width:'100%',maxHeight:340,borderRadius:skR(10)}})
      :h('div',{style:{fontSize:13,color:T.sub,fontStyle:'italic'}},'Photo removed');
  }else if(e.kind==='article'){
    const a=articles.find(x=>x.id===e.articleId);
    inner=a?h('button',{onClick:()=>onOpenArticle(a.id),className:'act98',style:{display:'flex',gap:11,width:'100%',textAlign:'left',background:T.bg,border:'1px solid '+T.hair,borderRadius:skR(11),overflow:'hidden',padding:8,color:T.fg,alignItems:'center'}},
        a.image?h('img',{src:a.image,alt:'',style:{width:54,height:54,borderRadius:skR(8),objectFit:'cover',flexShrink:0}}):h('span',{style:{width:54,height:54,borderRadius:skR(8),background:T.card,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,color:T.sub}},Icons.archive(20)),
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontSize:14,fontWeight:600,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title),
          h('div',{style:{fontSize:11.5,color:T.sub,marginTop:3}},(a.source||'Saved')+(a.readMin?' · '+a.readMin+' min':''))))
      :h('div',{style:{fontSize:13,color:T.sub,fontStyle:'italic'}},'Article removed from library');
  }else{ // link or feed
    const busy=busyUrl===e.url;
    inner=h('button',{onClick:()=>onOpenLink({title:e.title,url:e.url,source:e.source,publishedAt:e._ts||0}),disabled:busy,className:'act98',
      style:{display:'flex',gap:11,width:'100%',textAlign:'left',background:T.bg,border:'1px solid '+T.hair,borderRadius:skR(11),overflow:'hidden',padding:8,color:T.fg,alignItems:'center',opacity:busyUrl&&!busy?0.5:1}},
      e.image?h('img',{src:e.image,alt:'',style:{width:54,height:54,borderRadius:skR(8),objectFit:'cover',flexShrink:0},onError:ev=>{ev.target.style.display='none'}}):h('span',{style:{width:54,height:54,borderRadius:skR(8),background:T.card,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,color:'#e8801f'}},e.kind==='feed'?Icons.rss(20):Icons.link(19)),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:14,fontWeight:600,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},e.title||e.url),
        h('div',{style:{fontSize:11.5,color:T.sub,marginTop:3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},e.source||domainOf(e.url||''))),
      h('span',{style:{flexShrink:0,color:T.sub,display:'flex'}},busy?h(Spinner,{T,size:15}):Icons.download(16)));
  }
  return h('div',Object.assign({},onLongPress?lp:{},{style:{position:'relative',paddingLeft:26,paddingBottom:16}}),
    h('span',{style:{position:'absolute',left:5,top:6,width:9,height:9,borderRadius:skR(5),background:thread.color||THREAD_COLORS[0],zIndex:1}}),
    h('span',{style:{position:'absolute',left:9,top:14,bottom:-2,width:1.5,background:T.hair}}),
    h('div',{style:{background:T.card,border:'1px solid '+T.hair,borderRadius:skR(13),padding:'11px 13px'}},inner,stamp));
}

/* one topic's timeline + composer */
function ThreadDetail({T,S,thread,feedCache,media,articles,onBack,onPatch,onEdit,addThreadImage,removeThreadMedia,onOpenItem,onOpenArticle,onBrowse,toastFn,formNode}){
  const [add,setAdd]=useState(null); // 'note' | 'link' | 'article' | null
  const [noteText,setNoteText]=useState('');
  const [linkUrl,setLinkUrl]=useState('');
  const [linkBusy,setLinkBusy]=useState(false);
  const [q,setQ]=useState('');
  const [busyUrl,setBusyUrl]=useState('');
  const [actEntry,setActEntry]=useState(null);
  const fileRef=useRef(null);
  const tl=useMemo(()=>threadTimeline(thread,feedCache),[thread,feedCache]);

  const addEntry=entry=>onPatch(t=>({...t,updatedAt:Date.now(),entries:[{id:uid(),createdAt:Date.now(),...entry},...(t.entries||[])]}));
  const removeEntry=e=>{
    if(e.kind==='image'&&e.mediaId&&removeThreadMedia)removeThreadMedia([e.mediaId]);
    onPatch(t=>({...t,entries:(t.entries||[]).filter(x=>x.id!==e.id)}));
    setActEntry(null);
  };
  const doNote=()=>{const tx=noteText.trim();if(!tx)return;addEntry({kind:'note',text:tx});setNoteText('');setAdd(null)};
  const doLink=async()=>{
    const u=normalizeUrl(linkUrl);if(!u){toastFn('Enter a valid link');return}
    setLinkBusy(true);
    let meta={title:domainOf(u)||u,image:'',source:domainOf(u)};
    try{const r=await fetchArticleData(u);meta={title:r.title||meta.title,image:r.image||'',source:r.source||meta.source}}catch(e){}
    setLinkBusy(false);
    addEntry({kind:'link',url:u,title:meta.title,image:meta.image,source:meta.source});
    setLinkUrl('');setAdd(null);
  };
  const onPickImage=async e=>{
    const f=e.target.files&&e.target.files[0];e.target.value='';
    if(!f)return;
    const id=await addThreadImage(f,thread.id);
    if(id)addEntry({kind:'image',mediaId:id,caption:''});
    else toastFn('Couldn\'t add that image');
  };
  const pickArticle=a=>{addEntry({kind:'article',articleId:a.id});setAdd(null);setQ('')};
  const openLink=async it=>{if(busyUrl)return;setBusyUrl(it.url);try{await onOpenItem(it)}finally{setBusyUrl('')}};

  const composer=h('div',{className:'sx',style:{display:'flex',gap:8,padding:'10px 14px',borderBottom:'1px solid '+T.hair,overflowX:'auto'}},
    [['note','Note',Icons.note(16)],['link','Link',Icons.link(16)],['image','Photo',Icons.image(16)],['article','Article',Icons.archive(16)]].map(([k,label,icon])=>
      h('button',{key:k,onClick:()=>k==='image'?(fileRef.current&&fileRef.current.click()):setAdd(k),className:'act95',
        style:{display:'inline-flex',alignItems:'center',gap:6,padding:'8px 13px',borderRadius:999,border:'1px solid '+T.hair,background:T.card,color:T.fg,fontSize:13,fontWeight:500,flexShrink:0}},
        h('span',{style:{color:T.accent,display:'flex'}},icon),label)));

  return h('div',null,
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'8px 12px',borderBottom:'1px solid '+T.hair}},
      h('button',{onClick:onBack,className:'act90',style:{display:'flex',color:T.fg,padding:4}},Icons.back(22)),
      h('span',{style:{width:10,height:10,borderRadius:skR(5),flexShrink:0,background:thread.color||THREAD_COLORS[0]}}),
      h('div',{style:{flex:1,minWidth:0,fontSize:17,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},thread.title),
      thread.site?h('button',{onClick:()=>onBrowse(thread.site),className:'act90',style:{display:'flex',color:T.sub,padding:6},title:'Visit source'},Icons.globe(18)):null,
      h('button',{onClick:onEdit,className:'act90',style:{display:'flex',color:T.sub,padding:6},title:'Edit topic'},Icons.gear(18))),
    composer,
    h('input',{ref:fileRef,type:'file',accept:'image/*',onChange:onPickImage,style:{display:'none'}}),
    h('div',{style:{padding:'14px 14px 0'}},
      tl.length?tl.map(e=>h(ThreadEntryRow,{key:e.id,T,entry:e,thread,media,articles,busyUrl,
        onOpenLink:openLink,onOpenArticle,onLongPress:e.kind==='feed'?null:()=>setActEntry(e)}))
        :h('div',{style:{textAlign:'center',color:T.sub,fontSize:14,padding:'40px 24px',lineHeight:1.5}},'Nothing here yet. Use the buttons above to add a note, link, photo or saved article — the newest appears on top.'),
      h('div',{style:{height:'calc(24px + '+SAFE_B+')'}})),

    add==='note'?h(Sheet,{T,onClose:()=>setAdd(null),title:'Add a note'},
      h('div',{style:{padding:'6px 20px 20px'}},
        h('textarea',{value:noteText,onChange:e=>setNoteText(e.target.value),placeholder:'Write anything — your take, a summary, what happened…',autoFocus:true,rows:5,
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'11px 12px',fontSize:15,lineHeight:1.5,boxSizing:'border-box',resize:'vertical'}}),
        h(PrimaryBtn,{T,label:'Add note',disabled:!noteText.trim(),style:{width:'100%',margin:'12px 0 0'},onClick:doNote}))):null,

    add==='link'?h(Sheet,{T,onClose:()=>setAdd(null),title:'Add a link'},
      h('div',{style:{padding:'6px 20px 20px'}},
        h('input',{value:linkUrl,onChange:e=>setLinkUrl(e.target.value),placeholder:'https://…',autoFocus:true,inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'11px 12px',fontSize:15,boxSizing:'border-box'}}),
        h('div',{style:{fontSize:12,color:T.sub,margin:'8px 2px 0'}},'We\'ll grab the title and preview image. Tap the card later to save & read it offline.'),
        h(PrimaryBtn,{T,label:linkBusy?'Fetching…':'Add link',disabled:linkBusy||!linkUrl.trim(),style:{width:'100%',margin:'12px 0 0'},onClick:doLink}))):null,

    add==='article'?h(Sheet,{T,onClose:()=>{setAdd(null);setQ('')},title:'Add a saved article'},
      h('div',{style:{padding:'4px 16px 16px'}},
        h('input',{value:q,onChange:e=>setQ(e.target.value),placeholder:'Search your library',autoFocus:true,autoCapitalize:'none',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.search,color:T.fg,borderRadius:skR(10),padding:'10px 12px',fontSize:15,boxSizing:'border-box',marginBottom:8}}),
        (()=>{const ql=q.trim().toLowerCase();
          const list=articles.filter(a=>!a.archived&&(a.title||'')&&(!ql||(a.title||'').toLowerCase().includes(ql)||(a.source||'').toLowerCase().includes(ql))).slice(0,40);
          return list.length?list.map(a=>h('button',{key:a.id,onClick:()=>pickArticle(a),className:'act98',
            style:{display:'flex',gap:10,width:'100%',textAlign:'left',padding:'9px 6px',alignItems:'center',color:T.fg,borderBottom:'1px solid '+T.hair}},
            a.image?h('img',{src:a.image,alt:'',style:{width:42,height:42,borderRadius:skR(7),objectFit:'cover',flexShrink:0}}):h('span',{style:{width:42,height:42,borderRadius:skR(7),background:T.card,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub}},Icons.note(18)),
            h('div',{style:{flex:1,minWidth:0}},
              h('div',{style:{fontSize:14,fontWeight:500,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},a.title),
              h('div',{style:{fontSize:11.5,color:T.sub,marginTop:2}},a.source||'Saved'))))
            :h('div',{style:{textAlign:'center',color:T.sub,fontSize:13.5,padding:'24px 12px'}},q.trim()?'No matching articles':'Your library is empty — save something first.');
        })())):null,

    actEntry?h(Sheet,{T,onClose:()=>setActEntry(null)},
      h(ARow,{T,icon:Icons.trash(21),label:'Delete entry',danger:true,onClick:()=>removeEntry(actEntry)})):null,

    formNode);
}

/* Blogs — grouped like My Routine: collapsible groups of feeds, drag to reorder,
   edit/delete/add per group, "N new" badges, and the same AI actions. No
   checklist/streaks — tapping a post still saves it for offline reading. */
/* ============================== Blogs — magazine view ==============================
   Modelled on the "Blog page" Dribbble shot: a big centred headline, black / outlined category
   pills, then large rounded image cards (category, bold title, date). The latest post leads as a
   featured card; the rest sit in a two-column grid. Feed management lives behind "Manage". */
const BLOG_COVERS=[['#c9d6df','#52616b'],['#f6d5c3','#b0563d'],['#d7e3d0','#4f6f52'],['#e5dcf3','#6a4c93'],['#f3e3c3','#a0742c'],['#cfe0ef','#2f5d8a'],['#efd3d7','#8e4552'],['#dfe7e2','#355c56']];
const BLOG_SAVED='_saved'; // the Blogs entry that holds posts you saved, each with a label
function blogCover(name){let x=0;for(const c of String(name||''))x=(x*31+c.charCodeAt(0))>>>0;return BLOG_COVERS[x%BLOG_COVERS.length]}
function BlogCover({e,name,site,ratio,radius,big}){
  const [bad,setBad]=useState(false);
  const [c1,c2]=blogCover(name);
  const box={position:'relative',width:'100%',paddingTop:ratio||'75%',borderRadius:radius||16,overflow:'hidden',background:'linear-gradient(145deg,'+c1+' 0%,'+c2+' 100%)'};
  return h('div',{style:box},
    e.thumb&&!bad?h('img',{src:e.thumb,alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:()=>setBad(true),style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}})
      :h('div',{style:{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'flex-start',justifyContent:'flex-end',padding:big?18:12,color:'#fff'}},
        h('div',{style:{position:'absolute',right:-30,top:-30,width:'70%',paddingTop:'70%',borderRadius:'50%',background:'radial-gradient(circle,rgba(255,255,255,.35),transparent 65%)'}}),
        site?h('img',{src:faviconUrl(site),alt:'',style:{width:big?34:24,height:big?34:24,borderRadius:skR(8),background:'rgba(255,255,255,.9)',padding:3,marginBottom:8},onError:ev=>{ev.target.style.display='none'}}):null,
        h('div',{style:{fontSize:big?22:15,fontWeight:750,letterSpacing:'-.02em',lineHeight:1.1,textShadow:'0 1px 8px rgba(0,0,0,.18)'}},name)));
}
const blogDate=ms=>{if(!ms)return'';const d=Date.now()-ms;if(d<3600000)return Math.max(1,Math.round(d/60000))+' min ago';if(d<86400000)return Math.round(d/3600000)+'h ago';
  return new Date(ms).toLocaleDateString([],{month:'short',day:'numeric',year:new Date(ms).getFullYear()===new Date().getFullYear()?undefined:'numeric'})};
function BlogsMagazine({T,feeds,groups,blogFeeds,seen,query,busyUrl,onOpen,onMarkAll,lastFetch,toastFn,onUnsave}){
  const [cat,setCat]=useState(()=>{try{return localStorage.getItem('insta_blogs_cat')||'all'}catch(e){return'all'}});
  const [shown,setShown]=useState(13);
  const pick=c=>{setCat(c);setShown(13);try{localStorage.setItem('insta_blogs_cat',c)}catch(e){}};
  useEffect(()=>{const f=()=>pick('books');window.addEventListener('insta-books-show',f);return()=>window.removeEventListener('insta-books-show',f)},[]);
  useEffect(()=>{const f=e=>e&&e.detail&&pick(e.detail);window.addEventListener('insta-blogs-cat',f);return()=>window.removeEventListener('insta-blogs-cat',f)},[]);
  const books=window.InstaBooks?window.InstaBooks.useBooks():null;
  const gName=id=>{const g=groups.find(x=>x.id===id);return g?g.name:''};
  /* chips: New (unread posts from blogs you follow) · Books · each of your labels (posts you saved) */
  const posts=[];
  for(const f of feeds){
    const c=blogFeeds[f.id];if(!c||!c.entries)continue;
    if(f.id===BLOG_SAVED){for(const e of c.entries)posts.push({e,f,saved:true,isNew:false,group:'lbl:'+(e.label||'Saved')});continue}
    if(!f.feedUrl)continue;
    const since=seen[f.id]||0;
    for(const e of c.entries)posts.push({e,f,isNew:e.publishedMs>since,group:'feed'});
  }
  posts.sort((a,b)=>(b.e.publishedMs||0)-(a.e.publishedMs||0));
  const newN=posts.filter(p=>p.isNew).length;
  const labels=[...new Set(posts.filter(p=>p.saved).map(p=>p.e.label||'Saved'))];
  const cats=[['new','New · '+newN],window.InstaBooks?['books','Books'+(books&&books.length?' · '+books.length:'')]:null].filter(Boolean)
    .concat(labels.map(l=>['lbl:'+l,l+' · '+posts.filter(p=>p.group==='lbl:'+l).length]));
  const cur=cats.some(c=>c[0]===cat)?cat:'new';
  const q=String(query||'').trim().toLowerCase();
  const list=posts.filter(p=>(cur==='new'?p.isNew:p.group===cur)&&(!q||(p.e.title||'').toLowerCase().includes(q)||p.f.name.toLowerCase().includes(q)||(p.e.excerpt||'').toLowerCase().includes(q)));
  const loading=feeds.some(f=>f.feedUrl&&!(blogFeeds[f.id]&&blogFeeds[f.id].entries));
  const label=p=>p.saved?(p.e.author||domainOf(p.e.url)||'Saved'):p.f.name;
  const openP=p=>onOpen({title:p.e.title,url:p.e.url,source:p.f.name,publishedAt:p.e.publishedMs});
  const meta=p=>h('div',{style:{display:'flex',alignItems:'center',gap:6,fontSize:11.5,color:T.sub,marginTop:6}},
    p.isNew?h('span',{style:{width:6,height:6,borderRadius:3,background:'#d4564a',flexShrink:0}}):null,
    h('span',null,blogDate(p.e.publishedMs)),p.e.author?h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},'· '+p.e.author):null,
    busyUrl===p.e.url?h(Spinner,{T,size:11}):null,
    p.saved&&onUnsave?h('span',{role:'button',onClick:ev=>{ev.stopPropagation();onUnsave(p.e.url)},style:{marginLeft:'auto',color:T.sub,fontWeight:600,padding:'2px 4px'}},'Remove'):null);
  const card=p=>h('button',{key:p.e.url,onClick:()=>openP(p),className:'act98',style:{display:'block',width:'100%',textAlign:'left',color:T.fg,minWidth:0}},
    h(BlogCover,{e:p.e,name:p.saved?(p.e.label||'Saved'):p.f.name,site:p.f.site,ratio:'78%'}),
    h('div',{style:{fontSize:11.5,color:T.sub,marginTop:9,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label(p)),
    h('div',{style:{fontSize:14.5,fontWeight:650,lineHeight:1.3,letterSpacing:'-.01em',marginTop:3,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},p.e.title),
    meta(p));
  const lead=cur==='books'?null:list[0];
  const isBooks=cur==='books';
  const chips=h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',padding:'16px 2px 18px',justifyContent:cats.length<=4?'center':'flex-start'}},
      cats.map(([id,l])=>h('button',{key:id,onClick:()=>pick(id),className:'act95',style:{flexShrink:0,padding:'8px 15px',borderRadius:999,fontSize:13,fontWeight:600,
        background:cur===id?T.fg:'transparent',color:cur===id?T.bg:T.fg,border:'1px solid '+(cur===id?T.fg:T.hair)}},l)));
  if(isBooks)return h('div',{style:{padding:'8px 0 0'}},
    h('div',{style:{textAlign:'center',padding:'14px 22px 4px'}},
      h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase',color:T.sub}},(books?books.length:0)+((books&&books.length===1)?' book':' books')+' · on this device'),
      h('div',{style:{fontSize:30,fontWeight:780,letterSpacing:'-.03em',lineHeight:1.08,margin:'8px auto 0',maxWidth:340}},'Your Library'),
      h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5,margin:'10px auto 0',maxWidth:320}},'Read EPUB, PDF, MOBI, FB2, DOCX and TXT offline — pick up right where you left off.')),
    h('div',{style:{padding:'0 16px'}},chips),
    h(window.InstaBooks.BooksLibrary,{T,query,toastFn}));
  return h('div',{style:{padding:'8px 16px 0'}},
    h('div',{style:{textAlign:'center',padding:'14px 6px 4px'}},
      h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase',color:T.sub}},feeds.filter(f=>f.feedUrl).length+' blogs'+(lastFetch?' · updated '+blogDate(lastFetch).replace(' ago',' ago'):'')),
      h('div',{style:{fontSize:30,fontWeight:780,letterSpacing:'-.03em',lineHeight:1.08,margin:'8px auto 0',maxWidth:340}},'The Latest Posts From Your Blogs'),
      h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5,margin:'10px auto 0',maxWidth:320}},newN?newN+' new since your last visit. ':'You’re all caught up. ','Fresh reading from every blog you follow, newest first.'),
      newN?h('button',{onClick:onMarkAll,style:{marginTop:8,fontSize:12.5,fontWeight:600,color:T.accent}},'Mark all as read'):null),
    chips,
    loading&&!posts.length?h('div',{style:{display:'flex',alignItems:'center',justifyContent:'center',gap:10,color:T.sub,fontSize:13.5,padding:'30px 0'}},h(Spinner,{T,size:16}),'Fetching the latest posts…'):null,
    !loading&&!list.length?h('div',{style:{textAlign:'center',color:T.sub,fontSize:14,padding:'30px 10px'}},q?'No posts match “'+query.trim()+'”.':cur==='new'?'Nothing new — you’re all caught up.':'No posts yet. Add blogs under Manage.'):null,
    lead?h('button',{onClick:()=>openP(lead),className:'act98',style:{display:'block',width:'100%',textAlign:'left',color:T.fg,marginBottom:22}},
      h(BlogCover,{e:lead.e,name:lead.saved?(lead.e.label||'Saved'):lead.f.name,site:lead.f.site,ratio:'62%',radius:20,big:true}),
      h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:12}},
        h('span',{style:{fontSize:11,fontWeight:700,letterSpacing:'.08em',textTransform:'uppercase',color:T.accent}},'Latest'),
        h('span',{style:{fontSize:12,color:T.sub}},label(lead))),
      h('div',{style:{fontSize:22,fontWeight:760,lineHeight:1.2,letterSpacing:'-.02em',marginTop:5}},lead.e.title),
      lead.e.excerpt?h('div',{style:{fontSize:14,color:T.meta,lineHeight:1.5,marginTop:7,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},lead.e.excerpt):null,
      meta(lead)):null,
    h('div',{style:{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',columnGap:14,rowGap:24}},list.slice(1,shown).map(card)),
    list.length>shown?h('div',{style:{textAlign:'center',padding:'26px 0 6px'}},
      h('button',{onClick:()=>setShown(n=>n+12),className:'act95',style:{padding:'11px 22px',borderRadius:999,border:'1px solid '+T.hair,color:T.fg,fontSize:14,fontWeight:600}},'Read more posts')):null);
}

function BlogsView({T,S,feeds,groups,blogFeeds,seen,onFeeds,onGroups,onBlogFeeds,onSeen,onOpenItem,onBrowse,toastFn}){
  const [mode,setModeS]=useState(()=>{try{return localStorage.getItem('insta_blogs_mode')||'mag'}catch(e){return'mag'}});
  const setMode=m=>{setModeS(m);try{localStorage.setItem('insta_blogs_mode',m)}catch(e){}};
  const [collapsed,setCollapsed]=useState(()=>{try{return new Set(JSON.parse(localStorage.getItem('insta_blogs_collapsed')||'[]'))}catch(e){return new Set()}});
  const toggleCollapse=key=>setCollapsed(prev=>{const n=new Set(prev);n.has(key)?n.delete(key):n.add(key);try{localStorage.setItem('insta_blogs_collapsed',JSON.stringify([...n]))}catch(e){}return n});
  const [dragOver,setDragOver]=useState(-1);
  const dragInfo=useRef({active:false,srcIdx:0,startY:0});
  const numGroupsRef=useRef(groups.length);numGroupsRef.current=groups.length;
  const startGroupDrag=(idx,e)=>{
    const y=e.touches?e.touches[0].clientY:e.clientY;
    dragInfo.current={active:true,srcIdx:idx,startY:y};
    setDragOver(idx);
    const onMove=ev=>{
      if(!dragInfo.current.active)return;
      const y2=ev.touches?ev.touches[0].clientY:ev.clientY;
      const dy=y2-dragInfo.current.startY;
      const ng=numGroupsRef.current;
      const step=Math.round(dy/80);
      setDragOver(Math.min(Math.max(dragInfo.current.srcIdx+step,0),ng-1));
    };
    const onEnd=ev=>{
      if(!dragInfo.current.active)return;
      dragInfo.current.active=false;
      const y2=(ev.changedTouches&&ev.changedTouches[0])?ev.changedTouches[0].clientY:ev.clientY||0;
      const dy=y2-dragInfo.current.startY;
      const ng=numGroupsRef.current;
      const src=dragInfo.current.srcIdx;
      const step=Math.round(dy/80);
      const dst=Math.min(Math.max(src+step,0),ng-1);
      if(src!==dst)onGroups(gs=>{const a=[...gs];const[mv]=a.splice(src,1);a.splice(dst,0,mv);return a});
      setDragOver(-1);
      window.removeEventListener('touchmove',onMove);window.removeEventListener('touchend',onEnd);
      window.removeEventListener('mousemove',onMove);window.removeEventListener('mouseup',onEnd);
    };
    window.addEventListener('touchmove',onMove,{passive:true});window.addEventListener('touchend',onEnd);
    window.addEventListener('mousemove',onMove);window.addEventListener('mouseup',onEnd);
  };
  const [busyUrl,setBusyUrl]=useState('');
  const [act,setAct]=useState(null); // feed for long-press action sheet
  const [edit,setEdit]=useState(null); // {id?,groupId,name,url}
  /* Shared from another app: the iPhone shortcut "Send to Evolve Blogs" copies the link; Paste reads it
     and asks: follow that blog, or keep just this post (under "Saved posts"). */
  const [shared,setShared]=useState(null); // {url,title,image,excerpt,loading} | {help:true}
  const SAVED_FEED=BLOG_SAVED;
  const savedLabels=[...new Set(((blogFeeds[SAVED_FEED]||{}).entries||[]).map(e=>e.label||'Saved'))];
  /* iPhone Shortcuts' "Copy to Clipboard" with a URL puts a *URL* on the clipboard, not plain text, and
     readText() alone sees nothing — so read every type (uri-list, plain, html) before giving up. */
  const readClip=async()=>{
    const cb=navigator.clipboard;if(!cb)return{text:'',err:'no clipboard'};
    if(cb.read){
      try{const items=await cb.read();const seen=[];
        for(const it of items)for(const type of (it.types||[])){seen.push(type);if(!/^text\/|url/i.test(type))continue;
          try{const t=await (await it.getType(type)).text();const v=/html/.test(type)?((t.match(/href=["']([^"']+)/)||[])[1]||t):t;if(v&&v.trim())return{text:v,types:seen}}catch(e){}}
        return{text:'',types:seen}}
      catch(e){return{text:'',denied:!!(e&&e.name==='NotAllowedError'),err:(e&&e.name)||'error'}}}
    try{const t=await cb.readText();return{text:t||''}}catch(e){return{text:'',denied:!!(e&&e.name==='NotAllowedError'),err:(e&&e.name)||'error'}}};
  const urlIn=t=>extractFirstUrl(t)||(/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(String(t||'').trim())?'https://'+String(t).trim():'');
  const openShared=async u=>{
    setShared({url:u,title:'',loading:true});
    try{const r=await fetchArticleData(u);setShared(x=>x&&x.url===u?{...x,title:r.title||'',image:r.image||'',excerpt:r.excerpt||'',loading:false}:x)}
    catch(e){setShared(x=>x&&x.url===u?{...x,loading:false}:x)}
  };
  const pasteShared=async()=>{
    const r=await readClip();const u=urlIn(r.text);
    if(u){openShared(u);return}
    setShared({manual:true,denied:r.denied,types:r.types,err:r.err,draft:''}); // couldn't read it: a box to paste into by hand
  };
  const followShared=u=>{let site=u;try{site=new URL(u).origin+'/'}catch(e){}setShared(null);setEdit({groupId:null,name:'',url:site,fromShare:true})};
  const saveSharedPost=(x,label)=>{const u=x.url;const lb=String(label||'Saved').trim()||'Saved';
    onFeeds(list=>list.some(f=>f.id===SAVED_FEED)?list:list.concat([{id:SAVED_FEED,name:'Saved posts',site:'',feedUrl:'',groupId:null}]));
    onBlogFeeds(m=>{const cur=(m[SAVED_FEED]&&m[SAVED_FEED].entries)||[];
      const e={url:u,title:x.title||domainOf(u)||u,publishedMs:Date.now(),excerpt:x.excerpt||'',image:x.image||'',author:domainOf(u),label:lb};
      return{...m,[SAVED_FEED]:{fetchedAt:Date.now(),entries:[e].concat(cur.filter(y=>y.url!==u))}}});
    setShared(null);try{localStorage.setItem('insta_blogs_cat','lbl:'+lb)}catch(e){}setMode('mag');
    setTimeout(()=>{try{window.dispatchEvent(new CustomEvent('insta-blogs-cat',{detail:'lbl:'+lb}))}catch(e){}},60);toastFn('Saved under “'+lb+'”')};
  const unsavePost=u=>onBlogFeeds(m=>{const cur=(m[SAVED_FEED]&&m[SAVED_FEED].entries)||[];return{...m,[SAVED_FEED]:{fetchedAt:Date.now(),entries:cur.filter(y=>y.url!==u)}}});
  const [moveIt,setMoveIt]=useState(null); // feed being moved to a group
  const [grp,setGrp]=useState(null); // {} new | {rename:id}
  const [gName,setGName]=useState('');
  const [busy,setBusy]=useState(false);
  const [query,setQuery]=useState('');
  const [searchOpen,setSearchOpen]=useState(false);
  const toggleSearch=()=>setSearchOpen(o=>{const n=!o;if(!n)setQuery('');return n});
  const [aiBusy,setAiBusy]=useState(false);
  const [digest,setDigest]=useState(null);
  const [claudeOpen,setClaudeOpen]=useState(false);

  useEffect(()=>{ // best-effort refresh of each feed's recent items (persisted cache)
    let live=true;
    (async()=>{for(const f of feeds){
      if(!f.feedUrl)continue;
      const c=blogFeeds[f.id];if(c&&Date.now()-(c.fetchedAt||0)<20*60*1000&&(c.entries||[]).some(e=>'excerpt' in e))continue; // older caches have no pictures: fetch once
      try{const es=await fetchRss(f.feedUrl);if(es&&live)onBlogFeeds(m=>({...m,[f.id]:{fetchedAt:Date.now(),entries:es}}))}catch(e){}
    }})();
    return()=>{live=false};
  },[]);// eslint-disable-line

  const newEntriesFor=f=>{const c=blogFeeds[f.id];if(!c||!c.entries)return[];const since=seen[f.id]||0;return c.entries.filter(e=>e.publishedMs>since)};
  const open=async it=>{if(busyUrl)return;setBusyUrl(it.url);try{await onOpenItem(it)}finally{setBusyUrl('')}};
  const saveFeed=async f=>{
    const site=normalizeUrl(f.url);if(!site)return;
    setBusy(true);
    let feedUrl='';try{feedUrl=await discoverFeed(site)}catch(e){feedUrl=''}
    setBusy(false);
    const name=(f.name||'').trim()||domainOf(site)||f.url;
    let feedId=f.id;
    if(f.id)onFeeds(list=>list.map(x=>x.id===f.id?{...x,name,site,feedUrl}:x));
    else{
      feedId=uid();
      onFeeds(list=>list.concat([{id:feedId,name,site,feedUrl,groupId:f.groupId||null}]));
      onSeen(m=>({...m,[feedId]:Date.now()})); // a brand-new feed's back catalog isn't "new"
    }
    setEdit(null);
    if(feedUrl){try{const es=await fetchRss(feedUrl);if(es)onBlogFeeds(m=>({...m,[feedId]:{fetchedAt:Date.now(),entries:es}}))}catch(e){}}
  };
  const refreshAll=()=>{feeds.forEach(f=>{if(!f.feedUrl)return;fetchRss(f.feedUrl).then(es=>{if(es)onBlogFeeds(m=>({...m,[f.id]:{fetchedAt:Date.now(),entries:es}}))}).catch(()=>{})})};
  const itemRow=f=>{
    const c=blogFeeds[f.id]||{};
    const entries=(c.entries||[]).slice().sort((a,b)=>b.publishedMs-a.publishedMs);
    const nc=f.feedUrl?newEntriesFor(f).length:0;
    const isCollapsed=collapsed.has(f.id);
    return h(BlogFeedRow,{key:f.id,T,f,entries,loading:!!(f.feedUrl&&!c.entries),newCount:nc,
      collapsed:isCollapsed,
      onToggleCollapse:f.feedUrl?()=>{toggleCollapse(f.id);if(isCollapsed)onSeen(m=>({...m,[f.id]:Date.now()}))}:null,
      onOpen:()=>{if(!f.feedUrl)onBrowse(f.site)},
      onVisitSite:f.site?()=>onBrowse(f.site):null,
      onEntry:e=>open({title:e.title,url:e.url,source:f.name,publishedAt:e.publishedMs}),
      onLongPress:()=>setAct(f),
      busyUrl});
  };
  const sectionHead=(g,list,gIdx)=>{
    const key=g?g.id:'_other';
    const isOpen=!collapsed.has(key);
    const groupNew=list.reduce((n,f)=>n+(f.feedUrl?newEntriesFor(f).length:0),0);
    return h('div',{style:{display:'flex',alignItems:'center',gap:6}},
      h('button',{onClick:()=>toggleCollapse(key),className:'act95','aria-label':isOpen?'Collapse group':'Expand group',
        style:{display:'flex',alignItems:'center',gap:7,padding:'8px 12px',borderRadius:999,background:T.card,border:'1px solid '+T.hair,minWidth:0,overflow:'hidden'}},
        h('span',{style:{display:'flex',color:T.sub,flexShrink:0,transform:isOpen?'rotate(90deg)':'none',transition:'transform 160ms'}},Icons.chevR(12)),
        h('span',{style:{width:8,height:8,borderRadius:4,flexShrink:0,background:g?groupColor(g.id):T.sub}}),
        h('span',{style:{fontSize:12.5,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:T.meta,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},g?g.name:'Other'),
        groupNew?h('span',{style:{fontSize:10,fontWeight:700,color:'#fff',background:'#d4564a',borderRadius:999,padding:'2px 7px',flexShrink:0}},groupNew+' new'):h('span',{style:{fontSize:11,color:T.sub,flexShrink:0}},String(list.length))),
      g?h('button',{onMouseDown:e=>startGroupDrag(gIdx,e),onTouchStart:e=>startGroupDrag(gIdx,e),className:'act90','aria-label':'Reorder group',style:{display:'flex',flexShrink:0,color:T.sub,padding:6,cursor:'grab'}},Icons.drag(16)):null,
      h('div',{style:{flex:1}}),
      g?h('button',{onClick:()=>{setGName(g.name);setGrp({rename:g.id})},className:'act90','aria-label':'Rename group',style:{display:'flex',flexShrink:0,color:T.sub,padding:4,borderRadius:skR(6)}},Icons.pencil(15)):null,
      g?h('button',{onClick:()=>{onGroups(gs=>gs.filter(x=>x.id!==g.id));onFeeds(list=>list.map(x=>x.groupId===g.id?{...x,groupId:null}:x))},className:'act90','aria-label':'Delete group',style:{display:'flex',flexShrink:0,color:T.danger,padding:4,borderRadius:skR(6)}},Icons.trash(15)):null,
      h('button',{onClick:()=>setEdit({groupId:g?g.id:null,name:'',url:''}),className:'act90','aria-label':'Add blog',style:{display:'flex',flexShrink:0,color:T.accent,padding:4,borderRadius:skR(6)}},Icons.plus(18)));
  };
  const digestSource=()=>{
    const out=[];
    for(const f of feeds){if(!f.feedUrl)continue;for(const e of newEntriesFor(f))out.push(f.name+': '+(e.title||'').slice(0,160))}
    if(!out.length){
      const all=[];for(const f of feeds){const c=blogFeeds[f.id];if(c&&c.entries)for(const e of c.entries)all.push({name:f.name,e})}
      all.sort((a,b)=>b.e.publishedMs-a.e.publishedMs);
      for(const{name,e}of all.slice(0,20))out.push(name+': '+(e.title||'').slice(0,160));
    }
    return out.slice(0,60);
  };
  const runDigest=async()=>{
    if(!aiReady(S)){toastFn('Connect an AI key in Settings first');return}
    const lines=digestSource();if(!lines.length){toastFn('Nothing new to summarize');return}
    setAiBusy(true);setDigest(null);
    try{const out=await aiChat(S,[
      {role:'system',content:'You turn a list of new blog posts someone follows into a short, skimmable briefing.'},
      {role:'user',content:'These are new posts from blogs I follow. Group them by theme and give me a concise briefing of 4–8 bullet points on what actually matters, then a final line starting with "Worth your time:" naming the single most important post. Respond entirely in '+(S.aiLang||'English')+'.\n\n'+lines.join('\n')}],
      1200,()=>{});
      setDigest({text:out})}
    catch(e){setDigest({err:(e&&e.message)||'Could not summarize right now'})}
    setAiBusy(false);
  };
  const totalNew=feeds.reduce((n,f)=>n+(f.feedUrl?newEntriesFor(f).length:0),0);
  const q=query.trim().toLowerCase();
  const matchQ=f=>!q||f.name.toLowerCase().includes(q);
  const sections=groups.map(g=>({g,list:feeds.filter(f=>f.groupId===g.id&&f.id!==BLOG_SAVED)}));
  const ungrouped=feeds.filter(f=>f.id!==BLOG_SAVED&&(!f.groupId||!groups.some(g=>g.id===f.groupId)));
  if(ungrouped.length)sections.push({g:null,list:ungrouped});

  const rowBtn=(icon,onClick,active,label,disabled)=>h('button',{onClick,disabled,'aria-label':label,className:'act98',style:{position:'relative',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',padding:'9px 12px',borderRadius:skR(10),background:active?T.accent:'transparent',color:active?T.onAccent:T.sub,border:'1px solid '+(active?T.accent:T.hair),opacity:disabled?.5:1}},icon);
  const rowBtnBadge=(icon,onClick,label,badge,disabled)=>h('div',{style:{position:'relative',flexShrink:0}},
    rowBtn(icon,onClick,false,label,disabled),
    badge?h('span',{style:{position:'absolute',top:-4,right:-4,minWidth:16,height:16,padding:'0 4px',borderRadius:skR(8),background:T.danger,color:'#fff',fontSize:9.5,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',pointerEvents:'none'}},badge):null);

  const mag=mode==='mag'&&(feeds.some(f=>f.feedUrl||f.id===BLOG_SAVED)||(()=>{try{return localStorage.getItem('insta_blogs_cat')==='books'}catch(e){return false}})());
  const lastFetch=Math.max(0,...feeds.map(f=>(blogFeeds[f.id]||{}).fetchedAt||0));
  return h('div',null,
    h('div',{className:'sx',style:{display:'flex',gap:8,padding:'12px 14px 4px',alignItems:'center',overflowX:'auto'}},
      feeds.length?h('div',{style:{display:'inline-flex',background:T.card,borderRadius:skR(11),padding:3,gap:2,flexShrink:0}},
        [['mag','Latest'],['manage','Manage']].map(([k,l])=>h('button',{key:k,onClick:()=>setMode(k),className:'act95',style:{padding:'6px 12px',borderRadius:skR(8),fontSize:13,fontWeight:650,background:(mode===k)?T.bg:'transparent',color:(mode===k)?T.fg:T.sub,boxShadow:mode===k?'0 1px 3px rgba(0,0,0,.12)':'none'}},l))):null,
      h('button',{onClick:pasteShared,className:'act95','aria-label':'Paste a shared link',title:'Paste a link shared with the shortcut',
        style:{flexShrink:0,display:'inline-flex',alignItems:'center',gap:6,height:32,padding:'0 12px',borderRadius:skR(16),background:hexA(T.accent,.12),color:T.accent,fontSize:13,fontWeight:650}},Icons.link(15),'Paste'),
      h('div',{style:{flex:1}}),
      rowBtn(Icons.search(17),toggleSearch,searchOpen,'Search'),
      mag?null:rowBtn(Icons.plus(17),()=>{setGName('');setGrp({})},false,'New group'),
      rowBtn(Icons.refresh(17),refreshAll,false,'Refresh all'),
      rowBtnBadge(aiBusy?h(Spinner,{T,size:15}):Icons.ai(17),runDigest,'Summarize what’s new',totalNew>0?String(totalNew):'',aiBusy),
      rowBtn(Icons.send(17),()=>setClaudeOpen(true),false,'Ask Claude about my blogs')),
    (feeds.length&&searchOpen)?h('div',{style:{padding:'0 14px 10px'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:9,background:T.search,border:'1px solid '+(q?T.accent:T.hair),borderRadius:skR(12),padding:'9px 12px'}},
        h('span',{style:{display:'flex',color:q?T.accent:T.sub,flexShrink:0}},Icons.search(17)),
        h('input',{value:query,onChange:e=>setQuery(e.target.value),placeholder:mode==='mag'?'Search posts':'Search blogs',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{flex:1,minWidth:0,border:'none',background:'transparent',color:T.fg,fontSize:15,outline:'none'}}),
        query?h('button',{onClick:()=>setQuery(''),className:'act90','aria-label':'Clear search',style:{display:'flex',color:T.sub,flexShrink:0,padding:2}},Icons.x(17)):null)):null,
    mag?h(Fragment,null,
      h(BlogsMagazine,{T,feeds,groups,blogFeeds,seen,query,busyUrl,onOpen:open,lastFetch,toastFn,onUnsave:unsavePost,
        onMarkAll:()=>{const now=Date.now();onSeen(m=>{const n={...m};feeds.forEach(f=>{n[f.id]=now});return n});toastFn('All caught up')}}),
      h('div',{style:{height:'calc(30px + '+SAFE_B+')'}})):
    h('div',{style:{padding:'2px 14px 0'}},
      (feeds.length||groups.length)?(()=>{
        const isDragging=dragOver!==-1;
        const rendered=sections.map(({g,list},gIdx)=>{
          const key=g?g.id:'_other';
          const flist=list.filter(matchQ);
          if(q&&!flist.length)return null;
          const dragThis=isDragging&&dragInfo.current.srcIdx===gIdx;
          const dropHere=isDragging&&dragOver===gIdx&&dragInfo.current.srcIdx!==gIdx;
          const itemsOpen=!(collapsed.has(key)&&!q);
          return h('div',{key,style:{opacity:dragThis?0.4:1,transition:'opacity 120ms',marginBottom:14}},
            h('div',{style:{borderRadius:999,outline:dropHere?'2px solid '+T.accent:'none',outlineOffset:3}},sectionHead(g,list,gIdx)),
            itemsOpen?h('div',{style:{marginTop:6,background:T.bg,borderRadius:skR(14),border:'1px solid '+T.hair,boxShadow:'0 1px 2px rgba(0,0,0,.04)',padding:'4px 13px 6px'}},
              flist.length?flist.map(itemRow):h('div',{style:{fontSize:13,color:T.sub,padding:'8px 4px 12px'}},'Nothing here yet — tap + to add.')):null);
        });
        return q&&!rendered.some(Boolean)?h('div',{style:{textAlign:'center',color:T.sub,fontSize:14,padding:'34px 20px'}},'No blogs match “'+query.trim()+'”.'):rendered;
      })()
        :h(EmptyState,{T,icon:Icons.rss(40),title:'No blogs yet',sub:'Add your favorite blogs and read their latest posts here, grouped the way you like.'}),
      !feeds.length?h('div',{style:{padding:'0 26px',textAlign:'center'}},
        h('button',{onClick:()=>setEdit({groupId:null,name:'',url:''}),className:'act95',style:{display:'inline-flex',alignItems:'center',gap:8,padding:'11px 22px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:600}},Icons.plus(17),'Add a blog')):null,
      h('div',{style:{height:'calc(24px + '+SAFE_B+')'}})),

    digest?h(Sheet,{T,title:'What’s new',onClose:()=>setDigest(null)},
      h('div',{style:{padding:'0 20px calc(18px + '+SAFE_B+')'}},
        digest.err?h('div',{style:{color:T.danger,fontSize:14,lineHeight:1.5}},digest.err)
          :h(Fragment,null,
            h('div',{style:{fontSize:11.5,color:T.sub,marginBottom:10}},'Summarized by '+aiModelLabel(S)),
            h('div',{style:{fontSize:15,color:T.fg,lineHeight:1.62,whiteSpace:'pre-wrap'}},digest.text),
            h('div',{style:{display:'flex',gap:8,marginTop:18}},
              h('button',{onClick:()=>{copyText(digest.text);toastFn('Copied')},className:'act95',style:{flex:1,padding:'12px',borderRadius:skR(11),background:T.card,color:T.fg,fontSize:14,fontWeight:600}},'Copy'),
              h('button',{onClick:()=>setDigest(null),className:'act95',style:{flex:1,padding:'12px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14,fontWeight:600}},'Done'))))):null,

    claudeOpen?h(BlogsClaudeSheet,{T,feeds,blogFeeds,seen,onClose:()=>setClaudeOpen(false),toastFn}):null,

    act?h(Sheet,{T,onClose:()=>setAct(null)},
      h('div',{style:{padding:'6px 20px 12px',borderBottom:'1px solid '+T.hair,fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},act.name),
      h(ARow,{T,icon:Icons.globe(21),label:'Open site',onClick:()=>{const f=act;setAct(null);onBrowse(f.site)}}),
      h(ARow,{T,icon:Icons.pencil(21),label:'Edit',onClick:()=>{const f=act;setAct(null);setEdit({id:f.id,groupId:f.groupId,name:f.name,url:f.site})}}),
      h(ARow,{T,icon:Icons.folder(21),label:'Move to group…',onClick:()=>{const f=act;setAct(null);setMoveIt(f)}}),
      h(ARow,{T,icon:Icons.trash(21),label:'Delete',danger:true,onClick:()=>{onFeeds(list=>list.filter(x=>x.id!==act.id));setAct(null)}})):null,

    moveIt?h(Sheet,{T,title:'Move to group',onClose:()=>setMoveIt(null)},
      h(ARow,{T,icon:Icons.x(21),label:'No group (Other)',onClick:()=>{onFeeds(list=>list.map(x=>x.id===moveIt.id?{...x,groupId:null}:x));setMoveIt(null)}}),
      groups.map(g=>h(ARow,{key:g.id,T,icon:Icons.folder(21),label:g.name,onClick:()=>{onFeeds(list=>list.map(x=>x.id===moveIt.id?{...x,groupId:g.id}:x));setMoveIt(null)}})),
      groups.length?null:h('div',{style:{padding:'14px 20px',color:T.sub,fontSize:13.5}},'No groups yet — create one with "New group".')):null,

    grp?h(Sheet,{T,title:grp.rename?'Rename group':'New group',onClose:()=>setGrp(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('input',{value:gName,autoFocus:true,onChange:e=>setGName(e.target.value),placeholder:'Group name (e.g. Design, Cooking)',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:12}}),
        h('button',{onClick:()=>{const nm=gName.trim()||'Group';if(grp.rename)onGroups(gs=>gs.map(g=>g.id===grp.rename?{...g,name:nm}:g));else onGroups(gs=>gs.concat([{id:uid(),name:nm}]));setGrp(null)},className:'act96',style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600}},grp.rename?'Rename':'Create'))):null,

    shared&&shared.manual?h(Sheet,{T,title:'Paste the link',onClose:()=>setShared(null)},
      h('div',{style:{padding:'0 18px 18px'}},
        h('div',{style:{fontSize:13,color:T.sub,lineHeight:1.5,marginBottom:10}},shared.denied?'iPhone didn’t let Evolve read the clipboard — next time tap the little “Paste” bubble that appears by the button. For now, tap the box and choose Paste:'
          :shared.types&&!shared.types.length?'The clipboard is empty. Share a link with the shortcut first, or tap the box and choose Paste:':'Evolve couldn’t find a link on the clipboard. Tap the box below and choose Paste:'),
        h('input',{autoFocus:true,value:shared.draft||'',onChange:e=>{const v=e.target.value;const u=urlIn(v);if(u)openShared(u);else setShared(x=>x&&{...x,draft:v})},
          placeholder:'Tap here, then Paste',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{width:'100%',boxSizing:'border-box',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'13px',fontSize:16}}),
        h('button',{onClick:()=>setShared({help:true}),style:{marginTop:14,fontSize:12.5,color:T.accent,fontWeight:600}},'Set up the share shortcut'),
        h('div',{style:{fontSize:10.5,color:T.sub,marginTop:10,opacity:.7}},'Clipboard check: '+(shared.err?shared.err:shared.types?(shared.types.join(', ')||'nothing'):'—')))):null,
    shared&&!shared.help&&!shared.manual?h(Sheet,{T,title:'Shared link',onClose:()=>setShared(null)},
      h('div',{style:{padding:'0 18px 6px'}},
        h('div',{style:{display:'flex',gap:12,alignItems:'center',padding:'10px 12px',borderRadius:skR(12),background:T.card,marginBottom:12}},
          shared.image?h('img',{src:shared.image,alt:'',style:{width:56,height:56,borderRadius:skR(8),objectFit:'cover',flexShrink:0}}):null,
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:14.5,fontWeight:650,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},shared.loading?'Reading the page…':(shared.title||domainOf(shared.url)||shared.url)),
            h('div',{style:{fontSize:12,color:T.sub,marginTop:3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},domainOf(shared.url)||shared.url)))),
      h(ARow,{T,icon:Icons.rss(20),label:'Follow this blog',sub:'Its new posts keep arriving in Blogs — pick a group next',onClick:()=>followShared(shared.url)}),
      shared.pick?h('div',{style:{padding:'4px 20px 10px'}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:8}},'Save under which label?'),
        h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginBottom:10}},
          (savedLabels.length?savedLabels:['Saved','Read later']).map(l=>h('button',{key:l,onClick:()=>saveSharedPost(shared,l),className:'act95',
            style:{padding:'9px 14px',borderRadius:skR(18),fontSize:14,fontWeight:600,background:T.card,color:T.fg,border:'1px solid '+T.hair}},l))),
        h('div',{style:{display:'flex',gap:8}},
          h('input',{value:shared.newLabel||'',onChange:e=>setShared(x=>x&&{...x,newLabel:e.target.value}),onKeyDown:e=>{if(e.key==='Enter'&&(shared.newLabel||'').trim())saveSharedPost(shared,shared.newLabel)},
            placeholder:'New label, e.g. Finance',style:{flex:1,minWidth:0,boxSizing:'border-box',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'11px 12px',fontSize:16}}),
          h('button',{disabled:!(shared.newLabel||'').trim(),onClick:()=>saveSharedPost(shared,shared.newLabel),className:'act95',
            style:{padding:'0 16px',borderRadius:skR(10),background:T.fg,color:T.bg,fontSize:14,fontWeight:650,opacity:(shared.newLabel||'').trim()?1:.4}},'Save')))
      :h(ARow,{T,icon:Icons.pin?Icons.pin(20):Icons.download(20),label:'Save just this post',sub:'Pick a label to keep it under',onClick:()=>setShared(x=>x&&{...x,pick:true})}),
      h('div',{style:{padding:'12px 20px 4px'}},h('button',{onClick:()=>setShared({help:true}),style:{fontSize:12.5,color:T.accent,fontWeight:600}},'How the share shortcut works'))):null,
    shared&&shared.help?h(Sheet,{T,title:'Share to Blogs from any app',onClose:()=>setShared(null),maxH:'92%'},
      h('div',{style:{padding:'0 20px 18px',fontSize:14,color:T.fg,lineHeight:1.55}},

        h('div',{style:{color:T.sub,fontSize:13,marginBottom:12}},'One-time setup in the Shortcuts app (about a minute). After that: in any app tap Share → “Send to Evolve Blogs”, open Evolve, go to Blogs and tap Paste.'),
        ['Open the Shortcuts app and tap + to make a new shortcut. Name it “Send to Evolve Blogs”.',
         'Tap the ⓘ (Details) at the bottom and turn on “Show in Share Sheet”. Then set what it receives to URLs, Safari web pages and Text (turn the rest off).',
         'Add the action “Get URLs from Input”. It uses the Shortcut Input.',
         'Add the action “Get Item from List” and leave it on First Item.',
         'Add the action “Text” and put the “Item from List” variable in it (so the link is copied as plain text).',
         'Add the action “Copy to Clipboard” — it copies the Text.',
         'Add the action “Show Notification” with the text: Link copied — open Evolve › Blogs › Paste.',
         'Tap Done. Try it: in Safari, tap Share, scroll the app row, tap “Send to Evolve Blogs” (tap Edit Actions there to move it up).'
        ].map((t,i)=>h('div',{key:i,style:{display:'flex',gap:12,padding:'9px 0',borderTop:i?'1px solid '+T.hair:'none'}},
          h('span',{style:{width:24,height:24,borderRadius:skR(12),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:T.fg,color:T.bg,fontSize:12.5,fontWeight:700}},String(i+1)),
          h('span',{style:{flex:1}},t))),
        h('div',{style:{fontSize:12,color:T.sub,marginTop:12}},'Why the extra step: iPhone doesn’t let a shortcut hand links to a home-screen app like this one, so the link travels by the clipboard. When you tap Paste, iPhone may ask to allow pasting — tap Allow Paste.'))):null,
    edit?h(Sheet,{T,title:edit.id?'Edit blog':'Add blog',onClose:()=>setEdit(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('input',{value:edit.name,onChange:e=>setEdit({...edit,name:e.target.value}),placeholder:'Name (optional)',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:10}}),
        h('input',{value:edit.url,onChange:e=>setEdit({...edit,url:e.target.value}),placeholder:'Blog URL or feed (https://…)',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          onKeyDown:e=>{if(e.key==='Enter')saveFeed(edit)},
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:6}}),
        h('div',{style:{fontSize:11.5,color:T.sub,marginBottom:12,lineHeight:1.45}},'Paste a blog homepage — we\'ll find its feed automatically. Sites without a feed open in the browser.'),
        !edit.id&&groups.length?h('div',{style:{marginBottom:12}},
          h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:6}},'Group'),
          h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto'}},
            [{id:null,name:'No group'}].concat(groups).map(g=>{const on=(edit.groupId||null)===g.id;
              return h('button',{key:g.id||'_none',onClick:()=>setEdit({...edit,groupId:g.id}),className:'act95',style:{flexShrink:0,padding:'7px 12px',borderRadius:skR(15),fontSize:13,fontWeight:600,
                background:on?T.fg:'transparent',color:on?T.bg:T.fg,border:'1px solid '+(on?T.fg:T.hair)}},g.name)}))):null,
        h('button',{onClick:()=>saveFeed(edit),disabled:busy||!normalizeUrl(edit.url),className:'act96',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:8,width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600,opacity:(busy||!normalizeUrl(edit.url))?.6:1}},busy?h(Spinner,{T,size:15}):null,busy?'Finding feed…':(edit.id?'Save':'Add')))):null);
}

/* ============================== notes & tags views ============================== */
function EmptyState({T,icon,title,sub}){
  return h('div',{style:{padding:'80px 40px',textAlign:'center',color:T.sub}},
    h('div',{style:{display:'flex',justifyContent:'center',marginBottom:14,opacity:.5}},icon),
    h('div',{style:{fontSize:16.5,fontWeight:600,color:T.meta,marginBottom:6}},title),
    h('div',{style:{fontSize:13.5,lineHeight:1.5}},sub));
}

/* ============================== photos / media ============================== */
function MediaThumb({T,m,onClick,onLongPress}){
  const [url,setUrl]=useState('');
  const lp=useLongPress(onLongPress);
  useEffect(()=>{
    if(m.kind!=='image'||!m.blob){setUrl('');return}
    const u=URL.createObjectURL(m.blob);setUrl(u);
    return()=>URL.revokeObjectURL(u);
  },[m.blob]);
  return h('div',Object.assign({onClick},lp,{style:{position:'relative',paddingTop:'100%',borderRadius:skR(10),overflow:'hidden',background:T.thumbBg||T.card,cursor:'pointer'}}),
    m.kind==='image'&&url
      ?h('img',{src:url,alt:m.caption||m.name,style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}})
      :h('div',{style:{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:6,padding:8,color:T.sub}},
        Icons.file(30),h('div',{style:{fontSize:10.5,textAlign:'center',overflow:'hidden',maxHeight:28,lineHeight:1.2,wordBreak:'break-word'}},m.name)),
    m.pinned?h('div',{style:{position:'absolute',top:5,left:5,color:'#fff',filter:'drop-shadow(0 1px 2px rgba(0,0,0,.55))',display:'flex'}},Icons.pin(14,true)):null,
    m.favorite?h('div',{style:{position:'absolute',top:5,right:5,color:'#fff',filter:'drop-shadow(0 1px 2px rgba(0,0,0,.55))',display:'flex'}},Icons.heart(15,true)):null,
    m.caption?h('div',{style:{position:'absolute',left:0,right:0,bottom:0,padding:'14px 6px 5px',fontSize:11,color:'#fff',background:'linear-gradient(transparent,rgba(0,0,0,.6))',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},m.caption):null
  );
}

function PhotoEditor({T,m,onSave,onClose}){
  const isImage=m.kind==='image';
  const [caption,setCaption]=useState(m.caption||'');
  const [blob,setBlob]=useState(m.blob);
  const [url,setUrl]=useState('');
  const [crop,setCrop]=useState(null); // {x,y,w,h} in displayed px
  const [busy,setBusy]=useState(false);
  const imgRef=useRef(null),drag=useRef(null);
  const dirty=blob!==m.blob||caption!==(m.caption||'');
  useEffect(()=>{
    if(!isImage||!blob){setUrl('');return}
    const u=URL.createObjectURL(blob);setUrl(u);
    return()=>URL.revokeObjectURL(u);
  },[blob]);
  const loadImg=u=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=u});
  const toBlob=cv=>new Promise(res=>cv.toBlob(b=>res(b),m.mime==='image/png'?'image/png':'image/jpeg',0.92));
  const rotate=async dir=>{ // dir: +1 cw, -1 ccw
    setBusy(true);
    try{
      const u=URL.createObjectURL(blob);const img=await loadImg(u);URL.revokeObjectURL(u);
      const cv=document.createElement('canvas');cv.width=img.naturalHeight;cv.height=img.naturalWidth;
      const ctx=cv.getContext('2d');
      ctx.translate(cv.width/2,cv.height/2);ctx.rotate(dir*Math.PI/2);ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);
      setBlob(await toBlob(cv));setCrop(null);
    }catch(e){}
    setBusy(false);
  };
  const applyCrop=async()=>{
    if(!crop||crop.w<10||crop.h<10){setCrop(null);return}
    setBusy(true);
    try{
      const img=imgRef.current,r=img.getBoundingClientRect();
      const sx=img.naturalWidth/r.width,sy=img.naturalHeight/r.height;
      const cv=document.createElement('canvas');
      cv.width=Math.max(1,Math.round(crop.w*sx));cv.height=Math.max(1,Math.round(crop.h*sy));
      const u=URL.createObjectURL(blob);const im=await loadImg(u);URL.revokeObjectURL(u);
      cv.getContext('2d').drawImage(im,crop.x*sx,crop.y*sy,crop.w*sx,crop.h*sy,0,0,cv.width,cv.height);
      setBlob(await toBlob(cv));setCrop(null);
    }catch(e){}
    setBusy(false);
  };
  const cStart=e=>{const r=imgRef.current.getBoundingClientRect();const p=e.touches?e.touches[0]:e;drag.current={x0:p.clientX-r.left,y0:p.clientY-r.top,r};setCrop({x:drag.current.x0,y:drag.current.y0,w:0,h:0})};
  const cMove=e=>{if(!drag.current)return;const p=e.touches?e.touches[0]:e,r=drag.current.r;const x=clamp(p.clientX-r.left,0,r.width),y=clamp(p.clientY-r.top,0,r.height),x0=drag.current.x0,y0=drag.current.y0;setCrop({x:Math.min(x,x0),y:Math.min(y,y0),w:Math.abs(x-x0),h:Math.abs(y-y0)})};
  const cEnd=()=>{drag.current=null;setCrop(c=>c&&(c.w<10||c.h<10)?null:c)};
  const tbBtn=(icon,label,onClick,disabled)=>h('button',{onClick,disabled,className:'act90',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:4,color:T.fg,fontSize:11,opacity:disabled?.4:1,flex:1,padding:'8px 0'}},icon,label);
  return h('div',{style:{position:'fixed',inset:0,zIndex:80,background:T.bg,color:T.fg,display:'flex',flexDirection:'column',paddingTop:SAFE_T}},
    h('div',{style:{display:'flex',alignItems:'center',padding:'8px 12px',flexShrink:0}},
      h('button',{onClick:onClose,className:'act90',style:{color:T.sub,fontSize:15.5,padding:6}},'Cancel'),
      h('div',{style:{flex:1,textAlign:'center',fontSize:16,fontWeight:600}},'Edit'),
      h('button',{onClick:()=>onSave({caption,blob:blob!==m.blob?blob:undefined}),disabled:!dirty||busy,className:'act90',style:{color:dirty&&!busy?T.accent:T.sub,fontSize:15.5,fontWeight:600,padding:6}},'Save')),
    h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'0 16px'}},
      isImage&&url?h('div',{style:{position:'relative',userSelect:'none',touchAction:'none',margin:'4px auto 12px',display:'flex',justifyContent:'center'}},
        h('div',{style:{position:'relative',display:'inline-block'},onMouseDown:cStart,onMouseMove:cMove,onMouseUp:cEnd,onTouchStart:cStart,onTouchMove:cMove,onTouchEnd:cEnd},
          h('img',{ref:imgRef,src:url,alt:'',draggable:false,style:{maxWidth:'100%',maxHeight:'52vh',display:'block',borderRadius:skR(8)}}),
          crop?h('div',{style:{position:'absolute',left:crop.x,top:crop.y,width:crop.w,height:crop.h,border:'2px solid #fff',boxShadow:'0 0 0 9999px rgba(0,0,0,.45)',pointerEvents:'none'}}):null)
      ):h('div',{style:{padding:'40px 0',textAlign:'center',color:T.sub}},Icons.file(46),h('div',{style:{marginTop:10,fontSize:14}},m.name)),
      busy?h('div',{style:{textAlign:'center',color:T.sub,fontSize:13,marginBottom:10}},'Working…'):null,
      h('div',{style:{fontSize:12.5,color:T.sub,marginBottom:6,fontWeight:600,letterSpacing:'.03em',textTransform:'uppercase'}},'Caption'),
      h('input',{value:caption,onChange:e=>setCaption(e.target.value),placeholder:'Add a caption',
        style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'11px 13px',fontSize:15,marginBottom:16}})),
    isImage?h('div',{style:{flexShrink:0,borderTop:'1px solid '+T.hair,display:'flex',padding:'4px 8px calc(6px + '+SAFE_B+')'}},
      tbBtn(Icons.rotate(22),'Left',()=>rotate(-1),busy),
      tbBtn(h('span',{style:{transform:'scaleX(-1)',display:'flex'}},Icons.rotate(22)),'Right',()=>rotate(1),busy),
      crop&&crop.w>10?tbBtn(Icons.crop(22),'Apply crop',applyCrop,busy):tbBtn(Icons.crop(22),'Drag to crop',()=>{},true)
    ):h('div',{style:{paddingBottom:SAFE_B}}));
}

function PhotosView({T,S,media,albums,onPick,onPickToAlbum,onUpdate,onDelete,onAddAlbum,onRenameAlbum,onDeleteAlbum,toastFn}){
  const [tab,setTab]=useState('all'); // all | albums | favourites
  const [openAlbum,setOpenAlbum]=useState(null); // albumId being viewed
  const [actM,setActM]=useState(null); // media for action sheet
  const [moveM,setMoveM]=useState(null); // media for move-to-album sheet
  const [editM,setEditM]=useState(null); // media being edited
  const [mkAlbum,setMkAlbum]=useState(null); // {forMedia?} create-album sheet
  const [albName,setAlbName]=useState('');
  const [viewer,setViewer]=useState(null); // media for fullscreen view
  const [addMenu,setAddMenu]=useState(null); // albumId — "add to album" chooser
  const [addExisting,setAddExisting]=useState(null); // albumId — pick existing photos
  const [sel,setSel]=useState({}); // selected media ids in the existing-photo picker
  const sortP=arr=>arr.slice().sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||(b.addedAt||0)-(a.addedAt||0));

  const tabBtn=(id,label)=>h('button',{onClick:()=>{setTab(id);setOpenAlbum(null)},className:'act95',style:{flex:1,padding:'9px 0',fontSize:14,fontWeight:tab===id?600:500,color:tab===id?T.fg:T.sub,borderBottom:'2px solid '+(tab===id?T.fg:'transparent')}},label);
  const grid=items=>items.length
    ?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:5,padding:'8px'}},
      items.map(m=>h(MediaThumb,{key:m.id,T,m,onClick:()=>setViewer(m),onLongPress:()=>setActM(m)})))
    :h(EmptyState,{T,icon:Icons.image(40),title:'No photos yet',sub:'Tap + and choose Take photo, Photo library, or Upload files to add images and documents here.'});

  let content;
  if(tab==='all')content=grid(sortP(media));
  else if(tab==='favourites')content=grid(sortP(media.filter(m=>m.favorite)));
  else{ // albums
    if(openAlbum){
      const al=albums.find(a=>a.id===openAlbum);
      content=h('div',null,
        h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'8px 12px'}},
          h('button',{onClick:()=>setOpenAlbum(null),className:'act90',style:{display:'flex',color:T.fg}},Icons.back(20)),
          h('div',{style:{fontSize:16,fontWeight:600,flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},al?al.name:'Album'),
          h('button',{onClick:()=>setAddMenu(openAlbum),className:'act90',style:{display:'flex',color:T.accent},title:'Add photos'},Icons.plus(21)),
          h('button',{onClick:()=>{setAlbName(al?al.name:'');setMkAlbum({rename:openAlbum})},className:'act90',style:{display:'flex',color:T.sub}},Icons.pencil(19)),
          h('button',{onClick:()=>{onDeleteAlbum(openAlbum);setOpenAlbum(null);toastFn('Album deleted')},className:'act90',style:{display:'flex',color:T.danger}},Icons.trash(19))),
        grid(sortP(media.filter(m=>m.albumId===openAlbum))));
    }else{
      content=h('div',null,
        h('button',{onClick:()=>{setAlbName('');setMkAlbum({})},className:'act98',style:{display:'flex',alignItems:'center',gap:10,width:'calc(100% - 16px)',margin:'10px 8px',padding:'13px 14px',borderRadius:skR(11),border:'1px dashed '+T.hair,color:T.fg,fontSize:15,fontWeight:500}},Icons.plus(19),'New album'),
        albums.length?h('div',{style:{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:10,padding:'2px 8px 8px'}},
          albums.map(al=>{const ms=sortP(media.filter(m=>m.albumId===al.id));const cover=ms.find(m=>m.kind==='image');
            return h('button',{key:al.id,onClick:()=>setOpenAlbum(al.id),className:'act96',style:{textAlign:'left',background:'none'}},
              h('div',{style:{position:'relative',paddingTop:'72%',borderRadius:skR(11),overflow:'hidden',background:T.card}},
                cover?h(AlbumCover,{m:cover}):h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub}},Icons.image(30))),
              h('div',{style:{fontSize:14,fontWeight:600,color:T.fg,marginTop:6,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},al.name),
              h('div',{style:{fontSize:12,color:T.sub}},ms.length+(ms.length===1?' item':' items')));
          }))
          :h('div',{style:{padding:'30px 30px',textAlign:'center',color:T.sub,fontSize:13.5,lineHeight:1.5}},'Create an album to group photos. Long-press any photo and choose "Move to album".'));
    }
  }
  const isImg=actM&&actM.kind==='image';
  return h('div',null,
    h('div',{style:{display:'flex',borderBottom:'1px solid '+T.hair,position:'sticky',top:0,background:T.bar,...(window.InstaSkins?InstaSkins.frost(T):{}),zIndex:2}},
      tabBtn('all','All photos'),tabBtn('albums','Albums'),tabBtn('favourites','Favourites')),
    content,
    h('div',{style:{height:'calc(30px + '+SAFE_B+')'}}),

    viewer?h(MediaViewer,{T,m:viewer,onClose:()=>setViewer(null),onActions:()=>{const mm=viewer;setViewer(null);setActM(mm)}}):null,

    actM?h(Sheet,{T,onClose:()=>setActM(null)},
      h('div',{style:{padding:'6px 20px 12px',borderBottom:'1px solid '+T.hair,fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},actM.caption||actM.name),
      h(ARow,{T,icon:Icons.pin(21,actM.pinned),label:actM.pinned?'Unpin':'Pin to top',onClick:()=>{onUpdate(actM.id,m=>({pinned:!m.pinned}));setActM(null)}}),
      h(ARow,{T,icon:Icons.heart(21,actM.favorite),label:actM.favorite?'Remove favourite':'Add to favourites',onClick:()=>{onUpdate(actM.id,m=>({favorite:!m.favorite}));setActM(null)}}),
      (isImg||/pdf/i.test(actM.mime||''))&&window.InstaOCR?h(ARow,{T,icon:Icons.file(21),label:'Extract text (OCR)',sub:'Turn it into a searchable article',onClick:()=>{const mm=actM;setActM(null);
        window.dispatchEvent(new CustomEvent('insta-ocr-open',{detail:{files:[new File([mm.blob],mm.name||'scan',{type:mm.mime||'image/jpeg'})]}}))}}):null,
      h(ARow,{T,icon:Icons.folder(21),label:'Move to album…',onClick:()=>{const mm=actM;setActM(null);setMoveM(mm)}}),
      h(ARow,{T,icon:Icons.pencil(21),label:isImg?'Edit (caption · crop · rotate)':'Edit caption',onClick:()=>{const mm=actM;setActM(null);setEditM(mm)}}),
      h(ARow,{T,icon:Icons.trash(21),label:'Delete',danger:true,onClick:()=>{onDelete(actM.id);setActM(null)}})):null,

    moveM?h(Sheet,{T,title:'Move to album',onClose:()=>setMoveM(null)},
      h(ARow,{T,icon:Icons.plus(21),label:'New album…',onClick:()=>{const mm=moveM;setMoveM(null);setAlbName('');setMkAlbum({forMedia:mm.id})}}),
      moveM.albumId?h(ARow,{T,icon:Icons.x(21),label:'Remove from album',onClick:()=>{onUpdate(moveM.id,{albumId:null});setMoveM(null);toastFn('Removed from album')}}):null,
      albums.map(al=>h(ARow,{key:al.id,T,icon:Icons.folder(21),label:al.name,onClick:()=>{onUpdate(moveM.id,{albumId:al.id});setMoveM(null);toastFn('Moved to '+al.name)}})),
      albums.length?null:h('div',{style:{padding:'14px 20px',color:T.sub,fontSize:13.5}},'No albums yet — create one above.')):null,

    mkAlbum?h(Sheet,{T,title:mkAlbum.rename?'Rename album':'New album',onClose:()=>setMkAlbum(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('input',{value:albName,autoFocus:true,onChange:e=>setAlbName(e.target.value),placeholder:'Album name',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:12}}),
        h('button',{onClick:async()=>{const nm=albName.trim()||'New album';
            if(mkAlbum.rename){onRenameAlbum(mkAlbum.rename,nm)}
            else{const id=await onAddAlbum(nm);if(mkAlbum.forMedia){onUpdate(mkAlbum.forMedia,{albumId:id});toastFn('Moved to '+nm)}else{setTab('albums');setOpenAlbum(id)}}
            setMkAlbum(null)},className:'act96',style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600}},mkAlbum.rename?'Rename':'Create')) ):null,

    editM?h(PhotoEditor,{T,m:editM,onClose:()=>setEditM(null),onSave:patch=>{onUpdate(editM.id,patch.blob?{caption:patch.caption,blob:patch.blob}:{caption:patch.caption});setEditM(null);toastFn('Saved')}}):null,

    addMenu?h(Sheet,{T,title:'Add to album',onClose:()=>setAddMenu(null)},
      h(ARow,{T,icon:Icons.camera(21),label:'Take photo',sub:'Capture straight into this album',onClick:()=>{const id=addMenu;setAddMenu(null);onPickToAlbum(id,'image/*','environment')}}),
      h(ARow,{T,icon:Icons.image(21),label:'Upload photos / files',sub:'Add new files to this album',onClick:()=>{const id=addMenu;setAddMenu(null);onPickToAlbum(id,'')}}),
      h(ARow,{T,icon:Icons.folder(21),label:'Add from existing photos',sub:'Pick from photos you already have',onClick:()=>{const id=addMenu;setAddMenu(null);setSel({});setAddExisting(id)}})):null,

    addExisting?(()=>{const avail=sortP(media.filter(m=>m.albumId!==addExisting));const ids=Object.keys(sel).filter(k=>sel[k]);
      return h(Sheet,{T,maxH:'90%',onClose:()=>setAddExisting(null)},
        h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'4px 16px 10px',borderBottom:'1px solid '+T.hair}},
          h('button',{onClick:()=>setAddExisting(null),className:'act90',style:{color:T.sub,fontSize:15,padding:6}},'Cancel'),
          h('div',{style:{flex:1,textAlign:'center',fontSize:15,fontWeight:600}},'Add photos'),
          h('button',{onClick:()=>{ids.forEach(id=>onUpdate(id,{albumId:addExisting}));setAddExisting(null);toastFn(ids.length+(ids.length===1?' photo added':' photos added'))},disabled:!ids.length,className:'act90',style:{color:ids.length?T.accent:T.sub,fontSize:15,fontWeight:600,padding:6}},'Add'+(ids.length?' ('+ids.length+')':''))),
        avail.length?h('div',{className:'sy',style:{overflowY:'auto',maxHeight:'66vh'}},
          h('div',{style:{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:5,padding:'8px'}},
            avail.map(m=>h('div',{key:m.id,style:{position:'relative'}},
              h(MediaThumb,{T,m,onClick:()=>setSel(s=>Object.assign({},s,{[m.id]:!s[m.id]})),onLongPress:()=>{}}),
              h('div',{style:{position:'absolute',top:6,right:6,color:sel[m.id]?T.accent:'#fff',filter:'drop-shadow(0 1px 2px rgba(0,0,0,.6))',display:'flex',pointerEvents:'none'}},Icons.checkCircle(20,!!sel[m.id]))))))
          :h('div',{style:{padding:'30px 24px',textAlign:'center',color:T.sub,fontSize:13.5,lineHeight:1.5}},'No other photos to add. Use Take photo or Upload to add new ones.'));
    })():null
  );
}

function AlbumCover({m}){
  const [url,setUrl]=useState('');
  useEffect(()=>{if(!m||!m.blob)return;const u=URL.createObjectURL(m.blob);setUrl(u);return()=>URL.revokeObjectURL(u)},[m&&m.blob]);
  return url?h('img',{src:url,alt:'',style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}}):null;
}

function MediaViewer({T,m,onClose,onActions}){
  const [url,setUrl]=useState('');
  const [z,setZ]=useState({s:1,x:0,y:0}); // scale + pan offset (px)
  const g=useRef({});        // active gesture
  const lastTap=useRef(0);
  useEffect(()=>{if(!m||!m.blob)return;const u=URL.createObjectURL(m.blob);setUrl(u);return()=>URL.revokeObjectURL(u)},[m&&m.blob]);
  useEffect(()=>{setZ({s:1,x:0,y:0})},[m&&m.id]); // reset zoom when the photo changes
  const isImage=m.kind==='image';
  const setScale=ns=>setZ(p=>{const s=clamp(ns,1,5);return s<=1?{s:1,x:0,y:0}:{s,x:p.x,y:p.y}});
  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const tStart=e=>{
    if(e.touches.length===2)g.current={mode:'pinch',d0:dist(e.touches)||1,s0:z.s};
    else if(e.touches.length===1)g.current={mode:'pan',x0:e.touches[0].clientX,y0:e.touches[0].clientY,zx:z.x,zy:z.y,moved:false};
  };
  const tMove=e=>{
    const c=g.current;if(!c.mode)return;
    if(c.mode==='pinch'&&e.touches.length===2){e.preventDefault();setScale(c.s0*dist(e.touches)/c.d0)}
    else if(c.mode==='pan'&&e.touches.length===1&&z.s>1){e.preventDefault();const dx=e.touches[0].clientX-c.x0,dy=e.touches[0].clientY-c.y0;if(Math.abs(dx)+Math.abs(dy)>4)c.moved=true;setZ(p=>({...p,x:c.zx+dx,y:c.zy+dy}))}
  };
  const tEnd=e=>{
    const c=g.current;g.current={};
    if(c.mode==='pan'&&!c.moved){ // tap → double-tap toggles zoom
      const now=Date.now();
      if(now-lastTap.current<300){lastTap.current=0;setZ(p=>p.s>1?{s:1,x:0,y:0}:{s:2.5,x:0,y:0})}
      else lastTap.current=now;
    }
  };
  const zoomed=z.s>1.01;
  const ctlBtn=(label,onClick,dis)=>h('button',{onClick,disabled:dis,className:'act90',style:{color:'#fff',opacity:dis?.35:1,width:34,height:34,display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,fontWeight:500,lineHeight:1}},label);
  return h('div',{style:{position:'fixed',inset:0,zIndex:78,background:'rgba(0,0,0,.96)',display:'flex',flexDirection:'column',paddingTop:SAFE_T}},
    h('div',{style:{display:'flex',alignItems:'center',padding:'8px 12px'}},
      h('button',{onClick:onClose,className:'act90',style:{color:'#fff',display:'flex',padding:6}},Icons.x(24)),
      h('div',{style:{flex:1}}),
      isImage?ctlBtn('−',()=>setScale(z.s-0.5),!zoomed):null,
      isImage?ctlBtn('+',()=>setScale(z.s+0.5),z.s>=5):null,
      h('button',{onClick:onActions,className:'act90',style:{color:'#fff',display:'flex',padding:6}},Icons.dots(24))),
    h('div',{onClick:()=>{if(!zoomed)onClose()},style:{flex:1,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',padding:'0 8px'}},
      isImage&&url
        ?h('img',{src:url,alt:m.caption||m.name,onClick:e=>e.stopPropagation(),draggable:false,
          onTouchStart:tStart,onTouchMove:tMove,onTouchEnd:tEnd,
          style:{maxWidth:'100%',maxHeight:'100%',objectFit:'contain',touchAction:'none',willChange:'transform',transform:'translate('+z.x+'px,'+z.y+'px) scale('+z.s+')',transition:g.current.mode?'none':'transform .18s ease'}})
        :h('div',{style:{textAlign:'center',color:'#fff'}},Icons.file(60),h('div',{style:{marginTop:12,fontSize:15}},m.name),
          url?h('a',{href:url,download:m.name,onClick:e=>e.stopPropagation(),style:{display:'inline-block',marginTop:16,color:'#fff',border:'1px solid rgba(255,255,255,.5)',borderRadius:skR(10),padding:'9px 18px',fontSize:14}},'Open / download'):null)),
    m.caption&&isImage?h('div',{style:{color:'#fff',textAlign:'center',padding:'10px 20px calc(14px + '+SAFE_B+')',fontSize:14,lineHeight:1.4}},m.caption):h('div',{style:{height:'calc(10px + '+SAFE_B+')'}}));
}

/* ============================== daily brief ============================== */
/* Social accounts in My Routine. Bluesky, Mastodon, Reddit and Substack publish real feeds; Instagram,
   X and Threads don't, so the GitHub feed job makes one for each with a free bridge (FxTwitter for X,
   RSS-Bridge, RSSHub; scripts/bridge-social.mjs) and My Routine reads it from the social-feed branch. An RSS.app link
   pasted into the account is the backup. With no posts at all they show as a live profile card built from
   the platform's own embed. Stored as an 'rss' source (with a feed link) or 'link' source (without), plus
   platform + handle. */
/* a Substack is <name>.substack.com, or its own domain (stored as the host, e.g. www.slowboring.com) */
const substackSite=h=>{const v=String(h||'').trim();return v?(v.indexOf('.')>=0?'https://'+v:'https://'+v+'.substack.com'):''};
const SOCIAL={
  instagram:{label:'Instagram',c:'#d6249f',profile:h=>'https://www.instagram.com/'+h+'/',embed:h=>'https://www.instagram.com/'+encodeURIComponent(h)+'/embed/',bridge:h=>'https://rsshub.app/instagram/user/'+h},
  x:{label:'X',c:'#111111',profile:h=>'https://x.com/'+h,embed:h=>'https://syndication.twitter.com/srv/timeline-profile/screen-name/'+encodeURIComponent(h)+'?dnt=true',bridge:h=>'https://rsshub.ktachibana.party/twitter/user/'+h},
  threads:{label:'Threads',c:'#101010',profile:h=>'https://www.threads.net/@'+h,embed:null,bridge:h=>'https://rsshub.ktachibana.party/threads/'+h},
  bluesky:{label:'Bluesky',c:'#1185fe',profile:h=>'https://bsky.app/profile/'+h,feed:h=>'https://bsky.app/profile/'+h+'/rss'},
  mastodon:{label:'Mastodon',c:'#6364ff',profile:h=>{const m=/^@?([^@\s]+)@([^@\s]+)$/.exec(h);return m?'https://'+m[2]+'/@'+m[1]:''},feed:h=>{const m=/^@?([^@\s]+)@([^@\s]+)$/.exec(h);return m?'https://'+m[2]+'/@'+m[1]+'.rss':''}},
  reddit:{label:'Reddit',c:'#ff4500',profile:h=>'https://www.reddit.com/'+h+'/',feed:h=>'https://www.reddit.com/'+h.replace(/^u\//,'user/')+'/.rss'},
  substack:{label:'Substack',c:'#ff6719',profile:h=>substackSite(h),feed:h=>substackSite(h)?substackSite(h)+'/feed':''}
};
function socialHandle(p,raw){
  let v=String(raw||'').trim().replace(/[?#].*$/,'').replace(/\/+$/,'');
  if(p==='reddit'){const m=/reddit\.com\/(r|u|user)\/([\w-]+)/i.exec(v);if(m)return(m[1].toLowerCase()==='r'?'r/':'u/')+m[2];v=v.replace(/^\//,'');return/^(r|u)\//i.test(v)?v:'r/'+v.replace(/^r\//i,'')}
  if(p==='mastodon'){const m=/^https?:\/\/([^/]+)\/@([\w.]+)/i.exec(v);if(m)return m[2]+'@'+m[1];return v.replace(/^@/,'')}
  if(p==='bluesky'){const m=/bsky\.app\/profile\/([^/]+)/i.exec(v);return(m?m[1]:v).replace(/^@/,'')}
  if(p==='substack')return substackHandle(v);
  const m=/(?:instagram\.com|x\.com|twitter\.com|threads\.net)\/@?([\w.]+)/i.exec(v);
  return(m?m[1]:v).replace(/^@/,'');
}
/* "noahpinion", "@noahpinion", "noahpinion.substack.com", "https://substack.com/@noahpinion",
   "https://www.slowboring.com/p/some-post" → "noahpinion" / "www.slowboring.com" ('' if unreadable) */
function substackHandle(raw){
  let v=String(raw||'').trim().replace(/[?#].*$/,'');
  let m=/substack\.com\/@([\w-]+)/i.exec(v);if(m)return m[1].toLowerCase();
  m=/^(?:https?:\/\/)?([\w-]+)\.substack\.com\b/i.exec(v);if(m&&!/^(www|open|on|support|substack)$/i.test(m[1]))return m[1].toLowerCase();
  m=/^https?:\/\/([^/\s]+\.[a-z]{2,})(\/|$)/i.exec(v);if(m&&!/(^|\.)substack\.com$/i.test(m[1]))return m[1].toLowerCase();
  v=v.replace(/^@/,'');return/^[a-z0-9][\w-]{0,62}$/i.test(v)?v.toLowerCase():'';
}
const BRIEF_KIND={youtube:{c:'#d4564a',ic:s=>Icons.video(s)},telegram:{c:'#3aa0e0',ic:s=>Icons.send(s)},rss:{c:'#e8801f',ic:s=>Icons.rss(s)}};
/* "2h ago" style stamp — a routine is about recency, so an absolute date only
   earns its place once an item is older than a day. */
function fmtAgo(ts){
  if(!ts)return'';
  const m=Math.floor((Date.now()-ts)/60000);
  if(m<1)return'just now';
  if(m<60)return m+'m ago';
  const hr=Math.floor(m/60);if(hr<24)return hr+'h ago';
  const d=Math.floor(hr/24);if(d===1)return'yesterday';
  if(d<7)return d+'d ago';
  return fmtDateShort(ts);
}
/* Feed titles arrive padded with channel branding and hashtag tails
   ("Real title | Telugu Podcast | Raw Talks With VK | #shorts #telugushorts").
   The source name is already the section header, so strip that boilerplate for
   display only — the stored title is never touched, and if stripping would
   leave nothing readable we keep the original. */
const normTitleSeg=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
const GENERIC_SEG=/^(shorts?|ytshorts?|podcasts?|telugupodcasts?|reels?|trending|viral|status|shortsfeed|shortvideo)$/;
function cleanEntryTitle(title,sourceName){
  const raw=String(title||'').trim();
  if(!raw)return'';
  const src=normTitleSeg(sourceName);
  const junk=seg=>{
    const t=seg.trim();
    if(!t)return true;
    if(/^(#[\p{L}\p{N}_]+[\s]*)+$/u.test(t))return true; // a pure run of hashtags
    const n=normTitleSeg(t);
    if(!n)return true;
    if(GENERIC_SEG.test(n))return true;
    if(src&&n.length>2&&(n===src||src.indexOf(n)>=0||n.indexOf(src)>=0))return true;
    return false;
  };
  const segs=raw.split('|').map(x=>x.trim()).filter(Boolean);
  const kept=segs.filter(seg=>!junk(seg));
  let out=kept.join(' — ').trim();
  out=out.replace(/(\s*#[\p{L}\p{N}_]+)+\s*$/u,'').trim(); // trailing hashtag tail
  if(normTitleSeg(out))return out;
  // Everything read as boilerplate (e.g. an emoji-only title). Fall back to the
  // most substantive single segment rather than replaying the raw pipe soup.
  let best='';
  for(const seg of segs)if(normTitleSeg(seg).length>normTitleSeg(best).length)best=seg;
  return best||raw;
}
/* Recover a thumbnail for history entries snapshotted before thumbs were kept. */
function entryThumb(e){
  if(e&&e.thumb)return e.thumb;
  const m=/(?:v=|youtu\.be\/|\/shorts\/)([A-Za-z0-9_-]{6,})/.exec((e&&e.url)||'');
  return m?'https://i.ytimg.com/vi/'+m[1]+'/hqdefault.jpg':'';
}
/* One update from a routine source. The live feed uses the full-bleed
   "cinematic" card — cover art, gradient scrim, title set over the image —
   because catching up on what's new is the whole point of this screen. History
   uses the compact variant so a long catch-up backlog stays scannable. */
function RoutineEntryCard({T,entry,kind,sourceName,onOpen,compact}){
  const K=BRIEF_KIND[kind]||BRIEF_KIND.rss;
  const thumb=entryThumb(entry);
  const title=cleanEntryTitle(entry.title,sourceName)||'Update';
  const when=fmtAgo(entry.publishedMs);
  const play=kind==='youtube'?h('span',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',filter:'drop-shadow(0 1px 4px rgba(0,0,0,.7))',pointerEvents:'none'}},Icons.play(compact?18:30,true)):null;
  const img=h('img',{src:thumb,alt:'',loading:'lazy',style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',display:'block'},onError:ev=>{ev.target.style.opacity=0}});
  if(compact){
    return h('button',{onClick:onOpen,className:'act98',style:{display:'flex',gap:thumb?0:8,width:'100%',textAlign:'left',background:T.card,borderRadius:skR(10),overflow:'hidden',alignItems:thumb?'stretch':'flex-start',padding:thumb?0:'8px 10px'}},
      thumb?h('div',{style:{width:112,flexShrink:0,position:'relative',background:T.thumbBg,aspectRatio:'16 / 9'}},img,play)
        :h('span',{style:{color:K.c,marginTop:1,flexShrink:0,display:'flex'}},K.ic(13)),
      h('div',{style:{flex:1,minWidth:0,padding:thumb?'7px 11px':0}},
        h('div',{style:{fontSize:13,fontWeight:500,color:T.fg,lineHeight:1.35,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},title),
        when?h('div',{style:{fontSize:11,color:T.sub,marginTop:4}},when):null));
  }
  if(!thumb){
    return h('button',{onClick:onOpen,className:'act98',style:{display:'flex',gap:9,width:'100%',textAlign:'left',background:T.card,borderRadius:skR(12),padding:'11px 13px',alignItems:'flex-start',borderLeft:'3px solid '+K.c}},
      h('span',{style:{color:K.c,marginTop:1,flexShrink:0,display:'flex'}},K.ic(14)),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:14,fontWeight:500,color:T.fg,lineHeight:1.4,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},title),
        when?h('div',{style:{fontSize:11,color:T.sub,marginTop:5}},when):null));
  }
  return h('button',{onClick:onOpen,className:'act98',style:{position:'relative',display:'block',width:'100%',textAlign:'left',borderRadius:skR(13),overflow:'hidden',background:T.thumbBg,aspectRatio:'16 / 9'}},
    img,play,
    h('span',{style:{position:'absolute',left:0,right:0,bottom:0,height:'72%',background:'linear-gradient(to top,rgba(0,0,0,.93) 0%,rgba(0,0,0,.72) 38%,rgba(0,0,0,0) 100%)',pointerEvents:'none'}}),
    h('div',{style:{position:'absolute',left:0,right:0,bottom:0,padding:'11px 13px'}},
      h('div',{style:{fontSize:14.5,fontWeight:600,color:'#fff',lineHeight:1.32,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',textShadow:'0 1px 3px rgba(0,0,0,.5)'}},title),
      when?h('div',{style:{fontSize:11,fontWeight:500,color:'rgba(255,255,255,.82)',marginTop:4}},when):null));
}
function BriefItem({T,item,entries,feedy,done,onToggle,onOpen,onEntry,onLongPress,collapsed,onToggleCollapse}){
  const lp=useLongPress(onLongPress);
  const check=h('button',{onClick:e=>{e.stopPropagation();onToggle()},className:'act90',style:{display:'flex',flexShrink:0,color:done?T.accent:T.sub,padding:2,marginTop:1}},Icons.checkCircle(24,done));
  if(feedy){
    const es=entries||[],K=BRIEF_KIND[item.kind]||BRIEF_KIND.rss;
    const card=e=>h(RoutineEntryCard,{key:e.id||e.url,T,entry:e,kind:item.kind,sourceName:item.name,compact:true,onOpen:()=>onEntry(e)});
    return h('div',Object.assign({},lp,{style:{display:'flex',gap:8,padding:'10px 4px',alignItems:'flex-start'}}),check,
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{display:'flex',alignItems:'center',gap:6}},
          h('div',{onClick:onOpen,style:{display:'flex',alignItems:'center',gap:6,cursor:'pointer',flex:1,minWidth:0}},
            h('span',{style:{color:K.c,display:'flex',flexShrink:0}},K.ic(15)),
            h('div',{style:{fontSize:14,fontWeight:600,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',opacity:done?.55:1}},item.name),
            es.length?h('span',{style:{flexShrink:0,fontSize:11,fontWeight:600,color:T.sub}},es.length+' new'):null),
          onToggleCollapse?h('button',{onClick:()=>onToggleCollapse(),className:'act90',style:{display:'flex',flexShrink:0,color:T.sub,padding:2,transform:collapsed?'none':'rotate(90deg)',transition:'transform 160ms'}},Icons.chevR(13)):null),
        collapsed?null:(es.length?h('div',{style:{marginTop:7,display:'flex',flexDirection:'column',gap:6}},es.slice(0,6).map(card),
          es.length>6?h('button',{onClick:onOpen,style:{fontSize:12,color:T.accent,fontWeight:600,textAlign:'left',padding:'2px'}},'+'+(es.length-6)+' more'):null)
          :h('div',{onClick:onOpen,style:{marginTop:5,fontSize:12,color:T.sub,cursor:'pointer'}},'Nothing new since the last window'))));
  }
  return h('div',Object.assign({},lp,{style:{display:'flex',gap:10,padding:'11px 4px',alignItems:'center'}}),check,
    h('div',{onClick:onOpen,style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:11,cursor:'pointer'}},
      h('span',{style:{width:32,height:32,borderRadius:skR(9),background:T.card,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',flexShrink:0}},
        h('img',{src:faviconUrl(item.url),alt:'',style:{width:19,height:19},onError:e=>{e.target.style.opacity=0}})),
      h('div',{style:{minWidth:0}},
        h('div',{style:{fontSize:14.5,fontWeight:500,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textDecoration:done?'line-through':'none',opacity:done?.55:1}},item.name),
        h('div',{style:{fontSize:11.5,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},domainOf(item.url)))),
    h('span',{onClick:onOpen,style:{color:T.sub,display:'flex',cursor:'pointer',flexShrink:0}},Icons.external(17)));
}
const BRIEF_LOG_KEY='insta_brief_log_v1';
const BRIEF_LASTWIN_KEY='insta_brief_lastwin_v1';
const LOG_MAX_AGE=14*24*60*60*1000;
/* A server-snapshot copy younger than this is good enough to skip the live
   fetch on an automatic pass; a manual Refresh always goes live. */
const SNAP_FRESH_MS=12*60*1000; // the GitHub job now refreshes every 10 minutes
/* A catch-up day shows this many items per source before folding the rest
   behind "+N more" — a 400-item backlog must never render as one wall. */
const HIST_SOURCE_CAP=4;
const loadBriefLog=()=>{try{return JSON.parse(localStorage.getItem(BRIEF_LOG_KEY)||'[]')}catch(e){return[]}};
const saveBriefLog=l=>{try{localStorage.setItem(BRIEF_LOG_KEY,JSON.stringify(l))}catch(e){}};
/* Every routine boundary between two instants, oldest first. Catch-up has to
   reconstruct the windows that rolled over while the app was closed, and
   briefWindow only ever looks at yesterday→tomorrow. */
function slotOccurrences(slots,fromTs,toTs){
  const sorted=(slots||[]).slice().sort((a,b)=>tmin(a.time)-tmin(b.time));
  if(!sorted.length||!(toTs>fromTs))return[];
  const out=[],d=new Date(fromTs);d.setHours(0,0,0,0);d.setDate(d.getDate()-1);
  for(let guard=0;guard<400&&d.getTime()<=toTs+86400000;guard++){
    for(const s of sorted){const t=new Date(d);t.setHours(0,0,0,0);t.setMinutes(tmin(s.time));out.push({slot:s,ts:t.getTime(),date:ymd(t)})}
    d.setDate(d.getDate()+1);
  }
  return out.sort((a,b)=>a.ts-b.ts);
}
/* Snapshot the whole stretch you were away for, not just the one window that
   happened to be open last. Each routine window in [fromTs,toTs) becomes its
   own log entry — keyed, like the live view, by the boundary that closes it —
   so days you never opened the app still show up as catch-up days. */
function buildCatchUpEntries(o){
  const occ=slotOccurrences(o.slots,o.fromTs,o.toTs),seen=o.seen||{},out=[];
  for(let i=1;i<occ.length;i++){
    const from=Math.max(occ[i-1].ts,o.fromTs),to=Math.min(occ[i].ts,o.toTs);
    if(!(to>from))continue;
    const inst=occ[i],key=inst.date+'#'+inst.slot.id,done=o.doneOf(key)||[],missed=[];
    for(const it of o.items){
      const snz=o.snoozed&&o.snoozed[it.id];
      if(done.includes(it.id)||!hasFeed(it)||(snz&&snz>=to))continue;
      const c=o.feeds[it.id];if(!c||!c.entries)continue;
      // A long absence can mean dozens of windows at once, so keep any single
      // source's slice bounded — the log has to survive localStorage.
      const es=c.entries.filter(e=>e.publishedMs>=from&&e.publishedMs<to&&!seen[e.url]).sort((a,b)=>b.publishedMs-a.publishedMs).slice(0,30);
      if(!es.length)continue;
      const g=o.groups.find(x=>x.id===it.groupId);
      missed.push({id:it.id,name:it.name,url:it.url,kind:it.kind,groupId:it.groupId,groupName:g?g.name:null,
        entries:es.map(e=>({title:e.title,url:e.url,publishedMs:e.publishedMs,thumb:e.thumb||''}))});
    }
    if(missed.length)out.push({id:uid(),windowKey:key,slotName:inst.slot.name,snapshotAt:Date.now(),dayTs:inst.ts,start:from,end:to,items:missed});
  }
  return out.sort((a,b)=>b.dayTs-a.dayTs);
}
/* Merging rather than appending keeps the sweep idempotent: it runs again once
   the feeds finish refreshing (a cold start reads stale caches first), and a
   re-run must top up the window it already wrote instead of duplicating it.
   Returns the original log untouched when there is nothing new to add. */
function mergeCatchUp(log,fresh){
  if(!fresh||!fresh.length)return log;
  let changed=false;const byKey=new Map();
  const out=(log||[]).map(e=>{const c={...e,items:(e.items||[]).map(i=>({...i,entries:(i.entries||[]).slice()}))};
    if(c.windowKey&&!byKey.has(c.windowKey))byKey.set(c.windowKey,c);return c});
  const add=[];
  for(const f of fresh){
    const ex=f.windowKey?byKey.get(f.windowKey):null;
    if(!ex){add.push(f);if(f.windowKey)byKey.set(f.windowKey,f);changed=true;continue}
    if(!ex.dayTs&&f.dayTs){ex.dayTs=f.dayTs;changed=true}
    for(const fi of f.items){
      const tgt=ex.items.find(i=>i.id===fi.id);
      if(!tgt){ex.items.push({...fi,entries:fi.entries.slice()});changed=true;continue}
      const have=new Set(tgt.entries.map(e=>e.url));
      const nw=fi.entries.filter(e=>!have.has(e.url));
      if(nw.length){tgt.entries=tgt.entries.concat(nw).sort((a,b)=>(b.publishedMs||0)-(a.publishedMs||0));changed=true}
    }
  }
  if(!changed)return log;
  const cutoff=Date.now()-LOG_MAX_AGE;
  return add.concat(out).filter(e=>(e.dayTs||e.snapshotAt||0)>cutoff)
    .sort((a,b)=>(b.dayTs||b.snapshotAt||0)-(a.dayTs||a.snapshotAt||0)).slice(0,300);
}
/* Catch-up reads day-first — you remember "Friday", not "the 20:00 window" —
   so days are the outer grouping and the routine window is the subhead. */
const fmtDayLabel=ts=>{const d=new Date(ts),diff=Math.floor((new Date().setHours(0,0,0,0)-new Date(ts).setHours(0,0,0,0))/86400000);
  if(diff===0)return'Today';if(diff===1)return'Yesterday';
  return d.toLocaleDateString('en',{weekday:'short',day:'numeric',month:'short'})};
/* Pinned catch-up items live in their own store so they outlive the 14-day
   sweep that prunes the log itself. */
const BRIEF_KEPT_KEY='insta_brief_kept_v1';
const loadKept=()=>{try{const a=JSON.parse(localStorage.getItem(BRIEF_KEPT_KEY)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}};
const saveKept=a=>{try{localStorage.setItem(BRIEF_KEPT_KEY,JSON.stringify(a.slice(0,300)))}catch(e){}};
/* The tab you were last on is worth restoring; "Catch-up" is not — it empties
   as you read it, so persisting it lands you on a blank screen at launch. */
const BRIEF_TAB_KEY='insta_brief_tab';
const loadBriefTab=()=>{try{return localStorage.getItem(BRIEF_TAB_KEY)||'all'}catch(e){return'all'}};
/* brief "done" is a map of windowKey -> [itemIds] so checking items off in one
   time-slot is never wiped by another. Reads tolerate the old {key,ids} shape. */
function normalizeDone(done){
  const src=(done&&Array.isArray(done.ids)&&typeof done.key==='string')?(done.key?{[done.key]:done.ids}:{}):(done||{});
  const cutoff=ymd(new Date(Date.now()-30*86400000));const m={};
  for(const k in src){if(!Array.isArray(src[k]))continue;if((k.split('#')[0]||'')>=cutoff)m[k]=src[k].slice()}
  return m;
}
function briefDoneIds(done,key){
  if(!done||!key)return[];
  if(Array.isArray(done[key]))return done[key];
  if(done.key===key&&Array.isArray(done.ids))return done.ids;
  return[];
}
/* Streak engine — a day counts once you clear a whole routine window. */
const BRIEF_STREAK_KEY='insta_brief_streak_v1';
const loadStreakDays=()=>{try{const a=JSON.parse(localStorage.getItem(BRIEF_STREAK_KEY)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch(e){return[]}};
const saveStreakDays=a=>{try{localStorage.setItem(BRIEF_STREAK_KEY,JSON.stringify(a.slice(-400)))}catch(e){}};
/* "New" and "Completed" are momentary views whose counts go stale the instant
   the routine window rolls over — persisting them lands you on an empty screen
   at launch. Only the stable filters survive a reload. */
const BRIEF_FOCUS_STICKY={all:1,todo:1};
const loadBriefFocus=()=>{try{const v=localStorage.getItem('insta_brief_focus')||'all';return BRIEF_FOCUS_STICKY[v]?v:'all'}catch(e){return'all'}};
function computeStreak(days){
  const set=new Set(days);if(!set.size)return{current:0,best:0};
  const sorted=[...set].sort();let best=1,run=1;
  for(let i=1;i<sorted.length;i++){const p=new Date(sorted[i-1]+'T00:00:00'),c=new Date(sorted[i]+'T00:00:00');const diff=Math.round((c-p)/86400000);if(diff===1){run++;if(run>best)best=run}else if(diff>1)run=1}
  let current=0;const d=new Date();d.setHours(0,0,0,0);
  if(!set.has(ymd(d))){d.setDate(d.getDate()-1);if(!set.has(ymd(d)))return{current:0,best}}
  while(set.has(ymd(d))){current++;d.setDate(d.getDate()-1)}
  return{current,best:Math.max(best,current)};
}
const BRIEF_PALETTE=['#d4564a','#e8801f','#e0a020','#5cb85c','#2bb5a0','#3aa0e0','#6a7ef0','#9b59b6','#e0517f'];
function groupColor(id){let n=0;const s=String(id||'');for(let i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))>>>0;return BRIEF_PALETTE[n%BRIEF_PALETTE.length]}
function hexA(hex,a){const m=/^#?([0-9a-fA-F]{6})$/.exec(hex||'');if(!m)return hex||'transparent';const n=parseInt(m[1],16);return'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')'}
/* Shared "block" card — a routine group and a History day both render inside
   one of these, so the whole screen reads as one consistent stack of blocks
   with a colored accent stripe telling them apart at a glance. */
function RoutineBlock({T,accent,dim,dropTarget,children}){
  return h('div',{style:{borderRadius:skR(14),background:T.card,border:'1px solid '+T.hair,borderLeft:'4px solid '+(accent||T.hair),marginBottom:12,padding:'10px 14px',boxShadow:'0 1px 2px rgba(0,0,0,.04)',opacity:dim?0.4:1,transition:'opacity 120ms',outline:dropTarget?'2px solid '+T.accent:'none',outlineOffset:2}},children);
}
/* My Routine is a switcher, not a checklist: you go to Sports *or* AI, rarely
   both in one sitting. So groups are tabs in one horizontal strip rather than a
   stack of collapsible cards, with "Catch-up" pinned first (the reason you open
   the app after a gap) and "All" second (the whole sweep, as before). */
/* Two-letter tag for the minimised rail: initials of the first two words
   ("Daily Watch" -> DW), else the first two letters ("Health" -> He). */
function twoLetters(name){
  const words=String(name||'').split(/[\s\-_/&.,]+/).map(w=>Array.from(w).filter(c=>/[\p{L}\p{N}]/u.test(c)).join('')).filter(Boolean);
  if(!words.length)return'··';
  if(words.length>1)return(Array.from(words[0])[0]+Array.from(words[1])[0]).toUpperCase();
  const c=Array.from(words[0]);
  return c.length>1?c[0].toUpperCase()+c[1].toLowerCase():c[0].toUpperCase();
}
/* Tags for a list of names, nudged apart when two collide so no two rail
   buttons read the same. */
function uniqueLetters(names){
  const used=new Set(),out=[];
  names.forEach(n=>{
    let l=twoLetters(n);
    if(used.has(l)){
      const c=Array.from(String(n).replace(/[^\p{L}\p{N}]/gu,''));
      const alt=c.length>1?c[0].toUpperCase()+c[1].toLowerCase():l;
      l=alt;
      for(let k=2;used.has(l);k++)l=Array.from(alt)[0]+k;
    }
    used.add(l);out.push(l);
  });
  return out;
}
/* ============================== My Routine — Shorts ==============================
   A group's updates as a YouTube-Shorts-style vertical swipe feed. Videos play only when tapped;
   swiping just moves on — an update is checked off only with the Done button (and when every new
   update of a channel is done, the channel is ticked for this routine window). Opens inline
   ("minimised") or full screen ("maximised"); which one it opens in is your choice. */
const SHORTS_MAX_KEY='insta_shorts_max';
const shortsMaxDefault=()=>{try{return localStorage.getItem(SHORTS_MAX_KEY)!=='0'}catch(e){return true}};
const SIc={
  max:s=>Svg({size:s},P('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')),
  min:s=>Svg({size:s},P('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'))
};
/* YouTube IFrame API, loaded once on demand: tells us when a video ends so the next one can start */
let ytApiP=null;
function loadYtApi(){
  if(window.YT&&window.YT.Player)return Promise.resolve(window.YT);
  if(ytApiP)return ytApiP;
  ytApiP=new Promise((res,rej)=>{
    const prev=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{try{prev&&prev()}catch(e){}res(window.YT)};
    const sc=document.createElement('script');sc.src='https://www.youtube.com/iframe_api';sc.async=true;sc.onerror=()=>{ytApiP=null;rej(new Error('YouTube player API unavailable'))};
    document.head.appendChild(sc);
    setTimeout(()=>rej(new Error('YouTube player API timed out')),12000);
  });
  return ytApiP;
}
/* one YouTube player; calls onEnded when the video finishes (falls back to a plain embed) */
function YtPlayer({vid,onEnded,autoplay,style}){
  const box=useRef(null);const pl=useRef(null);const endRef=useRef(onEnded);endRef.current=onEnded;
  const [fallback,setFallback]=useState(false);
  useEffect(()=>{
    let dead=false;
    loadYtApi().then(YT=>{
      if(dead||!box.current)return;
      const el=document.createElement('div');box.current.innerHTML='';box.current.appendChild(el);
      pl.current=new YT.Player(el,{host:'https://www.youtube-nocookie.com',videoId:vid,width:'100%',height:'100%',
        playerVars:{autoplay:autoplay===false?0:1,playsinline:1,rel:0,modestbranding:1},
        events:{onStateChange:e=>{if(e.data===0&&endRef.current)endRef.current()}}});
    }).catch(()=>{if(!dead)setFallback(true)});
    return()=>{dead=true;try{pl.current&&pl.current.destroy()}catch(e){}pl.current=null};
  },[]);
  useEffect(()=>{const p=pl.current;if(p&&p.loadVideoById){try{p.loadVideoById(vid)}catch(e){}}},[vid]);
  if(fallback)return h('iframe',{key:vid,src:'https://www.youtube-nocookie.com/embed/'+vid+'?autoplay=1&playsinline=1&rel=0&modestbranding=1',allow:'autoplay; encrypted-media; picture-in-picture; fullscreen',allowFullScreen:true,referrerPolicy:'strict-origin-when-cross-origin',style:Object.assign({border:0,display:'block',width:'100%',height:'100%'},style||{})});
  return h('div',{ref:box,style:Object.assign({width:'100%',height:'100%'},style||{})});
}
const SVG_TX=s=>Svg({size:s},P('M5 5.5h14M5 10h14M5 14.5h9M5 19h6'),P('M16.5 15.5 19 18l3-4.5'));
const SVG_PAPER=s=>Svg({size:s},P('M4.5 5.5h12v13a1.5 1.5 0 0 0 1.5 1.5H6A1.5 1.5 0 0 1 4.5 18.5v-13Z'),P('M16.5 9h3v9.5a1.5 1.5 0 0 1-3 0M7.5 9h6M7.5 12h6M7.5 15h4'));
/* a social post that plays inside the app through the platform's own embed player (Instagram post / reel,
   X post, Telegram post). Instagram's image links (…/media?size=l) are often refused outside Instagram, so its
   own embed is the reliable way to show the picture or play the reel here. */
/* Reels from your Mac: install-mac.sh runs a small helper (miniflux/reels-server.py) that downloads Instagram reels
   with yt-dlp and serves them privately at https://<mac>.ts.net/reels/<code>.mp4. The app finds it through your
   Miniflux address and checks every few minutes whether it answers (Mac on, Tailscale on). */
window.EVOLVE_REELS=window.EVOLVE_REELS||{base:'',ok:false,at:0};
function macReelSrc(u){const r=window.EVOLVE_REELS;if(!r||!r.ok||!r.base)return'';const m=/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/i.exec(String(u||''));return m?r.base+m[1]+'.mp4':''}
window.macReelSrc=macReelSrc;
function socialEmbedUrl(u){
  u=String(u||'');let m;
  if((m=/instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/i.exec(u)))return'https://www.instagram.com/'+(m[1]==='p'?'p':'reel')+'/'+m[2]+'/embed/';
  if((m=/(?:\/\/|\.)(?:x|twitter)\.com\/\w+\/status\/(\d+)/i.exec(u)))return'https://platform.twitter.com/embed/Tweet.html?id='+m[1]+'&theme=dark&dnt=true';
  if((m=/\/\/(?:t|telegram)\.me\/(\w+)\/(\d+)/i.exec(u)))return'https://t.me/'+m[1]+'/'+m[2]+'?embed=1&mode=tme&dark=1';
  return'';
}
function RoutineShorts({T,title,color,posts,max,onToggleMax,onClose,isDone,onDone,isSaved,onSave,onOpen,onTool,txOf,toastFn,height,hidden,embedded,header,padTop,padBottom,onSwipeBack}){
  /* follows the app theme: page colours from T; glass chips over pictures stay light-on-dark */
  const dk=isDarkTheme(T.id),fa=x=>hexA(T.fg,x),shade=x=>dk?'rgba(0,0,0,'+x+')':hexA(T.bg,x),okC=dk?'#7ee29a':'#1f9d55';
  const swp=useRef({x:0,y:0,on:false,edge:false});
  const swipeH=max&&onSwipeBack?{
    onTouchStart:e=>{if(e.touches.length!==1){swp.current.on=false;return}const t=e.touches[0];swp.current={x:t.clientX,y:t.clientY,on:true,edge:t.clientX<28}},
    onTouchEnd:e=>{const s=swp.current;if(!s.on)return;s.on=false;const t=e.changedTouches&&e.changedTouches[0];if(!t)return;
      const dx=t.clientX-s.x,dy=t.clientY-s.y;if(Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*1.6)return;if(dx<0||s.edge)onSwipeBack()}}:{};
  const padB=padBottom||'0px';
  const ref=useRef(null);
  const [idx,setIdx]=useState(0);
  const [playing,setPlaying]=useState('');
  const [more,setMore]=useState(null); // post whose ⋯ menu is open
  const [defMax,setDefMax]=useState(shortsMaxDefault);
  const [vidFail,setVidFail]=useState({}); // posts whose direct video the platform refused to play here
  const [onlyApp,setOnlyApp]=useState(''); // post showing "plays only in Instagram"
  useEffect(()=>setOnlyApp(''),[idx]);
  useEffect(()=>{const p=posts[idx];if(playing&&(!p||p.e.url!==playing))setPlaying('')},[idx]);
  useEffect(()=>{setIdx(0);if(ref.current)ref.current.scrollTop=0},[title,posts.length===0]);
  const onScroll=()=>{const el=ref.current;if(!el)return;const i=Math.round(el.scrollTop/Math.max(1,el.clientHeight));if(i!==idx)setIdx(i)};
  /* when a video ends: move to the next update and start it if it is a video */
  const next=i=>{const el=ref.current;const n=posts[i+1];if(!el||!n)return;el.scrollTo({top:(i+1)*el.clientHeight,behavior:'smooth'});if(ytIdOf(n.e.url))setTimeout(()=>setPlaying(n.e.url),450)};
  const setDefault=()=>{try{localStorage.setItem(SHORTS_MAX_KEY,max?'1':'0')}catch(e){}setDefMax(max);toastFn&&toastFn('Shorts will open '+(max?'full screen':'inline')+' by default')};
  const small=!max&&!embedded;
  const railBtn=(icon,label,onClick,on,onColor)=>h('button',{onClick,className:'act90','aria-label':label,style:{display:'flex',flexDirection:'column',alignItems:'center',gap:3,color:T.fg}},
    h('span',{style:{width:small?38:44,height:small?38:44,borderRadius:skR(22),display:'flex',alignItems:'center',justifyContent:'center',background:on?(onColor||T.fg):fa(.12),color:on&&!onColor?T.bg:T.fg,backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)'}},icon),
    h('span',{style:{fontSize:11,fontWeight:500,opacity:.9,textShadow:dk?'0 1px 3px rgba(0,0,0,.6)':'none'}},label));
  /* the side rail: Done and Save sit above More (one tap each), the rest stays in More */
  const sideRail=p=>{const done=isDone(p),saved=isSaved(p.e);return h(Fragment,null,
    railBtn(Icons.check(20),done?'Done':'Done?',()=>{onDone(p);vibrate&&vibrate(8)},done,okC),
    railBtn(Icons.bookmark(19,saved),saved?'Saved':'Save',()=>{if(!saved)onSave(p);else toastFn&&toastFn('Already in your library')},saved),
    railBtn(Icons.dots(19),'More',()=>setMore(p)))};
  /* an account with no posts here yet: a clean full-screen profile card (platform profile embeds are rate-limited
     or refused, e.g. X's "Rate limit exceeded"), with one button to open the profile */
  const cardSlide=(p,i)=>{
    const it=p.it,P=SOCIAL[it.platform]||{label:'Profile',c:'#444'};const hh=String(it.socialHandle||it.handle||'').replace(/^@/,'');
    const nm=String(it.name||(hh?'@'+hh:'Account')).replace(/\s*·\s*\w+$/,'');const dark=/^#1[01]1/.test(P.c);
    return h('div',{key:'card'+it.id,style:{position:'relative',height:'100%',scrollSnapAlign:'start',scrollSnapStop:'always',overflow:'hidden',background:T.bg,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'0 32px',color:T.fg,textAlign:'center'}},
      h('div',{style:{position:'absolute',inset:0,background:'radial-gradient(120% 70% at 50% 35%,'+(dark?'#2a2a2e':P.c)+'55 0%,'+T.bg+' 70%)'}}),
      h('div',{style:{position:'relative',width:104,height:104,borderRadius:52,padding:3,background:it.platform==='instagram'?'conic-gradient(from 210deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5,#feda75)':fa(.3)}},
        h('div',{style:{width:'100%',height:'100%',borderRadius:'50%',border:'3px solid '+T.bg,color:'#fff',background:dark?'#1c1c1f':P.c,display:'flex',alignItems:'center',justifyContent:'center',fontSize:40,fontWeight:800}},(hh||nm||'?')[0].toUpperCase())),
      h('div',{style:{position:'relative',fontSize:22,fontWeight:750,marginTop:18,maxWidth:'100%',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},nm),
      h('div',{style:{position:'relative',fontSize:14,opacity:.6,marginTop:4}},(hh&&!/^@/.test(nm)?'@'+hh+' · ':'')+P.label),
      h('div',{style:{position:'relative',fontSize:13.5,opacity:.55,marginTop:14,lineHeight:1.5,maxWidth:300}},'No posts in your feed yet. They show up here once this account’s free feed comes through.'),
      h('div',{style:{position:'relative',display:'flex',gap:10,marginTop:24}},
        h('button',{onClick:()=>openExternalUrl(it.url),className:'act95',style:{padding:'12px 22px',borderRadius:skR(24),background:T.fg,color:T.bg,fontWeight:700,fontSize:15}},'Open in '+P.label),
        h('button',{onClick:()=>shareText(nm,'',it.url),className:'act95',style:{padding:'12px 18px',borderRadius:skR(24),background:fa(.1),color:T.fg,fontWeight:600,fontSize:15}},'Share')));
  };
  /* Instagram / X / Telegram post, full screen: the platform's own embed player on black, edge to edge. For
     Instagram the embed's own header (avatar, "View profile") and footer (likes, "View more on Instagram",
     comment box) are cropped away, leaving the photo / reel; our own name, caption and More sit below it.
     Until you tap, a clear layer keeps swiping between posts working; the first tap hands the post to the
     player (then tap ▶ in it). */
  const IG_HEAD=56; // px of Instagram's embed header that is cropped off the top
  const embedSlide=(p,i,emb)=>{
    const e=p.e,it=p.it,near=Math.abs(i-idx)<=1,active=playing===e.url&&i===idx,done=isDone(p);
    const ttl=cleanEntryTitle(e.title,it.name)||'';const isVid=!!e.video||!!e.videoSrc||/^\s*▶/.test(e.title||'')||/instagram\.com\/(?:[\w.]+\/)?(reel|reels|tv)\//i.test(e.url||'');
    const ig=/instagram\.com/.test(emb);const nm=String(it.name||'').replace(/\s*·\s*\w+$/,'');
    const plat=ig?'Instagram':/twitter\.com/.test(emb)?'X':'Telegram';
    const macVs=ig&&isVid?macReelSrc(e.url):'';
    const vs=vidFail[e.url]?'':(e.videoSrc||macVs);
    /* below the routine's header (and the phone's status bar) — the header is drawn over the slides */
    const top=padTop?'calc('+padTop+'px + env(safe-area-inset-top))':(header===false?0:46),bottom='calc('+(small?150:112)+'px + '+padB+')';
    const cover=e.thumb||'';
    /* tap: a video with its own address plays right here; a reel without one only plays in Instagram, so say so
       (and let you choose) instead of the embed silently opening the Instagram app; a photo goes to the embed */
    const tap=()=>{if(isVid&&!vs&&ig){setOnlyApp(e.url);return}setPlaying(e.url)};
    const btn=(label,fn,primary)=>h('button',{onClick:fn,className:'act95',style:{padding:'11px 18px',borderRadius:skR(22),fontSize:14.5,fontWeight:700,background:primary?'#fff':'rgba(255,255,255,.16)',color:primary?'#000':'#fff'}},label);
    return h('div',{key:(e.url||'')+i,style:{position:'relative',height:'100%',scrollSnapAlign:'start',scrollSnapStop:'always',overflow:'hidden',background:T.bg}},
      h('div',{style:{position:'absolute',left:0,right:0,top,bottom,display:'flex',alignItems:'center',justifyContent:'center'}},
        active&&vs?h('video',{src:vs,autoPlay:true,controls:true,playsInline:true,preload:'auto',onEnded:()=>next(i),
            onError:()=>{setVidFail(f=>Object.assign({},f,{[e.url]:1}));setPlaying('');setOnlyApp(e.url)},
            style:{width:'100%',height:'100%',objectFit:'contain',background:'#000',display:'block'}})
        :!active&&cover?h('div',{style:{position:'relative',width:'calc(100% - 24px)',height:'100%',borderRadius:skR(22),overflow:'hidden',background:T.card,boxShadow:dk?'none':'0 10px 30px rgba(0,0,0,.12)'}},
          /* the post's own cover picture, in the app's colours; Instagram's player only loads once you tap */
          near?h('img',{src:cover,alt:'',referrerPolicy:'no-referrer',onError:x=>{x.target.style.display='none'},style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',filter:'blur(24px) saturate(1.2)',transform:'scale(1.15)',opacity:.55}}):null,
          near?h('img',{src:cover,alt:'',referrerPolicy:'no-referrer',onError:x=>{x.target.style.display='none'},style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain'}}):null,
          h('button',{onClick:tap,'aria-label':isVid?'Play':'Open post',style:{position:'absolute',inset:0,background:'transparent',display:'flex',alignItems:'center',justifyContent:'center'}},
            h('span',{style:{width:66,height:66,borderRadius:skR(33),background:'rgba(0,0,0,.42)',boxShadow:'0 0 0 1.5px rgba(255,255,255,.4) inset',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',paddingLeft:isVid?4:0}},isVid?Icons.play(28,true):Icons.external(24))),
          onlyApp===e.url?h('div',{style:{position:'absolute',left:10,right:10,bottom:10,display:'flex',alignItems:'center',gap:10,padding:'9px 10px 9px 14px',borderRadius:skR(16),background:'rgba(0,0,0,.72)',color:'#fff'}},
            h('div',{style:{flex:1,minWidth:0,fontSize:13,lineHeight:1.35}},h('b',null,'Plays only in '+plat),h('br'),h('span',{style:{opacity:.7}},vidFail[e.url]&&macVs?'Your Mac couldn’t get this one.':ig?'Turn on your Mac to watch reels here.':'')),
            btn('▶ Watch',()=>{setOnlyApp('');onOpen&&onOpen(p)},true),
            h('button',{onClick:()=>setOnlyApp(''),'aria-label':'Close',style:{color:'#fff',opacity:.7,display:'flex',padding:4}},Icons.x(16))):null)
        :h('div',{style:{position:'relative',width:'100%',height:ig?'min(100%, 125vw)':'100%',overflow:'hidden',background:active&&ig?'#fff':T.bg}},
          near?h('iframe',{src:emb,title:ttl||nm,sandbox:'allow-scripts allow-same-origin allow-presentation',allow:'autoplay; encrypted-media; picture-in-picture',allowFullScreen:true,referrerPolicy:'strict-origin-when-cross-origin',scrolling:'no',
            style:ig?{position:'absolute',left:0,top:-IG_HEAD,width:'100%',height:'calc(100% + '+(IG_HEAD+420)+'px)',border:0,display:'block'}:{width:'100%',height:'100%',border:0,display:'block'}}):null,
          near&&!active?h('button',{onClick:tap,'aria-label':isVid?'Play':'Open post',style:{position:'absolute',inset:0,background:'transparent',display:'flex',alignItems:'center',justifyContent:'center'}},
            isVid?h('span',{style:{width:68,height:68,borderRadius:skR(34),background:'rgba(0,0,0,.5)',backdropFilter:'blur(6px)',WebkitBackdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',paddingLeft:4}},Icons.play(30,true)):null):null,
          /* the cover stays visible; a slim bar offers the app (Mac off, or Instagram refused this one) */
          onlyApp===e.url?h('div',{style:{position:'absolute',left:10,right:10,bottom:10,display:'flex',alignItems:'center',gap:10,padding:'9px 10px 9px 14px',borderRadius:skR(16),
              background:'rgba(0,0,0,.72)',backdropFilter:'blur(12px)',WebkitBackdropFilter:'blur(12px)',color:'#fff'}},
            h('div',{style:{flex:1,minWidth:0,fontSize:13,lineHeight:1.35}},h('b',null,'Plays only in '+plat),h('br'),
              h('span',{style:{opacity:.7}},vidFail[e.url]&&macVs?'Your Mac couldn’t get this one.':ig?'Turn on your Mac to watch reels here.':'')),
            btn('▶ Watch',()=>{setOnlyApp('');onOpen&&onOpen(p)},true),
            h('button',{onClick:()=>setOnlyApp(''),'aria-label':'Close',style:{color:'#fff',opacity:.7,display:'flex',padding:4}},Icons.x(16))):null)),
      h('div',{style:{position:'absolute',left:0,right:0,bottom:0,display:'flex',alignItems:'flex-end',gap:10,padding:'14px 12px calc('+(small?'70px':'16px')+' + '+padB+') 16px',color:T.fg}},
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{display:'flex',alignItems:'center',gap:8,minWidth:0}},
            h('span',{style:{width:28,height:28,borderRadius:skR(14),flexShrink:0,padding:1.5,background:p.isNew?'conic-gradient(from 210deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5,#feda75)':fa(.3)}},
              h('span',{style:{display:'flex',width:'100%',height:'100%',borderRadius:'50%',border:'1.5px solid '+T.bg,background:T.card,alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:800,overflow:'hidden'}},h(AvatarPic,{it,fallback:(nm.replace(/^@/,'')[0]||'?').toUpperCase()}))),
            h('span',{style:{fontSize:14.5,fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',minWidth:0}},nm),
            h('span',{style:{fontSize:12.5,color:fa(.6),flexShrink:0,whiteSpace:'nowrap'}},(e.publishedMs?'· '+fmtAgo(e.publishedMs):'')+(done?' · Done':''))),
          ttl?h('div',{style:{fontSize:13.5,lineHeight:1.4,marginTop:7,opacity:.88,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},ttl.replace(/^\s*▶\s*/,'')):null),
        h('div',{style:{display:'flex',flexDirection:'column',gap:14}},sideRail(p))));
  };
  const slide=(p,i)=>{
    if(p.card)return cardSlide(p,i);
    const e=p.e,it=p.it;
    const vidId=ytIdOf(e.url)||'';
    const emb=!vidId?socialEmbedUrl(e.url):'';
    if(emb)return embedSlide(p,i,emb);
    const vid=it.kind==='youtube'||!!vidId;
    const isShort=isShortEntry(e);
    const thumb=entryThumb(e)||(vidId?'https://i.ytimg.com/vi/'+vidId+'/hqdefault.jpg':'');
    const ttl=cleanEntryTitle(e.title,it.name)||'Update';
    const done=isDone(p);const saved=isSaved(e);const hasTx=vidId&&txOf&&txOf(e);
    const near=Math.abs(i-idx)<=2;
    const play=vidId&&playing===e.url&&i===idx;
    let media;
    if(play)media=h('div',{style:{width:'100%',aspectRatio:isShort?'9 / 16':'16 / 9',maxHeight:'100%',background:'#000'}},h(YtPlayer,{vid:vidId,onEnded:()=>next(i)}));
    else if(thumb&&near)media=h('button',{onClick:()=>vidId?setPlaying(e.url):onOpen(p),'aria-label':vidId?'Play':'Open',style:{position:'relative',width:'100%',display:'block'}},
      h('img',{src:thumb,alt:'',referrerPolicy:'no-referrer',onError:x=>{x.target.style.visibility='hidden'},style:{width:'100%',aspectRatio:isShort?'9 / 16':(vid?'16 / 9':'4 / 3'),maxHeight:'70%',objectFit:'cover',display:'block',borderRadius:skR(vid&&!isShort?0:14)}}),
      vidId?h('span',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center'}},
        h('span',{style:{width:64,height:64,borderRadius:skR(32),background:'rgba(0,0,0,.55)',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',paddingLeft:4}},Icons.play(30,true))):null);
    else media=!thumb?h('div',{style:{padding:'0 28px',fontSize:25,fontWeight:750,lineHeight:1.25,letterSpacing:'-.02em',color:T.fg,textAlign:'left'}},ttl):null;
    return h('div',{key:(e.url||'')+i,style:{position:'relative',height:'100%',scrollSnapAlign:'start',scrollSnapStop:'always',overflow:'hidden',background:T.bg,display:'flex',alignItems:'center',justifyContent:'center',
        boxSizing:'border-box',paddingTop:padTop?'calc('+padTop+'px + env(safe-area-inset-top))':0,paddingBottom:padTop?'calc(120px + '+padB+')':0}},
      thumb&&near&&!play?h('div',{style:{position:'absolute',inset:-30,backgroundImage:'url("'+thumb+'")',backgroundSize:'cover',backgroundPosition:'center',filter:dk?'blur(28px) brightness(.45)':'blur(30px) saturate(1.3)',opacity:dk?1:.35}}):
        !thumb?h('div',{style:{position:'absolute',inset:0,background:'linear-gradient(160deg,'+(color||'#334')+(dk?'':'55')+' 0%,'+T.bg+' 85%)'}}):null,
      h('div',{style:{position:'relative',width:'100%',maxHeight:'100%',height:padTop?'100%':'auto',display:'flex',alignItems:'center',justifyContent:'center',marginTop:padTop?0:-40}},media),
      h('div',{style:{position:'absolute',left:0,right:70,bottom:0,padding:'60px 16px calc(18px + '+padB+')',background:'linear-gradient(to top,'+shade(.9)+','+shade(0)+')',color:T.fg,pointerEvents:'none'}},
        h('div',{style:{display:'flex',alignItems:'baseline',gap:0,marginBottom:5,minWidth:0,whiteSpace:'nowrap',overflow:'hidden'}},
          h('span',{style:{fontSize:15,fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',flexShrink:1,minWidth:0}},it.name),
          h('span',{style:{fontSize:12.5,color:fa(.62),flexShrink:0}},[e.publishedMs?'\u00a0· '+fmtAgo(e.publishedMs):'',p.isNew?'\u00a0· New':'',isShort?'\u00a0· Short':''].join('')),
          done?h('span',{style:{fontSize:12.5,color:okC,fontWeight:600,flexShrink:0}},'\u00a0· Done'):null),
        thumb||vidId?h('div',{style:{fontSize:15.5,fontWeight:700,lineHeight:1.35,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},ttl):null,
        e.excerpt?h('div',{style:{fontSize:12.5,opacity:.8,lineHeight:1.4,marginTop:4,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},e.excerpt):null),
      h('div',{style:{position:'absolute',right:10,bottom:'calc('+(small?78:22)+'px + '+padB+')',display:'flex',flexDirection:'column',gap:small?10:14}},
        /* Done and Save on the rail; transcript, AI, share… in More */
        sideRail(p)));
  };
  const moreRow=(icon,label,sub,fn)=>h('button',{onClick:()=>{setMore(null);fn()},className:'act98',style:{display:'flex',alignItems:'center',gap:14,width:'100%',textAlign:'left',padding:'13px 18px',color:T.fg,borderBottom:'1px solid '+T.hair}},
    h('span',{style:{display:'flex',opacity:.85}},icon),h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:15.5,fontWeight:600}},label),sub?h('span',{style:{display:'block',fontSize:12,opacity:.6,marginTop:2}},sub):null));
  const moreSheet=more?(()=>{const p=more;const vidId=ytIdOf(p.e.url);const short=isShortEntry(p.e);const hasTx=vidId&&txOf&&txOf(p.e);const done=isDone(p);const saved=isSaved(p.e);
    return h('div',{style:{position:'absolute',inset:0,zIndex:6}},
      h('div',{onClick:()=>setMore(null),style:{position:'absolute',inset:0,background:T.overlay}}),
      h('div',{style:{position:'absolute',left:0,right:0,bottom:0,background:T.sheet,borderRadius:'16px 16px 0 0',paddingBottom:padBottom?'calc(8px + '+padB+')':'calc(8px + env(safe-area-inset-bottom))',maxHeight:'86%',overflowY:'auto'}},
        h('div',{style:{padding:'14px 18px 8px',color:T.fg,fontSize:13,opacity:.7,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},cleanEntryTitle(p.e.title,p.it.name)),
        moreRow(h('span',{style:{display:'flex',color:done?okC:T.fg}},Icons.check(20)),done?'Done ✓ — mark as not done':'Done',done?'Tap to put it back in your routine':'Mark it watched and move on',()=>onDone(p)),
        moreRow(Icons.download(20),saved?'Saved ✓':'Save',saved?'Already in your library':'Keep it in your library',()=>{if(!saved)onSave(p);else toastFn&&toastFn('Already saved')}),
        vidId&&onTool&&!short?h(Fragment,null,
          moreRow(SVG_TX(20),hasTx?'Transcript':'Get transcript',hasTx?'Edit, copy, translate or replace it':'Opens youtubetotranscript for this video — copy, come back, Paste',()=>onTool(p,'transcript')),
          moreRow(SVG_PAPER(20),'Read as newspaper',hasTx?'The AI newspaper edition — read, highlight, download':'Add the transcript first',()=>onTool(p,'newspaper')),
          moreRow(Icons.ai(20),'AI summary','Key points and takeaway',()=>onTool(p,'summary')),
          moreRow(h('span',{style:{fontSize:15,fontWeight:700}},'అ'),'Translate','Telugu · Hindi · English',()=>onTool(p,'translate')),
          moreRow(Icons.notes(20),'Notes & highlights','Your notepad for this video',()=>onTool(p,'notes'))):null,
        moreRow(Icons.share(20),'Share',null,()=>shareText(cleanEntryTitle(p.e.title,p.it.name),'',p.e.url)),
        moreRow(Icons.copy(20),'Copy link',null,()=>{copyText(p.e.url);toastFn&&toastFn('Link copied')}),
        moreRow(Icons.external(20),vidId?'Open in YouTube':'Open',null,()=>onOpen(p))));
  })():null;
  const top=header===false?null:h('div',{style:{position:'absolute',left:0,right:0,top:0,zIndex:3,display:'flex',alignItems:'center',gap:8,padding:(max?'calc(8px + '+SAFE_T+')':'10px')+' 10px 18px',background:'linear-gradient(to bottom,'+shade(.75)+','+shade(0)+')',color:T.fg}},
    h('span',{style:{width:9,height:9,borderRadius:skR(5),background:color||'#888',flexShrink:0,marginLeft:4}}),
    h('span',{style:{fontSize:15,fontWeight:700,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',minWidth:0}},title),
    h('span',{style:{fontSize:12,opacity:.75,flexShrink:0,fontVariantNumeric:'tabular-nums'}},posts.length?(Math.min(idx,posts.length-1)+1)+' / '+posts.length:''),
    h('div',{style:{flex:1}}),
    onToggleMax&&!embedded&&max!==defMax?h('button',{onClick:setDefault,className:'act95',style:{fontSize:11.5,fontWeight:650,color:T.fg,background:fa(.14),borderRadius:skR(12),padding:'5px 9px',flexShrink:0}},'Set as default'):null,
    onToggleMax?h('button',{onClick:onToggleMax,'aria-label':max?'Minimise':'Maximise',className:'act90',style:{display:'flex',color:T.fg,padding:8}},max?SIc.min(20):SIc.max(20)):null,
    onClose?h('button',{onClick:onClose,'aria-label':'Close Shorts',className:'act90',style:{display:'flex',color:T.fg,padding:8}},Icons.x(21)):null);
  const frame=h('div',Object.assign({'data-noswipe':'1'},swipeH,{style:Object.assign(max?{position:'fixed',inset:0,zIndex:300,background:T.bg,color:T.fg,fontFamily:UIF}:{position:'relative',height:height||'min(66vh,600px)',borderRadius:skR(embedded?0:18),overflow:'hidden',background:T.bg,color:T.fg,margin:embedded?0:'10px 0 4px'},hidden?{display:'none'}:{})}),
    top,
    posts.length?h('div',{ref,onScroll,className:'sy',style:{position:'absolute',inset:0,overflowY:'auto',scrollSnapType:'y mandatory',overscrollBehavior:'contain'}},posts.map(slide))
      :h('div',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',color:T.sub,fontSize:14,padding:30,textAlign:'center'}},embedded?'Nothing new here today — tap Refresh, or pick another channel.':'Nothing here yet — tap Refresh, or pick another group.'),
    moreSheet);
  /* full screen lives on <body>, above the app's own header and + button */
  return max?ReactDOM.createPortal(frame,document.body):frame;
}

/* ============================== My Routine — daily playlist ==============================
   Today's new YouTube videos from your channels, oldest first, in one player: when a video ends
   the next one starts (the same player keeps playing, so iPhone allows it). Swipe the player up /
   down or use ⏮ ⏭; Done / Save / Transcript / Summary / Newspaper for the current video. */
function RoutinePlaylist({T,posts,isDone,onDone,isSaved,onSave,onTool,txOf,onOpen,onClose,toastFn,hidden,onPaper}){
  const [i,setI]=useState(()=>Math.max(0,posts.findIndex(p=>!isDone(p))));
  const [auto,setAuto]=useState(true);
  const [started,setStarted]=useState(false);
  const autoRef=useRef(auto);autoRef.current=auto;
  const cur=posts[Math.min(i,posts.length-1)];
  const go=d=>setI(x=>Math.max(0,Math.min(posts.length-1,x+d)));
  const ended=()=>{if(!autoRef.current)return;setI(x=>{let n=x+1;while(n<posts.length&&isDone(posts[n]))n++;return n<posts.length?n:x})};
  const touch=useRef(null);
  if(!cur)return null;
  const vid=ytIdOf(cur.e.url);const done=isDone(cur);const saved=isSaved(cur.e);const hasTx=txOf&&txOf(cur.e);
  const act=(icon,label,fn,on,onColor)=>h('button',{onClick:fn,className:'act90',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:4,color:'#fff',minWidth:58}},
    h('span',{style:{width:42,height:42,borderRadius:skR(21),display:'flex',alignItems:'center',justifyContent:'center',background:on?(onColor||'#fff'):'rgba(255,255,255,.12)',color:on&&!onColor?'#000':'#fff'}},icon),
    h('span',{style:{fontSize:11,fontWeight:600,opacity:.9}},label));
  const node=h('div',{'data-noswipe':'1',style:{position:'fixed',inset:0,zIndex:300,background:'#0b0b0d',color:'#fff',display:hidden?'none':'flex',flexDirection:'column',fontFamily:UIF}},
    h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'calc(8px + '+SAFE_T+') 12px 8px'}},
      h('span',{style:{display:'flex',color:'#ff3b30'}},Icons.play(16,true)),
      h('span',{style:{fontSize:15.5,fontWeight:700}},'Today’s playlist'),
      h('span',{style:{fontSize:12.5,opacity:.65,fontVariantNumeric:'tabular-nums'}},(i+1)+' of '+posts.length),
      h('div',{style:{flex:1}}),
      onPaper?h('button',{onClick:onPaper,'aria-label':'Make today’s paper',className:'act95',style:{fontSize:12,fontWeight:650,padding:'5px 10px',borderRadius:skR(12),background:'rgba(255,255,255,.14)',color:'#fff'}},'📰 Paper'):null,
      h('button',{onClick:()=>setAuto(v=>!v),className:'act95',style:{fontSize:12,fontWeight:650,padding:'5px 10px',borderRadius:skR(12),background:auto?'#fff':'rgba(255,255,255,.14)',color:auto?'#000':'#fff'}},auto?'Autoplay on':'Autoplay off'),
      h('button',{onClick:onClose,'aria-label':'Close playlist',className:'act90',style:{display:'flex',color:'#fff',padding:8}},Icons.x(21))),
    h('div',{onTouchStart:e=>{touch.current=e.touches[0].clientY},onTouchEnd:e=>{const y=touch.current;touch.current=null;if(y==null)return;const dy=e.changedTouches[0].clientY-y;if(Math.abs(dy)>60)go(dy<0?1:-1)},
      style:{position:'relative',width:'100%',aspectRatio:'16 / 9',background:'#000',flexShrink:0}},
      started&&vid?h(YtPlayer,{vid,onEnded:ended}):
        h('button',{onClick:()=>setStarted(true),'aria-label':'Play',style:{position:'absolute',inset:0,display:'block'}},
          h('img',{src:entryThumb(cur.e)||('https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg'),alt:'',style:{width:'100%',height:'100%',objectFit:'cover'}}),
          h('span',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center'}},h('span',{style:{width:68,height:68,borderRadius:skR(34),background:'rgba(0,0,0,.6)',display:'flex',alignItems:'center',justifyContent:'center',paddingLeft:4}},Icons.play(32,true))))),
    h('div',{style:{padding:'12px 14px 6px'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8,fontSize:13,opacity:.85}},h('b',null,cur.it.name),h('span',{style:{opacity:.7}},fmtAgo(cur.e.publishedMs)),done?h('span',{style:{fontSize:10.5,fontWeight:800,background:'#2f9e44',borderRadius:skR(6),padding:'2px 6px'}},'DONE'):null),
      h('div',{style:{fontSize:17,fontWeight:700,lineHeight:1.3,marginTop:5}},cleanEntryTitle(cur.e.title,cur.it.name))),
    h('div',{style:{display:'flex',alignItems:'center',justifyContent:'center',gap:26,padding:'6px 0 10px'}},
      h('button',{onClick:()=>go(-1),disabled:i===0,'aria-label':'Previous',className:'act90',style:{color:'#fff',opacity:i===0?.3:1,fontSize:22,padding:8}},'⏮'),
      h('button',{onClick:()=>setStarted(true),'aria-label':'Play',className:'act90',style:{width:52,height:52,borderRadius:skR(26),background:'#fff',color:'#000',display:'flex',alignItems:'center',justifyContent:'center',paddingLeft:3}},Icons.play(24,true)),
      h('button',{onClick:()=>go(1),disabled:i>=posts.length-1,'aria-label':'Next',className:'act90',style:{color:'#fff',opacity:i>=posts.length-1?.3:1,fontSize:22,padding:8}},'⏭')),
    h('div',{className:'sx',style:{display:'flex',justifyContent:'space-around',gap:4,padding:'4px 8px 12px',overflowX:'auto',borderBottom:'1px solid rgba(255,255,255,.08)'}},
      act(Icons.check(20),'Done',()=>onDone(cur),done,'#2f9e44'),
      act(Icons.download(19),saved?'Saved':'Save',()=>{if(!saved)onSave(cur)},saved),
      act(hasTx?SVG_PAPER(19):SVG_TX(19),hasTx?'Read':'Transcript',()=>onTool(cur,hasTx?'newspaper':'transcript'),hasTx),
      act(Icons.ai(19),'Summary',()=>onTool(cur,'summary')),
      act(Icons.share(19),'Share',()=>shareText(cleanEntryTitle(cur.e.title,cur.it.name),'',cur.e.url))),
    h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'8px 0 calc(16px + '+SAFE_B+')'}},
      h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.08em',textTransform:'uppercase',opacity:.55,padding:'4px 14px 6px'}},'Up next'),
      posts.map((p,k)=>h('button',{key:p.e.url+k,onClick:()=>{setI(k);setStarted(true)},className:'act98',style:{display:'flex',gap:10,width:'100%',textAlign:'left',padding:'7px 14px',color:'#fff',background:k===i?'rgba(255,255,255,.08)':'transparent',opacity:isDone(p)&&k!==i?.45:1}},
        h('span',{style:{width:22,fontSize:12,opacity:.6,paddingTop:16,textAlign:'right',flexShrink:0}},k===i?'▶':String(k+1)),
        h('img',{src:entryThumb(p.e)||('https://i.ytimg.com/vi/'+ytIdOf(p.e.url)+'/mqdefault.jpg'),alt:'',loading:'lazy',style:{width:110,aspectRatio:'16 / 9',objectFit:'cover',borderRadius:skR(8),flexShrink:0,background:'#222'}}),
        h('span',{style:{flex:1,minWidth:0}},
          h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:13.5,fontWeight:600,lineHeight:1.3,textDecoration:isDone(p)?'line-through':'none'}},cleanEntryTitle(p.e.title,p.it.name)),
          h('span',{style:{display:'block',fontSize:11.5,opacity:.6,marginTop:3}},p.it.name+' · '+fmtAgo(p.e.publishedMs)))))));
  return ReactDOM.createPortal(node,document.body);
}

/* My Routine sources: every item belongs to exactly one — YouTube, a social app, or Web (blogs, news, sites) */
const YT_PL_MAX=50; // watch_videos takes up to 50 ids
const SRC_DEF=[['youtube','YouTube'],['instagram','Instagram'],['x','X'],['telegram','Telegram'],['threads','Threads'],['reddit','Reddit'],['bluesky','Bluesky'],['mastodon','Mastodon'],['substack','Substack'],['web','Web']];
const SRC_ICON={
  all:s=>Svg({size:s},h('rect',{x:4,y:4,width:6.5,height:6.5,rx:1.8,stroke:'currentColor',strokeWidth:1.7}),h('rect',{x:13.5,y:4,width:6.5,height:6.5,rx:1.8,stroke:'currentColor',strokeWidth:1.7}),h('rect',{x:4,y:13.5,width:6.5,height:6.5,rx:1.8,stroke:'currentColor',strokeWidth:1.7}),h('rect',{x:13.5,y:13.5,width:6.5,height:6.5,rx:1.8,stroke:'currentColor',strokeWidth:1.7})),
  youtube:s=>Svg({size:s},h('rect',{x:3,y:6,width:18,height:12.5,rx:3.6,stroke:'currentColor',strokeWidth:1.7}),h('path',{d:'M10.4 9.6v5.3l4.4-2.65-4.4-2.65Z',fill:'currentColor'})),
  instagram:s=>Svg({size:s},h('rect',{x:4,y:4,width:16,height:16,rx:4.6,stroke:'currentColor',strokeWidth:1.7}),h('circle',{cx:12,cy:12,r:3.6,stroke:'currentColor',strokeWidth:1.7}),h('circle',{cx:16.6,cy:7.4,r:1,fill:'currentColor'})),
  x:s=>Svg({size:s},P('M5 4.5l14 15M19 4.5l-14 15')),
  telegram:s=>Svg({size:s},P('M20.5 4.5 3.8 11.1c-.8.3-.8 1.4 0 1.6l4.2 1.3 1.6 4.9c.2.7 1.1.9 1.6.4l2.4-2.3 4.3 3.1c.6.4 1.4.1 1.6-.6l2.9-12.9c.2-.8-.6-1.4-1.4-1.1Z'),P('M8 14l8.3-6.1')),
  threads:s=>Svg({size:s},P('M16.4 8.4C15.5 6.2 13.7 5 11.3 5 7.8 5 5.5 7.8 5.5 12s2.3 7 5.9 7c2.8 0 4.8-1.5 5.4-4 .7-2.9-.8-4.9-3.9-4.9-2.1 0-3.5 1.1-3.5 2.7 0 1.5 1.2 2.4 2.7 2.4 2.7 0 3.7-2.7 3.2-6.2')),
  reddit:s=>Svg({size:s},h('ellipse',{cx:12,cy:14,rx:7.5,ry:5.2,stroke:'currentColor',strokeWidth:1.7}),h('circle',{cx:9.3,cy:13.6,r:1,fill:'currentColor'}),h('circle',{cx:14.7,cy:13.6,r:1,fill:'currentColor'}),P('M12 8.8l1.2-4.3 3.6.9'),h('circle',{cx:17.6,cy:5.6,r:1.2,stroke:'currentColor',strokeWidth:1.5})),
  bluesky:s=>Svg({size:s},P('M12 11.2C10.6 8.4 7.6 5.6 5.6 5.6c-1.6 0-1.6 2-1 4 .7 2.5 3.2 3 5 2.6-2.5.6-3.8 2.4-2 4.2 2 2 3.6-.6 4.4-2.4.8 1.8 2.4 4.4 4.4 2.4 1.8-1.8.5-3.6-2-4.2 1.8.4 4.3-.1 5-2.6.6-2 .6-4-1-4-2 0-5 2.8-6.4 5.6Z')),
  mastodon:s=>Svg({size:s},P('M19.5 13.6c-.3 1.5-2.4 3-4.8 3.3-1.3.2-2.5.3-3.8.2-2.1-.1-3.8-.5-3.8-.5v.6c.3 2.2 2.2 2.4 4 2.4 1.8.1 3.4-.4 3.4-.4l.1 1.6s-1.3.7-3.5.8c-1.2.1-2.8 0-4.6-.5-3.9-1-4.6-5-4.7-9.1V8.6c0-4.1 2.7-5.3 2.7-5.3 1.4-.6 3.7-.9 6.2-.9h.1c2.5 0 4.8.3 6.2.9 0 0 2.7 1.2 2.7 5.3 0 0 0 3-.3 5Z'),P('M8.4 13V8.9c0-.9.7-1.6 1.6-1.6s1.6.7 1.6 1.6v2.3-2.3c0-.9.7-1.6 1.6-1.6s1.6.7 1.6 1.6V13')),
  substack:s=>Svg({size:s},P('M5.5 4.8h13M5.5 8.6h13'),P('M5.5 12.4h13v7.3l-6.5-3.7-6.5 3.7v-7.3Z')),
  web:s=>Icons.globe(s)
};
/* social apps in Today: Instagram-style feed (cards you scroll) or YouTube-Shorts style (full screen, swipe up).
   Chosen per app with the button next to 🕘 (or ⋯ → Layout) and kept in settings.socialLayout. */
const LAYOUT_ICON={
  feed:s=>Svg({size:s},h('rect',{x:4.5,y:3.5,width:15,height:9,rx:2.2,stroke:'currentColor',strokeWidth:1.7}),P('M4.5 16.2h15M4.5 20h10')),
  shorts:s=>Svg({size:s},h('rect',{x:6.5,y:2.8,width:11,height:18.4,rx:2.8,stroke:'currentColor',strokeWidth:1.7}),h('path',{d:'M10.6 9.4v5.2l4.2-2.6-4.2-2.6Z',fill:'currentColor'})),
  list:s=>Svg({size:s},P('M9 6.5h11M9 12h11M9 17.5h11'),h('circle',{cx:4.6,cy:6.5,r:1.3,fill:'currentColor'}),h('circle',{cx:4.6,cy:12,r:1.3,fill:'currentColor'}),h('circle',{cx:4.6,cy:17.5,r:1.3,fill:'currentColor'}))
};
function srcOf(it){
  if(!it)return'web';
  if(it.kind==='youtube'||/(^|\/\/|\.)(youtube\.com|youtu\.be)/i.test(String(it.url||'')))return'youtube';
  const R=window.InstaRoutine,p=R&&R.platformOf(it);return p||'web';
}
/* a platform's logo for Home (neutral: the interface's own colours, never the brand's).
   corner: a small round badge for an avatar's corner; tag: a dark pill for pictures (logo, optionally the name) */
const HOME_PLAT_LABEL={youtube:'YouTube',instagram:'Instagram',x:'X',telegram:'Telegram',threads:'Threads',reddit:'Reddit',bluesky:'Bluesky',mastodon:'Mastodon',substack:'Substack',web:'Web'};
window.InstaPlat={
  of:it=>srcOf(it),label:k=>HOME_PLAT_LABEL[k]||'Web',glyph:(k,s)=>(SRC_ICON[k]||SRC_ICON.web)(s),
  corner:(T,it,s)=>{const k=srcOf(it);return h('span',{'aria-label':HOME_PLAT_LABEL[k]||'Web',style:{position:'absolute',right:-3,bottom:-3,width:s,height:s,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',
    background:T.sheet||T.bg,color:T.fg,boxShadow:'0 0 0 1.5px '+hexA(T.fg,.14)+', 0 1px 3px rgba(0,0,0,.25)',pointerEvents:'none'}},(SRC_ICON[k]||SRC_ICON.web)(Math.round(s*.66)))},
  tag:(it,s,named,style)=>{const k=srcOf(it);return h('span',{style:Object.assign({display:'inline-flex',alignItems:'center',gap:5,padding:named?'3px 8px 3px 6px':3,borderRadius:skR(7),
    background:'rgba(0,0,0,.62)',color:'#fff',fontSize:11,fontWeight:700,pointerEvents:'none',lineHeight:1},style||{})},(SRC_ICON[k]||SRC_ICON.web)(s),named?(HOME_PLAT_LABEL[k]||'Web'):null)}
};
/* Groups: YouTube and Web share brief.groups without a platform; every social platform
   (Instagram, X, Telegram, Threads, Reddit, Bluesky, Mastodon…) has its own groups, marked g.platform. */
function platOfItem(it){const s=srcOf(it);return s==='youtube'||s==='web'?null:s}
function migratePlatGroups(b){
  const groups=(b.groups||[]).slice(),items=(b.items||[]).slice(),made={};
  (b.groups||[]).forEach(g=>{if(g.platform)return;
    [...new Set(items.filter(it=>it.groupId===g.id).map(platOfItem).filter(Boolean))].forEach(p=>{const ng={id:uid(),name:g.name,platform:p};groups.push(ng);made[p+'|'+g.id]=ng.id})});
  return{...b,platGroupsV1:true,groups,items:items.map(it=>{const k=made[platOfItem(it)+'|'+it.groupId];return k?{...it,groupId:k}:it})};
}
/* a social item put in a shared group lands in its platform's group of the same name (made if missing) */
function platGroupFix(b,it){
  const p=platOfItem(it);if(!p||!it.groupId)return{b,it};const gs=b.groups||[];const g=gs.find(x=>x.id===it.groupId);
  if(!g||(g.platform||null)===p)return{b,it};
  const ex=gs.find(x=>x.platform===p&&x.name===g.name);if(ex)return{b,it:{...it,groupId:ex.id}};
  const ng={id:uid(),name:g.name,platform:p};return{b:{...b,groups:gs.concat([ng])},it:{...it,groupId:ng.id}};
}
/* My Routine → ⋯ → Auto-paper: pick the YouTube groups whose new long videos get transcribed by themselves.
   The list goes to GitHub with your sources; the feed job then sends each new video to Whisper on your Mac,
   and the app gathers the transcripts into that day's paper (Home → Editions). */
function AutoPaperSheet({T,brief,onBrief,toastFn,onClose}){
  const groups=(brief.groups||[]).filter(g=>!g.platform);const on=new Set(brief.autoGroups||[]);
  const nIn=g=>(brief.items||[]).filter(it=>it.kind==='youtube'&&it.groupId===g.id).length;
  const flip=id=>onBrief(b=>{const s=new Set(b.autoGroups||[]);s.has(id)?s.delete(id):s.add(id);return{...b,autoGroups:[...s]}});
  const st=useSourcesSync();const pending=st.sentSig!==sourcesSig(brief);
  return h(Sheet,{T,onClose,title:'Auto-paper',z:90,maxH:'88%'},
    h('div',{style:{padding:'0 20px 18px'}},
      h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.55,marginBottom:12}},'New long videos (not Shorts) from these groups are transcribed by Whisper on your Mac as they come in. Once two or more are in, today’s paper appears on Home → Editions, and here in My Routine. While your Mac is off, they wait and run when it’s back.'),
      !groups.length?h('div',{style:{fontSize:14,color:T.sub,padding:'10px 0'}},'Make a group first (Manage → +), then pick it here.'):
      h('div',{style:{borderRadius:skR(14),overflow:'hidden',background:T.card}},groups.map((g,i)=>{const sel=on.has(g.id);
        return h('button',{key:g.id,onClick:()=>flip(g.id),className:'act98',style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'13px 14px',color:T.fg,borderBottom:i<groups.length-1?'1px solid '+T.hair:'none'}},
          h('span',{style:{width:22,height:22,borderRadius:skR(11),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid '+(sel?T.accent:T.hair),background:sel?T.accent:'transparent',color:T.onAccent}},sel?Icons.check(13):null),
          h('span',{style:{flex:1,fontSize:15.5,fontWeight:sel?650:500}},g.name),
          h('span',{style:{fontSize:13,color:T.sub}},nIn(g)+' channel'+(nIn(g)===1?'':'s')))})),
      h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,margin:'12px 2px'}},GH_TOKEN_NOW?'Your choice goes to GitHub by itself in a few seconds.':'Send your choice to GitHub once (same page as your sources): '),
      !GH_TOKEN_NOW?h('button',{onClick:()=>setupServerRefresh(brief,toastFn),className:'act95',style:{width:'100%',padding:12,borderRadius:skR(12),background:pending?T.accent:T.card,color:pending?T.onAccent:T.fg,fontSize:15,fontWeight:650}},pending?'Send to GitHub':'Send again'):null,
      h('div',{style:{fontSize:12,color:T.sub,lineHeight:1.5,marginTop:12}},'Needs Whisper on your Mac set up once (Settings → AI → Whisper on my Mac). Each transcript also stays on the video, so Read in the ⌄ list opens it straight away.')));
}
function BriefView({T,S,brief,onBars,onBrief,toastFn,onSetting,onAskClaude,isSaved,onSaveEntry,onVideoTool,txOf,paperTx,onDeckPeek,onOpenReader,readerFor,overlayOpen,browserOpen,onMakePaper,onView,paperToday,onOpenPaper,onHome,onRoutineSettings}){
  const groups=brief.groups||[],items=brief.items||[],feeds=brief.feeds||{};
  useEffect(()=>{if(!brief.platGroupsV1)onBrief(b=>b.platGroupsV1?b:migratePlatGroups(b))},[brief.platGroupsV1]);
  useAvatars(); // channel logos / profile pictures (re-renders once they arrive)
  // accounts saved as plain links (Add to My Routine) get their app and handle, so they sync and fetch like the rest
  useEffect(()=>{if(items.some(it=>fixSocialItem(it)!==it))onBrief(b=>({...b,items:(b.items||[]).map(fixSocialItem)}))},[items.length]);
  const groupsFor=p=>groups.filter(g=>(g.platform||null)===(p||null));
  const inOwnGroup=it=>!!it.groupId&&groupsFor(platOfItem(it)).some(g=>g.id===it.groupId);
  const snoozedNow=id=>{const u=brief.snoozed&&brief.snoozed[id];return!!(u&&u>Date.now())};
  const [view,setViewS]=useState(()=>{try{return localStorage.getItem('insta_routine_view')||'today'}catch(e){return'today'}});
  const [rsrc,setRsrcS]=useState(()=>{try{return localStorage.getItem('insta_routine_src')||'youtube'}catch(e){return'youtube'}});
  const setRsrc=k=>{setRsrcS(k);try{localStorage.setItem('insta_routine_src',k)}catch(e){}};
  const setMSrc=k=>{setRsrc(k);setMSel(null)}; // Today and Manage share one selected app
  const [pday,setPday]=useState(null);const [filterOpen,setFilterOpen]=useState(false);
  const [ytPl,setYtPl]=useState(null); // YouTube playlist picker: {sel:[urls], link}
  const [todayAcct,setTodayAcct]=useState(null); // Today: one channel picked from the circles row
  /* the Today header can slide away to the left (‹), leaving a round › tab that brings it back; remembered */
  const [hdrMin,setHdrMinS]=useState(()=>{try{return localStorage.getItem('insta_rt_hdr')==='1'}catch(e){return false}});
  const setHdrMin=v=>{vibrate(6);setHdrMinS(v);try{localStorage.setItem('insta_rt_hdr',v?'1':'0')}catch(e){}};
  const todaySwipe=useRef({x:0,y:0,on:false,edge:false});
  /* the four tabs on top: Feed (cards) · Reels (full screen) · Legacy (the earlier Today / List screens, unchanged) · Accounts */
  const RTX=window.InstaRoutineTabs;
  const [rtab,setRtabS]=useState(()=>{try{const v=localStorage.getItem('insta_rt_tab');return['feed','reels','legacy','accounts'].includes(v)?v:'feed'}catch(e){return'feed'}});
  const [fGrp,setFGrp]=useState('all'); // Feed / Reels: one group of the selected app, or all
  /* ♥ Favorites (bottom bar): Posts · Newspaper · Manage, remembered */
  const FAVX=window.InstaFavorites;
  /* Trending (Favorites tab): every refresh's YouTube view counts go into a small history on this device, to measure growth */
  const TRX=window.InstaTrending;
  useEffect(()=>{if(TRX)TRX.recordViews(feeds)},[feeds]);
  const [favOn,setFavOnS]=useState(()=>{try{return localStorage.getItem('insta_rt_fav')==='1'}catch(e){return false}});
  const setFavOn=v=>{setBarHidden(false);setFavOnS(v);try{localStorage.setItem('insta_rt_fav',v?'1':'0')}catch(e){}};
  const [favTab,setFavTabS]=useState(()=>{try{const v=localStorage.getItem('insta_rt_favtab');return['posts','trend','paper','manage'].includes(v)?v:'posts'}catch(e){return'posts'}});
  const setFavTab=v=>{if(v!==favTab)vibrate(6);setBarHidden(false);setFavTabS(v);try{localStorage.setItem('insta_rt_favtab',v)}catch(e){}};
  const [ctlOpen,setCtlOpen]=useState(false); // the bottom sheet with every control
  const [tabDir,setTabDir]=useState(''); // 'R' / 'L': which way the new tab glides in
  const [barHidden,setBarHidden]=useState(false); // Feed: the tab row slides away while you scroll down
  const lastScroll=useRef(0);
  /* Feed's scroller: hide the tab row and the pill while scrolling down, bring them back on the way up */
  const feedScrollRef=el=>{if(!el||el.__rtScroll)return;el.__rtScroll=true;lastScroll.current=el.scrollTop;
    el.addEventListener('scroll',()=>{const y=el.scrollTop,d=y-lastScroll.current;
      if(y<48)setBarHidden(false);else if(d>7)setBarHidden(true);else if(d<-7)setBarHidden(false);
      lastScroll.current=y},{passive:true})};
  const hideLegacy=!!(S&&S.routineHideLegacy);
  const rtTabs=RTX?RTX.TABS.filter(t=>!(hideLegacy&&t[0]==='legacy')):[];
  useEffect(()=>{if(hideLegacy&&rtab==='legacy')setRtabS('feed')},[hideLegacy,rtab]);
  const fullScr=RTX?(rtab==='feed'||rtab==='reels'||(rtab==='legacy'&&view==='today')):view==='today';
  /* FeedDeck mode (Settings → My Routine → Layout): columns instead of the tabs; "Accounts" in the deck opens the
     normal Accounts tab for a moment (deckPeek), with a button back to the deck */
  const [deckPeek,setDeckPeek]=useState(false);
  const [mgTab,setMgTab]=useState('accounts'); // FeedDeck › Manage: Accounts · Groups
  const [bulkReq,setBulkReq]=useState(0);      // FeedDeck › + › Bulk import opens the Accounts bulk sheet
  const deckOn=!!(S&&S.feedDeckMode)&&!!window.InstaFeedDeck&&!deckPeek;
  useEffect(()=>{if(!(S&&S.feedDeckMode))setDeckPeek(false)},[S&&S.feedDeckMode]);
  /* FeedDeck's Manage page has the deck's own bar, so the app's bar steps aside */
  useEffect(()=>{onDeckPeek&&onDeckPeek(!!(S&&S.feedDeckMode&&deckPeek))},[deckPeek,S&&S.feedDeckMode]);
  useEffect(()=>()=>{onDeckPeek&&onDeckPeek(false)},[]);
  useEffect(()=>{onView&&onView(fullScr||deckOn?'today':'manage')},[fullScr,deckOn]); // the app hides its floating bar on full-screen tabs
  const [mSel,setMSel]=useState(null); // Manage: ids ticked in Select mode (null = off)
  const [mDelAsk,setMDelAsk]=useState(false);
  const lpRef=useRef({t:0,fired:false});
  const visAll=items.filter(i=>!snoozedNow(i.id)&&!i.muted&&srcOf(i)!=='web'); // muted accounts stay only in Accounts
  /* the apps you follow (Web is gone); the selected one drives Today, Manage and Past days */
  const appList=SRC_DEF.filter(([k])=>k!=='web'&&visAll.some(it=>srcOf(it)===k));
  const appK=appList.some(([k])=>k===rsrc)?rsrc:(appList[0]?appList[0][0]:'youtube');
  const mEff=appK;
  /* opening My Routine lands on the app's own default tab (Settings → My Routine): Reels for Instagram / X / Telegram, Feed for YouTube */
  useEffect(()=>{if(RTX&&(rtab==='feed'||rtab==='reels'))setRtabS(routineDefaultTab(S,rsrc==='all'?'all':appK))},[]);
  const prevAppRef=useRef(null);
  const toggleAll=()=>{vibrate(6);if(rsrc==='all'){const pv=prevAppRef.current;pickApp(pv&&appList.some(([k])=>k===pv)?pv:(appList[0]||['youtube'])[0])}else{prevAppRef.current=rsrc;pickApp('all')}};
  const pickApp=k=>{setRsrc(k);if(RTX&&(rtab==='feed'||rtab==='reels')){const d=routineDefaultTab(S,k);if(d!==rtab){setTabDir(d==='reels'?'R':'L');setRtabS(d)}}};
  const vis=fullScr?visAll:visAll.filter(i=>srcOf(i)===appK);
  // once: Web sources are removed (you asked for Web to go)
  useEffect(()=>{if(!brief.webRemovedV1)onBrief(b=>b.webRemovedV1?b:{...b,webRemovedV1:true,items:(b.items||[]).filter(it=>srcOf(it)!=='web')})},[brief.webRemovedV1]);
  const slots=(brief.slots&&brief.slots.length?brief.slots:BRIEF_SLOTS0).slice().sort((a,b)=>tmin(a.time)-tmin(b.time));
  // The clock has to tick: a PWA stays open for days, and without a re-render the
  // routine window never rolls over, so Catch-up would never sweep or refresh.
  const [,setClock]=useState(0);
  const now=new Date();
  const [sel,setSel]=useState(null); // slot id being viewed (null = current/active)
  const win=briefWindow(slots,sel,now)||{activeSlotId:'',sel:'',start:0,end:0,key:'',future:null};
  const curSlot=slots.find(s=>s.id===win.sel)||slots[0]||{name:'Routine',time:'00:00'};
  /* One switch beside the period label, for every app (YouTube too) and for past days:
     Feed = Instagram-style cards · Shorts = full screen, swipe up · List = channels and groups (manage) */
  const rView=(S&&S.routineView)||'';
  const layoutOf=k=>rView==='feed'||rView==='shorts'?rView:(k!=='youtube'&&((S&&S.socialLayout)||{})[k]!=='shorts'?'feed':'shorts');
  const setRView=v=>{onSetting&&onSetting({routineView:v});vibrate(6);setView(v==='list'?'manage':'today')};
  const viewSwitch=dark=>{const cur=view==='manage'?'list':layoutOf(appK);
    const b=(k,icon,label)=>h('button',{key:k,onClick:()=>setRView(k),'aria-label':label+' view','aria-pressed':cur===k,title:label,className:'act95',
      style:{width:dark?34:28,height:28,borderRadius:skR(14),display:'flex',alignItems:'center',justifyContent:'center',transition:'background 160ms',
        background:cur===k?(dark?'#fff':T.fg):'transparent',color:cur===k?(dark?'#000':T.bg):(dark?'#fff':T.fg)}},icon);
    return h('div',{role:'group','aria-label':'View',style:Object.assign({display:'flex',gap:2,padding:3,borderRadius:skR(17),flexShrink:0,pointerEvents:'auto'},
        dark?{background:'rgba(0,0,0,.45)',border:'1px solid rgba(255,255,255,.25)',backdropFilter:'blur(12px)',WebkitBackdropFilter:'blur(12px)'}:{background:T.card})},
      b('feed',LAYOUT_ICON.feed(16),'Feed'),b('shorts',LAYOUT_ICON.shorts(16),'Shorts'),b('list',LAYOUT_ICON.list(16),'List'))};
  const doneIds=briefDoneIds(brief.done,win.key);
  const [act,setAct]=useState(null);
  const [moveIt,setMoveIt]=useState(null);
  const [edit,setEdit]=useState(null);
  const [grp,setGrp]=useState(null);
  const [gName,setGName]=useState('');
  const [busy,setBusy]=useState(false);
  const [slotSheet,setSlotSheet]=useState(false);
  const [manage,setManage]=useState(false); // group management lives in a sheet, not on every card
  // Per-source collapse (and per-group collapse inside the All tab); persisted.
  const [collapsed,setCollapsed]=useState(()=>{try{return new Set(JSON.parse(localStorage.getItem('insta_brief_collapsed')||'[]'))}catch(e){return new Set()}});
  const toggleCollapse=key=>setCollapsed(prev=>{const n=new Set(prev);n.has(key)?n.delete(key):n.add(key);try{localStorage.setItem('insta_brief_collapsed',JSON.stringify([...n]))}catch(e){}return n});
  const [briefLog,setBriefLog]=useState(loadBriefLog);
  // A ref mirror so the catch-up sweep can merge into the current log without
  // taking briefLog as a dependency (which would re-run it on its own writes).
  const logRef=useRef(briefLog);
  const putLog=l=>{logRef.current=l;setBriefLog(l);saveBriefLog(l)};
  const [kept,setKept]=useState(loadKept);
  // Per-source "+N more" expansion inside a catch-up day block.
  const [histOpen,setHistOpen]=useState(()=>new Set());
  const toggleHist=k=>setHistOpen(prev=>{const n=new Set(prev);n.has(k)?n.delete(k):n.add(k);return n});
  const [streakDays,setStreakDays]=useState(loadStreakDays);
  const [focus,setFocus]=useState(loadBriefFocus);
  const setFocusP=v=>{setFocus(v);try{BRIEF_FOCUS_STICKY[v]?localStorage.setItem('insta_brief_focus',v):localStorage.removeItem('insta_brief_focus')}catch(e){}};
  const [query,setQuery]=useState('');
  const [searchOpen,setSearchOpen]=useState(false);
  const toggleSearch=()=>setSearchOpen(o=>{const n=!o;if(!n)setQuery('');return n});
  const setRtab=v=>{if(v===rtab){if(v==='legacy'&&view!=='today')setView('today');return}vibrate(6);
    {const ks=['feed','reels','accounts','legacy'];setTabDir(ks.indexOf(v)>ks.indexOf(rtab)?'R':'L')}setRtabS(v);setCtlOpen(false);setBarHidden(false);setMSel(null);
    try{localStorage.setItem('insta_rt_tab',v)}catch(e){}};
  const [tab,setTab]=useState(loadBriefTab);
  const [day,setDay]=useState(null); // catch-up day key being viewed; null = newest, '_kept' = pinned
  /* Rollover tracking follows the *live* window, never the slot you are merely
     browsing: tapping "Morning" at night must not rewrite the baseline that
     catch-up measures the gap from. */
  const liveWin=briefWindow(slots,null,now)||{sel:'',start:0,end:0,key:''};
  const liveSlot=slots.find(s=>s.id===liveWin.sel)||curSlot;
  const gapRef=useRef(null);
  const [feedTick,setFeedTick]=useState(0);
  useEffect(()=>{ // note the stretch that rolled over while we were away, then move the baseline
    if(!liveWin.key)return;
    let stored=null;try{stored=JSON.parse(localStorage.getItem(BRIEF_LASTWIN_KEY)||'null')}catch(e){}
    if(stored&&stored.key&&stored.key!==liveWin.key){
      // The gap runs to the start of the window you are in now, not to the last
      // moment the app happened to be open — everything in between is exactly
      // what "catch up" means. Anything older than the log's own 14-day life is
      // pointless to snapshot.
      const from=Math.max(Number(stored.start)||0,Date.now()-LOG_MAX_AGE);
      if(from>0&&liveWin.start>from){const g=gapRef.current;
        gapRef.current={from:g?Math.min(g.from,from):from,to:g?Math.max(g.to,liveWin.start):liveWin.start}}
    }
    try{localStorage.setItem(BRIEF_LASTWIN_KEY,JSON.stringify({key:liveWin.key,start:liveWin.start,end:liveWin.end,slotName:liveSlot.name}))}catch(e){}
  },[liveWin.key]);
  useEffect(()=>{ // sweep that gap into the log — again once the feeds land, since a cold start sees stale caches
    const gap=gapRef.current;if(!gap)return;
    const fresh=buildCatchUpEntries({slots,items,groups,feeds,seen:brief.seen||{},snoozed:brief.snoozed,
      doneOf:k=>briefDoneIds(brief.done,k),fromTs:gap.from,toTs:gap.to});
    const next=mergeCatchUp(logRef.current,fresh);
    if(next!==logRef.current)putLog(next);
  },[liveWin.key,feedTick]);
  /* Refresh every source's recent items. `force` ignores the freshness window
     (manual refresh, window rollover); otherwise only feeds older than 10 min. */
  const itemsRef=useRef(items),feedsRef=useRef(feeds);itemsRef.current=items;feedsRef.current=feeds;
  const aliveRef=useRef(true);
  const refreshingRef=useRef(false);
  const [refreshing,setRefreshing]=useState(false);
  // how current the data on screen is — seeded from the cache so a cold start never says "Not checked yet"
  const [feedsAt,setFeedsAt]=useState(()=>Object.values(feeds).reduce((m,c)=>Math.max(m,(c&&c.fetchedAt)||0),0));
  const activeTabRef=useRef('');
  const failRef=useRef({}); // source id -> {at,n}: a failing source backs off instead of being retried every tick
  const [progress,setProgress]=useState(null); // {done,total} while a pass is running
  const [failN,setFailN]=useState(0);
  const [snapAt,setSnapAt]=useState(0); // when the server snapshot (GitHub Action) last refreshed
  const [proxyDown,setProxyDown]=useState(false); // the pass gave up early because no proxy answered
  const manualRef=useRef(false);
  const refreshFeeds=useCallback(async(force,manual)=>{
    if(refreshingRef.current){if(manual)toastFn('Already refreshing…');return}
    manualRef.current=!!manual;
    const t0=Date.now();
    const list=itemsRef.current.filter(it=>{
      if(!hasFeed(it))return false;
      if(force)return true; // manual refresh / window rollover ignores backoff
      const f=failRef.current[it.id];
      if(f&&t0-f.at<Math.min(30,5*f.n)*60000)return false; // 5, 10, 15… up to 30 min between retries
      const c=feedsRef.current[it.id];
      return!(c&&t0-(c.fetchedAt||0)<5*60*1000); // every 5 minutes at most per source while the app is open
    });
    if(!list.length){if(manual)toastFn('Nothing to refresh yet — add sources in Accounts');return}
    // what you are looking at refreshes first
    const tabNow=activeTabRef.current;
    list.sort((a,b)=>((a.groupId===tabNow||tabNow==='all')?0:1)-((b.groupId===tabNow||tabNow==='all')?0:1));
    refreshingRef.current=true;setRefreshing(true);setProgress({done:0,total:list.length});
    const total0=list.length;
    let idx=0,done=0,ok=0,bad=0,tripped=false;
    // 1) Server snapshot (GitHub Action): one small request, no proxies — an
    //    instant first paint. GitHub runs that job only a few times a day at
    //    random times, so the snapshot is a base, never the last word: each
    //    source is stamped with the time the *server* fetched it (not now), and
    //    anything older than SNAP_FRESH_MS — or everything, on a manual
    //    Refresh / routine rollover — still goes live below.
    let todoAll=list;
    const fromSnap=new Set();
    let snapUsedAt=0;
    try{
      const snap=await fetchFeedsSnapshot(force);
      if(snap&&aliveRef.current){
        setSnapAt(snap.at||0);
        const left=[];
        for(const it of list){
          const sp=feedSpec(it),e=sp&&snap.feeds[sp.key||sp.url];
          const at=(e&&e.at)||snap.at||0;
          const have=feedsRef.current[it.id];
          let es=null;
          // never let an older server copy overwrite something fresher we already hold
          if(e&&e.body&&at&&!(have&&(have.fetchedAt||0)>=at)){try{es=sp.parse(e.body)}catch(err){}}
          if(es){fromSnap.add(it.id);snapUsedAt=Math.max(snapUsedAt,at);onBrief(b=>({...b,feeds:{...(b.feeds||{}),[it.id]:{fetchedAt:at,entries:es}}}))}
          if(!force&&Date.now()-Math.max(at,(have&&have.fetchedAt)||0)<SNAP_FRESH_MS&&(es||have)){delete failRef.current[it.id];done++}
          else left.push(it);
        }
        setProgress({done,total:total0});
        todoAll=left;
      }
    }catch(e){todoAll=list}
    list.splice(0,list.length,...todoAll.slice());
    // 2) With your own proxy: one request for every feed. Anything it could not
    // deliver falls through to the one-by-one path below.
    let rest=list.slice();
    if(list.length&&getFeedProxy()){
      try{
        const specs=list.map(it=>({it,sp:feedSpec(it)})).filter(x=>x.sp);
        const bodies=await fetchBatchViaOwnProxy(specs.map(x=>x.sp.url),12000);
        const left=[];
        for(const{it,sp}of specs){
          const body=bodies[sp.url];let es=null;
          if(body){try{es=sp.parse(body)}catch(e){}}
          if(es&&aliveRef.current){delete failRef.current[it.id];ok++;done++;onBrief(b=>({...b,feeds:{...(b.feeds||{}),[it.id]:{fetchedAt:Date.now(),entries:es}}}))}
          else left.push(it);
        }
        if(aliveRef.current)setProgress({done,total:total0});
        rest=left;
      }catch(e){rest=list} // no batch endpoint / proxy down: the normal path decides
    }
    const todo=rest.slice();list.length=0;todo.forEach(x=>list.push(x));idx=0; // (rest may be the same array as list)
    const withTimeout=(pr,ms)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))]);
    const worker=async()=>{
      while(idx<list.length&&aliveRef.current&&!tripped){
        const it=list[idx++];
        try{
          const es=await withTimeout(fetchFeed(it),20000);
          if(!es)throw new Error('no feed');
          delete failRef.current[it.id];ok++;bad=0;
          if(aliveRef.current)onBrief(b=>({...b,feeds:{...(b.feeds||{}),[it.id]:{fetchedAt:Date.now(),entries:es}}}));
        }catch(e){const f=failRef.current[it.id]||{n:0};failRef.current[it.id]={at:Date.now(),n:f.n+1,soft:fromSnap.has(it.id)||!!(feedsRef.current[it.id]&&feedsRef.current[it.id].entries)};
          // nothing has worked and the first few all failed: the proxies are down, so stop waiting on the rest
          if(++bad>=4&&!ok)tripped=true}
        done++;if(aliveRef.current)setProgress({done,total:total0});
      }
    };
    try{await Promise.all([worker(),worker(),worker()])}
    finally{
      refreshingRef.current=false;
      if(aliveRef.current){
        setRefreshing(false);setProgress(null);
        // a source that still shows something (server copy / last good fetch) is "not live", not "broken"
        setFailN(itemsRef.current.filter(it=>failRef.current[it.id]&&!failRef.current[it.id].soft).length);
        setProxyDown(tripped&&!snapUsedAt);
        if(ok)setFeedsAt(Date.now());
        else if(snapUsedAt)setFeedsAt(a=>Math.max(a,snapUsedAt));
        setFeedTick(t=>t+1);
        if(manualRef.current){manualRef.current=false;
          /* say what happened, so a refresh never looks like it did nothing */
          const failed=itemsRef.current.filter(it=>failRef.current[it.id]&&failRef.current[it.id].at>=t0).length;
          const miss=unsyncedIds({items:itemsRef.current},srvStore.st.j).size;
          const got=fromSnap.size+ok;
          toastFn(!got?'Couldn’t reach your sources'+(miss?' · '+miss+' aren’t on your feed server yet — tap Send in the banner':' · try again in a minute'):
            'Updated '+got+' source'+(got===1?'':'s')+(fromSnap.size?' ('+fromSnap.size+' from your feed server)':'')+(failed?' · '+failed+' couldn’t load':'')+(miss?' · '+miss+' not on your server':''));
        }
      }
    }
  },[]);
  useEffect(()=>{aliveRef.current=true;return()=>{aliveRef.current=false}},[]);
  const manualRefresh=()=>{vibrate(6);loadServerSources(true);refreshFeeds(true,true)};
  /* sources the feed server doesn't fetch yet (they fall back to public proxies, which are often blocked) */
  const srvSrc=useServerSources();
  const unsynced=useMemo(()=>unsyncedIds(brief,srvSrc.j),[srvSrc.j,items]);
  const unsyncN=unsynced.size;
  const sentRecently=(()=>{try{return Date.now()-(+localStorage.getItem('insta_acct_sent')||0)<15*60000}catch(e){return false}})();
  /* one search for all of My Routine (every app, tab and day): its results stand in for the tab's content */
  const [searchReels,setSearchReels]=useState(null); // {list,i}: a video result opened in the video viewer
  const searchResultsEl=(padT,padB,inline)=>RTX&&RTX.RoutineSearchResults&&searchOpen&&query.trim()?h(RTX.RoutineSearchResults,{T,items:items.filter(i=>!snoozedNow(i.id)),feeds,query,seen:brief.seen||{},
    padTop:padT,padBottom:padB,inline,onOpenPost:p=>openEntry(p.e),onPlay:(list,i)=>setSearchReels({list,i})}):null;
  const searchReelsEl=searchReels&&window.InstaRoutine&&window.InstaRoutine.ReelsHost?h(window.InstaRoutine.ReelsHost,{T,S,posts:searchReels.list,start:searchReels.i,
    isDone:p=>!!(brief.seen||{})[p.e.url],onDone:p=>shortsDone(p),isSaved:e=>!!(isSaved&&isSaved(e.url)),onSave:p=>onSaveEntry&&onSaveEntry(p.e,p.it.name),onOpen:p=>openEntry(p.e),
    notesOf:url=>(brief.notes||{})[url]||'',onNote:(url,t)=>onBrief(b=>{const n=Object.assign({},b.notes||{});if(t)n[url]=t;else delete n[url];return{...b,notes:n}}),toastFn,
    onClose:()=>setSearchReels(null),onArticle:onOpenReader?p=>onOpenReader(p?p.e:null,p?p.it.name:''):null,articleUrl:readerFor||''}):null;
  useEffect(()=>{ // on open (stale feeds only) and on every window rollover (everything — a gap was just detected)
    refreshFeeds(!!gapRef.current);
  },[liveWin.key]);
  useEffect(()=>{ // keep going while the app stays open: every minute, and when it returns to the foreground
    const wake=()=>{if(document.hidden)return;setClock(n=>n+1);refreshFeeds(false)};
    const iv=setInterval(wake,60*1000);
    document.addEventListener('visibilitychange',wake);window.addEventListener('focus',wake);window.addEventListener('pageshow',wake);
    return()=>{clearInterval(iv);document.removeEventListener('visibilitychange',wake);window.removeEventListener('focus',wake);window.removeEventListener('pageshow',wake)};
  },[]);
  const [openRows,setOpenRows]=useState(()=>new Set());const [rowPlay,setRowPlay]=useState('');
  const toggleRow=id=>{vibrate(6);setOpenRows(cur=>{const n=new Set(cur);n.has(id)?n.delete(id):n.add(id);return n})};
  const newEntries=it=>{const c=feeds[it.id];if(!c||!c.entries)return[];return c.entries.filter(e=>e.publishedMs>=win.start&&e.publishedMs<=win.end).sort((a,b)=>b.publishedMs-a.publishedMs)};
  const toggle=id=>{if(!win.key)return;vibrate(8);onBrief(b=>{const map=normalizeDone(b.done);const cur=map[win.key]||[];map[win.key]=cur.includes(id)?cur.filter(x=>x!==id):cur.concat([id]);return{...b,done:map}})};
  const markSeen=urls=>{const list=(urls||[]).filter(Boolean);if(!list.length)return;onBrief(b=>{const s=Object.assign({},b.seen||{});const t=Date.now();list.forEach(u=>{s[u]=t});const cut=t-30*86400000;for(const k in s){if(s[k]<cut)delete s[k]}return{...b,seen:s}})};
  const open=it=>{const u=normalizeUrl(it.url)||it.url;if(u)openExternalUrl(u)};
  const openEntry=e=>{if(e&&e.url){markSeen([e.url]);openExternalUrl(e.url)}};
  /* ---- Shorts: a group's updates as a vertical swipe feed ---- */
  const [shorts,setShorts]=useState(null); // {gid, max}
  const groupItems=gid=>String(gid).startsWith('ch:')?vis.filter(i=>i.id===gid.slice(3)):gid==='_other'?vis.filter(i=>!inOwnGroup(i)):vis.filter(i=>i.groupId===gid);
  const shortsPosts=gid=>{
    const out=[];
    for(const it of groupItems(gid)){
      if(!hasFeed(it))continue;const c=feeds[it.id];if(!c||!c.entries)continue;
      const fresh=new Set(win.future?[]:newEntries(it).filter(x=>!(brief.seen||{})[x.url]).map(x=>x.url)); // new = not yet marked Done
      for(const e of c.entries)if(e&&e.url)out.push({e,it,isNew:fresh.has(e.url)});
    }
    out.sort((a,b)=>(b.isNew-a.isNew)||((b.e.publishedMs||0)-(a.e.publishedMs||0)));
    return out.slice(0,80).concat(profileCards(groupItems(gid)));
  };
  const unSeen=url=>onBrief(b=>{const s=Object.assign({},b.seen||{});delete s[url];return{...b,seen:s}});
  const shortsDone=p=>{
    const seenNow=brief.seen||{};const url=p.e.url,it=p.it;
    if(seenNow[url]){unSeen(url);if(doneIds.includes(it.id))toggle(it.id);return}
    markSeen([url]);vibrate(8);
    const left=(win.future?[]:newEntries(it)).filter(x=>x.url!==url&&!seenNow[x.url]);
    if(!left.length&&win.key&&!doneIds.includes(it.id)){toggle(it.id);toastFn('✓ '+(it.name||'Channel')+' done for '+(curSlot.name||'this routine'))}
  };
  const openShorts=gid=>setShorts({gid,max:true}); // Shorts always open full screen
  const shortsEl=gid=>{
    if(!shorts||shorts.gid!==gid)return null;
    const g=groups.find(x=>x.id===gid);const ch=String(gid).startsWith('ch:')?items.find(x=>x.id===gid.slice(3)):null;
    return h(RoutineShorts,{key:'sh'+gid,T,title:ch?ch.name:g?g.name:'Not in a group',color:ch?groupColor(ch.id):g?groupColor(g.id):'#667',posts:shortsPosts(gid),max:shorts.max,toastFn,
      onSwipeBack:()=>setShorts(null),
      onToggleMax:()=>setShorts(x=>x&&{...x,max:!x.max}),onClose:()=>setShorts(null),
      isDone:p=>!!(brief.seen||{})[p.e.url],onDone:shortsDone,
      isSaved:e=>!!(isSaved&&isSaved(e.url)),onSave:p=>onSaveEntry&&onSaveEntry(p.e,p.it.name),
      onOpen:p=>openEntry(p.e),onTool:vtool,txOf,hidden:!!overlayOpen});
  };
  const vtool=(p,kind)=>onVideoTool&&onVideoTool(p.e,p.it.name,kind);
  /* ---- Today: the watch-first screen ---- */
  const setView=v=>{setViewS(v);try{localStorage.setItem('insta_routine_view',v)}catch(e){}};
  const [todayTab,setTodayTab]=useState('all'); // 'all' | group id | '_other' | 'earlier'
  const SOC=window.InstaRoutine;
  const [todayMax,setTodayMax]=useState(false);
  const [todayMenu,setTodayMenu]=useState(false);
  const [autoSheet,setAutoSheet]=useState(false);
  const [playlist,setPlaylist]=useState(null); // posts snapshot
  /* "today" starts at this morning's first routine window (or 24h back before it begins) */
  const todayStart=(()=>{const d=new Date();const f=(slots[0]&&slots[0].time)||'06:00';const [hh,mm]=f.split(':').map(Number);
    const t=new Date(d.getFullYear(),d.getMonth(),d.getDate(),hh||0,mm||0).getTime();return Date.now()<t?t-86400000:t})();
  const recentPosts=(items,since)=>{
    const out=[];
    for(const it of items){if(!hasFeed(it))continue;const c=feeds[it.id];if(!c||!c.entries)continue;
      for(const e of c.entries)if(e&&e.url&&(e.publishedMs||0)>=since)out.push({e,it,isNew:!seenMap[e.url]})}
    return out.sort((a,b)=>(b.e.publishedMs||0)-(a.e.publishedMs||0));
  };
  const todayItems=tab=>tab==='all'?vis:groupItems(tab);
  /* Instagram / X / Threads accounts without a feed link: a live profile card at the end of the feed */
  const profileCards=items=>items.filter(it=>it.platform&&(it.kind==='link'||bridgedHandle(it))&&SOCIAL[it.platform]&&!((feeds[it.id]||{}).entries||[]).length).map(it=>({card:true,it,e:{url:it.url,title:it.name,publishedMs:0},isNew:false}));
  const todayPosts=tab=>{let p=recentPosts(todayItems(tab),todayStart);if(!p.length)p=recentPosts(todayItems(tab),Date.now()-2*86400000);return p.slice(0,100).concat(profileCards(todayItems(tab)))};
  const earlierPosts=d=>{
    if(!d||!d.entries)return[];const out=[];
    d.entries.forEach(en=>en.items.forEach(i=>{const full=items.find(x=>x.id===i.id);(i.entries||[]).forEach(e=>{if(e&&e.url)out.push({e,it:full||{id:i.id,name:i.name,kind:i.kind},isNew:!seenMap[e.url],earlier:true})})}));
    return out.sort((a,b)=>(b.e.publishedMs||0)-(a.e.publishedMs||0));
  };
  const playlistPosts=()=>recentPosts(vis,todayStart).filter(p=>ytIdOf(p.e.url)&&!seenMap[p.e.url]).sort((a,b)=>(a.e.publishedMs||0)-(b.e.publishedMs||0));
  const paperPosts=()=>recentPosts(vis,todayStart).filter(p=>ytIdOf(p.e.url)&&!isShortEntry(p.e)).sort((a,b)=>(a.e.publishedMs||0)-(b.e.publishedMs||0));
  const doneEarlier=p=>{if(seenMap[p.e.url])unSeen(p.e.url);else{markSeen([p.e.url]);vibrate(8)}};
  /* Favorites › Newspaper: every post published between from and to (the feeds now + the past days kept in the log),
     from the given accounts (null = all); unsubscribed accounts are left out */
  const rangePosts=(from,to,ids)=>{const want=ids?new Set(ids):null;const byId=new Map(items.map(x=>[x.id,x]));
    const ok=it=>!!it&&!it.muted&&srcOf(it)!=='web'&&(!want||want.has(it.id));
    const m=new Map();const put=(e,it,earlier)=>{if(!e||!e.url||m.has(e.url))return;const t=e.publishedMs||0;if(t<from||t>to)return;m.set(e.url,{e,it,isNew:!seenMap[e.url],earlier})};
    for(const it of items){if(!ok(it))continue;for(const e of ((feeds[it.id]||{}).entries||[]))put(e,it,false)}
    for(const en of briefLog)for(const li of (en.items||[])){const full=byId.get(li.id);if(!ok(full))continue;for(const e of (li.entries||[]))put(e,full,true)}
    return[...m.values()].sort((a,b)=>(b.e.publishedMs||0)-(a.e.publishedMs||0))};
  /* tap a channel's name → Subscribe / Unsubscribe (hides its updates; it stays in its group, dimmed) */
  const setSubscribed=(it,on)=>{onBrief(b=>({...b,items:(b.items||[]).map(x=>x.id===it.id?{...x,muted:on?undefined:true}:x)}));
    toastFn(on?'Subscribed to '+String(it.name||'this account'):'Unsubscribed · '+String(it.name||'its')+' updates are hidden')};
  const favIdsNow=FAVX?FAVX.favList(brief):[];
  const isFavIt=it=>favIdsNow.includes(it.id);
  const flipFav=it=>{if(!FAVX)return;const on=isFavIt(it);FAVX.toggleFav(onBrief,it.id);toastFn(on?'Removed from Favorites':'Added to Favorites')};
  const shortsBtn=gid=>{if(!groupItems(gid).some(hasFeed))return null;const n=groupNewCount(groupItems(gid));
    return h('button',{onClick:()=>openShorts(gid),className:'act95','aria-label':'Shorts'+(n?', '+n+' new':''),
      style:{display:'flex',alignItems:'center',gap:4,flexShrink:0,padding:'5px 10px',borderRadius:skR(14),background:n?T.accent:hexA(T.accent,.12),color:n?T.onAccent:T.accent,fontSize:12,fontWeight:700,whiteSpace:'nowrap'}},Icons.play(11,true),n?'Shorts · '+n+' new':'Shorts')};
  const removeItem=id=>onBrief(b=>{const fd=Object.assign({},b.feeds);delete fd[id];return{...b,items:b.items.filter(x=>x.id!==id),feeds:fd}});
  const setItemGroup=(id,groupId)=>onBrief(b=>({...b,items:b.items.map(x=>x.id===id?{...x,groupId}:x)}));
  const setSlot=(id,patch)=>onBrief(b=>({...b,slots:renamePeriods((b.slots||[]).map(s=>s.id===id?{...s,...patch}:s))}));
  const moveGroup=(id,dir,within)=>onBrief(b=>{const gs=[...(b.groups||[])];const ids=within.map(g=>g.id);const k=ids.indexOf(id),nb=ids[k+dir];if(k<0||!nb)return b;
    const i=gs.findIndex(g=>g.id===id),j=gs.findIndex(g=>g.id===nb);if(i<0||j<0)return b;[gs[i],gs[j]]=[gs[j],gs[i]];return{...b,groups:gs}});
  const saveItem=f=>{
    const raw=(f.url||'').trim();if(!raw){toastFn('Enter a link or handle');return}
    const patch={kind:f.kind,channelId:f.channelId||'',handle:'',feedUrl:'',url:''};
    if(f.kind==='youtube'){patch.url=patch.channelId?'https://www.youtube.com/channel/'+patch.channelId:(ytTargetUrl(raw)||raw)}
    else if(f.kind==='telegram'){patch.handle=tgHandle(raw);patch.url=patch.handle?'https://t.me/'+patch.handle:(normalizeUrl(raw)||raw)}
    else if(f.kind==='rss'){patch.feedUrl=normalizeUrl(raw)||raw;patch.url=patch.feedUrl}
    else if(f.kind==='social'){
      const p=f.platform||'instagram',P=SOCIAL[p];const hh=socialHandle(p,raw);
      const feed=(f.bridge||'').trim()?(normalizeUrl(f.bridge.trim())||f.bridge.trim()):(P.feed?P.feed(hh):'');
      patch.kind=feed?'rss':'link';patch.feedUrl=feed;patch.url=P.profile(hh)||normalizeUrl(raw)||raw;patch.platform=p;patch.handle=p==='reddit'?'':hh;patch.socialHandle=hh;
      if(!f.name||!f.name.trim())f={...f,name:(p==='reddit'?hh:'@'+hh)+' · '+P.label};
    }
    else{patch.url=normalizeUrl(raw)||raw}
    let ytName='';if(f.kind==='youtube'){const hm=raw.match(/@([\w.\-]+)/)||(/^[\w.\-]+$/.test(raw)&&!/youtu/i.test(raw)?[null,raw]:null);if(hm)ytName='@'+hm[1]}
    patch.name=(f.name||'').trim()||(patch.handle?'@'+patch.handle:'')||ytName||domainOf(patch.url)||'Item';
    if(f.kind==='telegram'&&!patch.handle)toastFn('Couldn\'t read that Telegram handle');
    // Add/patch the item immediately — never block the sheet on the network.
    let itemId=f.id;
    /* the group from the sheet: an existing one (any app: platGroupFix files it under that name in this app), or a new name */
    const withGroup=(b,it)=>{const nm=String(f.newGroup||'').trim();if(!nm)return{b,it:'groupId' in f?{...it,groupId:f.groupId||null}:it};
      const p=platOfItem(it),gs=b.groups||[];const ex=gs.find(g=>(g.platform||null)===(p||null)&&String(g.name||'').trim().toLowerCase()===nm.toLowerCase());
      if(ex)return{b,it:{...it,groupId:ex.id}};const ng=p?{id:uid(),name:nm,platform:p}:{id:uid(),name:nm};return{b:{...b,groups:gs.concat([ng])},it:{...it,groupId:ng.id}}};
    if(f.id)onBrief(b=>{const cur=b.items.find(x=>x.id===f.id);if(!cur)return b;const g=withGroup(b,{...cur,...patch});const r=platGroupFix(g.b,g.it);return{...r.b,items:r.b.items.map(x=>x.id===f.id?r.it:x)}});
    else{itemId=uid();const ni={id:itemId,groupId:f.groupId||null,addedAt:Date.now(),...patch};onBrief(b=>{const g=withGroup(b,ni);const r=platGroupFix(g.b,g.it);return{...r.b,items:r.b.items.concat([r.it])}});
      /* a new Substack also goes to Blogs (the app shell owns the blog list) */
      if(patch.platform==='substack'&&patch.feedUrl)window.dispatchEvent(new CustomEvent('insta-add-blogs',{detail:[{platform:'blog',feed:patch.feedUrl,site:patch.url,name:patch.socialHandle}]}))}
    setEdit(null);
    // Resolve a YouTube channel id (if needed) and fetch the first feed batch in
    // the background, patching the item once they arrive.
    (async()=>{
      let cid=patch.channelId;
      if(f.kind==='youtube'&&!cid){
        try{cid=await resolveYtChannelId(raw)}catch(e){}
        if(cid)onBrief(b=>({...b,items:b.items.map(x=>x.id===itemId?{...x,channelId:cid,url:'https://www.youtube.com/channel/'+cid}:x)}));
        else toastFn('Couldn\'t find that channel — it\'ll still open as a link');
      }
      const probe={kind:patch.kind,channelId:cid,handle:patch.handle,feedUrl:patch.feedUrl};
      if(hasFeed(probe)){try{const es=await fetchFeed(probe);if(es)onBrief(b=>({...b,feeds:{...(b.feeds||{}),[itemId]:{fetchedAt:Date.now(),entries:es}}}))}catch(e){}}
      /* X: its posts at once from FxTwitter (Instagram and Threads come through the GitHub job) */
      else if(patch.platform==='x'&&patch.socialHandle){try{const es=await fetchXDirect(patch.socialHandle);if(es&&es.length)onBrief(b=>({...b,feeds:{...(b.feeds||{}),[itemId]:{fetchedAt:Date.now(),entries:es}}}))}catch(e){}}
    })();
  };
  const total=vis.length,doneN=vis.filter(i=>doneIds.includes(i.id)).length;
  const newCount=win.future?0:vis.reduce((n,it)=>n+(hasFeed(it)?newEntries(it).length:0),0);
  useEffect(()=>{ // clearing a whole routine window banks today toward your streak
    if(win.future||!total||doneN!==total)return;
    const t=ymd(new Date());if(streakDays.includes(t))return;
    const nd=streakDays.concat([t]).slice(-400);setStreakDays(nd);saveStreakDays(nd);
    toastFn('Routine complete 🔥');celebrate();vibrate([10,40,10]);
  },[doneN,total,win.future]);
  const streak=computeStreak(streakDays);
  const [statsOpen,setStatsOpen]=useState(false);
  const [moreOpen,setMoreOpen]=useState(false);
  const [aiBusy,setAiBusy]=useState(false);
  const [digest,setDigest]=useState(null);
  const remindOn=!!brief.remind;
  const snooze=(id,ms)=>{onBrief(b=>({...b,snoozed:{...(b.snoozed||{}),[id]:Date.now()+ms}}));toastFn('Snoozed')};
  const toggleRemind=async()=>{
    if(remindOn){onBrief(b=>({...b,remind:false}));toastFn('Reminders off');return}
    let perm=(typeof Notification!=='undefined')?Notification.permission:'denied';
    if(perm==='default'){try{perm=await Notification.requestPermission()}catch(e){}}
    if(perm!=='granted'){toastFn('Allow notifications to get routine reminders');return}
    onBrief(b=>({...b,remind:true}));toastFn('Reminders on — you’ll be nudged at each routine time');
  };
  useEffect(()=>{ // nudge once when an active window has new content (while the app is open)
    if(!remindOn||win.future||!win.key||newCount<=0)return;
    if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
    let last=null;try{last=localStorage.getItem('insta_brief_notified')}catch(e){}
    if(last===win.key)return;
    try{localStorage.setItem('insta_brief_notified',win.key)}catch(e){}
    try{new Notification((curSlot.name||'Routine')+' · '+newCount+' new',{body:'New updates are waiting in your routine.',icon:'icon-192.png',tag:'insta-routine'})}catch(e){}
  },[win.key,newCount,remindOn]);
  const digestSource=()=>{const out=[];for(const it of vis){if(!hasFeed(it))continue;for(const e of newEntries(it))out.push((it.name||'Source')+': '+(e.title||'').slice(0,160))}
    if(!out.length){for(const entry of briefLog.slice(0,8))for(const it of entry.items)for(const e of it.entries)out.push((it.name||'Source')+': '+(e.title||'').slice(0,160))}
    return out.slice(0,60)};
  const runDigest=async()=>{
    if(!aiReady(S)){toastFn('Connect an AI key in Settings first');return}
    const lines=digestSource();if(!lines.length){toastFn('Nothing new to summarize');return}
    setAiBusy(true);setDigest(null);
    try{const out=await aiChat(S,[
      {role:'system',content:'You turn a list of new posts from feeds someone follows into a short, skimmable briefing.'},
      {role:'user',content:'These are new posts from channels and sites I follow. Group them by theme and give me a concise briefing of 4–8 bullet points on what actually matters, then a final line starting with "Worth your time:" naming the single most important item. Respond entirely in '+(S.aiLang||'English')+'.\n\n'+lines.join('\n')}],
      1200,()=>{});
      setDigest({text:out})}
    catch(e){setDigest({err:(e&&e.message)||'Could not summarize right now'})}
    setAiBusy(false);
  };

  /* ---- catch-up (History) ---------------------------------------------
     Missed updates you have already opened stop counting: catching up should
     empty the badge, not just display it. */
  const seenMap=brief.seen||{};
  const unseenOf=list=>(list||[]).filter(e=>!seenMap[e.url]);
  const catchDays=useMemo(()=>{
    const byDay=new Map();
    const appOf=li=>{const full=items.find(x=>x.id===li.id);return full?srcOf(full):(li.kind==='youtube'?'youtube':li.kind==='telegram'?'telegram':'web')};
    for(const entry0 of briefLog){
      // only the selected app's sources
      const entry={...entry0,items:(entry0.items||[]).filter(li=>appOf(li)===appK)};if(!entry.items.length)continue;
      // Group by the day the routine window belongs to, not by the moment the
      // app noticed it: a Monday window swept on Wednesday is still Monday.
      const ets=entry.dayTs||entry.snapshotAt;
      const k=ymd(new Date(ets));
      if(!byDay.has(k))byDay.set(k,{key:k,ts:ets,label:fmtDayLabel(ets),entries:[]});
      const d=byDay.get(k);d.entries.push(entry);if(ets>d.ts)d.ts=ets;
    }
    const days=[...byDay.values()].sort((a,b)=>b.ts-a.ts);
    for(const d of days){
      d.entries.sort((a,b)=>(b.dayTs||b.snapshotAt)-(a.dayTs||a.snapshotAt));
      d.unseen=d.entries.reduce((n,e)=>n+e.items.reduce((m,i)=>m+unseenOf(i.entries).length,0),0);
      d.total=d.entries.reduce((n,e)=>n+e.items.reduce((m,i)=>m+(i.entries||[]).length,0),0);
    }
    return days;
  },[briefLog,seenMap,appK,items]);
  const missedTotal=catchDays.reduce((n,d)=>n+d.unseen,0);
  const curDay=(day==='_kept'&&kept.length)?'_kept':(catchDays.find(d=>d.key===day)||catchDays[0]||null);
  const isKept=url=>kept.some(k=>k.url===url);
  const toggleKeep=(e,it)=>{
    const has=isKept(e.url);
    const next=has?kept.filter(k=>k.url!==e.url)
      :[{url:e.url,title:e.title,publishedMs:e.publishedMs,thumb:e.thumb||'',kind:it.kind,sourceName:it.name,groupName:it.groupName||null,keptAt:Date.now()}].concat(kept);
    setKept(next);saveKept(next);vibrate(6);toastFn(has?'Unpinned':'Pinned — kept past 14 days');
  };
  const markDayRead=d=>{const urls=[];d.entries.forEach(e=>e.items.forEach(i=>(i.entries||[]).forEach(x=>urls.push(x.url))));markSeen(urls);toastFn('Marked as read')};

  /* ---- tabs ------------------------------------------------------------ */
  const q=query.trim().toLowerCase();
  const matchQ=it=>!q||(((it.name||'')+' '+domainOf(it.url)).toLowerCase().indexOf(q)>=0);
  const mPlat=mEff!=='all'&&mEff!=='youtube'&&mEff!=='web'?mEff:null;
  const mGroups=mEff==='all'?groups:groupsFor(mPlat); // YouTube/Web: shared groups; a social app: its own
  const platLabel=p=>((SRC_DEF.find(x=>x[0]===p)||[0,p])[1]);
  const gLabel=g=>g.platform&&mEff==='all'?g.name+' · '+platLabel(g.platform):g.name;
  const ungrouped=vis.filter(i=>!inOwnGroup(i));
  const tabOrder=['catchup','all'].concat(mGroups.map(g=>g.id)).concat(ungrouped.length?['_other']:[]);
  const activeTab=tabOrder.indexOf(tab)>=0?tab:'all';
  activeTabRef.current=activeTab;
  const setTabP=v=>{setTab(v);setDay(null);try{v==='catchup'?localStorage.removeItem(BRIEF_TAB_KEY):localStorage.setItem(BRIEF_TAB_KEY,v)}catch(e){}};
  const tabList=activeTab==='all'?vis:activeTab==='_other'?ungrouped:activeTab==='catchup'?[]:vis.filter(i=>i.groupId===activeTab);
  const groupNewCount=list=>win.future?0:list.reduce((n,it)=>n+(hasFeed(it)?newEntries(it).filter(e=>!(brief.seen||{})[e.url]).length:0),0);
  const passesFocus=it=>matchQ(it)&&(focus==='todo'?!doneIds.includes(it.id):focus==='new'?(hasFeed(it)&&!win.future&&newEntries(it).length>0):focus==='completed'?doneIds.includes(it.id):true);
  // Keep the selected tab in view when the rail is taller than its viewport.
  const railRef=useRef(null),activeRef=useRef(null);
  useEffect(()=>{
    const rl=railRef.current,btn=activeRef.current;if(!rl||!btn)return;
    if(rl.scrollHeight<=rl.clientHeight+2)return;
    const want=btn.offsetTop-(rl.clientHeight-btn.offsetHeight)/2;
    rl.scrollTo?rl.scrollTo({top:Math.max(0,want),behavior:'smooth'}):rl.scrollTop=Math.max(0,want);
  },[activeTab]);
  /* Swipe left/right moves down/up the rail. Gestures that start inside a
     scroller of their own (the rail, the chip rows) are left alone. */
  const swipe=useRef({x:0,y:0,on:false});
  const goTab=d=>{const i=tabOrder.indexOf(activeTab),n=i+d;if(i<0||n<0||n>=tabOrder.length)return;vibrate(6);setTabP(tabOrder[n])};
  const swipeH={
    onTouchStart:e=>{if(e.touches.length!==1){swipe.current.on=false;return}
      const t=e.touches[0];const inStrip=!!(e.target&&e.target.closest&&e.target.closest('[data-noswipe]'));
      swipe.current={x:t.clientX,y:t.clientY,on:!inStrip}},
    onTouchEnd:e=>{const s=swipe.current;if(!s.on)return;s.on=false;
      const t=e.changedTouches&&e.changedTouches[0];if(!t)return;
      const dx=t.clientX-s.x,dy=t.clientY-s.y;
      if(Math.abs(dx)<64||Math.abs(dx)<Math.abs(dy)*1.8)return;
      goTab(dx<0?1:-1)}
  };

  const itemRow=it=>h(BriefItem,{key:it.id,T,item:it,feedy:hasFeed(it),entries:win.future?[]:newEntries(it),done:doneIds.includes(it.id),onToggle:()=>toggle(it.id),onOpen:()=>open(it),onEntry:openEntry,onLongPress:()=>setAct(it),collapsed:hasFeed(it)&&collapsed.has(it.id),onToggleCollapse:hasFeed(it)?()=>toggleCollapse(it.id):null});
  const sectionHead=(g,list)=>{
    const key=g?g.id:'_other';
    const isOpen=!collapsed.has(key);
    const groupNew=groupNewCount(list);
    return h('div',{style:{display:'flex',alignItems:'center',gap:6}},
      h('button',{onClick:()=>toggleCollapse(key),className:'act95','aria-label':isOpen?'Collapse group':'Expand group',
        style:{display:'flex',alignItems:'center',gap:7,padding:'2px 0',borderRadius:skR(8),background:'transparent',border:'none',minWidth:0,overflow:'hidden',flex:1}},
        h('span',{style:{display:'flex',color:T.sub,flexShrink:0,transform:isOpen?'rotate(90deg)':'none',transition:'transform 160ms'}},Icons.chevR(12)),
        h('span',{style:{width:8,height:8,borderRadius:4,flexShrink:0,background:g?groupColor(g.id):T.sub}}),
        h('span',{style:{fontSize:15,fontWeight:650,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1,minWidth:0,textAlign:'left'}},g?gLabel(g):'Other'),
        groupNew?h('span',{style:{fontSize:11,fontWeight:700,color:T.accent,background:hexA(T.accent,.16),borderRadius:999,padding:'2px 8px',flexShrink:0}},groupNew+' new'):h('span',{style:{fontSize:11,color:T.sub,flexShrink:0}},String(list.length))),
      shortsBtn(key),
      h('button',{onClick:()=>{const pp=(g&&g.platform)||mPlat;setEdit({groupId:g?g.id:null,kind:pp?(pp==='telegram'?'telegram':'social'):'link',platform:pp&&pp!=='telegram'?pp:undefined,name:'',url:''})},className:'act90','aria-label':'Add item',style:{display:'flex',flexShrink:0,color:T.accent,padding:4,borderRadius:skR(6)}},Icons.plus(18)));
  };

  /* Rail entries read as one continuous list — a colour dot, the name, and a
     plain bold count — instead of a stack of separate rounded cards; the
     active row is marked by a flush accent bar, not a filled box. Collapsing
     the rail (toggle sits in its own header, just above the list) swaps this
     for a slim column of colour-ringed dots that keep the same information
     in a fraction of the width. */
  const storiesOn=!S||(S.routineLayout||'stories')==='stories'; // groups as a story row on top (default) or the side rail
  const railOpen=!!(S&&S.routineRailMax); // side-rail width: minimised by default; Settings → Behavior
  const [tip,setTip]=useState(null); // {text,top,left} label shown beside a minimised-rail button
  const tipTimer=useRef(0);
  const showTip=(e,text,ms)=>{const r=e.currentTarget.getBoundingClientRect();clearTimeout(tipTimer.current);setTip({text,top:r.top+r.height/2,left:r.right+8});if(ms)tipTimer.current=setTimeout(()=>setTip(null),ms)};
  const hideTip=()=>{clearTimeout(tipTimer.current);setTip(null)};
  const railTags=uniqueLetters(['Past days','All'].concat(mGroups.map(g=>g.name),['Other']));
  const railBtn=(id,label,opts)=>{
    const on=activeTab===id,o=opts||{};
    if(!railOpen)return h('button',{key:id,ref:on?activeRef:null,onClick:()=>setTabP(id),className:'act95','aria-label':label,onMouseEnter:e=>showTip(e,o.tip||label),onMouseLeave:hideTip,onFocus:e=>showTip(e,o.tip||label),onBlur:hideTip,onTouchStart:e=>showTip(e,o.tip||label,1400),
      style:{position:'relative',display:'flex',alignItems:'center',justifyContent:'center',alignSelf:'center',width:36,height:36,borderRadius:skR(18),flexShrink:0,
        border:'2px solid '+(o.color||T.hair),background:on?(o.color||T.fg):'transparent',color:on?'#fff':T.fg,fontSize:12,fontWeight:700,letterSpacing:'.01em'}},
      o.tag,
      o.alert?h('span',{style:{position:'absolute',top:-5,right:-6,minWidth:14,height:14,padding:'0 3px',borderRadius:skR(7),background:T.accent,color:T.onAccent,fontSize:8,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center',border:'1.5px solid '+T.bg}},o.alert>99?'99+':o.alert):null);
    return h('button',{key:id,ref:on?activeRef:null,onClick:()=>setTabP(id),className:'act95',
      style:{position:'relative',display:'flex',alignItems:'center',gap:8,width:'100%',textAlign:'left',
        padding:'8px 8px 8px 11px',borderBottom:'1px solid '+T.hair,background:'transparent',color:on?T.fg:T.sub}},
      h('span',{style:{position:'absolute',left:0,top:6,bottom:6,width:2.5,borderRadius:2,background:on?(o.color||T.fg):'transparent'}}),
      h('span',{style:{width:7,height:7,borderRadius:4,flexShrink:0,background:o.color||T.sub}}),
      h('span',{style:{flex:1,minWidth:0,fontSize:12.5,fontWeight:on?700:500,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label),
      o.alert?h('span',{style:{flexShrink:0,fontSize:11,fontWeight:800,color:T.accent}},String(o.alert))
        :(o.count!=null?h('span',{style:{flexShrink:0,fontSize:10.5,fontWeight:600,color:T.sub,opacity:.75}},String(o.count)):null));
  };
  const rail=h('div',{'data-noswipe':'1',style:{flex:'0 0 auto',display:'flex',flexDirection:'column',
      position:'sticky',top:6,alignSelf:'flex-start',maxHeight:'calc(100vh - 128px)'}},
    h('div',{ref:railRef,className:'sy','data-noswipe':'1',
      style:{flex:'0 0 auto',width:railOpen?'clamp(120px,32vw,152px)':46,display:'flex',flexDirection:'column',gap:railOpen?0:9,
        overflowY:'auto',overscrollBehavior:'contain',paddingBottom:2,paddingTop:railOpen?0:2,
        borderTop:railOpen?'1px solid '+T.hair:'none',transition:'width 160ms'}},
      railBtn('catchup','Past days',{color:T.sub,alert:missedTotal||0,tag:railTags[0],tip:'Past days'}),
      railBtn('all','All',{color:T.sub,count:vis.length,tag:railTags[1]}),
      mGroups.map((g,gi)=>{const list=vis.filter(i=>i.groupId===g.id),n=groupNewCount(list);
        return railBtn(g.id,gLabel(g),{color:groupColor(g.id),alert:n||0,count:n?null:list.length,tag:railTags[2+gi]})}),
      ungrouped.length?railBtn('_other','Other',{color:T.sub,count:ungrouped.length,tag:railTags[2+mGroups.length]}):null,
      railOpen?h('button',{onClick:()=>{setGName('');setGrp({})},className:'act90','aria-label':'New group',
        style:{display:'flex',alignItems:'center',gap:7,padding:'9px 8px 9px 11px',color:T.sub,fontSize:12,fontWeight:600}},Icons.plus(14),'New group')
        :h('button',{onClick:()=>{setGName('');setGrp({})},className:'act90','aria-label':'New group',
          style:{display:'flex',alignSelf:'center',alignItems:'center',justifyContent:'center',width:28,height:28,borderRadius:skR(14),border:'1px dashed '+T.hair,color:T.sub,flexShrink:0}},Icons.plus(13))),
    (!railOpen&&tip)?h('div',{role:'tooltip',style:{position:'fixed',top:tip.top,left:tip.left,transform:'translateY(-50%)',zIndex:90,pointerEvents:'none',padding:'6px 11px',borderRadius:skR(8),background:T.fg,color:T.bg,fontSize:13,fontWeight:600,whiteSpace:'nowrap',boxShadow:'0 4px 14px rgba(0,0,0,.25)',maxWidth:'70vw',overflow:'hidden',textOverflow:'ellipsis'}},tip.text):null);


  /* Story row: the same tabs as the rail, laid out like Instagram stories — a
     ring around the two-letter tag with the name underneath. A gradient ring
     means something unread; the selected tab is filled. */
  const storyRef=useRef(null),storyActiveRef=useRef(null);
  useEffect(()=>{
    const sc=storyRef.current,btn=storyActiveRef.current;if(!sc||!btn||sc.scrollWidth<=sc.clientWidth+2)return;
    const want=btn.offsetLeft-(sc.clientWidth-btn.offsetWidth)/2;
    sc.scrollTo?sc.scrollTo({left:Math.max(0,want),behavior:'smooth'}):sc.scrollLeft=Math.max(0,want);
  },[activeTab,storiesOn]);
  /* Tabs read as plain labelled chips — the full group name, a colour dot and
     an unread count — instead of 60px circles with two-letter initials that
     ate a fifth of the screen and said nothing at a glance. */
  const tabChip=(id,label,o)=>{
    const on=activeTab===id,n=o.n||0;
    return h('button',{key:id,ref:on?storyActiveRef:null,onClick:()=>setTabP(id),className:'act95','aria-current':on?'true':undefined,
      style:{flexShrink:0,display:'flex',alignItems:'center',gap:7,height:34,padding:'0 13px',borderRadius:skR(17),fontSize:13.5,fontWeight:on?650:500,whiteSpace:'nowrap',
        background:on?T.fg:T.card,color:on?T.bg:T.meta,transition:'background 140ms,color 140ms'}},
      o.icon?h('span',{style:{display:'flex',opacity:.85}},o.icon):o.color?h('span',{style:{width:7,height:7,borderRadius:4,background:o.color,flexShrink:0}}):null,
      label,
      n?h('span',{style:{minWidth:18,height:18,padding:'0 5px',borderRadius:skR(9),fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',
        background:on?T.accent:hexA(T.accent,.16),color:on?T.onAccent:T.accent}},n>99?'99+':String(n)):null);
  };
  const storyRow=h('div',{ref:storyRef,className:'sx','data-noswipe':'1',style:{display:'flex',gap:7,overflowX:'auto',padding:'6px 14px 4px'}},
    tabChip('catchup','Past days',{icon:Icons.clock(14),n:missedTotal}),
    tabChip('all','All',{n:newCount}),
    mGroups.map(g=>tabChip(g.id,gLabel(g),{color:groupColor(g.id),n:groupNewCount(vis.filter(i=>i.groupId===g.id))})),
    ungrouped.length?tabChip('_other','Other',{color:T.sub,n:groupNewCount(ungrouped)}):null,
    h('button',{onClick:()=>{setGName('');setGrp({})},className:'act90','aria-label':'New group',
      style:{flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',width:34,height:34,borderRadius:skR(17),border:'1px dashed '+T.hair,color:T.sub}},Icons.plus(15)));
  const appRowM=h('div',{style:{display:'flex',alignItems:'center',gap:7,padding:'6px 14px 6px'}},
    h('div',{className:'sx','data-noswipe':'1',style:{flex:1,minWidth:0,display:'flex',gap:7,overflowX:'auto'}},
      appList.map(([k,l])=>{const on=appK===k;
        return h('button',{key:k,onClick:()=>setMSrc(k),className:'act95','aria-pressed':on,'aria-label':l,style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:'0 13px',borderRadius:skR(17),fontSize:14,fontWeight:on?700:600,
          background:on?T.fg:'transparent',color:on?T.bg:T.meta,border:'1px solid '+(on?T.fg:T.hair)}},
          h('span',{style:{display:'flex'}},SRC_ICON[k](15)),k==='x'?null:l,
          h('span',{style:{fontSize:11.5,opacity:.55,fontWeight:700}},String(visAll.filter(it=>srcOf(it)===k).length)))})),
    h('button',{onClick:()=>setTabP(activeTab==='catchup'?'all':'catchup'),className:'act95','aria-label':'Past days','aria-pressed':activeTab==='catchup',
      style:{position:'relative',flexShrink:0,width:34,height:34,borderRadius:skR(17),display:'flex',alignItems:'center',justifyContent:'center',border:'1px solid '+(activeTab==='catchup'?T.fg:T.hair),background:activeTab==='catchup'?T.fg:'transparent',color:activeTab==='catchup'?T.bg:T.meta}},
      Icons.clock(16),missedTotal&&activeTab!=='catchup'?h('span',{style:{position:'absolute',top:-5,right:-6,minWidth:18,height:18,padding:'0 5px',borderRadius:skR(9),background:'#d62976',color:'#fff',fontSize:10.5,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center'}},missedTotal>99?'99+':String(missedTotal)):null));
  const gChip=(id,label,n,fn,on)=>h('button',{key:id,onClick:fn,className:'act95','aria-pressed':!!on,style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:32,padding:'0 12px',borderRadius:skR(9),fontSize:13.5,fontWeight:600,whiteSpace:'nowrap',
    background:on?T.fg:T.card,color:on?T.bg:T.fg}},label,n!=null?h('span',{style:{fontSize:11.5,opacity:.55,fontWeight:700}},String(n)):null);
  const groupRowM=h('div',{style:{display:'flex',alignItems:'center',gap:7,padding:'2px 14px 8px'}},
    h('div',{className:'sx','data-noswipe':'1',style:{flex:1,minWidth:0,display:'flex',gap:7,overflowX:'auto'}},
      gChip('all','All',vis.length,()=>setTabP('all'),activeTab==='all'),
      mGroups.map(g=>gChip(g.id,g.name,vis.filter(i=>i.groupId===g.id).length,()=>setTabP(g.id),activeTab===g.id)),
      ungrouped.length&&mGroups.length?gChip('_other','Not in a group',ungrouped.length,()=>setTabP('_other'),activeTab==='_other'):null,
      h('button',{onClick:()=>{setGName('');setGrp({})},className:'act95','aria-label':'New group',style:{flexShrink:0,width:32,height:32,borderRadius:skR(9),display:'flex',alignItems:'center',justifyContent:'center',background:T.card,color:T.meta}},Icons.plus(15))),
    h('button',{onClick:()=>setMSel(mSel?null:[]),className:'act95',style:{flexShrink:0,height:32,padding:'0 12px',borderRadius:skR(9),fontSize:13.5,fontWeight:650,color:mSel?T.bg:T.accent,background:mSel?T.fg:hexA(T.accent,.12)}},mSel?'Cancel':'Select'));
  const focusOpts=[['new','New'],['completed','Done']]; /* tap again to show everything */
  const focusRow=(activeTab!=='catchup'&&tabList.length)?h('div',{className:'sx','data-noswipe':'1',style:{display:'flex',gap:6,overflowX:'auto',padding:'2px 14px 10px'}},
    focusOpts.map(([v,l])=>{const active=focus===v;
      const cnt=v==='todo'?tabList.filter(i=>!doneIds.includes(i.id)).length:v==='new'?tabList.filter(i=>hasFeed(i)&&!win.future&&newEntries(i).length>0).length:v==='completed'?tabList.filter(i=>doneIds.includes(i.id)).length:tabList.length;
      return h('button',{key:v,onClick:()=>setFocusP(active?'all':v),className:'act95',style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'5px 12px',borderRadius:skR(15),fontSize:12,fontWeight:600,border:'1px solid '+(active?T.fg:T.hair),background:active?T.fg:'transparent',color:active?T.bg:T.sub}},
        l,h('span',{style:{fontSize:10.5,fontWeight:700,opacity:.75}},String(cnt)))})):null;
  const searchRow=(total&&searchOpen&&activeTab!=='catchup')?h('div',{style:{padding:'0 14px 10px'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:9,background:T.search,border:'1px solid '+(q?T.accent:T.hair),borderRadius:skR(12),padding:'9px 12px',transition:'border-color 160ms'}},
      h('span',{style:{display:'flex',color:q?T.accent:T.sub,flexShrink:0}},Icons.search(17)),
      h('input',{value:query,onChange:e=>setQuery(e.target.value),placeholder:'Search channels & sites',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
        style:{flex:1,minWidth:0,border:'none',background:'transparent',color:T.fg,fontSize:15,outline:'none'}}),
      query?h('button',{onClick:()=>setQuery(''),className:'act90','aria-label':'Clear search',style:{display:'flex',color:T.sub,flexShrink:0}},Icons.x(17)):null)):null;

  /* ---- catch-up view --------------------------------------------------- */
  // "Save to Home" — adds the update to the library without leaving the app.
  const saveBtn=(e,sourceName)=>{
    const on=!!(isSaved&&isSaved(e.url));
    return onSaveEntry?h('button',{onClick:()=>{if(!on)onSaveEntry(e,sourceName)},className:'act90','aria-label':on?'Saved to Home':'Save to Home',title:on?'In Home':'Save to Home',
      style:{display:'flex',color:on?T.accent:T.sub,padding:5,flexShrink:0}},on?Icons.check(16):Icons.plus(16)):null;
  };
  const keptRow=(e,idx)=>h('div',{key:e.url||idx,style:{display:'flex',gap:6,alignItems:'flex-start',marginBottom:6}},
    h('div',{style:{flex:1,minWidth:0}},h(RoutineEntryCard,{T,entry:e,kind:e.kind,sourceName:e.sourceName,compact:true,onOpen:()=>openEntry(e)})),
    saveBtn(e,e.sourceName),
    h('button',{onClick:()=>{const n=kept.filter(k=>k.url!==e.url);setKept(n);saveKept(n)},className:'act90','aria-label':'Unpin',style:{display:'flex',color:T.accent,padding:5,flexShrink:0}},Icons.pin(16,true)));
  /* One quiet status line on every tab: how current the list is, when the next
     routine window opens, and a Refresh that always goes live. Errors are the
     only thing allowed to turn it red. */
  const nextSlot=(()=>{const nm=now.getHours()*60+now.getMinutes();return slots.find(x=>tmin(x.time)>nm)||slots[0]})();
  const statusText=refreshing?('Updating'+(progress&&progress.total>1?' '+progress.done+'/'+progress.total:'')+'…')
    :proxyDown?'Couldn’t reach your sources right now'
    :failN?failN+' source'+(failN>1?'s':'')+' couldn’t be reached'
    :feedsAt?'Updated '+timeAgo(feedsAt):'Not updated yet';
  const refreshBar=h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'2px 16px 8px'}},
    h('span',{style:{flex:1,minWidth:0,fontSize:12,color:(failN||proxyDown)&&!refreshing?T.danger:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},
      statusText,
      nextSlot&&!refreshing&&!failN&&!proxyDown?h('span',{style:{opacity:.8}},' · Next period at '+fmtClock(nextSlot.time)):null),
    h('button',{onClick:manualRefresh,disabled:refreshing,className:'act90','aria-label':'Refresh',
      style:{display:'flex',alignItems:'center',gap:5,flexShrink:0,padding:'4px 2px 4px 8px',color:T.accent,fontSize:12.5,fontWeight:600,opacity:refreshing?.5:1}},
      h('span',{style:{display:'flex',animation:refreshing?'spk 900ms linear infinite':'none'}},Icons.refresh(14)),'Refresh'));
  const fixBar=(!refreshing&&(((failN||proxyDown)&&!snapAt)||(unsyncN&&!sentRecently)))?h('button',{onClick:()=>setupServerRefresh(brief,toastFn),className:'act95',
    style:{display:'flex',alignItems:'center',justifyContent:'center',gap:8,width:'100%',margin:'0 0 10px',padding:'11px 14px',borderRadius:skR(10),background:T.accent,color:T.onAccent,fontSize:13.5,fontWeight:650}},
    unsyncN?'Send '+unsyncN+' source'+(unsyncN===1?'':'s')+' to your feed server':snapshotWasSeen()?'Update sources on GitHub':'Fix this for good: set up server refresh (2 taps)'):null;
  const fixRow=fixBar?h('div',{style:{padding:'0 14px'}},fixBar):null;
  const catchupView=()=>{
    if(!briefLog.length&&!kept.length)
      return h('div',{style:{padding:'8px 4px'}},
        h(EmptyState,{T,icon:Icons.clock(36),title:'Nothing missed yet',sub:'When a routine window rolls over with updates you didn’t open, they’re saved here so you can catch up later.'}));
    const chips=catchDays.map(d=>({id:d.key,label:d.label,n:d.unseen})).concat(kept.length?[{id:'_kept',label:'Pinned',n:0,pin:true}]:[]);
    const dayChips=h('div',{className:'sx','data-noswipe':'1',style:{display:'flex',gap:6,overflowX:'auto',padding:'0 0 10px'}},
      chips.map(c=>{const on=(c.id==='_kept')?curDay==='_kept':(curDay&&curDay.key===c.id);
        return h('button',{key:c.id,onClick:()=>setDay(c.id),className:'act95',
          style:{flexShrink:0,display:'flex',alignItems:'center',gap:5,padding:'6px 12px',borderRadius:skR(9),fontSize:12.5,fontWeight:600,whiteSpace:'nowrap',
            background:on?T.fg:'transparent',color:on?T.bg:T.meta,border:'1px solid '+(on?T.fg:T.hair)}},
          c.pin?h('span',{style:{display:'flex'}},Icons.pin(12)):null,c.label,
          c.n?h('span',{style:{fontSize:10.5,fontWeight:700,color:on?T.onAccent:T.accent,background:on?T.accent:hexA(T.accent,.16),borderRadius:999,padding:'1px 6px'}},String(c.n)):null)}));
    let body;
    if(curDay==='_kept'){
      body=h('div',null,
        h('div',{style:{fontSize:12,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:T.sub,margin:'0 2px 8px'}},'Pinned · '+kept.length),
        kept.map(keptRow));
    }else if(!curDay){
      body=h('div',{style:{fontSize:13,color:T.sub,padding:'10px 2px',lineHeight:1.5}},'Nothing saved for this day.');
    }else{
      body=h('div',null,
        h('div',{style:{display:'flex',alignItems:'center',gap:8,margin:'0 2px 8px'}},
          h('div',{style:{flex:1,fontSize:12,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:T.sub}},curDay.label+' · '+curDay.total+' saved'),
          curDay.unseen?h('button',{onClick:()=>markDayRead(curDay),className:'act95',style:{fontSize:12,fontWeight:600,color:T.accent,padding:'3px 2px'}},'Mark all read'):null),
        curDay.entries.map((entry,idx)=>{
          const unseenN=entry.items.reduce((m,i)=>m+unseenOf(i.entries).length,0);
          return h(RoutineBlock,{key:entry.id,T,accent:unseenN?T.accent:T.hair},
            h('div',{style:{display:'flex',alignItems:'center',gap:8,marginBottom:6}},
              h('div',{style:{flex:1,fontSize:13.5,fontWeight:700,color:T.fg}},entry.slotName||'Routine'),
              unseenN?h('span',{style:{fontSize:11,fontWeight:700,color:T.accent,background:hexA(T.accent,.16),borderRadius:999,padding:'2px 8px',flexShrink:0}},unseenN+' unread')
                :h('span',{style:{fontSize:11,color:T.sub,flexShrink:0}},'all read')),
            entry.items.map((it,itIdx)=>{
              const hk=entry.id+'/'+it.id;
              // Sort at render as well as at capture, so history snapshotted by an
              // earlier build (which stored feed order) also reads newest-first.
              const all=(it.entries||[]).slice().sort((a,b)=>(b.publishedMs||0)-(a.publishedMs||0));
              const isOpen=histOpen.has(hk);
              const shown=isOpen?all:all.slice(0,HIST_SOURCE_CAP);
              return h('div',{key:it.id,style:{padding:'8px 0',borderTop:itIdx?'1px solid '+T.hair:'none'}},
                h('div',{style:{fontSize:11,fontWeight:700,letterSpacing:'.04em',textTransform:'uppercase',color:T.sub,marginBottom:6}},it.name+(it.groupName?' · '+it.groupName:'')),
                h('div',{style:{display:'flex',flexDirection:'column',gap:6}},
                  shown.map(e=>h('div',{key:e.url||e.publishedMs,style:{display:'flex',gap:6,alignItems:'flex-start',opacity:seenMap[e.url]?.5:1,transition:'opacity 160ms'}},
                    h('div',{style:{flex:1,minWidth:0}},h(RoutineEntryCard,{T,entry:e,kind:it.kind,sourceName:it.name,compact:true,onOpen:()=>openEntry(e)})),
                    saveBtn(e,it.name),
                    h('button',{onClick:()=>toggleKeep(e,it),className:'act90','aria-label':isKept(e.url)?'Unpin':'Pin',
                      style:{display:'flex',color:isKept(e.url)?T.accent:T.sub,padding:5,flexShrink:0}},Icons.pin(15,isKept(e.url))))),
                  all.length>HIST_SOURCE_CAP?h('button',{onClick:()=>toggleHist(hk),className:'act95',style:{alignSelf:'flex-start',fontSize:12,fontWeight:600,color:T.accent,padding:'5px 2px'}},isOpen?'Show less':'+'+(all.length-HIST_SOURCE_CAP)+' more'):null));
            }));
        }));
    }
    return h('div',null,dayChips,body,
      (briefLog.length&&curDay!=='_kept')?h('button',{onClick:()=>{putLog([]);setDay(null);toastFn('Past days cleared')},className:'act95',
        style:{display:'flex',alignItems:'center',gap:7,margin:'6px 2px 0',padding:'9px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,color:T.danger,fontSize:13,fontWeight:600}},Icons.trash(15),'Clear past days'):null,
      h('div',{style:{fontSize:11.5,color:T.sub,lineHeight:1.5,margin:'10px 2px 0'}},'Missed updates are kept for 14 days. Pin anything you want to keep longer; opening an item marks it read.'));
  };

  /* ---- Manage: a YouTube-Subscriptions-style list ----------------------------
     App chips (+ 🕘 this app's past days) → group chips that filter → thin section
     headers → rows: avatar, name, @handle · N new, a blue dot for new, chevron.
     Tap a row for its actions; long-press (or Select) ticks several at once. */
  const handleOf=it=>it.socialHandle?'@'+String(it.socialHandle).replace(/^@/,''):it.kind==='telegram'&&it.handle?'@'+it.handle
    :(String(it.url||'').match(/youtube\.com\/(@[\w.\-]+)/)||[])[1]||(it.kind==='youtube'?'YouTube channel':domainOf(it.url||''));
  /* "N new" = this window's videos you haven't marked Done (in Today or here); when none are left the channel counts as done */
  const newOf=it=>hasFeed(it)&&!win.future?newEntries(it).filter(e=>!seenMap[e.url]).length:0;
  const autoDone=it=>hasFeed(it)&&!win.future&&(()=>{const ne=newEntries(it);return ne.length>0&&ne.every(e=>seenMap[e.url])})();
  const flipSel=id=>setMSel(cur=>{const c=cur||[];return c.includes(id)?c.filter(x=>x!==id):c.concat([id])});
  const setDoneMany=(ids,on)=>{if(!win.key){toastFn('No routine window is open right now');return}
    onBrief(b=>{const map=normalizeDone(b.done);const cur=new Set(map[win.key]||[]);ids.forEach(id=>on?cur.add(id):cur.delete(id));map[win.key]=[...cur];return{...b,done:map}});
    toastFn((on?'Marked done: ':'Marked not done: ')+ids.length);setMSel(null)};
  const lpStart=it=>{lpRef.current.fired=false;clearTimeout(lpRef.current.t);lpRef.current.t=setTimeout(()=>{lpRef.current.fired=true;vibrate(10);setMSel(cur=>cur&&cur.includes(it.id)?cur:(cur||[]).concat([it.id]))},460)};
  const lpEnd=()=>clearTimeout(lpRef.current.t);
  /* ▾ under a channel: its new videos as cards (thumbnail, title, views, description) with Watch (plays right in
     the card), Transcribe → the newspaper opens by itself once the transcript is in (or Read, when it already is),
     Done and Save. */
  const entriesOf=it=>{const ne=newEntries(it);const all=((feeds[it.id]||{}).entries)||[];return(ne.length?ne:all.slice(0,3)).slice(0,6)};
  const videoCard=(it,e)=>{
    const vid=ytIdOf(e.url),seen=!!seenMap[e.url],has=!!(txOf&&txOf(e)),saved=!!(isSaved&&isSaved(e.url)),isShort=isShortEntry(e),playingHere=rowPlay===e.url;
    const pill=(icon,label,fn,primary,on)=>h('button',{onClick:ev=>{ev.stopPropagation();fn()},className:'act95',
      style:{display:'flex',alignItems:'center',justifyContent:'center',gap:6,flex:primary?1.4:1,minWidth:0,padding:'9px 6px',borderRadius:skR(11),fontSize:13,fontWeight:650,whiteSpace:'nowrap',
        background:primary?T.fg:on?hexA(T.accent,.14):T.bg,color:primary?T.bg:on?T.accent:T.fg,border:primary?'none':'1px solid '+T.hair}},icon,label);
    return h('div',{key:e.url,style:{borderRadius:skR(16),overflow:'hidden',background:T.card,opacity:seen&&!playingHere?.78:1}},
      h('div',{style:{position:'relative',width:'100%',aspectRatio:'16 / 9',background:'#000'}},
        playingHere&&vid?h(YtPlayer,{vid,onEnded:()=>{setRowPlay('');markSeen([e.url])}})
        :h('button',{onClick:()=>{if(vid){setRowPlay(e.url);markSeen([e.url])}else openEntry(e)},'aria-label':'Watch '+(e.title||''),style:{position:'absolute',inset:0,display:'block'}},
          h('img',{src:entryThumb(e),alt:'',loading:'lazy',referrerPolicy:'no-referrer',onError:x=>{x.target.style.visibility='hidden'},style:{width:'100%',height:'100%',objectFit:'cover',display:'block'}}),
          h('span',{style:{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center'}},
            h('span',{style:{width:52,height:52,borderRadius:skR(26),background:'rgba(0,0,0,.55)',backdropFilter:'blur(6px)',WebkitBackdropFilter:'blur(6px)',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',paddingLeft:3}},Icons.play(22,true))),
          h('span',{style:{position:'absolute',left:8,top:8,display:'flex',gap:5}},
            !seen?h('span',{style:{fontSize:10.5,fontWeight:800,letterSpacing:'.04em',padding:'3px 7px',borderRadius:skR(6),background:T.accent,color:T.onAccent}},'NEW'):null,
            isShort?h('span',{style:{fontSize:10.5,fontWeight:800,padding:'3px 7px',borderRadius:skR(6),background:'rgba(0,0,0,.6)',color:'#fff'}},'SHORT'):null,
            has?h('span',{style:{fontSize:10.5,fontWeight:800,padding:'3px 7px',borderRadius:skR(6),background:'rgba(0,0,0,.6)',color:'#fff'}},'TRANSCRIPT ✓'):null))),
      h('div',{style:{padding:'11px 12px 4px'}},
        h('div',{style:{fontSize:15,fontWeight:650,lineHeight:1.3,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}},cleanEntryTitle(e.title,it.name)||e.title||'Video'),
        h('div',{style:{fontSize:12.5,color:T.sub,marginTop:4}},[fmtAgo(e.publishedMs),fmtViews(e.views),isShort?'Short':''].filter(Boolean).join(' · ')),
        e.excerpt?h('div',{style:{fontSize:13,color:T.meta,lineHeight:1.45,marginTop:6,display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}},e.excerpt):null),
      h('div',{style:{display:'flex',gap:7,padding:'10px 12px 12px'}},
        isShort?null:pill(has?Icons.newspaper(15):Icons.notes(15),has?'Read':'Transcribe',()=>vtool({e,it},has?'newspaper':'read'),true),
        pill(Icons.check(15),seen?'Done':'Done?',()=>{if(seen)unSeen(e.url);else{markSeen([e.url]);vibrate(8)}},false,seen),
        pill(Icons.heart(15),saved?'Saved':'Save',()=>onSaveEntry&&onSaveEntry(e,it.name),false,saved),
        pill(Icons.external(15),'',()=>openEntry(e))));
  };
  const subRow=it=>{const n=newOf(it),done=doneIds.includes(it.id)||autoDone(it),selOn=!!(mSel&&mSel.includes(it.id));const nm=String(it.name||'Item');
    const canOpen=!mSel&&it.kind==='youtube'&&entriesOf(it).length>0,isOpen=canOpen&&openRows.has(it.id);
    return h(Fragment,{key:it.id},h('div',{key:it.id,role:'button',tabIndex:0,onClick:()=>{if(lpRef.current.fired){lpRef.current.fired=false;return}mSel?flipSel(it.id):setAct(it)},
      onTouchStart:()=>lpStart(it),onTouchEnd:lpEnd,onTouchMove:lpEnd,onContextMenu:e=>{e.preventDefault();setMSel(cur=>(cur||[]).includes(it.id)?cur:(cur||[]).concat([it.id]))},
      className:'act98',style:{display:'flex',alignItems:'center',gap:13,width:'100%',textAlign:'left',padding:'9px 4px',color:T.fg,background:selOn?hexA(T.accent,.08):'transparent',borderRadius:skR(12),WebkitTouchCallout:'none',userSelect:'none'}},
      mSel?h('span',{style:{width:22,height:22,borderRadius:skR(11),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid '+(selOn?T.accent:T.hair),background:selOn?T.accent:'transparent',color:T.onAccent}},selOn?Icons.check(13):null):null,
      h('span',{style:{position:'relative',width:46,height:46,borderRadius:skR(23),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:groupColor(it.id),color:'#fff',fontSize:18,fontWeight:800,opacity:done?.55:1}},
        h('span',{style:{position:'absolute',inset:0,borderRadius:'50%',overflow:'hidden',display:'flex',alignItems:'center',justifyContent:'center'}},h(AvatarPic,{it,fallback:nm.replace(/^@/,'').charAt(0).toUpperCase()})),
        h('span',{style:{position:'absolute',right:-3,bottom:-3,width:19,height:19,borderRadius:skR(10),background:T.bg,display:'flex',alignItems:'center',justifyContent:'center'}},
          h('span',{style:{display:'flex',color:done?'#2f9e44':T.meta}},done?Icons.checkCircle(17,true):(SRC_ICON[srcOf(it)]||SRC_ICON.web)(12)))),
      h('span',{style:{flex:1,minWidth:0}},
        h('span',{style:{display:'block',fontSize:15.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',opacity:done?.6:1}},nm),
        h('span',{style:{display:'block',fontSize:13,color:T.sub,marginTop:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},
          handleOf(it),n?h('span',{style:{color:T.accent,fontWeight:600}},' · '+n+' new'):null,done?' · Done':'')),
      canOpen?h('button',{onClick:e=>{e.stopPropagation();toggleRow(it.id)},onTouchStart:e=>e.stopPropagation(),'aria-label':(isOpen?'Hide ':'Show ')+nm+'’s videos','aria-expanded':isOpen,className:'act90',
        style:{width:36,height:36,borderRadius:skR(18),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:isOpen?hexA(T.accent,.14):T.card,color:isOpen?T.accent:T.fg,transform:isOpen?'rotate(180deg)':'none',transition:'transform 200ms, background 200ms'}},Icons.chevD(17)):null,
      n&&!mSel?h('button',{onClick:e=>{e.stopPropagation();openShorts('ch:'+it.id)},onTouchStart:e=>e.stopPropagation(),'aria-label':'Play '+nm+' — '+n+' new',className:'act90',
        style:{width:36,height:36,borderRadius:skR(18),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:T.fg,color:T.bg,paddingLeft:2}},Icons.play(14,true))
        :mSel||canOpen?null:h('span',{style:{display:'flex',color:T.hair,flexShrink:0}},Icons.chevR(15))),
      isOpen?h('div',{key:it.id+'-v',className:'fdin',style:{display:'flex',flexDirection:'column',gap:12,padding:'4px 4px 14px 16px'}},entriesOf(it).map(e=>videoCard(it,e))):null)};
  const secHead=(g,list)=>{const key=g?g.id:'_other';
    return h('div',{key:'h'+key,style:{position:'sticky',top:0,zIndex:2,background:T.bar,...(window.InstaSkins?InstaSkins.frost(T):{}),display:'flex',alignItems:'center',gap:8,padding:'14px 4px 7px',borderBottom:'1px solid '+T.hair,marginBottom:2}},
      h('span',{style:{flex:1,minWidth:0,fontSize:12,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:T.meta,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},(g?g.name:'Not in a group')+'  ·  '+list.length),
      shortsBtn(key),
      mSel?null:h('button',{onClick:()=>{const pp=(g&&g.platform)||mPlat;setEdit({groupId:g?g.id:null,kind:pp?(pp==='telegram'?'telegram':'social'):'youtube',platform:pp&&pp!=='telegram'?pp:undefined,name:'',url:''})},className:'act90','aria-label':'Add to '+(g?g.name:'this app'),style:{display:'flex',color:T.accent,padding:4}},Icons.plus(17)),
      g&&!mSel?h('button',{onClick:()=>setManage(true),className:'act95',style:{fontSize:13,fontWeight:600,color:T.accent,padding:'2px 2px'}},'Edit'):null)};
  const subsView=()=>{
    const sections=activeTab==='all'?mGroups.map(g=>({g,list:vis.filter(i=>i.groupId===g.id)})).filter(x=>x.list.length).concat(ungrouped.length?[{g:null,list:ungrouped}]:[])
      :activeTab==='_other'?[{g:null,list:ungrouped}]:[{g:mGroups.find(x=>x.id===activeTab)||null,list:tabList}];
    const shown=sections.map(({g,list})=>({g,list:list.filter(matchQ)})).filter(x=>x.list.length||!q);
    if(!shown.length)return h('div',{style:{textAlign:'center',color:T.sub,fontSize:14,padding:'34px 20px'}},q?'Nothing matches “'+query.trim()+'”.':'No accounts here yet.');
    return h('div',null,shown.map(({g,list})=>{const key=g?g.id:'_other';
      return h('div',{key,style:{marginBottom:6}},secHead(g,list),shorts&&!shorts.max?shortsEl(key):null,
        list.length?list.map(subRow):h('div',{style:{fontSize:13.5,color:T.sub,padding:'14px 4px'}},'No accounts in this group yet — tap + to add one.'))}));
  };
  const selBar=mSel?ReactDOM.createPortal(h('div',{className:'fdin',style:{position:'fixed',left:12,right:12,bottom:'calc('+(NAV_LIFT+8)+'px + '+SAFE_B+')',zIndex:45,background:T.sheet,border:'1px solid '+T.hair,borderRadius:skR(18),boxShadow:'0 10px 34px rgba(0,0,0,.18)',padding:'10px 10px 10px 14px',display:'flex',alignItems:'center',gap:6}},
    h('span',{style:{flex:1,minWidth:0,fontSize:14,fontWeight:650,color:T.fg}},mSel.length+' selected'),
    h('button',{onClick:()=>{const all=vis.filter(matchQ).map(i=>i.id);setMSel(mSel.length===all.length?[]:all)},className:'act95',style:{fontSize:13,fontWeight:600,color:T.accent,padding:'8px 6px'}},mSel.length&&mSel.length===vis.filter(matchQ).length?'None':'All'),
    h('button',{disabled:!mSel.length,onClick:()=>setDoneMany(mSel,true),className:'act95',style:{padding:'8px 11px',borderRadius:skR(12),background:T.card,color:T.fg,fontSize:13,fontWeight:650,opacity:mSel.length?1:.4}},'Done'),
    h('button',{disabled:!mSel.length,onClick:()=>setDoneMany(mSel,false),className:'act95',style:{padding:'8px 11px',borderRadius:skR(12),background:T.card,color:T.fg,fontSize:13,fontWeight:650,opacity:mSel.length?1:.4}},'Not done'),
    h('button',{disabled:!mSel.length,onClick:()=>setMDelAsk(true),className:'act95','aria-label':'Delete selected',style:{display:'flex',padding:'8px 9px',borderRadius:skR(12),background:hexA(T.danger,.12),color:T.danger,opacity:mSel.length?1:.4}},Icons.trash(17))),document.body):null;

  /* ---- routine list views ---------------------------------------------- */
  const allView=()=>{
    const sections=mGroups.map(g=>({g,list:vis.filter(i=>i.groupId===g.id)}));
    if(ungrouped.length)sections.push({g:null,list:ungrouped});
    const rendered=sections.map(({g,list})=>{
      const key=g?g.id:'_other';
      const flist=list.filter(passesFocus);
      if((focus!=='all'||q)&&!flist.length)return null;
      const itemsOpen=!(collapsed.has(key)&&!q);
      return h(RoutineBlock,{key,T,accent:g?groupColor(g.id):T.sub},
        sectionHead(g,list),
        shorts&&!shorts.max?shortsEl(key):null,
        itemsOpen?h('div',{style:{marginTop:8,borderTop:'1px solid '+T.hair,paddingTop:6}},
          flist.length?flist.map(itemRow):h('div',{style:{fontSize:13,color:T.sub,padding:'8px 4px 12px'}},focus==='all'?'Nothing here yet — tap + to add.':'Nothing matches this filter.')):null);
    });
    return q&&!rendered.some(Boolean)?h('div',{style:{textAlign:'center',color:T.sub,fontSize:14,padding:'34px 20px'}},'No channels or sites match “'+query.trim()+'”.'):rendered;
  };
  const groupView=()=>{
    const g=groups.find(x=>x.id===activeTab)||null;
    const flist=tabList.filter(passesFocus);
    const gid=g?g.id:null;
    return h('div',null,
      h('div',{style:{display:'flex',alignItems:'center',gap:8,padding:'2px 2px 4px'}},
        h('span',{style:{width:9,height:9,borderRadius:skR(5),flexShrink:0,background:g?groupColor(g.id):T.sub}}),
        h('div',{style:{flex:1,minWidth:0,fontSize:12.5,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:T.meta,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},
          (g?g.name:'Other')+' · '+tabList.length+' source'+(tabList.length===1?'':'s')),
        shortsBtn(gid||'_other'),
        g?h('button',{onClick:()=>{setGName(g.name);setGrp({rename:g.id})},className:'act90','aria-label':'Rename group',style:{display:'flex',flexShrink:0,color:T.sub,padding:4}},Icons.pencil(15)):null),
      shorts&&!shorts.max?shortsEl(gid||'_other'):null,
      flist.length?flist.map(itemRow)
        :h('div',{style:{fontSize:13.5,color:T.sub,padding:'16px 4px',lineHeight:1.5}},
          tabList.length?'Nothing matches this filter.':'No channels or sites in this group yet.'),
      h('button',{onClick:()=>setEdit({groupId:gid,kind:mPlat?(mPlat==='telegram'?'telegram':'social'):'youtube',platform:mPlat&&mPlat!=='telegram'?mPlat:undefined,name:'',url:''}),className:'act98',
        style:{display:'flex',alignItems:'center',justifyContent:'center',gap:8,width:'100%',marginTop:10,padding:'11px 14px',borderRadius:skR(11),border:'1px dashed '+T.hair,color:T.accent,fontSize:13.5,fontWeight:600}},
        Icons.plus(17),'Add to '+(g?g.name:'Other')));
  };

  /* Toolbar: the routine window on the left, three icons on the right. The rest
     (groups, reminders, stats, Ask Claude) live behind "More" — seven equal
     buttons in a row overflowed the screen and buried the two that matter. */
  const iconBtn=(icon,onClick,label,o)=>{const x=o||{};
    return h('button',{onClick,disabled:x.disabled,'aria-label':label,className:'act90',
      style:{position:'relative',display:'flex',alignItems:'center',justifyContent:'center',width:x.size||38,height:x.size||38,borderRadius:skR(19),flexShrink:0,
        background:x.active?hexA(T.accent,.16):'transparent',color:x.active?T.accent:T.meta,opacity:x.disabled?.5:1}},
      icon,
      x.badge?h('span',{style:{position:'absolute',top:1,right:0,minWidth:16,height:16,padding:'0 4px',borderRadius:skR(8),background:T.accent,color:T.onAccent,fontSize:9.5,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',pointerEvents:'none',border:'1.5px solid '+T.bg}},x.badge):null)};
  const moreAct=fn=>()=>{setMoreOpen(false);fn()};
  const slotSheetEl=()=>h(Sheet,{portal:true,T,title:'Periods',maxH:'90%',onClose:()=>setSlotSheet(false)},
      h('div',{style:{padding:'0 16px calc(18px + '+SAFE_B+')'}},
        h('div',{style:{fontSize:12.5,color:T.sub,margin:'2px 2px 10px',lineHeight:1.45}},'Each period shows what came in during it. My Routine follows the current period unless you pick another one here.'),
        h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',padding:'0 0 14px'}},
          h('button',{onClick:()=>setSel(null),className:'act95',style:{flexShrink:0,padding:'7px 14px',borderRadius:skR(16),fontSize:13,fontWeight:600,border:'1px solid '+(sel?T.hair:T.fg),background:sel?'transparent':T.fg,color:sel?T.sub:T.bg}},'Now'),
          slots.map(s=>h('button',{key:s.id,onClick:()=>setSel(s.id),className:'act95',style:{flexShrink:0,padding:'7px 14px',borderRadius:skR(16),fontSize:13,fontWeight:600,whiteSpace:'nowrap',border:'1px solid '+(sel===s.id?T.fg:T.hair),background:sel===s.id?T.fg:'transparent',color:sel===s.id?T.bg:T.sub}},
            s.name+(s.id===win.activeSlotId?' •':'')))),
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',color:T.sub,margin:'0 2px 10px'}},'Periods · From → To'),
        slots.map((s0,i)=>{const nx=slots[(i+1)%slots.length];const inp={border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'10px 8px',fontSize:14.5,colorScheme:(T.id==='dark'||T.id==='black')?'dark':'light',minWidth:0,flex:1};
          return h('div',{key:s0.id,style:{marginBottom:12,padding:'10px 12px',borderRadius:skR(12),background:hexA(T.fg,.04)}},
            h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8}},
              h('span',{style:{fontSize:14,fontWeight:700}},'Period '+(i+1)+(s0.id===win.activeSlotId?' · now':'')),
              slots.length>1?h('button',{onClick:()=>{if(sel===s0.id)setSel(null);onBrief(b=>({...b,slots:renamePeriods((b.slots||[]).filter(x=>x.id!==s0.id))}))},className:'act90','aria-label':'Remove period',style:{display:'flex',color:T.danger,padding:4}},Icons.trash(17)):null),
            h('div',{style:{display:'flex',alignItems:'center',gap:8}},
              h('span',{style:{fontSize:12.5,color:T.sub}},'From'),
              h('input',{type:'time',value:s0.time,onChange:e=>setSlot(s0.id,{time:e.target.value||s0.time}),style:inp}),
              h('span',{style:{fontSize:12.5,color:T.sub}},'To'),
              h('input',{type:'time',value:nx.time,disabled:nx.id===s0.id,onChange:e=>setSlot(nx.id,{time:e.target.value||nx.time}),style:inp})));
        }),
        h('div',{style:{fontSize:12,color:T.sub,margin:'0 2px 10px',lineHeight:1.45}},'A period ends where the next one starts, so changing a To time also moves the next period’s From.'),
        h('button',{onClick:()=>onBrief(b=>({...b,slots:renamePeriods((b.slots||[]).concat([{id:uid(),name:'',time:'18:00'}]))})),className:'act98',style:{display:'flex',alignItems:'center',gap:8,marginTop:6,padding:'11px 14px',borderRadius:skR(11),border:'1px dashed '+T.hair,color:T.fg,fontSize:14,fontWeight:500}},Icons.plus(18),'Add a period')));
  const playlistEl=playlist?h(RoutinePlaylist,{T,posts:playlist,hidden:!!overlayOpen,toastFn,
    isDone:p=>!!seenMap[p.e.url],onDone:p=>doneEarlier(p),isSaved:e=>!!(isSaved&&isSaved(e.url)),onSave:p=>onSaveEntry&&onSaveEntry(p.e,p.it.name),
    onTool:vtool,txOf,onOpen:p=>openEntry(p.e),onClose:()=>setPlaylist(null),onPaper:onMakePaper?()=>onMakePaper(playlist):null}):null;
  /* connect an account's feed (also used by Accounts) */
  const linkFeed=async(it,patch)=>{
    onBrief(b=>({...b,items:b.items.map(x=>x.id===it.id?{...x,...patch}:x)}));
    try{const es=await fetchFeed({...it,...patch});if(es)onBrief(b=>({...b,feeds:{...(b.feeds||{}),[it.id]:{fetchedAt:Date.now(),entries:es}}}));
      toastFn(es&&es.length?'Connected — '+es.length+' posts from '+(it.name||'this account'):'Feed linked — no posts yet')}
    catch(e){toastFn('Couldn’t read that feed — check the link')}};
  const autoFeed=it=>{const p=srcOf(it);const hh=it.socialHandle||it.handle||socialHandle(p,it.url||'');
    if(p==='telegram'){const t=tgHandle(it.url||'')||hh;if(!t){toastFn('Couldn’t read this channel’s name');return}return linkFeed(it,{kind:'telegram',handle:t,platform:'telegram'})}
    const P=SOCIAL[p];const f=P&&P.feed&&hh?P.feed(hh):'';if(!f){toastFn('This account needs a feed link');return}
    return linkFeed(it,{kind:'rss',feedUrl:f,platform:p,socialHandle:hh})};
  /* FeedDeck: the + menu's actions, shared by the deck's bar and its Manage page */
  const deckAdd={
    onAddAccount:()=>setEdit({groupId:null,kind:'youtube',name:'',url:''}),
    onBulkImport:()=>{setFavOn(false);setMgTab('accounts');setDeckPeek(true);setRtab('accounts');setBulkReq(n=>n+1)},
    onNewGroup:(name,app)=>{const p=app==='youtube'||app==='web'?null:app;
      if(groups.some(g=>(g.platform||null)===p&&String(g.name||'').trim().toLowerCase()===name.toLowerCase())){toastFn('“'+name+'” already exists');return}
      onBrief(b=>({...b,groups:(b.groups||[]).concat([p?{id:uid(),name,platform:p}:{id:uid(),name}])}));toastFn('Group “'+name+'” created · add accounts to it with +')}};
  /* Manage opened from FeedDeck: the deck's own bar (Manage lit); Home goes back to the deck */
  const deckLeave=(fav,fs)=>{vibrate(6);try{localStorage.setItem('insta_fd_fav',fav?'1':'0');localStorage.setItem('insta_fd_fs',fs?'1':'0');sessionStorage.setItem('insta_fd_back','1')}catch(e){}setFavOn(false);setDeckPeek(false)};
  /* the app's bar is on screen in app bar mode: its Routine button leaves Manage, so no bar of our own */
  useEffect(()=>{if(!onBars)return;const f=()=>{if(deckPeek)deckLeave(false)};window.addEventListener('insta-routine-tab',f);return()=>window.removeEventListener('insta-routine-tab',f)},[onBars,deckPeek]);
  const deckBack=!onBars&&S&&S.feedDeckMode&&deckPeek&&window.InstaFeedDeck&&window.InstaFeedDeck.FloatBar?ReactDOM.createPortal(h(window.InstaFeedDeck.FloatBar,{T,active:'manage',
    onHome:()=>deckLeave(false),onFs:()=>deckLeave(false,true),onManage:()=>{setMgTab('accounts');setRtab('accounts')},...deckAdd,items}),document.body):null;
  /* Add / Edit item: also opens over FeedDeck (its + menu) */
  const editSheetEl=
    edit?h(Sheet,{portal:true,T,title:edit.id?'Edit item':'Add item',onClose:()=>setEdit(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('div',{style:{display:'flex',flexWrap:'wrap',gap:6,marginBottom:12}},
          [['youtube','YouTube'],['social','Social'],['telegram','Telegram']].map(([k,lbl])=>h('button',{key:k,onClick:()=>setEdit({...edit,kind:k}),className:'act95',style:{flex:'1 0 auto',padding:'9px 10px',borderRadius:skR(10),fontSize:13,fontWeight:600,border:'1px solid '+(edit.kind===k?T.accent:T.hair),color:edit.kind===k?T.accent:T.sub,background:edit.kind===k?T.card:'transparent'}},lbl))),
        edit.kind==='social'?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',marginBottom:12}},
          Object.keys(SOCIAL).map(p=>{const on=(edit.platform||'instagram')===p;return h('button',{key:p,onClick:()=>setEdit({...edit,platform:p}),className:'act95',
            style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'7px 12px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:on?SOCIAL[p].c:'transparent',color:on?'#fff':T.fg,border:'1px solid '+(on?SOCIAL[p].c:T.hair)}},SOCIAL[p].label)})):null,
        h('input',{value:edit.name,onChange:e=>setEdit({...edit,name:e.target.value}),placeholder:'Name (optional)',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:10}}),
        edit.kind==='social'?h(Fragment,null,
          h('input',{value:edit.url,onChange:e=>setEdit({...edit,url:e.target.value}),placeholder:(edit.platform||'instagram')==='reddit'?'r/india or u/name':(edit.platform==='mastodon'?'name@mastodon.social':'@handle or profile link'),autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
            style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:8}}),
          /instagram|x|threads/.test(edit.platform||'instagram')&&!/bluesky|mastodon|reddit/.test(edit.platform||'')?h(Fragment,null,
            h('input',{value:edit.bridge||'',onChange:e=>setEdit({...edit,bridge:e.target.value}),placeholder:'Bridge feed link (optional) — https://rss.app/feeds/…',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
              style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:14,marginBottom:6}}),
            h('div',{style:{fontSize:11.5,color:T.sub,marginBottom:12,lineHeight:1.5}},
              SOCIAL[edit.platform||'instagram'].label+' has no public feed. For new posts with “New” counts and Done, make a free feed: open ',
              h('button',{onClick:()=>openExternalUrl('https://rss.app/'),style:{color:T.accent,fontWeight:600,fontSize:11.5}},'RSS.app'),' or ',
              h('button',{onClick:()=>openExternalUrl('https://fetchrss.com/'),style:{color:T.accent,fontWeight:600,fontSize:11.5}},'FetchRSS'),
              ', paste the profile link, copy the feed link they give you, and paste it above. ',
              h('button',{onClick:()=>{const hh=socialHandle(edit.platform||'instagram',edit.url);if(hh)setEdit({...edit,bridge:SOCIAL[edit.platform||'instagram'].bridge(hh)})},style:{color:T.accent,fontWeight:600,fontSize:11.5}},'Try RSSHub'),
              ' (free, sometimes blocked). Without a link it shows in Today as a live profile card.')):
            h('div',{style:{fontSize:11.5,color:T.sub,marginBottom:12,lineHeight:1.5}},SOCIAL[edit.platform].label+' publishes a public feed — new posts arrive like videos do.')):null,
        edit.kind==='social'?null:h('input',{value:edit.url,onChange:e=>setEdit({...edit,url:e.target.value,channelId:'',handle:'',feedUrl:''}),placeholder:edit.kind==='youtube'?'@handle, channel link, or name':edit.kind==='telegram'?'t.me/durov or @durov':edit.kind==='rss'?'https://…/feed.xml':'https://…',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:6}}),
        edit.kind==='social'?null:h('div',{style:{fontSize:11.5,color:T.sub,marginBottom:12,lineHeight:1.45}},
          edit.kind==='youtube'?'Paste a channel URL, an @handle, or just the handle name (youtube.com/@handle, @handle, or /channel/…). The brief shows its new videos.'
          :edit.kind==='telegram'?'Public channel only (t.me/<name> or @name). The brief shows its new posts.'
          :edit.kind==='rss'?'Any RSS/Atom feed — a news site, blog, Substack, subreddit (.../.rss), or an X/Instagram bridge URL.'
          :'A site or app shortcut — opens in your browser. Use this for accounts with no public feed (Instagram, X, WhatsApp).'),
        /* the group is picked right here: every group in the app, search by typing, or create a new one */
        RTX&&RTX.GroupPicker?h(RTX.GroupPicker,{T,groups,value:edit.groupId||null,newName:edit.newGroup||'',onPick:id=>setEdit(ed=>({...ed,groupId:id,newGroup:id?'':ed.newGroup})),onNew:n=>setEdit(ed=>({...ed,newGroup:n,groupId:n?null:ed.groupId}))}):null,
        h('button',{onClick:()=>saveItem(edit),disabled:busy,className:'act96',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:8,width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600,opacity:busy?.6:1}},busy?h(Spinner,{T,size:15}):null,busy?'Fetching…':(edit.id?'Save':'Add')))):null;
  /* Trending (a Favorites tab, in the deck and in full screen): trends, views, recommendations, ✦ AI briefing */
  const trendKey=items.length+':'+Object.keys(feeds).length+':'+briefLog.length+':'+Object.keys(seenMap).length;
  const trendEl=(pt,pb)=>TRX?h(TRX.Trending,{key:'fav-trend',T,S,brief,onBrief,onSetting,items,groups,favIds:favIdsNow.filter(id=>items.some(it=>it.id===id&&!it.muted)),getPosts:rangePosts,
    dataKey:trendKey,isDone:p=>!!seenMap[p.e.url],onOpen:p=>openEntry(p.e),onWatch:(list,i)=>setSearchReels({list,i}),padTop:pt,padBottom:pb,toastFn}):null;
  if(deckOn){
    /* ♥ Favorites inside the deck: a FeedDeck column of your favorite accounts, the transcript Newspaper and Manage */
    const deckFavItems=FAVX?favIdsNow.map(id=>visAll.find(x=>x.id===id)).filter(it=>it&&!it.muted):[];
    const deckFavPaper=FAVX?(pt,pb)=>h(FAVX.FavPaper,{key:'fav-paper',T,S,brief,items,groups,favIds:deckFavItems.map(it=>it.id),getPosts:rangePosts,
      dataKey:items.length+':'+Object.keys(feeds).length+':'+briefLog.length,isDone:p=>!!seenMap[p.e.url],onOpen:p=>openEntry(p.e),padTop:pt,padBottom:pb,toastFn,
      tx:paperTx,onWatch:(list,i)=>setSearchReels({list,i})}):null;
    const deckFavManage=FAVX?(pt,pb)=>h(FAVX.FavManage,{key:'fav-manage',T,S,brief,onBrief,items:items.filter(it=>srcOf(it)!=='web'),feeds,seen:seenMap,briefLog,groups,toastFn,padTop:pt,padBottom:pb}):null;
    const deck=h('div',{style:{display:overlayOpen||browserOpen?'none':'block'}},h(window.InstaFeedDeck.FeedDeckView,{T,S,items:visAll,groups,feeds,seen:seenMap,refreshing,statusText,
      onRefresh:manualRefresh,onOpen:(it,e)=>openEntry(e),onSeen:markSeen,isSaved,onSave:(e,it)=>onSaveEntry&&onSaveEntry(e,it.name),
      onUnseen:urls=>onBrief(b=>{const s=Object.assign({},b.seen||{});urls.forEach(u=>{delete s[u]});return{...b,seen:s}}),
      onSetting,onHome,onSettings:onRoutineSettings||(()=>{}),onExit:()=>onSetting&&onSetting({feedDeckMode:false}),
      onManage:()=>{setFavOn(false);setMgTab('accounts');setDeckPeek(true);setRtab('accounts')},
      ...deckAdd,
      favItems:FAVX?deckFavItems:null,favPaper:deckFavPaper,favManage:deckFavManage,favTrend:TRX?trendEl:null,onBars,
      favEmpty:FAVX?h(FAVX.FavSuggest,{T,S,brief,onBrief,items:items.filter(it=>srcOf(it)!=='web'),feeds,seen:seenMap,briefLog,groups,toastFn}):null,
      favN:FAVX?(()=>{const ids=new Set(FAVX.favList(brief));return recentPosts(visAll.filter(it=>ids.has(it.id)),todayStart).filter(p=>p.isNew).length})():0,
      onArticle:onOpenReader?p=>onOpenReader(p?p.e:null,p?p.it.name:''):null,articleUrl:readerFor||''}));
    return h(Fragment,null,ReactDOM.createPortal(deck,document.body),playlistEl,editSheetEl,searchReelsEl);
  }
  if(fullScr){
    /* the full-screen tabs follow the app theme */
    const ldk=isDarkTheme(T.id),lfa=x=>hexA(T.fg,x),lsh=x=>T.glass?hexA(T.bg,Math.min(x,.55)):ldk?'rgba(0,0,0,'+x+')':hexA(T.bg,x); /* glass skins: a see-through tint of the skin's colour */
    /* One row of source chips (only sources you follow, each with its New count) · ☰ group & day filter · ⋯ */
    const presentSrcs=appList;
    const legacy=!RTX||rtab==='legacy';
    const favMode=!!(FAVX&&favOn&&!legacy); // ♥ Favorites is open
    const barCanHide=favMode?favTab==='posts':rtab==='feed'; // the header and pill slide away while this tab scrolls
    /* All (Feed / Reels): every app at once, one section per app */
    const allMode=!legacy&&rsrc==='all'&&appList.length>1;
    const srcK=allMode?'all':appK;
    const inSrc=it=>allMode||srcOf(it)===srcK;
    const appOrder=k=>{const i=appList.findIndex(x=>x[0]===k);return i<0?99:i};
    const socLayout=legacy?layoutOf(srcK):rtab==='reels'?'shorts':'feed';
    const srcPlat=srcK==='youtube'||srcK==='web'?null:srcK;
    const grpOk=fGrp==='_other'||groupsFor(srcPlat).some(g=>g.id===fGrp);
    const grp=!legacy&&grpOk?fGrp:'all'; // Legacy filters by account (circles); Feed / Reels can also pick a group in the sheet
    const tq=''; // search covers all of My Routine now: its results replace the tab's content (below)
    const matchPost=p=>!tq||((p.it.name||'')+' '+(p.it.socialHandle||p.it.handle||'')+' '+(p.e.title||'')+' '+(p.e.caption||'')+' '+(p.e.excerpt||'')).toLowerCase().indexOf(tq)>=0;
    const acct=!allMode&&todayAcct&&visAll.some(it=>it.id===todayAcct&&srcOf(it)===srcK)?todayAcct:null;
    const dayObj=pday?(catchDays.find(d=>d.key===pday)||null):null;
    const inGrp=it=>grp==='all'||(grp==='_other'?(!it.groupId||!groups.some(x=>x.id===it.groupId)):it.groupId===grp);
    const todayAll=todayPosts('all').filter(p=>!p.card);
    const posts0=(dayObj?earlierPosts(dayObj):todayAll).filter(p=>inSrc(p.it)&&inGrp(p.it)&&(!acct||p.it.id===acct)&&matchPost(p))
      .map((p,i)=>[p,i]).sort((a,b)=>(allMode?appOrder(srcOf(a[0].it))-appOrder(srcOf(b[0].it)):0)||(isShortEntry(a[0].e)-isShortEntry(b[0].e))||(a[1]-b[1])).map(x=>x[0]);
    /* Reels: only the videos (YouTube is all video); if an app has none today, its posts still swipe */
    const reelVids=rtab==='reels'&&SOC&&SOC.isVideoPost?posts0.filter(p=>SOC.isVideoPost(p)):posts0;
    const posts=rtab==='reels'&&!legacy&&reelVids.length?reelVids:posts0;
    const srcNew=k=>todayAll.filter(p=>p.isNew&&(k==='all'||srcOf(p.it)===k)).length;
    const isSocSrc=!['youtube','web'].includes(srcK);
    const accounts=allMode?[]:(isSocSrc||socLayout==='feed')?visAll.filter(it=>srcOf(it)===srcK&&inGrp(it)).map(it=>{
      const c=feeds[it.id];const n=(c&&c.entries||[]).length;
      return{it,feed:hasFeed(it),posts:posts.filter(p=>p.it.id===it.id).length,newN:posts.filter(p=>p.it.id===it.id&&p.isNew).length,entries:n}})
      /* YouTube in the feed: a circle only for channels with videos in this period (or the day you picked) */
      .filter(a=>isSocSrc||a.posts>0)
      .concat(items.filter(it=>it.muted&&!snoozedNow(it.id)&&srcOf(it)===srcK&&inGrp(it)).map(it=>({it,feed:hasFeed(it),posts:0,newN:0,entries:0,unsub:true}))):[];
    const plN=playlistPosts().length;
    const glass={background:lsh(.62),backdropFilter:'blur(14px)',WebkitBackdropFilter:'blur(14px)',color:T.fg,border:'1px solid rgba(255,255,255,.28)',touchAction:'manipulation'};
    /* YouTube, Instagram and Web carry their name; the rest are known by their icon */
    const srcChip=([k,l])=>{const on=k===srcK;const n=srcNew(k);const named=k==='youtube'||k==='instagram'||k==='web';
      return h('button',{key:k,onClick:()=>setRsrc(k),'aria-pressed':on,'aria-label':l+(n?', '+n+' new':''),title:l,className:'act95',style:Object.assign({},glass,{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:named?'0 13px':'0 12px',borderRadius:skR(17),fontSize:14,fontWeight:700},
        on?{background:T.fg,color:T.bg,border:'1px solid '+T.fg}:{})},h('span',{style:{display:'flex'}},SRC_ICON[k](15)),named?l:null,
        n?h('span',{style:{fontSize:11.5,fontWeight:700,opacity:.6}},n>99?'99+':n):null)};
    /* YouTube: a story-style row of channel circles under the app chips — gradient ring = new videos;
       tap one to see only that channel, tap it again (or All) for everything. Social apps show their own. */
    const inDay=dayObj?earlierPosts(dayObj):todayAll;
    const chNew=id=>inDay.filter(p=>p.isNew&&p.it.id===id).length;
    /* only channels with new videos get a circle; "All" at the end opens the full list */
    const channels=!isSocSrc&&socLayout!=='feed'?visAll.filter(it=>srcOf(it)===srcK).map(it=>({it,n:chNew(it.id)})).filter(c=>c.n>0||c.it.id===acct)
      .sort((a,b)=>(b.n-a.n)||String(a.it.name||'').localeCompare(String(b.it.name||''))):[];
    const quietN=!isSocSrc?visAll.filter(it=>srcOf(it)===srcK).length-channels.length:0;
    const IG_RING='conic-gradient(from 210deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5,#feda75)';
    const circ=(key,label,inner,bg,ring,on,fn)=>h('button',{key,onClick:fn,'aria-pressed':on,'aria-label':label,className:'act95',style:{flexShrink:0,width:66,display:'flex',flexDirection:'column',alignItems:'center',gap:5,color:T.fg}},
      h('span',{style:{display:'block',width:58,height:58,borderRadius:skR(29),padding:2.5,background:ring?IG_RING:lfa(.26),boxShadow:on?'0 0 0 2px '+T.fg:'none',transition:'box-shadow 160ms'}},
        h('span',{style:{display:'flex',width:'100%',height:'100%',borderRadius:'50%',border:'2.5px solid '+T.bg,alignItems:'center',justifyContent:'center',background:bg,fontWeight:800,fontSize:20,color:'#fff',overflow:'hidden'}},inner)),
      h('span',{style:{fontSize:11,lineHeight:1.15,maxWidth:66,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontWeight:on?700:500,opacity:on||!acct?1:.62}},label));
    const chName=it=>String(it.name||'Channel').replace(/\s*·\s*YouTube$/i,'');
    const circlesRow=channels.length?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',padding:'10px 10px 0',pointerEvents:'auto'}},
      circ('_all','All',Icons.play(20,true),(ldk?'#1c1c1f':'#9a9aa0'),!acct&&channels.some(c=>c.n),!acct,()=>setTodayAcct(null)),
      channels.map(({it,n})=>circ(it.id,chName(it),h(AvatarPic,{it,fallback:chName(it).charAt(0).toUpperCase()}),groupColor(it.id),n>0,acct===it.id,()=>setTodayAcct(acct===it.id?null:it.id))),
      quietN?circ('_list','All channels',LAYOUT_ICON.list(20),(ldk?'#1c1c1f':'#9a9aa0'),false,false,()=>setRView('list')):null):null;
    const totalNew=todayAll.filter(p=>p.isNew).length;
    const bad=(failN||proxyDown)&&!refreshing;
    const statusLow=statusText.charAt(0).toLowerCase()+statusText.slice(1);
    /* one slim line under the tabs while sources aren't on the feed server: tap Send (a GitHub issue with just the changes) */
    const showNote=!!(RTX&&!legacy&&unsyncN&&!searchOpen);
    const NBH=showNote?38:0;
    const syncNote=showNote?h('button',{onClick:()=>setupServerRefresh(brief,toastFn),className:'act98',
      style:{display:'flex',alignItems:'center',gap:8,width:'100%',height:NBH,padding:'0 16px',textAlign:'left',color:T.fg,fontSize:12.5,borderBottom:'1px solid '+lfa(.08)}},
      h('span',{style:{width:7,height:7,borderRadius:4,flexShrink:0,background:sentRecently?'#f5b544':'#ff6b5b'}}),
      h('span',{style:{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',opacity:.8}},
        sentRecently?'Sent · '+unsyncN+' source'+(unsyncN===1?'':'s')+' added within ~10 min':unsyncN+' source'+(unsyncN===1?' isn’t':'s aren’t')+' on your feed server'),
      h('span',{style:{flexShrink:0,fontWeight:750,color:T.accent}},sentRecently?'Resend':'Send')):null;
    const TBH=(RTX?(legacy?44:96):0)+NBH,SRH=RTX&&searchOpen?54:0; // title + tab row (Feed / Reels), just the tab row (Legacy), and the search field under it
    const padTop=legacy?(hdrMin?60:(circlesRow?176:92))+TBH+SRH:TBH+SRH+(rtab==='reels'&&!favMode?0:8);
    const goRt=d=>{if(favMode){const fk=FAVX.TABS.map(x=>x[0]),fi=fk.indexOf(favTab),fn=fi+d;if(fn>=0&&fn<fk.length)setFavTab(fk[fn]);return}
      const ks=rtTabs.map(x=>x[0]),i=ks.indexOf(rtab),n=i+d;if(i<0||n<0||n>=ks.length)return;setRtab(ks[n])};
    const SPRING='transform 520ms cubic-bezier(.22,1.25,.36,1), opacity 280ms ease';
    /* swipe left anywhere — or right from the left edge, like iPhone back — returns to the My Routine list */
    /* ♥ Favorites: its own three tabs replace Feed · Reels · Accounts · Legacy while it is open */
    const favItems=favMode?favIdsNow.map(id=>items.find(x=>x.id===id)).filter(it=>it&&!snoozedNow(it.id)):[];
    const favLive=favItems.filter(it=>!it.muted);
    const favPostsAll=favMode?(()=>{let p=recentPosts(favLive,todayStart);if(!p.length)p=recentPosts(favLive,Date.now()-2*86400000);return p.slice(0,150)})():[];
    const favAcct=favMode?favItems.map(it=>it.muted?{it,feed:hasFeed(it),posts:0,newN:0,entries:0,unsub:true}:
      {it,feed:hasFeed(it),posts:favPostsAll.filter(p=>p.it.id===it.id).length,newN:favPostsAll.filter(p=>p.it.id===it.id&&p.isNew).length,entries:((feeds[it.id]||{}).entries||[]).length}):[];
    const favPadB='calc(84px + env(safe-area-inset-bottom))';
    const favSuggestEl=favMode?h(FAVX.FavSuggest,{T,S,brief,onBrief,items:items.filter(it=>srcOf(it)!=='web'),feeds,seen:seenMap,briefLog,groups,toastFn}):null;
    const favEl=!favMode?null:favTab==='paper'?h(FAVX.FavPaper,{key:'fav-paper',T,S,brief,items,groups,favIds:favIdsNow.filter(id=>favLive.some(it=>it.id===id)),getPosts:rangePosts,
        dataKey:items.length+':'+Object.keys(feeds).length+':'+briefLog.length,isDone:p=>!!seenMap[p.e.url],onOpen:p=>openEntry(p.e),padTop,padBottom:favPadB,toastFn,
        tx:paperTx,onWatch:(list,i)=>setSearchReels({list,i})})
      :favTab==='manage'?h(FAVX.FavManage,{key:'fav-manage',T,S,brief,onBrief,items:items.filter(it=>srcOf(it)!=='web'),feeds,seen:seenMap,briefLog,groups,toastFn,padTop,padBottom:favPadB})
      :favTab==='trend'&&TRX?trendEl(padTop,favPadB)
      :SOC?h(SOC.SocialFeed,{key:'fav-posts',T,S,posts:favPostsAll,accounts:favAcct,toastFn,hidden:!!overlayOpen,padTop,padBottom:favPadB,look:'cards',noReelsBanner:true,scrollRef:feedScrollRef,
        platform:'all',isDone:p=>!!seenMap[p.e.url],onDone:p=>shortsDone(p),isSaved:e=>!!(isSaved&&isSaved(e.url)),onSave:p=>onSaveEntry&&onSaveEntry(p.e,p.it.name),onOpen:p=>openEntry(p.e),
        onProfile:it=>openExternalUrl(it.url),onSetFeed:(it,url)=>linkFeed(it,{kind:'rss',feedUrl:url}),onAutoFeed:autoFeed,
        notesOf:url=>(brief.notes||{})[url]||'',onNote:(url,t)=>onBrief(b=>{const n=Object.assign({},b.notes||{});if(t)n[url]=t;else delete n[url];return{...b,notes:n}}),
        onArticle:onOpenReader?p=>onOpenReader(p?p.e:null,p?p.it.name:''):null,articleUrl:readerFor||'',
        onSubscribe:setSubscribed,isFav:isFavIt,onFav:flipFav,
        topSlot:favItems.length?null:h(Fragment,null,
          h('div',{style:{padding:'10px 22px 16px',textAlign:'center'}},
            h('div',{style:{fontSize:20,fontWeight:800,marginBottom:6}},'Your Favorites'),
            h('div',{style:{fontSize:14,color:T.sub,lineHeight:1.5,marginBottom:12}},'Pick the accounts you never want to miss, from YouTube, Instagram, X, Telegram and more. Their posts show here, and in a daily newspaper.'),
            h('button',{onClick:()=>setFavTab('manage'),className:'act95',style:{padding:'10px 20px',borderRadius:skR(20),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:700}},'Choose accounts')),
          favSuggestEl),
        emptyHint:favItems.length?'No new posts from your favorites today.':' '}):null;
    const swipeBack={
      onTouchStart:e=>{if(e.touches.length!==1){todaySwipe.current.on=false;return}const t=e.touches[0];const inRow=!!(e.target&&e.target.closest&&e.target.closest('.sx,input,textarea'));
        todaySwipe.current={x:t.clientX,y:t.clientY,edge:t.clientX<28,on:t.clientX<28||!inRow}},
      onTouchEnd:e=>{const s=todaySwipe.current;if(!s.on)return;s.on=false;const t=e.changedTouches&&e.changedTouches[0];if(!t)return;
        const dx=t.clientX-s.x,dy=t.clientY-s.y;if(Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*1.6)return;
        if(!legacy){goRt(dx<0?1:-1);return}
        if(dx<0||s.edge){vibrate(6);setView('manage')}}};
    const layer=h('div',Object.assign({'data-noswipe':'1',style:{position:'fixed',inset:0,zIndex:30,background:T.bgFx,color:T.fg,fontFamily:UIF,display:overlayOpen?'none':'block'}},swipeBack),
      h('div',{key:'rt-'+rtab,className:tabDir?'rt-tab'+tabDir:'',style:{position:'absolute',inset:0}},
      searchResultsEl(padTop,legacy?'calc(12px + env(safe-area-inset-bottom))':'calc(84px + env(safe-area-inset-bottom))')||favEl||(SOC&&socLayout==='feed'?h(SOC.SocialFeed,{key:'soc-'+srcK+grp+(dayObj?dayObj.key:'')+(legacy?'':'-cards'),T,S,posts,accounts,toastFn,hidden:!!overlayOpen,padTop,
        padBottom:legacy?'calc(12px + env(safe-area-inset-bottom))':'calc(84px + env(safe-area-inset-bottom))',look:legacy?'':'cards',noReelsBanner:!legacy,scrollRef:legacy?null:feedScrollRef,onFixFeeds:legacy?null:()=>setRtab('accounts'),
        platform:srcK,isDone:p=>!!seenMap[p.e.url],onDone:p=>p.earlier?doneEarlier(p):shortsDone(p),isSaved:e=>!!(isSaved&&isSaved(e.url)),onSave:p=>onSaveEntry&&onSaveEntry(p.e,p.it.name),onOpen:p=>openEntry(p.e),
        onProfile:it=>openExternalUrl(it.url),onSetFeed:(it,url)=>linkFeed(it,{kind:'rss',feedUrl:url}),onAutoFeed:autoFeed,
        notesOf:url=>(brief.notes||{})[url]||'',onNote:(url,t)=>onBrief(b=>{const n=Object.assign({},b.notes||{});if(t)n[url]=t;else delete n[url];return{...b,notes:n}}),
        emptyHint:dayObj?'Nothing from these accounts that day.':'No new posts today.',
        onArticle:onOpenReader?p=>onOpenReader(p?p.e:null,p?p.it.name:''):null,articleUrl:readerFor||'',
        onSubscribe:legacy?null:setSubscribed,isFav:FAVX?isFavIt:null,onFav:FAVX?flipFav:null,
        sectionOf:allMode?p=>srcOf(p.it):null,
        sectionHead:allMode?(k,n)=>{const l=(SRC_DEF.find(x=>x[0]===k)||[0,k])[1];const nn=srcNew(k);
          return h('button',{key:'sec-'+k,onClick:()=>{vibrate(6);pickApp(k);setFGrp('all');setTodayAcct(null)},className:'act98',
            style:{display:'flex',alignItems:'center',gap:10,width:'calc(100% - 24px)',margin:'10px 12px 12px',padding:'4px 2px',textAlign:'left',color:T.fg}},
            h('span',{style:{width:34,height:34,borderRadius:skR(11),background:lfa(.08),display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},(SRC_ICON[k]||SRC_ICON.web)(18)),
            h('span',{style:{flex:1,minWidth:0}},h('span',{style:{display:'block',fontSize:18,fontWeight:800,letterSpacing:'-.01em'}},k==='x'?'X':l),
              h('span',{style:{display:'block',fontSize:12,color:lfa(.55)}},n+' post'+(n===1?'':'s')+(nn?' · '+nn+' new':''))),
            h('span',{style:{fontSize:12.5,fontWeight:650,color:lfa(.6),display:'flex',alignItems:'center',gap:2}},'Open',Icons.chevR(13)))}:null}):
      h(RoutineShorts,{key:'today-'+srcK+(acct||'')+(dayObj?dayObj.key:'')+(isSocSrc?'-shorts':''),T,title:dayObj?dayObj.label:'Today',color:T.accent,
        posts,max:false,embedded:true,header:false,height:'100%',padTop:padTop,padBottom:legacy?'calc(12px + env(safe-area-inset-bottom))':'calc(70px + env(safe-area-inset-bottom))',toastFn,hidden:!!overlayOpen,
        isDone:p=>!!seenMap[p.e.url],onDone:p=>p.earlier?doneEarlier(p):shortsDone(p),
        isSaved:e=>!!(isSaved&&isSaved(e.url)),onSave:p=>onSaveEntry&&onSaveEntry(p.e,p.it.name),onOpen:p=>openEntry(p.e),onTool:vtool,txOf}))),
      /* Feed / Reels: the tab row (it slides away while you scroll the feed), search under it, and the pill that opens every control */
      RTX?h('div',{style:{position:'absolute',left:0,right:0,top:0,zIndex:6,paddingTop:SAFE_T,color:T.fg,
          background:rtab==='reels'&&!favMode&&!searchOpen?'linear-gradient(to bottom,'+lsh(.8)+','+lsh(0)+')':(favMode&&favTab==='paper'?lsh(.97):lsh(.9)),backdropFilter:rtab==='feed'||favMode||searchOpen?'blur(18px)':'none',WebkitBackdropFilter:rtab==='feed'||favMode||searchOpen?'blur(18px)':'none',
          transform:barCanHide&&barHidden&&!searchOpen?'translateY(-100%)':'none',transition:'transform 300ms cubic-bezier(.2,.9,.2,1)'}},
        /* Feed / Reels: the title with search and settings, then the tabs spread evenly; the account circles follow in the feed */
        !legacy?h('div',{style:{display:'flex',alignItems:'center',gap:10,height:52,padding:onHome?'0 14px 0 10px':'0 14px 0 18px'}},
          /* Home lives in the header now (it used to be first in the bottom bar) */
          onHome?h('button',{onClick:onHome,'aria-label':'Home screen',title:'Home',className:'act90',style:{width:38,height:38,borderRadius:skR(19),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:lfa(.07),color:T.fg}},Icons.home(18)):null,
          h('div',{style:{flex:1,minWidth:0,fontSize:26,fontWeight:800,letterSpacing:'-.02em',display:'flex',alignItems:'center',gap:8}},
            favMode?h('span',{style:{display:'flex',color:'#e0245e'}},Icons.heart(22,true)):null,favMode?'Favorites':'My Routine'),
          h('button',{onClick:toggleSearch,'aria-label':searchOpen?'Close search':'Search',className:'act90',style:{width:38,height:38,borderRadius:skR(19),display:'flex',alignItems:'center',justifyContent:'center',background:searchOpen?T.fg:lfa(.07),color:searchOpen?T.bg:T.fg}},searchOpen?Icons.x(17):Icons.search(17)),
          onRoutineSettings?h('button',{onClick:onRoutineSettings,'aria-label':'My Routine settings',className:'act90',style:{width:38,height:38,borderRadius:skR(19),display:'flex',alignItems:'center',justifyContent:'center',background:lfa(.07),color:T.fg}},Icons.gear(18)):null):null,
        favMode?h(RTX.RoutineTabBar,{T,tabs:FAVX.TABS,active:favTab,onTab:setFavTab,even:true}):
        h(RTX.RoutineTabBar,{T,tabs:rtTabs,active:rtab,onTab:setRtab,onSearch:legacy?toggleSearch:null,searchOn:searchOpen,even:!legacy}),
        syncNote,
        searchOpen?h(RTX.RoutineSearch,{T,value:query,onChange:setQuery,placeholder:'Search all of My Routine'}):null):null,
      !legacy?h(RTX.ControlPill,{T,onFav:FAVX?()=>{vibrate(6);if(favOn&&S&&S.feedDeckMode&&deckPeek){setFavOn(false);setDeckPeek(false);return}setFavOn(!favOn)}:null,favOn:favMode,
        onAll:appList.length>1?()=>{if(favMode){setFavOn(false);if(!allMode)toggleAll();return}toggleAll()}:null,allOn:allMode&&!favMode,onClick:()=>setCtlOpen(true),hidden:barCanHide&&barHidden,busy:refreshing,dot:bad?'#ff6b5b':refreshing?'#f5b544':'#4a7fd4',
        parts:favMode?[(FAVX.TABS.find(x=>x[0]===favTab)||[0,''])[1],favItems.length?favItems.length+' favorite'+(favItems.length===1?'':'s'):'No favorites yet']:
          [dayObj?dayObj.label:curSlot.name,grp!=='all'?(grp==='_other'?'Not in a group':(groups.find(g=>g.id===grp)||{}).name):null,allMode?'All apps':(SRC_DEF.find(x=>x[0]===srcK)||[0,''])[1]]}):null,
      !legacy?null:
      /* the › tab that brings the header back */
      h('button',{onClick:()=>setHdrMin(false),'aria-label':'Show the header','aria-hidden':!hdrMin,tabIndex:hdrMin?0:-1,className:'act90',
        style:{position:'absolute',zIndex:5,top:'calc('+(10+TBH+SRH)+'px + '+SAFE_T+')',left:10,width:42,height:42,borderRadius:skR(21),display:'flex',alignItems:'center',justifyContent:'center',color:T.fg,
          background:lsh(.7),border:'1px solid rgba(255,255,255,.28)',backdropFilter:'blur(14px)',WebkitBackdropFilter:'blur(14px)',boxShadow:'0 6px 18px rgba(0,0,0,.35)',
          transform:hdrMin?'translateX(0) scale(1)':'translateX(-72px) scale(.6)',opacity:hdrMin?1:0,pointerEvents:hdrMin?'auto':'none',transition:SPRING}},
        Icons.chevR(20),
        totalNew?h('span',{style:{position:'absolute',top:-4,right:-6,minWidth:18,height:18,padding:'0 5px',borderRadius:skR(9),background:'#d62976',color:'#fff',fontSize:10.5,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center'}},totalNew>99?'99+':totalNew):null),
      !legacy?null:h('div',{style:{position:'absolute',left:0,right:0,top:0,zIndex:4,padding:'calc('+(10+TBH+SRH)+'px + '+SAFE_T+') 0 16px',background:'linear-gradient(to bottom,'+lsh(.85)+','+lsh(.5)+' 70%,'+lsh(0)+')',pointerEvents:'none',
        transform:hdrMin?'translateX(-104%)':'none',opacity:hdrMin?0:1,transition:SPRING}},
        /* status line: routine window (tap to switch) · total new · last update (tap to refresh) · ⋯ */
        h('div',{style:{display:'flex',alignItems:'center',gap:0,height:26,padding:'0 6px 0 8px',marginBottom:6,color:T.fg,fontSize:14,pointerEvents:hdrMin?'none':'auto',whiteSpace:'nowrap'}},
          h('button',{onClick:()=>setHdrMin(true),'aria-label':'Hide the header',className:'act90',style:{width:26,height:26,borderRadius:skR(13),flexShrink:0,marginRight:6,display:'flex',alignItems:'center',justifyContent:'center',color:T.fg,background:lfa(.14),border:'1px solid rgba(255,255,255,.22)'}},Icons.back(14)),
          h('button',{onClick:()=>setSlotSheet(true),'aria-label':'Period: '+curSlot.name,className:'act95',style:{color:T.fg,fontSize:14.5,fontWeight:700,flexShrink:0}},curSlot.name),
          h('span',{style:{width:8,flexShrink:0}}),viewSwitch(ldk),h('span',{style:{width:6,flexShrink:0}}),
          h('span',{style:{color:lfa(.62),flexShrink:0}},'\u00a0· '+totalNew+' new ·\u00a0'),
          h('button',{onClick:manualRefresh,disabled:refreshing,'aria-label':'Refresh',className:'act95',style:{minWidth:0,overflow:'hidden',textOverflow:'ellipsis',color:bad?(ldk?'#ffb4a8':T.danger):lfa(.62),fontSize:14,textAlign:'left'}},statusLow),
          (bad&&!snapAt)||unsyncN?h('button',{onClick:()=>setupServerRefresh(brief,toastFn),style:{color:T.fg,fontWeight:700,marginLeft:6,fontSize:13,textDecoration:'underline',flexShrink:0}},'Fix'):null,
          refreshing?h('span',{style:{display:'flex',color:T.fg,animation:'spk 900ms linear infinite',flexShrink:0,marginLeft:6}},Icons.refresh(14)):null,
          h('div',{style:{flex:1}}),
          h('button',{onClick:()=>setTodayMenu(true),'aria-label':'Routine menu',className:'act90',style:{display:'flex',alignItems:'center',justifyContent:'center',width:36,height:26,color:lfa(.75),flexShrink:0}},Icons.dots(19))),
        h('div',{style:{display:'flex',alignItems:'center',gap:7,padding:'0 12px',pointerEvents:'auto'}},
          h('div',{className:'sx',style:{flex:1,minWidth:0,display:'flex',gap:7,overflowX:'auto'}},
            presentSrcs.length?presentSrcs.map(srcChip):h('span',{style:{color:T.fg,fontSize:14,fontWeight:600,padding:'8px 4px'}},'My Routine')),
          h('button',{onClick:()=>setFilterOpen(true),'aria-label':dayObj?'Day: '+dayObj.label:'Past days',className:'act95',style:Object.assign({},glass,{position:'relative',flexShrink:0,display:'flex',alignItems:'center',gap:6,height:34,padding:dayObj?'0 12px 0 10px':'0 9px',borderRadius:skR(17),fontSize:13,fontWeight:650},
            dayObj?{background:T.fg,color:T.bg,border:'1px solid '+T.fg}:{})},Icons.clock(16),dayObj?dayObj.label:null,
            !dayObj&&missedTotal?h('span',{style:{position:'absolute',top:-5,right:-5,minWidth:18,height:18,padding:'0 5px',borderRadius:skR(9),background:'#d62976',color:'#fff',fontSize:10.5,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center'}},missedTotal>99?'99+':missedTotal):null)),
        circlesRow));
    /* ☰ — which group and which day */
    const fRow=(label,sub,on,fn,dot,key)=>h('button',{key,onClick:fn,className:'act98',style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'12px 20px',color:T.fg,borderBottom:'1px solid '+T.hair}},
      dot?h('span',{style:{width:8,height:8,borderRadius:4,background:dot,flexShrink:0}}):null,
      h('span',{style:{flex:1,fontSize:15.5,fontWeight:on?650:400}},label),
      sub?h('span',{style:{fontSize:12.5,color:T.accent,fontWeight:700}},sub):null,
      on?h('span',{style:{display:'flex',color:T.accent}},Icons.check(18)):h('span',{style:{width:18}}));
    const srcLabel=(SRC_DEF.find(x=>x[0]===srcK)||[0,''])[1];
    const dayNew=d=>earlierPosts(d).filter(p=>p.isNew&&inSrc(p.it)).length;
    const filterEl=filterOpen?h(Sheet,{portal:true,T,onClose:()=>setFilterOpen(false),title:srcLabel+' · Past days',z:80},
      fRow('Today',srcNew(srcK)?srcNew(srcK)+' new':null,!dayObj,()=>{setPday(null);setFilterOpen(false)},null,'today'),
      catchDays.map(d=>{const n=dayNew(d);return fRow(d.label,n?n+' new':null,!!dayObj&&dayObj.key===d.key,()=>{setPday(d.key);setFilterOpen(false)},null,d.key)}),
      h('div',{style:{height:'calc(10px + env(safe-area-inset-bottom))'}})):null;
    /* YouTube playlist: tick videos (this source, group and day; oldest first, the order they play in),
       then one watch_videos link makes YouTube build an unnamed playlist you can save there */
    const ytCands=srcK==='youtube'?posts.filter(p=>ytIdOf(p.e.url)).slice().sort((a,b)=>(a.e.publishedMs||0)-(b.e.publishedMs||0)):[];
    const ytPlEl=ytPl?(()=>{
      const sel=new Set(ytPl.sel);const n=sel.size;
      const setSel=urls=>setYtPl({sel:urls,link:''});
      const flip=u=>setYtPl(pr=>{if(!pr)return pr;if(pr.sel.includes(u))return{sel:pr.sel.filter(x=>x!==u),link:''};
        if(pr.sel.length>=YT_PL_MAX){toastFn('YouTube playlists made this way hold up to '+YT_PL_MAX+' videos');return pr}return{sel:pr.sel.concat([u]),link:''}});
      const make=()=>{const ids=ytCands.filter(p=>sel.has(p.e.url)).map(p=>ytIdOf(p.e.url));if(!ids.length)return;
        setYtPl({sel:ytPl.sel,link:'https://www.youtube.com/watch_videos?video_ids='+ids.join(',')})};
      const qchip=(label,fn,on)=>h('button',{key:label,onClick:fn,className:'act95',style:{padding:'6px 12px',borderRadius:skR(15),fontSize:13,fontWeight:600,border:'1px solid '+(on?T.accent:T.hair),color:on?T.accent:T.fg,background:'transparent'}},label);
      const unw=ytCands.filter(p=>!seenMap[p.e.url]).slice(0,YT_PL_MAX).map(p=>p.e.url);
      const allU=ytCands.slice(0,YT_PL_MAX).map(p=>p.e.url);
      const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
      return h(Sheet,{portal:true,T,onClose:()=>setYtPl(null),title:'YouTube playlist',z:82,maxH:'90%'},
        h('div',{style:{padding:'0 18px 10px',fontSize:13,color:T.sub,lineHeight:1.45}},'Tick the videos to include. They play oldest first. The link opens YouTube, where you can save the playlist to your account.'),
        h('div',{style:{display:'flex',gap:8,padding:'0 18px 10px'}},
          qchip('Unwatched',()=>setSel(unw),n>0&&same(ytPl.sel,unw)),qchip('All',()=>setSel(allU),n>0&&same(ytPl.sel,allU)),qchip('None',()=>setSel([]),n===0)),
        ytCands.map(p=>{const u=p.e.url,on=sel.has(u),vid=ytIdOf(u);
          return h('button',{key:u,onClick:()=>flip(u),role:'checkbox','aria-checked':on,className:'act98',style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'9px 18px',color:T.fg,borderTop:'1px solid '+T.hair}},
            h('span',{style:{width:22,height:22,borderRadius:skR(6),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid '+(on?T.accent:T.sub),background:on?T.accent:'transparent',color:T.onAccent}},on?Icons.check(14):null),
            h('img',{src:'https://i.ytimg.com/vi/'+vid+'/mqdefault.jpg',alt:'',loading:'lazy',style:{width:72,height:40,borderRadius:skR(6),objectFit:'cover',flexShrink:0,background:T.thumbBg}}),
            h('span',{style:{flex:1,minWidth:0}},
              h('span',{style:{display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden',fontSize:14,fontWeight:600,lineHeight:1.3}},cleanEntryTitle(p.e.title,p.it.name)||'Video'),
              h('span',{style:{display:'block',fontSize:12,color:T.sub,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},[p.it.name,p.e.publishedMs?fmtAgo(p.e.publishedMs):'',isShortEntry(p.e)?'Short':'',seenMap[u]?'watched':''].filter(Boolean).join(' · '))))}),
        h('div',{style:{position:'sticky',bottom:0,background:T.sheet,borderTop:'1px solid '+T.hair,padding:'12px 18px 4px'}},
          ytPl.link?h('div',null,
            h('div',{style:{fontSize:12,color:T.sub,marginBottom:6}},n+' video'+(n===1?'':'s')+' · your playlist link'),
            h('div',{onClick:()=>{copyText(ytPl.link);toastFn('Link copied')},style:{fontSize:12.5,color:T.fg,background:T.card,borderRadius:skR(10),padding:'9px 11px',wordBreak:'break-all',maxHeight:62,overflow:'hidden',fontFamily:'ui-monospace,Menlo,monospace'}},ytPl.link),
            h('div',{style:{display:'flex',gap:8,marginTop:10}},
              h('button',{onClick:()=>openExternalUrl(ytPl.link),className:'act95',style:{flex:1,padding:'12px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:14.5,fontWeight:650}},'Open in YouTube'),
              h('button',{onClick:()=>{copyText(ytPl.link);toastFn('Link copied')},className:'act95',style:{padding:'12px 16px',borderRadius:skR(12),background:T.card,color:T.fg,fontSize:14.5,fontWeight:600}},'Copy'),
              h('button',{onClick:()=>shareText('YouTube playlist','',ytPl.link),className:'act95',style:{padding:'12px 16px',borderRadius:skR(12),background:T.card,color:T.fg,fontSize:14.5,fontWeight:600}},'Share'))):
          h('button',{onClick:make,disabled:!n,className:'act95',style:{width:'100%',padding:'13px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:15,fontWeight:650,opacity:n?1:.4}},n?'Make playlist link · '+n+' video'+(n===1?'':'s'):'Tick at least one video')));
    })():null;
    const menuEl=todayMenu?h(Sheet,{portal:true,T,onClose:()=>setTodayMenu(false),z:80},
      h('div',{style:{padding:'4px 20px 10px',fontSize:13,color:T.sub}},curSlot.name+' · '+statusText+(nextSlot&&!refreshing?' · Next period at '+fmtClock(nextSlot.time):'')),
      srcK==='youtube'&&plN?h(ARow,{T,icon:Icons.play(21,true),label:'Play today’s videos',sub:plN+' unwatched, back to back',onClick:()=>{setTodayMenu(false);setPlaylist(playlistPosts())}}):null,
      srcK==='youtube'&&ytCands.length?h(ARow,{T,icon:Icons.playlist(21),label:'Make a YouTube playlist',sub:'Tick videos, get one link that plays them all',onClick:()=>{setTodayMenu(false);setYtPl({sel:ytCands.filter(p=>!seenMap[p.e.url]).slice(0,YT_PL_MAX).map(p=>p.e.url),link:''})}}):null,
      srcK==='youtube'&&onMakePaper&&paperPosts().length?h(ARow,{T,icon:Icons.newspaper(21),label:'Make today’s paper',sub:'A newspaper from today’s videos',onClick:()=>{setTodayMenu(false);onMakePaper(paperPosts())}}):null,
      h(ARow,{T,icon:Icons.refresh(21),label:refreshing?'Refreshing…':'Refresh now',sub:'Fetch the latest from every source',onClick:()=>{setTodayMenu(false);manualRefresh()}}),
      h(ARow,{T,icon:Icons.calendar(21),label:'Routine window · '+curSlot.name,sub:'Morning, afternoon, night',onClick:()=>{setTodayMenu(false);setSlotSheet(true)}}),
      h(ARow,{T,icon:Icons.pencil(21),label:'Manage sources & groups',sub:'Add, edit, group and reorder',onClick:()=>{setTodayMenu(false);setView('manage')}}),
      ((failN||proxyDown)&&!snapAt)||unsyncN?h(ARow,{T,icon:Icons.bolt(21),label:unsyncN?'Send '+unsyncN+' source'+(unsyncN===1?'':'s')+' to your feed server':'Fix updates for good',sub:unsyncN?'They don’t update reliably until the server has them':'Set up server refresh (2 taps)',onClick:()=>{setTodayMenu(false);setupServerRefresh(brief,toastFn)}}):null):null;
    /* sheets from this screen render on <body> so they open above the full-screen video layer */
    const autoEl=autoSheet?h(AutoPaperSheet,{T,brief,onBrief,toastFn,onClose:()=>setAutoSheet(false)}):null;
    /* Feed / Reels: everything that used to sit on top, in one bottom sheet */
    const ctlEl=ctlOpen&&!legacy?(()=>{
      const gNew=f=>todayAll.filter(p=>p.isNew&&srcOf(p.it)===srcK&&f(p.it)).length;
      const gs=allMode?[]:groupsFor(srcPlat).map(g=>({id:g.id,name:g.name,color:groupColor(g.id),n:gNew(it=>it.groupId===g.id)}));
      if(!allMode&&gs.length&&visAll.some(it=>srcOf(it)===srcK&&!inOwnGroup(it)))gs.push({id:'_other',name:'Not in a group',color:T.sub,n:gNew(it=>!inOwnGroup(it))});
      const close=fn=>()=>{setCtlOpen(false);fn()};
      return h(RTX.ControlSheet,{T,title:rtab==='reels'?'Show in Reels':'Show in Feed',onClose:()=>setCtlOpen(false),
        apps:(presentSrcs.length>1?[{k:'all',l:'All',n:srcNew('all')}]:[]).concat(presentSrcs.map(([k,l])=>({k,l:k==='x'?'X':l,n:srcNew(k)}))),appK:srcK,onApp:k=>{pickApp(k);setFGrp('all');setTodayAcct(null)},
        groups:gs,grpK:grp,onGroup:setFGrp,
        slots,slotK:sel,activeSlotId:win.activeSlotId,onSlot:setSel,onEditSlots:close(()=>setSlotSheet(true)),
        days:catchDays.map(d=>({key:d.key,label:d.label,n:dayNew(d)})),dayK:dayObj?dayObj.key:null,onDay:setPday,todayN:srcNew(srcK),
        status:curSlot.name+' · '+statusText+(nextSlot&&!refreshing?' · Next: '+nextSlot.name+' '+fmtClock(nextSlot.time):''),statusBad:bad,
        refreshing,onRefresh:manualRefresh,onFix:(bad&&!snapAt)||unsyncN?close(()=>setupServerRefresh(brief,toastFn)):null,
        actions:[
          srcK==='youtube'&&plN?{icon:Icons.play(19,true),label:'Play today’s videos',sub:plN+' unwatched, back to back',onClick:close(()=>setPlaylist(playlistPosts()))}:null,
          srcK==='youtube'&&ytCands.length?{icon:Icons.playlist(19),label:'Make a YouTube playlist',sub:'Tick videos, get one link',onClick:close(()=>setYtPl({sel:ytCands.filter(p=>!seenMap[p.e.url]).slice(0,YT_PL_MAX).map(p=>p.e.url),link:''}))}:null,
          srcK==='youtube'&&onMakePaper&&paperPosts().length?{icon:Icons.newspaper(19),label:'Make today’s paper',sub:'A newspaper from today’s videos',onClick:close(()=>onMakePaper(paperPosts()))}:null,
          {icon:Icons.pencil(19),label:'Accounts',sub:'Add, import, mute, group or remove',onClick:close(()=>setRtab('accounts'))}]});
    })():null;
    return h(Fragment,null,
      deckBack,
      searchReelsEl,
      autoEl?ReactDOM.createPortal(autoEl,document.body):null,
      playlistEl,
      ReactDOM.createPortal(layer,document.body),
      ctlEl,
      slotSheet?ReactDOM.createPortal(slotSheetEl(),document.body):null,
      filterEl?ReactDOM.createPortal(filterEl,document.body):null,
      menuEl?ReactDOM.createPortal(menuEl,document.body):null,
      ytPlEl?ReactDOM.createPortal(ytPlEl,document.body):null);
  }
  const editOf=it=>it.platform?{id:it.id,groupId:it.groupId,kind:'social',platform:it.platform,name:it.name,url:it.socialHandle||it.url,bridge:SOCIAL[it.platform]&&!SOCIAL[it.platform].feed?it.feedUrl||'':''}:{id:it.id,groupId:it.groupId,kind:it.kind,name:it.name,url:it.url,channelId:it.channelId};
  const deckMg=!!(S&&S.feedDeckMode&&deckPeek&&rtab==='accounts'); // Manage opened from FeedDeck's floating bar
  const accountsEl=RTX&&rtab==='accounts'?(searchResultsEl(8,'calc(90px + env(safe-area-inset-bottom))',true)||(deckMg&&mgTab==='groups'&&RTX.GroupsManage?h(RTX.GroupsManage,{T,S,brief,groups,items,onBrief,onSetting,toastFn}):null)||h(RTX.AccountsView,{T,S,brief,items,groups,feeds,query:'',onBrief,onSetting,toastFn,bulkReq,
    onAdd:(p,f)=>{if(f){saveItem(f);return}setEdit({groupId:null,kind:p==='youtube'?'youtube':p==='telegram'?'telegram':'social',platform:p==='youtube'||p==='telegram'?undefined:p,name:'',url:''})},
    onEdit:it=>setEdit(editOf(it)),onMove:it=>setMoveIt(it),onOpen:it=>open(it),
    onDelete:ids=>onBrief(b=>{const fd=Object.assign({},b.feeds);ids.forEach(id=>delete fd[id]);return{...b,items:b.items.filter(x=>!ids.includes(x.id)),feeds:fd}}),
    onConnect:it=>{if(window.openFeedConnect)window.openFeedConnect([it.id],it.id);else toastFn('Open Settings → Social RSS feed to add a backup link')},
    onAutoFeed:autoFeed})):null;
  return h('div',null,
    searchReelsEl,
    deckBack,
    playlistEl,
    shorts&&shorts.max?shortsEl(shorts.gid):null,
    RTX?h('div',{style:{background:T.bgIn,paddingTop:2}},
      deckMg?h(RTX.RoutineTabBar,{T,tabs:[['accounts','Accounts'],['groups','Groups']],active:mgTab,onTab:setMgTab,onSearch:mgTab==='accounts'?toggleSearch:null,searchOn:searchOpen,even:true}):
      h(RTX.RoutineTabBar,{T,tabs:rtTabs,active:rtab,onTab:setRtab,onSearch:toggleSearch,searchOn:searchOpen,even:true}),
      rtab==='accounts'&&searchOpen?h(RTX.RoutineSearch,{T,value:query,onChange:setQuery,placeholder:'Search all of My Routine'}):null):null,
    accountsEl?h('div',{key:'rt-accounts',className:tabDir?'rt-tab'+tabDir:''},accountsEl):h(Fragment,null,
    /* collapsed: one › pill with the period and the new count; tap it and the header springs back */
    h('div',{style:{overflow:'hidden',maxHeight:hdrMin?64:0,transition:'max-height 460ms cubic-bezier(.22,1,.36,1)'}},
      h('button',{onClick:()=>setHdrMin(false),'aria-label':'Show the header',tabIndex:hdrMin?0:-1,className:'act95',
        style:{display:'inline-flex',alignItems:'center',gap:8,margin:'8px 0 6px 14px',height:38,padding:'0 14px 0 10px',borderRadius:skR(19),background:T.card,color:T.fg,fontSize:13.5,fontWeight:650,
          boxShadow:'0 4px 14px rgba(0,0,0,.12)',transform:hdrMin?'translateX(0)':'translateX(-120%)',opacity:hdrMin?1:0,transition:'transform 520ms cubic-bezier(.22,1.25,.36,1), opacity 280ms ease'}},
        h('span',{style:{display:'flex',color:T.accent}},Icons.chevR(17)),curSlot.name,
        newCount>0?h('span',{style:{fontSize:11.5,fontWeight:800,color:T.onAccent,background:T.accent,borderRadius:skR(9),padding:'1px 7px'}},newCount>99?'99+':newCount):null)),
    h('div',{style:{overflow:'hidden',maxHeight:hdrMin?0:640,opacity:hdrMin?0:1,transform:hdrMin?'translateX(-104%)':'none',
      transition:'max-height 480ms cubic-bezier(.22,1,.36,1), transform 520ms cubic-bezier(.22,1.25,.36,1), opacity 280ms ease'}},
    h('div',{style:{display:'flex',alignItems:'center',gap:3,padding:'8px 8px 4px 8px'}},
      h('button',{onClick:()=>setHdrMin(true),'aria-label':'Hide the header',className:'act90',style:{width:28,height:28,borderRadius:skR(14),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',color:T.meta,background:T.card}},Icons.back(14)),
      /* The period is a labelled pill (the screen shows "now" unless you pick another); the view switch sits beside it */
      h('button',{onClick:()=>setSlotSheet(true),className:'act98','aria-label':'Routine windows',
        style:{flexShrink:0,display:'flex',alignItems:'center',gap:6,height:36,padding:'0 11px',borderRadius:skR(18),background:sel?hexA(T.accent,.16):T.card,color:sel?T.accent:T.fg,fontSize:13.5,fontWeight:600}},
        curSlot.name,
        win.sel===win.activeSlotId?h('span',{'aria-label':'now',title:'Current period',style:{width:7,height:7,borderRadius:4,background:T.accent,flexShrink:0}}):h('span',{style:{fontSize:10.5,fontWeight:600,color:T.sub}},fmtClock(curSlot.time))),
      h('span',{style:{width:2,flexShrink:0}}),viewSwitch(false),
      h('div',{style:{flex:1}}),
      RTX?null:iconBtn(Icons.search(18),toggleSearch,'Search',{active:searchOpen,size:32}),
      iconBtn(aiBusy?h(Spinner,{T,size:16}):Icons.ai(18),runDigest,'Summarize what’s new',{badge:newCount>0?(newCount>99?'99+':String(newCount)):'',disabled:aiBusy,size:32}),
      iconBtn(Icons.dots(19),()=>setMoreOpen(true),'More',{size:32})),
    appRowM,
    ((total||briefLog.length||kept.length)&&activeTab!=='catchup')?groupRowM:null,
    (total||briefLog.length||kept.length)?refreshBar:null),
    fixRow,
    searchRow,
    /* Rail and content sit side by side: the rail scrolls (and sticks) on its
       own, the pane beside it holds whichever tab is selected. With nothing
       set up at all there is no rail to show — just the empty state. */
    (total||briefLog.length||kept.length)
      ?h('div',Object.assign({},swipeH,{style:{display:'flex',alignItems:'flex-start',gap:9,padding:'2px 12px 0'}}),
        h('div',{style:{flex:1,minWidth:0}},
          activeTab!=='catchup'&&win.future?h('div',{style:{fontSize:13,color:T.sub,padding:'10px 2px',lineHeight:1.5}},'This routine begins at '+fmtClock(curSlot.time)+'. New content since your last check will appear here then.'):null,
          activeTab==='catchup'?catchupView()
            :total?subsView()
            :h('div',{style:{fontSize:13.5,color:T.sub,padding:'16px 2px',lineHeight:1.5}},'No channels or sites yet — tap + Group to start one, then add sources to it.'),
          h('div',{style:{height:'calc('+(mSel?170:96)+'px + '+SAFE_B+')'}}))) // clears the floating + button (and the Select bar)
      :h('div',{style:{padding:'2px 14px 0'}},
        h(EmptyState,{T,icon:Icons.sun(40),title:'My Routine',sub:'Group the social apps, websites and YouTube channels you go through each day, then check them off.'}),
        h('div',{style:{height:'calc(24px + '+SAFE_B+')'}}))),

    moreOpen?h(Sheet,{portal:true,T,title:'My Routine',onClose:()=>setMoreOpen(false)},
      h('div',{style:{paddingBottom:'calc(10px + '+SAFE_B+')'}},
        h(ARow,{T,icon:Icons.folder(20),label:'Manage groups',sub:groups.length+' group'+(groups.length===1?'':'s')+' · '+items.length+' source'+(items.length===1?'':'s'),onClick:moreAct(()=>setManage(true))}),
        h(ARow,{T,icon:Icons.bell(20,remindOn),label:'Routine reminders',sub:remindOn?'On — nudged at each routine time':'Off',onClick:moreAct(toggleRemind),active:remindOn}),
        h(ARow,{T,icon:Icons.chart(20),label:'Streak & stats',sub:streak.current?streak.current+'-day streak':'Clear a routine window to start a streak',onClick:moreAct(()=>setStatsOpen(true))}),
        onAskClaude?h(ARow,{T,icon:Icons.send(20),label:'Ask Claude about my routine',onClick:moreAct(onAskClaude)}):null,
        h(ARow,{T,icon:Icons.refresh(20),label:'Server refresh',sub:snapAt?'GitHub copy updated '+timeAgo(snapAt):'Not set up — fetch sources from GitHub’s servers',onClick:moreAct(()=>setupServerRefresh(brief,toastFn))}))):null,

    statsOpen?h(Sheet,{portal:true,T,title:'Your routine stats',onClose:()=>setStatsOpen(false)},(()=>{
      const set=new Set(streakDays);
      const days=[];for(let i=34;i>=0;i--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);days.push({k:ymd(d),done:set.has(ymd(d))})}
      const last7=days.slice(-7).filter(d=>d.done).length;
      const stat=(big,lbl,accent)=>h('div',{style:{flex:1,textAlign:'center',padding:'14px 4px',background:T.card,borderRadius:skR(14)}},
        h('div',{style:{fontSize:23,fontWeight:800,color:accent||T.fg,display:'flex',alignItems:'center',justifyContent:'center',gap:3}},big),
        h('div',{style:{fontSize:10.5,fontWeight:700,color:T.sub,marginTop:3,textTransform:'uppercase',letterSpacing:'.05em'}},lbl));
      return h('div',{style:{padding:'0 18px calc(20px + '+SAFE_B+')'}},
        h('div',{style:{display:'flex',gap:10,marginBottom:20}},
          stat(h(Fragment,null,h('span',{style:{display:'flex',color:'#e8801f'}},Icons.flame(19)),String(streak.current)),'Current','#e8801f'),
          stat(String(streak.best),'Best'),
          stat(last7+'/7','This week',T.accent)),
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:10}},'Last 5 weeks'),
        h('div',{style:{display:'flex',flexWrap:'wrap',gap:5}},days.map(d=>h('div',{key:d.k,title:d.k,style:{width:'calc((100% - 30px)/7)',aspectRatio:'1',borderRadius:skR(6),background:d.done?T.accent:T.card,border:'1px solid '+T.hair}}))),
        h('div',{style:{fontSize:12.5,color:T.sub,marginTop:16,lineHeight:1.55}},'A square fills in each day you clear a whole routine window. Keep the streak alive! 🔥'));
    })()):null,

    digest?h(Sheet,{portal:true,T,title:'What’s new',onClose:()=>setDigest(null)},
      h('div',{style:{padding:'0 20px calc(18px + '+SAFE_B+')'}},
        digest.err?h('div',{style:{color:T.danger,fontSize:14,lineHeight:1.5}},digest.err)
          :h(Fragment,null,
            h('div',{style:{fontSize:11.5,color:T.sub,marginBottom:10}},'Summarized by '+aiModelLabel(S)),
            h('div',{style:{fontSize:15,color:T.fg,lineHeight:1.62,whiteSpace:'pre-wrap'}},digest.text),
            h('div',{style:{display:'flex',gap:8,marginTop:18}},
              h('button',{onClick:()=>{copyText(digest.text);toastFn('Copied')},className:'act95',style:{flex:1,padding:'12px',borderRadius:skR(11),background:T.card,color:T.fg,fontSize:14,fontWeight:600}},'Copy'),
              h('button',{onClick:()=>setDigest(null),className:'act95',style:{flex:1,padding:'12px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:14,fontWeight:600}},'Done'))))):null,

    manage?h(Sheet,{portal:true,T,title:'Groups',maxH:'90%',onClose:()=>setManage(false)},
      h('div',{style:{padding:'0 16px calc(18px + '+SAFE_B+')'}},
        h('div',{style:{fontSize:12.5,color:T.sub,margin:'2px 2px 12px',lineHeight:1.45}},'Groups are the tabs down the left of the routine screen. Reorder them here to change the order they appear in.'),
        mGroups.map((g,idx)=>h('div',{key:g.id,style:{display:'flex',alignItems:'center',gap:6,padding:'9px 10px',marginBottom:8,borderRadius:skR(11),background:T.card,border:'1px solid '+T.hair,borderLeft:'4px solid '+groupColor(g.id)}},
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:14.5,fontWeight:600,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},gLabel(g)),
            h('div',{style:{fontSize:11.5,color:T.sub}},(n=>n+' source'+(n===1?'':'s'))(vis.filter(i=>i.groupId===g.id).length))),
          h('button',{onClick:()=>moveGroup(g.id,-1,mGroups),disabled:idx===0,className:'act90','aria-label':'Move up',style:{display:'flex',color:T.sub,padding:5,opacity:idx===0?.3:1,transform:'rotate(-90deg)'}},Icons.chevR(16)),
          h('button',{onClick:()=>moveGroup(g.id,1,mGroups),disabled:idx===mGroups.length-1,className:'act90','aria-label':'Move down',style:{display:'flex',color:T.sub,padding:5,opacity:idx===mGroups.length-1?.3:1,transform:'rotate(90deg)'}},Icons.chevR(16)),
          h('button',{onClick:()=>{setGName(g.name);setGrp({rename:g.id})},className:'act90','aria-label':'Rename group',style:{display:'flex',color:T.sub,padding:5}},Icons.pencil(16)),
          h('button',{onClick:()=>{if(activeTab===g.id)setTabP('all');onBrief(b=>({...b,items:b.items.map(i=>i.groupId===g.id?{...i,groupId:null}:i),groups:b.groups.filter(x=>x.id!==g.id)}))},className:'act90','aria-label':'Delete group',style:{display:'flex',color:T.danger,padding:5}},Icons.trash(16)))),
        mGroups.length?null:h('div',{style:{fontSize:13.5,color:T.sub,padding:'6px 2px 12px',lineHeight:1.5}},mPlat?'No '+platLabel(mPlat)+' groups yet. Create one, then move accounts into it.':'No groups yet. Create one, then move channels and sites into it.'),
        h('button',{onClick:()=>{setManage(false);setGName('');setGrp({})},className:'act98',style:{display:'flex',alignItems:'center',gap:8,marginTop:4,padding:'11px 14px',borderRadius:skR(11),border:'1px dashed '+T.hair,color:T.fg,fontSize:14,fontWeight:500}},Icons.plus(18),'New group'),
        h('div',{style:{fontSize:12,color:T.sub,marginTop:14,lineHeight:1.5}},'Deleting a group keeps its channels — they move to "Other".'))):null,

    selBar,
    mDelAsk&&mSel&&mSel.length?h(Sheet,{portal:true,T,title:'Delete '+mSel.length+' source'+(mSel.length===1?'':'s')+'?',onClose:()=>setMDelAsk(false)},
      h('div',{style:{padding:'2px 20px 18px'}},
        h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5,marginBottom:14}},mSel.map(id=>(items.find(x=>x.id===id)||{}).name).filter(Boolean).slice(0,6).join(', ')+(mSel.length>6?' and '+(mSel.length-6)+' more':'')+'. Their saved posts go too.'),
        h('button',{onClick:()=>{const ids=mSel;onBrief(b=>{const fd=Object.assign({},b.feeds);ids.forEach(id=>delete fd[id]);return{...b,items:b.items.filter(x=>!ids.includes(x.id)),feeds:fd}});setMDelAsk(false);setMSel(null);toastFn('Deleted '+ids.length)},className:'act96',
          style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.danger,color:'#fff',fontSize:15,fontWeight:650}},'Delete'))):null,
    slotSheet?slotSheetEl():null,

    act?h(Sheet,{portal:true,T,onClose:()=>setAct(null)},
      h('div',{style:{padding:'6px 20px 12px',borderBottom:'1px solid '+T.hair,fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},act.name),
      h(ARow,{T,icon:Icons.external(21),label:act.kind==='youtube'?'Open channel':'Open',onClick:()=>{const it=act;setAct(null);open(it)}}),
      hasFeed(act)&&feeds[act.id]&&feeds[act.id].entries&&feeds[act.id].entries[0]?h(ARow,{T,icon:Icons.play(21,true),label:'Open latest',onClick:()=>{const e=feeds[act.id].entries[0];setAct(null);openEntry(e)}}):null,
      h(ARow,{T,icon:Icons.checkCircle(21,doneIds.includes(act.id)),label:doneIds.includes(act.id)?'Mark not done':'Mark done',onClick:()=>{toggle(act.id);setAct(null)}}),
      h(ARow,{T,icon:Icons.pencil(21),label:'Edit',onClick:()=>{const it=act;setAct(null);setEdit(it.platform?{id:it.id,groupId:it.groupId,kind:'social',platform:it.platform,name:it.name,url:it.socialHandle||it.url,bridge:SOCIAL[it.platform]&&!SOCIAL[it.platform].feed?it.feedUrl||'':''}:{id:it.id,groupId:it.groupId,kind:it.kind,name:it.name,url:it.url,channelId:it.channelId})}}),
      h(ARow,{T,icon:Icons.folder(21),label:'Move to group…',onClick:()=>{const it=act;setAct(null);setMoveIt(it)}}),
      h(ARow,{T,icon:Icons.bell(21,false),label:'Unsubscribe',sub:'Hide its updates; it stays in its group, dimmed',onClick:()=>{const id=act.id;setAct(null);onBrief(b=>({...b,items:b.items.map(x=>x.id===id?{...x,muted:true}:x)}));toastFn('Unsubscribed · subscribe again from its name or in Accounts')}}),
      h(ARow,{T,icon:Icons.calendar(21),label:'Snooze 1 hour',onClick:()=>{snooze(act.id,3600000);setAct(null)}}),
      h(ARow,{T,icon:Icons.moon(21),label:'Snooze until tomorrow',onClick:()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+1);snooze(act.id,Math.max(60000,d.getTime()-Date.now()));setAct(null)}}),
      h(ARow,{T,icon:Icons.trash(21),label:'Delete',danger:true,onClick:()=>{removeItem(act.id);setAct(null)}})):null,

    moveIt?h(Sheet,{portal:true,T,title:'Move to group',onClose:()=>setMoveIt(null)},
      h(ARow,{T,icon:Icons.x(21),label:'No group (Other)',onClick:()=>{setItemGroup(moveIt.id,null);setMoveIt(null)}}),
      groupsFor(platOfItem(moveIt)).map(g=>h(ARow,{key:g.id,T,icon:Icons.folder(21),label:g.name,onClick:()=>{setItemGroup(moveIt.id,g.id);setMoveIt(null)}})),
      groupsFor(platOfItem(moveIt)).length?null:h('div',{style:{padding:'14px 20px',color:T.sub,fontSize:13.5}},'No groups yet — create one with + Group at the bottom of the rail.')):null,

    grp?h(Sheet,{portal:true,T,title:grp.rename?'Rename group':'New group',onClose:()=>setGrp(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('input',{value:gName,autoFocus:true,onChange:e=>setGName(e.target.value),placeholder:'Group name (e.g. Social, Markets)',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:12}}),
        h('button',{onClick:()=>{const nm=gName.trim()||'Group';
          if(grp.rename)onBrief(b=>({...b,groups:b.groups.map(g=>g.id===grp.rename?{...g,name:nm}:g)}));
          else{const ng=mPlat?{id:uid(),name:nm,platform:mPlat}:{id:uid(),name:nm};onBrief(b=>({...b,groups:b.groups.concat([ng])}));setTabP(ng.id)}
          setGrp(null)},className:'act96',style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600}},grp.rename?'Rename':'Create'))):null,

    editSheetEl);
}

function NotesList({T,articles,onOpenArticle,onOpenHighlight}){
  const items=[];
  for(const a of articles)for(const hl of a.highlights)items.push({a,hl});
  items.sort((x,y)=>(y.hl.createdAt||0)-(x.hl.createdAt||0));
  if(!items.length)return h(EmptyState,{T,icon:Icons.notes(40),title:'No highlights yet',sub:'Select text inside any article to highlight it or attach a note. Everything you mark shows up here.'});
  return h('div',null,items.map(({a,hl})=>
    h('div',{key:hl.id,style:{padding:'16px 16px 14px',borderBottom:'1px solid '+T.hair}},
      h('div',{onClick:()=>onOpenArticle(a.id),style:{cursor:'pointer'}},
        h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:15.5,lineHeight:1.55,padding:'10px 14px',borderLeft:'3px solid #e8c547',background:T.card,borderRadius:'0 10px 10px 0',color:T.fg}},hl.text),
        hl.note?h('div',{style:{fontSize:14,color:T.meta,fontStyle:'italic',marginTop:8,display:'flex',gap:7,alignItems:'flex-start'}},
          h('span',{style:{display:'flex',marginTop:2,flexShrink:0}},Icons.note(15)),hl.note):null),
      h('div',{style:{display:'flex',alignItems:'center',marginTop:8}},
        h('div',{onClick:()=>onOpenArticle(a.id),style:{flex:1,fontSize:12,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',cursor:'pointer'}},a.title+(hl.src==='transcript'?' · transcript'+(hl.lang?' ('+hl.lang+')':''):'')+(hl.createdAt?' · '+fmtDate(hl.createdAt):'')),
        h('button',{onClick:()=>onOpenHighlight(a.id,hl.id),className:'act90',style:{color:T.sub,padding:'4px 6px'}},Icons.dots(18))))));
}

function TagsList({T,articles,onPick}){
  const counts={};
  for(const a of articles)for(const t of a.tags)counts[t]=(counts[t]||0)+1;
  const tags=Object.keys(counts).sort();
  if(!tags.length)return h(EmptyState,{T,icon:Icons.tag(40),title:'No tags yet',sub:'Long-press any article and choose "Edit tags" to organize your reading with tags.'});
  return h('div',null,tags.map(t=>
    h('button',{key:t,onClick:()=>onPick(t),className:'act98 trc',style:{display:'flex',alignItems:'center',gap:16,width:'100%',padding:'16px 18px',textAlign:'left',color:T.fg,borderBottom:'1px solid '+T.hair}},
      h('span',{style:{display:'flex',color:T.meta}},Icons.tag(20)),
      h('span',{style:{flex:1,fontSize:16}},'#'+t),
      h('span',{style:{fontSize:13,color:T.sub}},String(counts[t])),
      h('span',{style:{display:'flex',color:T.sub}},Icons.chevR(16)))));
}

/* ============================== content editors ============================== */
function EditBlockRow({T,html,removed,onToggle,onLongPress}){
  const lp=useLongPress(onLongPress);
  return h('div',{onClick:()=>{if(!lp.firedRef.current.fired)onToggle()},
    onTouchStart:lp.onTouchStart,onTouchMove:lp.onTouchMove,onTouchEnd:lp.onTouchEnd,
    onMouseDown:lp.onMouseDown,onMouseUp:lp.onMouseUp,onMouseLeave:lp.onMouseLeave,
    onContextMenu:e=>{e.preventDefault();onLongPress()},
    style:{display:'flex',gap:10,alignItems:'flex-start',borderRadius:skR(10),padding:'10px 12px',marginBottom:8,cursor:'pointer',border:'1.5px solid '+(removed?T.danger:T.hair),opacity:removed?0.45:1,background:removed?'transparent':T.card}},
    h('span',{style:{width:22,height:22,borderRadius:skR(6),flexShrink:0,marginTop:1,border:'2px solid '+(removed?T.danger:T.sub),background:removed?T.danger:'transparent',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff'}},removed?Icons.check(14):null),
    h('div',{className:'rc',style:{fontFamily:"'Lora',Georgia,serif",fontSize:14,lineHeight:1.5,color:T.fg,'--accent':T.accent,'--hl':T.hl,'--hair':T.hair,'--card':T.card,'--meta':T.meta,pointerEvents:'none',maxHeight:170,overflow:'hidden',flex:1,minWidth:0},dangerouslySetInnerHTML:{__html:html}}));
}
function EditBlocksSheet({T,article,onSave,onClose}){
  const blocks=useMemo(()=>{
    const d=document.createElement('div');d.innerHTML=article.html;
    return Array.from(d.children).map(c=>c.outerHTML);
  },[article.id]);
  const [removed,setRemoved]=useState({});
  const [rangeMenu,setRangeMenu]=useState(null); // index of the long-pressed block, or null
  const count=Object.keys(removed).filter(k=>removed[k]).length;
  const toggle=i=>setRemoved(r=>({...r,[i]:!r[i]}));
  const removeRange=(from,to)=>{ // inclusive
    setRemoved(r=>{
      const n={...r};
      for(let j=from;j<=to;j++)n[j]=true;
      return n;
    });
    setRangeMenu(null);
  };
  const canSave=count<blocks.length;
  return h(Sheet,{T,onClose,title:'Remove blocks',maxH:'94%'},
    h('div',{style:{padding:'0 20px 8px'}},
      h('div',{style:{fontSize:12.5,color:T.meta,lineHeight:1.5}},'Tap the parts you want to remove, or long-press a block to clear everything above or below it, then tap Save.')),
    h('div',{style:{padding:'0 14px calc(76px + '+SAFE_B+')'}}, // bottom padding keeps the last block clear of the floating Save button
      blocks.map((b,i)=>h(EditBlockRow,{key:i,T,html:b,removed:!!removed[i],onToggle:()=>toggle(i),onLongPress:()=>setRangeMenu(i)}))),
    h('button',{onClick:()=>onSave(blocks.filter((_,i)=>!removed[i]).join('\n')),disabled:!canSave,className:'act90 trt',
      'aria-label':count?('Save — remove '+count+' block'+(count>1?'s':'')):'Save',
      style:{position:'fixed',right:18,bottom:'calc(18px + '+SAFE_B+')',width:58,height:58,borderRadius:'50%',background:T.fg,color:T.bg,display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 6px 22px rgba(0,0,0,.32)',opacity:canSave?1:0.4}},
      Icons.download(24),
      count?h('span',{style:{position:'absolute',top:-3,right:-3,minWidth:20,height:20,padding:'0 5px',borderRadius:skR(10),background:T.danger,color:'#fff',fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center'}},count):null),
    rangeMenu!==null?h(Sheet,{T,onClose:()=>setRangeMenu(null),title:'Block '+(rangeMenu+1)+' of '+blocks.length,z:95},
      h(ARow,{T,icon:h('span',{style:{display:'flex',transform:'rotate(-90deg)'}},Icons.chevR(20)),label:'Remove everything above',sub:'Clears the top through this block',onClick:()=>removeRange(0,rangeMenu)}),
      h(ARow,{T,icon:h('span',{style:{display:'flex',transform:'rotate(90deg)'}},Icons.chevR(20)),label:'Remove everything below',sub:'Clears this block through the end',onClick:()=>removeRange(rangeMenu,blocks.length-1)})):null);
}

function EditTextSheet({T,article,onSave,onClose}){
  const [title,setTitle]=useState(article.title);
  const [md,setMd]=useState(()=>htmlToMd(article.html));
  return h(Sheet,{T,onClose,title:'Edit text',maxH:'94%'},
    h('div',{style:{padding:'0 20px'}},
      h('input',{value:title,onChange:e=>setTitle(e.target.value),placeholder:'Title',
        style:{width:'100%',padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:16,fontWeight:600,fontFamily:"'Lora',Georgia,serif"}}),
      h('textarea',{value:md,onChange:e=>setMd(e.target.value),rows:14,spellCheck:false,
        style:{width:'100%',marginTop:10,padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14.5,lineHeight:1.55,resize:'vertical',fontFamily:"'Lora',Georgia,serif",minHeight:240}}),
      h('div',{style:{fontSize:11.5,color:T.sub,marginTop:8,lineHeight:1.5}},'Formatting: **bold** · *italic* · # heading · - list · > quote · ![](image-url) · blank line = new paragraph')),
    h(PrimaryBtn,{T,label:'Save',disabled:!md.trim(),onClick:()=>onSave(title.trim()||article.title,mdToHtml(md))}));
}

/* ============================== video transcript ============================== */
/* Translation uses whichever online AI has a key: the chosen provider first,
   else Gemini, else OpenRouter. The Claude-app provider has no in-app API. */
function translateEngine(S){
  if(S.aiProvider==='gemini'&&S.geminiKey)return{...S,aiProvider:'gemini'};
  if(S.aiProvider==='openrouter'&&S.aiKey)return{...S,aiProvider:'openrouter'};
  if(S.geminiKey)return{...S,aiProvider:'gemini'};
  if(S.aiKey)return{...S,aiProvider:'openrouter'};
  return null;
}
/* Free translation, no key: Google Translate's web endpoint, read straight into the app in small parts. */
const GT_CODE={Telugu:'te',Hindi:'hi',English:'en',Tamil:'ta',Kannada:'kn',Malayalam:'ml',Marathi:'mr',Bengali:'bn',Gujarati:'gu',Urdu:'ur',Arabic:'ar',
  Spanish:'es',French:'fr',German:'de',Japanese:'ja',Chinese:'zh-CN'};
async function googleTranslate(text,lang,onProg){
  const tl=GT_CODE[lang]||'en';
  const chunks=transcriptChunks(text,1500);const out=[];
  for(let i=0;i<chunks.length;i++){
    onProg&&onProg('Translating into '+lang+(chunks.length>1?' — part '+(i+1)+' of '+chunks.length:'')+'…');
    let j=null,err='';
    for(let k=0;k<2&&!j;k++){
      try{const r=await fetchWithTimeout('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl='+encodeURIComponent(tl)+'&dt=t&q='+encodeURIComponent(chunks[i]),{},20000);
        if(r.ok)j=await r.json();else err='Google Translate said '+r.status}catch(e){err=(e&&e.message)||'network error'}
      if(!j&&k===0)await sleep(1500);
    }
    if(!j||!Array.isArray(j[0]))throw new Error('Free Google translation failed ('+(err||'no reply')+')');
    out.push(j[0].map(x=>x&&x[0]||'').join('').trim());
    if(i<chunks.length-1)await sleep(250);
  }
  return out.join('\n\n');
}
/* Translate a long transcript: the AI with a key (Settings → AI) first, else — or if it fails — free Google Translate. */
async function translateLong(S,text,lang,onProg){
  const eng=translateEngine(S);
  if(eng){
    try{
      const chunks=transcriptChunks(text,eng.aiProvider==='gemini'?6000:2400);const out=[];
      for(let i=0;i<chunks.length;i++){
        onProg&&onProg('Translating into '+lang+(chunks.length>1?' — part '+(i+1)+' of '+chunks.length:'')+'…');
        out.push(await aiChat(eng,[
          {role:'system',content:'You are a professional translator. Translate the user text into '+lang+'. It is a transcript of spoken words, so use natural, everyday '+lang+' as people actually speak it'+(lang==='Telugu'||lang==='Hindi'?', in '+lang+' script; keep common English technical terms and names where speakers would':'')+'. Keep the same paragraphs and line breaks. Output ONLY the translation, no commentary.'},
          {role:'user',content:chunks[i]}],8000,m=>onProg&&onProg(m)));
        if(i<chunks.length-1)await sleep(1200);
      }
      return{text:out.join('\n\n'),via:aiModelLabel(eng)};
    }catch(e){onProg&&onProg('The AI failed — using free Google Translate…')}
  }
  return{text:await googleTranslate(text,lang,onProg),via:'Google Translate'};
}
/* Split a transcript into request-sized chunks without cutting sentences. */
function transcriptChunks(text,max){
  const paras=[];
  String(text).split(/\n{2,}/).map(p=>p.trim()).filter(Boolean).forEach(p=>{
    if(p.length<=max){paras.push(p);return}
    let cur='';
    p.split(/(?<=[.!?।])\s+|\n/).forEach(sn=>{
      if(cur&&cur.length+sn.length+1>max){paras.push(cur);cur=''}
      cur=cur?cur+(/\n$/.test(cur)?'':' ')+sn:sn;
    });
    if(cur)paras.push(cur);
  });
  return chunkParas(paras,max);
}
const wordCount=t=>(String(t||'').trim().match(/\S+/g)||[]).length;
/* Main translation pair set — the languages used most. */
const TX_MAIN_LANGS=['Telugu','Hindi','English'];
/* Guess a transcript's language from its script (Telugu / Devanagari / Latin). */
function scriptLang(t){
  const s=String(t||'').slice(0,4000);
  const te=(s.match(/[\u0C00-\u0C7F]/g)||[]).length,hi=(s.match(/[\u0900-\u097F]/g)||[]).length,la=(s.match(/[A-Za-z]/g)||[]).length;
  const top=Math.max(te,hi,la);
  if(!top)return'';
  return top===te?'Telugu':top===hi?'Hindi':'English';
}

/* The transcript window, opened from the label under "Watch on YouTube".
   A paste box saved with the video, online-AI translations kept per
   language, and every way to get a transcript: Whisper on GitHub, Gemini,
   the Claude app, or a transcription website. */
function TranscriptSheet({T,S,a,patch,update,toastFn,onClose,onMaximize,onNewspaper,back}){
  const [cameBack,setCameBack]=useState(!!back); // returned from a transcript website: Paste is the next step
  const [savedFrom]=useState(a.transcriptAt||0); // a transcript that lands while this is open shows "Saved ✓"
  const [fetching,setFetching]=useState(false);
  const vid=videoIdOf(a);
  const job=useTxJob(vid);
  const [draft,setDraft]=useState(a.transcript||'');
  const [tab,setTab]=useState(''); // '' = original, else a language name
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [ghDraft,setGhDraft]=useState('');
  const [showLangs,setShowLangs]=useState(false);
  const [moreLangs,setMoreLangs]=useState(false);
  const alive=useRef(true);
  useEffect(()=>()=>{alive.current=false},[]);
  // a Whisper job (or another device) filled the transcript while this was open
  useEffect(()=>{if((a.transcript||'')!==draft&&document.activeElement&&document.activeElement.tagName!=='TEXTAREA')setDraft(a.transcript||'')},[a.transcript]);
  const saveTimer=useRef(null);
  /* A new transcript (paste, Gemini) drops old translations; hand edits keep them. */
  const save=(text,src,edit)=>{
    const t=String(text||'');
    patch(x=>t.trim()?{transcript:t,transcriptSrc:edit?(x.transcriptSrc||'Pasted'):src,transcriptAt:Date.now(),transcriptTr:edit?(x.transcriptTr||{}):{}}:{transcript:'',transcriptSrc:'',transcriptAt:0,transcriptTr:{}});
  };
  const onEdit=t=>{setDraft(t);clearTimeout(saveTimer.current);saveTimer.current=setTimeout(()=>save(t,'',true),700)};
  useEffect(()=>()=>clearTimeout(saveTimer.current),[]);
  const trs=a.transcriptTr||{};
  const shown=tab?(trs[tab]||''):draft;
  const link='https://www.youtube.com/watch?v='+vid;

  const doPaste=async()=>{
    try{
      const t=await navigator.clipboard.readText();
      if(!t||!t.trim()){toastFn('Clipboard is empty');return}
      setTab('');setDraft(t);save(t,'Pasted');toastFn('Transcript pasted & saved');
    }catch(e){toastFn('Tap in the box, then long-press → Paste')}
  };
  /* Clear asks per language: the original and each second transcript / translation are ticked separately, nothing by default. */
  const [clearPick,setClearPick]=useState(null); // null = closed, else {_o:bool, <lang>:bool}
  const doClear=()=>{setShowLangs(false);setClearPick(v=>v?null:{})};
  const runClear=()=>{
    const pick=clearPick||{};const langs=Object.keys(pick).filter(k=>pick[k]&&k!=='_o');
    if(!pick._o&&!langs.length)return;
    clearTimeout(saveTimer.current);
    patch(x=>{const tr={...(x.transcriptTr||{})};langs.forEach(l=>{delete tr[l]});
      const o=pick._o?{transcript:'',transcriptSrc:'',transcriptAt:0}:{};
      return Object.assign(o,{transcriptTr:tr})});
    if(pick._o)setDraft('');
    if(langs.includes(tab)||(pick._o&&!tab))setTab('');
    setClearPick(null);
    toastFn('Cleared '+[pick._o?'original':null].concat(langs).filter(Boolean).join(', '));
  };
  /* one tap: captions fetched in the background; if that fails, the website opens and this sheet waits for Paste */
  const doFetch=async()=>{
    setError('');setFetching(true);setBusy('Getting the transcript…');
    try{const r=await fetchYouTubeTranscript(vid);save(r.text,r.src);if(alive.current){setTab('');setDraft(r.text)}toastFn('Transcript saved')}
    catch(e){if(alive.current){setBusy('');toastFn('Couldn’t fetch it here — opening YouTubeToTranscript. Copy it there, then come back.');doSite(TRANSCRIBE_SITES.find(x=>x.id==='yt2t'))}}
    if(alive.current){setBusy('');setFetching(false)}
  };
  const doPasteBack=async()=>{setCameBack(false);await doPaste()};
  const justSaved=(a.transcriptAt||0)>savedFrom&&String(a.transcript||'').trim().length>80;
  const doGemini=async()=>{
    if(!S.geminiKey){setError('Gemini needs a free API key — add one in Settings → AI → Google Gemini.');return}
    setError('');setBusy('Transcribing with Gemini…');
    try{
      const out=await geminiVideo(S.geminiKey,S.geminiModel||'gemini-2.5-flash',TX_GEMINI_PROMPT,link,32768,m=>alive.current&&setBusy(m));
      save(out,'Gemini'); // saved even if the window was closed meanwhile
      if(alive.current){setTab('');setDraft(out)}
      toastFn('Gemini transcript saved');
    }catch(e){if(alive.current)setError((e&&e.message)||'Gemini failed')}
    if(alive.current)setBusy('');
  };
  const txPrompt='Fetch the transcript of this video yourself and transcribe everything spoken into clean, readable text with natural paragraphs. No timestamps, speaker labels, or commentary.\n\n'+(a.title||'')+'\nSource: '+link;
  const doClaude=()=>{if(openInClaude(txPrompt,toastFn,'claude'))onClose()};
  const doDeepSeek=()=>{if(openInClaude(txPrompt.replace('Fetch the transcript of this video yourself','Search the web for the transcript of this YouTube video (turn on Search)'),toastFn,'deepseek'))onClose()};
  const doWhisper=async()=>{
    if(!S.ghToken&&!txOnMac(S)){txRequestServer(S,a,toastFn);return} // no token: a one-tap GitHub issue starts it
    setError('');setBusy('Starting '+whisperLabel(S)+'…');
    try{await txStart(S,a);toastFn('Started — it keeps running if you leave')}
    catch(e){setError((e&&e.message)||'Couldn\'t start the GitHub job')}
    setBusy('');
  };
  const doSite=site=>{
    /* iOS may reload the app while the website is open: remember this sheet so it comes back, ready to paste */
    try{localStorage.setItem(TX_RETURN_KEY,JSON.stringify({id:a.id,at:Date.now()}))}catch(e){}
    const onVis=()=>{if(document.visibilityState==='visible'){setCameBack(true);document.removeEventListener('visibilitychange',onVis)}};
    document.addEventListener('visibilitychange',onVis);
    copyText(link);
    toastFn(site.direct?'Opening '+site.name+' — copy the transcript, come back, tap Paste':'Link copied — paste it on '+site.name+', then copy the transcript back here');
    openExternalUrl(site.url(vid));
  };
  const doTranslate=async lang=>{
    setShowLangs(false);
    const src=draft.trim();
    if(!src){setError('Add a transcript first.');return}
    setError('');setBusy('Translating into '+lang+'…');
    try{
      const r=await translateLong(S,src,lang,m=>alive.current&&setBusy(m));
      patch(x=>({transcriptTr:{...(x.transcriptTr||{}),[lang]:r.text}}));
      if(alive.current)setTab(lang);
      toastFn('Translated into '+lang+' with '+r.via+' — saved');
    }catch(e){if(alive.current)setError((e&&e.message)||'Translation failed')}
    if(alive.current)setBusy('');
  };

  const sec=t=>h('div',{style:{padding:'16px 20px 6px',fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},t);
  const tool=(icon,label,onClick,dis)=>h('button',{onClick,disabled:!!dis,className:'act95',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5,color:T.meta,opacity:dis?.35:1,minWidth:52}},icon,label);
  const chip=(label,active,onClick,k)=>h('button',{key:k||label,onClick,className:'act95 trc',style:{padding:'7px 13px',borderRadius:skR(16),fontSize:13,fontWeight:600,flexShrink:0,background:active?T.fg:T.card,color:active?T.bg:T.fg}},label);
  const jobOpen=job&&(job.status==='queued'||job.status==='running');
  const mins=job?Math.max(0,Math.round((Date.now()-job.startedAt)/60000)):0;
  const has=!!draft.trim();
  const trLangs=Object.keys(trs).filter(l=>trs[l]);
  const modelName=(WHISPER_MODELS.find(m=>m[0]===S.whisperModel)||WHISPER_MODELS[2])[1];

  const box=h('div',{style:{padding:'0 20px'}},
    trLangs.length?h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',paddingBottom:10}},
      chip('Original',tab==='',()=>setTab(''),'_o'),trLangs.map(l=>chip(l,tab===l,()=>setTab(l)))):null,
    tab
      ?h('div',{className:'rc',style:{fontFamily:fontCss(S.font),fontSize:15.5,lineHeight:1.6,color:T.fg,whiteSpace:'pre-wrap',height:'34vh',overflowY:'auto',padding:'12px 14px',background:T.card,borderRadius:skR(12),userSelect:'text',WebkitUserSelect:'text'}},shown)
      :h('textarea',{value:draft,onChange:e=>onEdit(e.target.value),onBlur:()=>{clearTimeout(saveTimer.current);if(draft!==(a.transcript||''))save(draft,'',true)},
          placeholder:'Paste the transcript here. Get it from one of the options below: copy it on the website, come back, and tap Paste.',spellCheck:false,
          style:{display:'block',width:'100%',height:has?'34vh':'16vh',padding:'12px 14px',borderRadius:skR(12),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15,lineHeight:1.55,resize:'none',fontFamily:fontCss(S.font)}}),
    h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:8,fontSize:11.5,color:T.sub}},
      h('span',null,has?(wordCount(shown).toLocaleString()+' words'+(tab?' · '+tab+' translation':(a.transcriptSrc?' · '+a.transcriptSrc:''))):'Nothing saved yet'),
      has&&!tab?h('span',null,'Saved with this video'):null),
    h('div',{style:{display:'flex',justifyContent:'space-around',marginTop:12}},
      tool(expandIcon(20),'Full screen',()=>{clearTimeout(saveTimer.current);if(draft!==(a.transcript||''))save(draft,'',true);onMaximize(tab)},!has),
      tool(Icons.download(20),'Paste',doPaste),
      tool(Icons.copy(20),'Copy',()=>{copyText(shown);toastFn('Copied')},!shown.trim()),
      tool(Icons.share(20),'Share',()=>shareText(a.title+(tab?' — '+tab:'')+' — transcript',shown,a.url),!shown.trim()),
      tool(Icons.globe(20),'Translate',()=>{setClearPick(null);setShowLangs(v=>!v)},!has),
      tool(Icons.trash(20),'Clear',doClear,!has&&!trLangs.length)),
    clearPick?(()=>{
      const oLang=scriptLang(draft);
      const opts=(has?[['_o','Original'+(oLang?' · '+oLang:'')]]:[]).concat(trLangs.map(l=>[l,l]));
      const n=opts.filter(o=>clearPick[o[0]]).length;
      return h('div',{style:{marginTop:12,padding:'12px',borderRadius:skR(12),background:T.card}},
        h('div',{style:{fontSize:12.5,color:T.sub,marginBottom:8,lineHeight:1.45}},'Choose what to clear. The rest stays saved.'),
        opts.map(([k,l])=>h('label',{key:k,style:{display:'flex',alignItems:'center',gap:10,padding:'10px 2px',borderTop:'1px solid '+T.hair,fontSize:14.5,color:T.fg,cursor:'pointer'}},
          h('input',{type:'checkbox',checked:!!clearPick[k],onChange:e=>{const on=e.target.checked;setClearPick(p=>Object.assign({},p,{[k]:on}))},style:{width:18,height:18,accentColor:T.danger}}),l)),
        h('div',{style:{display:'flex',gap:8,marginTop:10}},
          h('button',{onClick:()=>setClearPick(null),className:'act95',style:{flex:1,padding:'10px 0',borderRadius:skR(11),fontSize:14,fontWeight:600,background:T.bg,color:T.fg}},'Cancel'),
          h('button',{onClick:runClear,disabled:!n,className:'act95',style:{flex:1,padding:'10px 0',borderRadius:skR(11),fontSize:14,fontWeight:650,background:T.danger,color:'#fff',opacity:n?1:.4}},n?'Clear '+n+' selected':'Clear selected')));
    })():null,
    showLangs?(()=>{
      const from=scriptLang(draft);
      const eng=translateEngine(S);
      const big=l=>h('button',{key:l,onClick:()=>doTranslate(l),className:'act95 trc',style:{flex:1,padding:'12px 0',borderRadius:skR(11),fontSize:14.5,fontWeight:600,background:T.fg,color:T.bg}},(trs[l]?'✓ ':'')+l);
      const main=TX_MAIN_LANGS.filter(l=>l!==from);
      const E=window.InstaEdition;
      return h('div',{style:{marginTop:12,padding:'12px',borderRadius:skR(12),background:T.card}},
        h('div',{style:{fontSize:12,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'0 0 8px'}},'Translate'),
        h('div',{style:{fontSize:12,color:T.sub,marginBottom:10,lineHeight:1.45}},
          (from?'Transcript is in '+from+'. ':'')+'Translated right here with '+(eng?aiModelLabel(eng)+' (free Google Translate if it fails)':'free Google Translate — no key needed')+'; each language is saved as a tab.'),
        h('div',{style:{display:'flex',gap:8}},main.map(big)),
        h('button',{onClick:()=>setMoreLangs(v=>!v),style:{marginTop:10,fontSize:12.5,color:T.accent}},moreLangs?'Fewer languages':'More languages'),
        moreLangs?h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,marginTop:8}},
          AI_LANGS.filter(l=>!TX_MAIN_LANGS.includes(l)&&l!==from).map(l=>chip(l+(trs[l]?' ✓':''),false,()=>doTranslate(l),l))):null,
        h('div',{style:{fontSize:12,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'20px 0 8px',paddingTop:14,borderTop:'1px solid '+T.hair}},'Or add your own'),
        /* your own second transcript (paste or upload); English stays the default */
        E&&E.SecondTranscriptForm?h(E.SecondTranscriptForm,{C:{fg:T.fg,bg:T.bg,card:T.bg,hair:T.hair,accent:T.accent},have:Object.keys(trs).filter(k=>String(trs[k]||'').trim()),
          onSave:(n,t)=>{patch(x=>({transcriptTr:Object.assign({},x.transcriptTr||{},{[n]:t})}));setTab(n);toastFn(n+' transcript added · it’s a tab here and 文A in the newspaper')}}):null);
    })():null);

  let jobBox=null;
  if(jobOpen)jobBox=h('div',{style:{margin:'0 20px 6px',padding:'12px 14px',borderRadius:skR(12),background:T.card,fontSize:13.5,lineHeight:1.5}},
    h('div',{style:{display:'flex',alignItems:'center',gap:10}},h(Spinner,{T,size:15}),h('span',{style:{fontWeight:600}},job.step||'Working…')),
    h('div',{style:{fontSize:12.5,color:T.sub,marginTop:5}},'Whisper '+job.model+(job.where==='mac'?' on your Mac':' on GitHub')+' · started '+(mins?mins+' min ago':'just now')+'. You can close this; the transcript fills in here when it\'s ready.'),
    h('div',{style:{display:'flex',gap:16,marginTop:6}},
      job.runUrl?h('button',{onClick:()=>openExternalUrl(job.runUrl),style:{fontSize:12.5,color:T.accent}},'View job on GitHub'):null,
      h('button',{onClick:()=>txStore.set(vid,null),style:{fontSize:12.5,color:T.sub}},'Stop tracking')));
  else if(job&&job.status==='error')jobBox=h('div',{style:{margin:'0 20px 6px',padding:'12px 14px',borderRadius:skR(12),background:T.card,fontSize:12.5,lineHeight:1.5,color:T.danger,wordBreak:'break-word'}},
    h('div',{style:{fontWeight:600,fontSize:13.5}},(job.where==='mac'?'Whisper on your Mac':'Whisper on GitHub')+' failed'),job.error,
    h('div',{style:{display:'flex',gap:16,marginTop:6}},
      job.runUrl?h('button',{onClick:()=>openExternalUrl(job.runUrl),style:{fontSize:12.5,color:T.accent}},'Open job log'):null,
      h('button',{onClick:()=>txStore.set(vid,null),style:{fontSize:12.5,color:T.sub}},'Dismiss')));

  const options=h(Fragment,null,
    sec((has?'Get it again':'Get it')+' on a website — copy, come back, Paste'),
    TRANSCRIBE_SITES.map(site=>h(ARow,{key:site.id,T,icon:Icons.external(20),label:site.name,sub:site.sub,onClick:()=>doSite(site)})),
    sec('Or transcribe it here'),
    jobBox,
    S.ghToken
      ?h(ARow,{T,icon:Icons.headphones(20),label:jobOpen?whisperLabel(S)+' — running':whisperLabel(S),sub:'Model '+modelName+(txOnMac(S)?' · free, any length · keeps going if you leave':' · YouTube often blocks GitHub\'s servers'),onClick:jobOpen?()=>toastFn('Already transcribing this video'):doWhisper})
      :h('div',{style:{padding:'10px 20px 14px',borderBottom:'1px solid '+T.hair}},
          h('div',{style:{display:'flex',alignItems:'center',gap:16}},h('span',{style:{color:T.meta,display:'flex'}},Icons.headphones(20)),
            h('div',{style:{flex:1}},h('div',{style:{fontSize:16.5}},whisperLabel(S)),
              h('div',{style:{fontSize:12.5,color:T.sub,marginTop:2,lineHeight:1.45}},(txOnMac(S)?'One-time setup: your Mac as a runner + a GitHub token with "Actions: Read and write". Steps in Settings → AI.':'One-time setup: paste a GitHub token with "Actions: Read and write". Details in Settings → AI.')))),
          h('div',{style:{display:'flex',gap:8,marginTop:10}},
            h('input',{value:ghDraft,onChange:e=>setGhDraft(e.target.value),placeholder:'github_pat_…',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
              style:{flex:1,minWidth:0,padding:'10px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:13.5,fontFamily:'ui-monospace,monospace'}}),
            h('button',{disabled:!ghDraft.trim(),onClick:()=>{update(d=>({...d,settings:{...d.settings,ghToken:ghDraft.trim()}}));setGhDraft('');toastFn('GitHub connected')},className:'act95',
              style:{padding:'0 14px',borderRadius:skR(10),background:T.fg,color:T.bg,fontSize:13.5,fontWeight:600,opacity:ghDraft.trim()?1:.4}},'Save'))),
    h(ARow,{T,icon:Icons.ai(20),label:'Gemini',sub:S.geminiKey?'Fills the box in the spoken language · keep the app open':'Needs a free Gemini key (Settings → AI)',onClick:doGemini}),
    h(ARow,{T,icon:Icons.send(20),label:'Claude app',sub:'Claude writes the transcript there; copy it back and tap Paste',onClick:doClaude}),
    h(ARow,{T,icon:Icons.send(20),label:'DeepSeek app',sub:'Prompt is copied — paste it in DeepSeek (turn on Search), then copy the transcript back and tap Paste',onClick:doDeepSeek}));

  const bigBtn=(label,sub,fn,bg,fg,pulse)=>h('button',{onClick:fn,className:'act98'+(pulse?' fc-pulse':''),style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'13px 15px',borderRadius:skR(14),background:bg,color:fg}},
    h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:16,fontWeight:750}},label),sub?h('span',{style:{display:'block',fontSize:12.5,opacity:.8,marginTop:2}},sub):null),h('span',{style:{fontSize:20,opacity:.8}},'›'));
  return h(Sheet,{T,onClose,title:'Transcript',maxH:'94%',z:80},
    h('div',{style:{padding:'0 20px 12px',fontSize:13,color:T.meta,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},a.title),
    justSaved?h('div',{className:'fc-in',style:{margin:'0 20px 12px',padding:'12px 14px',borderRadius:skR(14),background:'#2f9e44',color:'#fff',display:'flex',alignItems:'center',gap:10}},
      h('span',{style:{fontSize:20}},'✓'),h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:15.5,fontWeight:750}},'Transcript saved'),h('span',{style:{display:'block',fontSize:12.5,opacity:.85}},(a.transcriptSrc||'')+' · '+String(a.transcript||'').split(/\s+/).length.toLocaleString()+' words')),
      onNewspaper?h('button',{onClick:onNewspaper,className:'act95',style:{padding:'8px 14px',borderRadius:skR(16),background:'#fff',color:'#1f6f31',fontWeight:750,fontSize:14}},'Read'):null)
    :cameBack?h('div',{style:{padding:'0 20px 12px'}},bigBtn('Paste transcript','Back from the website: tap to paste what you copied',doPasteBack,T.accent,'#fff',true))
    :!(a.transcript||'').trim()&&!fetching?h('div',{style:{padding:'0 20px 12px'}},bigBtn('Get transcript','One tap · fetched in the background, you stay here',doFetch,T.fg,T.bg,false)):null,
    onNewspaper&&(draft||a.transcript||'').trim()?h('div',{style:{padding:'0 20px 12px'}},
      h('button',{onClick:()=>{if(draft.trim()&&draft!==(a.transcript||''))patch({transcript:draft,transcriptAt:Date.now()});onNewspaper()},className:'act98',
        style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'12px 14px',borderRadius:skR(12),background:'#f3eee2',color:'#1c1a16',border:'1px solid #d9cfb6'}},
        h('span',{style:{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:900,fontSize:20,lineHeight:1}},'📰'),
        h('span',{style:{flex:1}},h('span',{style:{display:'block',fontFamily:"'Playfair Display',Georgia,serif",fontWeight:800,fontSize:16}},'Read as newspaper'),
          h('span',{style:{display:'block',fontSize:12,opacity:.7,marginTop:2}},'Newspaper layout · download as PDF or HTML')))):null,
    error?h('div',{style:{margin:'0 20px 12px',padding:'11px 14px',borderRadius:skR(10),background:T.card,fontSize:13,color:T.danger,lineHeight:1.45}},error):null,
    busy?h('div',{style:{margin:'0 20px 12px',padding:'12px 14px',borderRadius:skR(10),background:T.card,display:'flex',alignItems:'center',gap:10,fontSize:13.5,color:T.meta}},h(Spinner,{T,size:16}),busy):null,
    box,
    options);
}

/* Expand icon for "full screen" (the shared Icons set has none). */
const expandIcon=(sz=20)=>h('svg',{width:sz,height:sz,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round'},
  h('path',{d:'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'}));
const VIDEO_NOTES_KIND='videoNotes';
/* Edit units for the transcript: its paragraphs, with very long ones (a pasted
   wall of text) cut into sentence- or line-sized parts so each can be edited
   on its own. joinUnits puts them back with the same separators. */
function transcriptUnits(text){
  const units=[];
  String(text||'').split(/\n{2,}/).map(p=>p.trim()).filter(Boolean).forEach((p,pi)=>{
    if(p.length<=900){units.push({pi,text:p,sep:''});return}
    const lines=p.indexOf('\n')>=0;
    const parts=lines?p.split('\n'):p.split(/(?<=[.!?।])\s+/);
    const sep=lines?'\n':' ';
    let cur='';
    parts.forEach(x=>{if(cur&&cur.length+x.length+1>700){units.push({pi,text:cur,sep});cur=''}cur=cur?cur+sep+x:x});
    if(cur)units.push({pi,text:cur,sep});
  });
  return units;
}
function joinUnits(units){
  const by=new Map();
  units.forEach(u=>{const t=u.text.trim();if(!t)return;if(!by.has(u.pi))by.set(u.pi,{sep:u.sep||' ',parts:[]});by.get(u.pi).parts.push(t)});
  return[...by.keys()].sort((x,y)=>x-y).map(k=>{const g=by.get(k);return g.parts.join(g.sep)}).join('\n\n');
}

/* Full-screen transcript: read at reader size, highlight or note any passage
   (stored with the video's other highlights, so they also show on the Notes
   page), view only the highlights, and keep free-form notes on the video. */
function TranscriptView({T,S,a,patch,addHighlight,onHighlightTap,toastFn,onClose,initialTab,z}){
  const trs=a.transcriptTr||{};
  const langs=Object.keys(trs).filter(l=>trs[l]);
  const [tab,setTab]=useState(initialTab&&trs[initialTab]?initialTab:'');
  const [mode,setMode]=useState('text'); // text | highlights | notes
  const [selbar,setSelbar]=useState(null);
  const [markPop,setMarkPop]=useState(null); // {hid,top,left} — tapped a highlight
  const [editing,setEditing]=useState(false); // per-paragraph edit mode
  const [editIdx,setEditIdx]=useState(-1);
  const [editDraft,setEditDraft]=useState('');
  const [prog,setProg]=useState(0); // 0..1 of the current tab, from scroll
  const [trOpen,setTrOpen]=useState(false); // 文A: translate into a language, right here
  const [trBusy,setTrBusy]=useState('');const [trErr,setTrErr]=useState('');
  const trAlive=useRef(true);useEffect(()=>()=>{trAlive.current=false},[]);
  const contentRef=useRef(null),scrollRef=useRef(null);
  const posTimer=useRef(null),resumed=useRef({});
  const jumpRef=useRef(null);
  const text=tab?(trs[tab]||''):(a.transcript||'');
  const html=useMemo(()=>String(text).split(/\n{2,}/).map(p=>p.trim()).filter(Boolean).map(p=>'<p>'+escapeHtml(p).replace(/\n/g,'<br/>')+'</p>').join(''),[text]);
  const allHl=(a.highlights||[]).filter(x=>x.src==='transcript');
  const tabHl=allHl.filter(x=>(x.lang||'')===tab);
  const notesEntry=(a.highlights||[]).find(x=>x.kind===VIDEO_NOTES_KIND);
  const [notes,setNotes]=useState(notesEntry?notesEntry.note:'');
  const notesTimer=useRef(null);

  useEffect(()=>{ // paint highlights onto the rendered transcript
    const el=contentRef.current;
    if(mode!=='text'||editing||!el)return;
    applyHighlights(el,tabHl);
    if(jumpRef.current){
      const m=el.querySelector('mark.hl[data-hid="'+jumpRef.current+'"]');
      jumpRef.current=null;
      if(m){m.scrollIntoView({block:'center'});m.style.transition='background .6s';m.style.background='#f5c542';setTimeout(()=>{m.style.background=''},900)}
    }
  },[html,mode,tab,editing,JSON.stringify(tabHl.map(x=>[x.id,x.text,!!x.note]))]);

  useEffect(()=>{ // selection toolbar
    let t=null;
    const onSel=()=>{clearTimeout(t);t=setTimeout(()=>{
      const sel=window.getSelection();
      if(sel&&!sel.isCollapsed&&sel.rangeCount&&contentRef.current&&contentRef.current.contains(sel.anchorNode)){
        const txt=sel.toString().replace(/\s+/g,' ').trim();
        if(txt.length>1){
          const r=sel.getRangeAt(0).getBoundingClientRect();
          const rg=sel.getRangeAt(0);
          const hids=[...new Set([...contentRef.current.querySelectorAll('mark.hl')].filter(m=>{try{return rg.intersectsNode(m)}catch(e){return false}}).map(m=>m.getAttribute('data-hid')))];
          setMarkPop(null);
          setSelbar({top:Math.max(r.top-56,70),left:clamp(r.left+r.width/2,100,window.innerWidth-100),text:txt,hids});
          return;
        }
      }
      setSelbar(null);
    },220)};
    document.addEventListener('selectionchange',onSel);
    return()=>{document.removeEventListener('selectionchange',onSel);clearTimeout(t)};
  },[]);
  const clearSel=()=>{try{window.getSelection().removeAllRanges()}catch(e){}setSelbar(null);setMarkPop(null)};
  const removeHl=ids=>{
    const set=new Set(ids);
    patch(x=>({highlights:(x.highlights||[]).filter(e=>!set.has(e.id))}));
    toastFn(ids.length>1?ids.length+' highlights removed':'Highlight removed');
  };
  const clearAllHl=()=>{
    if(!allHl.length)return;
    if(!confirm('Remove all '+allHl.length+' highlight'+(allHl.length>1?'s':'')+' from this transcript? Their notes go too. Your video notes stay.'))return;
    removeHl(allHl.map(x=>x.id));
  };
  const selAct=k=>{
    const txt=selbar&&selbar.text;if(!txt)return;
    if(k==='unhl'){removeHl(selbar.hids);clearSel();return}
    if(k==='copy'){copyText(txt);toastFn('Copied')}
    else addHighlight(txt,k==='note',{src:'transcript',lang:tab});
    clearSel();
  };

  const saveNotes=v=>{
    const val=String(v||'');
    patch(x=>{
      const hs=(x.highlights||[]).filter(e=>e.kind!==VIDEO_NOTES_KIND);
      const old=(x.highlights||[]).find(e=>e.kind===VIDEO_NOTES_KIND);
      if(!val.trim())return{highlights:hs};
      return{highlights:[...hs,{id:old?old.id:uid(),kind:VIDEO_NOTES_KIND,text:'📝 My notes',note:val,createdAt:old?old.createdAt:Date.now(),updatedAt:Date.now()}]};
    });
  };
  const onNotes=v=>{setNotes(v);clearTimeout(notesTimer.current);notesTimer.current=setTimeout(()=>saveNotes(v),600)};
  useEffect(()=>()=>clearTimeout(notesTimer.current),[]);
  const closeAll=()=>{clearTimeout(notesTimer.current);if(notes!==(notesEntry?notesEntry.note:''))saveNotes(notes);onClose()};

  /* ---- reading progress: words read / total, saved per tab and resumed ---- */
  const posKey=tab||'_orig';
  const totalWords=useMemo(()=>wordCount(text),[text]);
  const measure=()=>{
    const el=scrollRef.current;if(!el)return 0;
    const max=el.scrollHeight-el.clientHeight;
    return max>4?clamp(el.scrollTop/max,0,1):1;
  };
  const onScrollProg=()=>{
    if(mode!=='text'||!text.trim())return;
    const p=measure();setProg(p);
    clearTimeout(posTimer.current);
    const k=posKey;
    posTimer.current=setTimeout(()=>patch(x=>({transcriptPos:{...(x.transcriptPos||{}),[k]:Math.round(p*1000)/1000}})),700);
  };
  useEffect(()=>()=>clearTimeout(posTimer.current),[]);
  useEffect(()=>{ // reopen where you stopped (once per tab while this view is open)
    if(mode!=='text'||editing||!text.trim()||jumpRef.current)return;
    const el=scrollRef.current;if(!el)return;
    if(resumed.current[posKey]){setProg(measure());return}
    resumed.current[posKey]=true;
    const want=((a.transcriptPos||{})[posKey])||0;
    requestAnimationFrame(()=>{const max=el.scrollHeight-el.clientHeight;el.scrollTop=want>0&&max>0?want*max:0;setProg(measure())});
  },[posKey,mode,editing,html]);

  /* ---- per-paragraph editing ---- */
  const units=useMemo(()=>editing?transcriptUnits(text):[],[editing,text]);
  const saveText=t=>{
    if(tab)patch(x=>({transcriptTr:{...(x.transcriptTr||{}),[tab]:t}}));
    else patch({transcript:t,transcriptAt:Date.now()});
  };
  const saveUnit=(i,val)=>{
    const next=units.map((u,k)=>k===i?{...u,text:val}:u);
    const t=joinUnits(next);
    if(!t.trim()){toastFn('Can\'t remove the whole transcript here — use Clear in the transcript window');return}
    saveText(t);setEditIdx(-1);setEditDraft('');
    toastFn(val.trim()?'Part updated':'Part deleted');
  };
  const startEdit=i=>{setEditIdx(i);setEditDraft(units[i].text)};
  const toggleEditing=()=>{clearSel();setEditIdx(-1);setEditDraft('');setEditing(v=>!v)};

  const doTranslate=async lang=>{
    const src=String(a.transcript||'').trim();if(!src)return;
    setTrOpen(false);setTrErr('');setTrBusy('Translating into '+lang+'…');
    try{
      const r=await translateLong(S,src,lang,m=>trAlive.current&&setTrBusy(m));
      patch(x=>({transcriptTr:{...(x.transcriptTr||{}),[lang]:r.text}}));
      if(trAlive.current){clearSel();setEditIdx(-1);setTab(lang)}
      toastFn('Translated into '+lang+' with '+r.via+' — saved');
    }catch(e){if(trAlive.current)setTrErr((e&&e.message)||'Translation failed')}
    if(trAlive.current)setTrBusy('');
  };
  const jumpTo=hl=>{jumpRef.current=hl.id;setEditing(false);setTab(hl.lang||'');setMode('text')};
  const copyHighlights=()=>{
    const out=allHl.map(x=>'• '+x.text+(x.lang?' ['+x.lang+']':'')+(x.note?'\n  Note: '+x.note:'')).join('\n\n');
    copyText(a.title+' — highlights\n\n'+out+(a.url?'\n\n'+a.url:''));toastFn('Highlights copied');
  };

  const seg=(id,label)=>h('button',{key:id,onClick:()=>{clearSel();setMode(id)},className:'act95 trc',style:{flex:1,padding:'8px 0',borderRadius:skR(9),fontSize:13.5,fontWeight:600,background:mode===id?T.fg:'transparent',color:mode===id?T.bg:T.meta}},label);
  const chip=(label,active,onClick,k)=>h('button',{key:k||label,onClick,className:'act95 trc',style:{padding:'6px 12px',borderRadius:skR(15),fontSize:12.5,fontWeight:600,flexShrink:0,background:active?T.fg:T.card,color:active?T.bg:T.fg}},label);
  const rcVars={'--accent':T.accent,'--hl':T.hl,'--hair':T.hair,'--card':T.card,'--meta':T.meta};

  let body;
  if(mode==='highlights'){
    body=allHl.length
      ?h('div',null,
        h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12}},
          h('span',{style:{fontSize:12.5,color:T.sub}},allHl.length+' highlight'+(allHl.length>1?'s':'')+' · tap one to jump to it'),
          h('div',{style:{display:'flex',gap:16}},
            h('button',{onClick:copyHighlights,className:'act95',style:{display:'flex',alignItems:'center',gap:5,fontSize:13,color:T.accent,fontWeight:500}},Icons.copy(15),'Copy all'),
            h('button',{onClick:clearAllHl,className:'act95',style:{display:'flex',alignItems:'center',gap:5,fontSize:13,color:T.danger,fontWeight:500}},Icons.trash(15),'Clear all'))),
        allHl.slice().sort((x,y)=>(x.createdAt||0)-(y.createdAt||0)).map(x=>h('div',{key:x.id,style:{marginBottom:14}},
          h('div',{onClick:()=>jumpTo(x),className:'act98',style:{cursor:'pointer',fontFamily:fontCss(S.font),fontSize:Math.max(S.fontSize-2,15),lineHeight:1.55,padding:'10px 14px',borderLeft:'3px solid #e8c547',background:T.card,borderRadius:'0 10px 10px 0',color:T.fg}},x.text),
          h('div',{style:{display:'flex',alignItems:'flex-start',gap:8,marginTop:6}},
            h('div',{style:{flex:1,fontSize:13.5,color:x.note?T.meta:T.sub,fontStyle:x.note?'italic':'normal',lineHeight:1.45}},x.note||(x.lang?x.lang+' · ':'')+'No note'),
            x.note&&x.lang?h('span',{style:{fontSize:11.5,color:T.sub}},x.lang):null,
            h('button',{onClick:()=>onHighlightTap(x.id),className:'act95',style:{fontSize:12.5,color:T.accent,flexShrink:0}},x.note?'Edit note':'Add note'),
            h('button',{onClick:()=>removeHl([x.id]),'aria-label':'Remove highlight',className:'act95',style:{display:'flex',alignItems:'center',gap:3,fontSize:12.5,color:T.danger,flexShrink:0,marginLeft:6}},Icons.trash(14),'Remove')))))
      :h('div',{style:{padding:'40px 10px',textAlign:'center',color:T.sub,fontSize:14,lineHeight:1.6}},'No highlights yet.',h('br'),'In Transcript, select any text and tap Highlight or Note. Highlights also appear on your Notes page.');
  }else if(mode==='notes'){
    body=h('div',null,
      h('textarea',{value:notes,onChange:e=>onNotes(e.target.value),onBlur:()=>{clearTimeout(notesTimer.current);saveNotes(notes)},autoFocus:!notes,
        placeholder:'Write your notes on this video…\n\nKey ideas, questions, things to look up.',
        style:{display:'block',width:'100%',height:'60vh',padding:'14px 16px',borderRadius:skR(12),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:Math.max(S.fontSize-2,15),lineHeight:1.6,resize:'none',fontFamily:fontCss(S.font)}}),
      h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:8,fontSize:12,color:T.sub}},
        h('span',null,notes.trim()?'Saved · also on your Notes page':'Saved automatically as you type'),
        notes.trim()?h('button',{onClick:()=>{copyText(notes);toastFn('Notes copied')},style:{fontSize:13,color:T.accent}},'Copy'):null));
  }else{
    const fromL=scriptLang(a.transcript||'');
    const trPanel=trOpen&&!editing?h('div',{style:{marginBottom:14,padding:12,borderRadius:skR(12),background:T.card}},
      h('div',{style:{fontSize:12,color:T.sub,marginBottom:10,lineHeight:1.45}},(fromL?'Transcript is in '+fromL+'. ':'')+'Translated right here with '+(translateEngine(S)?aiModelLabel(translateEngine(S))+' (free Google Translate if it fails)':'free Google Translate — no key needed')+'. Each language is saved as a tab.'),
      h('div',{style:{display:'flex',flexWrap:'wrap',gap:8}},AI_LANGS.filter(l=>l!==fromL).map(l=>h('button',{key:l,onClick:()=>doTranslate(l),className:'act95 trc',
        style:{padding:'8px 13px',borderRadius:skR(16),fontSize:13.5,fontWeight:650,background:TX_MAIN_LANGS.includes(l)?T.fg:T.bg,color:TX_MAIN_LANGS.includes(l)?T.bg:T.fg,border:'1px solid '+T.hair}},(trs[l]?'✓ ':'')+l)))):null;
    body=h(Fragment,null,
      trBusy?h('div',{style:{marginBottom:12,padding:'11px 14px',borderRadius:skR(10),background:T.card,display:'flex',alignItems:'center',gap:10,fontSize:13.5,color:T.meta}},h(Spinner,{T,size:15}),trBusy):null,
      trErr?h('div',{style:{marginBottom:12,padding:'11px 14px',borderRadius:skR(10),background:T.card,fontSize:13,color:T.danger,lineHeight:1.45}},trErr):null,
      trPanel,
      (langs.length||(a.transcript||'').trim())&&!editing?h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',paddingBottom:14}},
        langs.length?chip('Original',tab==='',()=>{clearSel();setEditIdx(-1);setTab('')},'_o'):null,langs.map(l=>chip(l,tab===l,()=>{clearSel();setEditIdx(-1);setTab(l)})),
        h('button',{key:'_tr',onClick:()=>{setTrErr('');setTrOpen(v=>!v)},disabled:!!trBusy,className:'act95 trc',
          style:{padding:'6px 12px',borderRadius:skR(15),fontSize:12.5,fontWeight:700,flexShrink:0,background:trOpen?T.fg:'transparent',color:trOpen?T.bg:T.accent,border:'1px solid '+(trOpen?T.fg:T.accent),opacity:trBusy?.5:1}},'文A Translate')):null,
      editing&&text.trim()
        ?h('div',null,
            h('div',{style:{fontSize:12.5,color:T.sub,margin:'0 0 12px',lineHeight:1.45}},'Tap a part to edit it. Clearing a part and saving deletes it. Highlights on text you change may no longer show.'),
            units.map((u,i)=>editIdx===i
              ?h('div',{key:i,style:{margin:'0 -8px 14px',padding:8,borderRadius:skR(12),background:T.card}},
                  h('textarea',{value:editDraft,onChange:e=>setEditDraft(e.target.value),autoFocus:true,
                    style:{display:'block',width:'100%',minHeight:Math.min(420,Math.max(120,Math.ceil(editDraft.length/34)*24)),padding:'10px 12px',borderRadius:skR(10),border:'1px solid '+T.accent,background:T.search,color:T.fg,fontSize:Math.max(S.fontSize-2,15),lineHeight:1.55,resize:'vertical',fontFamily:fontCss(S.font)}}),
                  h('div',{style:{display:'flex',gap:8,marginTop:8,alignItems:'center'}},
                    h('button',{onClick:()=>saveUnit(i,editDraft),className:'act95',style:{padding:'8px 16px',borderRadius:skR(9),background:T.fg,color:T.bg,fontSize:13.5,fontWeight:600}},'Save'),
                    h('button',{onClick:()=>{setEditIdx(-1);setEditDraft('')},className:'act95',style:{padding:'8px 12px',fontSize:13.5,color:T.meta}},'Cancel'),
                    h('span',{style:{flex:1}}),
                    h('button',{onClick:()=>{if(confirm('Delete this part of the transcript?'))saveUnit(i,'')},className:'act95',style:{display:'flex',alignItems:'center',gap:4,fontSize:13,color:T.danger}},Icons.trash(14),'Delete')))
              :h('div',{key:i,onClick:()=>{if(editIdx>=0&&editDraft!==units[editIdx].text&&!confirm('Discard changes to the part you are editing?'))return;startEdit(i)},className:'act98',
                  style:{cursor:'pointer',margin:(i&&units[i-1].pi===u.pi?'0':'10px')+' -8px 6px',padding:'6px 8px',borderRadius:skR(8),border:'1px dashed '+T.hair,
                    fontFamily:fontCss(S.font),fontSize:S.fontSize,lineHeight:S.lineHeight,color:T.fg,whiteSpace:'pre-wrap'}},u.text)))
      :text.trim()
        ?h('div',{ref:contentRef,className:'rc',dangerouslySetInnerHTML:{__html:html},
            onClick:e=>{
              const m=e.target.closest?e.target.closest('mark.hl'):null;
              if(!m){if(markPop)setMarkPop(null);return}
              const sel=window.getSelection();if(sel&&!sel.isCollapsed)return; // selecting, not tapping
              e.preventDefault();
              const r=m.getBoundingClientRect();
              setMarkPop({hid:m.getAttribute('data-hid'),top:Math.max(r.top-56,70),left:clamp(r.left+r.width/2,120,window.innerWidth-120)});
            },
            style:{fontFamily:fontCss(S.font),fontSize:S.fontSize,lineHeight:S.lineHeight,color:T.fg,userSelect:'text',WebkitUserSelect:'text',...rcVars}})
        :h('div',{style:{padding:'40px 10px',textAlign:'center',color:T.sub,fontSize:14}},'No transcript yet.'),
      text.trim()&&!editing?h('div',{style:{marginTop:24,fontSize:12,color:T.sub,textAlign:'center'}},totalWords.toLocaleString()+' words · select text to highlight or add a note · ✎ to edit a part'):null);
  }

  return h('div',{className:'fdin',style:{position:'fixed',inset:0,zIndex:z||60,background:T.bg,color:T.fg,display:'flex',flexDirection:'column'}},
    h('div',{style:{flexShrink:0,paddingTop:'calc(6px + '+SAFE_T+')',borderBottom:'1px solid '+T.hair,background:T.bg}},
      h('div',{style:{display:'flex',alignItems:'center',gap:6,padding:'4px 10px 6px'}},
        h('button',{onClick:closeAll,'aria-label':'Close full screen',className:'act90',style:{display:'flex',color:T.fg,padding:8}},Icons.back(20)),
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontSize:11,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},'Transcript'),
          h('div',{style:{fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},a.title)),
        mode==='text'&&text.trim()?h('button',{onClick:toggleEditing,'aria-label':editing?'Done editing':'Edit transcript',className:'act90',
          style:editing?{padding:'6px 12px',borderRadius:skR(9),background:T.fg,color:T.bg,fontSize:13,fontWeight:600}:{display:'flex',color:T.meta,padding:8}},editing?'Done':Icons.pencil(19)):null,
        mode==='text'&&text.trim()&&!editing?h('button',{onClick:()=>{copyText(text);toastFn('Transcript copied')},'aria-label':'Copy transcript',className:'act90',style:{display:'flex',color:T.meta,padding:8}},Icons.copy(19)):null),
      h('div',{style:{display:'flex',gap:4,margin:'0 14px 10px',padding:3,borderRadius:skR(11),background:T.card}},
        seg('text','Transcript'),seg('highlights','Highlights'+(allHl.length?' ('+allHl.length+')':'')),seg('notes','Notes'+(notes.trim()?' ✓':''))),
      mode==='text'&&text.trim()&&!editing?h('div',{style:{padding:'0 16px 8px'}},
        h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:11.5,color:T.sub,marginBottom:5,fontVariantNumeric:'tabular-nums'}},
          h('span',null,Math.round(totalWords*prog).toLocaleString()+' of '+totalWords.toLocaleString()+' words'),
          h('span',{style:{fontWeight:600,color:prog>=.995?T.accent:T.meta}},Math.round(prog*100)+'% read')),
        h('div',{style:{height:3,borderRadius:2,background:T.hair,overflow:'hidden'}},
          h('div',{style:{height:'100%',width:(prog*100)+'%',background:T.accent,transition:'width 120ms'}}))):null),
    h('div',{ref:scrollRef,className:'sy',onScroll:()=>{if(selbar)setSelbar(null);if(markPop)setMarkPop(null);onScrollProg()},style:{flex:1,overflowY:'auto',WebkitOverflowScrolling:'touch'}},
      h('div',{style:{maxWidth:660,margin:'0 auto',padding:'18px 22px calc(40px + '+SAFE_B+')'}},body)),
    selbar?h('div',{className:'fdin',style:{position:'fixed',top:selbar.top,left:selbar.left,transform:'translateX(-50%)',zIndex:65,display:'flex',background:'#26262a',borderRadius:skR(11),overflow:'hidden',boxShadow:'0 6px 24px rgba(0,0,0,.35)'}},
      (selbar.hids&&selbar.hids.length?[['Unhighlight','unhl'],['Note','note'],['Copy','copy']]:[['Highlight','hl'],['Note','note'],['Copy','copy']])
        .map(([l,k],i)=>h('button',{key:k,onMouseDown:e=>e.preventDefault(),onClick:()=>selAct(k),style:{padding:'11px 15px',color:k==='unhl'?'#ff6b5c':'#f2f2f3',fontSize:13.5,fontWeight:500,borderLeft:i?'1px solid #3a3a3f':'none'}},l))):null,
    markPop?(()=>{
      const x=allHl.find(e=>e.id===markPop.hid);
      if(!x)return null;
      return h(Fragment,null,
        h('div',{onClick:()=>setMarkPop(null),style:{position:'fixed',inset:0,zIndex:64}}),
        h('div',{className:'fdin',style:{position:'fixed',top:markPop.top,left:markPop.left,transform:'translateX(-50%)',zIndex:65,display:'flex',background:'#26262a',borderRadius:skR(11),overflow:'hidden',boxShadow:'0 6px 24px rgba(0,0,0,.35)'}},
          [['Remove highlight','rm'],[x.note?'Edit note':'Note','note'],['Copy','copy']].map(([l,k],i)=>h('button',{key:k,onClick:()=>{
            setMarkPop(null);
            if(k==='rm')removeHl([x.id]);
            else if(k==='note')onHighlightTap(x.id);
            else{copyText(x.text+(x.note?'\n\nNote: '+x.note:''));toastFn('Copied')}
          },style:{padding:'11px 14px',color:k==='rm'?'#ff6b5c':'#f2f2f3',fontSize:13.5,fontWeight:500,borderLeft:i?'1px solid #3a3a3f':'none',whiteSpace:'nowrap'}},l))));
    })():null);
}

/* ============================== AI assistant ============================== */
function AISheet({T,S,article,articles,brief,initialView,update,onClose,onSaveCopy,onSaveNote,toastFn}){
  const [ctx,setCtx]=useState(article||null);
  const [view,setView]=useState(initialView||'menu'); // menu | langs | styles | ask | result | addRoutine | addRoutineConfirm | claude | claudeLib | claudeRoutine
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [result,setResult]=useState(null); // {kind,text,lang}
  const [question,setQuestion]=useState('');
  const [keyDraft,setKeyDraft]=useState('');
  const [routineText,setRoutineText]=useState('');
  const [routinePick,setRoutinePick]=useState(null); // {kind,query,name,groupId}
  const [claudeText,setClaudeText]=useState('');
  const [routineSel,setRoutineSel]=useState(null); // Set of entry urls picked for the Claude routine digest; null = not yet defaulted
  const [routineModes,setRoutineModes]=useState({transcript:false,summarize:true,newsletter:false});
  const [speaking,setSpeaking]=useState(false);
  const sess=useRef(0);
  const speakingRef=useRef(false);
  useEffect(()=>()=>{sess.current++;if(speakingRef.current){try{speechSynthesis.cancel()}catch(e){}}},[]);

  const ready=aiReady(S);
  const outLang=S.aiLang||'English';
  const setLang=l=>update(d=>({...d,settings:{...d.settings,aiLang:l}}));
  const ctxText=ctx?((ctx.title||'')+'\n\n'+(ctx.text||'')).slice(0,15000):'';
  const isVid=!!(ctx&&ctx.isVideo); // videos are summarised/transcribed via Gemini's video understanding

  /* Recent entries per My Routine source, newest first, capped per source so the
     picker stays scannable. isNew mirrors BriefView's current window so "what's
     new" defaults to checked without forcing the user to hand-pick everything. */
  const routineGroups=useMemo(()=>{
    if(!brief)return[];
    const slots=(brief.slots&&brief.slots.length?brief.slots:BRIEF_SLOTS0);
    const win=briefWindow(slots,null,new Date())||{start:0,end:0};
    const snoozedNow=id=>{const u=brief.snoozed&&brief.snoozed[id];return!!(u&&u>Date.now())};
    return(brief.items||[]).filter(it=>hasFeed(it)&&!snoozedNow(it.id)).map(it=>{
      const c=(brief.feeds||{})[it.id];
      const entries=(c&&c.entries?c.entries:[]).filter(e=>e.url).slice().sort((a,b)=>b.publishedMs-a.publishedMs).slice(0,8)
        .map(e=>({...e,isNew:e.publishedMs>=win.start&&e.publishedMs<=win.end,isVideo:it.kind==='youtube',sourceName:it.name}));
      return{item:it,entries};
    }).filter(g=>g.entries.length);
  },[brief]);
  useEffect(()=>{ // default-select this window's new items the first time the picker opens
    if(view==='claudeRoutine'&&routineSel===null){
      const s=new Set();
      routineGroups.forEach(g=>g.entries.forEach(e=>{if(e.isNew)s.add(e.url)}));
      setRoutineSel(s);
    }
  },[view]);
  const toggleRoutineEntry=url=>setRoutineSel(prev=>{const s=new Set(prev||[]);s.has(url)?s.delete(url):s.add(url);return s});
  const toggleRoutineMode=k=>setRoutineModes(m=>({...m,[k]:!m[k]}));
  const selectAllNewRoutine=()=>{const s=new Set();routineGroups.forEach(g=>g.entries.forEach(e=>{if(e.isNew)s.add(e.url)}));setRoutineSel(s)};

  const run=async(label,fn)=>{
    setError('');setBusy(label);
    try{await fn()}catch(e){setError((e&&e.message)||'Something went wrong');setView('menu')}
    setBusy('');
  };
  /* Claude-app provider: compose the request and hand it to the Claude app —
     no API key, no waiting inside Evolve */
  const usingClaude=(S.aiProvider||'openrouter')==='claude';
  const claudeArticleBlock=()=>ctx?'\n\n----- '+(isVid?'VIDEO':'ARTICLE')+' -----\n'+(ctx.title||'')+(ctx.url?'\nSource: '+ctx.url:'')+(ctx.text?'\n\n'+String(ctx.text).slice(0,6000):''):'';
  const handOff=p=>{if(openInClaude(p+claudeArticleBlock(),toastFn))onClose()};
  const doSummarize=()=>{
    if(usingClaude)return handOff('Summarize this '+(isVid?'video (fetch its transcript yourself)':'article')+' as 5-8 concise bullet points followed by one line starting with "Takeaway:". Respond entirely in '+outLang+'.');
    run('Summarizing…',async()=>{
    const out=isVid
      ?await aiVideo(S,'Summarize this video as 5–8 concise bullet points covering the key ideas, followed by one line starting with "Takeaway:". Respond entirely in '+outLang+'.',ctx.url,1600,setBusy)
      :await aiChat(S,[
        {role:'system',content:'You are a precise reading assistant.'},
        {role:'user',content:'Summarize the following article as 5–8 concise bullet points followed by one line starting with "Takeaway:". Respond entirely in '+outLang+'.\n\n'+ctxText}],1600,setBusy);
    setResult({kind:'Summary',text:out,lang:outLang});setView('result');
  })};
  const doTranslate=lang=>{
    if(usingClaude)return handOff('Translate this article into '+lang+'. Keep the same paragraphs. Output only the translation.');
    run('Translating…',async()=>{
    const paras=[ctx.title,...blockTexts(ctx.html||('<p>'+escapeHtml(ctx.text)+'</p>'))].filter(Boolean);
    const chunks=chunkParas(paras,2400);
    const out=[];
    for(let i=0;i<chunks.length;i++){
      setBusy('Translating part '+(i+1)+' of '+chunks.length+'…');
      out.push(await aiChat(S,[
        {role:'system',content:'You are a professional translator. Translate the user text into '+lang+'. Keep the same paragraphs, separated by blank lines. Output ONLY the translation, no commentary.'},
        {role:'user',content:chunks[i]}],4000,setBusy));
      if(i<chunks.length-1)await sleep(1200); // stay under free-tier per-minute limits
    }
    setResult({kind:'Translation',text:out.join('\n\n'),lang,translation:true});setView('result');
  })};
  const doRewrite=([style,instr])=>{
    if(usingClaude)return handOff(instr+'. Respond entirely in '+outLang+', output only the rewritten text.');
    run('Rewriting…',async()=>{
    const out=await aiChat(S,[
      {role:'system',content:'You are an expert editor.'},
      {role:'user',content:instr+'. Respond entirely in '+outLang+', output only the rewritten text.\n\n'+ctxText}],4000,setBusy);
    setResult({kind:'Rewrite — '+style,text:out,lang:outLang,rewrite:true});setView('result');
  })};
  const doAsk=()=>{const q=question.trim();if(!q)return;
    if(usingClaude)return handOff(q+(ctx?'\n\nAnswer using the '+(isVid?'video (fetch its transcript yourself)':'article')+' below. Respond in '+outLang+'.':''));
    run('Thinking…',async()=>{
    let out;
    if(isVid){
      out=await aiVideo(S,'Answer this question about the video. Be concise and concrete, using only what the video actually says. Respond in '+outLang+'.\n\nQuestion: '+q,ctx.url,2000,setBusy);
    }else{
      const msgs=ctx
        ?[{role:'system',content:'Answer using the article below. Be concise and concrete. Respond in '+outLang+'.\n\nARTICLE:\n'+ctxText},{role:'user',content:q}]
        :[{role:'system',content:'You are a helpful assistant. Respond in '+outLang+'.'},{role:'user',content:q}];
      out=await aiChat(S,msgs,2000,setBusy);
    }
    setResult({kind:'Answer',text:out,lang:outLang});setView('result');
  })};
  const doResolveRoutine=()=>{
    const t=routineText.trim();if(!t)return;
    run('Looking that up…',async()=>{
      const obj=await aiResolveSource(S,t);
      const groups=(brief&&brief.groups)||[];
      const gLower=(obj.group||'').trim().toLowerCase();
      const matched=gLower?groups.find(g=>g.name.toLowerCase()===gLower||g.name.toLowerCase().includes(gLower)||gLower.includes(g.name.toLowerCase())):null;
      setRoutinePick({kind:obj.kind,query:obj.query,name:obj.name||obj.query,groupId:matched?matched.id:null});
      setView('addRoutineConfirm');
    });
  };
  const doAddRoutine=()=>{
    if(!routinePick)return;
    const added=addBriefSourceViaUpdate(update,{kind:routinePick.kind,raw:routinePick.query,name:routinePick.name,groupId:routinePick.groupId});
    if(!added){toastFn('Nothing to add');return}
    toastFn('Added "'+added.name+'" to My Routine');
    setRoutineText('');setRoutinePick(null);setView('menu');
  };
  const CLAUDE_PRESETS=[
    'Summarize this in clear bullet points',
    'Give me the key takeaways and why they matter',
    'Translate this into '+(outLang==='English'?'Telugu':outLang),
    'Explain this simply, like I\'m new to the topic',
    'What are the strongest counterarguments?',
    'Turn this into a short thread I can post'
  ];
  const CLAUDE_LIB_PRESETS=[
    'What should I read next and why?',
    'Summarize the main themes across my saved reading',
    'Group these into topics for me',
    'Which of these are worth my time today?'
  ];
  const doClaude=()=>{
    const cmd=claudeText.trim();
    let p=cmd||(ctx?'Summarize this article and give me the key takeaways.':'');
    if(!p){toastFn('Type what '+chatName()+' should do');return}
    if(ctx){
      p+='\n\n----- ARTICLE -----\n'+(ctx.title||'')+(ctx.url?'\nSource: '+ctx.url:'')+'\n\n'+String(ctx.text||'').slice(0,6000);
    }
    if(openInClaude(p,toastFn)){setClaudeText('');onClose()}
  };
  /* Free-form Q&A over the whole saved library, handed to the Claude app. We
     send a compact index (title · source · length · link) of everything saved;
     openInClaude copies the full index to the clipboard when it overflows the URL. */
  const doClaudeLibrary=()=>{
    const arts=(articles||[]).filter(a=>a&&(a.title||a.text));
    if(!arts.length){toastFn('Nothing saved yet');return}
    const q=claudeText.trim()||'Help me decide what to read next and summarize the main themes across these.';
    const index=arts.slice(0,60).map((a,i)=>(i+1)+'. '+(a.title||'Untitled')+' — '+(a.source||domainOf(a.url)||'')+(a.readMin?' · '+a.readMin+' min':'')+(a.url?'\n   '+a.url:'')).join('\n');
    const p=q+'\n\n----- MY SAVED READING LIBRARY ('+arts.length+' item'+(arts.length===1?'':'s')+') -----\n'+index;
    if(openInClaude(p,toastFn)){setClaudeText('');onClose()}
  };
  /* Hand a picked set of My Routine updates (articles + videos) to the Claude
     app. The three modes combine into one instruction — e.g. Transcript +
     Newsletter asks Claude to pull each video's transcript itself (we have no'
     API key to fetch it locally) and fold everything into a newsletter. */
  const doClaudeRoutine=()=>{
    const sel=routineSel||new Set();
    const chosen=[];
    routineGroups.forEach(g=>g.entries.forEach(e=>{if(sel.has(e.url))chosen.push(e)}));
    if(!chosen.length){toastFn('Pick at least one item');return}
    const m=routineModes;
    const instrParts=[];
    if(m.transcript)instrParts.push('For any YouTube video links below, fetch the transcript yourself and base your response on the actual spoken content, not just the title.');
    if(m.summarize)instrParts.push('Summarize the key points across everything below, grouped by theme, as concise bullets.');
    if(m.newsletter)instrParts.push('Compile everything into a polished, ready-to-send newsletter — a short friendly intro, one section per topic with a couple of sentences each, and a closing line.');
    if(!instrParts.length){toastFn('Pick what '+chatName()+' should do');return}
    const lines=chosen.map((e,i)=>(i+1)+'. '+(e.isVideo?'[Video] ':'')+e.sourceName+' — '+(e.title||'Untitled')+'\n   '+e.url);
    const p=instrParts.join(' ')+'\n\n----- MY ROUTINE — SELECTED ITEMS ('+chosen.length+') -----\n'+lines.join('\n');
    if(openInClaude(p,toastFn)){setRoutineSel(null);onClose()}
  };

  const listen=()=>{
    if(speaking){sess.current++;speakingRef.current=false;setSpeaking(false);try{speechSynthesis.cancel()}catch(e){}return}
    if(!('speechSynthesis'in window)||!result){toastFn('Speech not supported');return}
    const sents=toSentences(result.text);let i=0;const my=++sess.current;
    speakingRef.current=true;setSpeaking(true);
    const next=()=>{
      if(sess.current!==my)return;
      if(i>=sents.length){speakingRef.current=false;setSpeaking(false);return}
      const u=new SpeechSynthesisUtterance(sents[i++]);
      const lng=detectSpeechLang(u.text);
      if(lng){u.lang=lng;const v=pickVoiceFor(lng,'');if(v)u.voice=v}
      else{
        if(S.ttsVoice&&S.ttsVoice.startsWith('lang:'))u.lang=S.ttsVoice.slice(5);
        const v=pickVoiceFor('',S.ttsVoice);if(v)u.voice=v;
      }
      u.rate=S.ttsRate||1;
      let done=false;const fin=()=>{if(done)return;done=true;next()};
      u.onend=fin;u.onerror=fin;
      try{speechSynthesis.speak(u)}catch(e){speakingRef.current=false;setSpeaking(false)}
    };
    try{speechSynthesis.cancel()}catch(e){}
    next();
  };

  const chip=(label,active,onClick)=>h('button',{key:label,onClick,className:'act95 trc',style:{padding:'8px 14px',borderRadius:skR(18),fontSize:13.5,fontWeight:500,background:active?T.fg:T.card,color:active?T.bg:T.fg,flexShrink:0}},label);
  const backBtn=h('button',{onClick:()=>{setView('menu');setResult(null)},className:'act95',style:{display:'flex',alignItems:'center',gap:5,color:T.accent,fontSize:14.5,fontWeight:500,padding:'2px 20px 10px'}},Icons.back(16),'AI menu');

  let body;
  if(view==='claude'){
    body=h('div',null,backBtn,
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:13,color:T.meta,marginBottom:10,lineHeight:1.5}},'Send a command to the ',h('strong',{style:{color:T.fg}},''+chatName()+' app'),' — no API key needed, it uses your own '+chatName()+' account.'),
        ctx?h('div',{style:{fontSize:12.5,color:T.accent,marginBottom:10,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},'Includes this article: '+ctx.title):null,
        h('textarea',{value:claudeText,onChange:e=>setClaudeText(e.target.value),rows:3,placeholder:ctx?'What should '+chatName()+' do with this article?':'Type anything for '+chatName()+' to do…',autoFocus:true,
          style:{width:'100%',padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15,lineHeight:1.5,resize:'none',fontFamily:UIF}}),
        ctx?h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',marginTop:10}},
          CLAUDE_PRESETS.map(p=>chip(p,claudeText===p,()=>setClaudeText(p)))):null,
        h(PrimaryBtn,{T,label:'Open in '+chatName()+'',style:{margin:'14px 0 0',width:'100%'},onClick:doClaude}),
        h('div',{style:{fontSize:11.5,color:T.sub,textAlign:'center',marginTop:10,lineHeight:1.5}},'Opens the '+chatName()+' app if installed, otherwise '+chatSite()+'. The full prompt is copied to your clipboard as a backup.')));
  }else if(view==='claudeLib'){
    const n=(articles||[]).filter(a=>a&&(a.title||a.text)).length;
    body=h('div',null,backBtn,
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:13,color:T.meta,marginBottom:10,lineHeight:1.5}},'Ask ',h('strong',{style:{color:T.fg}},''+chatName()+''),' anything about everything you\'ve saved — no API key. It receives an index of your ',h('strong',{style:{color:T.fg}},n+' saved item'+(n===1?'':'s')),' (titles, sources, links) to reason over.'),
        h('textarea',{value:claudeText,onChange:e=>setClaudeText(e.target.value),rows:3,placeholder:'e.g. Which of my saved articles cover AI policy? Build me a reading plan.',autoFocus:true,
          style:{width:'100%',padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15,lineHeight:1.5,resize:'none',fontFamily:UIF}}),
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',marginTop:10}},
          CLAUDE_LIB_PRESETS.map(p=>chip(p,claudeText===p,()=>setClaudeText(p)))),
        h(PrimaryBtn,{T,label:'Ask '+chatName()+'',disabled:!n,style:{margin:'14px 0 0',width:'100%'},onClick:doClaudeLibrary}),
        h('div',{style:{fontSize:11.5,color:T.sub,textAlign:'center',marginTop:10,lineHeight:1.5}},'Opens the '+chatName()+' app if installed, otherwise '+chatSite()+'. The full library index is copied to your clipboard as a backup.')));
  }else if(view==='claudeRoutine'){
    const sel=routineSel||new Set();
    const m=routineModes;
    const newCount=routineGroups.reduce((n,g)=>n+g.entries.filter(e=>e.isNew).length,0);
    const anyMode=m.transcript||m.summarize||m.newsletter;
    const modeRow=(key,label,sub)=>h('button',{key,onClick:()=>toggleRoutineMode(key),className:'act95',style:{display:'flex',alignItems:'center',gap:10,width:'100%',padding:'9px 4px',textAlign:'left'}},
      h('span',{style:{display:'flex',flexShrink:0,color:m[key]?T.accent:T.sub}},Icons.checkCircle(21,m[key])),
      h('div',{style:{flex:1,minWidth:0}},h('div',{style:{fontSize:14.5,color:T.fg,fontWeight:500}},label),h('div',{style:{fontSize:12,color:T.sub,marginTop:1}},sub)));
    const entryRow=e=>h('button',{key:e.url,onClick:()=>toggleRoutineEntry(e.url),className:'act95',style:{display:'flex',alignItems:'flex-start',gap:9,width:'100%',padding:'6px 4px',textAlign:'left'}},
      h('span',{style:{display:'flex',flexShrink:0,color:sel.has(e.url)?T.accent:T.sub,marginTop:1}},Icons.checkCircle(18,sel.has(e.url))),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:13.5,color:T.fg,lineHeight:1.35}},(e.isVideo?'▶ ':'')+(e.title||'Untitled')),
        e.isNew?h('span',{style:{fontSize:10,fontWeight:700,color:T.accent,letterSpacing:'.03em'}},'NEW'):null));
    body=h('div',null,backBtn,
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:13,color:T.meta,marginBottom:12,lineHeight:1.5}},'Send your ',h('strong',{style:{color:T.fg}},'My Routine'),' updates to the ',h('strong',{style:{color:T.fg}},''+chatName()+' app'),' — no API key.'),
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:2}},'What should '+chatName()+' do?'),
        modeRow('transcript','Transcript','For videos — '+chatName()+' fetches the transcript itself'),
        modeRow('summarize','Summarize','Key points across everything selected'),
        modeRow('newsletter','Newsletter','Compile into a ready-to-send newsletter'),
        routineGroups.length?h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',margin:'18px 0 4px'}},
          h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},'Items · '+sel.size+' selected'),
          h('div',{style:{display:'flex',gap:14}},
            h('button',{onClick:selectAllNewRoutine,style:{fontSize:12.5,color:T.accent,fontWeight:600}},'New ('+newCount+')'),
            h('button',{onClick:()=>setRoutineSel(new Set()),style:{fontSize:12.5,color:T.sub,fontWeight:600}},'Clear'))):null,
        routineGroups.length?routineGroups.map(g=>h('div',{key:g.item.id,style:{marginBottom:8}},
          h('div',{style:{fontSize:12,fontWeight:600,color:T.meta,padding:'6px 0 2px'}},g.item.name),
          g.entries.map(entryRow))):h('div',{style:{padding:'10px 0',fontSize:13.5,color:T.sub,lineHeight:1.5}},'No routine items with recent updates yet — add channels, accounts, or sites in My Routine first.'),
        h(PrimaryBtn,{T,label:'Ask '+chatName()+'',disabled:!(anyMode&&sel.size),style:{margin:'16px 0 0',width:'100%'},onClick:doClaudeRoutine}),
        h('div',{style:{fontSize:11.5,color:T.sub,textAlign:'center',margin:'10px 0 4px',lineHeight:1.5}},'Opens the '+chatName()+' app if installed, otherwise '+chatSite()+'. The full list is copied to your clipboard as a backup.')));
  }else if(!ready){
    const prov=S.aiProvider||'openrouter';
    const isGem=prov==='gemini';
    body=h('div',{style:{padding:'0 20px'}},
      h('div',{style:{display:'flex',gap:8,marginBottom:14,flexWrap:'wrap'}},
        chip(''+chatName()+' app',false,()=>{update(d=>({...d,settings:{...d.settings,aiProvider:'claude'}}));toastFn('AI now opens in the '+chatName()+' app — no key needed')}),
        chip('OpenRouter',!isGem,()=>update(d=>({...d,settings:{...d.settings,aiProvider:'openrouter'}}))),
        chip('Google Gemini',isGem,()=>update(d=>({...d,settings:{...d.settings,aiProvider:'gemini'}})))),
      h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,marginBottom:12,padding:'10px 12px',borderRadius:skR(10),background:T.card}},'✦ Tip: pick "'+chatName()+' app" above to use Summarize, Translate, Rewrite, and Ask with no API key at all — each opens ready-made in the '+chatName()+' app.'),
      h('div',{style:{fontSize:14,color:T.meta,lineHeight:1.55,marginBottom:14}},
        isGem?'Connect a free Google Gemini API key to unlock AI summaries, translation (Telugu, Hindi & more), rewriting, and Q&A. Create one in seconds at ':'Connect a free OpenRouter API key to unlock AI summaries, translation (Telugu, Hindi & more), rewriting, and Q&A. Create one in seconds at ',
        isGem?h('a',{href:'https://aistudio.google.com/apikey',target:'_blank',rel:'noopener',style:{color:T.accent}},'aistudio.google.com/apikey')
             :h('a',{href:'https://openrouter.ai/keys',target:'_blank',rel:'noopener',style:{color:T.accent}},'openrouter.ai/keys'),'.'),
      h('input',{value:keyDraft,onChange:e=>setKeyDraft(e.target.value),placeholder:isGem?'AIza…':'sk-or-v1-…',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
        style:{width:'100%',padding:'13px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14,fontFamily:'ui-monospace,monospace'}}),
      h(PrimaryBtn,{T,label:'Save key',disabled:!keyDraft.trim(),style:{margin:'14px 0 0',width:'100%'},onClick:()=>{update(d=>({...d,settings:{...d.settings,[isGem?'geminiKey':'aiKey']:keyDraft.trim()}}));toastFn('AI connected')}}),
      h('div',{style:{display:'flex',alignItems:'center',gap:10,margin:'18px 0 4px'}},h('div',{style:{flex:1,height:1,background:T.hair}}),h('span',{style:{fontSize:12,color:T.sub}},'or, no key needed'),h('div',{style:{flex:1,height:1,background:T.hair}})),
      h(ARow,{T,icon:Icons.send(20),label:ctx?'Use the '+chatName()+' app instead':'Open in '+chatName()+'',sub:'Send commands to '+chatName()+' with your own account',onClick:()=>{setClaudeText('');setView('claude')}}),
      ctx?null:h(ARow,{T,icon:Icons.folder(20),label:'Ask '+chatName()+' about my library',sub:'Q&A across everything you\'ve saved',onClick:()=>{setClaudeText('');setView('claudeLib')}}),
      ctx?null:h(ARow,{T,icon:Icons.newspaper(20),label:'Ask '+chatName()+' about my routine',sub:'Transcript, summary, or newsletter',onClick:()=>{setView('claudeRoutine')}}));
  }else if(busy){
    body=h('div',{style:{padding:'30px 20px',display:'flex',flexDirection:'column',alignItems:'center',gap:14}},
      h(Spinner,{T,size:26}),
      h('div',{style:{fontSize:14.5,color:T.meta}},busy),
      h('div',{style:{fontSize:12,color:T.sub}},aiModelLabel(S)),
      h('button',{onClick:onClose,className:'act95',style:{marginTop:6,color:T.danger,fontSize:14,fontWeight:500,padding:'8px 18px'}},'Cancel'));
  }else if(view==='result'&&result){
    body=h('div',null,backBtn,
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:8}},result.kind+(result.lang?' · '+result.lang:'')),
        h('div',{className:'rc',style:{fontFamily:fontCss(S.font),fontSize:16,lineHeight:1.62,color:T.fg,whiteSpace:'pre-wrap',maxHeight:'46vh',overflowY:'auto',padding:'14px 16px',background:T.card,borderRadius:skR(12),userSelect:'text',WebkitUserSelect:'text'}},result.text),
        h('div',{style:{display:'flex',justifyContent:'space-around',marginTop:14}},
          h('button',{onClick:listen,className:'act95',style:{color:speaking?T.accent:T.meta,display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5}},speaking?Icons.pause(20):Icons.headphones(20),speaking?'Stop':'Listen'),
          h('button',{onClick:()=>{copyText(result.text);toastFn('Copied')},className:'act95',style:{color:T.meta,display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5}},Icons.copy(20),'Copy'),
          h('button',{onClick:()=>shareText(ctx?ctx.title:'AI',result.text,ctx?ctx.url:''),className:'act95',style:{color:T.meta,display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5}},Icons.share(20),'Share'),
          ctx?h('button',{onClick:()=>{onSaveNote(ctx,result.kind,result.text);},className:'act95',style:{color:T.meta,display:'flex',flexDirection:'column',alignItems:'center',gap:4,fontSize:11.5}},Icons.note(20),'To Notes'):null),
        result.saved?h('div',{style:{marginTop:14,fontSize:12.5,color:T.sub,textAlign:'center'}},'Already saved to your library'):
        (result.translation||result.rewrite||result.transcript)&&ctx?h(PrimaryBtn,{T,style:{margin:'16px 0 0',width:'100%'},label:'Save as new article',onClick:()=>onSaveCopy(ctx,result)}):null));
  }else if(view==='langs'){
    body=h('div',null,backBtn,
      h('div',{style:{padding:'0 20px 4px',fontSize:14,color:T.meta}},'Translate this article into:'),
      h('div',{style:{display:'flex',flexWrap:'wrap',gap:8,padding:'10px 20px'}},
        AI_LANGS.map(l=>chip(l,false,()=>doTranslate(l)))));
  }else if(view==='styles'){
    body=h('div',null,backBtn,
      REWRITE_STYLES.map(st=>h(ARow,{key:st[0],T,icon:Icons.pencil(20),label:st[0],sub:st[1],onClick:()=>doRewrite(st)})));
  }else if(view==='ask'){
    body=h('div',null,backBtn,
      h('div',{style:{padding:'0 20px'}},
        ctx?h('div',{style:{fontSize:12.5,color:T.sub,marginBottom:10,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},'About: '+ctx.title):null,
        h('textarea',{value:question,onChange:e=>setQuestion(e.target.value),rows:3,placeholder:ctx?'e.g. What are the main arguments?':'Ask anything…',autoFocus:true,
          style:{width:'100%',padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15,lineHeight:1.5,resize:'none',fontFamily:UIF}}),
        h(PrimaryBtn,{T,label:'Ask AI',disabled:!question.trim(),style:{margin:'12px 0 0',width:'100%'},onClick:doAsk})));
  }else if(view==='addRoutine'){
    body=h('div',null,backBtn,
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:13,color:T.meta,marginBottom:10,lineHeight:1.45}},'Describe a channel, account, or paste a link — the AI will figure out what it is and add it to My Routine.'),
        h('textarea',{value:routineText,onChange:e=>setRoutineText(e.target.value),rows:3,placeholder:'e.g. Vaibhav Sisinty’s YouTube channel, or @mufaddal_vohra, or a link',autoFocus:true,
          style:{width:'100%',padding:'12px 14px',borderRadius:skR(11),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:15,lineHeight:1.5,resize:'none',fontFamily:UIF}}),
        h(PrimaryBtn,{T,label:'Find it',disabled:!routineText.trim(),style:{margin:'12px 0 0',width:'100%'},onClick:doResolveRoutine})));
  }else if(view==='addRoutineConfirm'&&routinePick){
    const groups=(brief&&brief.groups)||[];
    const KIND_LABEL={youtube:'YouTube channel',telegram:'Telegram channel',rss:'RSS / News feed',link:'Site / app'};
    body=h('div',null,
      h('button',{onClick:()=>{setRoutinePick(null);setView('addRoutine')},className:'act95',style:{display:'flex',alignItems:'center',gap:5,color:T.accent,fontSize:14.5,fontWeight:500,padding:'2px 20px 10px'}},Icons.back(16),'Try again'),
      h('div',{style:{padding:'0 20px 6px'}},
        h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'12px 14px',borderRadius:skR(12),background:T.card}},
          h('span',{style:{color:T.accent,display:'flex',flexShrink:0}},Icons.ai(20)),
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:15.5,fontWeight:600,color:T.fg,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},routinePick.name),
            h('div',{style:{fontSize:12,color:T.sub,marginTop:2}},KIND_LABEL[routinePick.kind])))),
      groups.length?h('div',{style:{padding:'10px 20px 4px'}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:8}},'Group'),
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto'}},
          chip('No group',routinePick.groupId===null,()=>setRoutinePick(p=>({...p,groupId:null}))),
          groups.map(g=>chip(g.name,routinePick.groupId===g.id,()=>setRoutinePick(p=>({...p,groupId:g.id}))))))
        :null,
      h('div',{style:{padding:'16px 20px 0'}},h(PrimaryBtn,{T,label:'Add to My Routine',onClick:doAddRoutine})));
  }else if(!ctx){
    body=h('div',null,
      error?h('div',{style:{margin:'0 20px 12px',padding:'11px 14px',borderRadius:skR(10),background:T.card,fontSize:13,color:T.danger,lineHeight:1.45}},error):null,
      h(ARow,{T,icon:Icons.send(20),label:'Open in '+chatName()+'',sub:'Send any command to the '+chatName()+' app — no API key',onClick:()=>{setClaudeText('');setView('claude')}}),
      h(ARow,{T,icon:Icons.folder(20),label:'Ask '+chatName()+' about my library',sub:'Q&A across everything you\'ve saved — no API key',onClick:()=>{setClaudeText('');setView('claudeLib')}}),
      h(ARow,{T,icon:Icons.newspaper(20),label:'Ask '+chatName()+' about my routine',sub:'Transcript, summary, or newsletter from what you follow',onClick:()=>{setView('claudeRoutine')}}),
      h(ARow,{T,icon:Icons.ai(20),label:'Ask AI anything',sub:'Chat with the built-in AI'+(ready?'':' (needs a key)'),onClick:()=>setView('ask')}),
      h(ARow,{T,icon:Icons.sun(20),label:'Add to My Routine',sub:'Follow a channel, account, or site',onClick:()=>{setRoutineText('');setRoutinePick(null);setView('addRoutine')}}));
  }else{
    body=h('div',null,
      h('div',{style:{padding:'0 20px 10px'}},
        h('div',{style:{fontFamily:"'Lora',Georgia,serif",fontSize:15.5,fontWeight:600,lineHeight:1.35}},ctx.title),
        article?null:h('button',{onClick:()=>setCtx(null),style:{fontSize:12.5,color:T.accent,marginTop:4}},'Choose a different article')),
      h('div',{style:{padding:'0 20px 12px'}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:7}},'Reply language'),
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto'}},
          ['English','Telugu','Hindi'].concat(AI_LANGS.filter(l=>!['English','Telugu','Hindi'].includes(l)).slice(0,4)).map(l=>chip(l,outLang===l,()=>setLang(l))))),
      error?h('div',{style:{margin:'0 20px 12px',padding:'11px 14px',borderRadius:skR(10),background:T.card,fontSize:13,color:T.danger,lineHeight:1.45}},error):null,
      isVid?[
        h(ARow,{key:'sum',T,icon:Icons.notes(20),label:'Summarize',sub:'Key points + takeaway in '+outLang,onClick:doSummarize}),
        h(ARow,{key:'ask',T,icon:Icons.ai(20),label:'Ask about this video',sub:'Any question, answered from the video',onClick:()=>setView('ask')}),
        h(ARow,{key:'cl',T,icon:Icons.send(20),label:'Open in '+chatName()+'',sub:'Hand this video to the '+chatName()+' app — no API key',onClick:()=>{setClaudeText('');setView('claude')}})
      ]:[
        h(ARow,{key:'sum',T,icon:Icons.notes(20),label:'Summarize',sub:'Key points + takeaway in '+outLang,onClick:doSummarize}),
        h(ARow,{key:'tl',T,icon:Icons.globe(20),label:'Translate',sub:'Telugu, Hindi, and many more',onClick:()=>setView('langs')}),
        h(ARow,{key:'rw',T,icon:Icons.pencil(20),label:'Rewrite',sub:'Simplify · Shorten · Change tone',onClick:()=>setView('styles')}),
        h(ARow,{key:'ask',T,icon:Icons.ai(20),label:'Ask about this article',sub:'Any question, answered from the text',onClick:()=>setView('ask')}),
        h(ARow,{key:'cl',T,icon:Icons.send(20),label:'Open in '+chatName()+'',sub:'Hand this article to the '+chatName()+' app — no API key',onClick:()=>{setClaudeText('');setView('claude')}})
      ]);
  }

  return h(Sheet,{T,onClose:busy?()=>{}:onClose,title:'✦ AI Assistant',maxH:'92%'},
    body,
    ready&&!busy?h('div',{style:{padding:'14px 20px 0',fontSize:11.5,color:T.sub,textAlign:'center'}},
      usingClaude?'Opens in the '+chatName()+' app — free, no API key. Change in Settings → AI.':'Model: '+aiModelLabel(S)+' — change in Settings'):null);
}

/* ============================== password vault panel ============================== */
function VaultPanel({T,vault,onChange,session}){
  const [,force]=useState(0);
  const rerender=()=>force(x=>x+1);
  const s=session.current;
  const [p1,setP1]=useState('');
  const [p2,setP2]=useState('');
  const [verr,setVerr]=useState('');
  const [vbusy,setVbusy]=useState(false);
  const [form,setForm]=useState(null);
  const [reveal,setReveal]=useState({});
  const [confirmReset,setConfirmReset]=useState(false);
  const inp=(v,set,ph,type)=>h('input',{value:v,onChange:e=>set(e.target.value),placeholder:ph,type:type||'text',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
    style:{width:'100%',padding:'11px 13px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14,marginTop:8}});
  const btn=(label,onClick,opts)=>h('button',{onClick,disabled:!!(opts&&opts.dis),className:'act98',style:{display:'block',width:'100%',padding:'13px',borderRadius:skR(11),background:(opts&&opts.ghost)?T.card:T.fg,color:(opts&&opts.ghost)?T.fg:T.bg,fontSize:15,fontWeight:600,textAlign:'center',marginTop:10,opacity:(opts&&opts.dis)?0.45:1}},label);
  const saveEntries=async entries=>{
    setVbusy(true);setVerr('');
    try{const blob=await vaultEncrypt(s.pass,entries);s.entries=entries;onChange(blob)}
    catch(e){setVerr('Could not encrypt — try again')}
    setVbusy(false);rerender();
  };
  if(!window.crypto||!crypto.subtle)
    return h('div',{style:{fontSize:13,color:T.sub,padding:'8px 0'}},'The password vault needs a secure (HTTPS) connection.');
  if(!vault){
    return h('div',null,
      h('div',{style:{fontSize:13,color:T.meta,lineHeight:1.55}},'Create a passcode-protected vault for your site logins. Everything is encrypted on this device with AES-256 and never leaves it. If you forget the passcode, the vault cannot be recovered.'),
      inp(p1,setP1,'Choose a passcode (min 4 characters)','password'),
      inp(p2,setP2,'Repeat passcode','password'),
      verr?h('div',{style:{fontSize:13,color:T.danger,marginTop:8}},verr):null,
      btn(vbusy?'Creating…':'Create vault',async()=>{
        if(p1.length<4){setVerr('Passcode must be at least 4 characters');return}
        if(p1!==p2){setVerr('Passcodes don\'t match');return}
        setVbusy(true);setVerr('');
        try{const blob=await vaultEncrypt(p1,[]);session.current={unlocked:true,pass:p1,entries:[]};onChange(blob);setP1('');setP2('')}
        catch(e){setVerr('Could not create the vault')}
        setVbusy(false);rerender();
      },{dis:vbusy}));
  }
  if(!s.unlocked){
    return h('div',null,
      h('div',{style:{fontSize:13,color:T.meta}},'Vault is locked.'),
      inp(p1,setP1,'Passcode','password'),
      verr?h('div',{style:{fontSize:13,color:T.danger,marginTop:8}},verr):null,
      btn(vbusy?'Unlocking…':'Unlock',async()=>{
        setVbusy(true);setVerr('');
        try{const entries=await vaultDecrypt(p1,vault);session.current={unlocked:true,pass:p1,entries};setP1('')}
        catch(e){setVerr('Wrong passcode')}
        setVbusy(false);rerender();
      },{dis:vbusy||!p1}),
      h('button',{onClick:()=>{if(confirmReset){onChange(null);session.current={};setConfirmReset(false);rerender()}else setConfirmReset(true)},className:'act98',
        style:{display:'block',width:'100%',padding:'12px',marginTop:6,color:T.danger,fontSize:13.5,textAlign:'center'}},
        confirmReset?'Tap again — this erases ALL saved passwords':'Forgot passcode? Reset vault'));
  }
  const entries=s.entries||[];
  const startForm=ent=>{setForm(ent?{id:ent.id,site:ent.site,user:ent.user,pass:ent.pass}:{site:'',user:'',pass:''})};
  return h('div',null,
    form?h('div',{style:{border:'1px solid '+T.hair,borderRadius:skR(12),padding:'4px 14px 14px',marginBottom:12}},
      inp(form.site,v=>setForm({...form,site:v}),'Site (e.g. eenadu.net)'),
      inp(form.user,v=>setForm({...form,user:v}),'Username / email'),
      inp(form.pass,v=>setForm({...form,pass:v}),'Password','password'),
      btn(vbusy?'Saving…':'Save password',()=>{
        if(!form.site.trim())return;
        const ent={id:form.id||uid(),site:form.site.trim(),user:form.user.trim(),pass:form.pass};
        saveEntries(form.id?entries.map(x=>x.id===form.id?ent:x):entries.concat([ent])).then(()=>setForm(null));
      },{dis:vbusy}),
      btn('Cancel',()=>setForm(null),{ghost:true}))
    :btn('+ Add password',()=>startForm(null),{ghost:true}),
    entries.map(ent=>h('div',{key:ent.id,style:{borderBottom:'1px solid '+T.hair,padding:'12px 2px'}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8}},
        h('img',{src:faviconUrl(ent.site),alt:'',style:{width:18,height:18,borderRadius:4,flexShrink:0},onError:e=>{e.target.style.display='none'}}),
        h('div',{style:{flex:1,fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},ent.site),
        h('button',{onClick:()=>startForm(ent),className:'act90',style:{color:T.sub,padding:6}},Icons.pencil(16)),
        h('button',{onClick:()=>saveEntries(entries.filter(x=>x.id!==ent.id)),className:'act90',style:{color:T.danger,padding:6}},Icons.trash(16))),
      h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:6}},
        h('div',{style:{flex:1,fontSize:13,color:T.meta,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},ent.user||'—'),
        ent.user?h('button',{onClick:()=>copyText(ent.user),className:'act90',style:{color:T.accent,fontSize:12,fontWeight:600}},'Copy'):null),
      h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:4}},
        h('div',{style:{flex:1,fontSize:13,color:T.meta,fontFamily:'ui-monospace,monospace',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},reveal[ent.id]?ent.pass:'••••••••'),
        h('button',{onClick:()=>setReveal(r=>({...r,[ent.id]:!r[ent.id]})),className:'act90',style:{color:T.sub,fontSize:12,fontWeight:600}},reveal[ent.id]?'Hide':'Show'),
        h('button',{onClick:()=>copyText(ent.pass),className:'act90',style:{color:T.accent,fontSize:12,fontWeight:600}},'Copy')))),
    entries.length===0&&!form?h('div',{style:{fontSize:13,color:T.sub,padding:'10px 0'}},'No passwords saved yet.'):null,
    verr?h('div',{style:{fontSize:13,color:T.danger,marginTop:8}},verr):null,
    btn('Lock vault',()=>{session.current={};rerender()},{ghost:true}));
}

/* ============================== saved sites manager ============================== */
function SitesManager({T,sites,onSites,onOpen}){
  const [form,setForm]=useState(null); // {id?,name,url}
  const [del,setDel]=useState(null); // site pending delete confirmation
  const move=(i,d)=>onSites(list=>{const a=list.slice();const j=i+d;if(j<0||j>=a.length)return list;const t=a[i];a[i]=a[j];a[j]=t;return a});
  const save=()=>{
    const u=normalizeUrl(form.url);
    const name=form.name.trim()||domainOf(u)||form.url;
    if(!u)return;
    if(form.id)onSites(list=>list.map(x=>x.id===form.id?{...x,name,url:u}:x));
    else onSites(list=>list.concat([{id:uid(),name,url:u}]));
    setForm(null);
  };
  return h('div',null,
    sites.map((st,i)=>h('div',{key:st.id,style:{display:'flex',alignItems:'center',gap:10,padding:'11px 0',borderBottom:'1px solid '+T.hair}},
      h('img',{src:faviconUrl(st.url),alt:'',style:{width:22,height:22,borderRadius:skR(5),flexShrink:0},onError:e=>{e.target.style.display='none'}}),
      h('button',{onClick:()=>onOpen(st.url),style:{flex:1,minWidth:0,textAlign:'left',color:T.fg}},
        h('span',{style:{display:'block',fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},st.name),
        h('span',{style:{display:'block',fontSize:11.5,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},st.url)),
      h('button',{onClick:()=>move(i,-1),disabled:i===0,'aria-label':'Move up',className:'act90',style:{color:T.sub,width:34,height:40,display:'flex',alignItems:'center',justifyContent:'center',fontSize:15,opacity:i===0?0.3:1}},'▲'),
      h('button',{onClick:()=>move(i,1),disabled:i===sites.length-1,'aria-label':'Move down',className:'act90',style:{color:T.sub,width:34,height:40,display:'flex',alignItems:'center',justifyContent:'center',fontSize:15,opacity:i===sites.length-1?0.3:1}},'▼'),
      h('button',{onClick:()=>setForm({id:st.id,name:st.name,url:st.url}),'aria-label':'Edit '+st.name,className:'act90',style:{color:T.sub,width:40,height:40,display:'flex',alignItems:'center',justifyContent:'center'}},Icons.pencil(17)),
      h('span',{style:{width:12,flexShrink:0}}), // keep Delete clear of Edit
      h('button',{onClick:()=>setDel(st),'aria-label':'Delete '+st.name,className:'act90',style:{color:T.danger,width:40,height:40,display:'flex',alignItems:'center',justifyContent:'center'}},Icons.trash(17)))),
    del?h(Sheet,{T,onClose:()=>setDel(null),title:'Delete site?',z:96},
      h('div',{style:{padding:'2px 20px 4px',fontSize:14.5,color:T.meta,lineHeight:1.5}},'“'+del.name+'” will be removed from your saved sites.'),
      h(PrimaryBtn,{T,danger:true,label:'Delete site',onClick:()=>{onSites(list=>list.filter(x=>x.id!==del.id));setDel(null)}}),
      h('button',{onClick:()=>setDel(null),className:'act98',style:{display:'block',width:'100%',padding:'14px',marginTop:2,color:T.fg,fontSize:15,fontWeight:500,textAlign:'center'}},'Cancel')):null,
    form?h('div',{style:{border:'1px solid '+T.hair,borderRadius:skR(12),padding:'4px 14px 14px',marginTop:12}},
      h('input',{value:form.name,onChange:e=>setForm({...form,name:e.target.value}),placeholder:'Name (e.g. Eenadu)',
        style:{width:'100%',padding:'11px 13px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14,marginTop:8}}),
      h('input',{value:form.url,onChange:e=>setForm({...form,url:e.target.value}),placeholder:'https://…',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
        onKeyDown:e=>{if(e.key==='Enter')save()},
        style:{width:'100%',padding:'11px 13px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14,marginTop:8}}),
      h('div',{style:{display:'flex',gap:10,marginTop:10}},
        h('button',{onClick:save,disabled:!normalizeUrl(form.url),className:'act98',style:{flex:1,padding:'12px',borderRadius:skR(10),background:T.fg,color:T.bg,fontSize:14,fontWeight:600,opacity:normalizeUrl(form.url)?1:0.45}},form.id?'Save':'Add site'),
        h('button',{onClick:()=>setForm(null),className:'act98',style:{flex:1,padding:'12px',borderRadius:skR(10),background:T.card,color:T.fg,fontSize:14,fontWeight:600}},'Cancel')))
    :h('button',{onClick:()=>setForm({name:'',url:''}),className:'act98',style:{display:'block',width:'100%',padding:'12px',borderRadius:skR(11),background:T.card,color:T.fg,fontSize:14,fontWeight:600,textAlign:'center',marginTop:12}},'+ Add a site'));
}

/* ============================== in-app browser ============================== */
/* Opening a bookmark hands off to the system browser, which on iOS often means
   the PWA is evicted and cold-starts when you come back. We leave a short-lived
   breadcrumb so a quick return reopens the Browser instead of the home page. */
const BROWSER_RETURN_KEY='insta_browser_return';
const BROWSER_RETURN_MS=1800000; // 30 minutes
function markBrowserReturn(){try{localStorage.setItem(BROWSER_RETURN_KEY,JSON.stringify({at:Date.now()}))}catch(e){}}
function clearBrowserReturn(){try{localStorage.removeItem(BROWSER_RETURN_KEY)}catch(e){}}
function shouldRestoreBrowser(){
  try{const m=JSON.parse(localStorage.getItem(BROWSER_RETURN_KEY)||'null');
    return!!(m&&m.at&&Date.now()-m.at<BROWSER_RETURN_MS)}catch(e){return false}
}
/* Visit log powering "Most visited" and History. Local only, capped. */
function recordBrowserVisit(list,url,name){
  const arr=Array.isArray(list)?list.slice():[];
  const i=arr.findIndex(x=>x.url===url);
  if(i>=0)arr[i]={...arr[i],name:name||arr[i].name,at:Date.now(),count:(arr[i].count||1)+1};
  else arr.push({url,name:name||domainOf(url)||url,at:Date.now(),count:1});
  arr.sort((a,b)=>(b.at||0)-(a.at||0));
  return arr.slice(0,300);
}

/* One saved link. A row rather than a tile: the same 44px-plus tap target, but
   it carries the domain and when you were last there, and eight of them fit in
   the space four tiles used to take. */

/* ============================== e-paper -> PDF ============================== */
/* Newspaper e-papers (Eenadu etc.) show a page at a time. This reads the viewer page,
   finds the page images, downloads them and stitches one PDF you can save or share.
   Everything runs on the device; fetches go via your own feed proxy when one is set. */
const IMG_RE=/(?:https?:)?\/\/[^"'\s)<>\\]+?\.(?:jpe?g|png|webp)(?:\?[^"'\s)<>\\]*)?|["'(]((?:\.{0,2}\/)?[^"'\s)<>\\:]+?\.(?:jpe?g|png|webp)(?:\?[^"'\s)<>\\]*)?)/gi;
function epaperProxied(u){
  const base=getFeedProxy();
  if(base)return base.includes('url=')?base.replace(/url=.*$/,'url=')+encodeURIComponent(u):base+(base.includes('?')?'&':'?')+'url='+encodeURIComponent(u);
  return'https://corsproxy.io/?url='+encodeURIComponent(u);
}
async function epaperGet(u,kind,ms){
  const tries=[u,epaperProxied(u)];let last;
  for(const t of tries){
    try{const res=await fetchWithTimeout(t,{},ms||25000);if(!res.ok)throw new Error('http '+res.status);return kind==='blob'?await res.blob():await res.text()}catch(e){last=e}
  }
  throw last||new Error('unreachable');
}
function epaperFindImages(html,pageUrl){
  const out=[],seen=new Set();
  let m;IMG_RE.lastIndex=0;
  while((m=IMG_RE.exec(html))){
    let raw=m[1]||m[0];if(/^["'(]/.test(raw))raw=raw.slice(1);
    raw=raw.replace(/\\\//g,'/');
    let abs;try{abs=new URL(raw.startsWith('//')?'https:'+raw:raw,pageUrl).href}catch(e){continue}
    if(/logo|icon|sprite|favicon|banner|avatar|button|loader|spinner|\bad[s_-]/i.test(abs))continue;
    if(seen.has(abs))continue;seen.add(abs);out.push(abs);
  }
  return out;
}
const blobToImg=blob=>new Promise((res,rej)=>{const u=URL.createObjectURL(blob),im=new Image();im.onload=()=>res({im,u});im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('not an image'))};im.src=u});
/* Re-encode every page as a plain JPEG (what a PDF can embed directly), capped in size. */
async function epaperPageJpeg(blob){
  const{im,u}=await blobToImg(blob);
  const k=Math.min(1,1700/Math.max(im.naturalWidth,1)),w=Math.round(im.naturalWidth*k),hh=Math.round(im.naturalHeight*k);
  const c=document.createElement('canvas');c.width=w;c.height=hh;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,hh);x.drawImage(im,0,0,w,hh);URL.revokeObjectURL(u);
  const jb=await new Promise(r=>c.toBlob(r,'image/jpeg',0.82));
  return{w,h:hh,bytes:new Uint8Array(await jb.arrayBuffer())};
}
/* Minimal PDF writer: one JPEG per page, page size = image size in points. */
function epaperBuildPdf(pages){
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;
  const push=b=>{const a=typeof b==='string'?enc.encode(b):b;parts.push(a);len+=a.length};
  const obj=(n,body)=>{offs[n]=len;push(n+' 0 obj\n');if(typeof body==='string')push(body);else body.forEach(push);push('\nendobj\n')};
  const N=pages.length;
  push('%PDF-1.4\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Count '+N+' /Kids ['+pages.map((p,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
  pages.forEach((p,i)=>{
    const pg=3+i*3,im=pg+1,ct=pg+2,cs='q '+p.w+' 0 0 '+p.h+' 0 0 cm /Im0 Do Q';
    obj(pg,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+p.w+' '+p.h+'] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+ct+' 0 R >>');
    obj(im,['<< /Type /XObject /Subtype /Image /Width '+p.w+' /Height '+p.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.bytes.length+' >>\nstream\n',p.bytes,'\nendstream']);
    obj(ct,'<< /Length '+cs.length+' >>\nstream\n'+cs+'\nendstream');
  });
  const xref=len,total=3+N*3;
  push('xref\n0 '+total+'\n0000000000 65535 f \n');
  for(let n=1;n<total;n++)push(String(offs[n]).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+total+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');
  return new Blob(parts,{type:'application/pdf'});
}
function EpaperSheet({T,startUrl,onClose}){
  const [url,setUrl]=useState(startUrl||'');
  const [list,setList]=useState('');
  const [msg,setMsg]=useState('');
  const [busy,setBusy]=useState(false);
  const [pdf,setPdf]=useState(null); // {blob,url,name,pages}
  const inpS={width:'100%',padding:'11px 13px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14,marginTop:8};
  const find=async()=>{
    const u=normalizeUrl(url);if(!u){setMsg('Paste the e-paper page address first');return}
    setBusy(true);setMsg('Reading the page…');setPdf(null);
    try{
      const html=await epaperGet(u,'text');
      const imgs=epaperFindImages(html,u);
      setList(imgs.join('\n'));
      setMsg(imgs.length?('Found '+imgs.length+' image'+(imgs.length>1?'s':'')+'. Remove any that aren’t newspaper pages, then build.'):'No page images found in that page. If the paper loads its pages with scripts, paste the page image addresses below, one per line.');
    }catch(e){setMsg('Couldn’t open that page ('+(e.message||'blocked')+'). Set a feed proxy in Settings → Behavior, or paste the page image addresses below.')}
    setBusy(false);
  };
  const build=async()=>{
    const urls=list.split(/\s+/).map(x=>x.trim()).filter(x=>/^https?:\/\//i.test(x));
    if(!urls.length){setMsg('Add at least one page image address');return}
    setBusy(true);setPdf(null);
    const pages=[];let bad=0;
    for(let i=0;i<urls.length;i++){
      setMsg('Downloading page '+(i+1)+' of '+urls.length+'…');
      try{pages.push(await epaperPageJpeg(await epaperGet(urls[i],'blob',40000)))}catch(e){bad++}
    }
    if(!pages.length){setMsg('None of those images could be downloaded. The site probably blocks it — a feed proxy that allows the host is needed.');setBusy(false);return}
    const blob=epaperBuildPdf(pages),d=new Date();
    const name='epaper-'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'.pdf';
    setPdf({blob,url:URL.createObjectURL(blob),name,pages:pages.length});
    setMsg('PDF ready · '+pages.length+' pages · '+(blob.size/1048576).toFixed(1)+' MB'+(bad?' · '+bad+' page'+(bad>1?'s':'')+' skipped':''));
    setBusy(false);
  };
  const share=async()=>{
    try{const f=new File([pdf.blob],pdf.name,{type:'application/pdf'});
      if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:pdf.name});return}}catch(e){if(e&&e.name==='AbortError')return}
    window.open(pdf.url,'_blank');
  };
  return h(Sheet,{T,onClose,title:'E-paper to PDF',maxH:'90%',z:97},
    h('div',{style:{padding:'0 18px 16px'}},
      h('div',{style:{fontSize:13,color:T.sub,lineHeight:1.5}},'Paste the e-paper page address. The app finds every page image, downloads them and joins them into one PDF.'),
      h('input',{value:url,onChange:e=>setUrl(e.target.value),placeholder:'https://epaper.eenadu.net/…',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,style:inpS}),
      h(PrimaryBtn,{T,label:busy?'Working…':'Find pages',disabled:busy,onClick:find}),
      list||msg?h('textarea',{value:list,onChange:e=>setList(e.target.value),placeholder:'Page image addresses, one per line',rows:7,autoCapitalize:'none',spellCheck:false,
        style:Object.assign({},inpS,{fontSize:12,fontFamily:'ui-monospace,monospace',resize:'vertical'})}):null,
      msg?h('div',{style:{fontSize:13,color:T.meta,lineHeight:1.5,marginTop:10}},msg):null,
      list.trim()?h(PrimaryBtn,{T,label:'Build PDF',disabled:busy,onClick:build}):null,
      pdf?h(PrimaryBtn,{T,label:'Save / share PDF',onClick:share}):null));
}
function BookmarkRow({T,site,sub,onOpen,onPress,onMenu,editing,lifted,ghost,targeted}){
  return h('div',{'data-bm':site.id,style:{position:'relative',opacity:ghost?0.3:1,
    transform:lifted?'scale(1.03)':'none',transition:'transform 150ms ease',zIndex:lifted?6:undefined,
    boxShadow:lifted?'0 10px 26px rgba(0,0,0,.4)':'none',borderRadius:skR(12),
    background:lifted?T.card:'transparent',touchAction:lifted?'none':undefined}},
    targeted?h('span',{style:{position:'absolute',left:0,right:0,top:-2,height:2,background:T.accent,borderRadius:2,pointerEvents:'none'}}):null,
    h('div',{style:{display:'flex',alignItems:'center',gap:11,paddingRight:2}},
      editing?h('span',{style:{display:'flex',alignItems:'center',justifyContent:'center',width:22,height:46,flexShrink:0,color:T.sub,cursor:'grab',touchAction:'none'},
        onTouchStart:onPress,onMouseDown:onPress},Icons.drag(14)):null,
      h('button',{onClick:onOpen,onTouchStart:editing?undefined:onPress,onMouseDown:editing?undefined:onPress,className:'act98',
        style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:11,padding:'7px 0',textAlign:'left',color:T.fg,background:'none'}},
        h(SiteIcon,{T,url:site.url,name:site.name,size:22,plate:34}),
        h('span',{style:{flex:1,minWidth:0}},
          h('span',{style:{display:'block',fontSize:14.5,fontWeight:600,lineHeight:1.3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},site.name),
          h('span',{style:{display:'block',fontSize:11.5,color:T.sub,lineHeight:1.35,marginTop:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},sub))),
      h('button',{onClick:onMenu,'aria-label':'Actions for '+site.name,className:'act90',
        style:{display:'flex',alignItems:'center',justifyContent:'center',width:38,height:44,flexShrink:0,color:T.sub}},Icons.dots(17))));
}

/* swipe in from the left edge to leave a full-screen screen (like iOS back) */
function edgeSwipe(onBack){
  const st={x:0,y:0,on:false};
  return{
    onTouchStart:e=>{const t=e.touches[0];st.on=t.clientX<24;st.x=t.clientX;st.y=t.clientY},
    onTouchEnd:e=>{if(!st.on)return;st.on=false;const t=e.changedTouches[0];const dx=t.clientX-st.x,dy=Math.abs(t.clientY-st.y);if(dx>80&&dy<60){vibrate(8);onBack()}}
  };
}
window.instaEdgeSwipe=edgeSwipe;
function Browser({T,sites,onSites,folders,onFolders,history,onHistory,vault,onChangeVault,session,initialUrl,initialInApp,onClose,onMenu,agentProps}){
  const [input,setInput]=useState('');
  const [inApp,setInApp]=useState(null); // {url} — in-app browser + Browser Agent (browser.js)
  const [vaultOpen,setVaultOpen]=useState(false);
  const [addForm,setAddForm]=useState(null); // {name,url,folderId}
  const [actSite,setActSite]=useState(null);
  const [moveSite,setMoveSite]=useState(null);
  const [editSite,setEditSite]=useState(null);
  const [mkFolder,setMkFolder]=useState(null);
  const [fName,setFName]=useState('');
  const [confirm,setConfirm]=useState(null); // {kind:'folder'|'site',...} — nothing is deleted without this
  const [histOpen,setHistOpen]=useState(false);
  const [epaper,setEpaper]=useState(null); // {url}
  const [histQ,setHistQ]=useState('');
  const [shSheet,setShSheet]=useState(null); // 'shields' | 'clear' — Privacy & Shields for Safari
  const SXa=window.InstaShields;const aS=(agentProps&&agentProps.S)||{};const aUpdate=agentProps&&agentProps.update;
  if(SXa)SXa.sync(aS);
  const setA=p=>aUpdate&&aUpdate(d=>({...d,settings:{...d.settings,...p}}));
  const priv=!!(SXa&&SXa.cfg().incognito);
  /* Renaming, deleting and reordering live behind this toggle, so the default
     screen is links only — no red trash can one mis-tap from your bookmarks. */
  const [editMode,setEditMode]=useState(false);
  const [bClosed,setBClosed]=useState(()=>{try{return new Set(JSON.parse(localStorage.getItem('insta_browser_collapsed')||'[]'))}catch(e){return new Set()}});
  const toggleB=key=>setBClosed(prev=>{const n=new Set(prev);n.has(key)?n.delete(key):n.add(key);try{localStorage.setItem('insta_browser_collapsed',JSON.stringify([...n]))}catch(e){}return n});
  const hist=Array.isArray(history)?history:[];
  const go=(t,name,fromElsewhere)=>{ // hand off to the system browser — embedding goes blank on any site that blocks framing
    let u=browserTarget(t);if(!u)return;
    if(SXa)u=SXa.navUrl(u); // no utm/fbclid, no redirect wrappers or AMP, https
    setInput(u);
    /* sites on your "Open inside the app" list stay in the app when opened from Browse itself;
       links sent here from other sections (headlines, routine…) open as usual */
    if(!fromElsewhere&&SXa&&SXa.inAppSite(u)){
      if(onHistory&&!priv)onHistory(list=>recordBrowserVisit(list,u,name));
      setInApp({url:u});return;
    }
    if(onHistory&&!priv&&!(SXa&&SXa.cfg().hist==='off'))onHistory(list=>SXa?SXa.trimHistory(recordBrowserVisit(list,u,name)):recordBrowserVisit(list,u,name));
    markBrowserReturn();
    openExternalUrl(u);
  };
  /* initialInApp (FeedDeck → View here): the link opens in the in-app browser (browser.js) instead of Safari / the app */
  useEffect(()=>{if(initialUrl&&initialInApp&&window.InstaBrowser){const u=browserTarget(initialUrl);if(u)setInApp({url:SXa?SXa.navUrl(u):u});return}
    if(initialUrl)go(initialUrl,undefined,true)},[]);
  const setSiteFolder=(id,folderId)=>onSites(list=>list.map(s=>s.id===id?{...s,folderId}:s));
  const tbtn=(icon,onClick,label)=>h('button',{onClick,'aria-label':label,className:'act90',style:Object.assign({},iconBtnS,{color:T.fg,width:38})},icon);
  const lblS={fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'4px 2px 12px'};

  /* ---------- quick add: prefill from the clipboard when it holds a link ---------- */
  const quickAdd=async folderId=>{
    let url='';
    try{const t=await navigator.clipboard.readText();const u=extractFirstUrl(t||'')||(t||'').trim();if(normalizeUrl(u))url=normalizeUrl(u)}catch(e){}
    setAddForm({name:'',url,folderId:folderId||null});
  };
  const addCurrent=()=>{const t=input.trim();const u=(/\s/.test(t)||!t.includes('.'))?'':normalizeUrl(t);if(!u)return;setAddForm({name:'',url:u,folderId:null})};

  /* ---------- drag to reorder: hold a tile to lift it, then drag ---------- */
  const [liftId,setLiftId]=useState(null);
  const [dropT,setDropT]=useState(null); // {type:'site'|'folder',id}
  const dg=useRef({});
  const applyDrop=(srcId,target)=>{
    if(!target)return;
    onSites(list=>{
      const arr=list.slice();
      const si=arr.findIndex(s=>s.id===srcId);
      if(si<0)return list;
      const mv=Object.assign({},arr[si]);
      arr.splice(si,1);
      if(target.type==='folder'){
        mv.folderId=target.id||null;
        let last=-1;arr.forEach((s,i)=>{if((s.folderId||null)===(target.id||null))last=i});
        arr.splice(last+1,0,mv);
      }else{
        const ti=arr.findIndex(s=>s.id===target.id);
        if(ti<0){arr.splice(si,0,mv);return arr}
        mv.folderId=arr[ti].folderId||null;
        arr.splice(ti,0,mv);
      }
      return arr;
    });
  };
  const startPress=(site,e,immediate)=>{
    const pt=e.touches?e.touches[0]:e;
    const sx=pt.clientX,sy=pt.clientY;
    const st={armed:false,moved:false,target:null};
    dg.current.st=st;
    const onMove=ev=>{
      const p=ev.touches?ev.touches[0]:ev;
      const dx=p.clientX-sx,dy=p.clientY-sy;
      if(!st.armed){ // moved before the hold completed → it's a scroll, not a drag
        if(Math.abs(dx)>8||Math.abs(dy)>8)finish(true);
        return;
      }
      if(ev.cancelable)ev.preventDefault(); // stop the page scrolling under the lifted tile
      st.moved=true;
      const el=document.elementFromPoint(p.clientX,p.clientY);
      const bm=el&&el.closest?el.closest('[data-bm]'):null;
      const fd=el&&el.closest?el.closest('[data-folderdrop]'):null;
      let t=null;
      if(bm&&bm.getAttribute('data-bm')!==site.id)t={type:'site',id:bm.getAttribute('data-bm')};
      else if(fd)t={type:'folder',id:fd.getAttribute('data-folderdrop')||null};
      st.target=t;setDropT(t);
    };
    const finish=cancelOnly=>{
      if(st.timer)clearTimeout(st.timer);
      window.removeEventListener('touchmove',onMove,{passive:false});
      window.removeEventListener('touchend',onEnd);
      window.removeEventListener('touchcancel',onEnd);
      window.removeEventListener('mousemove',onMove);
      window.removeEventListener('mouseup',onEnd);
      if(!cancelOnly&&st.armed){
        if(st.moved&&st.target)applyDrop(site.id,st.target);
        else if(!st.moved)setActSite(site); // held without moving → the actions menu
        dg.current.suppress=true;
        setTimeout(()=>{dg.current.suppress=false},280);
      }
      st.armed=false;setLiftId(null);setDropT(null);
    };
    const onEnd=()=>finish(false);
    if(immediate){st.armed=true;setLiftId(site.id);if(e.cancelable)e.preventDefault()}
    else st.timer=setTimeout(()=>{st.armed=true;setLiftId(site.id)},420);
    window.addEventListener('touchmove',onMove,{passive:false});
    window.addEventListener('touchend',onEnd);
    window.addEventListener('touchcancel',onEnd);
    window.addEventListener('mousemove',onMove);
    window.addEventListener('mouseup',onEnd);
  };
  /* what each row says under its name: the domain, plus when you were last there */
  const visitOf=u=>{const n=normalizeUrl(u)||u;return hist.find(x=>x.url===u||normalizeUrl(x.url)===n)};
  const rowSub=st=>{
    const v=visitOf(st.url);
    const d=domainOf(st.url)||st.url;
    if(!v||!v.at)return d;
    return d+' · '+timeAgo(v.at)+((v.count||0)>2?' · '+v.count+' visits':'');
  };
  const row=st=>h(BookmarkRow,{key:st.id,T,site:st,sub:rowSub(st),editing:editMode,
    onOpen:()=>{if(dg.current.suppress)return;go(st.url,st.name)},
    onPress:e=>startPress(st,e,editMode),
    onMenu:()=>setActSite(st),
    lifted:liftId===st.id,ghost:!!liftId&&liftId===st.id&&!!dropT,
    targeted:!!dropT&&dropT.type==='site'&&dropT.id===st.id});

  /* ---------- folder reordering (drag the handle on a folder header) ---------- */
  const [fDragOver,setFDragOver]=useState(-1);
  const fDrag=useRef({active:false,srcIdx:0,startY:0});
  const foldersRef=useRef(folders);foldersRef.current=folders;
  const startFolderDrag=(idx,e)=>{
    const y=e.touches?e.touches[0].clientY:e.clientY;
    fDrag.current={active:true,srcIdx:idx,startY:y};setFDragOver(idx);
    const onMove=ev=>{
      if(!fDrag.current.active)return;
      if(ev.cancelable)ev.preventDefault();
      const y2=ev.touches?ev.touches[0].clientY:ev.clientY;
      const step=Math.round((y2-fDrag.current.startY)/110);
      setFDragOver(Math.min(Math.max(fDrag.current.srcIdx+step,0),foldersRef.current.length-1));
    };
    const onEnd=ev=>{
      if(!fDrag.current.active)return;
      fDrag.current.active=false;
      const y2=(ev.changedTouches&&ev.changedTouches[0])?ev.changedTouches[0].clientY:(ev.clientY||0);
      const step=Math.round((y2-fDrag.current.startY)/110);
      const src=fDrag.current.srcIdx;
      const dst=Math.min(Math.max(src+step,0),foldersRef.current.length-1);
      if(src!==dst)onFolders(list=>{const a=list.slice();const[m]=a.splice(src,1);a.splice(dst,0,m);return a});
      setFDragOver(-1);
      window.removeEventListener('touchmove',onMove,{passive:false});window.removeEventListener('touchend',onEnd);
      window.removeEventListener('mousemove',onMove);window.removeEventListener('mouseup',onEnd);
    };
    window.addEventListener('touchmove',onMove,{passive:false});window.addEventListener('touchend',onEnd);
    window.addEventListener('mousemove',onMove);window.addEventListener('mouseup',onEnd);
  };

  /* ---------- live search over saved links + history ---------- */
  const q=input.trim().toLowerCase();
  const fName_=id=>{const f=folders.find(x=>x.id===id);return f?f.name:''};
  const hits=q?sites.filter(s=>((s.name||'')+' '+(s.url||'')+' '+fName_(s.folderId)).toLowerCase().includes(q)):[];
  const hHits=q?hist.filter(x=>((x.name||'')+' '+(x.url||'')).toLowerCase().includes(q)&&!sites.some(s=>s.url===x.url)).slice(0,6):[];
  const alreadySaved=u=>sites.some(s=>normalizeUrl(s.url)===normalizeUrl(u));
  /* Only treat the typed text as a link when it really looks like one, so a bare
     word ("eena") offers a Google search rather than "Open https://eena". */
  const typedUrl=(()=>{const t=input.trim();return(!t||/\s/.test(t)||!t.includes('.'))?'':(normalizeUrl(t)||'')})();
  const resultRow=(key,icon,title,sub,onClick,right)=>h('button',{key,onClick,className:'act98',
    style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'11px 4px',borderBottom:'1px solid '+T.hair,color:T.fg}},
    h('span',{style:{width:26,height:26,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,color:T.sub}},icon),
    h('span',{style:{flex:1,minWidth:0}},
      h('span',{style:{display:'block',fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},title),
      sub?h('span',{style:{display:'block',fontSize:11.5,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},sub):null),
    right||null);
  const fav=(u,nm)=>h(SiteIcon,{T,url:u,name:nm,size:17,plate:26});
  const searchBody=h('div',null,
    h('div',{style:lblS},hits.length?'Saved links · '+hits.length:'No saved link matches'),
    hits.map(s=>resultRow(s.id,fav(s.url,s.name),s.name,(s.folderId?fName_(s.folderId)+' · ':'')+s.url,()=>go(s.url,s.name),
      h('span',{onClick:e=>{e.stopPropagation();setActSite(s)},className:'act90',style:{display:'flex',color:T.sub,padding:8,margin:-8}},Icons.dots(17)))),
    hHits.length?h(Fragment,null,
      h('div',{style:Object.assign({},lblS,{marginTop:18})},'Recently visited'),
      hHits.map(x=>resultRow('h'+x.url,fav(x.url,x.name),x.name||domainOf(x.url),x.url,()=>go(x.url,x.name)))):null,
    h('div',{style:Object.assign({},lblS,{marginTop:18})},'Go'),
    resultRow('go',Icons.search(16),'Search Google for “'+input.trim()+'”','',()=>go(input)),
    typedUrl?resultRow('open',Icons.external(16),'Open '+(domainOf(typedUrl)||input.trim()),typedUrl,()=>go(input)):null,
    typedUrl&&!alreadySaved(typedUrl)
      ?resultRow('save',Icons.plus(16),'Add to bookmarks',domainOf(typedUrl)||'',addCurrent):null);

  /* ---------- home: a quick-launch strip, then every group as compact rows ---------- */
  const loose=sites.filter(s=>!s.folderId||!folders.some(f=>f.id===s.folderId));
  const topSites=hist.slice().sort((a,b)=>(b.count||0)-(a.count||0)).filter(x=>(x.count||0)>1).slice(0,10);
  const iconBtn44=(icon,onClick,color,label)=>h('button',{onClick,'aria-label':label,className:'act90',
    style:{display:'flex',alignItems:'center',justifyContent:'center',width:44,height:44,flexShrink:0,color:color||T.sub}},icon);
  /* Each group is a block card: accent stripe, colour dot, collapse chevron, count, and
     edit / delete / add always in reach (delete still asks before removing anything). */
  const groupHead=(key,name,count,opts)=>{
    const open=!bClosed.has(key),col=opts.color;
    return h('div',{style:{display:'flex',alignItems:'center',gap:2,minHeight:44}},
      opts.onDrag?h('span',{onMouseDown:opts.onDrag,onTouchStart:opts.onDrag,'aria-label':'Reorder '+name,className:'act90',
        style:{display:'flex',alignItems:'center',justifyContent:'center',width:24,height:44,flexShrink:0,color:T.sub,cursor:'grab',touchAction:'none',marginLeft:-6}},Icons.drag(14)):null,
      h('button',{onClick:()=>toggleB(key),'aria-label':(open?'Collapse ':'Expand ')+name,'aria-expanded':open,className:'act95',
        style:{display:'flex',alignItems:'center',gap:8,flex:1,minWidth:0,minHeight:44,textAlign:'left',color:T.sub}},
        h('span',{style:{display:'flex',flexShrink:0,transform:open?'rotate(90deg)':'none',transition:'transform 160ms'}},Icons.chevR(14)),
        h('span',{style:{width:12,height:12,borderRadius:'50%',background:col,boxShadow:'0 0 0 4px '+hexA(col,.18),flexShrink:0}}),
        h('span',{style:{fontSize:14,fontWeight:700,letterSpacing:'.07em',textTransform:'uppercase',color:T.sub,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},name)),
      h('span',{style:{fontSize:14,color:T.sub,flexShrink:0,padding:'0 4px'}},count||''),
      opts.onRename?iconBtn44(Icons.pencil(17),opts.onRename,T.sub,'Rename '+name):null,
      opts.onDelete?iconBtn44(Icons.trash(17),opts.onDelete,T.danger,'Delete '+name):null,
      iconBtn44(Icons.plus(20),opts.onAdd,T.accent,'Add a link to '+name));
  };
  const groupBlock=(key,accent,head,rows,note,extra)=>h('div',Object.assign({key,style:{borderRadius:skR(16),background:T.card,border:'1px solid '+T.hair,borderLeft:'4px solid '+accent,
      marginBottom:14,padding:'2px 12px '+(bClosed.has(key)?'2px':'6px')+' 10px',boxShadow:'0 1px 2px rgba(0,0,0,.04)'}},extra||{}),
    head,
    bClosed.has(key)?null:h('div',{style:{borderTop:'1px solid '+T.hair,paddingTop:4}},rows.length?rows:note));
  const emptyNote=t=>h('div',{style:{fontSize:12.5,color:T.sub,padding:'6px 2px 8px',lineHeight:1.5}},t);
  const homeBody=h('div',null,
    topSites.length?h('div',{style:{marginBottom:18}},
      h('div',{style:{display:'flex',alignItems:'center',minHeight:34,marginBottom:6}},
        h('div',{style:Object.assign({},lblS,{margin:0,flex:1})},'Most visited'),
        h('button',{onClick:()=>setHistOpen(true),className:'act95',style:{display:'flex',alignItems:'center',gap:6,color:T.accent,fontSize:12.5,fontWeight:600,padding:'6px 4px'}},Icons.clock(15),'History')),
      h('div',{className:'sx',style:{display:'flex',gap:14,overflowX:'auto',paddingBottom:4}},
        topSites.map(x=>h('button',{key:x.url,onClick:()=>go(x.url,x.name),className:'act95',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:6,width:62,flexShrink:0}},
          h(SiteIcon,{T,url:x.url,name:x.name,size:26,plate:46}),
          h('span',{style:{fontSize:10.5,lineHeight:1.25,color:T.meta,textAlign:'center',maxWidth:'100%',overflow:'hidden',
            display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',wordBreak:'break-word'}},x.name||domainOf(x.url)))))):null,
    folders.map((f,fi)=>{
      const fSites=sites.filter(s=>s.folderId===f.id);
      const isTarget=!!dropT&&dropT.type==='folder'&&dropT.id===f.id;
      return groupBlock('f'+f.id,groupColor(f.id),
        groupHead('f'+f.id,f.name,fSites.length||'',{color:groupColor(f.id),
          onAdd:()=>quickAdd(f.id),
          onDrag:editMode?(e=>startFolderDrag(fi,e)):null,
          onRename:()=>{setFName(f.name);setMkFolder({rename:f.id})},
          onDelete:()=>setConfirm({kind:'folder',folder:f,count:fSites.length})}),
        fSites.map(row),emptyNote('Empty — tap + to put a link here.'),
        {'data-folderdrop':f.id,style:{borderRadius:skR(16),background:T.card,border:'1px solid '+T.hair,borderLeft:'4px solid '+groupColor(f.id),marginBottom:14,
          padding:'2px 12px '+(bClosed.has('f'+f.id)?'2px':'6px')+' 10px',boxShadow:'0 1px 2px rgba(0,0,0,.04)',
          outline:isTarget?'2px solid '+T.accent:'none',outlineOffset:3,opacity:fDragOver>=0&&fDragOver===fi?0.65:1}});
    }),
    groupBlock('_loose',T.sub,
      groupHead('_loose','Bookmarks',loose.length||'',{color:T.sub,onAdd:()=>quickAdd(null)}),
      loose.map(row),emptyNote('Nothing loose here — tap + to save a link.'),
      {'data-folderdrop':'',style:{borderRadius:skR(16),background:T.card,border:'1px solid '+T.hair,borderLeft:'4px solid '+T.sub,marginBottom:14,
        padding:'2px 12px '+(bClosed.has('_loose')?'2px':'6px')+' 10px',boxShadow:'0 1px 2px rgba(0,0,0,.04)',
        outline:!!dropT&&dropT.type==='folder'&&!dropT.id?'2px solid '+T.accent:'none',outlineOffset:3}}),
    h('div',{style:{display:'flex',gap:10,marginTop:16}},
      h('button',{onClick:()=>{setFName('');setMkFolder({})},className:'act98',style:{flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:8,padding:'12px 14px',borderRadius:skR(11),border:'1px dashed '+T.hair,color:T.fg,fontSize:14,fontWeight:500}},Icons.plus(18),'New group'),
      h('button',{onClick:()=>setHistOpen(true),className:'act98',style:{flex:1,display:'flex',alignItems:'center',justifyContent:'center',gap:8,padding:'12px 14px',borderRadius:skR(11),border:'1px dashed '+T.hair,color:T.fg,fontSize:14,fontWeight:500}},Icons.clock(17),'History')),
    h('div',{style:{fontSize:12,color:T.sub,marginTop:16,lineHeight:1.5}},
      editMode
        ?'Drag ∷ to reorder a link or move it into another group. Tap Done when you’re finished.'
        :'Tap a group’s name to collapse it, ⋯ on a link for its actions. Edit lets you reorder.'));

  return h('div',Object.assign({className:'fdin',style:{position:'fixed',inset:0,zIndex:90,background:T.bg,color:T.fg,display:'flex',flexDirection:'column',fontFamily:UIF}},inApp?{}:edgeSwipe(()=>{clearBrowserReturn();onClose()})),
    h('div',{style:{display:'flex',alignItems:'center',gap:4,padding:'calc(6px + '+SAFE_T+') 8px 6px',flexShrink:0}},
      h('button',{onClick:()=>{if(onMenu){onMenu();return}clearBrowserReturn();onClose()},'aria-label':onMenu?'Menu':'Back to the app',className:'act90',style:Object.assign({},iconBtnS,{color:T.fg})},onMenu?Icons.menu(22):Icons.home(22)),
      h('div',{style:{flex:1,display:'flex',alignItems:'center',gap:8,background:T.search,borderRadius:skR(11),padding:'8px 12px',minWidth:0}},
        h('span',{style:{color:T.sub,display:'flex'}},Icons.search(15)),
        h('input',{value:input,onChange:e=>setInput(e.target.value),placeholder:'Search saved links or enter address',inputMode:'text',enterKeyHint:'go',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          onKeyDown:e=>{if(e.key==='Enter')go(input)},
          onFocus:e=>{try{e.target.select()}catch(err){}},
          style:{flex:1,border:'none',background:'transparent',color:T.fg,fontSize:14,minWidth:0}}),
        input?h('button',{onClick:()=>setInput(''),className:'act90',style:{color:T.sub,display:'flex',padding:2}},Icons.x(15)):null),
      q?null:h('button',{onClick:()=>setEditMode(v=>!v),'aria-label':editMode?'Done editing':'Edit bookmarks',className:'act90',
        style:{display:'flex',alignItems:'center',justifyContent:'center',minWidth:38,height:38,flexShrink:0,padding:'0 6px',
          color:editMode?T.accent:T.fg,fontSize:14,fontWeight:editMode?700:500}},editMode?'Done':Icons.pencil(19)),
      SXa?h('button',{onClick:()=>{SXa.setG(setA,{incognito:!priv})},'aria-label':priv?'Private mode on':'Private mode off',className:'act90',
        style:Object.assign({},iconBtnS,{width:38,color:priv?'#fff':T.fg,background:priv?'#3b2f5c':'transparent',borderRadius:skR(10)})},SXa.icons.mask(20)):null,
      SXa?tbtn(SXa.icons.shield(20),()=>setShSheet('shields'),'Privacy & Shields'):null,
      tbtn(Icons.ai(20),()=>setInApp({url:''}),'Browser Agent'),
      tbtn(Icons.key(19),()=>setVaultOpen(true),'Passwords')),
    priv?h('div',{style:{margin:'0 16px 4px',padding:'7px 12px',borderRadius:skR(10),background:'#3b2f5c',color:'#fff',fontSize:12.5,lineHeight:1.4}},'Private mode — sites you open aren’t added to History.'):null,
    h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'14px 16px calc(20px + '+SAFE_B+')'}},q?searchBody:homeBody),

    actSite?h(Sheet,{T,onClose:()=>setActSite(null)},
      h('div',{style:{padding:'6px 20px 12px',borderBottom:'1px solid '+T.hair,fontSize:14.5,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},actSite.name),
      h(ARow,{T,icon:Icons.external(21),label:'Open',onClick:()=>{const s=actSite;setActSite(null);go(s.url,s.name)}}),
      h(ARow,{T,icon:Icons.ai(21),label:'Open in app browser',sub:'Tabs + Browser Agent',onClick:()=>{const s=actSite;setActSite(null);setInApp({url:s.url})}}),
      h(ARow,{T,icon:Icons.copy(21),label:'Copy link',onClick:()=>{try{navigator.clipboard.writeText(actSite.url)}catch(e){}setActSite(null)}}),
      h(ARow,{T,icon:Icons.pencil(21),label:'Rename or edit link',onClick:()=>{const s=actSite;setActSite(null);setEditSite({id:s.id,name:s.name,url:s.url})}}),
      h(ARow,{T,icon:Icons.folder(21),label:'Move to folder…',onClick:()=>{const s=actSite;setActSite(null);setMoveSite(s)}}),
      h(ARow,{T,icon:Icons.trash(21),label:'Delete',danger:true,onClick:()=>{const s=actSite;setActSite(null);setConfirm({kind:'site',site:s})}})):null,

    confirm?h(Sheet,{T,onClose:()=>setConfirm(null),title:confirm.kind==='folder'?'Delete folder?':'Delete bookmark?',z:96},
      h('div',{style:{padding:'2px 20px 4px',fontSize:14.5,color:T.meta,lineHeight:1.5}},
        confirm.kind==='folder'
          ?'“'+confirm.folder.name+'” will be removed.'+(confirm.count?' Its '+confirm.count+' bookmark'+(confirm.count>1?'s move':' moves')+' to Bookmarks — nothing is lost.':'')
          :'“'+confirm.site.name+'” will be removed from your saved links.'),
      h(PrimaryBtn,{T,danger:true,label:confirm.kind==='folder'?'Delete folder':'Delete bookmark',
        onClick:()=>{
          if(confirm.kind==='folder'){
            onSites(list=>list.map(s=>s.folderId===confirm.folder.id?{...s,folderId:null}:s));
            onFolders(list=>list.filter(x=>x.id!==confirm.folder.id));
          }else onSites(list=>list.filter(x=>x.id!==confirm.site.id));
          setConfirm(null);
        }}),
      h('button',{onClick:()=>setConfirm(null),className:'act98',style:{display:'block',width:'100%',padding:'14px',marginTop:2,color:T.fg,fontSize:15,fontWeight:500,textAlign:'center'}},'Cancel')):null,

    epaper?h(EpaperSheet,{T,startUrl:epaper.url,onClose:()=>setEpaper(null)}):null,
    shSheet==='shields'&&SXa?h(SXa.ShieldSettingsSheet,{T,S:aS,set:setA,data:(agentProps&&agentProps.data)||{},update:aUpdate,safari:true,toastFn:(agentProps&&agentProps.toastFn)||(()=>{}),onClose:()=>setShSheet(null),onClearData:()=>setShSheet('clear')}):null,
    shSheet==='clear'&&SXa?h(SXa.ClearDataSheet,{T,update:aUpdate,toastFn:(agentProps&&agentProps.toastFn)||(()=>{}),onClose:()=>setShSheet(null),onClearTabs:()=>{}}):null,
    inApp&&window.InstaBrowser?h(window.InstaBrowser,Object.assign({},agentProps,{T,sites,onSites,vault,onChangeVault,session,initialUrl:inApp.url,onClose:()=>{if(initialInApp)onClose();else setInApp(null)}})):null,
    histOpen?h(Sheet,{T,onClose:()=>{setHistOpen(false);setHistQ('')},title:'History',maxH:'86%'},
      h('div',{style:{padding:'0 20px 8px'}},
        h('div',{style:{display:'flex',alignItems:'center',gap:8,background:T.search,borderRadius:skR(11),padding:'9px 12px'}},
          h('span',{style:{color:T.sub,display:'flex'}},Icons.search(15)),
          h('input',{value:histQ,onChange:e=>setHistQ(e.target.value),placeholder:'Search history',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
            style:{flex:1,border:'none',background:'transparent',color:T.fg,fontSize:14,minWidth:0}}),
          histQ?h('button',{onClick:()=>setHistQ(''),className:'act90',style:{color:T.sub,display:'flex',padding:2}},Icons.x(15)):null)),
      h('div',{style:{padding:'0 20px'}},
        (()=>{
          const hq=histQ.trim().toLowerCase();
          const rows=hist.filter(x=>!hq||((x.name||'')+' '+(x.url||'')).toLowerCase().includes(hq));
          if(!rows.length)return h('div',{style:{padding:'26px 0',textAlign:'center',color:T.sub,fontSize:13.5}},hist.length?'Nothing matches that.':'Nothing here yet — sites you open will be listed.');
          return rows.slice(0,120).map(x=>resultRow('hh'+x.url,fav(x.url,x.name),x.name||domainOf(x.url),x.url+(x.count>1?' · '+x.count+' visits':''),()=>{setHistOpen(false);go(x.url,x.name)},
            h('span',{onClick:e=>{e.stopPropagation();if(onHistory)onHistory(list=>list.filter(y=>y.url!==x.url))},className:'act90',style:{display:'flex',color:T.sub,padding:8,margin:-8}},Icons.x(16))));
        })()),
      hist.length?h('button',{onClick:()=>{if(onHistory)onHistory(()=>[]);},className:'act98',
        style:{display:'block',width:'100%',padding:'14px',marginTop:10,color:T.danger,fontSize:15,fontWeight:500,textAlign:'center'}},'Clear all history'):null):null,

    moveSite?h(Sheet,{T,title:'Move to folder',onClose:()=>setMoveSite(null)},
      h(ARow,{T,icon:Icons.plus(21),label:'New folder…',onClick:()=>{const s=moveSite;setMoveSite(null);setFName('');setMkFolder({forSite:s.id})}}),
      moveSite.folderId?h(ARow,{T,icon:Icons.x(21),label:'Remove from folder',onClick:()=>{setSiteFolder(moveSite.id,null);setMoveSite(null)}}):null,
      folders.map(f=>h(ARow,{key:f.id,T,icon:Icons.folder(21),label:f.name,onClick:()=>{setSiteFolder(moveSite.id,f.id);setMoveSite(null)}})),
      folders.length?null:h('div',{style:{padding:'14px 20px',color:T.sub,fontSize:13.5}},'No folders yet — create one above.')):null,

    mkFolder?h(Sheet,{T,title:mkFolder.rename?'Rename folder':'New folder',onClose:()=>setMkFolder(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('input',{value:fName,autoFocus:true,onChange:e=>setFName(e.target.value),placeholder:'Folder name',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:12}}),
        h('button',{onClick:()=>{const nm=fName.trim()||'New folder';
            if(mkFolder.rename){onFolders(list=>list.map(f=>f.id===mkFolder.rename?{...f,name:nm}:f))}
            else{const id=uid();onFolders(list=>list.concat([{id,name:nm}]));if(mkFolder.forSite)setSiteFolder(mkFolder.forSite,id)}
            setMkFolder(null)},className:'act96',style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600}},mkFolder.rename?'Rename':'Create'))):null,

    editSite?h(Sheet,{T,title:'Edit bookmark',onClose:()=>setEditSite(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('input',{value:editSite.name,onChange:e=>setEditSite({...editSite,name:e.target.value}),placeholder:'Name',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:10}}),
        h('input',{value:editSite.url,onChange:e=>setEditSite({...editSite,url:e.target.value}),placeholder:'https://…',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:12}}),
        h('button',{onClick:()=>{const u=normalizeUrl(editSite.url);if(!u)return;onSites(list=>list.map(x=>x.id===editSite.id?{...x,name:editSite.name.trim()||domainOf(u),url:u}:x));setEditSite(null)},className:'act96',style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600}},'Save'))):null,

    addForm?h(Sheet,{T,title:'Add bookmark',onClose:()=>setAddForm(null)},
      h('div',{style:{padding:'4px 18px 18px'}},
        h('input',{value:addForm.name,autoFocus:true,onChange:e=>setAddForm({...addForm,name:e.target.value}),placeholder:'Name (optional)',
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:10}}),
        h('input',{value:addForm.url,onChange:e=>setAddForm({...addForm,url:e.target.value}),placeholder:'https://…',inputMode:'url',enterKeyHint:'done',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{width:'100%',border:'1px solid '+T.hair,background:T.card,color:T.fg,borderRadius:skR(10),padding:'12px 13px',fontSize:15,marginBottom:12}}),
        h('button',{onClick:()=>{const u=normalizeUrl(addForm.url);if(!u)return;onSites(list=>list.concat([{id:uid(),name:addForm.name.trim()||domainOf(u),url:u,folderId:addForm.folderId||null}]));setAddForm(null)},className:'act96',style:{width:'100%',padding:'13px',borderRadius:skR(11),background:T.fg,color:T.bg,fontSize:15,fontWeight:600}},'Add bookmark'))):null,
    vaultOpen?h(Sheet,{T,onClose:()=>setVaultOpen(false),title:'Passwords',z:95},
      h('div',{style:{padding:'0 20px'}},
        h(VaultPanel,{T,vault,onChange:onChangeVault,session}))):null);
}

/* ============================== settings ============================== */
/* Settings → Behavior → My social RSS feed: the links the server job publishes (all accounts, and one
   per platform) to open in any RSS reader, plus which accounts still need an RSS.app link. */
/* a feed link made on RSS.app / FetchRSS / RSSHub (or any link that looks like a feed) */
const isMadeFeedLink=u=>/^https?:\/\/\S+$/i.test(u)&&!/\/\/(www\.)?(instagram\.com|x\.com|twitter\.com|threads\.net)\//i.test(u)
  &&(/\/\/(www\.)?(rss\.app|fetchrss\.com|rsshub\.app|politepol\.com|feeds\.feedburner\.com)\//i.test(u)||/\.(xml|rss|atom)(\?|$)|\/(feed|rss|atom)(\/|\?|$)/i.test(u));
const isProfileLink=u=>/\/\/(www\.)?(instagram\.com|x\.com|twitter\.com|threads\.net)\//i.test(u||'');
const IS_IOS=(()=>{try{return/iP(hone|od|ad)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}catch(e){return false}})();
const RSSAPP_NEW='https://rss.app/new-rss-feed';

/* ---------- RSS.app backup for Instagram / X accounts ----------
   The free bridges on GitHub come first; this is for accounts they can't reach. One guided flow, opened
   from Settings → Social RSS feed and from My Routine. It walks the accounts one
   by one: open RSS.app (the profile link is already copied) → Generate → Copy → back here → Paste.
   It survives iPhone closing the app while you are in Safari: reopening the app reopens it where you were. */
const FC_KEY='insta_feed_connect_v1';
const fcStore={
  st:(()=>{try{const v=JSON.parse(localStorage.getItem(FC_KEY)||'null');return v&&Array.isArray(v.ids)&&Date.now()-v.at<3600000?v:null}catch(e){return null}})(),
  subs:new Set(),
  save(v){this.st=v;try{v?localStorage.setItem(FC_KEY,JSON.stringify(v)):localStorage.removeItem(FC_KEY)}catch(e){}this.subs.forEach(f=>f())},
  open(ids,startId){ids=(ids||[]).filter(Boolean);if(!ids.length)return;const i=Math.max(0,startId?ids.indexOf(startId):0);this.save({ids,i,opened:'',at:Date.now(),done:[],skipped:[]})},
  patch(p){if(this.st)this.save(Object.assign({},this.st,p,{at:Date.now()}))},
  close(){this.save(null)}
};
window.openFeedConnect=(ids,startId)=>fcStore.open(ids,startId);
function useFeedConnect(){const [,f]=useState(0);useEffect(()=>{const g=()=>f(x=>x+1);fcStore.subs.add(g);return()=>fcStore.subs.delete(g)},[]);return fcStore.st}
const PLAT_NAME={instagram:'Instagram',x:'X',threads:'Threads',telegram:'Telegram',bluesky:'Bluesky',mastodon:'Mastodon',reddit:'Reddit',substack:'Substack'};

function FeedConnect({T,brief,update,toastFn}){
  const st=useFeedConnect();
  const all=socialAccountsOf(brief);
  const accts=st?st.ids.map(id=>all.find(a=>a.id===id)).filter(Boolean):[];
  const i=st?Math.min(st.i,Math.max(0,accts.length-1)):0;
  const cur=accts[i];
  const [val,setVal]=useState(''),[err,setErr]=useState(''),[back,setBack]=useState(false),[verify,setVerify]=useState({});
  const [finished,setFinished]=useState(false),[just,setJust]=useState('');
  const inputRef=useRef(null),nextRef=useRef(null);
  /* a link just went in: show the tick for a moment, then move on to the next account by itself */
  useEffect(()=>{if(!just)return;const t=setTimeout(()=>{setJust('');nextRef.current&&nextRef.current()},1300);return()=>clearTimeout(t)},[just]);
  useEffect(()=>{setVal('');setErr('');setBack(false)},[cur&&cur.id]);
  /* coming back from RSS.app: light up Paste. Off iPhone the clipboard can be read quietly, so try that first. */
  useEffect(()=>{
    if(!st||!cur||st.opened!==cur.id)return;
    const onVis=()=>{if(document.visibilityState!=='visible')return;setBack(true);
      if(!IS_IOS&&navigator.clipboard&&navigator.permissions)navigator.permissions.query({name:'clipboard-read'}).then(p=>{if(p.state==='granted')pasteNow(true)},()=>{})};
    if(document.visibilityState==='visible'&&Date.now()-st.at>1500)setBack(true);
    document.addEventListener('visibilitychange',onVis);window.addEventListener('focus',onVis);
    return()=>{document.removeEventListener('visibilitychange',onVis);window.removeEventListener('focus',onVis)};
  },[st&&st.opened,cur&&cur.id]);
  if(!st)return null;
  if(!accts.length){setTimeout(()=>fcStore.close(),0);return null}
  const close=()=>{fcStore.close();setFinished(false)};
  const doneIds=st.done||[],skipped=st.skipped||[];
  const isLinked=a=>!!a.feed||doneIds.includes(a.id);
  const goNext=()=>{
    const nextI=accts.findIndex((a,k)=>k>i&&!isLinked(a));
    const wrapI=nextI>=0?nextI:accts.findIndex(a=>!isLinked(a)&&a.id!==cur.id&&!skipped.includes(a.id));
    if(wrapI>=0)fcStore.patch({i:wrapI,opened:''});else setFinished(true);
  };
  nextRef.current=goNext;
  const openRssApp=()=>{
    copyText(cur.profile||'');
    fcStore.patch({opened:cur.id});setBack(false);setErr('');
    openExternalUrl(RSSAPP_NEW);
  };
  const attach=url=>{
    const id=cur.id;
    update(d=>({...d,brief:{...d.brief,items:(d.brief.items||[]).map(x=>x.id===id?{...x,kind:'rss',feedUrl:url}:x)}}));
    fcStore.patch({done:doneIds.concat(id),skipped:skipped.filter(x=>x!==id),opened:''});
    setVerify(v=>({...v,[id]:{state:'checking'}}));
    /* check the link really returns posts, and keep them so My Routine shows them right away */
    const it=((brief.items||[]).find(x=>x.id===id))||{id};
    fetchFeed({...it,kind:'rss',feedUrl:url}).then(es=>{
      if(es&&es.length)update(d=>({...d,brief:{...d.brief,feeds:{...(d.brief.feeds||{}),[id]:{fetchedAt:Date.now(),entries:es}}}}));
      setVerify(v=>({...v,[id]:{state:es&&es.length?'ok':'empty',n:es?es.length:0}}));
    },()=>setVerify(v=>({...v,[id]:{state:'empty',n:0}})));
    if(navigator.vibrate)try{navigator.vibrate(12)}catch(e){}
    setJust(id);
  };
  const tryValue=(raw,quiet)=>{
    const u=extractFirstUrl(raw||'')||String(raw||'').trim();
    if(!u){if(!quiet)setErr('Nothing to paste yet. In RSS.app, tap Copy next to the feed link first.');return false}
    if(isProfileLink(u)){if(!quiet)setErr('That’s the profile link. In RSS.app, tap Generate, then copy the new feed link it shows (it starts with rss.app/feeds/).');return false}
    if(!isMadeFeedLink(u)){if(!quiet)setErr('That doesn’t look like a feed link. Copy the link RSS.app shows after Generate (it starts with rss.app/feeds/).');return false}
    setErr('');setVal('');attach(u);return true;
  };
  async function pasteNow(quiet){
    let t=null;try{t=await navigator.clipboard.readText()}catch(e){}
    if(t==null){if(!quiet){setErr('');inputRef.current&&inputRef.current.focus()}return}
    tryValue(t,quiet);
  }
  const linkedN=accts.filter(isLinked).length;
  const ver=cur&&verify[cur.id];
  const stepS=(on,doneS)=>({display:'flex',gap:12,alignItems:'flex-start',padding:'10px 0',opacity:on?1:.45,transition:'opacity 220ms'});
  const num=(n,doneS)=>h('span',{style:{width:24,height:24,borderRadius:skR(12),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:12.5,fontWeight:700,
    background:doneS?'#2f9e44':T.fg,color:doneS?'#fff':T.bg,transition:'background 220ms'}},doneS?'✓':n);
  const title=finished?'All set':'RSS.app backup'+(accts.length>1?' · '+accts.length+' accounts':'');
  const body=finished?h('div',{style:{padding:'4px 20px 20px'}},
      h('div',{className:'fc-pop',style:{width:64,height:64,borderRadius:skR(32),background:'#2f9e44',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:32,margin:'8px auto 12px'}},'✓'),
      h('div',{style:{textAlign:'center',fontSize:17,fontWeight:700}},linkedN+' of '+accts.length+(accts.length===1?' account':' accounts')+' connected'),
      h('div',{style:{textAlign:'center',fontSize:13.5,color:T.sub,lineHeight:1.5,margin:'8px 0 16px'}},
        GH_TOKEN_NOW?'Your sources go to GitHub by themselves in a few seconds. The feed rebuilds in about 2 minutes.':'Last step: send your sources to the server so it starts building your feed.'),
      !GH_TOKEN_NOW?h('button',{onClick:()=>{setupServerRefresh(brief,toastFn);close()},className:'act95',style:{width:'100%',padding:13,borderRadius:skR(12),background:T.accent,color:T.onAccent,fontSize:15,fontWeight:650,marginBottom:8}},'Send to the server'):null,
      h('button',{onClick:close,className:'act95',style:{width:'100%',padding:13,borderRadius:skR(12),background:GH_TOKEN_NOW?T.fg:T.card,color:GH_TOKEN_NOW?T.bg:T.fg,fontSize:15,fontWeight:650}},'Done'))
  :h('div',{style:{padding:'0 20px 16px'}},
    /* progress */
    accts.length>1?h('div',{style:{marginBottom:12}},
      h('div',{style:{display:'flex',justifyContent:'space-between',fontSize:12.5,color:T.sub,marginBottom:6}},h('span',null,'Account '+(i+1)+' of '+accts.length),h('span',null,linkedN+' connected')),
      h('div',{style:{height:4,borderRadius:2,background:T.hair,overflow:'hidden'}},h('div',{style:{height:'100%',width:(linkedN/accts.length*100)+'%',background:'#2f9e44',transition:'width 400ms cubic-bezier(.2,.8,.2,1)'}})),
      h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',marginTop:10,paddingBottom:2}},accts.map((a,k)=>h('button',{key:a.id,onClick:()=>fcStore.patch({i:k,opened:''}),className:'act95',
        style:{padding:'6px 11px',borderRadius:skR(14),fontSize:12.5,fontWeight:600,flexShrink:0,background:k===i?T.fg:T.search,color:k===i?T.bg:T.fg}},(isLinked(a)?'✓ ':'')+(a.name||'@'+a.handle).replace(/\s*·.*$/,''))))):null,
    /* the account */
    h('div',{key:cur.id,className:'fc-in',style:{display:'flex',alignItems:'center',gap:12,padding:12,borderRadius:skR(12),background:T.card,border:'1px solid '+T.hair}},
      h('span',{style:{width:40,height:40,borderRadius:skR(20),background:cur.platform==='x'?'#000':'linear-gradient(45deg,#f9a825,#e91e63,#7b1fa2)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:16,flexShrink:0}},
        ((cur.handle||cur.name||'?').replace(/^@/,'')[0]||'?').toUpperCase()),
      h('div',{style:{flex:1,minWidth:0}},
        h('div',{style:{fontSize:15.5,fontWeight:650,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},'@'+(cur.handle||'').replace(/^@/,'')),
        h('div',{style:{fontSize:12,color:T.sub}},PLAT_NAME[cur.platform]||'')),
      isLinked(cur)?h('span',{className:'fc-pop',style:{fontSize:12.5,fontWeight:700,color:'#2f9e44'}},'✓ Connected'):null),
    isLinked(cur)?h('div',{className:'fc-in',style:{padding:'16px 2px 4px'}},
        h('div',{style:{fontSize:13.5,color:T.sub,lineHeight:1.5}},
          !ver?'This account already has a feed link.':ver.state==='checking'?'Checking the feed…':ver.state==='ok'?'✓ The feed works: '+ver.n+' posts.':'Linked. RSS.app may still be preparing posts; they’ll show up on the next refresh.'),
        h('div',{style:{display:'flex',gap:8,marginTop:14}},
          h('button',{onClick:()=>{setJust('');goNext()},className:'act95',style:{flex:1,padding:13,borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:15,fontWeight:650}},linkedN===accts.length?'Finish':just===cur.id?'Next account…':'Next account'),
          h('button',{onClick:()=>{setJust('');fcStore.patch({done:doneIds.filter(x=>x!==cur.id)});update(d=>({...d,brief:{...d.brief,items:(d.brief.items||[]).map(x=>x.id===cur.id?{...x,kind:'link',feedUrl:''}:x)}}))},className:'act95',
            style:{padding:'13px 14px',borderRadius:skR(12),background:T.card,color:T.fg,fontSize:14,fontWeight:600}},'Redo')))
    :h('div',{style:{marginTop:6}},
      h('div',{style:stepS(true)},num(1,st.opened===cur.id),
        h('div',{style:{flex:1}},
          h('div',{style:{fontSize:14.5,fontWeight:600,marginBottom:8}},'Open RSS.app'),
          h('button',{onClick:openRssApp,className:'act95',style:{width:'100%',padding:12,borderRadius:skR(11),background:st.opened===cur.id?T.card:T.accent,color:st.opened===cur.id?T.fg:T.onAccent,fontSize:14.5,fontWeight:650,border:st.opened===cur.id?'1px solid '+T.hair:'none'}},
            st.opened===cur.id?'Open RSS.app again ↗':'Copy profile link & open RSS.app ↗'),
          h('div',{style:{fontSize:12,color:T.sub,marginTop:6}},'The profile link is copied for you.'))),
      h('div',{style:stepS(st.opened===cur.id)},num(2),
        h('div',{style:{flex:1,fontSize:14,lineHeight:1.5}},'In RSS.app, tap the link box, choose ',h('b',null,'Paste'),', then tap ',h('b',null,'Generate'),'.')),
      h('div',{style:stepS(st.opened===cur.id)},num(3),
        h('div',{style:{flex:1,fontSize:14,lineHeight:1.5}},'Tap ',h('b',null,'Copy'),' next to the new feed link (it starts with ',h('span',{style:{fontFamily:'ui-monospace,monospace',fontSize:12.5}},'rss.app/feeds/'),'), then come back here.')),
      h('div',{style:stepS(st.opened===cur.id||!!val)},num(4),
        h('div',{style:{flex:1,minWidth:0}},
          h('button',{onClick:()=>pasteNow(false),className:'act95'+(back?' fc-pulse':''),
            style:{width:'100%',padding:12,borderRadius:skR(11),background:back?T.accent:T.fg,color:back?T.onAccent:T.bg,fontSize:14.5,fontWeight:650}},'Paste the feed link'),
          h('input',{ref:inputRef,value:val,placeholder:'…or paste it here',inputMode:'url',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
            onChange:e=>{const v=e.target.value;setVal(v);setErr('');if(/^https?:\/\/\S+$/i.test(v.trim())&&isMadeFeedLink(v.trim()))tryValue(v,false)},
            onKeyDown:e=>{if(e.key==='Enter')tryValue(val,false)},
            style:{width:'100%',boxSizing:'border-box',marginTop:8,padding:'11px 12px',borderRadius:skR(10),border:'1px solid '+(err?'#c2410c':T.hair),background:T.search,color:T.fg,fontSize:16}}),
          IS_IOS&&back?h('div',{style:{fontSize:12,color:T.sub,marginTop:6}},'iPhone asks once: tap the small “Paste” bubble that appears.'):null,
          err?h('div',{className:'fc-in',style:{fontSize:12.5,color:'#c2410c',marginTop:6,lineHeight:1.45}},err):null))),
    !isLinked(cur)?h('div',{style:{display:'flex',justifyContent:'space-between',marginTop:8}},
      h('button',{onClick:()=>{fcStore.patch({skipped:skipped.concat(cur.id)});goNext()},style:{fontSize:14,color:T.sub,padding:'8px 2px'}},accts.length>1?'Skip this one':'Not now'),
      h('button',{onClick:()=>openExternalUrl(cur.profile),style:{fontSize:14,color:T.accent,padding:'8px 2px'}},'View profile ↗')):null);
  return h(Sheet,{T,onClose:close,title,z:160,maxH:'92%'},body);
}

/* ---------- add many accounts at once ----------
   Three ways in: paste a list (any mix of profile links and handles, one per line), pick a platform and
   type handles, or import an OPML file from another reader. Each line's platform is detected, the list is
   shown for a check (duplicates and unreadable lines are flagged), then everything goes in with one tap.
   Substacks go to My Routine and Blogs; other websites go to Blogs. */
const BULK_PLATS=[['instagram','Instagram'],['x','X'],['threads','Threads'],['telegram','Telegram'],['substack','Substack'],['bluesky','Bluesky'],['reddit','Reddit'],['mastodon','Mastodon']];
const BULK_PREFIX={ig:'instagram',insta:'instagram',instagram:'instagram',x:'x',twitter:'x',tw:'x',threads:'threads',tg:'telegram',telegram:'telegram',
  substack:'substack',ss:'substack',bsky:'bluesky',bluesky:'bluesky',reddit:'reddit',mastodon:'mastodon',masto:'mastodon',yt:'youtube',youtube:'youtube',blog:'blog',web:'blog',site:'blog'};
const BULK_RESERVED=/^(p|reel|reels|tv|explore|stories|accounts|i|home|search|intent|share|hashtag|status|login|signup|about|privacy|settings)$/i;
const BULK_TLD=/\.(com|org|net|io|co|in|blog|news|me|dev|app|xyz|uk|us|ai|substack\.com)(\/|$)/i;
const PLAT_LABEL=p=>p==='youtube'?'YouTube':p==='blog'?'Website':(SOCIAL[p]&&SOCIAL[p].label)||PLAT_NAME[p]||p;
function validHandle(p,hd){
  if(!hd)return false;
  if(p==='x')return/^\w{1,15}$/.test(hd);
  if(p==='instagram'||p==='threads')return/^[\w.]{1,30}$/.test(hd)&&!BULK_RESERVED.test(hd);
  if(p==='telegram')return/^\w{3,32}$/.test(hd);
  if(p==='bluesky')return/^[\w-]+(\.[\w-]+)+$/.test(hd);
  if(p==='mastodon')return/^[\w.]+@[\w-]+(\.[\w-]+)+$/.test(hd);
  if(p==='reddit')return/^(r|u)\/[\w-]{2,}$/.test(hd);
  if(p==='substack')return!!hd;
  return false;
}
/* one pasted line / word → {platform, handle | site | raw, key, label} or {bad, raw, why} */
function classifyAccount(raw0,def){
  let raw=String(raw0||'').trim().replace(/^[<(\["'•\-*]+|[>)\]"',;]+$/g,'').trim();
  if(!raw)return null;
  let p='';const pm=/^([a-z]+)\s*:\s*(?!\/\/)(.+)$/i.exec(raw);
  if(pm&&BULK_PREFIX[pm[1].toLowerCase()]){p=BULK_PREFIX[pm[1].toLowerCase()];raw=pm[2].trim()}
  const bareDomain=!/^@/.test(raw)&&!/^[\w.]+@/.test(raw)&&(/^www\./i.test(raw)||(/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(raw)&&(BULK_TLD.test(raw)||/\//.test(raw))));
  const url=/^https?:\/\//i.test(raw)?raw:bareDomain&&p!=='bluesky'?'https://'+raw:'';
  if(url){
    let u;try{u=new URL(url)}catch(e){return{bad:true,raw:raw0,why:'Not a link'}}
    const host=u.hostname.replace(/^(www|m|mobile)\./i,'').toLowerCase();
    if(/(^|\.)instagram\.com$/.test(host))p='instagram';
    else if(/^(x|twitter)\.com$/.test(host))p='x';
    else if(/^threads\.(net|com)$/.test(host))p='threads';
    else if(/^(t|telegram)\.me$/.test(host))p='telegram';
    else if(/(^|\.)substack\.com$/.test(host))p='substack';
    else if(host==='bsky.app')p='bluesky';
    else if(/(^|\.)reddit\.com$/.test(host))p='reddit';
    else if(/(^|\.)(youtube\.com|youtu\.be)$/.test(host))p='youtube';
    else if(/^\/@[\w.]+\/?$/.test(u.pathname)&&p!=='substack')p='mastodon';
    else if(p!=='substack')p='blog';
  }else if(!p){
    if(/^@?[\w.]+@[\w-]+(\.[\w-]+)+$/.test(raw))p='mastodon';
    else if(/^\/?(r|u)\/[\w-]+$/i.test(raw))p='reddit';
    else p=def||'instagram';
  }
  if(p==='youtube')return{platform:'youtube',raw:url||raw,key:'youtube:'+(url||raw).toLowerCase(),label:url?url.replace(/^https?:\/\/(www\.)?/,''):raw};
  if(p==='blog'){
    const site=normalizeUrl(url||raw);if(!site)return{bad:true,raw:raw0,why:'Not a link'};
    return{platform:'blog',site,key:'blog:'+site.toLowerCase().replace(/\/+$/,''),label:site.replace(/^https?:\/\/(www\.)?/,'').replace(/\/+$/,'')};
  }
  let hd=p==='telegram'?tgHandle(url||raw):p==='substack'?substackHandle(url||raw):socialHandle(p,url||raw);
  if(p==='bluesky'&&hd&&hd.indexOf('.')<0)hd+='.bsky.social';
  if(p==='reddit'&&hd)hd=hd.replace(/^(r|u)\//i,(m,a)=>a.toLowerCase()+'/');
  if(!validHandle(p,hd))return{bad:true,raw:raw0,why:'Not a valid '+PLAT_LABEL(p)+' handle or link'};
  return{platform:p,handle:hd,key:p+':'+hd.toLowerCase(),label:p==='reddit'?hd:p==='substack'?substackSite(hd).replace(/^https:\/\//,''):'@'+hd};
}
/* a feed link from an OPML file → the same shape (YouTube, Substack, Bluesky, Reddit, Mastodon, Telegram, else a blog) */
function classifyFeedUrl(feed,title,site){
  const f=String(feed||'').trim();if(!/^https?:\/\//i.test(f))return null;
  const name=String(title||'').trim().slice(0,120);let m;
  if((m=/youtube\.com\/feeds\/videos\.xml\?channel_id=([\w-]+)/i.exec(f)))return{platform:'youtube',channelId:m[1],name,key:'youtube:'+m[1].toLowerCase(),label:name||m[1]};
  if((m=/^https?:\/\/([\w-]+)\.substack\.com\/feed/i.exec(f))&&!/^(www|open)$/i.test(m[1]))return{platform:'substack',handle:m[1].toLowerCase(),name,key:'substack:'+m[1].toLowerCase(),label:name||m[1]+'.substack.com'};
  if((m=/bsky\.app\/profile\/([^/]+)\/rss/i.exec(f)))return{platform:'bluesky',handle:m[1],name,key:'bluesky:'+m[1].toLowerCase(),label:name||'@'+m[1]};
  if((m=/reddit\.com\/(r|u|user)\/([\w-]+)/i.exec(f))){const hd=(m[1].toLowerCase()==='r'?'r/':'u/')+m[2];return{platform:'reddit',handle:hd,name,key:'reddit:'+hd.toLowerCase(),label:name||hd}}
  if((m=/^https?:\/\/([^/]+)\/@([\w.]+)\.rss/i.exec(f))){const hd=m[2]+'@'+m[1];return{platform:'mastodon',handle:hd,name,key:'mastodon:'+hd.toLowerCase(),label:name||'@'+hd}}
  if((m=/t\.me\/s\/(\w+)/i.exec(f)))return{platform:'telegram',handle:m[1],name,key:'telegram:'+m[1].toLowerCase(),label:name||'@'+m[1]};
  let origin='';try{origin=new URL(site||f).origin}catch(e){}
  return{platform:'blog',feed:f,site:normalizeUrl(site)||origin||f,name,key:'blog:'+f.toLowerCase(),label:name||domainOf(f)||f};
}
function parseOpml(text){
  const doc=new DOMParser().parseFromString(String(text||''),'text/xml');
  return[].slice.call(doc.getElementsByTagName('outline')).filter(o=>o.getAttribute('xmlUrl'))
    .map(o=>classifyFeedUrl(o.getAttribute('xmlUrl'),o.getAttribute('title')||o.getAttribute('text'),o.getAttribute('htmlUrl'))).filter(Boolean);
}
/* everything you already follow, in the same key format, so a list can't add something twice */
function existingSourceKeys(brief,blogs){
  const s=new Set();
  ((brief&&brief.items)||[]).forEach(it=>{
    if(it.kind==='youtube'&&it.channelId)s.add('youtube:'+it.channelId.toLowerCase());
    if(it.kind==='telegram'&&it.handle)s.add('telegram:'+it.handle.toLowerCase());
    if(it.platform&&(it.socialHandle||it.handle))s.add(it.platform+':'+String(it.socialHandle||it.handle).replace(/^@/,'').toLowerCase());
  });
  (blogs||[]).forEach(f=>{if(f.feedUrl)s.add('blog:'+f.feedUrl.toLowerCase());if(f.site)s.add('blog:'+String(normalizeUrl(f.site)||f.site).toLowerCase().replace(/\/+$/,''))});
  return s;
}
/* add the checked rows: My Routine items (+ a Blogs entry for each Substack, a Blogs entry for each website) */
function addBulkSources(update,rows,blogs){
  const now=Date.now(),routine=[],newBlogs=[],ytRaw=[];
  const haveB=new Set((blogs||[]).map(f=>String(f.feedUrl||f.site||'').toLowerCase()));
  const pushBlog=b=>{const k=String(b.feedUrl||b.site).toLowerCase();if(haveB.has(k))return;haveB.add(k);newBlogs.push(b)};
  rows.forEach(r=>{
    const base={id:uid(),groupId:null,addedAt:now,channelId:'',feedUrl:'',handle:''};
    if(r.platform==='youtube'){
      if(r.channelId)routine.push({...base,kind:'youtube',channelId:r.channelId,url:'https://www.youtube.com/channel/'+r.channelId,name:r.name||'YouTube channel'});
      else ytRaw.push(r.raw);return;
    }
    if(r.platform==='blog'){pushBlog({id:uid(),name:r.name||domainOf(r.site||r.feed)||'Blog',site:r.site||r.feed,feedUrl:r.feed||'',groupId:null});return}
    const p=r.platform,P=SOCIAL[p],hd=r.handle;
    if(p==='telegram'){routine.push({...base,kind:'telegram',handle:hd,url:'https://t.me/'+hd,name:r.name||'@'+hd});return}
    const feed=P.feed?P.feed(hd):'';
    routine.push({...base,kind:feed?'rss':'link',feedUrl:feed,url:P.profile(hd),platform:p,socialHandle:hd,handle:p==='reddit'?'':hd,
      name:r.name||((p==='reddit'||p==='substack'?hd:'@'+hd)+' · '+P.label)});
    if(p==='substack')pushBlog({id:uid(),name:r.name||hd,site:P.profile(hd),feedUrl:feed,groupId:null});
  });
  update(d=>{const seen={...(d.blogSeen||{})};newBlogs.forEach(b=>{seen[b.id]=now}); // a new blog's back catalog isn't "new"
    return{...d,brief:{...d.brief,items:(d.brief.items||[]).concat(routine)},feeds:(d.feeds||[]).concat(newBlogs),blogSeen:seen}});
  ytRaw.forEach(raw=>addBriefSourceViaUpdate(update,{kind:'youtube',raw}));
  /* in the background: find each website's feed and fetch every new blog's first posts */
  (async()=>{for(const b of newBlogs){
    let feedUrl=b.feedUrl;
    if(!feedUrl){try{feedUrl=await discoverFeed(b.site)}catch(e){feedUrl=''}if(feedUrl)update(d=>({...d,feeds:(d.feeds||[]).map(x=>x.id===b.id?{...x,feedUrl}:x)}))}
    if(feedUrl){try{const es=await fetchRss(feedUrl);if(es&&es.length)update(d=>({...d,blogFeeds:{...(d.blogFeeds||{}),[b.id]:{fetchedAt:Date.now(),entries:es}}}))}catch(e){}}
  }})();
  return{routine:routine.length+ytRaw.length,blogs:newBlogs.length,bridged:routine.filter(x=>BRIDGED_PLATS[x.platform]).length};
}

function BulkAddBox({T,brief,blogs,update}){
  const [mode,setMode]=useState('paste'),[def,setDef]=useState('instagram'),[txt,setTxt]=useState('');
  const [rows,setRows]=useState(null),[sel,setSel]=useState(new Set()),[note,setNote]=useState(''),[opmlName,setOpmlName]=useState('');
  const fileRef=useRef(null);
  const small={fontSize:12.5,color:T.sub,lineHeight:1.5};
  const review=list=>{
    const have=existingSourceKeys(brief,blogs),seenK=new Set();
    const out=list.filter(Boolean).map(r=>{
      if(r.bad)return r;
      if(have.has(r.key))return{...r,dup:'already added'};
      if(seenK.has(r.key))return{...r,dup:'listed twice'};
      seenK.add(r.key);return r;
    });
    setRows(out);setSel(new Set(out.map((r,i)=>!r.bad&&!r.dup?i:-1).filter(i=>i>=0)));setNote('');
  };
  const check=()=>{
    const t=txt.replace(/\b([a-z]+)\s*:\s+(?=\S)/gi,(m,k)=>BULK_PREFIX[k.toLowerCase()]?k+':':m); // "ig: natgeo" → "ig:natgeo"
    review(t.split(/[\s,;]+/).map(w=>classifyAccount(w,def)));
  };
  const onFile=e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;setOpmlName(f.name);
    f.text().then(t=>{const list=parseOpml(t);if(!list.length){setRows(null);setNote('No feeds found in that file. Export OPML from your reader (Feedly, Inoreader, NetNewsWire, Miniflux…) and try again.');return}review(list)},
      ()=>setNote('Couldn’t read that file.'))};
  const add=()=>{
    const pick=(rows||[]).filter((r,i)=>sel.has(i));if(!pick.length)return;
    const r=addBulkSources(update,pick,blogs);
    setRows(null);setTxt('');setOpmlName('');
    setNote('✓ Added '+[r.routine?r.routine+' to My Routine':'',r.blogs?r.blogs+' to Blogs':''].filter(Boolean).join(' and ')+'.'
      +(r.bridged?' Instagram / X / Threads posts arrive after the next sync, a few minutes with a GitHub token (below).':''));
    setTimeout(()=>setNote(''),9000);
  };
  const chip=(on,label,fn,key)=>h('button',{key,onClick:fn,className:'act95',style:{padding:'6px 12px',borderRadius:skR(14),fontSize:13,fontWeight:600,flexShrink:0,background:on?T.fg:T.search,color:on?T.bg:T.fg}},label);
  const dest=r=>r.platform==='substack'?'My Routine + Blogs':r.platform==='blog'?'Blogs':'My Routine';
  const tabs=[['paste','Paste a list'],['handles','Platform + handles'],['opml','OPML file']];
  const goodN=sel.size;
  return h('div',{style:{marginTop:12,padding:12,borderRadius:skR(10),background:T.card,border:'1px solid '+T.hair}},
    h('div',{style:{fontSize:14,fontWeight:650,marginBottom:8}},'Add accounts'),
    h('div',{style:{display:'flex',gap:4,padding:3,borderRadius:skR(10),background:T.search,marginBottom:10}},tabs.map(([k,l])=>h('button',{key:k,onClick:()=>{setMode(k);setRows(null);setNote('')},className:'act95',
      style:{flex:1,padding:'7px 4px',borderRadius:skR(8),fontSize:12.5,fontWeight:650,background:mode===k?T.bg:'transparent',color:T.fg,boxShadow:mode===k?'0 1px 3px rgba(0,0,0,.12)':'none'}},l))),
    rows?h('div',null,
      h('div',{style:{...small,marginBottom:6}},rows.length+(rows.length===1?' line':' lines')+' read. Untick anything you don’t want.'),
      h('div',{style:{maxHeight:320,overflowY:'auto',borderTop:'1px solid '+T.hair}},rows.map((r,i)=>{
        const on=sel.has(i),dis=!!(r.bad||r.dup);
        return h('button',{key:i,disabled:dis,onClick:()=>setSel(s=>{const n=new Set(s);n.has(i)?n.delete(i):n.add(i);return n}),className:'act98',
          style:{display:'flex',alignItems:'center',gap:10,width:'100%',textAlign:'left',padding:'9px 2px',borderBottom:'1px solid '+T.hair,opacity:dis?.55:1,color:T.fg}},
          h('span',{style:{display:'flex',flexShrink:0,color:on?T.accent:T.sub}},Icons.checkCircle(19,on)),
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:14,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},r.bad?String(r.raw):r.label),
            h('div',{style:{fontSize:11.5,color:r.bad?'#c2410c':T.sub}},r.bad?r.why:PLAT_LABEL(r.platform)+' · '+(r.dup?r.dup:dest(r)))),
          !r.bad?h('span',{style:{flexShrink:0,fontSize:10.5,fontWeight:700,color:'#fff',background:(SOCIAL[r.platform]&&SOCIAL[r.platform].c)||(r.platform==='youtube'?'#d4564a':r.platform==='telegram'?'#229ED9':'#e8801f'),borderRadius:skR(5),padding:'2px 6px'}},PLAT_LABEL(r.platform)):null);
      })),
      h('div',{style:{display:'flex',gap:8,marginTop:10}},
        h('button',{onClick:add,disabled:!goodN,className:'act95',style:{flex:1,padding:'10px 16px',borderRadius:skR(9),background:T.accent,color:T.onAccent,fontSize:14,fontWeight:650,opacity:goodN?1:.5}},'Add '+goodN+(goodN===1?' source':' sources')),
        h('button',{onClick:()=>setRows(null),className:'act95',style:{padding:'10px 14px',borderRadius:skR(9),background:T.search,color:T.fg,fontSize:14,fontWeight:600}},'Back')))
    :mode==='opml'?h('div',null,
      h('div',{style:{...small,marginBottom:8}},'Import every feed from another reader (Feedly, Inoreader, NetNewsWire, Miniflux, Substack…). YouTube channels, Substacks, Bluesky, Reddit and Telegram go to My Routine; other sites go to Blogs.'),
      h('input',{ref:fileRef,type:'file',accept:'.opml,.xml,text/xml,application/xml,text/x-opml',onChange:onFile,style:{display:'none'}}),
      h('button',{onClick:()=>fileRef.current&&fileRef.current.click(),className:'act95',style:{padding:'10px 16px',borderRadius:skR(9),background:T.accent,color:T.onAccent,fontSize:14,fontWeight:650}},opmlName?'Choose another file':'Choose OPML file'))
    :h('div',null,
      mode==='paste'?h('div',{style:{...small,marginBottom:6}},'Paste links or handles, one per line, from any app: instagram.com/natgeo, x.com/nasa, t.me/durov, noahpinion.substack.com, name@mastodon.social, r/india… A prefix also works: ig: natgeo, x: nasa, substack: noahpinion.')
        :h('div',{style:{...small,marginBottom:6}},'Pick the platform, then type or paste handles separated by spaces, commas or new lines.'),
      h('div',{style:{display:'flex',alignItems:'center',gap:6,marginBottom:8,overflowX:'auto'},className:'sx'},
        mode==='paste'?h('span',{style:{fontSize:12,color:T.sub,flexShrink:0}},'Plain handles are'):null,
        BULK_PLATS.map(([k,l])=>chip(def===k,l,()=>setDef(k),k))),
      h('textarea',{value:txt,onChange:e=>setTxt(e.target.value),rows:mode==='paste'?5:2,autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
        placeholder:mode==='paste'?'https://www.instagram.com/natgeo/\nhttps://x.com/nasa\nnoahpinion.substack.com\nt.me/durov':def==='substack'?'noahpinion  astralcodexten  (or links)':def==='telegram'?'channel names, e.g. durov  telegram':'natgeo  nasa  (or profile links)',
        style:{width:'100%',boxSizing:'border-box',border:'1px solid '+T.hair,background:T.search,color:T.fg,borderRadius:skR(9),padding:'10px 11px',fontSize:16,resize:'vertical',fontFamily:'inherit'}}),
      h('button',{onClick:check,disabled:!txt.trim(),className:'act95',style:{marginTop:8,padding:'9px 16px',borderRadius:skR(9),background:T.accent,color:T.onAccent,fontSize:14,fontWeight:650,opacity:txt.trim()?1:.5}},'Check list')),
    note?h('div',{style:{...small,marginTop:8,color:note[0]==='✓'?'#2f9e44':'#c2410c'}},note):null);
}

/* Settings → Social RSS feed: the published links, add accounts (many at once), each account's status, and the backups */
function SocialFeedBox({T,brief,blogs,update}){
  const [ix,setIx]=useState(null),[err,setErr]=useState(false),[copied,setCopied]=useState('');
  const sync=useSourcesSync();
  useEffect(()=>{let alive=true;
    fetchWithTimeout(socialFeedIndexUrl(),{cache:'no-store'},9000).then(r=>r.ok?r.json():null).then(j=>{if(alive){if(j&&j.links)setIx(j);else setErr(true)}},()=>{if(alive)setErr(true)});
    return()=>{alive=false}},[sync.state==='live'?sync.liveAt:0]);
  const mine=socialAccountsOf(brief);
  const NAMES={all:'All accounts',telegram:'Telegram',instagram:'Instagram',x:'X',threads:'Threads',bluesky:'Bluesky',mastodon:'Mastodon',reddit:'Reddit',substack:'Substack'};
  const copy=(k,u)=>{copyText(u);setCopied(k);setTimeout(()=>setCopied(''),2000)};
  /* the server's word on each account (index.json), matched by platform + handle */
  const stOf=a=>ix&&ix.accounts.find(s=>s.platform===a.platform&&String(s.handle||'').toLowerCase()===String(a.handle||'').toLowerCase());
  const isBr=a=>!!BRIDGED_PLATS[a.platform];
  const down=a=>{const s=stOf(a);return isBr(a)&&s&&s.status!=='ok'};
  const needBackup=mine.filter(down);
  const line=a=>{
    const s=stOf(a);
    if(!isBr(a))return{t:(PLAT_NAME[a.platform]||'')+' · free feed'+(s&&s.status==='ok'?' · '+s.posts+' posts':''),bad:false};
    if(!s)return{t:(PLAT_NAME[a.platform]||'')+' · free feed after the next sync'+(a.feed?' · RSS.app backup set':''),bad:false};
    if(s.status==='ok')return{t:(PLAT_NAME[a.platform]||'')+' · '+(s.backup?'via RSS.app backup':'free via '+(s.via||'bridge'))+' · '+s.posts+' posts',bad:false};
    return{t:(PLAT_NAME[a.platform]||'')+' · free bridges blocked right now'+(s.stale?' (showing the last copy)':'')+(a.feed?' · backup not answering':' · add an RSS.app backup'),bad:true};
  };
  const okN=ix?ix.accounts.filter(a=>a.status==='ok').length:0;
  const small={fontSize:12.5,color:T.sub,lineHeight:1.5};
  return h('div',{style:{padding:'0 20px'}},
    h('div',{style:{...small,marginBottom:10}},'One RSS link with every Telegram, Instagram, X and Substack account in My Routine (plus one per platform), refreshed every 15 minutes, free. Instagram, X and Threads feeds come from free bridges (FxTwitter, RSS-Bridge, RSSHub) on your GitHub; an RSS.app link is only needed as a backup for an account they can’t reach.'),
    needBackup.length?h('button',{onClick:()=>fcStore.open(needBackup.map(a=>a.id)),className:'act95',
      style:{display:'flex',alignItems:'center',gap:12,width:'100%',textAlign:'left',padding:'12px 14px',borderRadius:skR(12),background:T.card,border:'1px solid #c2410c',color:T.fg,marginBottom:12}},
      h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:14.5,fontWeight:700}},needBackup.length+(needBackup.length===1?' account isn’t':' accounts aren’t')+' reachable for free right now'),
        h('span',{style:{display:'block',fontSize:12.5,color:T.sub,marginTop:2}},needBackup.map(a=>'@'+a.handle).slice(0,4).join(', ')+(needBackup.length>4?' +'+(needBackup.length-4):'')+' · tap to add RSS.app backups (optional)')),
      h('span',{style:{fontSize:20,color:T.sub}},'›')):null,
    !mine.length?h('div',{style:small},'No social accounts yet. Add them below, one or many at once.')
    :ix?h('div',{style:{display:'flex',flexDirection:'column',gap:8}},
      Object.keys(ix.links).map(k=>h('div',{key:k,style:{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:skR(10),background:T.card,border:'1px solid '+T.hair}},
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontSize:14.5,fontWeight:600}},NAMES[k]||k),
          h('div',{style:{fontSize:11.5,color:T.sub,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},ix.links[k])),
        h('button',{onClick:()=>copy(k,ix.links[k]),className:'act95',style:{padding:'7px 12px',borderRadius:skR(8),background:T.fg,color:T.bg,fontSize:13,fontWeight:600,flexShrink:0}},copied===k?'Copied ✓':'Copy'))),
      h('div',{style:small},'Updated '+fmtAgo(ix.builtAt)+' · '+okN+' of '+ix.accounts.length+' accounts working.'))
    :h('div',{style:small},err?'Not published yet. Send your sources to the server below; the feed appears within a few minutes.':'Loading…'),
    h(BulkAddBox,{T,brief,blogs,update}),
    mine.length?h('div',{style:{marginTop:12}},
      h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'4px 0 6px'}},'Your accounts · '+mine.length),
      mine.map(a=>{const l=line(a);return h('div',{key:a.id||a.platform+a.handle,style:{display:'flex',alignItems:'center',gap:10,padding:'9px 0',borderBottom:'1px solid '+T.hair}},
        h('div',{style:{flex:1,minWidth:0}},
          h('div',{style:{fontSize:14.5,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},a.platform==='substack'?substackSite(a.handle).replace(/^https:\/\//,''):a.platform==='reddit'?a.handle:'@'+(a.handle||'').replace(/^@/,'')),
          h('div',{style:{fontSize:12,color:l.bad?'#c2410c':T.sub}},l.t)),
        isBr(a)?h('button',{onClick:()=>fcStore.open(down(a)?needBackup.map(x=>x.id):[a.id],a.id),className:'act95',
          style:{padding:'6px 12px',borderRadius:skR(14),fontSize:12.5,fontWeight:600,background:down(a)&&!a.feed?T.fg:T.search,color:down(a)&&!a.feed?T.bg:T.fg,flexShrink:0}},a.feed?'Backup ✓':'Backup'):null)})):null);
}
/* Settings: how sources reach the server. With a token: automatic, with a status line. Without: the GitHub issue page. */
function SourcesSyncBox({T,S,brief,set,toastFn}){
  const st=useSourcesSync();
  const [draft,setDraft]=useState('');
  const sig=sourcesSig(brief),pending=hasSources(brief)&&st.sentSig!==sig;
  const{owner,repo}=repoSlug();
  const small={fontSize:12.5,color:T.sub,lineHeight:1.5};
  const color=st.state==='error'?'#c2410c':st.state==='live'?'#2f9e44':T.fg;
  return h('div',{style:{padding:'0 20px 12px'}},
    S.ghToken?h(Fragment,null,
      h('div',{style:{...small,marginBottom:10}},'Automatic: a few seconds after you add, remove or connect an account, the app sends your sources to GitHub and the feed rebuilds in about 2 minutes. No GitHub page to open.'),
      h('div',{style:{display:'flex',alignItems:'center',gap:10,padding:'11px 12px',borderRadius:skR(10),background:T.card,border:'1px solid '+T.hair}},
        st.state==='sending'||st.state==='building'?h(Spinner,{T,size:15}):h('span',{style:{width:9,height:9,borderRadius:skR(5),flexShrink:0,background:st.state==='error'?'#c2410c':pending?'#f59f00':'#2f9e44'}}),
        h('div',{style:{flex:1,fontSize:13.5,lineHeight:1.45,color}},pending&&st.state!=='sending'&&st.state!=='error'?'Changes waiting to send…':syncLabel(st)||'Up to date'),
        st.runUrl&&(st.state==='error'||st.state==='building')?h('button',{onClick:()=>openExternalUrl(st.runUrl),style:{fontSize:12.5,color:T.accent,flexShrink:0}},'Log ↗'):null),
      h('div',{style:{display:'flex',gap:8,marginTop:10}},
        h('button',{onClick:()=>syncSourcesNow(brief).then(()=>toastFn('Sent ✓'),e=>toastFn(String(e&&e.message||e))),disabled:st.state==='sending',className:'act95',
          style:{padding:'10px 16px',borderRadius:skR(10),background:T.accent,color:T.onAccent,fontSize:14,fontWeight:650,opacity:st.state==='sending'?.5:1}},st.state==='error'?'Try again':'Sync now'),
        h('button',{onClick:()=>{if(confirm('Disconnect GitHub? This removes the saved token from this device. You can paste a new one afterwards.')){set({ghToken:''});toastFn('GitHub disconnected')}},className:'act95',
          style:{padding:'10px 16px',borderRadius:skR(10),background:T.card,color:'#c2410c',fontSize:14,fontWeight:600,border:'1px solid '+T.hair}},'Disconnect GitHub')))
    :h(Fragment,null,
      h('div',{style:{...small,marginBottom:10}},'Make this automatic (recommended): paste a GitHub token and the app sends your sources itself. You only do this once, and transcripts use the same token.'),
      h('div',{style:{...small,lineHeight:1.7,marginBottom:8}},
        '1. ',h('a',{href:'https://github.com/settings/personal-access-tokens/new',target:'_blank',rel:'noopener',style:{color:T.accent}},'Create a fine-grained GitHub token ↗'),h('br'),
        '2. Repository access: only ',h('b',null,owner+'/'+repo),h('br'),
        '3. Permissions → Actions: ',h('b',null,'Read and write'),h('br'),
        '4. Generate, copy, and paste it here:'),
      h('div',{style:{display:'flex',gap:8}},
        h('input',{type:'password',value:draft,onChange:e=>setDraft(e.target.value),placeholder:'github_pat_…',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{flex:1,minWidth:0,padding:'10px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14,fontFamily:'ui-monospace,monospace'}}),
        h('button',{disabled:!draft.trim(),onClick:()=>{set({ghToken:draft.trim()});setDraft('');toastFn('GitHub connected. Sending your sources…')},className:'act95',
          style:{padding:'0 16px',borderRadius:skR(10),background:T.fg,color:T.bg,fontSize:14,fontWeight:650,opacity:draft.trim()?1:.4}},'Save')),
      h('div',{style:{...small,marginTop:12}},'Or without a token: GitHub opens a ready-made page; press “Submit new issue” (you need to be signed in to GitHub in Safari).'),
      h('button',{onClick:()=>setupServerRefresh(brief,toastFn),className:'act95',
        style:{marginTop:8,padding:'10px 16px',borderRadius:skR(10),background:T.card,color:T.fg,fontSize:14,fontWeight:600,border:'1px solid '+T.hair}},'Send via GitHub page ↗')));
}
function socialFeedAllUrl(){const{owner,repo}=repoSlug();return'https://raw.githubusercontent.com/'+owner+'/'+repo+'/social-feed/all.xml?t='+Math.floor(Date.now()/60000)}
/* In-app reader for your social feed: the server-built list (all accounts, newest first), or, until that exists,
   whatever My Routine has already fetched for your Telegram / Instagram / X accounts on this phone. */
function SocialReader({T,brief,onClose}){
  const [posts,setPosts]=useState(null),[src,setSrc]=useState(''),[flt,setFlt]=useState('all'),[busy,setBusy]=useState(false);
  const localPosts=()=>{
    const out=[],feeds=brief.feeds||{};
    (brief.items||[]).forEach(it=>{
      const isTg=it.kind==='telegram'&&it.handle,sp=it.platform&&SOCIAL[it.platform];if(!isTg&&!sp)return;
      const plat=isTg?'Telegram':sp.label,who=(it.name||'').replace(/\s*·\s*\w+$/,'');
      ((feeds[it.id]||{}).entries||[]).forEach(e=>out.push({id:e.id||e.url,title:e.title||e.caption||'Post',url:e.url,publishedMs:e.publishedMs||0,thumb:e.thumb||'',excerpt:e.excerpt||'',who,plat}));
    });
    return out.sort((a,b)=>b.publishedMs-a.publishedMs);
  };
  const load=async()=>{
    setBusy(true);
    try{
      const r=await fetchWithTimeout(socialFeedAllUrl(),{cache:'no-store'},9000);if(!r.ok)throw new Error('none');
      const es=parseRssText(await r.text()).map(e=>{const m=/^(.*?)\s·\s(\w+)$/.exec(e.author||'');return{...e,who:m?m[1]:(e.author||''),plat:m?m[2]:'',title:String(e.title||'').replace(/^[^:]{1,60}:\s*/,'')}});
      if(!es.length)throw new Error('empty');
      setPosts(es);setSrc('server');
    }catch(e){const l=localPosts();setPosts(l);setSrc(l.length?'phone':'')}
    setBusy(false);
  };
  useEffect(()=>{load()},[]);
  const plats=[...new Set((posts||[]).map(p=>p.plat).filter(Boolean))];
  const shown=(posts||[]).filter(p=>flt==='all'||p.plat===flt);
  return h('div',{style:{position:'fixed',inset:0,zIndex:190,background:T.bg,color:T.fg,display:'flex',flexDirection:'column',fontFamily:UIF}},
    h('div',{style:{padding:'calc(10px + '+SAFE_T+') 14px 8px',display:'flex',alignItems:'center',gap:8}},
      h('button',{onClick:onClose,'aria-label':'Close',className:'act90',style:{width:36,height:36,borderRadius:skR(18),background:T.card,color:T.fg,display:'flex',alignItems:'center',justifyContent:'center'}},Icons.x(18)),
      h('div',{style:{flex:1,fontSize:20,fontWeight:750}},'Social feed'),
      h('button',{onClick:load,disabled:busy,'aria-label':'Refresh',className:'act90',style:{width:36,height:36,borderRadius:skR(18),background:T.card,color:T.fg,display:'flex',alignItems:'center',justifyContent:'center',opacity:busy?.5:1}},Icons.refresh(18))),
    plats.length>1?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',padding:'2px 14px 8px'}},['all'].concat(plats).map(k=>h('button',{key:k,onClick:()=>setFlt(k),className:'act95',
      style:{padding:'7px 13px',borderRadius:skR(16),fontSize:13.5,fontWeight:600,flexShrink:0,background:flt===k?T.fg:T.card,color:flt===k?T.bg:T.fg}},k==='all'?'All':k))):null,
    h('div',{style:{flex:1,overflowY:'auto',padding:'4px 14px calc(24px + '+SAFE_B+')'}},
      posts===null?h('div',{style:{padding:'40px 10px',textAlign:'center',color:T.sub}},'Loading…')
      :!shown.length?h('div',{style:{padding:'40px 16px',textAlign:'center',color:T.sub,lineHeight:1.6,fontSize:14.5}},
        'Nothing to show yet.',h('br'),'Add your accounts in Settings → Social RSS feed and connect them. Posts appear a few minutes after your sources reach the server.')
      :h('div',{style:{display:'flex',flexDirection:'column',gap:10}},
        src==='phone'?h('div',{style:{fontSize:12,color:T.sub,padding:'0 2px'}},'Showing what this phone has fetched so far. The combined server feed isn’t published yet.'):null,
        shown.slice(0,150).map(p=>h('button',{key:p.id+p.url,onClick:()=>openExternalUrl(p.url),className:'act98',
          style:{display:'flex',gap:12,textAlign:'left',padding:12,borderRadius:skR(14),background:T.card,border:'1px solid '+T.hair,color:T.fg,width:'100%'}},
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:12,color:T.sub,marginBottom:4,fontWeight:600}},(p.who||'')+(p.plat?' · '+p.plat:'')+(p.publishedMs?' · '+fmtAgo(p.publishedMs):'')),
            h('div',{style:{fontSize:15,lineHeight:1.4,overflow:'hidden',display:'-webkit-box',WebkitLineClamp:4,WebkitBoxOrient:'vertical'}},p.title||p.excerpt||'Post')),
          p.thumb?h('img',{src:p.thumb,alt:'',loading:'lazy',style:{width:84,height:84,objectFit:'cover',borderRadius:skR(10),flexShrink:0}}):null)))));
}
function SettingsSheet({T,S,data,voices,update,usageKB,storeQuota,initialPage,onForceReload,onExport,onImport,onClearArchived,onEraseAll,onOpenBrowser,vaultSession,toastFn,onClose}){
  const set=p=>update(d=>({...d,settings:{...d.settings,...p}}));
  const [engSaved,setEngSaved]=useState('');
  const fileRef=useRef(null);
  const [srcCopied,setSrcCopied]=useState(0);
  const [page,setPage]=useState(initialPage||'root');
  /* live OpenRouter model catalog (cached for a day) */
  const orActive=(S.aiProvider||'openrouter')==='openrouter';
  const [orModels,setOrModels]=useState(null);
  const [orLoading,setOrLoading]=useState(false);
  const [orErr,setOrErr]=useState('');
  const [mq,setMq]=useState('');
  const loadOr=async()=>{
    setOrLoading(true);setOrErr('');
    try{
      const list=await fetchOpenRouterModels();
      setOrModels(list);
      try{localStorage.setItem('or_models_v1',JSON.stringify({at:Date.now(),list}))}catch(e){}
    }catch(e){setOrErr('Couldn\u2019t load the live list \u2014 using the built-in one.')}
    setOrLoading(false);
  };
  useEffect(()=>{
    if(page!=='ai'||!orActive||orModels)return;
    try{
      const c=JSON.parse(localStorage.getItem('or_models_v1')||'null');
      if(c&&Array.isArray(c.list)&&c.list.length&&Date.now()-c.at<86400000){setOrModels(c.list);return}
    }catch(e){}
    loadOr();
  },[page,orActive]);

  const head=t=>h('div',{style:{fontSize:12,fontWeight:650,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,padding:'24px 28px 8px'}},t);
  const archivedCount=data.articles.filter(a=>a.archived).length;
  const onSites=fn=>update(d=>({...d,sites:fn(d.sites||[])}));
  /* premium rows, iPhone-Settings style: a colour tile, the name with a one-line summary, the current value, › ;
     dividers start after the tile */
  const dk=isDarkTheme(S.theme);
  const tile=(icon,bg)=>h('span',{style:{width:32,height:32,borderRadius:skR(9),flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',
    background:bg,boxShadow:'inset 0 1px 0 rgba(255,255,255,.22), 0 1px 2px rgba(0,0,0,'+(dk?'.4':'.12')+')'}},icon);
  const navRow=(label,p2,icon,last,o)=>{o=o||{};return h('button',{key:p2||label,onClick:o.onClick||(()=>setPage(p2)),className:'act98 trc',
    style:{display:'flex',alignItems:'center',gap:13,width:'100%',padding:'0 0 0 14px',textAlign:'left',color:T.fg,background:'transparent'}},
    o.color?tile(icon,o.color):h('span',{style:{display:'flex',color:T.meta}},icon),
    h('span',{style:{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:10,padding:o.sub?'11px 14px 11px 0':'14px 14px 14px 0',borderBottom:last?'none':'0.5px solid '+T.hair}},
      h('span',{style:{flex:1,minWidth:0}},
        h('span',{style:{display:'block',fontSize:16,fontWeight:500,letterSpacing:'-.01em',color:o.danger?T.danger:T.fg}},label),
        o.sub?h('span',{style:{display:'block',fontSize:12.5,color:T.sub,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},o.sub):null),
      o.value?h('span',{style:{fontSize:14,color:T.sub,flexShrink:0,maxWidth:120,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},o.value):null,
      o.noChev?null:h('span',{style:{display:'flex',color:T.sub,opacity:.7,flexShrink:0}},Icons.chevR(15))))};
  const group=(...rows)=>h('div',{style:{margin:'0 16px',borderRadius:skR(16),overflow:'hidden',background:T.card,boxShadow:dk?'none':'0 1px 0 rgba(0,0,0,.03)'}},...rows);
  const PAGE_TITLES={routine:'My Routine',homepage:'Home page',display:'Display & Motion',appearance:'Appearance',behavior:'Behavior',socialrss:'Social RSS feed',miniflux:'Miniflux',voices:'Voices',ai:'AI Assistant',sites:'Browser & Sites',data:'Syncing & Backup'};

  let content;
  if(page==='root'){
    const HOME_NAMES={dash:'Home',news:'Newspaper',brief:'My Routine',headlines:'Headlines',home:'Library',photos:'Photos',blogs:'Blogs',liked:'Liked',archive:'Archive',notes:'Notes',threads:'Threads',tags:'Tags'};
    const nSocial=socialAccountsOf(data.brief||{}).length;
    const aiName=S.aiProvider==='gemini'?'Gemini':S.aiProvider==='claude'?chatName():'OpenRouter';
    const stat=(n,l)=>h('div',{style:{flex:1,textAlign:'center'}},h('div',{style:{fontSize:19,fontWeight:750,letterSpacing:'-.02em'}},n),h('div',{style:{fontSize:11,opacity:.6,marginTop:1}},l));
    const swatch=th=>{const on=(S.theme||'light')===th.id;return h('button',{key:th.id,onClick:()=>set({theme:th.id}),'aria-label':th.label+' theme','aria-pressed':on,className:'act90',
      style:{display:'flex',flexDirection:'column',alignItems:'center',gap:5,flex:1,color:'#fff'}},
      h('span',{style:{width:30,height:30,borderRadius:skR(15),background:'linear-gradient(135deg,'+th.bg+' 50%,'+th.card+' 50%)',border:'1px solid rgba(255,255,255,.28)',
        boxShadow:on?'0 0 0 2px #0b2a27, 0 0 0 4px #b9f27c':'none',transition:'box-shadow 160ms'}}),
      h('span',{style:{fontSize:11,fontWeight:on?700:500,opacity:on?1:.65}},th.label))};
    content=h(Fragment,null,
      /* hero: the brand card with library stats and a one-tap theme switch */
      h('div',{style:{margin:'4px 16px 0',borderRadius:skR(22),padding:'18px 18px 16px',color:'#fff',position:'relative',overflow:'hidden',
        background:'radial-gradient(120% 90% at 85% 0%,rgba(125,255,176,.22),rgba(125,255,176,0) 60%),linear-gradient(140deg,#124a43 0%,#06201f 100%)',boxShadow:'0 10px 30px rgba(4,20,23,'+(dk?'.5':'.25')+')'}},
        h('div',{style:{display:'flex',alignItems:'center',gap:14}},
          h('img',{src:'icon-180.png',alt:'',style:{width:58,height:58,borderRadius:skR(15),boxShadow:'0 4px 14px rgba(0,0,0,.35)',flexShrink:0}}),
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:22,fontWeight:800,letterSpacing:'-.02em'}},'Evolve'),
            h('span',{style:{display:'inline-flex',alignItems:'center',gap:5,marginTop:5,padding:'3px 9px',borderRadius:skR(12),fontSize:11.5,fontWeight:800,letterSpacing:'.02em',color:'#0b2a1c',
              background:'linear-gradient(90deg,#7ee06a,#e2ff7e)'}},'✦ PREMIUM · ALL UNLOCKED'))),
        h('div',{style:{display:'flex',margin:'16px -4px 0',padding:'12px 0',borderTop:'1px solid rgba(255,255,255,.12)',borderBottom:'1px solid rgba(255,255,255,.12)'}},
          stat(data.articles.length,'Saved'),stat(((data.brief&&data.brief.items)||[]).length,'Sources'),stat((data.feeds||[]).length,'Blogs')),
        h('div',{style:{display:'flex',marginTop:14}},Object.values(THEMES).map(swatch))),
      head('Start'),
      group(navRow('Home page','homepage',Icons.phone(18),true,{color:'#5e5ce6',sub:'The screen the app opens on',value:HOME_NAMES[S.homePage||'dash']})),
      head('Look & feel'),
      group(
        navRow('Display & Motion','display',Icons.sun(18),false,{color:'#0a84ff',sub:'Interface, text size, font, motion',value:window.InstaSkins?((InstaSkins.SKINS[S.skin]||InstaSkins.SKINS.classic).label):''}),
        navRow('Appearance','appearance',Icons.contrast(18),false,{color:'#8e5bf0',sub:'Theme, reading fonts',value:(THEMES[S.theme]||THEMES.light).label}),
        navRow('Behavior','behavior',Icons.bolt(18),true,{color:'#ff9f0a',sub:'Swipes, speed reading'})),
      head('My Routine'),
      group(navRow('My Routine','routine',Icons.sun(18),true,{color:'linear-gradient(135deg,#f9a825,#d62976)',sub:'Tabs, opening tab per app, sync, groups',value:(S.ghToken?'Auto sync':'')})),
      head('Feeds'),
      group(
        navRow('Social RSS feed','socialrss',Icons.rss(18),false,{color:'linear-gradient(135deg,#f9a825,#e1306c 55%,#833ab4)',sub:'Instagram, X, Telegram, Substack',value:nSocial?nSocial+' accounts':''}),
        navRow('Miniflux','miniflux',Icons.news(18),true,{color:'#30b0c7',sub:'Your own reader server',value:S.mfUrl?'Connected':'Off'})),
      head('Assistants'),
      group(
        navRow('Voices','voices',Icons.headphones(18),false,{color:'#ff375f',sub:'Read aloud, speed, voices'}),
        navRow('AI Assistant','ai',Icons.ai(18),false,{color:'linear-gradient(135deg,#7d5cff,#c86dd7)',sub:'Summaries, translation, questions',value:aiName}),
        navRow('Browser & Sites','sites',Icons.globe(18),true,{color:'#34c759',sub:'Search engine, blockers, sites'})),
      head('Data'),
      group(
        navRow('Syncing & Backup','data',Icons.download(18),false,{color:'#64748b',sub:'Export, import, reminders',value:S.lastBackupAt?timeAgo(S.lastBackupAt):'No backup'}),
        navRow('Force reload to latest version',null,Icons.refresh(18),true,{color:'#8e8e93',sub:'Your library and settings stay',noChev:true,onClick:()=>onForceReload&&onForceReload()})),
      h('div',{style:{padding:'26px 20px 10px',display:'flex',flexDirection:'column',alignItems:'center',gap:8}},
        h('img',{src:'icon-180.png',alt:'',style:{width:30,height:30,borderRadius:skR(8),opacity:.9}}),
        h('div',{style:{fontSize:12.5,fontWeight:600,color:T.meta}},'Evolve · v'+APP_VERSION),
        h('div',{style:{fontSize:11.5,color:T.sub,textAlign:'center',lineHeight:1.5,maxWidth:280}},'Your personal read-it-later app. Everything is stored privately on this device.')));
  }else if(page==='homepage'){
    const opts=[
      ['dash','Home','Your widgets: trending and more',Icons.home(20)],
      ['news','Newspaper','Today’s Eenadu as shorts',Icons.newspaper(20)],
      ['brief','My Routine','The channels & videos you check each day',Icons.phone(20)],
      ['headlines','Headlines','Today’s India news home',Icons.newspaper(20)],
      ['home','Library','Everything you’ve saved',libIcon(20)],
      ['photos','Photos','Your photos, albums & files',Icons.image(20)],
      ['blogs','Blogs','Your followed feeds',Icons.rss(20)],
      ['liked','Liked','Articles you’ve hearted',Icons.heart(20)],
      ['archive','Archive','Articles you’ve finished',Icons.archive(20)],
      ['notes','Notes','Your highlights & notes',Icons.notes(20)],
      ['threads','Threads','Your saved threads',Icons.thread(20)],
      ['tags','Tags','Browse by tag',Icons.tag(20)]
    ];
    const cur=S.homePage||'dash';
    content=h(Fragment,null,
      h('div',{style:{padding:'10px 20px 6px',fontSize:13,color:T.sub,lineHeight:1.55}},'Choose which screen opens when you launch the app. This is your own pick — change it any time.'),
      h('div',{style:{margin:'6px 16px 0',border:'1px solid '+T.hair,borderRadius:skR(14),overflow:'hidden'}},
        opts.map(([id,label,sub,icon],i)=>h('button',{key:id,onClick:()=>set({homePage:id}),className:'act98 trc',
          style:{display:'flex',alignItems:'center',gap:14,width:'100%',padding:'14px 16px',textAlign:'left',color:T.fg,borderBottom:i===opts.length-1?'none':'1px solid '+T.hair,background:cur===id?T.card:'transparent'}},
          h('span',{style:{display:'flex',color:cur===id?T.accent:T.meta}},icon),
          h('div',{style:{flex:1,minWidth:0}},
            h('div',{style:{fontSize:15.5,fontWeight:cur===id?650:500}},label),
            h('div',{style:{fontSize:12,color:T.sub,marginTop:1}},sub)),
          cur===id?h('span',{style:{display:'flex',color:T.accent}},Icons.check(19)):null))),
      h('div',{style:{padding:'16px 20px 8px',fontSize:12,color:T.sub,lineHeight:1.5}},'Every screen is still one tap away from the ☰ menu and the header icons.'));
  }else if(page==='display'){
    const lbl=t=>h('div',{style:{padding:'18px 20px 8px',fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},t);
    const card=kids=>h('div',{style:{margin:'0 16px',border:'1px solid '+T.hair,borderRadius:skR(14),overflow:'hidden'}},kids);
    const pick=(on,label,onClick,style,sub)=>h('button',{key:label,onClick,className:'act95 trc',style:Object.assign({flex:1,minWidth:0,padding:'12px 6px',borderRadius:skR(12),background:on?T.fg:T.card,color:on?T.bg:T.fg,fontWeight:650,fontSize:13.5,textAlign:'center'},style||{})},label,sub?h('div',{style:{fontSize:10.5,fontWeight:500,opacity:.7,marginTop:2}},sub):null);
    const sw=(label,sub,on,k)=>h('button',{onClick:()=>set({[k]:!on}),className:'act98',style:{display:'flex',alignItems:'center',gap:12,width:'100%',padding:'14px 16px',textAlign:'left',color:T.fg,borderBottom:'1px solid '+T.hair}},
      h('div',{style:{flex:1}},h('div',{style:{fontSize:15.5,fontWeight:550}},label),h('div',{style:{fontSize:12,color:T.sub,marginTop:2,lineHeight:1.4}},sub)),
      h('span',{style:{width:50,height:30,borderRadius:skR(15),background:on?'#34c759':T.hair,position:'relative',flexShrink:0,transition:'background-color 200ms'}},h('span',{style:{position:'absolute',top:2,left:2,width:26,height:26,borderRadius:skR(13),background:'#fff',boxShadow:'0 1px 3px rgba(0,0,0,.3)',transform:on?'translateX(20px)':'none',transition:'transform 260ms cubic-bezier(.2,1.4,.4,1)'}})));
    const size=S.uiSize||'default',font=S.uiFont||'system',motion=S.motion||'rich';
    /* Interface (skins.js): the same app in another look. A tiny phone in each skin's own colours */
    const SK=window.InstaSkins,curSkin=(S.skin||'classic');
    const skinCard=k=>{const sk=SK.SKINS[k],P=SK.make(THEMES[S.theme]||THEMES.light,{skin:k},true),on=curSkin===k,r=n=>sk.radius(n);
      return h('button',{key:k,onClick:()=>set({skin:k}),'aria-pressed':on,className:'act95',style:{display:'flex',flexDirection:'column',gap:8,padding:8,borderRadius:skR(16),textAlign:'left',color:T.fg,
          background:T.card,boxShadow:on?'inset 0 0 0 2px '+T.accent:'inset 0 0 0 1px '+T.hair}},
        h('span',{'aria-hidden':true,style:{position:'relative',display:'block',height:112,borderRadius:r(12),overflow:'hidden',background:P.bgFx,border:'1px solid '+P.hair}},
          h('span',{style:{position:'absolute',left:9,top:10,width:'46%',height:7,borderRadius:4,background:P.fg,opacity:.9}}),
          h('span',{style:{position:'absolute',left:9,right:9,top:25,height:34,borderRadius:r(10),background:P.card,border:sk.id==='classic'?'none':'1px solid '+P.hair}},
            h('span',{style:{position:'absolute',left:7,top:7,width:'55%',height:5,borderRadius:3,background:P.fg,opacity:.75}}),
            h('span',{style:{position:'absolute',left:7,top:17,width:'35%',height:4,borderRadius:3,background:P.sub,opacity:.8}}),
            h('span',{style:{position:'absolute',right:7,top:10,width:14,height:14,borderRadius:7,background:P.accent}})),
          h('span',{style:{position:'absolute',left:9,top:65,width:'calc(50% - 13px)',height:20,borderRadius:r(8),background:P.card,border:sk.id==='classic'?'none':'1px solid '+P.hair}}),
          h('span',{style:{position:'absolute',right:9,top:65,width:'calc(50% - 13px)',height:20,borderRadius:r(8),background:P.card,border:sk.id==='classic'?'none':'1px solid '+P.hair}}),
          h('span',{style:{position:'absolute',left:'22%',right:'22%',bottom:6,height:14,borderRadius:7,background:P.navBg||hexA(P.fg,.08),border:'1px solid '+(P.navBorder||P.hair)}},
            h('span',{style:{position:'absolute',left:'calc(50% - 4px)',top:3,width:8,height:6,borderRadius:3,background:P.accent}}))),
        h('span',{style:{display:'flex',alignItems:'center',gap:6,padding:'0 2px'}},
          h('span',{style:{flex:1,minWidth:0,fontSize:14,fontWeight:700}},sk.label),
          on?h('span',{style:{display:'flex',color:T.accent}},Icons.check(16)):null),
        h('span',{style:{padding:'0 2px 2px',fontSize:11.5,lineHeight:1.35,color:T.sub}},sk.blurb))};
    content=h(Fragment,null,
      SK?lbl('Interface'):null,
      SK?h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,padding:'0 16px'}},SK.ORDER.map(skinCard)):null,
      SK?h('div',{style:{padding:'8px 20px 2px',fontSize:12,color:T.sub,lineHeight:1.5}},'Every feature works the same in each interface. Appearance → Theme picks its light (Light, Sepia) or dark (Dark, Black) version.'):null,
      h('div',{style:{margin:'8px 16px 0',padding:'16px',borderRadius:skR(16),background:T.card}},
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},'Preview'),
        h('div',{style:{fontSize:22,fontWeight:800,letterSpacing:'-.02em',marginTop:6}},'Good evening'),
        h('div',{style:{fontSize:14,color:T.meta,marginTop:4,lineHeight:1.45}},'This is how lists, menus and buttons look. తెలుగు · हिन्दी')),
      lbl('Text size'),
      h('div',{style:{display:'flex',gap:6,padding:'0 16px'}},UI_SIZES.map(([k,l,p])=>pick(size===k,l,()=>set({uiSize:k}),{fontSize:Math.round(12*p/100)},p+'%'))),
      lbl('App font'),
      h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6,padding:'0 16px'}},Object.keys(UI_FONTS).map(k=>pick(font===k,UI_FONTS[k][0],()=>set({uiFont:k}),{fontFamily:UI_FONTS[k][1],fontSize:15}))),
      lbl('Readability'),
      card([sw('Bold text','Heavier letters everywhere in the app',!!S.boldText,'boldText'),sw('Higher contrast','Darker secondary text and labels',!!S.contrast,'contrast')]),
      lbl('Motion'),
      h('div',{style:{display:'flex',gap:6,padding:'0 16px'}},[['rich','Rich','Springs & effects'],['subtle','Subtle','Gentle fades'],['off','Off','No animation']].map(([k,l,sub])=>pick(motion===k,l,()=>set({motion:k}),null,sub))),
      h('div',{style:{padding:'10px 20px 4px',fontSize:11.5,color:T.sub,lineHeight:1.5}},(()=>{const f=window.__screenFit||{};return'Screen fit: page '+(f.inner||window.innerHeight)+' pt of '+(f.screen||screen.height)+' pt'+(f.gap?' · stretched by '+f.gap+' pt to fill the bottom':' · fills the screen')+(f.standalone?'':' · (opened in Safari, not from the home screen)')})()),
      h('div',{style:{padding:'4px 20px 16px',fontSize:12,color:T.sub,lineHeight:1.55}},'Rich adds spring sheets, page transitions, cards that press in, a springy tab bar and a little celebration when a routine is done. If your iPhone has Reduce Motion on, the app follows it until you pick here.'));
  }else if(page==='appearance'){
    content=h(Fragment,null,
      h('div',{style:{padding:'14px 20px 0',fontSize:14.5,fontWeight:600}},'Theme'),
      h('div',{style:{display:'flex',justifyContent:'space-around',padding:'10px 20px 4px'}},
        Object.values(THEMES).map(t=>h('button',{key:t.id,onClick:()=>set({theme:t.id}),className:'act90 trt',style:{display:'flex',flexDirection:'column',alignItems:'center',gap:6}},
          h('span',{style:{width:44,height:44,borderRadius:'50%',background:window.InstaSkins?InstaSkins.make(t,S,true).bgFx:t.swatch,border:S.theme===t.id?('2.5px solid '+T.accent):('1.5px solid '+(t.id==='light'?'#d5d5d8':T.hair)),display:'flex',alignItems:'center',justifyContent:'center',color:window.InstaSkins?InstaSkins.make(t,S,true).fg:t.fg,fontFamily:'Georgia,serif',fontSize:16}},'A'),
          h('span',{style:{fontSize:11.5,color:S.theme===t.id?T.fg:T.sub,fontWeight:S.theme===t.id?600:400}},t.label)))),
      h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'18px 20px 0'}},
        h('span',{style:{fontSize:14.5,flex:1}},'Reading font'),
        h('select',{value:S.font,onChange:e=>set({font:e.target.value}),style:{padding:'9px 12px',borderRadius:skR(9),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14}},
          FONTS.map(f=>h('option',{key:f.id,value:f.id},f.label)))),
      h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'16px 20px 0'}},
        h('span',{style:{fontSize:14.5,flex:1}},'Text size'),
        h('button',{onClick:()=>set({fontSize:clamp(S.fontSize-1,15,26)}),className:'act95',style:{padding:'8px 16px',borderRadius:skR(9),background:T.card,color:T.fg,fontSize:13,fontFamily:'Georgia,serif'}},'A'),
        h('span',{style:{fontSize:13,color:T.meta,width:40,textAlign:'center'}},S.fontSize+'px'),
        h('button',{onClick:()=>set({fontSize:clamp(S.fontSize+1,15,26)}),className:'act95',style:{padding:'5px 16px',borderRadius:skR(9),background:T.card,color:T.fg,fontSize:19,fontFamily:'Georgia,serif'}},'A')),
      h('div',{style:{padding:'18px 20px 8px',fontSize:12,color:T.sub,lineHeight:1.5}},'Pick your theme above. Line spacing and per-article tweaks live in the Aa menu inside the reader.'));
  }else if(page==='behavior'){
    content=h(Fragment,null,
      head('Speed reading'),
      h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'0 20px'}},
        h('input',{type:'range',min:150,max:700,step:10,value:S.wpm,onChange:e=>set({wpm:+e.target.value}),style:{flex:1,accentColor:T.accent}}),
        h('span',{style:{fontSize:13,color:T.meta,width:70,textAlign:'right'}},S.wpm+' wpm')),
      head('Gestures'),
      h('div',{style:{padding:'0 20px 8px',fontSize:13.5,color:T.meta,lineHeight:1.7}},
        'Swipe right on an article \u2014 Like',h('br'),
        'Swipe left \u2014 Archive (or unarchive)',h('br'),
        'Long-press \u2014 all actions',h('br'),
        'Select text in the reader \u2014 highlight or add a note'));
  }else if(page==='routine'){
    const dt=S.routineDefaultTab||{};
    const apps=SRC_DEF.filter(([k])=>k!=='web'&&((data.brief&&data.brief.items)||[]).some(it=>srcOf(it)===k));
    content=h(Fragment,null,
      head('Layout'),
      h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'0 20px 14px'}},
        h('div',{style:{flex:1}},
          h('div',{style:{fontSize:15.5}},'FeedDeck mode'),
          h('div',{style:{fontSize:12.5,color:T.sub,marginTop:3,lineHeight:1.45}},'Every group as a column of posts, side by side on a wide screen and one at a time with a tab bar on a phone. Default keeps Feed, Reels and Accounts.')),
        h('div',{style:{display:'flex',gap:6,flexShrink:0}},
          [[false,'Default'],[true,'FeedDeck']].map(o=>h('button',{key:o[1],onClick:()=>set({feedDeckMode:o[0]}),className:'act95 trc','aria-pressed':!!S.feedDeckMode===o[0],
            style:{padding:'8px 12px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:!!S.feedDeckMode===o[0]?T.fg:T.card,color:!!S.feedDeckMode===o[0]?T.bg:T.meta}},o[1])))),
      /* FeedDeck: the page My Routine opens on */
      S.feedDeckMode?h(Fragment,null,
        head('My Routine opens on'),
        h('div',{style:{padding:'0 20px 6px',fontSize:12.5,color:T.sub,lineHeight:1.5}},'The page you land on each time you open My Routine.'),
        RT_OPENS.map(([v,l,d])=>{const on=(S.rtOpensOn||'fs')===v;
          return h('button',{key:v,onClick:()=>{vibrate(5);set({rtOpensOn:v})},role:'radio','aria-checked':on,className:'act98',
            style:{display:'flex',alignItems:'center',gap:12,width:'100%',padding:'10px 20px',textAlign:'left',color:T.fg}},
            h('span',{style:{width:20,height:20,borderRadius:skR(10),flexShrink:0,boxSizing:'border-box',border:on?'6px solid '+T.accent:'2px solid '+T.meta}}),
            h('span',{style:{flex:1,minWidth:0}},h('span',{style:{display:'block',fontSize:15.5}},l),h('span',{style:{display:'block',fontSize:12.5,color:T.sub,marginTop:2}},d)))})):null,
      head('Each app opens on'),
      h('div',{style:{padding:'0 20px 4px',fontSize:12.5,color:T.sub,lineHeight:1.5}},'The tab each app opens on when you go to My Routine or switch apps.'),
      (apps.length?apps:[['youtube','YouTube'],['instagram','Instagram']]).map(([k,l])=>{const cur=routineDefaultTab(S,k);
        return h('div',{key:k,style:{display:'flex',alignItems:'center',gap:12,padding:'10px 20px'}},
          h('span',{style:{display:'flex',color:T.meta}},(SRC_ICON[k]||SRC_ICON.web)(18)),
          h('div',{style:{flex:1,fontSize:15.5}},k==='x'?'X':l),
          h('div',{style:{display:'flex',gap:6,flexShrink:0}},[['feed','Feed'],['reels','Reels']].map(([v,vl])=>h('button',{key:v,onClick:()=>set({routineDefaultTab:Object.assign({},dt,{[k]:v})}),className:'act95 trc','aria-pressed':cur===v,
            style:{padding:'8px 14px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:cur===v?T.fg:T.card,color:cur===v?T.bg:T.meta}},vl))))}),
      head('Automatic sync to GitHub'),
      h(SourcesSyncBox,{T,S,brief:data.brief||{},set,toastFn}),
      head('My Routine tabs'),
      h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'0 20px 14px'}},
        h('div',{style:{flex:1}},
          h('div',{style:{fontSize:15.5}},'Legacy tab'),
          h('div',{style:{fontSize:12.5,color:T.sub,marginTop:3,lineHeight:1.45}},'The earlier Today and List screens. Hide it to keep just Feed, Reels and Accounts.')),
        h('div',{style:{display:'flex',gap:6,flexShrink:0}},
          [[false,'Show'],[true,'Hide']].map(o=>h('button',{key:o[1],onClick:()=>set({routineHideLegacy:o[0]}),className:'act95 trc','aria-pressed':!!S.routineHideLegacy===o[0],
            style:{padding:'8px 12px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:!!S.routineHideLegacy===o[0]?T.fg:T.card,color:!!S.routineHideLegacy===o[0]?T.bg:T.meta}},o[1])))),
      head('My Routine groups'),
      h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'0 20px'}},
        h('div',{style:{flex:1}},
          h('div',{style:{fontSize:15.5}},'Layout'),
          h('div',{style:{fontSize:12.5,color:T.sub,marginTop:3,lineHeight:1.45}},'Show your groups as a row of stories on top, or as a rail down the side.')),
        h('div',{style:{display:'flex',gap:6,flexShrink:0}},
          [['stories','Tabs on top'],['rail','Side rail']].map(o=>h('button',{key:o[0],onClick:()=>set({routineLayout:o[0]}),className:'act95 trc',
            style:{padding:'8px 12px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:(S.routineLayout||'stories')===o[0]?T.fg:T.card,color:(S.routineLayout||'stories')===o[0]?T.bg:T.meta}},o[1])))),
      (S.routineLayout||'stories')==='rail'?h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'16px 20px 0'}},
        h('div',{style:{flex:1}},
          h('div',{style:{fontSize:15.5}},'Side rail size'),
          h('div',{style:{fontSize:12.5,color:T.sub,marginTop:3,lineHeight:1.45}},'Minimised shows each group as two letters.')),
        h('div',{style:{display:'flex',gap:6,flexShrink:0}},
          [[false,'Minimise'],[true,'Maximise']].map(o=>h('button',{key:o[1],onClick:()=>set({routineRailMax:o[0]}),className:'act95 trc',
            style:{padding:'8px 12px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:!!S.routineRailMax===o[0]?T.fg:T.card,color:!!S.routineRailMax===o[0]?T.bg:T.meta}},o[1])))):null,
      head('Feed proxy (optional)'),
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,marginBottom:10}},'My Routine reads YouTube, Telegram and RSS through public proxies, which are often slow or blocked. Deploy worker/feed-proxy.js from the repo on Cloudflare Workers (free) and paste its address here, e.g. https://your-worker.workers.dev/?url='),
        h('input',{defaultValue:(()=>{try{return localStorage.getItem(FEED_PROXY_KEY)||''}catch(e){return''}})(),placeholder:'https://your-worker.workers.dev/?url=',autoCapitalize:'off',autoCorrect:'off',spellCheck:false,
          onChange:e=>{try{const v=e.target.value.trim();v?localStorage.setItem(FEED_PROXY_KEY,v):localStorage.removeItem(FEED_PROXY_KEY)}catch(err){}},
          style:{width:'100%',padding:'11px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14,boxSizing:'border-box'}})),
      head('Server-side refresh (GitHub)'),
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,marginBottom:10}},'A scheduled GitHub job fetches your sources from a server and the app reads the result instantly — no public proxies. '+(S.ghToken?'Your GitHub token is set, so the app sends your sources by itself whenever they change.':'Tap the button, then press “Submit new issue” on GitHub. Or add a GitHub token in Settings → Social RSS feed and it happens by itself.')),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},
          h('button',{onClick:()=>setupServerRefresh(data.brief,msg=>{setSrcCopied(-1);setTimeout(()=>setSrcCopied(0),2500)}),
            className:'act95',style:{padding:'10px 16px',borderRadius:skR(10),background:T.accent,color:T.onAccent,fontSize:14,fontWeight:650}},
            snapshotWasSeen()?'Update sources on GitHub':'Save sources to GitHub'),
          h('button',{onClick:()=>{
              const urls=sourceUrlsOf(data.brief);
              copyText(sourcesJson(data.brief));setSrcCopied(urls.length);setTimeout(()=>setSrcCopied(0),2500)},
            className:'act95',style:{padding:'10px 16px',borderRadius:skR(10),background:T.card,color:T.fg,fontSize:14,fontWeight:600,border:'1px solid '+T.hair}},
            srcCopied>0?'Copied '+srcCopied+' sources ✓':'Copy my sources'))),
    );
  }else if(page==='voices'){
    const teluguVoiceInstalled=voices.some(v=>v.lang&&v.lang.toLowerCase().startsWith('te'));
    content=h(Fragment,null,
      head('Speech rate'),
      h('div',{style:{padding:'0 20px'}},
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',paddingBottom:4}},
          RATES.map(r=>h('button',{key:r,onClick:()=>set({ttsRate:r}),className:'act95 trc',style:{padding:'7px 13px',borderRadius:skR(16),fontSize:13,fontWeight:600,background:S.ttsRate===r?T.fg:T.card,color:S.ttsRate===r?T.bg:T.meta,flexShrink:0}},r+'\u00d7')))),
      head('Voice language'),
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,marginBottom:12}},'Pick a language for articles. Indic text (Telugu, Hindi\u2026) is also detected automatically and spoken in the right voice regardless of this setting.'),
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',paddingBottom:8}},
          [['','Default'],...INDIC_TTS_LANGS.map(([code,label])=>['lang:'+code,label])].map(([val,label])=>
            h('button',{key:val,onClick:()=>set({ttsVoice:val}),className:'act95 trc',
              style:{padding:'8px 14px',borderRadius:skR(18),fontSize:13,fontWeight:600,flexShrink:0,
                background:(S.ttsVoice||'')===(val)?T.fg:T.card,
                color:(S.ttsVoice||'')===(val)?T.bg:T.fg}},label))),
        !teluguVoiceInstalled?h('div',{style:{marginTop:12,padding:'12px 14px',borderRadius:skR(10),background:T.card,fontSize:12.5,color:T.sub,lineHeight:1.6}},
          '\u{1F4F1} To get a Telugu voice on iPhone: Settings \u2192 Accessibility \u2192 Spoken Content \u2192 Voices \u2192 Telugu \u2192 download a voice. Then restart this app.'):null,
        voices.length?h('div',{style:{marginTop:14}},
          h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,marginBottom:8}},'Or pick a specific installed voice'),
          h('select',{value:(S.ttsVoice&&!S.ttsVoice.startsWith('lang:'))?S.ttsVoice:'',
            onChange:e=>set({ttsVoice:e.target.value}),
            style:{width:'100%',padding:'10px 12px',borderRadius:skR(9),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14}},
            h('option',{value:''},'(use language setting above)'),
            voices.map(v=>h('option',{key:v.name,value:v.name},v.name+' \u2014 '+v.lang)))):null));
  }else if(page==='ai'){
    content=h(Fragment,null,
      h('div',{style:{padding:'10px 20px 0'}},
        h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:12}},
          [['claude','Claude app'],['deepseek','DeepSeek app'],['openrouter','OpenRouter'],['gemini','Google Gemini']].map(([id,label])=>{
            const prov=S.aiProvider||'openrouter',on=id==='claude'?prov==='claude'&&S.chatApp!=='deepseek':id==='deepseek'?prov==='claude'&&S.chatApp==='deepseek':prov===id;
            return h('button',{key:id,onClick:()=>set(id==='claude'||id==='deepseek'?{aiProvider:'claude',chatApp:id}:{aiProvider:id}),className:'act95 trc',
              style:{padding:'10px 0',borderRadius:skR(11),fontSize:13.5,fontWeight:600,background:on?T.fg:T.card,color:on?T.bg:T.meta}},label)})),
        (S.aiProvider||'openrouter')==='claude'
          ?h(Fragment,null,
            h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.6,marginBottom:10}},'No API key needed. Summarize, Translate, Rewrite, and Ask open ready-made in the ',h('strong',null,''+chatName()+' app'),' (or '+chatSite()+' in the browser) with the article attached — answers appear in '+chatName()+', where you can keep chatting.'),
            h('div',{style:{padding:'12px 14px',borderRadius:skR(10),background:T.card,fontSize:12.5,color:T.meta,lineHeight:1.6}},'💡 Install the '+chatName()+' app from the App Store / Play Store for the smoothest hand-off. Prefer results inside Evolve? Switch to OpenRouter or Gemini with a free API key.'))
          :(S.aiProvider||'openrouter')==='gemini'
          ?h(Fragment,null,
            h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,marginBottom:10}},'Uses Google\u2019s Gemini API directly \u2014 generous free tier. Get a key at ',h('a',{href:'https://aistudio.google.com/apikey',target:'_blank',rel:'noopener',style:{color:T.accent}},'aistudio.google.com/apikey'),'.'),
            h('input',{value:S.geminiKey,onChange:e=>set({geminiKey:e.target.value.trim()}),placeholder:'API key \u2014 AIza\u2026',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
              style:{width:'100%',padding:'11px 13px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:13.5,fontFamily:'ui-monospace,monospace'}}),
            h('select',{value:GEMINI_MODELS.some(m=>m[0]===S.geminiModel)?S.geminiModel:'custom',onChange:e=>{if(e.target.value!=='custom')set({geminiModel:e.target.value})},
              style:{width:'100%',marginTop:10,padding:'10px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14}},
              GEMINI_MODELS.map(m=>h('option',{key:m[0],value:m[0]},m[1])),
              h('option',{value:'custom'},'Custom model\u2026')),
            h('input',{value:S.geminiModel,onChange:e=>set({geminiModel:e.target.value.trim()}),placeholder:'model id, e.g. gemini-2.5-flash',autoCapitalize:'none',spellCheck:false,
              style:{width:'100%',marginTop:8,padding:'9px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.meta,fontSize:12,fontFamily:'ui-monospace,monospace'}}))
          :h(Fragment,null,
            h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.5,marginBottom:10}},'One key, many models (DeepSeek, Llama, Qwen\u2026). Get a free key at ',h('a',{href:'https://openrouter.ai/keys',target:'_blank',rel:'noopener',style:{color:T.accent}},'openrouter.ai/keys'),'.'),
            h('input',{value:S.aiKey,onChange:e=>set({aiKey:e.target.value.trim()}),placeholder:'API key \u2014 sk-or-v1-\u2026',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
              style:{width:'100%',padding:'11px 13px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:13.5,fontFamily:'ui-monospace,monospace'}}),
            (()=>{
              const live=orModels;
              const ql=mq.trim().toLowerCase();
              let opts=live?live.filter(m=>!ql||(m.id+' '+m.name).toLowerCase().includes(ql)).slice(0,200):null;
              if(opts&&!opts.some(m=>m.id===S.aiModel))opts=[{id:S.aiModel,name:S.aiModel,free:/:free$/.test(S.aiModel)}].concat(opts);
              return h(Fragment,null,
                live?h('input',{value:mq,onChange:e=>setMq(e.target.value),placeholder:'Search '+live.length+' free models\u2026 (e.g. llama)',autoCapitalize:'none',spellCheck:false,
                  style:{width:'100%',marginTop:10,padding:'9px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:13.5}}):null,
                h('select',{value:opts?S.aiModel:(AI_MODELS.some(m=>m[0]===S.aiModel)?S.aiModel:'custom'),onChange:e=>{if(e.target.value!=='custom')set({aiModel:e.target.value})},
                  style:{width:'100%',marginTop:10,padding:'10px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14}},
                  opts?opts.map(m=>h('option',{key:m.id,value:m.id},m.name))
                      :AI_MODELS.map(m=>h('option',{key:m[0],value:m[0]},m[1])),
                  opts?null:h('option',{value:'custom'},'Custom model\u2026')),
                h('div',{style:{display:'flex',alignItems:'center',gap:8,marginTop:8,flexWrap:'wrap'}},
                  h('button',{onClick:loadOr,disabled:orLoading,className:'act95',style:{fontSize:12.5,color:T.accent,fontWeight:500,display:'flex',alignItems:'center',gap:6}},orLoading?h(Spinner,{T,size:12}):null,orLoading?'Loading\u2026':(live?'Refresh model list':'Load free OpenRouter models')),
                  h('span',{style:{fontSize:11.5,color:orErr?T.danger:T.sub}},orErr||(live?live.length+' free chat models, live from openrouter.ai':''))),
                h('input',{value:S.aiModel,onChange:e=>set({aiModel:e.target.value.trim()}),placeholder:'model id, e.g. deepseek/deepseek-r1-0528:free',autoCapitalize:'none',spellCheck:false,
                  style:{width:'100%',marginTop:8,padding:'9px 12px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.meta,fontSize:12,fontFamily:'ui-monospace,monospace'}}));
            })())));
    const{owner:ghO,repo:ghR}=repoSlug();
    content=h(Fragment,null,content,
      head('Video transcripts'),
      h('div',{style:{padding:'0 20px 12px'}},
        h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.55,marginBottom:10}},'Automatic: every new long video from your YouTube channels is transcribed on GitHub by the feed job (its captions first, otherwise Whisper; after the open-source AI-Video-Transcriber). Opening a video also gets its transcript by itself. No token needed.'),
        h('label',{style:{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:skR(10),background:T.card,marginBottom:12,cursor:'pointer'}},
          h('input',{type:'checkbox',checked:S.txAutoAI!==false,onChange:e=>set({txAutoAI:e.target.checked})}),
          h('span',{style:{flex:1,fontSize:13.5,color:T.fg,lineHeight:1.4}},'Tidy and summarize transcripts with AI',h('br'),h('span',{style:{fontSize:11.5,color:T.sub}},txAiOk(S)?'Uses '+aiModelLabel(S)+', set above':'Needs Gemini or OpenRouter set above'))),
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'0 0 8px'}},'Run Whisper on'),
        h('div',{style:{display:'flex',gap:8,marginBottom:10}},
          [['github','GitHub\u2019s servers','Automatic \u00b7 free'],['mac','My Mac','If GitHub gets blocked']].map(([id,label,sub])=>{const on=(S.whisperRunner||'github')===id;
            return h('button',{key:id,onClick:()=>set({whisperRunner:id}),className:'act95 trc',style:{flex:1,padding:'9px 8px',borderRadius:skR(11),textAlign:'center',background:on?T.fg:T.card,color:on?T.bg:T.fg}},
              h('div',{style:{fontSize:13.5,fontWeight:600}},label),h('div',{style:{fontSize:11,opacity:.7,marginTop:2}},sub))})),
        txOnMac(S)?h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.65,marginBottom:12,padding:'10px 12px',borderRadius:skR(10),background:T.card}},
          h('strong',{style:{color:T.fg}},'Set up your Mac once'),h('br'),
          '1. On the Mac, in Terminal: ',h('code',null,'brew install python@3.12 deno'),h('br'),
          '2. GitHub \u2192 ',h('strong',null,ghO+'/'+ghR),' \u2192 Settings \u2192 Actions \u2192 Runners \u2192 ',h('strong',null,'New self-hosted runner'),' \u2192 macOS. Run the commands it shows; when asked for labels, type ',h('code',null,'whisper'),'.',h('br'),
          '3. Start it with ',h('code',null,'./run.sh'),' (or ',h('code',null,'./svc.sh install && ./svc.sh start'),' to run in the background).',h('br'),
          '4. Paste the GitHub token below. Full guide: ',h('a',{href:'https://github.com/'+ghO+'/'+ghR+'#video-transcripts-whisper-on-your-mac',target:'_blank',rel:'noopener',style:{color:T.accent}},'README'),'.'):null,
        h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.55,marginBottom:10}},'\u201cTranscript\u201d on a video can run the free, open-source Whisper speech-to-text '+(txOnMac(S)?'on your Mac':'on GitHub\u2019s servers')+' (the Transcribe video workflow in ',h('strong',null,ghO+'/'+ghR),'). It takes a few minutes and keeps going if you close the app; the transcript is saved to your library.'),
        h('div',{style:{fontSize:12.5,color:T.sub,lineHeight:1.7,marginBottom:10}},
          '1. ',h('a',{href:'https://github.com/settings/personal-access-tokens/new',target:'_blank',rel:'noopener',style:{color:T.accent}},'Create a fine-grained GitHub token'),h('br'),
          '2. Repository access: only ',h('strong',null,ghO+'/'+ghR),h('br'),
          '3. Permissions \u2192 Actions: ',h('strong',null,'Read and write'),h('br'),
          '4. Generate, copy, and paste it here:'),
        h('input',{type:'password',value:S.ghToken||'',onChange:e=>set({ghToken:e.target.value.trim()}),placeholder:'github_pat_\u2026',autoCapitalize:'none',autoCorrect:'off',spellCheck:false,
          style:{width:'100%',padding:'11px 13px',borderRadius:skR(10),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:13.5,fontFamily:'ui-monospace,monospace'}}),
        S.ghToken?h('button',{onClick:()=>{if(confirm('Disconnect GitHub? This removes the saved token from this device.')){set({ghToken:''});toastFn('GitHub disconnected')}},className:'act95',
          style:{marginTop:8,padding:'8px 14px',borderRadius:skR(10),background:T.card,color:'#c2410c',fontSize:13.5,fontWeight:600,border:'1px solid '+T.hair}},'Disconnect GitHub'):null,
        h('div',{style:{fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub,margin:'14px 0 8px'}},'Whisper model'),
        h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto',paddingBottom:4}},
          WHISPER_MODELS.map(([id,label])=>h('button',{key:id,onClick:()=>set({whisperModel:id}),className:'act95 trc',
            style:{padding:'8px 14px',borderRadius:skR(18),fontSize:13,fontWeight:600,flexShrink:0,background:(S.whisperModel||'small')===id?T.fg:T.card,color:(S.whisperModel||'small')===id?T.bg:T.fg}},label))),
        h('div',{style:{fontSize:12,color:T.sub,marginTop:6,lineHeight:1.5}},
          (d=>d?d[0].toUpperCase()+d.slice(1)+'. ':'')((WHISPER_MODELS.find(m=>m[0]===(S.whisperModel||'small'))||[])[2])+(txOnMac(S)?'Rough time on an Apple-silicon Mac for a 1-hour video: Tiny ~2 min \u00b7 Small ~8 min \u00b7 Medium ~20 min \u00b7 Large v3 ~45 min.':'Rough time on GitHub for a 20-minute video: Tiny ~2 min \u00b7 Small ~6 min \u00b7 Medium ~15 min \u00b7 Large v3 30+ min.')+' Whisper writes the spoken language; it detects Telugu, Hindi, English and more automatically.')));
  }else if(page==='socialrss'){
    content=h(Fragment,null,
      h('div',{style:{padding:'4px 20px 8px'}},h('button',{onClick:()=>{onClose();window.dispatchEvent(new Event('insta-social-open'))},className:'act95',
        style:{width:'100%',padding:'13px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:15,fontWeight:650}},'Read my social feed in the app')),
      h(SocialFeedBox,{T,brief:data.brief,blogs:data.feeds||[],update}),
      h('div',{style:{padding:'14px 20px 0'}},h('button',{onClick:()=>setPage('miniflux'),className:'act95',
        style:{display:'flex',alignItems:'center',gap:10,width:'100%',textAlign:'left',padding:'12px 14px',borderRadius:skR(12),background:T.card,border:'1px solid '+T.hair,color:T.fg}},
        h('span',{style:{display:'flex',color:T.accent}},Icons.news(20)),
        h('span',{style:{flex:1}},h('span',{style:{display:'block',fontSize:14.5,fontWeight:650}},'Miniflux'),
          h('span',{style:{display:'block',fontSize:12.5,color:T.sub}},S.mfUrl?'Connected · '+S.mfUrl.replace(/^https?:\/\//,''):'Send all these sources to your own Miniflux reader')),
        h('span',{style:{fontSize:20,color:T.sub}},'›'))),
      head('Send to the server'),
      h(SourcesSyncBox,{T,S,brief:data.brief,set,toastFn:toastFn||(()=>{})}));
  }else if(page==='miniflux'){
    content=h(MinifluxBox,{T,S,data,set,toastFn:toastFn||(()=>{})});
  }else if(page==='sites'){
    const curEng=window.InstaSearch?window.InstaSearch.engineOf(S):'google';
    const pickEng=e=>{set({agent:Object.assign({},S.agent||{},{engine:e})});setEngSaved(e)};
    content=h(Fragment,null,
      head('Default search engine'),
      h('div',{style:{padding:'0 20px'}},
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},[['google','Google'],['bing','Bing'],['duckduckgo','DuckDuckGo']].map(([id,lb])=>
          h('button',{key:id,onClick:()=>pickEng(id),className:'act95',style:{padding:'9px 15px',borderRadius:skR(18),fontSize:14,fontWeight:600,background:curEng===id?T.fg:T.card,color:curEng===id?T.bg:T.fg}},(curEng===id?'✓ ':'')+lb))),
        h('div',{style:{fontSize:12.5,color:engSaved?'#2f9e44':T.sub,marginTop:8,lineHeight:1.5}},engSaved?'✓ Saved — searches now use '+({google:'Google',bing:'Bing',duckduckgo:'DuckDuckGo'}[engSaved])+'.':'Used when you type a search in the browser or ask the agent. Saves as soon as you tap.')),
      h('div',{style:{padding:'8px 20px 0'}},
        h('button',{onClick:()=>onOpenBrowser(''),className:'act98',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:9,width:'100%',padding:'14px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:15.5,fontWeight:600}},Icons.globe(19),'Open browser')),
      head('Saved sites'),
      h('div',{style:{padding:'0 20px'}},
        h(SitesManager,{T,sites:data.sites||[],onSites,onOpen:u=>onOpenBrowser(u)})),
      head('Passwords'),
      h('div',{style:{padding:'0 20px 10px'}},
        h(VaultPanel,{T,vault:data.vault||null,onChange:blob=>update(d=>({...d,vault:blob})),session:vaultSession})));
  }else if(page==='data'){
    content=h(Fragment,null,
      h('div',{style:{padding:'10px 20px 6px',fontSize:13,color:T.sub,lineHeight:1.55}},
        data.articles.length+' articles \u00b7 '+fmtBytes(usageKB*1024)+' stored on this device'+(storeQuota?' ('+fmtBytes(Math.max(0,storeQuota-usageKB*1024))+' more available)':'')+'. There is no cloud account \u2014 your backup file IS your sync. Export it here and import it on another device.'),
      h(ARow,{T,icon:Icons.download(20),label:'Export backup',sub:'Articles, notes, highlights, sites, settings \u2014 and your encrypted vault',onClick:onExport}),
      h(ARow,{T,icon:Icons.upload(20),label:'Import backup',sub:'Restore from an exported file',onClick:()=>{if(fileRef.current)fileRef.current.click()}}),
      h('input',{ref:fileRef,type:'file',accept:'.json,application/json',style:{display:'none'},onChange:e=>{const f=e.target.files&&e.target.files[0];if(f)onImport(f);e.target.value=''}}),
      head('Automatic backups'),
      h('div',{style:{display:'flex',alignItems:'center',gap:14,padding:'4px 20px 6px'}},
        h('span',{style:{fontSize:14.5,flex:1}},'Remind me to back up'),
        h('select',{value:String(S.backupEvery||0),onChange:e=>set({backupEvery:+e.target.value}),style:{padding:'9px 12px',borderRadius:skR(9),border:'1px solid '+T.hair,background:T.search,color:T.fg,fontSize:14}},
          [['0','Off'],['3','Every 3 days'],['7','Weekly'],['14','Every 2 weeks'],['30','Monthly']].map(([v,l])=>h('option',{key:v,value:v},l)))),
      h('div',{style:{padding:'2px 20px 12px',fontSize:12,color:T.sub,lineHeight:1.5}},
        'Last backup: '+(S.lastBackupAt?timeAgo(S.lastBackupAt):'never')+'. When one is due, a reminder with a one-tap Export appears on the home screen.'),
      archivedCount?h(ARow,{T,icon:Icons.archive(20),label:'Clear archive',sub:archivedCount+' archived article'+(archivedCount>1?'s':''),onClick:onClearArchived}):null,
      h(ARow,{T,icon:Icons.trash(20),label:'Erase everything',danger:true,onClick:onEraseAll}));
  }

  return h(Sheet,{T,onClose,title:page==='root'?'Settings':PAGE_TITLES[page],maxH:'94%'},
    page!=='root'?h('button',{onClick:()=>setPage('root'),className:'act95',style:{display:'inline-flex',alignItems:'center',gap:4,color:T.accent,fontSize:14.5,fontWeight:600,margin:'0 0 8px 16px',padding:'6px 12px 6px 8px',borderRadius:skR(16),background:T.card}},Icons.back(15),'Settings'):null,
    content);
}

/* ============================== TURN — tilt-to-set pomodoro timer ==============================
   Tilt to choose. Tap to begin. Four compass presets, sessions end when YOU say done,
   automatic logging with optional tags, matt-white / matt-black themes.
   Inspired by TURN (Pukaki Lab, Seoul). */
const TURN_THEMES={
  white:{id:'white',label:'Matt White',bg:'#EAE4D8',fg:'#191913',sub:'rgba(25,25,19,.5)',hair:'rgba(25,25,19,.16)',knob:'#F3EEE3',card:'rgba(25,25,19,.06)',accent:'#C64F1E',statusbar:'#EAE4D8'},
  black:{id:'black',label:'Matt Black',bg:'#171715',fg:'#E7E1D5',sub:'rgba(231,225,213,.48)',hair:'rgba(231,225,213,.16)',knob:'#21211E',card:'rgba(231,225,213,.07)',accent:'#D5581F',statusbar:'#171715'}
};
const TURN_FONT="'Avenir Next Condensed','Arial Narrow','Inter',-apple-system,system-ui,sans-serif";
const TURN_MODES=[['focus','FOCUS'],['break','BREAK'],['long','LONG BREAK']];
const turnPad2=n=>String(Math.max(0,n)).padStart(2,'0');
const turnHrMin=sec=>{const m=Math.round(sec/60);return turnPad2(Math.floor(m/60))+' Hr '+turnPad2(m%60)+' Min'};
const turnMS=sec=>turnPad2(Math.floor(sec/60))+':'+turnPad2(Math.floor(sec%60));
const turnDay=ts=>{const d=new Date(ts);return d.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'2-digit'})};
function turnNotify(title,body){
  try{
    if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
    const viaSW=navigator.serviceWorker&&navigator.serviceWorker.ready;
    if(viaSW)navigator.serviceWorker.ready.then(reg=>reg.showNotification(title,{body,icon:'icon-192.png',badge:'icon-192.png',tag:'turn-timer',renotify:true})).catch(()=>{try{new Notification(title,{body})}catch(e){}});
    else new Notification(title,{body});
  }catch(e){}
}
const turnBuzz=p=>{try{if(navigator.vibrate)navigator.vibrate(p)}catch(e){}};

function TurnView({turn,onTurn,onExit}){
  const K=TURN_THEMES[turn.theme]||TURN_THEMES.white;
  const [view,setView]=useState('dial'); // dial | records | settings
  const [mode,setMode]=useState('focus');
  const [sel,setSel]=useState(0); // selected compass slot 0=N 1=E 2=S 3=W
  const session=turn.session;
  const needsPerm=typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function';
  const [tiltOn,setTiltOn]=useState(!needsPerm);
  const angRef=useRef(0);
  const selRef=useRef(0);selRef.current=sel;

  /* ---------- tilt: pick the preset whose side of the phone points up ---------- */
  useEffect(()=>{
    if(!tiltOn||view!=='dial'||session)return;
    const onOri=e=>{
      if(e.beta==null||e.gamma==null)return;
      const b=e.beta*Math.PI/180,g=e.gamma*Math.PI/180;
      /* gravity projected onto the screen plane (device coords) */
      const gx=Math.cos(b)*Math.sin(g),gy=-Math.sin(b);
      if(gx*gx+gy*gy<0.06)return; // phone lying flat — roll is meaningless, keep last pick
      let phi=Math.atan2(gx,-gy)*180/Math.PI; // clockwise roll, 0 = upright portrait
      let d=phi-angRef.current;while(d>180)d-=360;while(d<-180)d+=360;
      const next=angRef.current+d*0.3; // low-pass to kill sensor jitter
      angRef.current=next;
      const idx=(((-Math.round(next/90))%4)+4)%4;
      if(idx!==selRef.current){turnBuzz(8);setSel(idx)}
    };
    window.addEventListener('deviceorientation',onOri);
    return()=>window.removeEventListener('deviceorientation',onOri);
  },[tiltOn,view,session]);
  const enableTilt=async()=>{
    try{
      const r=await DeviceOrientationEvent.requestPermission();
      if(r==='granted')setTiltOn(true);
    }catch(e){}
  };

  /* ---------- running session clock (recomputed from wall time, survives reload) ---------- */
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{
    if(!session)return;
    setNow(Date.now());
    const iv=setInterval(()=>setNow(Date.now()),500);
    const onVis=()=>{if(document.visibilityState==='visible')setNow(Date.now())};
    document.addEventListener('visibilitychange',onVis);
    return()=>{clearInterval(iv);document.removeEventListener('visibilitychange',onVis)};
  },[session&&session.id]);
  useEffect(()=>{ // notify when the planned time is up — the session itself keeps running
    if(!session)return;
    const ms=session.plannedMin*60000-(Date.now()-session.startedAt);
    if(ms<=0)return;
    const t=setTimeout(()=>{
      turnBuzz([130,90,130]);
      turnNotify(session.mode==='focus'?'Focus time is up':'Break is over',
        session.mode==='focus'?session.plannedMin+' minutes done — the clock keeps going until you tap Done.':'Time to get back to it.');
    },ms);
    return()=>clearTimeout(t);
  },[session&&session.id]);
  useEffect(()=>{ // keep the screen awake while a session runs
    if(!session||!navigator.wakeLock)return;
    let lock=null,dead=false;
    const grab=()=>{navigator.wakeLock.request('screen').then(l=>{if(dead)l.release().catch(()=>{});else lock=l}).catch(()=>{})};
    grab();
    const onVis=()=>{if(document.visibilityState==='visible')grab()};
    document.addEventListener('visibilitychange',onVis);
    return()=>{dead=true;document.removeEventListener('visibilitychange',onVis);if(lock)lock.release().catch(()=>{})};
  },[session&&session.id]);

  const start=()=>{
    try{if(typeof Notification!=='undefined'&&Notification.permission==='default')Notification.requestPermission().catch(()=>{})}catch(e){}
    const mins=mode==='focus'?clamp(turn.presets[sel]||25,1,999):mode==='break'?turn.breakMin:turn.longMin;
    turnBuzz(15);
    onTurn(t=>({...t,session:{id:uid(),mode,plannedMin:mins,startedAt:Date.now(),tag:mode==='focus'?(t.lastTag||''):''}}));
    setCtl(false);
  };
  const finish=()=>{
    const s=turn.session;if(!s)return;
    const sec=Math.max(1,Math.round((Date.now()-s.startedAt)/1000));
    const rec={id:s.id,mode:s.mode,tag:s.tag||'',plannedMin:s.plannedMin,sec,startedAt:s.startedAt,endedAt:Date.now()};
    turnBuzz(20);
    onTurn(t=>({...t,session:null,lastTag:s.tag||t.lastTag||'',records:[rec,...(t.records||[])].slice(0,1000)}));
  };
  const discard=()=>onTurn(t=>({...t,session:null}));
  const setTheme=()=>onTurn(t=>({...t,theme:t.theme==='black'?'white':'black'}));

  const [ctl,setCtl]=useState(false); // running-screen controls visible?
  const wrap={position:'absolute',inset:0,zIndex:55,background:K.bg,color:K.fg,fontFamily:TURN_FONT,display:'flex',flexDirection:'column',paddingTop:SAFE_T,transition:'background-color 220ms,color 220ms',overflow:'hidden'};
  const topBtn={width:44,height:44,display:'flex',alignItems:'center',justifyContent:'center',color:K.fg,borderRadius:skR(12)};
  const label={fontSize:11,fontWeight:700,letterSpacing:'.22em',color:K.sub};

  /* ================= running screen ================= */
  if(session){
    const elapsed=Math.max(0,(now-session.startedAt)/1000);
    const planned=session.plannedMin*60;
    const remain=Math.ceil(planned-elapsed);
    const over=remain<0;
    const shown=over?elapsed-planned:remain;
    const fill=Math.min(1,elapsed/planned);
    const modeLabel=(TURN_MODES.find(m=>m[0]===session.mode)||TURN_MODES[0])[1];
    return h('div',{style:wrap},
      h('div',{style:{position:'absolute',left:0,right:0,top:0,height:(fill*100)+'%',background:K.accent,transition:'height 600ms linear',opacity:over?.94:1}}),
      over?h('div',{style:{position:'absolute',inset:0,background:K.accent,animation:'fdk 1.6s ease-in-out infinite alternate',opacity:.12}}):null,
      h('div',{onClick:()=>setCtl(v=>!v),style:{position:'relative',flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',cursor:'pointer'}},
        h('div',{style:{fontSize:'clamp(88px,30vw,150px)',fontWeight:700,lineHeight:.92,letterSpacing:'-.01em',textAlign:'center',fontVariantNumeric:'tabular-nums',mixBlendMode:turn.theme==='black'?'normal':'multiply'}},
          over?h('div',{style:{fontSize:'clamp(20px,6vw,28px)',letterSpacing:'.28em',marginBottom:14,color:'inherit',opacity:.85}},'OVERTIME +'):null,
          h('div',null,turnPad2(Math.floor(shown/60))),
          h('div',null,turnPad2(Math.floor(shown%60)))),
        h('div',{style:{marginTop:30,fontSize:13,fontWeight:700,letterSpacing:'.34em'}},modeLabel,session.tag?' · '+session.tag.toUpperCase():''),
        ctl?null:h('div',{style:{position:'absolute',bottom:'calc(26px + '+SAFE_B+')',fontSize:10.5,fontWeight:600,letterSpacing:'.24em',opacity:.55}},'TAP FOR CONTROLS')),
      ctl?h('div',{className:'shn',style:{position:'relative',flexShrink:0,padding:'18px 22px calc(22px + '+SAFE_B+')',display:'flex',flexDirection:'column',gap:14,background:K.bg,borderTop:'1px solid '+K.hair}},
        session.mode==='focus'?h('div',{className:'sx',style:{display:'flex',gap:8,overflowX:'auto'}},
          [''].concat(turn.tags).map(tg=>{
            const on=(session.tag||'')===tg;
            return h('button',{key:tg||'__none',onClick:()=>onTurn(t=>t.session?{...t,session:{...t.session,tag:tg}}:t),
              style:{flexShrink:0,padding:'8px 14px',borderRadius:999,fontFamily:TURN_FONT,fontSize:12,fontWeight:700,letterSpacing:'.14em',border:'1.5px solid '+(on?K.fg:K.hair),background:on?K.fg:'transparent',color:on?K.bg:K.fg}},tg?tg.toUpperCase():'NO TAG');
          })):null,
        h('button',{onClick:finish,className:'act98',style:{width:'100%',padding:'17px',borderRadius:skR(14),background:K.fg,color:K.bg,fontFamily:TURN_FONT,fontSize:16,fontWeight:700,letterSpacing:'.3em'}},'DONE'),
        h('button',{onClick:discard,className:'act98',style:{width:'100%',padding:'10px',fontFamily:TURN_FONT,fontSize:12,fontWeight:700,letterSpacing:'.22em',color:K.sub}},'DISCARD SESSION')):null);
  }

  /* ================= shared top bar ================= */
  const topBar=h('div',{style:{flexShrink:0,display:'flex',alignItems:'center',padding:'8px 10px',gap:2}},
    h('button',{onClick:()=>view==='dial'?onExit():setView('dial'),'aria-label':'Back',className:'act90',style:topBtn},Icons.back(22)),
    h('div',{style:{flex:1,textAlign:'center',fontSize:16,fontWeight:700,letterSpacing:'.42em',paddingLeft:6}},view==='records'?'RECORDS':view==='settings'?'PRESETS':'TURN'),
    h('button',{onClick:()=>setView(v=>v==='records'?'dial':'records'),'aria-label':'Records',className:'act90',style:Object.assign({},topBtn,{color:view==='records'?K.accent:K.fg})},Icons.chart(21)),
    h('button',{onClick:()=>setView(v=>v==='settings'?'dial':'settings'),'aria-label':'Timer settings',className:'act90',style:Object.assign({},topBtn,{color:view==='settings'?K.accent:K.fg})},Icons.gear(21)),
    h('button',{onClick:setTheme,'aria-label':'Toggle theme',className:'act90',style:topBtn},Icons.contrast(21)));

  /* ================= records ================= */
  if(view==='records'){
    const recs=(turn.records||[]).filter(r=>r.mode==='focus');
    return h(TurnRecords,{K,recs,tags:turn.tags,topBar,wrap,label,
      onDelete:id=>onTurn(t=>({...t,records:(t.records||[]).filter(r=>r.id!==id)}))});
  }

  /* ================= settings ================= */
  if(view==='settings'){
    return h(TurnSettings,{K,turn,onTurn,topBar,wrap,label});
  }

  /* ================= the dial ================= */
  const mins=mode==='focus'?turn.presets:[mode==='break'?turn.breakMin:turn.longMin];
  const slots=mode==='focus'?[0,1,2,3]:[0];
  const activeSel=mode==='focus'?sel:0;
  const D='min(78vw,330px)';
  return h('div',{style:wrap},
    topBar,
    h('div',{style:{flexShrink:0,display:'flex',justifyContent:'center',gap:8,padding:'10px 16px 0'}},
      TURN_MODES.map(([id,l])=>{
        const on=mode===id;
        return h('button',{key:id,onClick:()=>setMode(id),className:'act95',
          style:{padding:'9px 15px',borderRadius:999,fontFamily:TURN_FONT,fontSize:11.5,fontWeight:700,letterSpacing:'.18em',border:'1.5px solid '+(on?K.fg:K.hair),background:on?K.fg:'transparent',color:on?K.bg:K.sub,transition:'background-color 160ms,color 160ms'}},l);
      })),
    h('div',{style:{flex:1,display:'flex',alignItems:'center',justifyContent:'center'}},
      h('div',{style:{position:'relative',width:D,height:D}},
        slots.map(i=>{
          const on=i===activeSel;
          const pos=[{top:0,left:'50%',transform:'translateX(-50%)'},
                     {right:0,top:'50%',transform:'translateY(-50%) rotate(90deg)'},
                     {bottom:0,left:'50%',transform:'translateX(-50%) rotate(180deg)'},
                     {left:0,top:'50%',transform:'translateY(-50%) rotate(270deg)'}][i];
          return h('button',{key:i,onClick:()=>mode==='focus'&&setSel(i),
            style:Object.assign({position:'absolute',fontFamily:TURN_FONT,fontVariantNumeric:'tabular-nums',lineHeight:1,padding:6,
              fontSize:on?62:46,fontWeight:700,letterSpacing:'-.02em',color:K.fg,opacity:on?1:.72,
              transition:'font-size 200ms,opacity 200ms'},pos)},turnPad2(mins[i]||0));
        }),
        h('button',{onClick:start,className:'act95',
          style:{position:'absolute',top:'50%',left:'50%',width:96,height:116,marginLeft:-48,marginTop:-58,borderRadius:'50%',
            background:K.knob,border:'1px solid '+K.hair,boxShadow:'0 10px 30px rgba(0,0,0,'+(turn.theme==='black'?'0.5':'0.16')+'), inset 0 1px 0 rgba(255,255,255,'+(turn.theme==='black'?'.05':'.7')+')',
            display:'flex',alignItems:'center',justifyContent:'center',
            transform:'rotate('+activeSel*90+'deg)',transition:'transform 260ms cubic-bezier(.3,.9,.3,1)'}},
          h('div',{style:{position:'absolute',top:11,left:'50%',marginLeft:-3.5,width:7,height:7,borderRadius:'50%',background:K.accent}}),
          h('div',{style:{fontFamily:TURN_FONT,fontSize:8.5,fontWeight:700,letterSpacing:'.3em',color:K.sub,transform:'rotate('+(-activeSel*90)+'deg)',transition:'transform 260ms cubic-bezier(.3,.9,.3,1)'}},'START')))),
    h('div',{style:{flexShrink:0,textAlign:'center',padding:'0 24px calc(24px + '+SAFE_B+')',display:'flex',flexDirection:'column',gap:10,alignItems:'center'}},
      needsPerm&&!tiltOn?h('button',{onClick:enableTilt,className:'act95',
        style:{padding:'10px 18px',borderRadius:999,border:'1.5px solid '+K.fg,fontFamily:TURN_FONT,fontSize:11.5,fontWeight:700,letterSpacing:'.2em',color:K.fg}},'ENABLE TILT'):null,
      h('div',{style:Object.assign({},label,{lineHeight:1.7})},
        mode==='focus'?(tiltOn?'TILT TO CHOOSE · TAP TO BEGIN':'TAP A TIME · TAP THE DIAL TO BEGIN'):'TAP THE DIAL TO BEGIN'),
      h('div',{style:{fontSize:10,fontWeight:600,letterSpacing:'.14em',color:K.sub,opacity:.7}},'ENDS WHEN YOU SAY DONE — NOT WHEN THE CLOCK DOES')));
}

function TurnRecords({K,recs,tags,topBar,wrap,label,onDelete}){
  const [tagF,setTagF]=useState('');
  const allTags=useMemo(()=>{const s=new Set(tags);recs.forEach(r=>{if(r.tag)s.add(r.tag)});return[...s]},[recs,tags]);
  const list=tagF?recs.filter(r=>r.tag===tagF):recs;
  const d0=new Date();d0.setHours(0,0,0,0);const today=d0.getTime();
  const sum=arr=>arr.reduce((a,r)=>a+(r.sec||0),0);
  const todaySec=sum(list.filter(r=>r.endedAt>=today));
  const weekSec=sum(list.filter(r=>r.endedAt>=today-6*86400000));
  const groups=useMemo(()=>{
    const m=new Map();
    list.forEach(r=>{const k=turnDay(r.endedAt);if(!m.has(k))m.set(k,[]);m.get(k).push(r)});
    return[...m.entries()];
  },[list]);
  const stat=(t,v)=>h('div',{style:{flex:1,background:K.card,borderRadius:skR(12),padding:'12px 14px'}},
    h('div',{style:Object.assign({},label,{fontSize:9.5,marginBottom:5})},t),
    h('div',{style:{fontSize:19,fontWeight:700,fontVariantNumeric:'tabular-nums'}},v));
  return h('div',{style:wrap},
    topBar,
    h('div',{className:'sx',style:{flexShrink:0,display:'flex',gap:8,overflowX:'auto',padding:'10px 18px 4px'}},
      [''].concat(allTags).map(tg=>{
        const on=tagF===tg;
        return h('button',{key:tg||'__all',onClick:()=>setTagF(tg),
          style:{flexShrink:0,padding:'8px 14px',borderRadius:999,fontFamily:TURN_FONT,fontSize:11.5,fontWeight:700,letterSpacing:'.14em',border:'1.5px solid '+(on?K.fg:K.hair),background:on?K.fg:'transparent',color:on?K.bg:K.fg}},tg?tg.toUpperCase():'ALL');
      })),
    h('div',{style:{flexShrink:0,display:'flex',gap:10,padding:'10px 18px'}},
      stat('TODAY TOTAL',turnHrMin(todaySec)),
      stat('LAST 7 DAYS',turnHrMin(weekSec))),
    h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'0 18px calc(30px + '+SAFE_B+')'}},
      list.length?groups.map(([day,rows])=>h('div',{key:day},
        h('div',{style:Object.assign({},label,{padding:'14px 0 8px',borderBottom:'1px solid '+K.hair})},day.toUpperCase()),
        rows.map(r=>h('div',{key:r.id,onContextMenu:e=>{e.preventDefault();if(confirm('Delete this record?'))onDelete(r.id)},
          style:{display:'flex',alignItems:'center',gap:12,padding:'13px 0',borderBottom:'1px solid '+K.hair}},
          h('div',{style:{fontSize:19,fontWeight:700,fontVariantNumeric:'tabular-nums'}},turnMS(r.sec)),
          h('div',{style:{flex:1,fontSize:11,fontWeight:700,letterSpacing:'.16em',color:K.accent,textAlign:'right'}},(r.tag||'FOCUS').toUpperCase()),
          h('button',{onClick:()=>{if(confirm('Delete this record?'))onDelete(r.id)},className:'act90',style:{color:K.sub,padding:6,display:'flex'}},Icons.x(14))))))
      :h('div',{style:{padding:'50px 20px',textAlign:'center',color:K.sub,fontSize:12.5,fontWeight:600,letterSpacing:'.14em',lineHeight:2}},'NO SESSIONS YET',
        h('div',{style:{letterSpacing:'.06em',fontWeight:500,marginTop:6}},'Finished focus sessions are logged here automatically.'))));
}

function TurnSettings({K,turn,onTurn,topBar,wrap,label}){
  const [newTag,setNewTag]=useState('');
  const setPreset=(i,v)=>onTurn(t=>{const p=t.presets.slice();p[i]=clamp(parseInt(v)||1,1,999);return{...t,presets:p}});
  const numIn=(val,set)=>h('input',{type:'number',inputMode:'numeric',min:1,max:999,value:val,
    onChange:e=>set(e.target.value),
    style:{width:64,padding:'8px 4px',textAlign:'center',background:'transparent',border:'none',borderBottom:'2px solid '+K.hair,color:K.fg,fontFamily:TURN_FONT,fontSize:22,fontWeight:700,fontVariantNumeric:'tabular-nums'}});
  const row=(l,input)=>h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'13px 0',borderBottom:'1px solid '+K.hair}},
    h('div',{style:Object.assign({},label,{color:K.fg,opacity:.85})},l),input);
  const sect=t=>h('div',{style:Object.assign({},label,{padding:'22px 0 4px',color:K.accent})},t);
  const addTag=()=>{
    const v=newTag.trim().toUpperCase();if(!v)return;
    onTurn(t=>t.tags.includes(v)?t:{...t,tags:[...t.tags,v]});
    setNewTag('');
  };
  return h('div',{style:wrap},
    topBar,
    h('div',{className:'sy',style:{flex:1,overflowY:'auto',padding:'4px 20px calc(30px + '+SAFE_B+')'}},
      sect('COMPASS PRESETS · MINUTES'),
      ['TOP','RIGHT','BOTTOM','LEFT'].map((d,i)=>row(d,numIn(turn.presets[i],v=>setPreset(i,v)))),
      sect('BREAKS · MINUTES'),
      row('BREAK',numIn(turn.breakMin,v=>onTurn(t=>({...t,breakMin:clamp(parseInt(v)||1,1,999)})))),
      row('LONG BREAK',numIn(turn.longMin,v=>onTurn(t=>({...t,longMin:clamp(parseInt(v)||1,1,999)})))),
      sect('TAGS'),
      turn.tags.map(tg=>h('div',{key:tg,style:{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'11px 0',borderBottom:'1px solid '+K.hair}},
        h('div',{style:{fontSize:13,fontWeight:700,letterSpacing:'.16em'}},tg),
        h('button',{onClick:()=>onTurn(t=>({...t,tags:t.tags.filter(x=>x!==tg)})),className:'act90',style:{color:K.sub,padding:6,display:'flex'}},Icons.x(15)))),
      h('div',{style:{display:'flex',gap:10,alignItems:'center',padding:'13px 0'}},
        h('input',{value:newTag,onChange:e=>setNewTag(e.target.value),placeholder:'New tag',onKeyDown:e=>{if(e.key==='Enter')addTag()},
          style:{flex:1,padding:'9px 2px',background:'transparent',border:'none',borderBottom:'2px solid '+K.hair,color:K.fg,fontFamily:TURN_FONT,fontSize:15,fontWeight:600,letterSpacing:'.08em'}}),
        h('button',{onClick:addTag,className:'act95',style:{padding:'9px 16px',borderRadius:999,border:'1.5px solid '+K.fg,fontFamily:TURN_FONT,fontSize:11,fontWeight:700,letterSpacing:'.18em',color:K.fg}},'ADD')),
      sect('THEME'),
      h('div',{style:{display:'flex',gap:10,padding:'10px 0'}},
        Object.values(TURN_THEMES).map(t=>{
          const on=turn.theme===t.id;
          return h('button',{key:t.id,onClick:()=>onTurn(x=>({...x,theme:t.id})),className:'act95',
            style:{flex:1,padding:'14px',borderRadius:skR(12),background:t.bg,color:t.fg,border:'2px solid '+(on?K.accent:K.hair),fontFamily:TURN_FONT,fontSize:11,fontWeight:700,letterSpacing:'.18em'}},t.label.toUpperCase());
        })),
      h('div',{style:{padding:'30px 0 6px',textAlign:'center',fontSize:10,fontWeight:600,letterSpacing:'.18em',color:K.sub,lineHeight:2}},
        'NO ACCOUNTS · NO TRACKING · NO ADS',h('br'),'INSPIRED BY TURN — DESIGNED IN SEOUL BY PUKAKI')));
}

/* ============================== list helpers ============================== */
/* routineOnly: a My Routine video kept only to hold its transcript, editions and notes — not part of the library until you tap Save */
function inScope(a,scope){
  if(a.routineOnly)return false;
  switch(scope.type){
    case 'home':return !a.archived&&!a.folderId;
    case 'liked':return a.liked;
    case 'archive':return a.archived;
    case 'videos':return a.isVideo&&!a.archived;
    case 'folder':return a.folderId===scope.id&&!a.archived;
    case 'tag':return a.tags.includes(scope.id);
    default:return false;
  }
}
function sortArticles(arr,sort){
  const a=arr.slice();
  switch(sort){
    case 'oldest':a.sort((x,y)=>(x.addedAt||0)-(y.addedAt||0));break;
    case 'longest':a.sort((x,y)=>(y.words||0)-(x.words||0));break;
    case 'shortest':a.sort((x,y)=>(x.words||0)-(y.words||0));break;
    case 'popular':a.sort((x,y)=>((y.liked?2:0)+(y.opens||0))-((x.liked?2:0)+(x.opens||0))||(y.addedAt||0)-(x.addedAt||0));break;
    case 'title':a.sort((x,y)=>(x.title||'').localeCompare(y.title||'',undefined,{sensitivity:'base'}));break;
    default:a.sort((x,y)=>(y.addedAt||0)-(x.addedAt||0));
  }
  return a;
}
function scopeTitle(scope,folders){
  switch(scope.type){
    case 'home':return 'Evolve';
    case 'search':return 'Search';
    case 'liked':return 'Liked';
    case 'archive':return 'Archive';
    case 'videos':return 'Videos';
    case 'photos':return 'Photos';
    case 'brief':return 'My Routine';
    case 'insights':return 'Insights';
    case 'headlines':return 'India Headlines';
    case 'blogs':return 'Blogs';
    case 'notes':return 'Notes';
    case 'threads':return 'Threads';
    case 'tags':return 'Tags';
    case 'turn':return 'Focus';
    case 'brief':return 'Daily Brief';
    case 'tag':return '#'+scope.id;
    case 'folder':{const f=folders.find(f=>f.id===scope.id);return f?f.name:'Folder'}
    default:return 'Evolve';
  }
}
const EMPTY_STATES={
  search:['Search everything','Type above to search across all your articles, posts and videos — titles, tags and full text.'],
  home:['No articles yet','Tap + in the sidebar to save your first link.'],
  liked:['No liked articles','Tap the heart inside an article, or swipe right on it.'],
  archive:['Archive is empty','Swipe left on an article to archive it when you\'re done.'],
  videos:['No videos saved','Save a YouTube link and it will show up here.'],
  folder:['This folder is empty','Long-press an article and choose "Move to folder".'],
  tag:['Nothing with this tag','Long-press an article and choose "Edit tags".']
};

/* ============================== error boundary ============================== */
/* Catches a crash, shows what broke (so it can be reported) and offers Try again,
   which re-renders without a reload. `inline` ones guard one screen, so a crash
   there leaves the rest of the app (the browser, the tab bar) working. */
const LAST_ERR_KEY='insta_last_error';
class Boundary extends React.Component{
  constructor(p){super(p);this.state={err:null,info:null}}
  static getDerivedStateFromError(e){return{err:e}}
  componentDidCatch(e,info){
    try{const s=document.getElementById('spl');if(s)s.classList.add('hide')}catch(x){}
    try{localStorage.setItem(LAST_ERR_KEY,JSON.stringify({at:Date.now(),where:this.props.name||'app',msg:String((e&&e.message)||e),stack:String((e&&e.stack)||'').slice(0,1500),comp:String((info&&info.componentStack)||'').slice(0,1500)}))}catch(x){}
    this.setState({info});
  }
  details(){const e=this.state.err,info=this.state.info;
    const comps=String((info&&info.componentStack)||'').split('\n').map(l=>l.trim().replace(/^at\s+/,'').split(/[\s@(]/)[0]).filter(Boolean).slice(0,5).join(' ‹ ');
    const at=String((e&&e.stack)||'').split('\n').find(l=>/\.js/.test(l))||'';
    return[(this.props.name||'app')+' · '+((e&&e.name)||'Error')+': '+((e&&e.message)||String(e)),comps?'in '+comps:'',at.trim().slice(0,160)].filter(Boolean).join('\n')}
  render(){
    if(!this.state.err)return this.props.children;
    const det=this.details();const retry=()=>this.setState({err:null,info:null});
    const btn=(label,fn,dark)=>ce('button',{key:label,onClick:fn,style:{padding:'11px 18px',borderRadius:skR(11),background:dark?'#1c1c1e':'#efeff1',color:dark?'#fff':'#1c1c1e',fontSize:14.5,fontWeight:600}},label);
    const inner=[
      ce('div',{key:'w',style:{fontFamily:WORDMARK,fontSize:this.props.inline?19:24,fontWeight:600}},this.props.inline?'This screen hit a problem':'Evolve'),
      ce('div',{key:'m',style:{fontSize:14,color:'#76767c'}},'Something went wrong. Your articles are safe.'),
      ce('pre',{key:'d',style:{margin:0,maxWidth:'100%',maxHeight:150,overflow:'auto',whiteSpace:'pre-wrap',wordBreak:'break-word',textAlign:'left',fontSize:11.5,lineHeight:1.45,color:'#5a5a60',background:'#f4f4f6',borderRadius:skR(10),padding:'10px 12px',fontFamily:'ui-monospace,Menlo,monospace'}},det),
      ce('div',{key:'b',style:{display:'flex',gap:8,flexWrap:'wrap',justifyContent:'center'}},
        btn('Try again',retry,true),btn('Copy details',()=>{copyText(det+'\n\n'+String((this.state.err&&this.state.err.stack)||'').slice(0,1200));try{const t=document.activeElement;t&&(t.textContent='Copied')}catch(x){}}),
        this.props.inline?null:btn('Reload',()=>location.reload()))];
    if(this.props.inline)return ce('div',{style:{display:'flex',flexDirection:'column',alignItems:'center',gap:12,fontFamily:UIF,padding:'40px 22px',textAlign:'center',background:'#fff',color:'#1c1c1e',borderRadius:skR(14),margin:16}},inner);
    return ce('div',{style:{position:'fixed',inset:0,zIndex:300,minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:14,fontFamily:UIF,padding:30,textAlign:'center',background:'#fff',color:'#1c1c1e'}},inner);
  }
}

/* ============================== App ============================== */
function App(){
  const [data,setData]=useState(loadStore);
  const dataRef=useRef(data);
  const persist=useMemo(()=>{
    let t=null,pending=null,warned=false;
    const onFail=msg=>{if(!warned){warned=true;alert(msg)}};
    const onOk=()=>{warned=false}; // warn again if a later save fails after this one worked
    const flush=()=>{clearTimeout(t);t=null;if(pending){const d=pending;pending=null;writeStore(d,onFail,onOk)}};
    const fn=d=>{pending=d;clearTimeout(t);t=setTimeout(flush,350)};
    fn.flush=flush;
    return fn;
  },[]);
  /* keep whatever loadStore fixed up or migrated (only what changed is written) */
  useEffect(()=>{persist(dataRef.current)},[persist]);
  /* save right away when the app is backgrounded or closed, so the last change isn't lost */
  useEffect(()=>{
    const onHide=()=>{if(document.visibilityState==='hidden')persist.flush()};
    document.addEventListener('visibilitychange',onHide);window.addEventListener('pagehide',persist.flush);
    return()=>{document.removeEventListener('visibilitychange',onHide);window.removeEventListener('pagehide',persist.flush)};
  },[persist]);
  const update=useCallback(mut=>{setData(prev=>{
    const next=typeof mut==='function'?mut(prev):Object.assign({},prev,mut);
    dataRef.current=next;persist(next);return next;
  })},[persist]);
  const patchArticle=useCallback((id,patch)=>{update(d=>({...d,articles:d.articles.map(a=>{
    if(a.id!==id)return a;
    const n={...a,...(typeof patch==='function'?patch(a):patch)};
    if(window.InstaStats)window.InstaStats.diff(a,n); // Home insights: finished / watched / opened
    return n;
  })}))},[update]);
  const byId=id=>dataRef.current.articles.find(a=>a.id===id);

  const S=data.settings;
  GH_TOKEN_NOW=S.ghToken||'';
  CHAT_APP=S.chatApp==='deepseek'?'deepseek':'claude'; // which app no-key AI hand-offs open
  /* the interface (Settings → Display & Motion → Interface) lays its colours over the theme: skins.js */
  const Tt=THEMES[S.theme]||THEMES.light;
  const T0=window.InstaSkins?InstaSkins.make(Tt,S):Object.assign({skin:'classic',onAccent:'#ffffff',bgFx:Tt.bg,bar:Tt.bg,bgIn:Tt.bg},Tt);
  /* Settings → Display & Motion → Higher contrast: secondary text one step darker (lighter in dark mode) */
  const T=S.contrast?Object.assign({},T0,{sub:T0.meta,meta:T0.fg}):T0;
  useEffect(()=>{
    const r=document.documentElement;
    const uif=(UI_FONTS[S.uiFont]||UI_FONTS.system)[1];
    r.style.setProperty('--uif',(window.InstaSkins?InstaSkins.uiFontFor(S,uif):uif)+",'Noto Sans Telugu','Noto Sans Devanagari','Noto Serif Telugu','Noto Serif Devanagari'");
    if(window.InstaSkins)InstaSkins.applyDoc(S,T);
    const pct=(UI_SIZES.find(x=>x[0]===(S.uiSize||'default'))||UI_SIZES[1])[2];
    r.style.webkitTextSizeAdjust=pct+'%';r.style.textSizeAdjust=pct+'%';
    r.classList.toggle('ui-bold',!!S.boldText);
    ['motion-rich','motion-subtle','motion-off'].forEach(c=>r.classList.remove(c));r.classList.add('motion-'+(S.motion||'rich'));
    r.classList.toggle('motion-forced',!!S.motion);
  },[S.uiFont,S.uiSize,S.boldText,S.motion,S.skin,S.theme]);
  if(window.InstaSearch){SEARCH_PREFS.engine=window.InstaSearch.engineOf(S);SEARCH_PREFS.region=window.InstaSearch.regionOf(S)}
  if(window.InstaShields)window.InstaShields.sync(S);

  const [scope,setScope]=useState(()=>{
    const valid=['dash','news','brief','headlines','home','photos','liked','archive','notes','threads','tags','blogs'];
    const hp=data.settings&&data.settings.homePage;
    return{type:valid.includes(hp)?hp:'dash'};
  });
  /* the phone's back: every change of screen is a step in the browser's history, so Back returns to the screen you
     came from (Home → Newspaper → Back = Home) instead of leaving the app, which made it reload on Home.
     Screens that sit above (a newspaper story, the paper reader) push their own steps and close first. */
  const navPop=useRef(false),navFirst=useRef(true);
  useEffect(()=>{const st={appScope:{type:scope.type,id:scope.id==null?null:scope.id}};
    try{if(navFirst.current){navFirst.current=false;history.replaceState(Object.assign({},history.state||{},st),'')}
      else if(navPop.current)navPop.current=false;
      else history.pushState(st,'')}catch(e){}},[scope.type,scope.id]);
  useEffect(()=>{const onPop=e=>{const st=e.state||{};if(st.newsOverlay)return;
      const hp=data.settings&&data.settings.homePage;
      const want=st.appScope||{type:['dash','news','brief','headlines','home','photos','liked','archive','notes','threads','tags','blogs'].includes(hp)?hp:'dash',id:null};
      setScope(cur=>{if(cur.type===want.type&&(cur.id==null?null:cur.id)===want.id)return cur;navPop.current=true;return want.id==null?{type:want.type}:{type:want.type,id:want.id}})};
    window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[]);
  const [query,setQuery]=useState('');
  const [searchScope,setSearchScope]=useState('all'); // all|title|source|tags
  const [readingId,setReadingId]=useState(null);
  const [rtReader,setRtReader]=useState(null); // {id,url}: the reader opened from a routine video's 📄 tab
  const [sidebar,setSidebar]=useState(false);
  const [bookId,setBookId]=useState(null); // open book (books.js reader)
  const [ocrO,setOcrO]=useState(null); // scan flow (ocr.js): {files?}
  const [scansO,setScansO]=useState(false); // Scans & Docs hub
  const [menuOpen,setMenuOpen]=useState(false);
  const [addS,setAddS]=useState(null);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [settingsPage0,setSettingsPage0]=useState('root'); // page Settings opens on
  const settingsOpenR=useRef(false);settingsOpenR.current=settingsOpen;
  const [socialO,setSocialO]=useState(false); // in-app reader for your social feed
  const [selecting,setSelecting]=useState(null);
  const [sheet,setSheet]=useState(null);
  const [toast,setToast]=useState(null);
  const [ttsUI,setTtsUI]=useState(null);
  const [ttsOpen,setTtsOpen]=useState(false);
  const [speedId,setSpeedId]=useState(null);
  const [voices,setVoices]=useState([]);
  const [aiOpen,setAiOpen]=useState(null); // {articleId?} — header AI works on any page
  const [homeReels,setHomeReels]=useState(null); // Home: {list,i} playing in the in-app player
  const [homeChan,setHomeChan]=useState(null); // Home: the channel (routine item) whose sheet is open
  /* Returning from a site we handed to the system browser should land back in
     the Browser, not on the home page — see shouldRestoreBrowser(). */
  const [browserO,setBrowserO]=useState(()=>shouldRestoreBrowser()?{url:''}:null); // {url} — in-app browser
  /* FeedDeck mode opens links here (in the app) instead of handing them to Instagram / X / YouTube */
  useEffect(()=>{window.instaOpenInApp=u=>setBrowserO({url:u||'',inApp:true});return()=>{window.instaOpenInApp=null}},[]);
  const [filterMenu,setFilterMenu]=useState(false); // reader list type-filter dropdown
  const [sortMenu,setSortMenu]=useState(false); // reader list sort dropdown
  const [media,setMedia]=useState([]); // {id,kind,mime,name,caption,albumId,favorite,pinned,addedAt,blob}
  const [albums,setAlbums]=useState([]); // {id,name,createdAt}
  const fileInputRef=useRef(null); // hidden <input> reused for take-photo / library / files
  const pendingAlbumRef=useRef(null); // when set, the next upload lands straight in this album
  const vaultSess=useRef({}); // unlocked password-vault session (memory only, never persisted)
  const listScrollRef=useRef(null); // main list scroller — used to jump to top from the wordmark
  /* header and filter chips stay put while the list scrolls (hiding them resized the list and made it judder) */
  useEffect(()=>{const el=listScrollRef.current;if(el)el.scrollTop=0},[scope.type,scope.id]);
  /* Home date groups (This week · Last week · …): which are folded; the chip row can fold or open them all */
  const [hgClosed,setHgClosed]=useState(()=>window.InstaStats&&window.InstaStats.hgClosed?window.InstaStats.hgClosed():new Set());
  const searchRef=useRef(null); // global search field — focused when entering the Search scope
  const [searchOpenH,setSearchOpenH]=useState(false); // the header search icon expands into a full-width field
  const [findReq,setFindReq]=useState(0); // bumping this opens the Reader's find-in-article bar
  useEffect(()=>{if(scope.type==='search')setSearchOpenH(true)},[scope.type]);
  useEffect(()=>{if(scope.type==='search'){const t=setTimeout(()=>{if(searchRef.current)searchRef.current.focus()},60);return()=>clearTimeout(t)}},[scope.type]);
  const toastT=useRef(null);
  const toastFn=useCallback(msg=>{setToast(msg);if(toastT.current)clearTimeout(toastT.current);toastT.current=setTimeout(()=>setToast(null),2000)},[]);
  /* sources reach the server by themselves when a GitHub token is set */
  useSourcesAutoSync(data.brief||{},S.ghToken||'');
  useMinifluxAutoSync(data,S);

  /* Force reload to the latest deployed version: drop the service worker + all
     PWA caches, then reload with a cache-buster. Saved data in localStorage /
     IndexedDB (articles, notes, photos, settings) is never touched. */
  const forceReload=useCallback(async()=>{
    toastFn('Fetching the latest version…');
    const within=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms))]); // never hang on a stuck step
    /* 1. download every app file fresh, past the phone's web cache (it keeps files ~10 min),
          so the reload below can't pick up an old copy */
    const files=['./','./index.html','./skins.js','./app.js','./shields.js','./social.js','./insights.js','./edition.js','./browser.js','./sw.js','./manifest.json','./newspaper.html','./newspaper.js'];
    await within(Promise.all(files.map(f=>fetch(f,{cache:'reload'}).catch(()=>{}))),8000);
    /* 2. drop the service worker and the cached app shell (downloaded ad-block lists stay) */
    try{
      if('serviceWorker'in navigator){
        const regs=await within(navigator.serviceWorker.getRegistrations(),3000)||[];
        await within(Promise.all(regs.map(r=>r.unregister().catch(()=>{}))),3000);
      }
    }catch(e){}
    try{
      if('caches'in window){
        const keys=await within(caches.keys(),3000)||[];
        await within(Promise.all(keys.filter(k=>!k.startsWith('insta-filters')).map(k=>caches.delete(k).catch(()=>{}))),3000);
      }
    }catch(e){}
    try{sessionStorage.setItem('insta_forced',String(Date.now()))}catch(e){}
    const u=location.pathname+'?v='+Date.now();
    try{location.replace(u)}catch(e){location.reload()}
  },[toastFn]);
  useEffect(()=>{ // confirm the reload worked
    let f=0;try{f=Number(sessionStorage.getItem('insta_forced'))||0}catch(e){}
    /* the new service worker may reload the page once more, so the note lives for 20 s */
    if(f&&Date.now()-f<20000)setTimeout(()=>toastFn('✓ Updated to the latest version'),600);
    else if(f)try{sessionStorage.removeItem('insta_forced')}catch(e){}
    try{if(/[?&]v=\d+/.test(location.search))history.replaceState(history.state,'',location.pathname+location.hash)}catch(e){}
  },[]);

  /* ---------- media (photos & files) — declared after toastFn so its useCallback deps resolve ---------- */
  useEffect(()=>{ // load media + albums from IndexedDB once
    let live=true;
    Promise.all([idbAll('media').catch(()=>[]),idbAll('albums').catch(()=>[])]).then(([m,al])=>{
      if(!live)return;
      m.sort((a,b)=>(b.addedAt||0)-(a.addedAt||0));
      setMedia(m);setAlbums(al);
    });
    return()=>{live=false};
  },[]);
  const addFiles=useCallback(async(fileList)=>{
    const files=Array.from(fileList||[]);if(!files.length)return;
    const tgt=pendingAlbumRef.current||null;pendingAlbumRef.current=null;
    const recs=[];
    for(const f of files){
      const rec={id:uid(),kind:f.type.startsWith('image/')?'image':'file',mime:f.type||'application/octet-stream',name:f.name||'Untitled',caption:'',albumId:tgt,favorite:false,pinned:false,addedAt:Date.now()+recs.length,blob:f};
      try{await idbPut('media',rec);recs.push(rec)}catch(e){}
    }
    if(recs.length){setMedia(prev=>[...recs.reverse(),...prev]);toastFn(recs.length+(recs.length>1?' items added':' item added'))}
  },[toastFn]);
  const updateMedia=useCallback(async(id,patch)=>{
    let updated=null;
    setMedia(prev=>prev.map(m=>{if(m.id!==id)return m;updated={...m,...(typeof patch==='function'?patch(m):patch)};return updated}));
    if(updated)try{await idbPut('media',updated)}catch(e){}
  },[]);
  const deleteMedia=useCallback(async ids=>{
    const arr=Array.isArray(ids)?ids:[ids];
    setMedia(prev=>prev.filter(m=>!arr.includes(m.id)));
    for(const id of arr)try{await idbDel('media',id)}catch(e){}
    toastFn(arr.length>1?arr.length+' items deleted':'Deleted');
  },[toastFn]);
  /* Threads store their photos in the media DB tagged with threadId so they
     stay out of the Photos gallery; return the new id to reference in an entry. */
  const addThreadImage=useCallback(async(file,threadId)=>{
    if(!file)return null;
    const rec={id:uid(),kind:'image',mime:file.type||'image/jpeg',name:file.name||'Thread photo',caption:'',albumId:null,threadId:threadId||true,favorite:false,pinned:false,addedAt:Date.now(),blob:file};
    try{await idbPut('media',rec);setMedia(prev=>[rec,...prev]);return rec.id}catch(e){return null}
  },[]);
  const removeThreadMedia=useCallback(async ids=>{
    const arr=(Array.isArray(ids)?ids:[ids]).filter(Boolean);
    if(!arr.length)return;
    setMedia(prev=>prev.filter(m=>!arr.includes(m.id)));
    for(const id of arr)try{await idbDel('media',id)}catch(e){}
  },[]);
  const addAlbum=useCallback(async name=>{
    const al={id:uid(),name:name||'New album',createdAt:Date.now()};
    setAlbums(prev=>[...prev,al]);try{await idbPut('albums',al)}catch(e){}
    return al.id;
  },[]);
  const renameAlbum=useCallback(async(id,name)=>{
    let updated=null;
    setAlbums(prev=>prev.map(a=>{if(a.id!==id)return a;updated={...a,name};return updated}));
    if(updated)try{await idbPut('albums',updated)}catch(e){}
  },[]);
  /* a finished scan: the article goes to the library, its page images to Photos → "Scans" */
  const saveScan=useCallback(async(article,blobs)=>{
    update(d=>({...d,articles:[article,...d.articles]}));
    if(blobs&&blobs.length){
      const al=albums.find(x=>x.name==='Scans');const albumId=al?al.id:await addAlbum('Scans');const recs=[];
      for(let i=0;i<blobs.length;i++){const rec={id:uid(),kind:'image',mime:'image/jpeg',name:(article.title||'Scan').slice(0,40)+' p'+(i+1)+'.jpg',caption:article.title+(blobs.length>1?' · page '+(i+1):''),
        albumId,favorite:false,pinned:false,addedAt:Date.now()+i,blob:blobs[i],scanFor:article.id};try{await idbPut('media',rec);recs.push(rec)}catch(e){}}
      if(recs.length)setMedia(prev=>[...recs.reverse(),...prev]);
    }
    toastFn('Saved “'+article.title+'”');
  },[albums,addAlbum,toastFn]);
  const deleteAlbum=useCallback(async id=>{ // album removed; its photos stay (albumId cleared)
    setAlbums(prev=>prev.filter(a=>a.id!==id));
    try{await idbDel('albums',id)}catch(e){}
    setMedia(prev=>prev.map(m=>{if(m.albumId!==id)return m;const u={...m,albumId:null};idbPut('media',u).catch(()=>{});return u}));
  },[]);
  const pickFiles=useCallback((accept,capture)=>{
    const el=fileInputRef.current;if(!el)return;
    el.value='';el.accept=accept||'';if(capture)el.setAttribute('capture',capture);else el.removeAttribute('capture');
    el.click();
  },[]);

  useEffect(()=>{ // splash + launch params (?url= from share target, ?action=add)
    const spl=document.getElementById('spl');if(spl)spl.classList.add('hide');
    try{
      const p=new URLSearchParams(location.search);
      const u=p.get('url')||extractFirstUrl(p.get('text')||'')||extractFirstUrl(p.get('title')||'');
      const mf=p.get('miniflux');
      /* the Miniflux install script prints a link with ?miniflux=<address>: open Settings → Miniflux with it filled in */
      if(mf&&/^https?:\/\//i.test(mf)){mfStore.set({prefill:mf});setSettingsPage0('miniflux');setSettingsOpen(true)}
      else if(u)setAddS({prefill:u});
      else if(p.get('action')==='add')setAddS({prefill:''});
      if([...p.keys()].length)history.replaceState(history.state,'',location.pathname);
    }catch(e){}
  },[]);

  useEffect(()=>{const f=()=>setSocialO(true);window.addEventListener('insta-social-open',f);return()=>window.removeEventListener('insta-social-open',f)},[]);
  /* My Routine adds a Substack → put it in Blogs too */
  const blogsRef=useRef([]);blogsRef.current=data.feeds||[];
  useEffect(()=>{const f=e=>{const rows=Array.isArray(e.detail)?e.detail:[];if(rows.length)addBulkSources(update,rows,blogsRef.current)};
    window.addEventListener('insta-add-blogs',f);return()=>window.removeEventListener('insta-add-blogs',f)},[]);
  useEffect(()=>{ // scan / knowledge-base entry points raised from anywhere (Photos, sidebar, Books)
    const o=e=>setOcrO((e&&e.detail)||{});const s=()=>setScansO(true);
    window.addEventListener('insta-ocr-open',o);window.addEventListener('insta-scans-open',s);
    return()=>{window.removeEventListener('insta-ocr-open',o);window.removeEventListener('insta-scans-open',s)};
  },[]);
  useEffect(()=>{ // a book tapped in the library opens the full-screen reader
    const f=e=>{const id=e&&e.detail&&e.detail.id;if(id)setBookId(id)};
    window.addEventListener('insta-book-open',f);return()=>window.removeEventListener('insta-book-open',f);
  },[]);
  /* + → Upload files: books (EPUB, PDF, MOBI, FB2, DOCX, TXT…) go to the library, everything else to Photos */
  const importBooks=useCallback(async files=>{
    const B=window.InstaBooks;if(!B||!files.length)return;
    showBooksShelf();setScope({type:'blogs'});
    toastFn(files.length>1?'Adding '+files.length+' books…':'Adding “'+files[0].name+'”…');
    const r=await B.importFiles(files);
    if(r.added.length)toastFn(r.added.length===1?'Added “'+r.added[0].title+'” to Books':r.added.length+' books added');
    if(r.failed.length)setTimeout(()=>toastFn(r.failed[0].name+': '+r.failed[0].error),r.added.length?2400:0);
  },[toastFn]);

  useEffect(()=>{ // host (Naz Trades) can deep-link into a section via postMessage
    const onNav=e=>{const d=e&&e.data;if(!d||d.type!=='reader-nav')return;
      setSidebar(false);setMenuOpen(false);
      if(d.scope==='browse'){setBrowserO({url:''})}
      else{setBrowserO(null);setScope({type:d.scope||'home'})}
    };
    window.addEventListener('message',onNav);
    return()=>window.removeEventListener('message',onNav);
  },[]);

  useEffect(()=>{ // keep system chrome in sync with theme
    document.body.style.background=T.bg;
    const m=document.querySelector('meta[name="theme-color"]');
    if(m)m.setAttribute('content',T.statusbar);
    // Tell the host app (Naz Trades) so the iOS status bar matches the reader theme.
    if(EMBEDDED){try{window.parent.postMessage({type:'instapaper-theme',color:T.statusbar},'*')}catch(e){}}
  },[T]);

  useEffect(()=>{ // speech voices load async on most platforms
    if(!('speechSynthesis'in window))return;
    const load=()=>{try{const v=speechSynthesis.getVoices();if(v.length)setVoices(v)}catch(e){}};
    load();
    try{speechSynthesis.addEventListener('voiceschanged',load)}catch(e){speechSynthesis.onvoiceschanged=load}
    return()=>{try{speechSynthesis.removeEventListener('voiceschanged',load)}catch(e){}};
  },[]);

  /* ---------- text-to-speech engine ---------- */
  const tts=useRef({session:0,queue:[],qi:0,sentences:[],si:0,playing:false});
  const syncTts=useCallback(()=>{const st=tts.current;setTtsUI(st.queue.length?{queue:st.queue.slice(),qi:st.qi,si:st.si,total:st.sentences.length,playing:st.playing}:null)},[]);
  const ttsLoad=(qi,si)=>{const st=tts.current;st.qi=qi;
    const a=dataRef.current.articles.find(x=>x.id===st.queue[qi]);
    st.sentences=a&&a.text?toSentences((a.title?a.title+'. ':'')+a.text):[];
    st.si=clamp(si||0,0,Math.max(0,st.sentences.length-1));};
  /* remember where listening stopped so playback resumes there next time (like a voice note) */
  const saveTtsPos=useCallback(()=>{
    const st=tts.current;const id=st.queue[st.qi];if(!id)return;
    patchArticle(id,{ttsPos:st.si>=st.sentences.length-1?0:st.si});
  },[patchArticle]);
  const speakCur=useCallback(function speak(){
    const st=tts.current;const sess=++st.session;
    try{speechSynthesis.cancel()}catch(e){}
    if(st.si>=st.sentences.length){
      if(st.qi+1<st.queue.length)ttsLoad(st.qi+1,0);
      else{st.playing=false;syncTts();return}
    }
    const sent=st.sentences[st.si];
    if(!sent){st.playing=false;syncTts();return}
    const u=new SpeechSynthesisUtterance(sent);
    const cfg=dataRef.current.settings;
    u.rate=cfg.ttsRate||1;
    const lng=detectSpeechLang(sent); // Telugu / Hindi / other Indic text gets a matching voice
    if(lng){u.lang=lng;const vv=pickVoiceFor(lng,'');if(vv)u.voice=vv}
    else if(cfg.ttsVoice){
      if(cfg.ttsVoice.startsWith('lang:'))u.lang=cfg.ttsVoice.slice(5);
      try{const v=pickVoiceFor('',cfg.ttsVoice);if(v)u.voice=v}catch(e){}
    }
    let handled=false;
    const fin=()=>{
      if(handled)return;handled=true;
      const st2=tts.current;
      if(st2.session!==sess||!st2.playing)return;
      st2.si++;
      if(st2.si>=st2.sentences.length){
        patchArticle(st2.queue[st2.qi],{ttsPos:0}); // finished — next listen starts fresh
        if(st2.qi+1<st2.queue.length){ttsLoad(st2.qi+1,0);speak()}
        else{st2.playing=false;syncTts()}
      }else speak();
    };
    u.onend=fin;u.onerror=fin;
    st.playing=true;syncTts();
    try{speechSynthesis.speak(u)}catch(e){st.playing=false;syncTts()}
  },[syncTts,patchArticle]);
  const startTts=(ids,startId)=>{
    if(!('speechSynthesis'in window)){toastFn('Text-to-speech is not supported on this device');return}
    const st=tts.current;
    st.queue=ids.filter(id=>{const a=byId(id);return a&&!a.isVideo&&a.text});
    if(!st.queue.length){toastFn('Nothing to listen to — these items have no text');return}
    let qi=0;if(startId){const k=st.queue.indexOf(startId);if(k>-1)qi=k}
    const first=byId(st.queue[qi]);
    ttsLoad(qi,first&&first.ttsPos>0?first.ttsPos:0);
    if(st.si>0)toastFn('Resuming where you left off');
    speakCur();setTtsOpen(true);
  };
  const ttsToggle=()=>{const st=tts.current;
    if(st.playing){st.session++;st.playing=false;try{speechSynthesis.cancel()}catch(e){}saveTtsPos();syncTts()}
    else if(st.queue.length)speakCur();
  };
  const ttsStop=()=>{const st=tts.current;saveTtsPos();st.session++;st.playing=false;st.queue=[];try{speechSynthesis.cancel()}catch(e){}setTtsUI(null);setTtsOpen(false)};
  const ttsSkipSent=d=>{const st=tts.current;st.si=clamp(st.si+d,0,Math.max(0,st.sentences.length-1));if(st.playing)speakCur();else syncTts()};
  const ttsJumpArticle=d=>{const st=tts.current;const ni=st.qi+d;if(ni<0||ni>=st.queue.length)return;saveTtsPos();ttsLoad(ni,0);if(st.playing)speakCur();else syncTts()};
  const ttsJumpTo=i=>{ttsLoad(i,0);speakCur()};
  const ttsSetRate=r=>{update(d=>({...d,settings:{...d.settings,ttsRate:r}}));if(tts.current.playing)setTimeout(speakCur,60)};
  const ttsSetVoice=v=>{update(d=>({...d,settings:{...d.settings,ttsVoice:v}}));if(tts.current.playing)setTimeout(speakCur,60)};

  /* ---------- saving links ---------- */
  const addByUrl=async(url,folderId)=>{
    const dup=dataRef.current.articles.find(a=>a.url===url);
    if(dup){setAddS(null);toastFn('Already in your list');return}
    // Social posts save instantly as link cards — enrich Open Graph data later.
    const soc=socialOf(url);
    if(soc){
      const id=uid();const label=PLATFORM_LABEL[soc.platform]||'Post';const handle=soc.handle?('@'+soc.handle):'';
      const base=handle?handle+' on '+label:label+' post';
      const article={id,url,title:base,source:label,author:handle,image:'',html:'',text:'',excerpt:'',words:0,readMin:0,isVideo:false,videoId:null,isPost:true,platform:soc.platform,publishedAt:0,addedAt:Date.now(),liked:false,archived:false,folderId:folderId||null,tags:[],progress:0,opens:0,highlights:[]};
      update(d=>({...d,articles:[article,...d.articles]}));
      setAddS(null);toastFn(label+' post saved');
      (async()=>{const m=await fetchSocialMeta(url);if(m&&(m.title||m.image||m.desc))patchArticle(id,x=>({title:(x.title===base&&m.title)?m.title:x.title,image:x.image||m.image||'',excerpt:x.excerpt||(m.desc?m.desc.slice(0,300).trim():''),author:m.author||x.author,publishedAt:x.publishedAt||m.publishedAt||0}))})();
      return;
    }
    const rec=await fetchArticleData(url); // throws on failure -> AddSheet shows error
    const article=Object.assign(rec,{id:uid(),addedAt:Date.now(),liked:false,archived:false,folderId:folderId||null,tags:[],progress:0,opens:0,highlights:[]});
    update(d=>({...d,articles:[article,...d.articles]}));
    setAddS(null);
    toastFn(article.isPost?(article.source+' post saved'):article.isVideo?'Video saved':'Saved — '+article.readMin+' min read');
  };
  const saveStub=(url,folderId,known)=>{known=known||{}; // known: the title and picture of a news story whose page couldn't be fetched
    if(!url)return;
    const vid=ytIdOf(url);
    update(d=>({...d,articles:[{id:uid(),url,title:known.title||domainOf(url)||url,source:domainOf(url),author:'',image:vid?('https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg'):known.image||'',html:'',text:'',excerpt:'',words:0,readMin:0,isVideo:!!vid,videoId:vid,publishedAt:0,addedAt:Date.now(),liked:false,archived:false,folderId:folderId||null,tags:[],progress:0,opens:0,highlights:[]},...d.articles]}));
    setAddS(null);toastFn('Link saved — download it later from the article');
  };
  /* Save a My Routine / Catch-up entry straight to Home. YouTube entries are
     built from the feed data (title, thumbnail, channel) — instant, no page
     fetch; other links go through the normal fetch, falling back to a stub. */
  const savedKeys=useMemo(()=>{
    const s=new Set();
    data.articles.forEach(a=>{if(a.routineOnly)return;if(a.url)s.add(a.url);if(a.videoId)s.add('yt:'+a.videoId)});
    return s;
  },[data.articles]);
  const isEntrySaved=url=>{if(!url)return false;const v=ytIdOf(url);return savedKeys.has(url)||(v?savedKeys.has('yt:'+v):false)};
  const saveRoutineEntry=async(e,sourceName)=>{
    const url=e&&e.url;if(!url)return;
    if(isEntrySaved(url)){toastFn('Already in Home');return}
    const vid=ytIdOf(url);
    const held=vid?findVideo(vid):null;
    if(held&&held.routineOnly){update(d=>({...d,articles:d.articles.map(a=>a.id===held.id?{...a,routineOnly:false,addedAt:Date.now()}:a)}));toastFn('Saved to Home');return}
    if(vid){
      const title=cleanEntryTitle(e.title,sourceName)||e.title||'YouTube video';
      const article={id:uid(),url:'https://www.youtube.com/watch?v='+vid,title,source:'YouTube',author:sourceName||'',image:entryThumb(e)||('https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg'),
        html:'',text:'',excerpt:sourceName?('Video by '+sourceName):'Saved video',words:0,readMin:0,isVideo:true,videoId:vid,publishedAt:e.publishedMs||0,
        addedAt:Date.now(),liked:false,archived:false,folderId:null,tags:[],progress:0,opens:0,highlights:[]};
      update(d=>({...d,articles:[article,...d.articles]}));
      toastFn('Saved to Home');
      return;
    }
    toastFn('Saving to Home…');
    try{await addByUrl(url)}catch(err){saveStub(url,null,{title:e.title,image:e.image})}
  };
  /* ---------- routine videos: transcript, newspaper edition, summary, translate, notes ---------- */
  const [edition,setEdition]=useState(null); // {id, panel}
  const [vidTool,setVidTool]=useState(null); // {id} — transcript sheet for a video
  const [paperBuild,setPaperBuild]=useState(null); // posts snapshot for the daily paper
  const [paperOpen,setPaperOpen]=useState(null); // paper id
  const [combineO,setCombineO]=useState(false);
  /* your papers: day papers and weekly digests made on the fly from your editions, plus the ones you made */
  /* automatic papers you removed stay hidden until a new story joins them (key: id + story count) */
  const hideKey=p=>p.id+':'+p.stories.length;
  const allPapers=useMemo(()=>{const E=window.InstaEdition;const hid=data.paperHidden||{};
    const auto=E&&E.papersFromEditions?E.papersFromEditions(data.articles).filter(p=>!hid[hideKey(p)]):[];return auto.concat(data.papers||[])},[data.articles,data.papers,data.paperHidden]);
  /* ---------- managing editions: read state, delete, share ----------
     An edition is read once you reach its end (or Mark as read): edRead on the video. A paper is read when you
     finish it, or when every story in it is read; reading a paper marks its stories read too. */
  const [edMenu,setEdMenu]=useState(null);const [edPage,setEdPage]=useState(false);
  const isEdRead=a=>!!(a&&a.edRead);
  const isPaperRead=p=>!!((data.paperRead||{})[p.id])||(p.stories.length>0&&p.stories.every(st=>{const a=data.articles.find(x=>x.id===st.articleId);return a?!!a.edRead:true}));
  const markEd=(ids,on)=>{if(!ids||!ids.length)return;const set=new Set(ids);update(d=>({...d,articles:d.articles.map(a=>set.has(a.id)?{...a,edRead:on?Date.now():0}:a)}))};
  const markPaper=(ids,on)=>{if(!ids||!ids.length)return;
    const stories=new Set();ids.forEach(id=>{const p=allPapers.find(x=>x.id===id);if(p)p.stories.forEach(st=>stories.add(st.articleId))});
    update(d=>{const pr=Object.assign({},d.paperRead||{});ids.forEach(id=>{if(on)pr[id]=Date.now();else delete pr[id]});
      return{...d,paperRead:pr,articles:d.articles.map(a=>stories.has(a.id)?{...a,edRead:on?Date.now():0}:a)}})};
  /* delete: the edition, its transcript, translations and the highlights made in it; the video stays */
  const delEd=ids=>{if(!ids||!ids.length)return;const set=new Set(ids);
    update(d=>({...d,articles:d.articles.map(a=>set.has(a.id)?{...a,transcript:'',transcriptSrc:'',transcriptAt:0,transcriptTr:{},editions:{},edRead:0,
      highlights:(a.highlights||[]).filter(x=>x&&x.src!=='edition')}:a)}));toastFn(ids.length===1?'Edition deleted':ids.length+' editions deleted')};
  const delPaper=ids=>{if(!ids||!ids.length)return;
    update(d=>{const hid=Object.assign({},d.paperHidden||{});ids.forEach(id=>{const p=allPapers.find(x=>x.id===id);if(p&&p.virtual)hid[hideKey(p)]=Date.now()});
      return{...d,papers:(d.papers||[]).filter(p=>!ids.includes(p.id)),paperHidden:hid}});toastFn(ids.length===1?'Paper removed':ids.length+' papers removed')};
  const papersOf=ids=>{const E=window.InstaEdition;const arts=ids.map(id=>data.articles.find(a=>a.id===id)).filter(Boolean);
    const stories=arts.map(a=>E.storyFromArticle(a));return{id:uid(),kind:'custom',at:Date.now(),label:arts.length===1?stories[0].headline:'Your paper · '+arts.length+' stories',stories}};
  const EM={isEdRead,isPaperRead,markEd,markPaper,delEd,delPaper,onMenu:it=>setEdMenu(it),onPage:()=>setEdPage(true),
    combine:ids=>setCombineO(ids&&ids.length?ids:true),postEdsToBlogs:ids=>{if(ids.length)postPaperToBlogs(papersOf(ids))}};
  const paperTitle=p=>(p.kind==='week'?'The Weekly Transcript':'The Daily Transcript')+' — '+(p.label||new Date(p.at).toLocaleDateString([],{weekday:'long',day:'numeric',month:'short'}));
  /* Post to Blogs: the paper becomes one library article, listed in Blogs → Saved posts under "My papers" */
  const postPaperToBlogs=paper=>{
    const E=window.InstaEdition;const {body}=E.paperStoriesHtml(paper,data.articles,false);
    const url='evolve:paper:'+paper.id+':'+paper.stories.length,title=paperTitle(paper);
    const words=paper.stories.reduce((n,st)=>n+String(st.story||'').split(/\s+/).length,0);
    const art={id:uid(),url,title,source:'My papers',author:'',image:paper.stories[0]&&paper.stories[0].videoId?'https://i.ytimg.com/vi/'+paper.stories[0].videoId+'/hqdefault.jpg':'',
      html:body.replace(/<section[^>]*>/g,'<div>').replace(/<\/section>/g,'</div><hr>'),text:paper.stories.map(st=>st.headline+'\n\n'+st.story).join('\n\n'),
      excerpt:paper.stories.map(st=>st.headline).slice(0,3).join(' · '),words,readMin:Math.max(1,Math.round(words/230)),isVideo:false,videoId:null,isEdition:true,
      publishedAt:Date.now(),addedAt:Date.now(),liked:false,archived:false,folderId:null,tags:['paper'],progress:0,opens:0,highlights:[]};
    update(d=>{
      const feeds=(d.feeds||[]).some(f=>f.id===BLOG_SAVED)?d.feeds:(d.feeds||[]).concat([{id:BLOG_SAVED,name:'Saved posts',site:'',feedUrl:'',groupId:null}]);
      const bf=Object.assign({},d.blogFeeds||{});const cur=((bf[BLOG_SAVED]||{}).entries||[]).filter(e=>e.url!==url);
      bf[BLOG_SAVED]={fetchedAt:Date.now(),entries:[{url,title,publishedMs:Date.now(),excerpt:art.excerpt,image:art.image,author:'Evolve',label:'My papers'}].concat(cur)};
      return{...d,articles:[art,...d.articles.filter(x=>x.url!==url)],feeds,blogFeeds:bf};
    });
    toastFn('Posted to Blogs → Saved posts · My papers');
  };
  /* Publish: a public page on your GitHub site. Like the sources sync without a token, GitHub opens a ready-made
     issue ("publish: …"); press Submit and the feed job puts the page up within 15 minutes and replies with its link. */
  const publishPaper=paper=>{
    const cap=(t,n)=>{t=String(t||'');return t.length>n?t.slice(0,n-1)+'…':t};
    const stories=paper.stories.map(st=>({headline:cap(st.headline,200),standfirst:cap(st.standfirst,320),story:cap(st.story,1900),channel:cap(st.channel,80),videoId:st.videoId||'',publishedMs:st.publishedMs||0,title:cap(st.title,200)}));
    let payload={v:1,kind:paper.kind||'day',title:paperTitle(paper),at:paper.at,stories};
    while(JSON.stringify(payload).length>58000&&payload.stories.length>1)payload={...payload,stories:payload.stories.slice(0,-1)};
    const body='```json\n'+JSON.stringify(payload)+'\n```';
    const{owner,repo}=repoSlug();const base='https://github.com/'+owner+'/'+repo+'/issues/new?title='+encodeURIComponent('publish: '+paperTitle(paper).slice(0,120));
    if(body.length<6500){openExternalUrl(base+'&body='+encodeURIComponent(body));toastFn('On GitHub press “Submit new issue”. The page goes up within 15 minutes.')}
    else{copyText(body);openExternalUrl(base);toastFn('Copied. On GitHub paste it into the box, then press “Submit new issue”.')}
  };
  /* back from a transcript website after iOS reloaded the app: reopen that video's transcript sheet, ready to paste */
  useEffect(()=>{try{const r=JSON.parse(localStorage.getItem(TX_RETURN_KEY)||'null');localStorage.removeItem(TX_RETURN_KEY);
    if(r&&r.id&&Date.now()-r.at<30*60000&&dataRef.current.articles.some(x=>x.id===r.id))setTimeout(()=>setVidTool({id:r.id,back:true}),400)}catch(e){}},[]);
  const findVideo=vid=>dataRef.current.articles.find(a=>!a.isEdition&&(a.videoId===vid||ytIdOf(a.url)===vid));
  /* a routine video becomes a library item (once) so it can hold its transcript, editions and notes */
  const ensureVideoArticle=(e,sourceName)=>{
    const vid=ytIdOf(e&&e.url);if(!vid)return null;
    const ex=findVideo(vid);if(ex)return ex.id;
    const title=cleanEntryTitle(e.title,sourceName)||e.title||'YouTube video';
    const article={id:uid(),url:'https://www.youtube.com/watch?v='+vid,title,source:'YouTube',author:sourceName||'',image:entryThumb(e)||('https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg'),
      html:'',text:'',excerpt:sourceName?('Video by '+sourceName):'Saved video',words:0,readMin:0,isVideo:true,videoId:vid,publishedAt:e.publishedMs||0,
      addedAt:Date.now(),liked:false,archived:false,folderId:null,tags:[],progress:0,opens:0,highlights:[],routineOnly:true};
    update(d=>({...d,articles:[article,...d.articles]}));
    return article.id;
  };
  /* auto-paper: pick up the transcripts the feed job had Whisper make (t/auto-<videoId>.json on transcripts-data) for
     new videos in your auto-paper groups and attach them to the videos, so today's paper fills itself */
  const autoMiss=useRef({});
  useEffect(()=>{
    let alive=true;
    const pass=async()=>{
      /* every YouTube channel you follow (the server transcribes all new long videos); auto-paper groups first */
      const b=dataRef.current.brief||{};const gs=new Set(b.autoGroups||[]);
      const cands=[];
      (b.items||[]).filter(it=>it.kind==='youtube').forEach(it=>((((b.feeds||{})[it.id])||{}).entries||[]).forEach(e=>{
        if(Date.now()-(e.publishedMs||0)<3*86400e3&&!isShortEntry(e))cands.push({e,it,pri:gs.has(it.groupId)?1:0})}));
      cands.sort((x,y)=>y.pri-x.pri||(y.e.publishedMs||0)-(x.e.publishedMs||0));
      for(const {e,it} of cands.slice(0,40)){
        if(!alive)return;const vid=ytIdOf(e.url);if(!vid)continue;
        const a=findVideo(vid);if(a&&a.transcript&&String(a.transcript).trim())continue;
        if(autoMiss.current[vid]&&Date.now()-autoMiss.current[vid]<10*60000)continue;
        try{
          const j=await txServerCopy(vid);
          if(j&&j.status==='done'&&String(j.text||'').trim().length>80){const id=ensureVideoArticle(e,it.name);if(id)patchArticle(id,x=>String(x.transcript||'').trim()?{}:{transcript:String(j.text),transcriptSrc:txSrcLabel(j),transcriptAt:Date.now(),transcriptTr:{}})}
          else autoMiss.current[vid]=Date.now();
        }catch(err){autoMiss.current[vid]=Date.now()}
      }
    };
    const t0=setTimeout(pass,4000),t=setInterval(pass,10*60000);return()=>{alive=false;clearTimeout(t0);clearInterval(t)};
  },[]);
  /* reels from your Mac: does its helper answer? (on start, every 5 minutes, and when you come back to the app) */
  useEffect(()=>{
    let alive=true,base='';try{const x=new URL(S.mfUrl||'');if(/\.ts\.net$/i.test(x.hostname))base=x.origin+'/reels/'}catch(e){}
    window.EVOLVE_REELS={base,ok:false,at:0};if(!base)return;
    const check=()=>fetchWithTimeout(base+'health',{cache:'no-store'},4000).then(r=>r.ok?r.json():null)
      .then(j=>{if(alive)window.EVOLVE_REELS={base,ok:!!(j&&j.ok),at:Date.now()}},()=>{if(alive)window.EVOLVE_REELS={base,ok:false,at:Date.now()}});
    check();const t=setInterval(check,5*60000);const onVis=()=>{if(document.visibilityState==='visible')check()};
    document.addEventListener('visibilitychange',onVis);
    return()=>{alive=false;clearInterval(t);document.removeEventListener('visibilitychange',onVis)};
  },[S.mfUrl]);
  const paperToday=allPapers.find(p=>p.kind==='day'&&p.label==='Today’s paper'&&!isPaperRead(p))||null;
  /* a routine video's 📄 tab: the app's own reader for the video (player, transcript, AI…), raised over the video */
  const openRoutineReader=(e,sourceName)=>{
    if(!e){if(rtReader&&readingId===rtReader.id)setReadingId(null);setRtReader(null);return}
    const id=ensureVideoArticle(e,sourceName);if(!id){if(e.url)openExternalUrl(e.url);return}
    setRtReader({id,url:e.url});setReadingId(id);patchArticle(id,x=>({opens:(x.opens||0)+1}));
  };
  const rtReaderOn=!!(rtReader&&readingId&&readingId===rtReader.id);
  const txOfEntry=e=>{const vid=ytIdOf(e&&e.url);if(!vid)return false;const a=data.articles.find(x=>!x.isEdition&&x.videoId===vid);return!!(a&&a.transcript&&String(a.transcript).trim())};
  /* the Favorites newspaper prints transcripts: the saved one, else the server copy, else the video's captions (saved with the video) */
  const [deckPeekOn,setDeckPeekOn]=useState(false); // FeedDeck's Manage page is open (it shows the deck's bar)
  const paperTx={
    get:e=>{const vid=ytIdOf(e&&e.url);if(!vid)return null;const a=findVideo(vid);
      return a&&String(a.transcript||'').trim()?{text:String(a.transcript),tr:a.transcriptTr||{},src:a.transcriptSrc||'',id:a.id}:null},
    load:async(e,name)=>{const vid=ytIdOf(e&&e.url);if(!vid)return'';
      const a0=findVideo(vid);if(a0&&String(a0.transcript||'').trim())return String(a0.transcript);
      let text='',src='';
      const j=await txServerCopy(vid);
      if(j&&j.status==='done'&&String(j.text||'').trim().length>80){text=String(j.text);src=txSrcLabel(j)}
      else{try{const r=await fetchYouTubeTranscript(vid);if(r&&String(r.text||'').trim().length>80){text=String(r.text);src=r.src}}catch(err){}}
      if(!text)return'';
      const id=ensureVideoArticle(e,name);
      if(id)patchArticle(id,x=>String(x.transcript||'').trim()?{}:{transcript:text.trim(),transcriptSrc:src,transcriptAt:Date.now(),transcriptTr:{}});
      return text},
    translate:async(e,name,lang,onProg)=>{const vid=ytIdOf(e&&e.url);const a=vid?findVideo(vid):null;
      if(!a||!String(a.transcript||'').trim())throw new Error('No transcript yet');
      const r=await translateLong(S,String(a.transcript),lang,onProg);
      patchArticle(a.id,x=>({transcriptTr:{...(x.transcriptTr||{}),[lang]:r.text}}));return r},
    /* no automatic transcript: the transcript window (Whisper, Gemini, a website, paste) */
    ask:(e,name)=>{const id=ensureVideoArticle(e,name);if(id)setVidTool({id})},
    /* Generate transcripts for the paper's videos: Whisper on GitHub (with a token: starts straight away and keeps
       running if you leave), else Gemini (with a key: one video at a time, here), else one "transcribe" issue for
       them all (one tap on Submit; the feed job starts them) */
    can:{gh:!!S.ghToken,gemini:!!S.geminiKey},
    job:e=>{const vid=ytIdOf(e&&e.url);return vid?txStore.jobs[vid]||null:null},
    subscribe:f=>{txStore.subs.add(f);return()=>{txStore.subs.delete(f)}},
    whisper:async(e,name)=>{const vid=ytIdOf(e&&e.url);if(!vid)return;const id=ensureVideoArticle(e,name);
      await txStart(S,{id,url:'https://www.youtube.com/watch?v='+vid,videoId:vid,title:String(e.title||'')});txStore.set(vid,{batch:true,notified:true})},
    gemini:async(e,name,onWait)=>{const vid=ytIdOf(e&&e.url);if(!vid)return'';
      const out=await geminiVideo(S.geminiKey,S.geminiModel||'gemini-2.5-flash',TX_GEMINI_PROMPT,'https://www.youtube.com/watch?v='+vid,32768,onWait);
      if(String(out||'').trim().length<40)throw new Error('Gemini returned no transcript');
      const id=ensureVideoArticle(e,name);
      if(id)patchArticle(id,x=>String(x.transcript||'').trim()?{}:{transcript:String(out).trim(),transcriptSrc:'Gemini',transcriptAt:Date.now(),transcriptTr:{}});
      return out},
    requestBatch:list=>{const seen=new Set(),pick=[];
      list.forEach(x=>{const vid=ytIdOf(x.e&&x.e.url);if(vid&&!seen.has(vid)&&pick.length<20){seen.add(vid);pick.push({x,vid})}});
      if(!pick.length)return 0;
      pick.forEach(({x,vid})=>{const id=ensureVideoArticle(x.e,x.name);
        txStore.set(vid,{id:'auto-'+vid,vid,startedAt:Date.now(),status:'queued',where:'github',step:'Waiting for the feed job to start it…',articleId:id||null,title:String(x.e.title||''),batch:true,notified:true,error:''})});
      const{owner,repo}=repoSlug();
      const body=pick.map(o=>'https://www.youtube.com/watch?v='+o.vid).join('\n')+'\n\n(Sent by the app from the Favorites newspaper: the feed job starts the "Transcribe video" workflow for each video. Just tap Submit.)';
      openExternalUrl('https://github.com/'+owner+'/'+repo+'/issues/new?title='+encodeURIComponent('transcribe: '+pick.length+' video'+(pick.length===1?'':'s')+' for my newspaper')+'&body='+encodeURIComponent(body));
      return pick.length},
    key:data.articles.reduce((n,a)=>n+(a.isVideo&&a.transcript?String(a.transcript).length+Object.keys(a.transcriptTr||{}).length:0),0)
  };
  const onVideoTool=(e,sourceName,kind)=>{
    const id=ensureVideoArticle(e,sourceName);if(!id){if(e&&e.url)openExternalUrl(e.url);return}
    const a=findVideo(ytIdOf(e.url));const has=!!(a&&a.transcript&&String(a.transcript).trim());
    if(kind==='summary'){setAiOpen({articleId:id});return}
    /* Transcribe → read: the transcript sheet asks how (Whisper, Gemini, Claude, a website); the moment a
       transcript lands, the sheet closes and the newspaper edition opens by itself */
    if(kind==='read'){if(has){setEdition({id,panel:null});return}setVidTool({id});return}
    if(kind==='transcript'||!has){if(kind!=='transcript')toastFn('Add the transcript first — it then becomes a newspaper');setVidTool({id});return}
    setEdition({id,panel:kind==='translate'?'translate':kind==='notes'?'notes':null});
  };
  const saveEditionCopy=(id,c)=>{
    const src=id?byId(id):null;const url=c.url||(((src&&src.url)||'edition:'+id)+'#edition-'+(c.lang||'orig'));
    const art={id:uid(),url,title:c.title||'Edition',source:'Edition',author:src?(src.author||src.source||''):'',image:c.image||'',html:c.html,text:c.text,excerpt:c.standfirst||'',
      words:c.words||0,readMin:Math.max(1,Math.round((c.words||0)/230)),isVideo:false,videoId:null,isEdition:true,editionOf:id,editionLang:c.lang||'orig',
      publishedAt:Date.now(),addedAt:Date.now(),liked:false,archived:false,folderId:null,tags:['edition'],progress:0,opens:0,highlights:[]};
    update(d=>({...d,articles:[art,...d.articles.filter(x=>x.url!==url)]}));
    toastFn('Saved to your library');
  };
  const retryFetch=async id=>{
    const a=byId(id);if(!a||!a.url)return;
    const rec=await fetchArticleData(a.url);
    patchArticle(id,{title:rec.title,source:rec.source,author:rec.author,image:rec.image,html:rec.html,text:rec.text,excerpt:rec.excerpt,words:rec.words,readMin:rec.readMin,isVideo:rec.isVideo,videoId:rec.videoId,publishedAt:rec.publishedAt});
    toastFn('Article downloaded');
  };
  /* save a Daily Brief headline for offline reading, then open it */
  const addBriefItem=async it=>{
    if(window.InstaStats)window.InstaStats.track('rt');
    const dup=dataRef.current.articles.find(a=>a.url===it.url);
    if(dup){openArticle(dup.id);return}
    try{
      const rec=await fetchArticleData(it.url);
      const article=Object.assign(rec,{
        title:rec.title||it.title,
        source:it.source||rec.source,
        publishedAt:rec.publishedAt||it.publishedAt||0,
        id:uid(),addedAt:Date.now(),liked:false,archived:false,folderId:null,tags:[],progress:0,opens:1,highlights:[]
      });
      update(d=>({...d,articles:[article,...d.articles]}));
      setReadingId(article.id);
      toastFn('Saved — '+article.readMin+' min read');
    }catch(e){
      toastFn('Couldn\'t fetch that story — opening it instead');
      setBrowserO({url:it.url});
    }
  };

  /* save a quick "note to self" as a searchable offline article */
  /* used by the in-app browser + agent: save a page for offline reading, falling back to a link card */
  const saveFromBrowser=async url=>{
    if(!url)return'Nothing to save';
    if(dataRef.current.articles.find(a=>a.url===url))return'Already in your list';
    try{await addByUrl(url,null);return'Saved for offline reading'}
    catch(e){saveStub(url,null);return'Saved the link (full text could not be downloaded)'}
  };
  const saveQuickNote=text=>{
    const first=text.split('\n')[0].replace(/^#+\s*/,'').replace(/\*\*?/g,'').trim();
    const title=first.length>64?first.slice(0,64)+'…':(first||'Note');
    const html=mdToHtml(text);
    const plain=htmlToText(html);
    if(!plain)return;
    const words=countWords(plain);
    update(d=>({...d,articles:[{id:uid(),url:'',title,source:'My note',author:'',image:'',html,text:plain,excerpt:plain.slice(0,220),words,readMin:readMinutes(words),isVideo:false,videoId:null,publishedAt:Date.now(),addedAt:Date.now(),liked:false,archived:false,folderId:null,tags:['note'],progress:0,opens:0,highlights:[]},...d.articles]}));
    setSheet(null);toastFn('Note saved');
  };

  /* ---------- article actions ---------- */
  const deleteArticles=ids=>{
    update(d=>({...d,articles:d.articles.filter(a=>!ids.includes(a.id))}));
    if(ids.includes(readingId))setReadingId(null);
    if(ids.includes(speedId))setSpeedId(null);
    const st=tts.current;
    if(st.queue.some(id=>ids.includes(id)))ttsStop();
    setSheet(null);setSelecting(null);toastFn('Deleted');
  };
  const openArticle=id=>{const a=byId(id);patchArticle(id,x=>({opens:(x.opens||0)+1}));if(a&&a.isPost){if(a.url)openExternalUrl(a.url);return}setReadingId(id)};
  const doAction=(id,key)=>{
    const a=byId(id);if(!a&&key!=='close')return;
    switch(key){
      case 'close':setReadingId(null);break;
      case 'read':{const now=(a.progress||0)<0.97;patchArticle(id,{progress:now?1:0});toastFn(now?(a.isVideo?'Marked as watched':'Marked as read'):(a.isVideo?'Marked as unwatched':'Marked as unread'));setSheet(null);break}
      case 'like':patchArticle(id,x=>({liked:!x.liked}));break;
      case 'pin':patchArticle(id,x=>({pinned:!x.pinned}));toastFn(a.pinned?'Unpinned':'Pinned to top');setSheet(null);break;
      case 'archive':{const now=!a.archived;patchArticle(id,{archived:now});toastFn(now?'Archived':'Moved to Home');setSheet(null);break}
      case 'move':setSheet({type:'move',ids:[id]});break;
      case 'tags':setSheet({type:'tags',id});break;
      case 'date':setSheet({type:'date',id});break;
      case 'listen':setSheet(null);startTts([id]);break;
      case 'speed':setSheet(null);setSpeedId(id);break;
      case 'share':setSheet(null);shareText(a.title,'',a.url||'');break;
      case 'md':setSheet(null);if(window.InstaOCR)window.InstaOCR.exportOne(a);break;
      case 'copy':setSheet(null);copyText(a.url);toastFn('Link copied');break;
      case 'open':setSheet(null);openExternalUrl(a.url);break;
      case 'delete':setSheet({type:'confirm',kind:'delete',ids:[id]});break;
      case 'sheet':setSheet({type:'article',id});break;
      case 'search':
        setSheet(null);
        // while reading, Search finds text inside the open article; from a list it's still global
        if(readingId&&readingId===id)setFindReq(x=>x+1);
        else{setReadingId(null);setQuery('');setScope({type:'search'})}
        break;
      case 'edit':setSheet({type:'editChoice',id});break;
      case 'ai':setSheet(null);setAiOpen({articleId:id});break;
      case 'edition':setSheet(null);setEdition({id});break;
    }
  };
  const openNewspaper=()=>{
    // route to The Daily Brief — the personalized newspaper (latest build)
    window.location.href=new URL('newspaper.html',window.location.href).href;
  };
  const saveEditedContent=(id,title,html)=>{
    const text=htmlToText(html);
    if(!text){toastFn('Nothing left — not saved');return}
    const words=countWords(text);
    patchArticle(id,Object.assign(title?{title}:{},{html,text,excerpt:text.slice(0,220),words,readMin:readMinutes(words)}));
    setSheet(null);toastFn('Content updated');
  };
  const buildAiCopy=(orig,result)=>{
    const paras=result.text.split(/\n{2,}/).map(p=>p.trim()).filter(Boolean);
    const title=(result.translation&&paras.length>1?paras.shift():orig.title+' — '+result.kind).replace(/^#+\s*/,'');
    const html=paras.map(p=>'<p>'+escapeHtml(p).replace(/\n/g,'<br/>')+'</p>').join('\n');
    const text=htmlToText(html);
    const words=countWords(text);
    return{id:uid(),url:orig.url,title,source:orig.source,author:orig.author,image:orig.image||'',html,text,excerpt:text.slice(0,220),words,readMin:readMinutes(words),isVideo:false,videoId:null,publishedAt:0,addedAt:Date.now(),liked:false,archived:false,folderId:orig.folderId||null,tags:[...new Set([...(orig.tags||[]),result.translation?'translated':result.transcript?'transcript':'rewritten'])],progress:0,opens:0,highlights:[],lang:result.langCode||LANG_CODES[result.lang]||''};
  };
  const saveAiCopy=(orig,result)=>{
    update(d=>({...d,articles:[buildAiCopy(orig,result),...d.articles]}));
    setAiOpen(null);toastFn('Saved as new article');
  };
  /* Whisper-on-GitHub transcripts finish minutes later — save them to the
     library automatically, wherever the user is in the app by then. */
  useTranscribePoller(S,j=>{
    if(j.articleId&&dataRef.current.articles.some(a=>a.id===j.articleId)){
      patchArticle(j.articleId,{transcript:j.text,transcriptSrc:'Whisper'+(j.model?' '+j.model:''),transcriptAt:Date.now(),transcriptTr:{}});
      if(!j.batch)toastFn('Transcript ready — open the video to read it'); // the newspaper's batch shows its own progress
      return;
    }
    update(d=>{
      const orig=d.articles.find(a=>a.id===j.articleId)||{url:'https://www.youtube.com/watch?v='+j.vid,title:j.title||'YouTube video',source:'youtube.com',author:'',image:'https://i.ytimg.com/vi/'+j.vid+'/hqdefault.jpg',tags:[],folderId:null};
      return{...d,articles:[buildAiCopy(orig,{kind:'Transcript',text:j.text,transcript:true,langCode:j.language||''}),...d.articles]};
    });
    toastFn('Transcript ready — saved to your library');
  },toastFn);
  const saveAiNote=(orig,kind,text)=>{
    patchArticle(orig.id,a=>({highlights:[...a.highlights,{id:uid(),text:'✦ AI '+kind,note:text.slice(0,6000),createdAt:Date.now()}]}));
    toastFn('Saved to Notes');
  };

  /* ---------- highlights ---------- */
  const addHighlight=(text,withNote,extra)=>{
    if(!readingId)return;
    const hl={id:uid(),text:String(text).replace(/\s+/g,' ').trim(),note:'',createdAt:Date.now(),...(extra||{})};
    if(!hl.text)return;
    patchArticle(readingId,a=>({highlights:[...a.highlights,hl]}));
    if(withNote)setSheet({type:'highlight',aid:readingId,hid:hl.id});
    else toastFn('Highlighted');
  };

  /* ---------- folders ---------- */
  const saveFolder=(name,existing,afterMoveIds)=>{
    if(existing){update(d=>({...d,folders:d.folders.map(f=>f.id===existing.id?{...f,name}:f)}));setSheet(null);toastFn('Folder renamed')}
    else{
      const nf={id:uid(),name,createdAt:Date.now()};
      update(d=>({...d,folders:[...d.folders,nf],articles:afterMoveIds&&afterMoveIds.length?d.articles.map(a=>afterMoveIds.includes(a.id)?{...a,folderId:nf.id,archived:false}:a):d.articles}));
      setSheet(null);setSelecting(null);
      toastFn(afterMoveIds&&afterMoveIds.length?'Moved to '+name:'Folder created');
    }
  };
  const deleteFolder=f=>{
    update(d=>({...d,folders:d.folders.filter(x=>x.id!==f.id),articles:d.articles.map(a=>a.folderId===f.id?{...a,folderId:null}:a)}));
    if(scope.type==='folder'&&scope.id===f.id)setScope({type:'home'});
    setSheet(null);toastFn('Folder deleted — its articles moved to Home');
  };
  const moveArticles=(ids,folderId)=>{
    update(d=>({...d,articles:d.articles.map(a=>ids.includes(a.id)?{...a,folderId,archived:false}:a)}));
    setSheet(null);setSelecting(null);
    const f=dataRef.current.folders.find(f=>f.id===folderId);
    toastFn('Moved to '+(f?f.name:'Home'));
  };

  /* ---------- bulk selection ---------- */
  const toggleSelect=id=>setSelecting(s=>s?{...s,ids:s.ids.includes(id)?s.ids.filter(x=>x!==id):[...s.ids,id]}:s);
  const bulk=kind=>{
    const ids=selecting?selecting.ids:[];if(!ids.length)return;
    if(kind==='like'){const allLiked=ids.every(id=>{const a=byId(id);return a&&a.liked});update(d=>({...d,articles:d.articles.map(a=>ids.includes(a.id)?{...a,liked:!allLiked}:a)}));setSelecting(null);toastFn(allLiked?'Unliked':'Liked')}
    else if(kind==='archive'){const toArchive=scope.type!=='archive';update(d=>({...d,articles:d.articles.map(a=>ids.includes(a.id)?{...a,archived:toArchive}:a)}));setSelecting(null);toastFn(toArchive?'Archived':'Moved to Home')}
    else if(kind==='move')setSheet({type:'move',ids});
    else if(kind==='delete')setSheet({type:'confirm',kind:'delete',ids});
  };

  /* ---------- data management ---------- */
  /* one file with everything: library, routine, notes, transcripts, settings, per-device data, photos, videos and books */
  const exportBackup=async()=>{
    toastFn('Preparing your backup…');
    let out;try{out=await fullBackupBlob(dataRef.current)}catch(e){toastFn('Backup failed: '+((e&&e.message)||e));return}
    const name='instapaper-backup-'+new Date().toISOString().slice(0,10)+'.json';
    const file=typeof File==='function'?new File([out.blob],name,{type:'application/json'}):null;
    /* iPhone: the share sheet saves straight to Files / iCloud Drive; elsewhere a normal download */
    let shared=false;
    if(file&&navigator.canShare&&navigator.canShare({files:[file]})&&/iPhone|iPad|Android/i.test(navigator.userAgent)){
      try{await navigator.share({files:[file],title:name});shared=true}catch(e){if(e&&e.name==='AbortError'){toastFn('Backup not saved');return}}
    }
    if(!shared){const url=URL.createObjectURL(out.blob);const aEl=document.createElement('a');aEl.href=url;aEl.download=name;aEl.click();setTimeout(()=>URL.revokeObjectURL(url),4000)}
    update(d=>({...d,settings:{...d.settings,lastBackupAt:Date.now(),backupSnoozeUntil:0}}));
    const mb=out.blob.size/1048576;const c=out.counts||{};
    toastFn('Backup saved · '+(mb>=1?mb.toFixed(1)+' MB':Math.max(1,Math.round(out.blob.size/1024))+' KB')+(c.media?' · '+c.media+' photos/videos':'')+(c.books?' · '+c.books+' books':''));
  };
  const snoozeBackup=()=>update(d=>({...d,settings:{...d.settings,backupSnoozeUntil:Date.now()+(d.settings.backupEvery||7)*86400000}}));
  const importBackup=async file=>{
    try{
      const d=JSON.parse(await file.text());
      if(!d||!Array.isArray(d.articles))throw new Error('bad file');
      if(d.settings&&typeof d.settings==='object'&&!d.settings.skin)d.settings.skin='classic'; // a backup from before interfaces keeps its look
      d.settings=Object.assign({},DEFAULT_SETTINGS,d.settings||{});
  if(DEAD_MODELS.includes(d.settings.aiModel))d.settings.aiModel=DEFAULT_SETTINGS.aiModel;
      d.folders=Array.isArray(d.folders)?d.folders:[];
      d.articles.forEach(a=>{a.tags=Array.isArray(a.tags)?a.tags:[];a.highlights=Array.isArray(a.highlights)?a.highlights:[]});
      d.sites=Array.isArray(d.sites)?d.sites:[];
      d.siteFolders=Array.isArray(d.siteFolders)?d.siteFolders:[];
      d.feeds=Array.isArray(d.feeds)?d.feeds:[];
      d.vault=d.vault&&d.vault.ct?d.vault:null;
      d.seeded=true;
      /* a full backup also brings back per-device data, photos, videos and books */
      const extra=d._extra;delete d._extra;let rx=null;
      if(extra){try{rx=await restoreBackupExtra(extra)}catch(e){}}
      update(()=>d);setScope({type:'home'});
      toastFn('Backup restored — '+d.articles.length+' articles'+(rx&&rx.rows?', '+rx.rows+' photos, videos & books':'')+(rx?'. Reopen the app to finish.':''));
    }catch(e){toastFn('That file doesn\'t look like a backup')}
  };
  const eraseAll=()=>{
    try{localStorage.removeItem(STORE_KEY)}catch(e){}
    update(()=>({settings:Object.assign({},DEFAULT_SETTINGS),articles:[makeSeed()],folders:[],seeded:true}));
    setScope({type:'home'});setSheet(null);setSettingsOpen(false);toastFn('Everything erased');
  };

  /* ---------- derived list ---------- */
  // defer the query so filtering a large library never blocks typing
  const dq=useDeferredValue(query);
  const q=dq.trim().toLowerCase();
  const list=useMemo(()=>{
    let arr;
    if(q){
      const sc=searchScope;
      const hay=a=>sc==='title'?(a.title||'')
        :sc==='source'?((a.source||'')+' '+(a.author||''))
        :sc==='tags'?(a.tags||[]).join(' ')
        :((a.title||'')+' '+(a.author||'')+' '+(a.source||'')+' '+(a.tags||[]).join(' ')+' '+(a.text||''));
      arr=data.articles.filter(a=>!a.routineOnly&&hay(a).toLowerCase().includes(q));
    }
    else{
      arr=data.articles.filter(a=>inScope(a,scope));
      // Type and read-status are independent filters.
      if(S.typeFilter==='article')arr=arr.filter(a=>!a.isVideo&&!a.isPost);
      else if(S.typeFilter==='video')arr=arr.filter(a=>a.isVideo);
      else if(S.typeFilter==='post')arr=arr.filter(a=>a.isPost);
      if(S.readFilter==='unread')arr=arr.filter(a=>(a.progress||0)<0.97);
      else if(S.readFilter==='read')arr=arr.filter(a=>(a.progress||0)>=0.97);
      // reading-length band by estimated minutes
      if(S.lenFilter==='short')arr=arr.filter(a=>(a.readMin||0)>0&&(a.readMin||0)<5);
      else if(S.lenFilter==='medium')arr=arr.filter(a=>(a.readMin||0)>=5&&(a.readMin||0)<=15);
      else if(S.lenFilter==='long')arr=arr.filter(a=>(a.readMin||0)>15);
      // single-publisher filter
      if(S.srcFilter)arr=arr.filter(a=>(a.source||'').trim().toLowerCase()===S.srcFilter);
    }
    arr=sortArticles(arr,S.sort);
    if(!q)arr=[...arr.filter(a=>a.pinned),...arr.filter(a=>!a.pinned)]; // pinned float to the top
    return arr;
  },[data,scope,q,searchScope,S.sort,S.typeFilter,S.readFilter,S.lenFilter,S.srcFilter]);
  const unreadCount=useMemo(()=>data.articles.filter(a=>inScope(a,scope)&&(a.progress||0)<0.97).length,[data.articles,scope]);
  // publishers present in the library, for the source filter picker
  const libData=useMemo(()=>({...data,articles:data.articles.filter(a=>!a.routineOnly)}),[data]);
  const libSources=useMemo(()=>{const m=new Map();libData.articles.forEach(a=>{const name=(a.source||'').trim();if(!name)return;const k=name.toLowerCase();const e=m.get(k);if(e)e.count++;else m.set(k,{key:k,name,count:1})});return[...m.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name))},[data.articles]);
  const snippetFor=a=>{
    if(!q||!a.text)return null;
    const i=a.text.toLowerCase().indexOf(q);
    if(i<0)return null;
    const s=Math.max(0,i-60),e=Math.min(a.text.length,i+q.length+90);
    return [(s>0?'…':'')+a.text.slice(s,i),h('span',{key:'m',style:{fontWeight:700,color:T.fg}},a.text.slice(i,i+q.length)),a.text.slice(i+q.length,e)+(e<a.text.length?'…':'')];
  };

  const reading=readingId?data.articles.find(a=>a.id===readingId):null;
  /* "Read More" under an article: more posts from the same blog, then the same source, then what's waiting in Home */
  const readMore=useMemo(()=>{
    if(!reading||reading.isVideo)return[];
    const out=[];const seen=new Set([reading.url]);
    const push=x=>{if(!x.url||seen.has(x.url)||out.length>=6)return;seen.add(x.url);out.push(x)};
    const dom=domainOf(reading.url);
    const f=(data.feeds||[]).find(x=>x.feedUrl&&(x.name===reading.source||(x.site&&domainOf(x.site)===dom)));
    const bf=f&&(data.blogFeeds||{})[f.id];
    if(bf&&bf.entries)bf.entries.slice().sort((p,q)=>(q.publishedMs||0)-(p.publishedMs||0)).forEach(e=>push({kind:'blog',url:e.url,title:e.title,image:e.thumb||'',label:f.name,date:e.publishedMs}));
    const lib=x=>({kind:'lib',id:x.id,url:x.url,title:x.title,image:x.image||(x.videoId?'https://i.ytimg.com/vi/'+x.videoId+'/mqdefault.jpg':''),label:x.source||domainOf(x.url),date:x.addedAt});
    data.articles.filter(x=>x.id!==reading.id&&!x.archived&&!x.routineOnly&&x.source&&x.source===reading.source).forEach(x=>push(lib(x)));
    data.articles.filter(x=>x.id!==reading.id&&!x.archived&&!x.routineOnly&&(x.progress||0)<0.97).sort((p,q)=>(q.addedAt||0)-(p.addedAt||0)).forEach(x=>push(lib(x)));
    return out;
  },[reading&&reading.id,data.articles,data.blogFeeds,data.feeds]);
  const speedA=speedId?data.articles.find(a=>a.id===speedId):null;
  const allTags=useMemo(()=>{const s=new Set();libData.articles.forEach(a=>a.tags.forEach(t=>s.add(t)));return[...s].sort()},[data.articles]);
  const isArticleScope=!['dash','news','notes','tags','photos','brief','headlines','blogs','threads','turn','insights'].includes(scope.type);
  /* Settings → storage line: what this app uses on the device, and how much more it may use */
  const [storeEst,setStoreEst]=useState(null);
  useEffect(()=>{if(!settingsOpen)return;let alive=true;
    try{navigator.storage.estimate().then(e=>{if(alive&&e)setStoreEst({usage:e.usage||0,quota:e.quota||0})},()=>{})}catch(e){}
    return()=>{alive=false}},[settingsOpen,data.articles.length]);
  const usageKB=storeEst?storeEst.usage/1024:0;
  /* is an automatic backup reminder due? (data exists, reminders on, not snoozed) */
  const backupNever=!S.lastBackupAt;
  const backupDue=useMemo(()=>{
    const every=S.backupEvery||0;
    if(!every)return false;
    if(!data.articles.some(a=>a.id!=='welcome'))return false; // nothing worth backing up yet
    const now=Date.now();
    if(now<(S.backupSnoozeUntil||0))return false;
    return backupNever||now-S.lastBackupAt>=every*86400000;
  },[data.articles,S.backupEvery,S.lastBackupAt,S.backupSnoozeUntil,backupNever]);

  const readerAction=k=>doAction(readingId,k);
  readerAction.update=update;
  const [rtView,setRtView]=useState(()=>{try{return localStorage.getItem('insta_routine_view')||'today'}catch(e){return'today'}}); // My Routine: 'today' | 'manage'
  /* My Routine (deck, phones) keeps this bar; its ⛶ and scrolling down tuck it away (rtBarsHidden). The older layout and wide screens
     still go full screen without it */
  const [rtBarsHidden,setRtBarsHidden]=useState(false);
  const deckBar=!!S.feedDeckMode&&typeof window!=='undefined'&&window.innerWidth<760;
  const showTabs=!selecting&&!readingId&&!bookId&&scope.type!=='turn'&&!(scope.type==='brief'&&!deckBar&&(rtView==='today'||deckPeekOn));

  /* ---------- header ---------- */
  const headerBtn=(icon,onClick)=>h('button',{onClick,className:'act90 trt',style:Object.assign({},iconBtnS,{color:T.fg})},icon);
  // Tapping the wordmark returns Home and scrolls the list back to the top.
  /* a video saved while the app is open gets one question: which tag (topic)? It becomes a tab on Home. */
  const appStartRef=useRef(Date.now());
  const [tagAsk,setTagAsk]=useState(null);
  useEffect(()=>{
    if(tagAsk)return;
    const v=data.articles.find(a=>a.isVideo&&!a.routineOnly&&!a.isEdition&&!a.tagAsked&&!(a.tags||[]).length&&(a.addedAt||0)>=appStartRef.current);
    if(v)setTagAsk(v.id);
  },[data.articles,tagAsk]);
  /* labels (tags): rename moves every item over; delete takes the label off items (the items stay) */
  const saveLabel=(old,name,meta)=>update(d=>{
    const L=d.labels||{},m={...(L.meta||{})};if(old&&old!==name)delete m[old];m[name]={...(m[name]||{}),...meta};
    const order=(L.order||[]).map(x=>x===old?name:x);if(!order.includes(name))order.push(name);
    return{...d,labels:{...L,meta:m,order:[...new Set(order)]},articles:old&&old!==name?d.articles.map(a=>(a.tags||[]).includes(old)?{...a,tags:[...new Set(a.tags.map(t=>t===old?name:t))]}:a):d.articles}});
  const deleteLabel=name=>{update(d=>{const L=d.labels||{},m={...(L.meta||{})};delete m[name];
    return{...d,labels:{...L,meta:m,order:(L.order||[]).filter(x=>x!==name)},articles:d.articles.map(a=>(a.tags||[]).includes(name)?{...a,tags:a.tags.filter(t=>t!==name)}:a)}});toastFn('Label deleted')};
  const closeTagAsk=tag=>{const id=tagAsk;setTagAsk(null);if(!id)return;
    update(d=>({...d,articles:d.articles.map(a=>a.id===id?{...a,tagAsked:true,tags:tag?[...new Set((a.tags||[]).concat([tag]))]:(a.tags||[])}:a)}));
    if(tag)toastFn('Tagged '+tag+' · it’s under that tab on Home')};
  const [homeFilters,setHomeFiltersS]=useState(()=>{try{return localStorage.getItem('insta_home_filters')==='1'}catch(e){return false}});
  const setHomeFilters=v=>{vibrate(6);setHomeFiltersS(v);try{localStorage.setItem('insta_home_filters',v?'1':'0')}catch(e){}};
  useEffect(()=>{const f=()=>setSheet({type:'plus'});window.addEventListener('insta-add',f);return()=>window.removeEventListener('insta-add',f)},[]);
  const goHome=()=>{
    setQuery('');
    setScope({type:'dash'});
    const el=listScrollRef.current;
    if(el)el.scrollTo({top:0,behavior:'smooth'});
    requestAnimationFrame(()=>{const e2=listScrollRef.current;if(e2)e2.scrollTop=0});
  };
  /* Home keeps your routine's posts fresh too. The Trending, Up next and Favorites widgets read them, but the
     refresh used to run only inside My Routine, so Home showed old posts ("nothing trending", missing uploads,
     stale views) until you opened it. Your feed server's copy (the GitHub job, every ~10 min) is one small
     request; a source is only replaced by a newer copy. */
  useEffect(()=>{
    if(scope.type!=='dash')return;
    let alive=true;
    const pull=async()=>{
      if(document.hidden)return;
      let snap=null;try{snap=await fetchFeedsSnapshot(false)}catch(e){}
      if(!alive||!snap||!snap.feeds)return;
      update(d=>{
        const b=d.brief||{};const feeds={...(b.feeds||{})};let n=0;
        (b.items||[]).forEach(it=>{let sp=null;try{sp=feedSpec(it)}catch(e){}if(!sp)return;
          const e=snap.feeds[sp.key||sp.url];if(!e||!e.body)return;
          const at=e.at||snap.at||0,have=feeds[it.id];if(have&&(have.fetchedAt||0)>=at)return;
          let es=null;try{es=sp.parse(e.body)}catch(x){}
          if(es&&es.length){feeds[it.id]={fetchedAt:at,entries:es};n++}});
        return n?{...d,brief:{...b,feeds}}:d;
      });
    };
    pull();
    const iv=setInterval(pull,5*60000);
    const vis=()=>{if(!document.hidden)pull()};document.addEventListener('visibilitychange',vis);
    return()=>{alive=false;clearInterval(iv);document.removeEventListener('visibilitychange',vis)};
  },[scope.type]);
  let header;
  if(selecting){
    header=h('div',{style:{display:'flex',alignItems:'center',padding:'6px 8px 6px 4px',flexShrink:0}},
      h('button',{onClick:()=>setSelecting(null),style:{padding:'10px 14px',color:T.accent,fontSize:15.5,fontWeight:500}},'Cancel'),
      h('div',{style:{flex:1,textAlign:'center',fontSize:16,fontWeight:600}},
        selecting.mode==='playlist'?'Playlist · '+selecting.ids.length:selecting.ids.length+' selected'),
      h('div',{style:{width:70}}));
  }else{
    /* one slim bar (☰ · title · ✦ · settings) that slides away while you scroll down */
    const folderName=scope.type==='folder'?((data.folders||[]).find(f=>f.id===scope.id)||{}).name:'';
    const pageTitle=scope.type==='tag'?'#'+scope.id:folderName||({dash:'Home',news:'Newspaper',home:'Library',insights:'Insights',brief:'My Routine',blogs:'Blogs',headlines:'Headlines',photos:'Photos',liked:'Liked',archive:'Archive',notes:'Notes',threads:'Threads',tags:'Tags',videos:'Videos',search:'Search'}[scope.type]||'Evolve');
    const searching=isArticleScope&&(searchOpenH||!!query);
    const closeSearch=()=>{setSearchOpenH(false);setQuery('');setSearchScope('all');try{document.activeElement&&document.activeElement.blur()}catch(e){}if(scope.type==='search')setScope({type:'home'})};
    header=h('div',{style:{flexShrink:0,overflow:'hidden',height:44,background:T.bgIn,position:'relative',zIndex:3}},
      searching?h('div',{className:'fdin',style:{display:'flex',alignItems:'center',gap:8,padding:'4px 10px 4px 12px',height:44}},
        h('div',{style:{flex:1,display:'flex',alignItems:'center',gap:8,background:T.search,borderRadius:skR(11),padding:'8px 11px',minWidth:0}},
          h('span',{style:{color:T.sub,display:'flex'}},Icons.search(16)),
          h('input',{ref:searchRef,autoFocus:true,value:query,onChange:e=>setQuery(e.target.value),placeholder:'Search everything you’ve saved',enterKeyHint:'search',
            style:{flex:1,border:'none',background:'transparent',color:T.fg,fontSize:16,minWidth:0}}),
          query?h('button',{onClick:()=>{setQuery('');setSearchScope('all');try{searchRef.current&&searchRef.current.focus()}catch(e){}},'aria-label':'Clear',className:'act90',style:{color:T.sub,display:'flex',padding:2}},Icons.x(15)):null),
        h('button',{onClick:closeSearch,style:{color:T.accent,fontSize:15.5,fontWeight:500,padding:'6px 2px',flexShrink:0}},'Cancel')):
      h('div',{style:{display:'flex',alignItems:'center',gap:2,padding:'0 8px 0 4px',height:44}},
        headerBtn(scope.type==='tag'?Icons.back(23):Icons.menu(23),()=>scope.type==='tag'?setScope({type:'tags'}):setSidebar(true)),
        window.innerWidth<350&&scope.type!=='dash'?null:h('button',{onClick:()=>{vibrate(6);goHome()},'aria-label':'Evolve · Home',title:'Home',className:'act90',
          style:{width:30,height:30,padding:0,marginRight:6,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:'transparent'}},
          h('img',{src:'logo-mark.svg',alt:'',width:26,height:26,style:{display:'block',width:26,height:26,filter:'drop-shadow(0 1px 3px rgba(20,160,110,.35))'}})),
        scope.type==='dash'?h('button',{onClick:goHome,'aria-label':'Home · scroll to top',style:{minWidth:0,padding:'0 2px',margin:0,fontFamily:WORDMARK,fontSize:23,fontWeight:700,letterSpacing:'-.01em',lineHeight:1,color:T.fg,textAlign:'left',whiteSpace:'nowrap'}},'Evolve')
          :h('button',{onClick:()=>{const el=listScrollRef.current;if(el)el.scrollTo({top:0,behavior:'smooth'})},'aria-label':'Scroll to top',style:{minWidth:0,padding:'0 2px',margin:0,fontSize:20,fontWeight:800,letterSpacing:'-.022em',lineHeight:1,color:T.fg,textAlign:'left',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}},pageTitle),
        h('div',{style:{flex:1}}),
        isArticleScope?headerBtn(Icons.search(21),()=>setSearchOpenH(true)):null,
        headerBtn(Icons.ai(22),()=>setAiOpen({})),
        h('button',{onClick:()=>{vibrate(8);setSheet({type:'plus'})},'aria-label':'Add','aria-haspopup':'menu',title:'Add',className:'act90',style:{width:34,height:34,borderRadius:skR(17),marginLeft:2,marginRight:6,background:T.navPlus||T.card,color:T.navPlusFg||T.fg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},Icons.plus(20)),
        h('button',{onClick:()=>setSettingsOpen(true),'aria-label':'Settings',className:'act90',style:{width:34,height:34,borderRadius:skR(17),marginLeft:2,marginRight:4,background:T.card,color:T.fg,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}},Icons.gear(18)),
        EMBEDDED?headerBtn(Icons.back(23),exitToHost):null));
  }

  /* ---------- main area ---------- */
  let body;
  if(scope.type==='notes')body=h(NotesList,{T,articles:data.articles,onOpenArticle:openArticle,onOpenHighlight:(aid,hid)=>setSheet({type:'highlight',aid,hid})});
  else if(scope.type==='photos')body=h(PhotosView,{T,S,media:media.filter(m=>!m.threadId),albums,onPick:pickFiles,onPickToAlbum:(albumId,accept,capture)=>{pendingAlbumRef.current=albumId;pickFiles(accept,capture)},onUpdate:updateMedia,onDelete:deleteMedia,onAddAlbum:addAlbum,onRenameAlbum:renameAlbum,onDeleteAlbum:deleteAlbum,toastFn});
  else if(scope.type==='brief')body=h(BriefView,{T,S,brief:data.brief,onView:setRtView,onBars:deckBar?setRtBarsHidden:null,onHome:goHome,onRoutineSettings:()=>{setSettingsPage0('routine');setSettingsOpen(true)},
    onBrief:b=>update(d=>({...d,brief:typeof b==='function'?b(d.brief):b})),toastFn,
    onSetting:patch=>update(d=>({...d,settings:{...d.settings,...patch}})),
    onAskClaude:()=>setAiOpen({routine:true}),
    isSaved:isEntrySaved,onSaveEntry:saveRoutineEntry,
    onVideoTool,txOf:txOfEntry,paperTx,onDeckPeek:setDeckPeekOn,onOpenReader:openRoutineReader,readerFor:rtReaderOn?rtReader.url:'',paperToday,onOpenPaper:id=>setPaperOpen(id),overlayOpen:!!(edition||vidTool||aiOpen||readingId||paperBuild||paperOpen),browserOpen:!!browserO,onMakePaper:posts=>setPaperBuild(posts)});
  else if(scope.type==='headlines')body=h(DailyBrief,{T,regionId:'IN',showRegion:false,
    headlinesCategories:S.headlinesCategories||null,headlinesSources:S.headlinesSources||null,
    starred:S.briefStarred||[],muted:S.briefMuted||[],
    onConfig:patch=>update(d=>({...d,settings:{...d.settings,...patch}})),onOpenItem:addBriefItem,
    onOpenUrl:url=>setBrowserO({url})});
  else if(scope.type==='blogs')body=h(BlogsView,{T,S,feeds:data.feeds||[],groups:data.blogGroups||[],
    blogFeeds:data.blogFeeds||{},seen:data.blogSeen||{},
    onFeeds:fn=>update(d=>({...d,feeds:fn(d.feeds||[])})),
    onGroups:fn=>update(d=>({...d,blogGroups:fn(d.blogGroups||[])})),
    onBlogFeeds:fn=>update(d=>({...d,blogFeeds:fn(d.blogFeeds||{})})),
    onSeen:fn=>update(d=>({...d,blogSeen:fn(d.blogSeen||{})})),
    onOpenItem:addBriefItem,onBrowse:u=>setBrowserO({url:u}),toastFn});
  else if(scope.type==='threads')body=h(ThreadsView,{T,S,threads:data.threads||[],threadFeeds:data.threadFeeds||{},seen:data.threadSeen||{},
    media,articles:data.articles,
    onThreads:fn=>update(d=>({...d,threads:fn(d.threads||[])})),
    onThreadFeeds:fn=>update(d=>({...d,threadFeeds:fn(d.threadFeeds||{})})),
    onSeen:fn=>update(d=>({...d,threadSeen:fn(d.threadSeen||{})})),
    addThreadImage,removeThreadMedia,
    onOpenItem:addBriefItem,onOpenArticle:openArticle,onBrowse:u=>setBrowserO({url:u}),toastFn});
  else if(scope.type==='tags')body=h(TagsList,{T,articles:data.articles,onPick:t=>setScope({type:'tag',id:t})});
  else if(scope.type==='turn')body=null; // TURN renders as a full-screen overlay below
  else if(scope.type==='videos'&&!q&&list.length){
    body=h(MyRoutine,{T,videos:list,
      onOpen:openArticle,
      onLongPress:id=>setSheet({type:'article',id}),
      onMarkDone:(id,progress)=>{patchArticle(id,{progress});toastFn(progress>=0.97?'Marked as watched':'Marked as unwatched')},
      onSwipeLeft:v=>{patchArticle(v.id,{archived:true});toastFn('Archived')},
      onSwipeRight:v=>{patchArticle(v.id,x=>({liked:!x.liked}));toastFn(v.liked?'Unliked':'Liked')},
      selectState:selecting,onToggleSelect:toggleSelect});
  }else if(scope.type==='archive'&&!q&&list.length){
    body=h(GroupedArchive,{T,articles:list,
      onOpen:openArticle,
      onLongPress:id=>setSheet({type:'article',id}),
      onSwipeLeft:v=>{patchArticle(v.id,{archived:false});toastFn('Moved to Home')},
      onSwipeRight:v=>{patchArticle(v.id,x=>({liked:!x.liked}));toastFn(v.liked?'Unliked':'Liked')},
      selectState:selecting,onToggleSelect:toggleSelect});
  }else if(!list.length){
    const[et,es]=q?['No results','Nothing matches "'+query.trim()+'" in your articles — full-text search covers everything you\'ve saved.']:(EMPTY_STATES[scope.type]||EMPTY_STATES.home);
    body=h(EmptyState,{T,icon:q?Icons.search(40):Icons.archive(40),title:et,sub:es});
  }else{
    body=h('div',null,
      q?h('div',{style:{padding:'10px 16px 4px',fontSize:11.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},list.length+' result'+(list.length===1?'':'s')+' · '+({all:'searching everything',title:'in titles',source:'in sources',tags:'in tags'}[searchScope]||'searching everything')):null,
      (()=>{const row=a=>h(ArticleRow,{key:a.id,a,T,scopeType:scope.type,
        onOpen:()=>openArticle(a.id),
        onLongPress:()=>setSheet({type:'article',id:a.id}),
        onSwipeLeft:()=>{const now=scope.type!=='archive';patchArticle(a.id,{archived:now});toastFn(now?'Archived':'Moved to Home')},
        onSwipeRight:()=>{patchArticle(a.id,x=>({liked:!x.liked}));toastFn(a.liked?'Unliked':'Liked')},
        selecting:!!selecting,
        selected:selecting?selecting.ids.includes(a.id):false,
        disabledSelect:selecting&&selecting.mode==='playlist'&&(a.isVideo||!a.text),
        onToggleSelect:()=>toggleSelect(a.id),
        snippet:snippetFor(a)});
        /* Home: split into This week · Last week · Earlier this month · Last month · each month */
        return false&&scope.type==='home'&&!q&&(!S.sort||S.sort==='newest'||S.sort==='oldest')&&window.InstaStats
          ?h(window.InstaStats.TimeGroups,{T,list,row,closed:hgClosed,setClosed:setHgClosed}):list.map(row);})());
  }
  /* premium Home: insights above the library (week / month comparisons) */
  /* Home: the filter chips fold into one button in the date row; open, they sit above it. Remembered. */
  const homeDash=scope.type==='home'&&!q&&!selecting&&!!window.InstaStats;
  const DS=DEFAULT_SETTINGS; // only what differs from the defaults counts as "on"
  const nFilters=((S.typeFilter||DS.typeFilter)!==DS.typeFilter?1:0)+(S.lenFilter?1:0)+(S.srcFilter?1:0)+((S.readFilter||DS.readFilter)!==DS.readFilter?1:0)+((S.sort||DS.sort)!==DS.sort?1:0);
  const homeFilterBtn=h('button',{onClick:()=>setHomeFilters(!homeFilters),className:'act90','aria-label':homeFilters?'Hide filters':'Show filters'+(nFilters?' ('+nFilters+' on)':''),'aria-expanded':homeFilters,
    style:{position:'relative',flexShrink:0,width:36,height:36,borderRadius:skR(18),display:'flex',alignItems:'center',justifyContent:'center',background:homeFilters?T.fg:T.card,color:homeFilters?T.bg:T.fg,transition:'background 220ms ease,color 220ms ease,transform 380ms var(--spring)',transform:homeFilters?'rotate(90deg)':'none'}},
    homeFilters?Icons.x(16):Icons.filter(16),
    !homeFilters&&nFilters?h('span',{style:{position:'absolute',top:-3,right:-3,minWidth:16,height:16,padding:'0 4px',borderRadius:skR(8),background:T.accent,color:T.onAccent,fontSize:10,fontWeight:800,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid '+T.bg}},nFilters):null);
    /* the Trending widget: My Routine's trending posts as slides; See all opens My Routine › Favorites › Trending */
  /* Home: the greeting, then your widgets (home-widgets.js). Library (scope home) is the reading list it used to be */
  if(scope.type==='dash'){const HMX=window.InstaHome,HW=window.InstaHomeWidgets;
    const openRoutine=o=>{o=o||{};try{sessionStorage.setItem('insta_fd_back','1');localStorage.setItem('insta_fd_fav',o.fav?'1':'0');localStorage.setItem('insta_rt_fav',o.fav?'1':'0');
      if(o.tab){localStorage.setItem('insta_fd_favtab',o.tab);localStorage.setItem('insta_rt_favtab',o.tab)}if(o.col)localStorage.setItem('insta_fd_col',o.col)}catch(e){}setScope({type:'brief'})};
    const openPost=p=>{const u=p.e.url;update(d=>({...d,brief:{...d.brief,seen:{...((d.brief&&d.brief.seen)||{}),[u]:Date.now()}}}));
      if(window.instaOpenInApp)window.instaOpenInApp(u);else window.open(u,'_blank','noopener')};
    /* posts play in My Routine's own player (YouTube, Instagram reels and posts…), from the one tapped, through the widget's list */
    const watch=(list,i,o)=>{if(window.InstaRoutine&&window.InstaRoutine.ReelsHost&&list&&list.length){setHomeChan(null);setHomeReels({list,i:Math.max(0,i||0),play:!!(o&&o.play)})}else if(list&&list[i])openPost(list[i])};
    const ctx={S,data,brief:data.brief||{},toast:toastFn,openArticle,openPost,openRoutine,watch,openChannel:it=>setHomeChan(it&&it.id),
      openUrl:url=>setBrowserO({url}),openScope:t=>{setQuery('');setScope({type:t})},
      addUrl:url=>{toastFn('Saving…');addByUrl(url).catch(()=>toastFn('Could not save that link'))},
      /* Front Page's bookmark, tapped again: out of the Library, unless you highlighted something in it */
      unsaveUrl:url=>{const v=ytIdOf(url);const a=data.articles.find(x=>!x.routineOnly&&(x.url===url||(v&&x.videoId===v)));if(!a)return;
        if((a.highlights||[]).length||a.edRead||a.editions){toastFn('It has your highlights or an edition. Delete it from your Library.');return}
        update(d=>({...d,articles:d.articles.filter(x=>x.id!==a.id)}));toastFn('Removed from your Library')},
      openPaper:id=>setPaperOpen(id),openBook:id=>window.dispatchEvent(new CustomEvent('insta-book-open',{detail:{id}})),
      openBooks:()=>{showBooksShelf();setScope({type:'blogs'})},
      papers:(allPapers||[]).slice().sort((x,y)=>(y.at||0)-(x.at||0)),paperToday,
      trendProps:{onSave:p=>saveRoutineEntry(p.e,p.it.name),isSaved:isEntrySaved,onOpen:openPost,onSeeAll:()=>openRoutine({fav:true,tab:'trend'})}};
    const brief0=data.brief||{},RX=window.InstaRoutine;
    const setBrief=fn=>update(d=>({...d,brief:fn(d.brief||{})}));
    const chanIt=homeChan?(brief0.items||[]).find(x=>x.id===homeChan):null;
    /* Home is the widgets, top to bottom (no date, read ring or unread count above them) */
    body=h('div',{style:{paddingTop:8,paddingBottom:8}},
      HW?h(HW.HomeWidgets,{T,S,ctx,onSetting:patch=>update(d=>({...d,settings:{...d.settings,...patch}}))}):null,
      chanIt&&HW&&HW.ChannelSheet?h(HW.ChannelSheet,{T,it:chanIt,brief:brief0,onClose:()=>setHomeChan(null),onPlay:watch,
        onFav:it=>setBrief(b=>{const f=(b.favorites||[]).slice(),k=f.indexOf(it.id);if(k>=0)f.splice(k,1);else f.push(it.id);toastFn(k>=0?'Removed from Favorites':'Added to Favorites');return{...b,favorites:f}}),
        onRoutine:it=>{setHomeChan(null);openRoutine({col:it.groupId?'g:'+it.groupId:'all'})},
        onExternal:it=>{if(window.instaOpenInApp)window.instaOpenInApp(it.url);else window.open(it.url,'_blank','noopener')}}):null,
      homeReels&&RX&&RX.ReelsHost?h(RX.ReelsHost,{T,S,posts:homeReels.list,start:homeReels.i,play:homeReels.play,
        isDone:p=>!!(brief0.seen||{})[p.e.url],
        onDone:p=>setBrief(b=>({...b,seen:{...(b.seen||{}),[p.e.url]:Date.now()}})),
        isSaved:e=>!!isEntrySaved(e.url),onSave:p=>saveRoutineEntry(p.e,p.it.name),onOpen:p=>openPost(p),
        notesOf:url=>(brief0.notes||{})[url]||'',onNote:(url,t)=>setBrief(b=>{const n=Object.assign({},b.notes||{});if(t)n[url]=t;else delete n[url];return{...b,notes:n}}),
        toastFn,onClose:()=>setHomeReels(null)}):null)}
  else if(scope.type==='news')body=window.InstaNews?h(window.InstaNews.NewsScreen,{T,S,ctx:{toast:toastFn,openUrl:url=>setBrowserO({url}),
      addUrl:url=>{toastFn('Saving…');addByUrl(url).catch(()=>toastFn('Could not save that link'))}}}):h(EmptyState,{T,title:'Newspaper',sub:'Loading…'});
  else if(scope.type==='insights')body=window.InstaStats?h(window.InstaStats.HomeDashboard,{T,data:libData,alwaysOpen:true,onOpen:openArticle,onGo:t=>{setScope({type:t});setQuery('')}}):h(EmptyState,{T,title:'Insights',sub:'Loading…'});
  else if(homeDash&&window.InstaHome){
    /* Home by topic: All · a tab per tag · Editorial (insights live in the sidebar now) */
    const mkRow=a=>h(ArticleRow,{key:a.id,a,T,scopeType:'home',premium:true,
      onOpen:()=>openArticle(a.id),onLongPress:()=>setSheet({type:'article',id:a.id}),
      onSwipeLeft:()=>{patchArticle(a.id,{archived:true});toastFn('Archived')},
      onSwipeRight:()=>{patchArticle(a.id,x=>({liked:!x.liked}));toastFn(a.liked?'Unliked':'Liked')},
      selecting:false,selected:false,onToggleSelect:()=>toggleSelect(a.id),snippet:snippetFor(a)});
    const grouped=false; // Home is one list, newest first (no This week / Last week / Earlier this month)
    const renderRows=(items,flat)=>!items.length?h(EmptyState,{T,icon:Icons.archive(40),title:EMPTY_STATES.home[0],sub:EMPTY_STATES.home[1]})
      :h('div',{style:{padding:'0 0 8px'}},!flat&&grouped?h(window.InstaStats.TimeGroups,{T,list:items,row:mkRow,closed:hgClosed,setClosed:setHgClosed}):items.map(mkRow));
    const homeItems=data.articles.filter(a=>!a.routineOnly&&!a.isEdition&&inScope(a,{type:'home'}));
    const eds=window.InstaEdition?h(window.InstaEdition.EditionsShelf,{T,articles:data.articles,onOpen:id=>setEdition({id}),papers:allPapers,onOpenPaper:id=>setPaperOpen(id),onCombine:()=>setCombineO(true),M:EM}):null;
    body=h(window.InstaHome.HomeTopics,{T,list,homeItems,renderRows,labels:data.labels||null,
      onSaveLabel:saveLabel,onDeleteLabel:deleteLabel,onReorderLabels:order=>update(d=>({...d,labels:{...(d.labels||{}),order}})),editorial:eds,editorialCount:(allPapers||[]).length+data.articles.filter(a=>a.editions&&Object.keys(a.editions).length).length,filterBtn:homeFilterBtn,onOpen:openArticle,
      onTopicSearch:()=>{setSearchScope('tags');setSearchOpenH(true)}});
  }

  return h('div',{className:'appframe'},
    h('div',{style:{height:'100%',display:'flex',flexDirection:'column',background:T.bgFx,color:T.fg,fontFamily:UIF,overflow:'hidden',paddingTop:SAFE_T}},
      header,
      isArticleScope&&!selecting?h('div',{style:{padding:'0 16px 8px',flexShrink:0}},

        q?h('div',{className:'sx',style:{display:'flex',gap:6,overflowX:'auto',marginTop:8}},
          [['all','Everything'],['title','Title'],['source','Source'],['tags','Tags']].map(([v,l])=>{
            const on=searchScope===v;
            return h('button',{key:v,onClick:()=>setSearchScope(v),className:'act95 trc',
              style:{flexShrink:0,padding:'5px 11px',borderRadius:999,fontSize:12.5,fontWeight:on?600:500,whiteSpace:'nowrap',color:on?T.accent:T.sub,background:on?T.card:'transparent',border:'1px solid '+(on?T.accent:T.hair)}},l);
          })):null,
        (!q&&scope.type!=='archive'&&scope.type!=='search')?h('div',{className:'rt-fold',style:homeDash?{display:'grid',gridTemplateRows:homeFilters?'1fr':'0fr',opacity:homeFilters?1:0,
            transform:homeFilters?'none':'translateY(-6px)',transition:'grid-template-rows 420ms var(--spring),opacity 260ms ease,transform 420ms var(--spring)',pointerEvents:homeFilters?'auto':'none'}:null},
          h('div',{style:homeDash?{minHeight:0,overflow:homeFilters?'visible':'hidden'}:null},(()=>{const chip=on=>({display:'flex',alignItems:'center',gap:4,fontSize:12.5,fontWeight:600,color:on?T.accent:T.sub,background:on?T.card:'transparent',border:'1px solid '+(on?T.accent:T.hair),borderRadius:999,padding:'5px 9px',cursor:'pointer',whiteSpace:'nowrap'});
          const setS=patch=>update(d=>({...d,settings:{...d.settings,...patch}}));
          const mlabel=t=>h('div',{key:'lbl-'+t,style:{padding:'8px 15px 4px',fontSize:10.5,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:T.sub}},t);
          const mrow=(label,active,onClick)=>h('button',{key:label,onClick,className:'act98',
            style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,width:'100%',padding:'10px 15px',color:T.menuFg,fontSize:14,fontWeight:active?600:400,background:'transparent',textAlign:'left'}},
            h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label),active?h('span',{style:{display:'flex',color:T.accent,flexShrink:0}},Icons.check(16)):null);
          const LENGTHS=[['','Any length'],['short','Short · under 5m'],['medium','Medium · 5–15m'],['long','Long · 15m+']];
          const TYPES=[['all','All'],['article','Article'],['video','Video'],['post','Post']];
          const curType=(TYPES.find(t=>t[0]===S.typeFilter)||TYPES[0])[1];
          const SORT_SHORT={newest:'Newest',oldest:'Oldest',longest:'Longest',shortest:'Shortest',popular:'Popular',title:'Title A–Z'};
          const curSort=SORT_SHORT[S.sort]||(SORTS.find(s=>s[0]===S.sort)||SORTS[0])[1];
          /* fold / unfold every Home date group at once — shown only when the list is grouped */
          const showGroupFold=false&&scope.type==='home'&&(!S.sort||S.sort==='newest'||S.sort==='oldest')&&!!(window.InstaStats&&window.InstaStats.groupKeys)&&list.length>0;
          const groupKeys=showGroupFold?window.InstaStats.groupKeys(list):[];
          const allFolded=showGroupFold&&groupKeys.every(k=>hgClosed.has(k));
          return h('div',{style:{display:'flex',alignItems:'center',gap:6,marginTop:q?8:2,flexWrap:'nowrap'}},
            h('div',{style:{position:'relative',flexShrink:0}},
              h('button',{onClick:()=>{setSortMenu(false);setFilterMenu(v=>!v)},className:'act90',style:chip(S.typeFilter!=='all'||!!S.lenFilter||!!S.srcFilter)},Icons.filter(14),curType),
              filterMenu?h(Fragment,null,
                h('div',{onClick:()=>setFilterMenu(false),style:{position:'fixed',inset:0,zIndex:29}}),
                h('div',{className:'fdin sy',style:{position:'absolute',top:'calc(100% + 6px)',left:0,zIndex:30,background:T.menuFx||T.menuBg,...(window.InstaSkins?InstaSkins.frost(T):{}),border:'1px solid '+T.menuHair,borderRadius:skR(12),overflow:'hidden',minWidth:210,maxHeight:'62vh',overflowY:'auto',boxShadow:'0 12px 36px rgba(0,0,0,.45)'}},
                  mlabel('Type'),
                  TYPES.map(([v,l])=>mrow(l,v===S.typeFilter,()=>setS({typeFilter:v}))),
                  mlabel('Length'),
                  LENGTHS.map(([v,l])=>mrow(l,(S.lenFilter||'')===v,()=>setS({lenFilter:v}))),
                  libSources.length?mlabel('Source'):null,
                  libSources.length?mrow('All sources',!S.srcFilter,()=>setS({srcFilter:''})):null,
                  libSources.map(s=>mrow(s.name+'  ('+s.count+')',S.srcFilter===s.key,()=>setS({srcFilter:S.srcFilter===s.key?'':s.key}))),
                  (S.typeFilter!=='all'||S.lenFilter||S.srcFilter)?h('button',{key:'__reset',onClick:()=>{setS({typeFilter:'all',lenFilter:'',srcFilter:''});setFilterMenu(false)},className:'act98',style:{display:'flex',alignItems:'center',gap:8,width:'100%',padding:'11px 15px',color:T.accent,fontSize:13.5,fontWeight:600,borderTop:'1px solid '+T.menuHair,background:'transparent'}},'Reset filters'):null)):null),
            h('button',{onClick:()=>setS({readFilter:S.readFilter==='read'?'unread':'read'}),className:'act90',style:Object.assign({},chip(true),{flexShrink:0}),title:'Toggle read / unread'},S.readFilter==='read'?'Read':'Unread',
              S.readFilter!=='read'&&unreadCount>0?h('span',{style:{minWidth:17,height:17,padding:'0 5px',borderRadius:skR(9),background:T.accent,color:T.onAccent,fontSize:10.5,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center'}},unreadCount>99?'99+':String(unreadCount)):null),
            h('button',{onClick:()=>setSelecting({mode:'select',ids:[]}),className:'act90',style:Object.assign({},chip(false),{flexShrink:0}),title:'Select multiple'},Icons.checkCircle(14),'Select'),
            h('div',{style:{flex:1,minWidth:0}}),
            showGroupFold?h('button',{onClick:()=>setHgClosed(()=>window.InstaStats.hgSave(new Set(allFolded?[]:groupKeys))),className:'act90',
              'aria-label':allFolded?'Expand all groups':'Collapse all groups',title:allFolded?'Expand all':'Collapse all',
              style:Object.assign({},chip(false),{flexShrink:0,padding:'5px 7px'})},allFolded?Icons.expandAll(14):Icons.collapseAll(14)):null,
            h('div',{style:{position:'relative',flexShrink:0}},
              h('button',{onClick:()=>{setFilterMenu(false);setSortMenu(v=>!v)},className:'act90',style:chip(true),title:'Sort'},Icons.sort(14),curSort),
              sortMenu?h(Fragment,null,
                h('div',{onClick:()=>setSortMenu(false),style:{position:'fixed',inset:0,zIndex:29}}),
                h('div',{className:'fdin',style:{position:'absolute',top:'calc(100% + 6px)',right:0,zIndex:30,background:T.menuFx||T.menuBg,...(window.InstaSkins?InstaSkins.frost(T):{}),border:'1px solid '+T.menuHair,borderRadius:skR(12),overflow:'hidden',minWidth:180,boxShadow:'0 12px 36px rgba(0,0,0,.45)'}},
                  SORTS.map(([v,l])=>h('button',{key:v,onClick:()=>{setS({sort:v});setSortMenu(false)},className:'act98',
                    style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,width:'100%',padding:'11px 15px',color:T.menuFg,fontSize:14.5,fontWeight:v===S.sort?600:400,background:'transparent',textAlign:'left'}},
                    l,v===S.sort?h('span',{style:{display:'flex',color:T.accent}},Icons.check(16)):null)))):null));
        })())):null):null,
      backupDue&&!selecting?h(BackupBanner,{T,never:backupNever,onExport:exportBackup,onLater:snoozeBackup}):null,
      h('div',{ref:listScrollRef,className:'sy',style:{flex:1,overflowY:'auto',WebkitOverflowScrolling:'touch',paddingBottom:'calc('+((ttsUI?100:16)+(showTabs?NAV_LIFT:0))+'px + '+(showTabs?SAFE_B:'0px')+')'}},
        h('div',{key:scope.type+':'+(scope.id||''),className:'pgin'},h(Boundary,{name:scope.type,inline:true},body))),
      selecting?h('div',{style:{flexShrink:0,borderTop:'1px solid '+T.hair,background:T.bar,...(window.InstaSkins?InstaSkins.frost(T):{}),paddingBottom:SAFE_B}},
        selecting.mode==='playlist'
          ?h('button',{onClick:()=>{if(selecting.ids.length){const ids=selecting.ids;setSelecting(null);startTts(ids)}},disabled:!selecting.ids.length,className:'act98',style:{display:'flex',alignItems:'center',justifyContent:'center',gap:9,width:'calc(100% - 32px)',margin:'10px 16px',padding:'14px',borderRadius:skR(12),background:T.fg,color:T.bg,fontSize:15.5,fontWeight:600,opacity:selecting.ids.length?1:.4}},Icons.headphones(19),'Play '+(selecting.ids.length||'')+' article'+(selecting.ids.length===1?'':'s'))
          :h('div',{style:{display:'flex',justifyContent:'space-around',padding:'4px 0'}},
            h('button',{onClick:()=>bulk('like'),className:'act90',style:Object.assign({},iconBtnS,{color:T.fg,opacity:selecting.ids.length?1:.35})},Icons.heart(22)),
            h('button',{onClick:()=>bulk('archive'),className:'act90',style:Object.assign({},iconBtnS,{color:T.fg,opacity:selecting.ids.length?1:.35})},Icons.archive(22)),
            h('button',{onClick:()=>bulk('move'),className:'act90',style:Object.assign({},iconBtnS,{color:T.fg,opacity:selecting.ids.length?1:.35})},Icons.folder(22)),
            h('button',{onClick:()=>bulk('delete'),className:'act90',style:Object.assign({},iconBtnS,{color:T.danger,opacity:selecting.ids.length?1:.35})},Icons.trash(22)))):null
    ),

    scope.type==='turn'?h(TurnView,{turn:data.turn,
      onTurn:fn=>update(d=>({...d,turn:typeof fn==='function'?fn(d.turn):fn})),
      onExit:()=>setScope({type:'home'})}):null,

    socialO?h(Boundary,{name:'social feed',inline:true},h(SocialReader,{T,brief:data.brief,onClose:()=>setSocialO(false)})):null,
    scansO&&window.InstaOCR?h(window.InstaOCR.ScansHub,{T,S,articles:data.articles,folders:data.folders||[],toastFn,
      onClose:()=>setScansO(false),onOpen:id=>{setScansO(false);openArticle(id)},onUpdate:(id,p)=>patchArticle(id,p),
      onDelete:id=>setSheet({type:'confirm',kind:'delete',ids:[id]}),onNewScan:files=>setOcrO({files})}):null,
    ocrO&&window.InstaOCR?h(window.InstaOCR.OcrFlow,{T,S,folders:data.folders||[],initial:ocrO,toastFn,onSave:saveScan,
      onClose:id=>{setOcrO(null);if(id&&!scansO)setTimeout(()=>openArticle(id),60)}}):null,
    bookId&&window.InstaBooks?h(window.InstaBooks.BookReader,{key:bookId,T,S,bookId,toastFn,onClose:()=>setBookId(null)}):null,
    reading?h(Reader,{a:reading,T,S,patch:p=>patchArticle(reading.id,p),onAction:readerAction,toastFn,addHighlight,more:readMore,
      onOpenMore:m=>{if(m.kind==='lib')openArticle(m.id);else addBriefItem({title:m.title,url:m.url,source:m.label,publishedAt:m.date})},
      onHighlightTap:hid=>setSheet({type:'highlight',aid:reading.id,hid}),
      onRetry:()=>retryFetch(reading.id),findReq,stack:rtReaderOn?{z:61,top:52}:null}):null,

    !showTabs&&!selecting&&!reading&&scope.type!=='turn'&&scope.type!=='brief'?h('button',{onClick:()=>setSheet({type:'plus'}),className:'act90 trt',
      style:{position:'fixed',right:18,bottom:'calc('+((ttsUI?94:24)+(showTabs?62:0))+'px + '+SAFE_BF+')',width:56,height:56,borderRadius:'50%',background:T.fg,color:T.bg,display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 6px 22px rgba(0,0,0,.32)',zIndex:32}},Icons.plus(25)):null,

    showTabs?h(FloatingNav,{T,active:['news','dash','home','brief','blogs'].includes(scope.type)?scope.type:null,hidden:scope.type==='brief'&&deckBar&&rtBarsHidden,overVideo:false, /* the routine's tabs follow the app theme, so the bar does too */
      onTab:k=>{if(k==='dash'){goHome();return}if(k==='browse'){setBrowserO({url:''});return}
        if(scope.type===k){if(k==='news')window.dispatchEvent(new Event('insta-news-top'));else if(k==='brief')window.dispatchEvent(new Event('insta-routine-tab'));else listScrollRef.current&&listScrollRef.current.scrollTo({top:0,behavior:'smooth'});return}
        setScope({type:k});setQuery('');setSelecting(null)}}):null,
    sidebar?h(Sidebar,{T,scope,folders:data.folders,counts:sidebarCounts(data),z:browserO?95:60, /* opened from the browser's ☰ it sits on top; picking a section leaves the browser */
      onScope:s=>{if(browserO){clearBrowserReturn();setBrowserO(null)}setScope(s);setQuery('');setSelecting(null)},onClose:()=>setSidebar(false),
      onBrowse:()=>{if(!browserO)setBrowserO({url:''})},
      onSettings:()=>{if(browserO){clearBrowserReturn();setBrowserO(null)}setSettingsOpen(true)},
      onFolderLongPress:f=>{if(browserO){clearBrowserReturn();setBrowserO(null)}setSidebar(false);setSheet({type:'folder',folder:f})}}):null,

    menuOpen?h(MenuPopover,{T,settings:S,showListOps:isArticleScope,onClose:()=>setMenuOpen(false),
      onPick:(kind,v)=>{update(d=>({...d,settings:{...d.settings,[kind]:v}}));setMenuOpen(false)},
      onSelectMode:()=>{setMenuOpen(false);setSelecting({mode:'select',ids:[]})},
      onPlaylistMode:()=>{setMenuOpen(false);setSelecting({mode:'playlist',ids:[]});toastFn('Tap articles to build your playlist')},
      onSettings:()=>{setMenuOpen(false);setSettingsOpen(true)}}):null,

    h('input',{ref:fileInputRef,type:'file',multiple:true,style:{display:'none'},
      onChange:e=>{const fs=Array.from(e.target.files||[]);if(!fs.length)return;
        const B=window.InstaBooks;const books=B?fs.filter(f=>B.isBookFile(f)&&!(f.type||'').startsWith('image/')):[];const rest=fs.filter(f=>!books.includes(f));
        if(rest.length){addFiles(rest);if(!books.length&&scope.type!=='photos')setScope({type:'photos'})}
        if(books.length)importBooks(books)}}),

    addS?h(AddSheet,{T,folders:data.folders,prefill:addS.prefill,defaultFolder:scope.type==='folder'?scope.id:null,
      onSave:addByUrl,onSaveStub:saveStub,onClose:()=>setAddS(null)}):null,

    sheet&&sheet.type==='plus'?h(TouchGrid,{T,cols:4,onClose:()=>setSheet(null),anchorTop:showTabs?'calc(50px + '+SAFE_T+')':undefined,anchorBottom:'calc('+(ttsUI?94:24)+'px + 70px + '+SAFE_B+')',actions:[
      {icon:AddIcons.link(25),label:'Save a link',onClick:()=>setAddS({prefill:''})},
      {icon:AddIcons.note(25),label:'Note to self',onClick:()=>setSheet({type:'quickNote'})},
      {icon:AddIcons.scan(25),label:'Scan text',onClick:()=>setOcrO({})},
      {icon:AddIcons.camera(25),label:'Take photo',onClick:()=>pickFiles('image/*','environment')},
      {icon:AddIcons.photos(25),label:'Photo library',onClick:()=>pickFiles('image/*')},
      {icon:AddIcons.files(25),label:'Files & books',onClick:()=>pickFiles('')},
      {icon:AddIcons.folder(25),label:'New folder',onClick:()=>setSheet({type:'folder'})},
      {icon:AddIcons.docs(25),label:'Scans & Docs',onClick:()=>setScansO(true)},
      {icon:Icons.globe(25),label:'Browser',onClick:()=>setBrowserO({url:''})}
    ]}):null,

    sheet&&sheet.type==='quickNote'?h(QuickNoteSheet,{T,onClose:()=>setSheet(null),onSave:saveQuickNote}):null,

    sheet&&sheet.type==='article'?(()=>{const a=byId(sheet.id);return a?h(ArticleSheet,{T,a,reading:readingId===sheet.id,onClose:()=>setSheet(null),onAction:k=>doAction(sheet.id,k)}):null})():null,

    sheet&&sheet.type==='move'?h(MoveSheet,{T,folders:data.folders,count:sheet.ids.length,onClose:()=>setSheet(null),
      onMove:fid=>moveArticles(sheet.ids,fid),
      onNewFolder:()=>setSheet({type:'folder',afterMoveIds:sheet.ids})}):null,

    sheet&&sheet.type==='tags'?(()=>{const a=byId(sheet.id);return a?h(TagsSheet,{T,article:a,allTags,onClose:()=>setSheet(null),
      onSave:tags=>{patchArticle(sheet.id,{tags});setSheet(null);toastFn('Tags saved')}}):null})():null,

    sheet&&sheet.type==='date'?(()=>{const a=byId(sheet.id);return a?h(DateSheet,{T,article:a,onClose:()=>setSheet(null),
      onSave:ts=>{patchArticle(sheet.id,{addedAt:ts});setSheet(null);toastFn('Date updated')}}):null})():null,

    sheet&&sheet.type==='folder'?h(FolderEditSheet,{T,folder:sheet.folder||null,onClose:()=>setSheet(null),
      onSave:name=>{if(name)saveFolder(name,sheet.folder||null,sheet.afterMoveIds)},
      onDelete:()=>{if(sheet.folder)deleteFolder(sheet.folder)}}):null,

    sheet&&sheet.type==='highlight'?(()=>{
      const a=byId(sheet.aid);if(!a)return null;
      const hl=a.highlights.find(x=>x.id===sheet.hid);if(!hl)return null;
      return h(HighlightSheet,{T,article:a,hl,onClose:()=>setSheet(null),
        onSaveNote:note=>{patchArticle(sheet.aid,x=>({highlights:x.highlights.map(g=>g.id===sheet.hid?{...g,note}:g)}));setSheet(null);toastFn(note?'Note saved':'Note removed')},
        onDelete:()=>{patchArticle(sheet.aid,x=>({highlights:x.highlights.filter(g=>g.id!==sheet.hid)}));setSheet(null);toastFn('Highlight removed')}});
    })():null,

    sheet&&sheet.type==='editChoice'?(()=>{const a=byId(sheet.id);return a?h(Sheet,{T,onClose:()=>setSheet(null),title:'Edit content'},
      h(ARow,{T,icon:Icons.blocks(21),label:'Remove blocks',sub:'Tap unwanted paragraphs, images, or ads to delete them',onClick:()=>setSheet({type:'editBlocks',id:sheet.id})}),
      h(ARow,{T,icon:Icons.pencil(21),label:'Edit text',sub:'Edit the title and full text directly',onClick:()=>setSheet({type:'editText',id:sheet.id})})):null})():null,

    sheet&&sheet.type==='editBlocks'?(()=>{const a=byId(sheet.id);return a?h(EditBlocksSheet,{T,article:a,onClose:()=>setSheet(null),
      onSave:html=>saveEditedContent(sheet.id,null,html)}):null})():null,

    sheet&&sheet.type==='editText'?(()=>{const a=byId(sheet.id);return a?h(EditTextSheet,{T,article:a,onClose:()=>setSheet(null),
      onSave:(title,html)=>saveEditedContent(sheet.id,title,html)}):null})():null,

    vidTool&&byId(vidTool.id)?h(TranscriptSheet,{key:vidTool.id+(vidTool.back?':b':''),T,S,a:byId(vidTool.id),back:!!vidTool.back,patch:p=>patchArticle(vidTool.id,p),update,toastFn,onClose:()=>setVidTool(null),
      onMaximize:()=>{const id=vidTool.id;setVidTool(null);setEdition({id})},onNewspaper:()=>{const id=vidTool.id;setVidTool(null);setEdition({id})}}):null,
    paperBuild&&window.InstaEdition?h(window.InstaEdition.PaperBuilder,{T,S,posts:paperBuild,articles:data.articles,ensure:ensureVideoArticle,patchArticle,toastFn,
      onClose:()=>setPaperBuild(null),onBuilt:p=>{update(d=>({...d,papers:[p,...(d.papers||[])].slice(0,30)}));setPaperBuild(null);setPaperOpen(p.id);toastFn('Today’s paper is ready')}}):null,
    edPage&&window.InstaEdition?h(window.InstaEdition.EditionsPage,{T,articles:data.articles,papers:allPapers,M:EM,onClose:()=>setEdPage(false),
      onOpen:id=>setEdition({id}),onOpenPaper:id=>setPaperOpen(id)}):null,
    edMenu&&window.InstaEdition?(()=>{const it=edMenu;const p=it.type==='paper'?allPapers.find(x=>x.id===it.id):null;const a=it.type==='ed'?data.articles.find(x=>x.id===it.id):null;
      if(!p&&!a)return null;const read=p?isPaperRead(p):isEdRead(a);const ed=a&&(a.editions||{}).orig;
      return h(window.InstaEdition.EditionMenu,{T,item:it,title:p?(p.label||'Paper')+' · '+p.stories.length+' stories':((ed&&ed.headline)||a.title),read,canDelete:true,onClose:()=>setEdMenu(null),
        onOpen:()=>p?setPaperOpen(p.id):setEdition({id:a.id}),
        onToggleRead:()=>{if(p)markPaper([p.id],!read);else markEd([a.id],!read);toastFn(read?'Back on the Home shelf':'Moved to Editions → Read')},
        onCombine:a?()=>setCombineO([a.id]):null,
        onPostToBlogs:()=>postPaperToBlogs(p||papersOf([a.id])),onPublish:()=>publishPaper(p||papersOf([a.id])),
        onDelete:()=>{if(!window.confirm(p?'Remove this paper? Its stories stay as editions.':'Delete this edition and its transcript? The video stays.'))return;if(p)delPaper([p.id]);else delEd([a.id])}})})():null,
    combineO&&window.InstaEdition?h(window.InstaEdition.CombinePicker,{T,articles:data.articles,preselect:Array.isArray(combineO)?combineO:null,onClose:()=>setCombineO(false),
      onMake:p=>{update(d=>({...d,papers:[p,...(d.papers||[])].slice(0,40)}));setCombineO(false);setPaperOpen(p.id);toastFn('Your paper is ready')}}):null,
    paperOpen&&window.InstaEdition&&allPapers.some(p=>p.id===paperOpen)?h(window.InstaEdition.PaperReader,{key:paperOpen,T,S,paper:allPapers.find(p=>p.id===paperOpen),articles:data.articles,toastFn,
      onPostToBlogs:postPaperToBlogs,onPublish:publishPaper,onFinished:()=>{markPaper([paperOpen],true);toastFn('Read ✓ · moved to Editions → Read')},
      onClose:()=>setPaperOpen(null),onDelete:allPapers.find(p=>p.id===paperOpen).virtual?null:()=>{const id=paperOpen;setPaperOpen(null);update(d=>({...d,papers:(d.papers||[]).filter(p=>p.id!==id)}));toastFn('Paper deleted')},
      onOpenEdition:id=>setEdition({id}),onSaveToLibrary:c=>saveEditionCopy(null,Object.assign({},c,{url:'paper:'+paperOpen})),
      /* ▶ Watch plays the video in the app (its reader, with the player), not on YouTube */
      onOpenVideo:id=>{if(!byId(id))return;setPaperOpen(null);setReadingId(id)}}):null,
    edition&&byId(edition.id)&&window.InstaEdition?h(window.InstaEdition.EditionReader,{key:edition.id,T,S,a:byId(edition.id),patch:p=>patchArticle(edition.id,p),toastFn,initialPanel:edition.panel,
      onClose:()=>setEdition(null),onSaveToLibrary:c=>saveEditionCopy(edition.id,c),onFinished:()=>{markEd([edition.id],true);toastFn('Read ✓ · moved to Editions → Read')},onOpenVideo:()=>{const id=edition.id;setEdition(null);setReadingId(id)}}):null,
    aiOpen?h(AISheet,{T,S,article:aiOpen.articleId?byId(aiOpen.articleId):null,
      articles:sortArticles(data.articles.filter(a=>!a.archived&&!a.routineOnly),'newest'),brief:data.brief,
      initialView:aiOpen.routine?'claudeRoutine':null,
      update,toastFn,onClose:()=>setAiOpen(null),onSaveCopy:saveAiCopy,onSaveNote:saveAiNote}):null,

    sheet&&sheet.type==='confirm'?h(ConfirmSheet,{T,
      title:sheet.kind==='delete'?('Delete '+(sheet.ids.length>1?sheet.ids.length+' articles?':'article?')):sheet.kind==='clearArchive'?'Clear archive?':'Erase everything?',
      message:sheet.kind==='delete'?'This also removes any highlights and notes in '+(sheet.ids.length>1?'these articles':'this article')+'. This can\'t be undone.':sheet.kind==='clearArchive'?'All archived articles and their highlights will be permanently removed.':'All articles, highlights, folders, and settings will be permanently removed from this device.',
      confirmLabel:sheet.kind==='delete'?'Delete':sheet.kind==='clearArchive'?'Clear archive':'Erase everything',
      onClose:()=>setSheet(null),
      onConfirm:()=>{
        if(sheet.kind==='delete')deleteArticles(sheet.ids);
        else if(sheet.kind==='clearArchive'){const ids=dataRef.current.articles.filter(a=>a.archived).map(a=>a.id);deleteArticles(ids);toastFn('Archive cleared')}
        else eraseAll();
      }}):null,

    tagAsk&&window.InstaHome&&data.articles.some(a=>a.id===tagAsk)?h(window.InstaHome.TagAsk,{T,a:data.articles.find(a=>a.id===tagAsk),
      tags:window.InstaHome.labelList(data.articles.filter(a=>!a.routineOnly),data.labels),labels:data.labels||null,onPick:t=>closeTagAsk(t),onSkip:()=>closeTagAsk(null)}):null,
    settingsOpen?h(SettingsSheet,{T,S,data,voices,update,toastFn,usageKB,storeQuota:storeEst?storeEst.quota:0,initialPage:settingsPage0,onClose:()=>{setSettingsOpen(false);setSettingsPage0('root')},
      onForceReload:forceReload,
      onExport:exportBackup,onImport:importBackup,
      onClearArchived:()=>setSheet({type:'confirm',kind:'clearArchive'}),
      onEraseAll:()=>setSheet({type:'confirm',kind:'erase'}),
      onOpenBrowser:u=>setBrowserO({url:u||''}),
      vaultSession:vaultSess}):null,

    browserO?h(Boundary,{name:'browser'},h(Browser,{T,sites:data.sites||[],
      onSites:fn=>update(d=>({...d,sites:fn(d.sites||[])})),
      folders:data.siteFolders||[],
      onFolders:fn=>update(d=>({...d,siteFolders:fn(d.siteFolders||[])})),
      history:data.siteHistory||[],
      onHistory:fn=>update(d=>({...d,siteHistory:fn(d.siteHistory||[])})),
      vault:data.vault||null,
      onChangeVault:blob=>update(d=>({...d,vault:blob})),
      session:vaultSess,
      initialUrl:browserO.url,
      initialInApp:!!browserO.inApp,
      agentProps:{S,data,update,toastFn,onSaveUrl:saveFromBrowser,onSaveNote:md=>saveQuickNote(md)},
      onMenu:()=>setSidebar(true),
      onClose:()=>{clearBrowserReturn();setBrowserO(null)}})):null,

    ttsUI&&!ttsOpen?(()=>{const cur=data.articles.find(a=>a.id===ttsUI.queue[ttsUI.qi]);
      return h(MiniPlayer,{T,lift:showTabs,ui:ttsUI,title:cur?cur.title:'Listening…',onToggle:ttsToggle,onNextArticle:()=>ttsJumpArticle(1),onStop:ttsStop,onOpen:()=>setTtsOpen(true)})})():null,

    ttsOpen&&ttsUI?h(TTSPlayerSheet,{T,ui:ttsUI,articles:data.articles,settings:S,voices,
      onToggle:ttsToggle,onSkipSent:ttsSkipSent,onJumpArticle:ttsJumpArticle,onJumpTo:ttsJumpTo,
      onRate:ttsSetRate,onVoice:ttsSetVoice,onClose:()=>setTtsOpen(false)}):null,

    speedA?h(SpeedReader,{a:speedA,T,S,onClose:()=>setSpeedId(null),
      onFinish:()=>{patchArticle(speedA.id,{progress:1});toastFn('Completed — nice!')},
      saveWpm:v=>update(d=>({...d,settings:{...d.settings,wpm:v}}))}):null,

    h(FeedConnect,{T,brief:data.brief||{},update,toastFn}),
    h(Toast,{T,toast})
  );
}

/* ============================== mount ============================== */
/* read the library from IndexedDB first, then render (the splash covers the wait) */
bootStore().catch(()=>null).then(()=>ReactDOM.createRoot(document.getElementById('root')).render(ce(Boundary,null,ce(App))));
