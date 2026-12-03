// Profile pictures for My Routine: the channel logo / account picture shown in the story rings and cards.
// For every source in routine-sources.json it finds a picture once a week and publishes it with the social feed:
//   YouTube   the channel page's og:image (Google's image host allows showing it anywhere: stored as a link)
//   Telegram  the t.me page's og:image (stored as a link)
//   Instagram / X / Threads  their image hosts refuse to be shown on other sites, so the picture itself is
//             downloaded and published as avatars/<platform>-<handle>.jpg next to the feed
// Writes <outDir>/avatars.json  {"<platform>:<handle-or-channel>": {"src": "<url or avatars/...>", "at": ms}}
// A picture found on an earlier run is reused (and its file carried over) until it is a week old.
// Usage: node scripts/fetch-avatars.mjs routine-sources.json out/social
import fs from 'node:fs';
import path from 'node:path';

const [,, srcPath = 'routine-sources.json', outDir = 'out/social'] = process.argv;
const WEEK = 7 * 24 * 3600e3, NEW_PER_PASS = 12;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const src = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
const repo = process.env.GITHUB_REPOSITORY;
const rawBase = repo ? `https://raw.githubusercontent.com/${repo}/social-feed/` : '';
const slug = h => String(h || '').toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._-]+/g, '_').slice(0, 80);

async function get(url, opts = {}) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en', ...(opts.headers || {}) }, redirect: 'follow', signal: AbortSignal.timeout(opts.ms || 15000) });
    return r;
  } catch { return null; }
}
const ogImage = html => {
  const m = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(html) || /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i.exec(html);
  return m ? m[1].replace(/&amp;/g, '&') : '';
};
async function bytes(url, headers) {
  const r = await get(url, { headers, ms: 20000 });
  if (!r || !r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return null;
  const b = Buffer.from(await r.arrayBuffer());
  return b.length > 400 && b.length < 1.5e6 ? b : null;
}

/* every source with its key: youtube:<channelId>, telegram:<handle>, instagram:<handle>, x:<handle>, threads:<handle> */
const want = [];
for (const u of src.urls || []) { const m = /channel_id=([\w-]+)/.exec(u); if (m) want.push({ key: 'youtube:' + m[1], platform: 'youtube', id: m[1] }); }
for (const a of src.accounts || []) if (a && a.platform && a.handle) want.push({ key: a.platform + ':' + slug(a.handle), platform: a.platform, id: String(a.handle).replace(/^@/, '') });

let old = {};
if (rawBase && !process.env.NO_OLD) {
  const r = await get(rawBase + 'avatars.json?t=' + Date.now(), { ms: 15000 });
  if (r && r.ok) { try { old = await r.json(); } catch { /* first run */ } }
}

async function findPicture(w) {
  if (w.platform === 'youtube') {
    const r = await get('https://www.youtube.com/channel/' + w.id, { headers: { Cookie: 'CONSENT=YES+1' } });
    const html = r && r.ok ? await r.text() : '';
    const u = ogImage(html) || ((/"avatar":\{"thumbnails":\[\{"url":"([^"]+)"/.exec(html) || [])[1] || '');
    return u ? { src: u.replace(/=s\d+-/, '=s176-') } : null;
  }
  if (w.platform === 'telegram') {
    const r = await get('https://t.me/' + w.id);
    const u = r && r.ok ? ogImage(await r.text()) : '';
    return u && !/telegram\.org\/img\/t_logo/.test(u) ? { src: u } : null;
  }
  /* Instagram / X / Threads: download the picture */
  const tries = [];
  if (w.platform === 'instagram') tries.push(async () => {
    const r = await get('https://i.instagram.com/api/v1/users/web_profile_info/?username=' + encodeURIComponent(w.id), { headers: { 'x-ig-app-id': '936619743392459', Accept: 'application/json' } });
    if (!r || !r.ok) return null;
    let j = null; try { j = await r.json(); } catch { return null; }
    const u = j && j.data && j.data.user && (j.data.user.profile_pic_url_hd || j.data.user.profile_pic_url);
    return u ? bytes(u) : null;
  });
  if (w.platform === 'threads') tries.push(async () => { const r = await get('https://www.threads.net/@' + w.id); const u = r && r.ok ? ogImage(await r.text()) : ''; return u ? bytes(u) : null; });
  /* unavatar.io reads public profile pictures for many sites; used from this job only, a few times a week */
  tries.push(() => bytes('https://unavatar.io/' + (w.platform === 'x' ? 'x' : w.platform) + '/' + encodeURIComponent(w.id) + '?fallback=false'));
  for (const t of tries) {
    const b = await t().catch(() => null);
    if (b) {
      const file = 'avatars/' + w.platform + '-' + slug(w.id) + '.jpg';
      fs.mkdirSync(path.join(outDir, 'avatars'), { recursive: true });
      fs.writeFileSync(path.join(outDir, file), b);
      return { src: file };
    }
  }
  return null;
}

/* keep an earlier picture: a link as is, a downloaded file copied over into this publish (each publish replaces the branch) */
async function carry(o) {
  if (!o || !o.src) return false;
  if (!/^avatars\//.test(o.src)) return true;
  const b = rawBase ? await bytes(rawBase + o.src) : null;
  if (!b) return false;
  fs.mkdirSync(path.join(outDir, 'avatars'), { recursive: true }); fs.writeFileSync(path.join(outDir, o.src), b); return true;
}
const out = {};
let reused = 0, fresh = 0, missed = 0, tried = 0;
for (const w of want) {
  const o = old[w.key];
  const young = o && o.src && Date.now() - (o.at || 0) < WEEK;
  const triedToday = o && o.miss && Date.now() - o.miss < 24 * 3600e3;
  if ((young || triedToday || tried >= NEW_PER_PASS) && o) {            // nothing to look up now: keep what there is
    if (await carry(o)) { out[w.key] = o; reused++; continue; }
    if (!o.src && (triedToday || tried >= NEW_PER_PASS)) { out[w.key] = o; missed++; continue; }
  }
  if (tried >= NEW_PER_PASS) continue;                                   // the rest next pass
  tried++;
  const pic = await findPicture(w);
  if (pic) { out[w.key] = { ...pic, at: Date.now() }; fresh++; }
  else { out[w.key] = o && o.src && await carry(o) ? { ...o, miss: Date.now() } : { miss: Date.now() }; missed++; } // keep the old picture if there is one
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'avatars.json'), JSON.stringify(out));
console.log(`avatars: ${fresh} new, ${reused} kept, ${missed} not found, of ${want.length}`);
