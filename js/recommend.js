// The video feed's recommender. Browser global Rec, node module.
// It works like a small version of a short-video ranker:
//   candidates  every video of the chosen kind you have not seen (all of them again once none is left)
//   scoring     per channel, how much of its videos you watch. Each channel keeps two sums, a (watched share)
//               and b (skipped share); the score is drawn at random around a / (a + b), wide while little is
//               known. That is Thompson sampling: channels you like come often, unknown ones get their chance.
//   re-ranking  a channel shown in the last two slots is held back (twice in a row: almost never a third time),
//               and newer videos of a channel go first.
(function (root) {
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const sums = t => ({ a: t && t.a > 0 ? t.a : 0, b: t && t.b > 0 ? t.b : 0 });

  // One impression: seconds watched of a video of `duration` seconds (0 if unknown), and whether it was liked.
  // Under two seconds is a skip; watching it through (or twice) counts fully. Older impressions fade.
  function learn(taste, channel, watched, duration, liked) {
    const t = sums(taste[channel]);
    const r = watched < 2 ? 0 : clamp(watched / (duration > 0 ? duration : 30), 0, 1);
    return Object.assign({}, taste, { [channel]: { a: t.a * 0.97 + r + (liked ? 2 : 0), b: t.b * 0.97 + (1 - r) } });
  }
  function gauss(rnd) { return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()); }
  function score(t, rnd) {
    const a = sums(t).a + 1, b = sums(t).b + 1, mean = a / (a + b);
    return mean + gauss(rnd) * Math.sqrt((mean * (1 - mean)) / (a + b + 1));
  }
  // videos: [[id, channelIndex]], newest first inside a channel. skip: ids not to show (seen or already queued).
  // recent: channel indexes of the last slots. Returns the index of the next video, or -1 if there is none.
  function pick(videos, channels, taste, skip, recent, kind, rnd) {
    rnd = rnd || Math.random;
    const of = fresh => {
      const by = new Map();
      videos.forEach(([id, c], i) => {
        if (!channels[c] || (kind !== 'all' && channels[c].kind !== kind) || (fresh && skip.has(id))) return;
        (by.get(c) || by.set(c, []).get(c)).push(i);
      });
      return by;
    };
    let by = of(true);
    if (!by.size) by = of(false); // everything seen: start over
    let best = -1, top = -Infinity;
    for (const c of by.keys()) {
      const again = recent.slice(-2).filter(x => x === c).length; // 0, 1 or 2 of the last two slots
      const s = score(taste[channels[c].name], rnd) * (by.size > 1 ? [1, 0.5, 0.05][again] : 1);
      if (s > top) { top = s; best = c; }
    }
    if (best < 0) return -1;
    const list = by.get(best);
    return list[Math.floor(rnd() * rnd() * Math.min(5, list.length))]; // one of the newest five, the newest most likely
  }

  const Rec = { learn, pick };
  root.Rec = Rec;
  if (typeof module !== 'undefined') module.exports = Rec;
})(typeof globalThis !== 'undefined' ? globalThis : this);
