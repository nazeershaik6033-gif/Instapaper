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


const XS = ['mufaddal_vohra', 'criccrazyjohns', 'dealsdhamaka', 'learningeleven', 'bhogleharsha'];
const fxInfo = b => { try { const j = JSON.parse(b); const r = j.results || []; const d = r.map(x => (x.created_timestamp || 0) * 1000).filter(Boolean).sort((a, b) => b - a);
  const keys = r[0] ? Object.keys(r[0]).join(',') : ''; const media = r.filter(x => x.media).length;
  return `code=${j.code} n=${r.length} newest=${d[0] ? new Date(d[0]).toISOString().slice(0, 16) : '-'} media=${media} keys=${keys.slice(0, 300)}`; } catch { return 'not json'; } };
console.log('===== FX =====');
for (const h of XS) { await probe('fx', `https://api.fxtwitter.com/2/profile/${h}/statuses`, { check: fxInfo }); }
for (const h of XS) { await probe('fx again', `https://api.fxtwitter.com/2/profile/${h}/statuses`, { check: fxInfo }); }
await probe('fx sample', `https://api.fxtwitter.com/2/profile/bhogleharsha/statuses`, { check: b => b.slice(0, 2500) });
console.log('===== public RSSHub =====');
const good = ['rsshub.ktachibana.party', 'rsshub.woodland.cafe', 'rsshub.cups.moe', 'rsshub.rssforever.com'];
for (const n of good) for (const h of XS) await probe('hub x ' + n, `https://${n}/twitter/user/${h}`);
await probe('hub x sample', `https://rsshub.cups.moe/twitter/user/bhogleharsha`, { check: b => b.slice(0, 2500) });
for (const n of good) { await probe('hub ig', `https://${n}/instagram/user/finshots.in`); await probe('hub picuki', `https://${n}/picuki/profile/finshots.in`); await probe('hub threads', `https://${n}/threads/zuck`); }
console.log('===== RSS-Bridge Twitter body =====');
await probe('rb x', `${RB}/?action=display&bridge=Twitter&context=By+username&u=bhogleharsha&format=Atom`, { check: b => b.replace(/\s+/g, ' ').slice(0, 1200) });
await probe('rb ig vishwa', `${RB}/?action=display&bridge=Instagram&context=Username&u=vishwa.trufit&media_type=all&format=Atom`, { check: b => b.replace(/\s+/g, ' ').slice(0, 900) });
await probe('ig vishwa page', `https://www.instagram.com/vishwa.trufit/`, { check: b => 'title=' + ((/<title>([^<]*)/.exec(b) || [])[1] || '').trim() + ' og=' + ((/og:description" content="([^"]*)/.exec(b) || [])[1] || '') });
console.log('===== Reddit =====');
for (const u of ['https://www.reddit.com/r/india.rss', 'https://www.reddit.com/r/india/.rss', 'https://www.reddit.com/r/india/new/.rss', 'https://www.reddit.com/r/india/hot.rss', 'https://reddit.com/r/india.rss', 'https://www.reddit.com/user/spez.rss', 'https://www.reddit.com/user/spez/.rss', 'https://www.reddit.com/user/spez/submitted.rss', 'https://old.reddit.com/r/india.rss', 'https://rss.reddit.com/r/india']) {
  await probe('reddit', u); await probe('reddit feedUA', u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RoutineFeedRefresh/1.0)' } });
}
for (const n of good) await probe('hub reddit', `https://${n}/reddit/subreddit/india`);
console.log('===== Substack =====');
const uas = { chrome: UA, feedly: 'Feedly/1.0 (+http://www.feedly.com/fetcher.html; like FeedFetcher-Google)', plain: 'Mozilla/5.0 (compatible; RoutineFeedRefresh/1.0)', curl: 'curl/8.5.0', none: '' };
for (const [k, ua] of Object.entries(uas)) await probe('substack ' + k, 'https://noahpinion.substack.com/feed', { headers: { 'User-Agent': ua, Accept: 'application/rss+xml, application/xml' } });
await probe('substack custom domain', 'https://www.slowboring.com/feed');
await probe('substack api', 'https://noahpinion.substack.com/api/v1/archive?sort=new&limit=5', { check: b => b.slice(0, 200) });
await probe('substack api2', 'https://substack.com/api/v1/profile/posts?profile_id=0&limit=5', { check: b => b.slice(0, 200) });
for (const n of good) await probe('hub substack', `https://${n}/substack/noahpinion`);
