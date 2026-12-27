// Reads the podcast feeds in content/podcasts.json and writes the newest episodes to public/podcasts.json.
// Usage: node tools/podcasts.cjs      (a feed that fails keeps its episodes from the last run)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const out = path.join(root, 'public/podcasts.json');
const shows = JSON.parse(fs.readFileSync(path.join(root, 'content/podcasts.json'), 'utf8'));
const KEEP = 25; // episodes per show

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(\w+);/g, (m, n) => ENT[n] ?? m).replace(/\s+/g, ' ').trim();
const tag = (item, name) => text((item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)) || [])[1]);
const https = u => (/^https:\/\/[^\s"<>]+$/.test(u) ? u : ''); // only plain https links reach the page
function minutes(d) { // "1:02:03", "45:10" or seconds
  const p = String(d).split(':').map(Number);
  if (!p.length || p.some(n => !Number.isFinite(n))) return 0;
  return Math.round(p.reduce((s, n) => s * 60 + n, 0) / 60);
}

(async () => {
  let old = { shows: [], episodes: [] };
  try { old = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* first run */ }
  const episodes = [];
  for (const [si, show] of shows.entries()) {
    let xml = '';
    try { const r = await fetch(show.feed, { signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'podcast-list/1.0' } }); if (r.ok) xml = await r.text(); } catch { /* keep old */ }
    const list = [];
    for (const item of xml.split(/<item[\s>]/).slice(1, KEEP + 1)) {
      const title = tag(item, 'title').slice(0, 160);
      const audio = https(text((item.match(/<enclosure[^>]*\burl="([^"]+)"/) || [])[1]));
      const url = https(tag(item, 'link')) || audio;
      const day = Math.floor(Date.parse(tag(item, 'pubDate')) / 864e5);
      if (!title || !url || !Number.isFinite(day)) continue;
      const id = crypto.createHash('sha1').update(show.feed + '|' + (tag(item, 'guid') || url)).digest('hex').slice(0, 12);
      list.push([si, id, title, day, minutes(tag(item, 'itunes:duration')), url]);
    }
    if (!list.length) { // feed down or changed: keep what we had for this show
      const was = old.shows.findIndex(s => s.name === show.name);
      for (const e of old.episodes) if (e[0] === was) list.push([si, ...e.slice(1)]);
      console.warn(`${show.name}: feed gave nothing, kept ${list.length}`);
    } else console.log(`${show.name}: ${list.length}`);
    episodes.push(...list);
  }
  if (!episodes.length) { console.error('no episodes found, keeping the old file'); process.exit(0); }
  fs.writeFileSync(out, JSON.stringify({ shows: shows.map(({ name, level, note }) => ({ name, level, note })), episodes }));
  console.log(`${episodes.length} episodes`);
})();
