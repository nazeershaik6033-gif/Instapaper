// Automatic transcripts: starts the "Transcribe video" workflow (scripts/transcribe.py: the video's captions
// first, otherwise Whisper; after wendy7756/AI-Video-Transcriber) on GitHub's servers for every new long video
// from the YouTube channels in routine-sources.json. The result lands on the transcripts-data branch as
// t/auto-<videoId>.json, which the app picks up and attaches to the video (reader -> 📄 tab, auto-paper).
// A video that failed (YouTube blocking the server, say) is tried again later, up to 3 times.
// Usage: node scripts/auto-transcribe.mjs routine-sources.json feeds.json      (needs GH_TOKEN, GITHUB_REPOSITORY)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const [,, srcPath = 'routine-sources.json', feedsPath = 'feeds.json'] = process.argv;
const PER_PASS = Number(process.env.TX_PER_PASS || 6);   // a pass runs every 10 minutes
const NEW_WITHIN = 48 * 3600e3, WAIT = 3 * 3600e3, RETRY_AFTER = 8 * 3600e3, TRIES = 3, KEEP = 4 * 86400e3;
const repo = process.env.GITHUB_REPOSITORY;
const src = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
const snap = JSON.parse(fs.readFileSync(feedsPath, 'utf8'));
const raw = p => `https://raw.githubusercontent.com/${repo}/${p}`;

// every YouTube channel you follow; the auto-paper picks ("auto") go first
const ids = new Set();
for (const u of src.urls || []) { const m = /channel_id=(UC[\w-]{20,24})/.exec(u); if (m) ids.add(m[1]); }
const auto = new Set(Array.isArray(src.auto) ? src.auto : []);
for (const c of auto) ids.add(c);

// videos already started: kept with the snapshot (carried over by refresh-feeds.mjs) for 4 days.
// Old entries are a time; new ones {t, n} = when it was last started and how many times.
let state = snap.autoTx || {};
if (!Object.keys(state).length && repo && !process.env.NO_OLD) {
  try { const r = await fetch(raw('feeds-data/feeds.json'), { signal: AbortSignal.timeout(15000) }); if (r.ok) state = (await r.json()).autoTx || {}; } catch { /* first run */ }
}
const norm = v => typeof v === 'number' ? { t: v, n: 1 } : (v && typeof v === 'object' ? { t: +v.t || 0, n: +v.n || 1, ok: !!v.ok } : null);
state = Object.fromEntries(Object.entries(state).map(([k, v]) => [k, norm(v)]).filter(([, v]) => v && Date.now() - v.t < KEEP));

const found = [];
for (const ch of ids) {
  const body = (snap.feeds[`https://www.youtube.com/feeds/videos.xml?channel_id=${ch}`] || {}).body || '';
  for (const e of body.split('<entry>').slice(1)) {
    const vid = (/<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e) || [])[1];
    const at = Date.parse((/<published>([^<]+)<\/published>/.exec(e) || [])[1] || '') || 0;
    if (!vid || Date.now() - at > NEW_WITHIN) continue;
    if (/youtube\.com\/shorts\//.test(e)) continue; // Shorts are skipped
    found.push({ vid, at, pri: auto.has(ch) ? 1 : 0 });
  }
}
found.sort((a, b) => b.pri - a.pri || b.at - a.at);

let started = 0, done = 0, waiting = 0, gaveUp = 0;
for (const { vid } of found) {
  if (started >= PER_PASS) break;
  const s = state[vid];
  if (s && s.ok) { done++; continue; }
  if (s && Date.now() - s.t < WAIT) { waiting++; continue; }
  // finished already? a transcript is kept; an error is retried after a while, up to TRIES times
  let prev = null;
  try { const r = await fetch(raw(`transcripts-data/t/auto-${vid}.json`) + `?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); if (r.ok) prev = await r.json(); } catch { /* not there */ }
  if (prev && prev.status === 'done') { state[vid] = { t: Date.now(), n: (s && s.n) || 1, ok: true }; done++; continue; }
  if (s && (s.n >= TRIES || (prev && Date.now() - s.t < RETRY_AFTER))) { s.n >= TRIES ? gaveUp++ : waiting++; continue; }
  try {
    execFileSync('gh', ['workflow', 'run', 'transcribe.yml', '--repo', repo, '--ref', 'main',
      '-f', `url=https://www.youtube.com/watch?v=${vid}`, '-f', `request_id=auto-${vid}`, '-f', 'runner=github', '-f', 'model=base'], { stdio: 'pipe' });
    state[vid] = { t: Date.now(), n: ((s && s.n) || 0) + 1 }; started++;
  } catch (e) { console.log('could not start', vid, String(e.stderr || e.message).slice(0, 160)); break; }
}
snap.autoTx = state;
fs.writeFileSync(feedsPath, JSON.stringify(snap));
console.log(`auto transcripts: ${ids.size} channels, ${found.length} new long videos, ${started} started, ${done} done, ${waiting} running or waiting, ${gaveUp} gave up`);
