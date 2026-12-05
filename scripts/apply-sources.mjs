// Turns the sources list the app sends (as a GitHub issue body) into routine-sources.json.
// Usage: node scripts/apply-sources.mjs <issue-body.txt> <routine-sources.json>
// The body is JSON, optionally inside a ```json fence: {"urls":[...],"accounts":[...]}.
// Anything that is not exactly that shape is rejected, so a stray or hostile issue cannot
// put arbitrary content into the file. Exit code 0 = file written, 1 = rejected (reason on stderr).
import fs from 'node:fs';

const [,, bodyPath, outPath = 'routine-sources.json'] = process.argv;
const PLATFORMS = new Set(['telegram', 'instagram', 'x', 'threads', 'bluesky', 'mastodon', 'reddit', 'substack']);
const fail = msg => { console.error('rejected: ' + msg); process.exit(1); };

const raw = fs.readFileSync(bodyPath, 'utf8');
const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
if (a < 0 || b <= a) fail('no JSON object in the issue body');
let data;
try { data = JSON.parse(raw.slice(a, b + 1)); } catch (e) { fail('not valid JSON'); }
// the app's short form (v2): {"v":2,"yt":[channel ids],"u":[urls],"a":[[app, handle, name?, feed?]],"auto":[...]}
const CODE = { i: 'instagram', x: 'x', t: 'telegram', th: 'threads', b: 'bluesky', m: 'mastodon', r: 'reddit', s: 'substack' };
const PROFILE = {
  instagram: h => 'https://www.instagram.com/' + h + '/', x: h => 'https://x.com/' + h, telegram: h => 'https://t.me/' + h,
  threads: h => 'https://www.threads.net/@' + h, bluesky: h => 'https://bsky.app/profile/' + h, reddit: h => 'https://www.reddit.com/' + h + '/',
  mastodon: h => { const m = /^@?([^@\s]+)@([^@\s]+)$/.exec(h); return m ? 'https://' + m[2] + '/@' + m[1] : ''; },
  substack: h => /\./.test(h) ? 'https://' + h : 'https://' + h + '.substack.com',
};
// v3 = changes only: {"v":3,"add":{"yt":[],"u":[],"a":[]},"rm":{"yt":[],"u":[],"a":[]},"auto":[...]?}
// Merged into the current routine-sources.json, so a long list never has to fit in one issue link.
if (data && data.v === 3) {
  let cur = { urls: [], accounts: [] };
  try { cur = JSON.parse(fs.readFileSync(outPath, 'utf8')); } catch { /* no file yet: start empty */ }
  const side = s => {
    if (s == null) return { urls: [], accounts: [] };
    if (typeof s !== 'object' || Array.isArray(s)) fail('changes: "add" and "rm" must be objects');
    for (const k of ['yt', 'u', 'a']) if (s[k] != null && !Array.isArray(s[k])) fail('changes: "' + k + '" must be a list');
    const yt = (s.yt || []).map(id => { if (typeof id !== 'string' || !/^UC[\w-]{20,24}$/.test(id)) fail('changes: a YouTube channel id is not valid'); return 'https://www.youtube.com/feeds/videos.xml?channel_id=' + id; });
    const accounts = (s.a || []).map(r => {
      if (!Array.isArray(r)) fail('changes: an account is not a list');
      const platform = CODE[r[0]] || r[0], handle = typeof r[1] === 'string' ? r[1].replace(/^@/, '') : '';
      const P = PROFILE[platform];
      return { platform, handle, name: typeof r[2] === 'string' ? r[2] : '', profile: P && handle ? P(handle) : '', feed: typeof r[3] === 'string' ? r[3] : '' };
    });
    return { urls: yt.concat(s.u || []), accounts };
  };
  const add = side(data.add), rm = side(data.rm);
  const key = a => a.platform + ':' + String(a.handle || a.feed || '').replace(/^@/, '').toLowerCase();
  const rmU = new Set(rm.urls), rmA = new Set(rm.accounts.map(key));
  const urls = (cur.urls || []).filter(u => !rmU.has(u)).concat(add.urls.filter(u => !(cur.urls || []).includes(u)));
  const byKey = new Map((cur.accounts || []).filter(a => !rmA.has(key(a))).map(a => [key(a), a]));
  for (const a of add.accounts) {
    const old = byKey.get(key(a));
    byKey.set(key(a), Object.assign({}, old || {}, a, { name: a.name || (old && old.name) || '' }));
  }
  data = { urls, accounts: [...byKey.values()].map(a => { const o = Object.assign({}, a); if (!o.feed) delete o.feed; return o; }),
    auto: Array.isArray(data.auto) ? data.auto : cur.auto };
}
if (data && data.v === 2) {
  if ((data.yt && !Array.isArray(data.yt)) || (data.u && !Array.isArray(data.u)) || (data.a && !Array.isArray(data.a))) fail('short form: "yt", "u" and "a" must be lists');
  const yt = (data.yt || []).map(id => { if (typeof id !== 'string' || !/^UC[\w-]{20,24}$/.test(id)) fail('short form: a YouTube channel id is not valid'); return 'https://www.youtube.com/feeds/videos.xml?channel_id=' + id; });
  const accts = (data.a || []).map(r => {
    if (!Array.isArray(r)) fail('short form: an account is not a list');
    const platform = CODE[r[0]] || r[0], handle = typeof r[1] === 'string' ? r[1].replace(/^@/, '') : '';
    const P = PROFILE[platform];
    return { platform, handle, name: typeof r[2] === 'string' && r[2] ? r[2] : '', profile: P && handle ? P(handle) : '', feed: typeof r[3] === 'string' ? r[3] : '' };
  });
  data = { urls: yt.concat(data.u || []), accounts: accts, auto: data.auto };
}
if (!data || typeof data !== 'object' || !Array.isArray(data.urls)) fail('"urls" must be a list');

const url = u => typeof u === 'string' && u.length <= 600 && /^https?:\/\/[^\s"'<>]+$/i.test(u);
const str = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';

const urls = [...new Set(data.urls.filter(url))];
if (urls.length !== data.urls.length) fail('"urls" has an entry that is not an http(s) link');
if (urls.length > 400) fail('too many urls');

const accounts = [];
for (const x of (Array.isArray(data.accounts) ? data.accounts : [])) {
  if (!x || typeof x !== 'object' || !PLATFORMS.has(x.platform)) fail('unknown platform in "accounts"');
  const acc = { platform: x.platform, handle: str(x.handle, 80), name: str(x.name, 120), profile: str(x.profile, 300) };
  if (x.feed) { if (!url(x.feed)) fail('an account feed is not an http(s) link'); acc.feed = x.feed; }
  if (acc.profile && !url(acc.profile)) acc.profile = '';
  if (!acc.handle && !acc.feed) continue;
  accounts.push(acc);
}
if (accounts.length > 200) fail('too many accounts');

// "auto": YouTube channel ids whose new long videos the feed job transcribes by itself (auto-paper)
const auto = [...new Set((Array.isArray(data.auto) ? data.auto : []).filter(x => typeof x === 'string' && /^UC[\w-]{20,24}$/.test(x)))].slice(0, 100);
const out = { urls };
if (accounts.length) out.accounts = accounts;
if (auto.length) out.auto = auto;
fs.writeFileSync(outPath, JSON.stringify(out, null, 1) + '\n');
console.log(`applied: ${urls.length} urls, ${accounts.length} accounts, ${auto.length} auto-paper channels`);
