// Newspapers for the app's Newspaper tab, fetched from GitHub's servers (no CORS proxy needed on the phone).
//   node scripts/refresh-news.mjs paper-shorts.js out/news.json
// Reads Eenadu's section pages (www.eenadu.net), The Hindu's and Business Standard's RSS feeds and Eenadu's e-paper
// page lists, and writes one small JSON the app reads from the `news-data` branch:
//   {at, stories:[Eenadu…], th:[…], bs:[…], paper:{hyd:{date,pages:[{no,img,thumb,more?}]}, ap:{…}}}
// and, next to it, articles.json: the full text of the day's top stories, so a story opens on the phone at once:
//   {at, items:{<story id>:{desc,img,paras:[…],at}}}  (kept from the last run while the story is still listed)
// The parsing is the app's own (paper-shorts.js runs here in a sandbox), so the phone and the server read pages the same way.
import fs from 'node:fs';
import vm from 'node:vm';

const [, , modPath = 'paper-shorts.js', outPath = 'news.json'] = process.argv;
const artPath = outPath.replace(/[^/]+$/, 'articles.json');
const REPO = process.env.GITHUB_REPOSITORY || 'nazeershaik6033-gif/Instapaper';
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

const map = {}; let pagesOk = 0; const out = { at: Date.now(), stories: [], th: [], bs: [], paper: {} };
const tasks = N._pages.map(page => async () => {
  try { N._absorb(map, N._parse(await get('https://www.eenadu.net/' + page[0], t => t.includes('telugu-news/'))), page); pagesOk++; }
  catch (e) { console.log('eenadu page failed:', page[0] || 'home', e.message); }
});
for (const k of ['th', 'bs']) tasks.push(async () => {
  try { out[k] = N._finishEn(N._rss(await get(N._papers[k].feed, t => t.includes('<item')), k), k); }
  catch (e) { console.log(k + ' feed failed:', e.message); }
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
        const more = p => { const o = {}; for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && /\.(jpe?g|png|webp)(\?|$)/i.test(v) && k !== 'HighResolution' && k !== 'LowResolution') o[k] = v; return Object.keys(o).length ? o : undefined; };
        console.log('e-paper ' + ed + ' page fields:', Object.keys(pages[0]).join(', '));
        out.paper[ed] = { date, at: Date.now(), pages: pages.map(p => ({ no: p.PageNo, img: p.HighResolution, thumb: p.LowResolution, more: more(p) })) }; return;
      }
    } catch (e) { console.log('e-paper ' + ed + ' ' + date + ' failed:', e.message); }
  }
});
await pool(tasks, 6);

/* bigger page pictures: the e-paper lists a medium one (…_mr.jpg); look for the usual bigger names next to it and,
   when one is there and larger, list it for every page as `more.hd` (the reader zooms with it) */
for (const [ed, v] of Object.entries(out.paper)) {
  const pg = v.pages[0]; if (!pg || !/_mr\.\w+$/i.test(pg.img || '')) continue;
  const size = async u => { try { const r = await fetch(u, { method: 'HEAD', headers: { 'User-Agent': UA } }); return r.ok ? +(r.headers.get('content-length') || 1) : -r.status; } catch (e) { return 0; } };
  const mr = await size(pg.img); const seen = ['_mr ' + mr];
  for (const sfx of ['_hr', '_xhr', '_hd', '_or', '_org']) {
    const n = await size(pg.img.replace(/_mr(\.\w+)$/i, sfx + '$1')); seen.push(sfx + ' ' + n);
    if (n > Math.max(1, mr) * 1.2) { v.pages.forEach(p => { if (/_mr\.\w+$/i.test(p.img || '')) p.more = Object.assign({}, p.more, { hd: p.img.replace(/_mr(\.\w+)$/i, sfx + '$1') }); }); break; }
  }
  console.log('e-paper ' + ed + ' picture sizes (bytes, or -HTTP status):', seen.join(', '));
}

out.stories = pagesOk ? JSON.parse(JSON.stringify(N._finish(map))) : [];
out.th = JSON.parse(JSON.stringify(out.th)); out.bs = JSON.parse(JSON.stringify(out.bs));
console.log(`eenadu pages ${pagesOk}/${N._pages.length}, stories ${out.stories.length}, the hindu ${out.th.length}, business standard ${out.bs.length}, e-paper ${Object.keys(out.paper).join('+') || 'none'}`);
if (!out.stories.length && !out.th.length && !out.bs.length) { console.error('nothing fetched'); process.exit(1); }
fs.mkdirSync(outPath.replace(/[^/]+$/, '') || '.', { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out));

/* full stories: the top Eenadu stories (as many as the Shorts show) and every Hindu / Business Standard one.
   What the last run read is kept while the story is still listed; at most 160 new pages a run. */
let prev = {};
try { prev = JSON.parse(await get('https://raw.githubusercontent.com/' + REPO + '/news-data/articles.json?t=' + Date.now(), t => t.startsWith('{'), 1)).items || {}; }
catch (e) { console.log('no earlier articles:', e.message); }
const want = out.stories.slice(0, 150).concat(out.th, out.bs);
const items = {}; let fresh = 0, failed = 0; const todo = [];
for (const s of want) { const o = prev[s.id]; if (o && o.paras && o.paras.length) items[s.id] = o; else todo.push(s); }
await pool(todo.slice(0, 160).map(s => async () => {
  try {
    const a = N._article(await get(s.url, t => t.includes('og:title') || t.includes('<p'), 1), s);
    if (a.paras.length) { items[s.id] = { desc: a.desc, img: a.img, paras: a.paras.slice(0, 80), at: Date.now() }; fresh++; } else failed++;
  } catch (e) { failed++; }
}), 6);
fs.writeFileSync(artPath, JSON.stringify({ at: Date.now(), items }));
console.log(`articles: ${Object.keys(items).length} of ${want.length} (${fresh} new, ${failed} failed, ${Math.max(0, todo.length - 160)} left for the next run)`);
