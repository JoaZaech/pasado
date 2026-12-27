// Puts a vocabulary word into the form a sentence's gap needs, so the choices of a fill-the-gap task all fit
// the sentence ("Todavía no ___ el regalo": he elegido / he perdido / he comprado, not the infinitives).
// Browser global Fit, node module. Needs Conj.
(function (root) {
  const Conj = root.Conj || require('./conj.js');
  const ART = /^(el|la|los|las|un|una) /i;
  const base = es => es.replace(ART, '').split(' ');
  const low = s => s.toLowerCase();
  // A verb: an infinitive whose German meaning is one too ("popular" and "primer" end like verbs but are none).
  const isVerb = v => !ART.test(v.es) && !/^(ayer|anteayer)$/.test(v.es) && /(ar|er|ir|ír)(se)?$/.test(base(v.es)[0]) && /(en|ern|eln|tun|sein)$/.test(String(v.de).split(/[,;(]/)[0].trim());
  const inf = v => base(v.es)[0].replace(/se$/, '');
  const forms = verb => { // every form of a verb with the way to build it for another one
    const out = [];
    for (const t of Object.keys(Conj.TENSES)) for (const p of Conj.persons(t)) out.push([() => Conj.conjugate(verb, t, p), v => Conj.conjugate(v, t, p)]);
    out.push([() => Conj.participle(verb), v => Conj.participle(v)], [() => Conj.gerund(verb), v => Conj.gerund(v)]);
    return out;
  };
  // Only verbs the conjugator has in its list get conjugated: an unlisted one may be irregular (mentir: miento).
  const KNOWN = new Set(Conj.VERBS.map(v => v[0]));
  const known = v => isVerb(v) && KNOWN.has(inf(v));
  const stem = v => v.replace(/(ar|er|ir|ír)$/, '');
  // Which form of `verb` is `w`? Returns the way to build the same form of another verb.
  function match(verb, w) {
    const is = f => w === low(f) || w.startsWith(low(f) + ' ');
    for (const [mine, theirs] of forms(verb)) if (is(mine())) return theirs;
    // A compound of a verb the conjugator knows: suponer goes like poner.
    for (const [k] of Conj.VERBS) if (verb.length > k.length && verb.endsWith(k)) {
      const pre = verb.slice(0, -k.length);
      for (const [mine, theirs] of forms(k)) if (is(pre + mine())) return theirs;
    }
    // An irregular stem the conjugator does not know (agradezco, mintió): go by the longest matching ending.
    let best = null, len = 0;
    for (const [mine, theirs] of forms(verb)) {
      const f = low(mine()); if (f.includes(' ')) continue;
      const end = f.slice(stem(verb).length);
      if (end.length > len && w.split(' ')[0].endsWith(end)) { best = theirs; len = end.length; }
    }
    return best;
  }
  const plural = w => /[aeiouáéó]$/.test(w) ? w + 's' : /z$/.test(w) ? w.slice(0, -1) + 'ces' : /s$/.test(w) ? w : w + 'es';
  const cap = (s, like) => /^\p{Lu}/u.test(like) ? s[0].toUpperCase() + s.slice(1) : s;

  // target: the word the sentence was written for ({es, de, w}: w is its form in the sentence). other: another word.
  function fit(target, other) {
    const w = target.w || base(target.es).join(' ');
    if (other === target || other.es === target.es) return w;
    const tb = base(target.es), ob = base(other.es);
    let out = ob.join(' ');
    try {
      if (isVerb(target) && known(other)) {
        // "me alegré", "te preocupes": the pronoun stays, the verb behind it is matched.
        const pro = w.match(/^((?:me|te|se|nos|os|lo|la|le|los|las) )(.+)$/i), core = low(pro ? pro[2] : w), ti = inf(target), oi = inf(other);
        const enc = core.match(new RegExp('^' + ti + '(me|te|se|nos|os|lo|la|le|los|las)$')); // "invitarte"
        const build = enc ? () => oi + enc[1] : match(ti, core);
        if (build) out = (pro ? pro[1] : '') + [typeof build === 'function' && enc ? build() : build(oi)].concat(ob.slice(1)).join(' ');
      } else if (!isVerb(target) && !isVerb(other)) {
        const a = low(tb[0]), b = low(w.split(' ')[0]), o = ob[0];
        const fem = x => x.replace(/o$/, 'a');
        const head = b === a ? o : b === plural(a) ? plural(o) : b === fem(a) && a !== b ? fem(o) : b === plural(fem(a)) ? plural(fem(o)) : o;
        out = [head].concat(ob.slice(1)).join(' ');
      }
    } catch { /* a verb the conjugator cannot handle: its dictionary form */ }
    return cap(out, w);
  }
  const Fit = { fit, isVerb, known };
  root.Fit = Fit;
  if (typeof module !== 'undefined') module.exports = Fit;
})(typeof globalThis !== 'undefined' ? globalThis : this);
