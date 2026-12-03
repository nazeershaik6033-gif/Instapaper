// TEMPORARY diagnostic: which free sources answer from a GitHub runner. Not part of the app.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const RB = process.env.RSSBRIDGE_URL || 'http://localhost:3000', HUB = process.env.RSSHUB_URL || 'http://localhost:1200';
async function probe(label, url, opts = {}) {
  const t = Date.now();
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en', ...(opts.headers || {}) }, redirect: opts.redirect || 'follow', signal: AbortSignal.timeout(25000) });
    const body = await r.text();
    const items = (body.match(/<(item|entry)[\s>]/g) || []).length;
    const dates = [...body.matchAll(/<(?:pubDate|published|updated)>([^<]+)</g)].map(m => Date.parse(m[1])).filter(Boolean).sort((a, b) => b - a);
    const extra = opts.check ? opts.check(body, r) : '';
    console.log(`[${label}] ${r.status} ${body.length}b items=${items} newest=${dates[0] ? new Date(dates[0]).toISOString().slice(0, 16) : '-'} loc=${r.headers.get('location') || ''} ${extra} ${Date.now() - t}ms :: ${url}`);
    if (!items && !extra) console.log('    body: ' + body.replace(/\s+/g, ' ').slice(0, 260));
  } catch (e) { console.log(`[${label}] ERR ${String(e.cause?.code || e.message).slice(0, 80)} :: ${url}`); }
}
const X = ['mufaddal_vohra', 'bhogleharsha'];
const nitters = ['nitter.net', 'xcancel.com', 'nitter.poast.org', 'nitter.privacydev.net', 'nitter.tiekoetter.com', 'nitter.privacyredirect.com', 'nitter.space', 'lightbrd.com', 'nitter.kuuro.net', 'nuku.trabun.org', 'nitter.catsarch.com', 'nitter.lucabased.xyz', 'nitter.freereddit.com', 'twiiit.com', 'nitter.4252.cc', 'nitter.zapashcanon.fr', 'n.ramle.be', 'nitter.qwik.space', 'nitter.adminforge.de', 'nitter.perennialte.ch'];
const hubs = ['rsshub.app', 'rsshub.rssforever.com', 'rsshub.pseudoyu.com', 'hub.slarker.me', 'rsshub.ktachibana.party', 'rss.owo.nz', 'rsshub.woodland.cafe', 'rsshub.aierliz.xyz', 'rsshub.umzzz.com', 'rss.shab.fun', 'rsshub.henry.wang', 'rsshub.liumingye.cn', 'rss.datuan.dev', 'rsshub.cups.moe'];
const nextData = b => { const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(b); if (!m) return 'no __NEXT_DATA__'; try { const j = JSON.parse(m[1]); const e = j.props?.pageProps?.timeline?.entries || []; const d = e.map(x => Date.parse(x.content?.tweet?.created_at)).filter(Boolean).sort((a, b) => b - a); return `tweets=${e.length} newest=${d[0] ? new Date(d[0]).toISOString().slice(0, 16) : '-'}`; } catch { return 'bad json'; } };
const jsonInfo = b => { try { const j = JSON.parse(b); return 'json keys=' + Object.keys(j).slice(0, 8).join(',') + ' ' + JSON.stringify(j).slice(0, 200); } catch { return ''; } };
const nitterHtml = b => { const n = (b.match(/class="timeline-item/g) || []).length; return n ? 'html-tweets=' + n : ''; };

console.log('===== X =====');
for (const h of X) {
  await probe('x syndication', `https://syndication.twitter.com/srv/timeline-profile/screen-name/${h}`, { check: nextData });
  await probe('x syndication cdn', `https://cdn.syndication.twimg.com/timeline-profile?screen_name=${h}`, { check: jsonInfo });
  await probe('x fx statuses', `https://api.fxtwitter.com/2/profile/${h}/statuses`, { check: jsonInfo });
  await probe('x fx profile', `https://api.fxtwitter.com/${h}`, { check: jsonInfo });
  await probe('x rb', `${RB}/?action=display&bridge=Twitter&context=By+username&u=${h}&format=Atom`);
  await probe('x hub-local', `${HUB}/twitter/user/${h}`);
}
const h0 = X[0];
for (const n of nitters) { await probe('nitter rss', `https://${n}/${h0}/rss`); await probe('nitter html', `https://${n}/${h0}`, { check: nitterHtml }); }
for (const n of hubs) await probe('hub x', `https://${n}/twitter/user/${h0}`);
console.log('===== Instagram =====');
const IG = ['finshots.in', 'vishwa.trufit'];
for (const h of IG) {
  await probe('ig web_profile_info', `https://www.instagram.com/api/v1/users/web_profile_info/?username=${h}`, { headers: { 'x-ig-app-id': '936619743392459' }, check: jsonInfo });
  await probe('ig i.web_profile_info', `https://i.instagram.com/api/v1/users/web_profile_info/?username=${h}`, { headers: { 'x-ig-app-id': '936619743392459', 'User-Agent': 'Instagram 219.0.0.12.117 Android' }, check: jsonInfo });
  await probe('ig profile embed', `https://www.instagram.com/${h}/embed/`, { check: b => 'shortcodes=' + new Set([...b.matchAll(/\/(?:p|reel)\/([\w-]{8,})/g)].map(m => m[1])).size + ' video_url=' + (b.match(/video_url/g) || []).length });
  await probe('ig rb', `${RB}/?action=display&bridge=Instagram&context=Username&u=${h}&media_type=all&format=Atom`);
  await probe('ig hub-local picnob', `${HUB}/picnob/user/${h}`);
  await probe('ig hub-local ig2', `${HUB}/instagram/2/user/${h}`);
  for (const n of hubs.slice(0, 6)) await probe('hub ig picnob', `https://${n}/picnob/user/${h}`);
}
await probe('ig media redirect', 'https://www.instagram.com/p/Dgeq01yKokd/media?size=l', { redirect: 'manual' });
await probe('ig reel embed', 'https://www.instagram.com/p/Dgeq01yKokd/embed/captioned/', { check: b => 'video_url=' + (b.match(/video_url/g) || []).length + ' video_versions=' + (b.match(/video_versions/g) || []).length + ' mp4=' + (b.match(/\.mp4/g) || []).length });
await probe('ig reel page', 'https://www.instagram.com/reel/Dgeq01yKokd/', { check: b => 'video_url=' + (b.match(/video_url/g) || []).length + ' og:video=' + (b.match(/og:video/g) || []).length + ' mp4=' + (b.match(/\.mp4/g) || []).length });
await probe('ig graphql', 'https://www.instagram.com/graphql/query/?doc_id=8845758582119845&variables=' + encodeURIComponent(JSON.stringify({ shortcode: 'Dgeq01yKokd' })), { headers: { 'x-ig-app-id': '936619743392459' }, check: b => 'video_url=' + (b.match(/video_url/g) || []).length + ' ' + b.slice(0, 120) });
console.log('===== others =====');
await probe('threads rb', `${RB}/?action=display&bridge=Threads&context=By+username&u=zuck&format=Atom`);
await probe('threads hub', `${HUB}/threads/zuck`);
await probe('threads page', 'https://www.threads.net/@zuck', { check: b => 'posts=' + (b.match(/"code":"/g) || []).length });
await probe('bluesky', 'https://bsky.app/profile/jay.bsky.team/rss');
await probe('mastodon', 'https://mastodon.social/@Gargron.rss');
await probe('reddit www', 'https://www.reddit.com/r/india/.rss');
await probe('reddit old', 'https://old.reddit.com/r/india/.rss');
await probe('reddit json', 'https://www.reddit.com/r/india/new.json?limit=5', { check: jsonInfo });
await probe('reddit hub', `${HUB}/reddit/subreddit/india`);
await probe('telegram', 'https://t.me/s/durov', { check: b => 'msgs=' + (b.match(/tgme_widget_message_wrap/g) || []).length });
await probe('substack', 'https://noahpinion.substack.com/feed');
await probe('rb list', `${RB}/?action=list`, { check: b => (b.match(/"name"/g) || []).length + ' bridges' });
