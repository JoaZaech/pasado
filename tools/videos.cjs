// Collects embeddable short videos from the channels in content/video-channels.json into public/videos.json.
// Usage: node tools/videos.cjs [--seed] [--merge <url of a published videos.json>]
//   default: the 15 newest Shorts per channel (YouTube's feed), added to what public/videos.json already has
//   --seed:  also reads each channel's Shorts page, for up to 100 older ones
//   --merge: also keeps what the live site has, so a daily run accumulates
//   --recheck: tests every video already in the list again (after the rules changed)
// A channel id is stored without its "UC"; "UUSH" + id is that channel's playlist of all its Shorts.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'public/videos.json');
const channels = JSON.parse(fs.readFileSync(path.join(root, 'content/video-channels.json'), 'utf8'));
const KEEP = 150; // per channel, newest first
const arg = n => process.argv.includes(n);
const ID = /^[A-Za-z0-9_-]{11}$/;

const get = async (url, headers) => {
  try { const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) }); return r.ok ? await r.text() : ''; } catch { return ''; }
};
// Spanish only: the title must read as Spanish and must not read as English. Returns null when YouTube
// could not be asked (try again next run), false when the video cannot be embedded or is not Spanish.
const ES = /[¿¡ñáéíóú]|\b(el|la|los|las|un|una|de|del|que|qué|en|con|por|para|como|cómo|es|son|mi|tu|su|lo|se|no|sí|y|más|muy|esto|esta|este|cuando|porque|pero|hay|ser|estar|tengo|vamos|así|día|años?)\b/gi;
const EN = /\b(the|how|what|why|when|you|your|is|are|this|that|with|and|of|to|in|for|learn|spanish|say|don't|can|do|not|it|my|vs|english|word|words|mean|means|difference|between)\b/gi;
const spanish = title => { const es = (title.match(ES) || []).length, en = (title.match(EN) || []).length; return es >= 1 && en === 0; };
const usable = async id => {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`, { signal: AbortSignal.timeout(15000) });
    if (r.status !== 200) return r.status === 401 || r.status === 403 || r.status === 404 || r.status === 400 ? false : null;
    return spanish(String((await r.json()).title || ''));
  } catch { return null; }
};
const unique = a => [...new Set(a)];

(async () => {
  let old = { videos: [] };
  try { old = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
  const known = new Map(); // channel id -> video ids, newest first
  const names = (old.channels || []).map(c => c.id);
  const take = d => { for (const [v, c] of d.videos || []) if (ID.test(v) && d.channels[c]) (known.get(d.channels[c].id) || known.set(d.channels[c].id, []).get(d.channels[c].id)).push(v); };
  // The live list first: it holds what earlier daily runs added, newest first. If it cannot be read, stop
  // without writing, or one bad run would throw away everything collected so far.
  const at = process.argv.indexOf('--merge');
  if (at > 0) {
    let live = null;
    for (let i = 0; i < 3 && live === null; i++) {
      try {
        const r = await fetch(process.argv[at + 1], { signal: AbortSignal.timeout(20000) });
        if (r.status === 404) live = {}; // nothing published yet
        else if (r.ok) live = await r.json();
      } catch { /* try again */ }
    }
    if (live === null) { console.error('the published list could not be read; nothing written'); process.exit(1); }
    take(live);
  }
  if (names.length) take(old);
  const day = Math.floor(Date.now() / 864e5);

  let added = 0;
  const videos = [];
  for (const [ci, ch] of channels.entries()) {
    const list = 'UUSH' + ch.id;
    const feed = await get(`https://www.youtube.com/feeds/videos.xml?playlist_id=${list}`);
    let ids = [...feed.matchAll(/<yt:videoId>([^<]+)</g)].map(m => m[1]);
    if (arg('--seed')) {
      const page = await get(`https://www.youtube.com/playlist?list=${list}`, { 'Accept-Language': 'en', Cookie: 'CONSENT=YES+1; SOCS=CAI' });
      ids = ids.concat([...page.matchAll(/"videoId":"([A-Za-z0-9_-]{11})"/g)].map(m => m[1]));
    }
    let have = unique(known.get(ch.id) || []);
    // Videos get deleted or made private: test all with --recheck, else a tenth that moves on every day.
    const due = (_, i) => arg('--recheck') || i % 10 === day % 10;
    { const ok = []; for (const [i, id] of have.entries()) if (!due(id, i) || (await usable(id)) !== false) ok.push(id); have = ok; }
    const fresh = [];
    for (const id of unique(ids).filter(id => ID.test(id) && !have.includes(id))) if (await usable(id)) fresh.push(id);
    added += fresh.length;
    for (const id of fresh.concat(have).slice(0, KEEP)) videos.push([id, ci]);
    console.log(`${ch.name}: ${fresh.length} new, ${Math.min(KEEP, fresh.length + have.length)} in all`);
  }
  if (!videos.length) { console.error('no videos found, keeping the old file'); process.exit(0); }
  fs.writeFileSync(out, JSON.stringify({ channels: channels.map(c => ({ id: c.id, name: c.name, kind: c.kind })), videos }));
  console.log(`${videos.length} videos, ${added} new`);
})();
