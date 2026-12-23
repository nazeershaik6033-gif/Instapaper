// Newspapers for the app's Newspaper tab, fetched from GitHub's servers (no CORS proxy needed on the phone).
//   node scripts/refresh-news.mjs paper-shorts.js out/news.json
// Reads Eenadu's section pages (www.eenadu.net), The Hindu's and Business Standard's RSS feeds and Eenadu's e-paper
// page lists, and writes one small JSON the app reads from the `news-data` branch:
//   {at, stories:[Eenadu…], th:[…], bs:[…], more:{sk:[Sakshi…], ti:[Times of India…], …}, paper:{hyd:{date,pages:[{no,img,thumb,more?}]}, ap:{…}}}
// (Full stories are not published here: this repository is public. The app saves them on the phone instead.)
// The parsing is the app's own (paper-shorts.js runs here in a sandbox), so the phone and the server read pages the same way.
import fs from 'node:fs';
import vm from 'node:vm';

const [, , modPath = 'paper-shorts.js', outPath = 'news.json'] = process.argv;
const REPO = process.env.GITHUB_REPOSITORY || 'nazeershaik6033-gif/Instapaper';
/* Eenadu's e-paper refuses some GitHub servers (all of one run's requests fail or none do). The page list only changes
   once a day, so the last good copy is kept from the published news.json, and EPAPER_MARK (a file path) is written when
   today's edition couldn't be fetched, so the loop can move to a new runner. */
const dnum = d => { const m = String(d || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? +(m[3] + m[2] + m[1]) : 0; };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

/* load the app module with just enough of a browser around it */
const store = {};
const ctx = {
  window: {}, console,
  React: { Fragment: 'F', useState: () => [], useEffect() {}, useLayoutEffect() {}, useMemo: f => f(), useRef: () => ({}) },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { getElementById: () => 1 },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(modPath, 'utf8'), ctx);
const N = ctx.window.InstaNews;
if (!N || !N._parse) { console.error('paper-shorts.js did not load'); process.exit(1); }

async function get(url, ok, tries = 2) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 25000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'en-IN,en;q=0.9,te;q=0.8' }, signal: ac.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error(url + ' -> ' + r.status);
      const text = await r.text();
      if (ok && !ok(text)) throw new Error(url + ' -> unexpected body');
      return text;
    } catch (e) { last = e; await new Promise(r => setTimeout(r, 1500)); }
  }
  throw last;
}
async function pool(tasks, n) {
  const q = tasks.slice(); const run = async () => { while (q.length) await q.shift()(); };
  await Promise.all(Array.from({ length: n }, run));
}

let epBlocked = false;
const map = {}; let pagesOk = 0; const out = { at: Date.now(), stories: [], th: [], bs: [], more: {}, paper: {} };
const tasks = N._pages.map(page => async () => {
  try { N._absorb(map, N._parse(await get('https://www.eenadu.net/' + page[0], t => t.includes('telugu-news/'))), page); pagesOk++; }
  catch (e) { console.log('eenadu page failed:', page[0] || 'home', e.message); }
});
for (const k of ['th', 'bs']) tasks.push(async () => {
  try { out[k] = N._finishEn(N._rss(await get(N._papers[k].feed, t => t.includes('<item')), k), k); }
  catch (e) { console.log(k + ' feed failed:', e.message); }
});
/* the other papers: each one's own feed (pictures and summaries), else Google News for its site (headlines and links) */
const plain = x => JSON.parse(JSON.stringify(x));
const how = {};
for (const k of N._moreKeys) tasks.push(async () => {
  for (const [url, google] of N._papers[k].feeds.map(u => [u, false]).concat([[N._gnUrl(k), true]])) {
    try { const l = plain(N._more(await get(url, t => t.includes('<item'), google ? 2 : 1), k, google)); if (l.length < 3) throw new Error(url + ' -> ' + l.length + ' fresh stories'); out.more[k] = l; how[k] = (google ? 'google ' : 'own ') + l.length + ' (' + l.filter(s => s.img).length + ' pictures)'; return; }
    catch (e) { console.log(k + ' feed failed:', e.message); }
  }
});
/* e-paper pages: today's date in India, else the day before (the edition list is empty around midnight) */
const istDate = back => { const d = new Date(Date.now() + 5.5 * 3600e3 - back * 86400e3); return [d.getUTCDate(), d.getUTCMonth() + 1].map(n => String(n).padStart(2, '0')).join('/') + '/' + d.getUTCFullYear(); };
for (const [ed, id] of [['hyd', 3], ['ap', 2]]) tasks.push(async () => {
  for (let back = 0; back < 3; back++) {
    const date = istDate(back);
    try {
      const pages = JSON.parse(await get('https://epaper.eenadu.net/Home/GetAllpages?editionid=' + id + '&editiondate=' + encodeURIComponent(date), t => /^\s*\[/.test(t)));
      if (pages.length) {
        /* every picture size the e-paper offers, so the reader can zoom with the sharpest one */
        const more = p => { const o = {}; for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && /^https?:\/\//i.test(v) && k !== 'HighResolution' && k !== 'LowResolution') o[k] = v; return Object.keys(o).length ? o : undefined; };
        console.log('e-paper ' + ed + ' page fields:', Object.keys(pages[0]).join(', '));
        const cd = pages[0].contentdetails; console.log('e-paper ' + ed + ' contentdetails:', typeof cd, String(JSON.stringify(cd)).slice(0, 600));
        /* where the page's text lives (XHighResolution has none): its file fields, to find a page with real text (PDF?) */
        console.log('e-paper ' + ed + ' page 1 files:', JSON.stringify({ FileName: pages[0].FileName, FullPageName: pages[0].FullPageName, HrFileName: pages[0].HrFileName, DateFolder: pages[0].DateFolder, XHighResolution: pages[0].XHighResolution, HighResolution: pages[0].HighResolution }));
        console.log('e-paper ' + ed + ' page 1 sizes:', JSON.stringify({ PageWidth: pages[0].PageWidth, PageHeight: pages[0].PageHeight, pageImageWidth: pages[0].pageImageWidth, pageImageHeight: pages[0].pageImageHeight, UOM: pages[0].UOM, HrFileName: pages[0].HrFileName, PageId: pages[0].PageId }));
        const sec = p => [p.mobDisplayName, p.SectionName, p.NewsProPageTitle, p.PageTitle].filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()).filter((x, i, l) => l.indexOf(x) === i).join(' · ');
        console.log('e-paper ' + ed + ' sections:', pages.slice(0, 8).map(p => (p.PageNo || '?') + '=' + (sec(p) || '-')).join(' | '));
        out.paper[ed] = { date, at: Date.now(), pages: pages.map(p => ({ no: p.PageNo, img: p.HighResolution, thumb: p.LowResolution, more: more(p), sec: sec(p) || undefined })) }; return;
      }
    } catch (e) { if (/-> 403\b/.test(e.message)) epBlocked = true; console.log('e-paper ' + ed + ' ' + date + ' failed:', e.message); }
  }
});
await pool(tasks, 8);

/* the last good e-paper, when this run couldn't get one as new */
let prevSnap = null;
try { prevSnap = JSON.parse(await get('https://raw.githubusercontent.com/' + REPO + '/news-data/news.json?t=' + Date.now(), t => t.startsWith('{'), 1)); } catch (e) { console.log('no earlier news.json:', e.message); }
/* a paper that couldn't be read this time keeps its last stories, up to a day */
for (const k of N._moreKeys) if (!out.more[k]) { const old = ((prevSnap && prevSnap.more || {})[k] || []).filter(s => s.ts && Date.now() - s.ts < 86400e3); if (old.length) { out.more[k] = old; how[k] = 'kept ' + old.length; } }
console.log('more papers:', N._moreKeys.map(k => k + ' ' + (how[k] || 'none')).join(', '));
for (const ed of ['hyd', 'ap']) {
  const old = prevSnap && prevSnap.paper && prevSnap.paper[ed];
  if (old && old.pages && old.pages.length && dnum(old.date) > dnum(out.paper[ed] && out.paper[ed].date)) { out.paper[ed] = old; console.log('e-paper ' + ed + ': kept the last good copy, ' + old.date); }
}
const istToday = (() => { const d = new Date(Date.now() + 5.5 * 3600e3); return +(d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0')); })();
const missing = ['hyd', 'ap'].filter(ed => dnum(out.paper[ed] && out.paper[ed].date) < istToday);
out.restarts = prevSnap && prevSnap.restarts && prevSnap.restarts.day === istToday ? prevSnap.restarts : { day: istToday, n: 0 };
/* refused (not "not out yet") and today's edition missing: ask the loop for a new runner, at most 8 times a day */
if (missing.length && epBlocked && process.env.EPAPER_MARK) {
  if (out.restarts.n < 8) { out.restarts = { day: istToday, n: out.restarts.n + 1 }; fs.writeFileSync(process.env.EPAPER_MARK, 'restart'); console.log('e-paper refused here, today\'s ' + missing.join('+') + ' missing: moving to a new runner (' + out.restarts.n + '/8 today)'); }
  else console.log('e-paper refused here, today\'s ' + missing.join('+') + ' missing; 8 new runners tried today already');
}

out.stories = pagesOk ? JSON.parse(JSON.stringify(N._finish(map))) : [];
out.th = JSON.parse(JSON.stringify(out.th)); out.bs = JSON.parse(JSON.stringify(out.bs));
console.log(`eenadu pages ${pagesOk}/${N._pages.length}, stories ${out.stories.length}, the hindu ${out.th.length}, business standard ${out.bs.length}, e-paper ${Object.keys(out.paper).join('+') || 'none'}`);
if (!out.stories.length && !out.th.length && !out.bs.length && !Object.keys(out.more).length) { console.error('nothing fetched'); process.exit(1); }
fs.mkdirSync(outPath.replace(/[^/]+$/, '') || '.', { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out));

