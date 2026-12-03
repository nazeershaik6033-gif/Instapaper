// Free feeds for accounts with no public feed (Instagram, X, Threads), so RSS.app is only a backup.
// For each such account in routine-sources.json it tries the free sources in scripts/bridges.json in
// order (FxTwitter's public API for X, the self-hosted RSS-Bridge / RSSHub the feed job starts, a few
// public RSSHub servers), then the account's own RSS.app link if it has one. The first that returns real posts wins, and its feed is
// stored in feeds.json under "social:<platform>:<handle>" (the app reads it from there) together with
// which source worked. A source that worked last time is tried first.
// Usage: node scripts/bridge-social.mjs routine-sources.json feeds.json
//   env RSSBRIDGE_URL (e.g. http://localhost:3000) and RSSHUB_URL (e.g. http://localhost:1200), optional
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGED, snapKey, realPosts, esc, cdata, titleOf } from './feed-utils.mjs';

const [,, srcPath = 'routine-sources.json', feedsPath = 'feeds.json'] = process.argv;
const here = path.dirname(fileURLToPath(import.meta.url));
const CANDIDATES = JSON.parse(fs.readFileSync(path.join(here, 'bridges.json'), 'utf8'));
const KEEP_OLD_MS = 3 * 24 * 3600 * 1000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

const src = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
const accounts = (Array.isArray(src.accounts) ? src.accounts : []).filter(a => a && BRIDGED.has(a.platform) && (a.handle || a.feed));
const snap = fs.existsSync(feedsPath) ? JSON.parse(fs.readFileSync(feedsPath, 'utf8')) : { fetchedAt: Date.now(), feeds: {} };
snap.feeds = snap.feeds || {};

// last run's copy (keeps an account's posts through a bad hour) and which source worked for it
let old = {}, oldBridges = {}, oldMiss = {};
const repo = process.env.GITHUB_REPOSITORY;
if (repo && !process.env.NO_OLD) {
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${repo}/feeds-data/feeds.json`, { signal: AbortSignal.timeout(15000) });
    if (r.ok) { const j = await r.json(); old = j.feeds || {}; oldBridges = j.bridges || {}; oldMiss = j.videoMiss || {}; }
  } catch { /* first run */ }
}

async function get(url, ms) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/atom+xml,application/rss+xml,application/xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(ms), redirect: 'follow' });
    const body = await r.text();
    return { ok: r.ok, status: r.status, body };
  } catch (e) { return { ok: false, status: 0, body: '', why: String(e && e.message || e) }; }
}

// which self-hosted bridges are up
const bases = {};
for (const [name, env] of [['RSSBRIDGE', 'RSSBRIDGE_URL'], ['RSSHUB', 'RSSHUB_URL']]) {
  const b = (process.env[env] || '').replace(/\/+$/, '');
  if (!b) continue;
  const r = await get(b + '/', 8000);
  if (r.status) bases[name] = b; else console.log(`${name} at ${b} is not answering; skipping it`);
}

function candidatesFor(a) {
  const list = [];
  for (const c of CANDIDATES[a.platform] || []) {
    if (!a.handle) break;
    if (c.needs && !process.env[c.needs]) continue;
    let url = c.url, skip = false;
    url = url.replace(/\{(RSSBRIDGE|RSSHUB)\}/g, (_, k) => { if (!bases[k]) skip = true; return bases[k] || ''; });
    if (skip) continue;
    list.push({ via: c.via, format: c.format || '', tries: c.tries || 1, url: url.replace(/\{handle\}/g, encodeURIComponent(a.handle.replace(/^@/, ''))) });
  }
  const last = (oldBridges[snapKey(a.platform, a.handle || a.feed)] || {}).via;
  const i = list.findIndex(c => c.via === last);
  if (i > 0) list.unshift(...list.splice(i, 1));
  if (a.feed) list.push({ via: /rss\.app/i.test(a.feed) ? 'RSS.app (backup)' : 'Your feed link (backup)', url: a.feed, backup: true });
  return list;
}

/* Instagram reels: RSS-Bridge's anonymous read leaves the video address empty (<source src="">). Each post's public
   embed page usually still carries it ("video_url"), so fill it in: then the app can play the reel itself instead
   of sending you to the Instagram app. */
const unesc = s => s.replace(/\\u0026/g, '&').replace(/\\u003[dD]/g, '=').replace(/\\\//g, '/').replace(/\\/g, '');
async function embedVideoUrl(code) {
  for (const path of ['embed/captioned/', 'embed/']) {
    const r = await get('https://www.instagram.com/p/' + code + '/' + path, 15000);
    if (!r.ok || !r.body) continue;
    const m = /video_url\\*"\s*:\s*\\*"(https?:[^"]+?)\\*"/.exec(r.body) || /<video[^>]+src="(https?:[^"]+)"/.exec(r.body);
    if (m) return unesc(m[1]).replace(/&amp;/g, '&');
  }
  return '';
}
const videoStats = { needed: 0, found: 0, tried: 0, sample: '' };
/* reels whose embed page had no video: not asked again for a day, and at most a few new ones per pass, so these
   lookups can't get the GitHub runner blocked by Instagram (which would also stop the photo feeds) */
const videoMiss = Object.fromEntries(Object.entries(oldMiss).filter(([, t]) => Date.now() - t < 24 * 3600e3));
const LOOKUPS_PER_PASS = 4;
/* video addresses found on an earlier run, reused while they're valid (Instagram's links carry their expiry as
   oe=<hex unix time>), so each reel's embed page is read about once instead of every 15 minutes */
const knownVideos = new Map();
for (const v of Object.values(old)) {
  for (const part of String((v && v.body) || '').split(/(?=<entry[\s>])/)) {
    const code = (/instagram\.com\/(?:p|reel)\/([\w-]+)/.exec(part) || [])[1];
    const src = ((/source src=(?:"|&quot;)(https?:.*?)(?:"|&quot;)/.exec(part) || [])[1] || '').replace(/&amp;(amp;)?/g, '&');
    if (!code || !src) continue;
    const oe = parseInt((/[?&;]oe=([0-9A-Fa-f]+)/.exec(src) || [])[1] || '0', 16) * 1000;
    if (!oe || oe - Date.now() > 3 * 3600e3) knownVideos.set(code, src);
  }
}
async function fillVideos(body) {
  const parts = body.split(/(?=<entry[\s>])/);
  for (let i = 0; i < parts.length; i++) {
    // an empty video address, as plain HTML (<source src="">) or escaped inside Atom (&lt;source src=&quot;&quot;)
    const empty = /(<|&lt;)source src=(""|&quot;&quot;)/.exec(parts[i]);
    if (!empty) continue;
    const code = (/instagram\.com\/(?:p|reel)\/([\w-]+)/.exec(parts[i]) || [])[1];
    if (!code) continue;
    videoStats.needed++;
    let v = knownVideos.get(code) || '';
    if (!v && !videoMiss[code] && videoStats.tried < LOOKUPS_PER_PASS) { videoStats.tried++; v = await embedVideoUrl(code); if (!v) videoMiss[code] = Date.now(); }
    if (!v) continue;
    videoStats.found++; if (!videoStats.sample) videoStats.sample = v;
    const safe = v.replace(/&/g, '&amp;').replace(/"/g, '%22');
    parts[i] = parts[i].replace(empty[0], empty[1] === '<' ? '<source src="' + safe + '"' : '&lt;source src=&quot;' + safe + '&quot;');
  }
  return parts.join('');
}

/* X through FxTwitter (api.fxtwitter.com, the open-source service behind fxtwitter.com link previews): its
   /2/profile/<handle>/statuses answers with the account's latest posts as JSON, no login. Nitter's public mirrors
   are all gone or behind bot walls now, so this is the main free source for X. Turned into an RSS feed here, in
   the same shape the app and build-social-feed.mjs already read (picture in media:content, video as <video>). */
const fxMedia = m => {
  const list = (m && (m.all || [].concat(m.photos || [], m.videos || []))) || [];
  return list.map(x => ({ type: x.type || (x.thumbnail_url ? 'video' : 'photo'), url: x.url || '', thumb: x.thumbnail_url || (x.type === 'photo' ? x.url : '') }))
    .filter(x => x.url);
};
const paras = t => esc(t).replace(/\n/g, '<br>');
function fxToRss(body, handle) {
  let j; try { j = JSON.parse(body); } catch { return ''; }
  const list = Array.isArray(j && j.results) ? j.results : [];
  const me = String(handle).toLowerCase();
  const items = [];
  for (const t of list) {
    if (!t || !t.url || !t.created_timestamp) continue;
    const author = t.author || {};
    const by = String(author.screen_name || '').toLowerCase();
    // replies to other people are noise in a feed (Nitter's feeds left them out too); a thread of your own stays
    if (t.replying_to && String(t.replying_to.screen_name || t.replying_to || '').toLowerCase() !== me && !t.reposted_by) continue;
    const repost = !!t.reposted_by || (by && by !== me);
    const text = String((t.raw_text && t.raw_text.text) || t.text || '').trim();
    const media = fxMedia(t.media);
    const pic = (media.find(x => x.thumb) || {}).thumb || '';
    const video = media.find(x => x.type === 'video' || x.type === 'gif');
    let html = (repost ? '<p>🔁 @' + esc(author.screen_name || '') + '</p>' : '') + (text ? '<p>' + paras(text) + '</p>' : '');
    for (const m of media) {
      if (m.type === 'photo') html += '<p><img src="' + esc(m.url) + '"/></p>';
      else html += '<video controls playsinline' + (m.thumb ? ' poster="' + esc(m.thumb) + '"' : '') + '><source src="' + esc(m.url) + '" type="video/mp4"></video>';
    }
    if (t.quote && t.quote.url) {
      const q = t.quote, qa = (q.author && q.author.screen_name) || '';
      html += '<blockquote><p>@' + esc(qa) + ': ' + paras(String((q.raw_text && q.raw_text.text) || q.text || '')) + '</p><p><a href="' + esc(q.url) + '">' + esc(q.url) + '</a></p></blockquote>';
    }
    const title = (repost ? 'RT @' + (author.screen_name || '') + ': ' : '') + (titleOf(text) || (video ? '🎬 Video' : pic ? '📷 Photo' : 'Post'));
    items.push(['<item>',
      `<title>${esc(title)}</title>`,
      `<link>${esc(t.url)}</link>`,
      `<guid isPermaLink="true">${esc(t.url)}</guid>`,
      `<pubDate>${new Date(t.created_timestamp * 1000).toUTCString()}</pubDate>`,
      `<dc:creator>@${esc(author.screen_name || handle)}</dc:creator>`,
      pic ? `<media:content url="${esc(pic)}" medium="image"/>` : '',
      video ? `<enclosure url="${esc(video.url)}" type="video/mp4" length="0"/>` : '',
      `<description>${cdata(html || esc(title))}</description>`,
      '</item>'].filter(Boolean).join('\n'));
  }
  if (!items.length) return '';
  const who = (list[0] && list[0].author && list[0].author.screen_name && String(list[0].author.screen_name).toLowerCase() === me && list[0].author.name) || handle;
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">',
    '<channel>', `<title>${esc(who)} (@${esc(handle)}) · X</title>`, `<link>https://x.com/${esc(handle)}</link>`,
    `<description>Posts by @${esc(handle)}, via FxTwitter</description>`, ...items, '</channel>', '</rss>', ''].join('\n');
}
const FORMATS = { fxtwitter: fxToRss };

/* A source that answers with nothing newer than this is treated as stale (RSS-Bridge's Twitter bridge, for one,
   has served a cached timeline from a year earlier). It's kept only as a last resort, if no other source has newer
   posts, so an account that really is quiet still shows its last posts. */
const STALE_MS = 120 * 24 * 3600e3;
const newest = posts => posts.reduce((m, p) => Math.max(m, p.date || 0), 0);

const bridges = {};
let ok = 0, kept = 0, failed = 0;
async function one(a) {
  const key = snapKey(a.platform, a.handle || a.feed);
  const handle = String(a.handle || '').replace(/^@/, '');
  const tried = [];
  let stale = null;
  for (const c of candidatesFor(a)) {
    let r = null, xml = '', posts = [];
    for (let attempt = 0; attempt < (c.tries || 1) && !posts.length; attempt++) {
      if (attempt) await new Promise(res => setTimeout(res, 1500 * attempt));
      r = await get(c.url, c.url.startsWith('http://localhost') ? 45000 : 20000);
      xml = r.ok && FORMATS[c.format] ? FORMATS[c.format](r.body, handle) : r.body;
      posts = r.ok ? realPosts(xml) : [];
    }
    if (posts.length && Date.now() - newest(posts) > STALE_MS) {
      tried.push(c.via + ': only old posts (newest ' + new Date(newest(posts)).toISOString().slice(0, 10) + ')');
      if (!stale) stale = { c, xml, posts };
      continue;
    }
    if (posts.length) { await keep(a, key, c, xml, posts, tried); return; }
    tried.push(c.via + ': ' + (r.ok ? 'no posts' : r.status ? 'http ' + r.status : (r.why || 'no answer').slice(0, 60)));
  }
  const prev = old[key] && Date.now() - (old[key].at || 0) < KEEP_OLD_MS ? old[key] : null;
  const prevPosts = prev ? realPosts(prev.body) : [];
  // the last good copy beats a stale answer, unless it's just as stale
  if (prev && prevPosts.length && (!stale || newest(prevPosts) > newest(stale.posts))) {
    snap.feeds[key] = prev; kept++;
    bridges[key] = { via: prev.via || '', ok: false, stale: true, at: prev.at, tried };
  } else if (stale) {
    await keep(a, key, stale.c, stale.xml, stale.posts, tried); return;
  } else { failed++; bridges[key] = { ok: false, at: Date.now(), tried }; }
  console.log(`${a.platform} @${a.handle || a.feed}: no source worked (${tried.join('; ') || 'nothing to try'})`);
}
async function keep(a, key, c, xml, posts, tried) {
  const body = a.platform === 'instagram' ? await fillVideos(xml) : xml;
  snap.feeds[key] = { at: Date.now(), body, via: c.via };
  bridges[key] = { via: c.via, backup: !!c.backup, ok: true, at: Date.now(), posts: posts.length, tried };
  ok++;
}

let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (next < accounts.length) await one(accounts[next++]); }));
snap.bridges = bridges;
/* can a phone play those videos from another site? (Instagram's CDN may send Cross-Origin-Resource-Policy:
   same-origin, which browsers obey for <video> too.) Recorded so the app and the status page can tell. */
if (videoStats.sample) {
  try {
    const r = await fetch(videoStats.sample, { headers: { 'User-Agent': UA, Range: 'bytes=0-1' }, signal: AbortSignal.timeout(15000) });
    videoStats.probe = { status: r.status, type: r.headers.get('content-type') || '', corp: r.headers.get('cross-origin-resource-policy') || '', acao: r.headers.get('access-control-allow-origin') || '' };
  } catch (e) { videoStats.probe = { error: String(e && e.message || e).slice(0, 80) }; }
  delete videoStats.sample;
}
snap.videoStats = videoStats;
snap.videoMiss = videoMiss;
console.log('instagram videos:', JSON.stringify(videoStats));
fs.writeFileSync(feedsPath, JSON.stringify(snap));
console.log(`bridged accounts: ${ok} live, ${kept} kept from an earlier run, ${failed} not reachable, of ${accounts.length}` +
  ` (bridges up: ${Object.keys(bases).join(', ') || 'none'})`);
