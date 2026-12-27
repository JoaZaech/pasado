// Validates content/*.json and writes src/data/data.js. Run: node tools/build.cjs
// File kinds by prefix: vocab-*, sent-*, ctx-*, contrast-*, unit-NN. Anything else (syllabus.json) is ignored.
const fs = require('fs'), path = require('path');
const Conj = require('../js/conj.js');
const Core = require('../js/core.js');
const dir = path.join(__dirname, '..', 'content');
const errors = [], warnings = [];
const verbs = new Set(Conj.VERBS.map(v => v[0]));
const data = { vocab: [], sent: [], ctx: [], contrast: [], units: [] };
const seen = new Set(), seenVocab = new Map(), topics = new Set();

const str = (o, k, w) => { if (typeof o[k] !== 'string' || !o[k].trim()) { errors.push(`${w}: missing "${k}"`); return false; } return true; };
const dup = (id, w) => { if (seen.has(id)) errors.push(`${w}: duplicate "${id}"`); seen.add(id); };
const occurrences = (hay, needle) => (String(hay).match(new RegExp(`(?<![\\p{L}])${String(needle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'giu')) || []).length;
const words = s => String(s || '').trim().split(/\s+/).length;

// A sentence with an optional gap ("form") and an optional verb tag that the conjugator re-checks.
function sentence(it, w, needVerb) {
  if (!str(it, 'es', w) | !str(it, 'de', w)) return;
  if (words(it.es) > 12) errors.push(`${w}: ${words(it.es)} words, max 12`);
  if (needVerb && it.verb === undefined) errors.push(`${w}: needs verb/tense/person/form`);
  if (it.verb !== undefined) {
    if (!verbs.has(it.verb)) return errors.push(`${w}: verb "${it.verb}" not in verb list`);
    if (!Conj.TENSES[it.tense] || !Conj.persons(it.tense).includes(it.person)) return errors.push(`${w}: bad tense/person (${it.tense}/${it.person})`);
    const exp = Conj.conjugate(it.verb, it.tense, it.person);
    if (exp !== String(it.form).toLowerCase()) errors.push(`${w}: form "${it.form}" but conjugator says "${exp}"`);
  }
  if (it.form !== undefined) {
    if (!str(it, 'form', w)) return;
    const n = occurrences(it.es, it.form);
    if (n !== 1) errors.push(`${w}: form "${it.form}" must occur exactly once as whole words (found ${n})`);
  }
}

function vocabGroup(g, f, unit) {
  const w0 = `${f} [${g.topic}]`;
  str(g, 'topic', f); str(g, 'title', w0);
  if (!['noun', 'adj', 'verb', 'other'].includes(g.kind)) errors.push(`${w0}: kind must be noun|adj|verb|other`);
  if (topics.has(g.topic)) errors.push(`${w0}: duplicate topic`); topics.add(g.topic);
  if (!Array.isArray(g.items) || !g.items.length) return errors.push(`${w0}: no items`);
  const items = [];
  g.items.forEach((it, i) => {
    const w = `${w0} #${i} "${it.es}"`;
    if (!str(it, 'es', w) | !str(it, 'de', w) | !str(it, 'ex', w) | !str(it, 'exDe', w) | !str(it, 'w', w)) return;
    if (!occurrences(it.ex, it.w)) errors.push(`${w}: "w" ("${it.w}") must occur in "ex" as whole word(s)`);
    if (words(it.ex) > 12) errors.push(`${w}: example has ${words(it.ex)} words, max 12`);
    const key = Core.norm(it.es);
    if (seenVocab.has(key)) return warnings.push(`${w}: dropped, already in ${seenVocab.get(key)}`); // first one wins
    seenVocab.set(key, f); items.push(it);
  });
  if (items.length) data.vocab.push({ topic: g.topic, title: g.title, kind: g.kind, unit, items });
}

const TAG = /<[^>]*>/g, OK_TAG = /^<\/?(p|b|i|em|strong|h3|table|tr|th|td|ul|li|br)>$/;
function unit(u, f) {
  if (!Number.isInteger(u.n)) errors.push(`${f}: "n" must be an integer`);
  str(u, 'title', f); str(u, 'es', f);
  if (!['A2', 'B1'].includes(u.level)) errors.push(`${f}: level must be A2 or B1`);
  if (!Array.isArray(u.goals) || !u.goals.length || u.goals.some(g => typeof g !== 'string')) errors.push(`${f}: goals must be a list of strings`);
  if (!Array.isArray(u.grammar) || !u.grammar.length) errors.push(`${f}: grammar missing`);
  else u.grammar.forEach((g, i) => {
    const w = `${f} grammar #${i}`;
    if (!str(g, 'title', w) | !str(g, 'html', w)) return;
    for (const t of g.html.match(TAG) || []) if (!OK_TAG.test(t)) errors.push(`${w}: tag ${t} not allowed (plain p,b,i,em,strong,h3,table,tr,th,td,ul,li,br without attributes)`);
  });
  if (!Array.isArray(u.vocab) || !u.vocab.length) errors.push(`${f}: vocab missing`);
  else u.vocab.forEach(g => vocabGroup(g, f, u.n));
  if (u.tenses !== undefined && (!Array.isArray(u.tenses) || u.tenses.some(t => !Conj.TENSES[t]))) errors.push(`${f}: tenses must be a list of ${Object.keys(Conj.TENSES).join(', ')}`);
  const sid = 'u' + String(u.n).padStart(2, '0');
  if (!Array.isArray(u.sentences) || !u.sentences.length) errors.push(`${f}: sentences missing`);
  else {
    u.sentences.forEach((it, i) => { const w = `${f} sentences #${i} "${it.es}"`; sentence(it, w); dup('s:' + it.es, w); });
    data.sent.push({ group: sid, title: u.title, unit: u.n, items: u.sentences });
  }
  const d = u.dialog;
  if (!d || !Array.isArray(d.lines) || d.lines.length < 4 || !Array.isArray(d.questions) || !d.questions.length) errors.push(`${f}: dialog needs title, lines (4+) and questions`);
  else {
    str(d, 'title', f + ' dialog');
    d.lines.forEach((l, i) => { const w = `${f} dialog line #${i}`; str(l, 'who', w); str(l, 'es', w); str(l, 'de', w); });
    d.questions.forEach((q, i) => {
      const w = `${f} dialog question #${i}`;
      str(q, 'q', w);
      if (!Array.isArray(q.options) || q.options.length !== 3 || new Set(q.options).size !== 3 || !q.options.includes(q.answer)) errors.push(`${w}: needs 3 distinct options that include the answer`);
    });
  }
  data.units.push({ n: u.n, title: u.title, es: u.es, level: u.level, goals: u.goals, grammar: u.grammar, uses: u.uses || [], tenses: u.tenses || [], dialog: d });
}

const rank = f => f.startsWith('vocab-') ? 0 : 1; // thematic vocab files win duplicates over unit files
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
for (const f of files) {
  const kind = (f.match(/^(vocab|sent|ctx|contrast|unit)-/) || [])[1];
  if (!kind) continue;
  let g;
  try { g = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { errors.push(`${f}: invalid JSON: ${e.message}`); continue; }
  if (kind === 'unit') { unit(g, f); continue; }
  for (const group of Array.isArray(g) ? g : [g]) {
    if (!Array.isArray(group.items) || !group.items.length) { errors.push(`${f}: group without items`); continue; }
    if (kind === 'vocab') vocabGroup(group, f);
    else if (kind === 'sent') {
      str(group, 'group', f); str(group, 'title', f);
      group.items.forEach((it, i) => { const w = `${f} [${group.group}] #${i} "${it.es}"`; sentence(it, w); dup('s:' + it.es, w); });
      data.sent.push(group);
    } else if (kind === 'ctx') {
      group.items.forEach((it, i) => { const w = `${f} #${i} "${it.es}"`; sentence(it, w, true); dup('x:' + it.es, w); });
      data.ctx.push(...group.items);
    } else {
      group.items.forEach((it, i) => {
        const w = `${f} #${i} "${it.es}"`;
        str(it, 'es', w); str(it, 'de', w); str(it, 'why', w); dup('c:' + it.es, w);
        if ((it.es || '').split('___').length !== 2) errors.push(`${w}: needs exactly one ___`);
        if (!Array.isArray(it.options) || it.options.length < 2 || it.options.length > 3 || new Set(it.options).size !== it.options.length) errors.push(`${w}: options must be 2-3 distinct strings`);
        else if (!it.options.includes(it.answer)) errors.push(`${w}: answer not in options`);
      });
      data.contrast.push(...group.items);
    }
  }
}
data.units.sort((a, b) => a.n - b.n);
for (const u of data.units) for (const t of u.uses) if (!topics.has(t)) errors.push(`unit ${u.n}: uses unknown vocab topic "${t}"`);

if (process.argv.includes('--warnings')) console.log(warnings.join('\n'));
if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} error(s)`); process.exit(1); }
fs.mkdirSync(path.join(__dirname, '..', 'src', 'data'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'data.js'), 'export default ' + JSON.stringify(data) + ';\n');
const n = a => a.reduce((s, g) => s + g.items.length, 0);
// Exam practice (content/exam/*.json): one entry per unit with a reading text, a writing task and a speaking
// task. Written to public/exam.json, which the app loads when the page is opened.
{
  const xdir = path.join(dir, 'exam'), exam = {};
  const str = (v, what) => { if (typeof v !== 'string' || !v.trim()) throw new Error(what + ' missing'); };
  for (const f of fs.existsSync(xdir) ? fs.readdirSync(xdir).filter(f => f.endsWith('.json')).sort() : []) {
    try {
      for (const e of JSON.parse(fs.readFileSync(path.join(xdir, f), 'utf8'))) {
        if (!data.units.some(u => u.n === e.unit)) throw new Error('unknown unit ' + e.unit);
        str(e.read.title, 'read.title'); str(e.read.text, 'read.text'); str(e.write.task, 'write.task'); str(e.write.model, 'write.model'); str(e.speak.task, 'speak.task'); str(e.speak.model, 'speak.model');
        for (const q of e.read.questions) { str(q.q, 'question'); if (!Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.answer) || !q.options[q.answer]) throw new Error(`unit ${e.unit}: question without a valid answer`); }
        for (const l of [e.write.points, e.write.check, e.speak.points]) if (!Array.isArray(l) || !l.length) throw new Error(`unit ${e.unit}: empty list`);
        for (const ph of e.speak.phrases) { str(ph.es, 'phrase'); str(ph.de, 'phrase'); }
        exam[e.unit] = e;
      }
    } catch (e) { errors.push(`exam/${f}: ${e.message}`); }
  }
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  fs.writeFileSync(path.join(__dirname, '..', 'public', 'exam.json'), JSON.stringify(exam));
  console.log(`exam practice for ${Object.keys(exam).length} units`);
}
console.log(`ok: ${n(data.vocab)} vocab, ${n(data.sent)} sentences, ${data.ctx.length} verb contexts, ${data.contrast.length} contrast, ${data.units.length} units` + (warnings.length ? `, ${warnings.length} duplicate words dropped (--warnings lists them)` : ''));
