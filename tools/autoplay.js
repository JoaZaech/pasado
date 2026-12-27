// Dev helper, not shipped: lets a robot play sessions with correct answers.
// In the dev server's console: eval(await (await fetch('/tools/autoplay.js')).text()); await autoplay(500)
window.autoplay = async function (max) {
  const log = [], sleep = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), txt = s => (q(s) ? q(s).textContent.trim() : '');
  const allV = [...DATA.vocab.flatMap(g => g.items), ...Conj.VERBS.map(([es, de]) => ({ es, de }))];
  const allS = DATA.sent.flatMap(g => g.items).concat(DATA.units.flatMap(u => u.dialog.lines));
  const allX = DATA.ctx.concat(allS.filter(s => s.verb));
  const re = f => new RegExp(`(?<![\\p{L}])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu');
  const gapped = (text, form) => text.replace(re(form), '').replace(/\s+/g, ' ').trim();
  const flat = s => s.replace(/\s+/g, ' ').trim();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const type = async v => { const i = q('#ans'); setter.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(30); q('[data-a=check]').click(); };
  const opt = t => { const b = [...document.querySelectorAll('[data-opt]')].find(b => t.includes(b.textContent.trim())); if (b) b.click(); else { log[log.length - 1] += ' NOOPT ' + t; q('[data-opt]').click(); } };
  for (let i = 0; i < max; i++) {
    await sleep(40);
    if (q('[data-sum]')) { log.push('SUMMARY ' + q('[data-sum-stats]').innerText.replace(/\n/g, ' ')); break; }
    if (q('#nextBtn')) { log[log.length - 1] += ' -> ' + txt('[data-fb-title]'); q('#nextBtn').click(); continue; }
    if (q('[data-a=intro]')) { q('[data-a=intro]').click(); continue; }
    if (!q('[data-tag]')) { log.push('NOTASK'); break; }
    const tag = txt('[data-tag]'), sent = flat(txt('[data-sent]').replace('Lücke', ' ')), cur = E.S.cur; // the gap carries a screen-reader label
    log.push(tag);
    if (tag === 'Welches Wort passt?') opt(allV.filter(v => v.de === txt('[data-pron]')).flatMap(v => [v.w, v.es]));
    else if (tag === 'Was bedeutet das Wort?') opt([allV.find(v => v.es === txt('[data-es]')).de]);
    else if (tag === 'Ergänze das Wort' || tag === 'Hör zu und ergänze') { const it = allV.find(v => v.ex && gapped(v.ex, v.w) === sent) || allX.find(x => gapped(x.es, x.form) === sent); await type(it.w || it.form); }
    else if (tag === 'Welche Form passt?') opt([DATA.contrast.find(c => flat(c.es.replace('___', '')) === sent).answer]);
    else if (tag === 'Welche Form?') { const [inf, t, p] = q('[data-kform]').dataset.kform.split('|'); await type(Conj.conjugate(inf, t, +p)); }
    else if (tag === 'Setz das Verb ein') await type(allX.find(x => gapped(x.es, x.form) === sent).form);
    else if (tag === 'Ergänze den Satz') await type(allS.find(x => x.form && gapped(x.es, x.form) === sent).form);
    else if (tag === 'Übersetze ins Spanische') { const d = txt('[data-word]') || sent; await type((allV.find(v => v.de === d) || allS.find(s => s.de === d)).es); }
    else if (tag === 'Schreib, was du hörst') await type(q('[data-say]').dataset.say);
    else if (tag.startsWith('Sag') || tag.startsWith('Lies')) { q('[data-a=noMic]').click(); log[log.length - 1] += ' (noMic)'; }
    else if (tag.startsWith('Bau')) {
      for (const w of Core.norm(cur.it.es).split(' ')) { const b = [...document.querySelectorAll('[data-tile]:not(.invisible)')].find(b => b.textContent === w); if (!b) { log[log.length - 1] += ' NOTILE ' + w; break; } b.click(); await sleep(20); }
      q('[data-a=checkTiles]').click();
    } else log[log.length - 1] += ' UNKNOWN';
  }
  return log;
};
