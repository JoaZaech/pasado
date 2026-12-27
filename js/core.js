// Pure logic: spaced-repetition scheduling and answer checking. Browser global Core, node module.
(function (root) {
  const DAY = 864e5;
  // Local calendar day number, so "due" flips at local midnight.
  function today(now) {
    const d = now ? new Date(now) : new Date();
    return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / DAY);
  }
  // SM-2 style. q: 0 = wrong, 1 = right with a slip, 2 = right. State: i interval(days), e ease, r streak, l lapses, d due day.
  function grade(s, q, t) {
    s = s ? Object.assign({}, s) : { i: 0, e: 2.5, r: 0, l: 0 };
    if (q === 0) { s.r = s.i >= 7 ? 1 : 0; s.i = 1; // a card that sat well does not start from zero
      s.e = Math.max(1.3, s.e - 0.2); s.l++; }
    else {
      s.r++;
      if (q === 1) s.e = Math.max(1.3, s.e - 0.15);
      s.i = s.r === 1 ? 1 : s.r === 2 ? 3 : Math.max(s.i + 1, Math.round(s.i * (q === 1 ? 1.2 : s.e)));
      s.i = Math.min(s.i, 365);
    }
    s.d = t + s.i;
    return s;
  }

  const norm = s => String(s).toLowerCase().replace(/[¿¡?!.,;:"“”«»…()—–]/g, ' ').replace(/\s+/g, ' ').trim();
  // Drop accents but keep ñ (año/ano are different words).
  const stripAcc = s => s.replace(/ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'ñ');
  function lev(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  const SUBJ = /^(yo|tú|tu|él|el|ella|usted|nosotros|nosotras|vosotros|vosotras|ellos|ellas|ustedes) /;
  // Returns {q, note}. strict: verb forms, where a typo is a wrong form; accents alone still count as a slip.
  function check(input, expected, strict) {
    let a = norm(input); const b = norm(expected);
    if (strict && a !== b) a = a.replace(SUBJ, '');
    if (!a) return { q: 0 };
    if (a === b) return { q: 2 };
    if (stripAcc(a) === stripAcc(b)) return { q: 1, note: 'Richtig, aber achte auf die Akzente.' };
    if (strict) return { q: 0 };
    const art = b.match(/^(el|la|los|las) (.+)$/);
    const mine = a.match(/^(el|la|los|las) /);
    if (art && mine && mine[1] !== art[1]) return { q: 0 }; // wrong gender is never a typo
    if (art && stripAcc(a) === stripAcc(art[2])) return { q: 1, note: 'Richtig, merk dir den Artikel dazu.' };
    if (b.length > 5 && lev(stripAcc(a), stripAcc(b)) <= (b.length > 14 ? 2 : 1)) return { q: 1, note: 'Fast: kleiner Tippfehler.' };
    return { q: 0 };
  }
  // Share of expected words that the speech recogniser heard (accent-insensitive).
  function speechScore(heard, expected) {
    const h = stripAcc(norm(heard)).split(' ');
    const e = stripAcc(norm(expected)).split(' ');
    let hit = 0;
    for (const w of e) { const i = h.indexOf(w); if (i >= 0) { hit++; h.splice(i, 1); } }
    return hit / e.length;
  }

  const Core = { today, grade, norm, stripAcc, lev, check, speechScore };
  root.Core = Core;
  if (typeof module !== 'undefined') module.exports = Core;
})(typeof globalThis !== 'undefined' ? globalThis : this);
