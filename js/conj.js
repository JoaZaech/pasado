// Spanish conjugator: rules + irregular overrides. Works in browser (global Conj) and node.
(function (root) {
  // [infinitive, German]. Verb-tagged sentences in content/ may only use verbs from this list.
  const VERBS = [
    ['ser', 'sein (Eigenschaft)'], ['estar', 'sein (Zustand, Ort)'], ['tener', 'haben'], ['haber', 'haben (Hilfsverb); geben (hay)'],
    ['hacer', 'machen, tun'], ['ir', 'gehen, fahren'], ['poder', 'können'], ['decir', 'sagen'], ['ver', 'sehen'], ['dar', 'geben'],
    ['saber', 'wissen'], ['querer', 'wollen; lieben'], ['venir', 'kommen'], ['poner', 'setzen, stellen, legen'], ['salir', 'ausgehen, hinausgehen'],
    ['traer', 'bringen, mitbringen'], ['conducir', 'fahren (Auto)'], ['andar', 'gehen, laufen (umhergehen)'],
    ['hablar', 'sprechen'], ['comer', 'essen'], ['vivir', 'leben, wohnen'], ['trabajar', 'arbeiten'], ['estudiar', 'lernen, studieren'],
    ['comprar', 'kaufen'], ['tomar', 'nehmen; trinken'], ['llamar', 'anrufen, rufen'], ['mirar', 'anschauen'], ['escuchar', 'zuhören, hören'],
    ['viajar', 'reisen'], ['visitar', 'besuchen'], ['aprender', 'lernen'], ['beber', 'trinken'], ['recibir', 'bekommen, erhalten'],
    ['decidir', 'entscheiden'], ['olvidar', 'vergessen'], ['recordar', 'sich erinnern'], ['ayudar', 'helfen'], ['necesitar', 'brauchen'],
    ['esperar', 'warten; hoffen'], ['cocinar', 'kochen'], ['caminar', 'zu Fuß gehen'], ['manejar', 'fahren (Auto, LatAm)'], ['pasar', 'verbringen; passieren'],
    ['llegar', 'ankommen'], ['pagar', 'bezahlen'], ['jugar', 'spielen'], ['buscar', 'suchen'], ['sacar', 'herausnehmen'],
    ['empezar', 'anfangen'], ['almorzar', 'zu Mittag essen'], ['leer', 'lesen'], ['creer', 'glauben'], ['oír', 'hören'], ['caer', 'fallen'],
    ['dormir', 'schlafen'], ['morir', 'sterben'], ['pedir', 'bitten; bestellen'], ['sentir', 'fühlen; bedauern'], ['seguir', 'folgen; weitermachen'],
    ['preferir', 'bevorzugen'], ['servir', 'servieren; dienen'], ['repetir', 'wiederholen'],
    ['conocer', 'kennen, kennenlernen'], ['pensar', 'denken'], ['encontrar', 'finden'], ['volver', 'zurückkehren'], ['entender', 'verstehen'],
    ['perder', 'verlieren; verpassen'], ['escribir', 'schreiben'], ['abrir', 'öffnen'], ['romper', 'kaputt machen, zerbrechen'], ['cerrar', 'schließen'],
    ['levantarse', 'aufstehen'], ['quedarse', 'bleiben'], ['acostarse', 'ins Bett gehen'], ['despertarse', 'aufwachen'], ['bañarse', 'baden, duschen'],
    ['divertirse', 'Spaß haben'], ['sentirse', 'sich fühlen'], ['irse', 'weggehen'],
    ['llevar', 'tragen; mitnehmen'], ['dejar', 'lassen; verlassen'], ['preguntar', 'fragen'], ['contestar', 'antworten'], ['terminar', 'beenden, aufhören'],
    ['cambiar', 'ändern, wechseln'], ['ganar', 'gewinnen; verdienen'], ['usar', 'benutzen'], ['intentar', 'versuchen'], ['subir', 'hinaufgehen; steigen'],
    ['bajar', 'hinuntergehen; sinken'], ['mandar', 'schicken'], ['explicar', 'erklären'], ['contar', 'erzählen; zählen'], ['mostrar', 'zeigen'],
    ['conseguir', 'bekommen, schaffen'], ['ofrecer', 'anbieten'], ['parecer', 'scheinen, wirken'], ['nacer', 'geboren werden'], ['crecer', 'wachsen; aufwachsen'],
    ['deber', 'müssen, sollen; schulden'], ['tocar', 'berühren; spielen (Instrument)'], ['entrar', 'hineingehen'], ['limpiar', 'putzen'], ['cenar', 'zu Abend essen'],
    ['desayunar', 'frühstücken'], ['descansar', 'sich ausruhen'], ['enseñar', 'beibringen; zeigen'], ['permitir', 'erlauben'], ['compartir', 'teilen'],
    ['correr', 'rennen, laufen'], ['vender', 'verkaufen'],
    ['vestirse', 'sich anziehen'], ['ponerse', 'sich anziehen; werden'], ['casarse', 'heiraten'], ['llamarse', 'heißen'], ['acordarse', 'sich erinnern (an)'],
    ['preocuparse', 'sich Sorgen machen'], ['mudarse', 'umziehen'], ['sentarse', 'sich setzen'], ['lavarse', 'sich waschen']
  ];
  const TENSES = {
    pres: { es: 'Presente', de: 'Gegenwart' },
    prog: { es: 'Estar + gerundio', de: 'gerade dabei sein' },
    indef: { es: 'Indefinido', de: 'abgeschlossene Handlung' },
    imperf: { es: 'Imperfecto', de: 'Gewohnheit, Beschreibung' },
    perf: { es: 'Perfecto', de: 'he + Partizip' },
    plus: { es: 'Pluscuamperfecto', de: 'había + Partizip' },
    fut: { es: 'Futuro', de: 'Zukunft' },
    cond: { es: 'Condicional', de: 'würde …' },
    imp: { es: 'Imperativo', de: 'Aufforderung' },
    subj: { es: 'Subjuntivo', de: 'Wunsch, Zweifel, Gefühl' },
    futp: { es: 'Futuro perfecto', de: 'wird … haben' }
  };
  const PRONOUNS = ['yo', 'tú', 'él/ella/usted', 'nosotros', 'vosotros', 'ellos/ustedes'];
  const REFL = ['me', 'te', 'se', 'nos', 'os', 'se'];
  // Persons a tense is drilled in. Imperativo: tú, usted, ustedes (affirmative only).
  const persons = t => t === 'imp' ? [1, 2, 5] : [0, 1, 2, 3, 4, 5];

  const HE = ['he', 'has', 'ha', 'hemos', 'habéis', 'han'];
  const HABIA = ['había', 'habías', 'había', 'habíamos', 'habíais', 'habían'];
  const HABRE = ['habré', 'habrás', 'habrá', 'habremos', 'habréis', 'habrán'];
  const ESTOY = ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están'];

  const STRONG = { tener: 'tuv', estar: 'estuv', andar: 'anduv', poder: 'pud', poner: 'pus', saber: 'sup', hacer: 'hic', querer: 'quis', venir: 'vin', haber: 'hub', decir: 'dij', traer: 'traj', conducir: 'conduj' };
  const FULL_INDEF = {
    ser: ['fui', 'fuiste', 'fue', 'fuimos', 'fuisteis', 'fueron'],
    ir: ['fui', 'fuiste', 'fue', 'fuimos', 'fuisteis', 'fueron'],
    dar: ['di', 'diste', 'dio', 'dimos', 'disteis', 'dieron'],
    ver: ['vi', 'viste', 'vio', 'vimos', 'visteis', 'vieron']
  };
  const FULL_IMPERF = {
    ser: ['era', 'eras', 'era', 'éramos', 'erais', 'eran'],
    ir: ['iba', 'ibas', 'iba', 'íbamos', 'ibais', 'iban'],
    ver: ['veía', 'veías', 'veía', 'veíamos', 'veíais', 'veían']
  };
  const FULL_PRES = {
    ser: ['soy', 'eres', 'es', 'somos', 'sois', 'son'],
    estar: ESTOY,
    ir: ['voy', 'vas', 'va', 'vamos', 'vais', 'van'],
    haber: HE,
    dar: ['doy', 'das', 'da', 'damos', 'dais', 'dan'],
    ver: ['veo', 'ves', 've', 'vemos', 'veis', 'ven'],
    oír: ['oigo', 'oyes', 'oye', 'oímos', 'oís', 'oyen']
  };
  const FULL_SUBJ = {
    ser: ['sea', 'seas', 'sea', 'seamos', 'seáis', 'sean'],
    estar: ['esté', 'estés', 'esté', 'estemos', 'estéis', 'estén'],
    ir: ['vaya', 'vayas', 'vaya', 'vayamos', 'vayáis', 'vayan'],
    haber: ['haya', 'hayas', 'haya', 'hayamos', 'hayáis', 'hayan'],
    saber: ['sepa', 'sepas', 'sepa', 'sepamos', 'sepáis', 'sepan'],
    dar: ['dé', 'des', 'dé', 'demos', 'deis', 'den'],
    ver: ['vea', 'veas', 'vea', 'veamos', 'veáis', 'vean'],
    oír: ['oiga', 'oigas', 'oiga', 'oigamos', 'oigáis', 'oigan']
  };
  const PRES_YO = { tener: 'tengo', venir: 'vengo', hacer: 'hago', poner: 'pongo', salir: 'salgo', traer: 'traigo', caer: 'caigo', decir: 'digo', conocer: 'conozco', conducir: 'conduzco', saber: 'sé', seguir: 'sigo', conseguir: 'consigo', ofrecer: 'ofrezco', parecer: 'parezco', nacer: 'nazco', crecer: 'crezco' };
  const PRES_IE = ['querer', 'pensar', 'empezar', 'entender', 'perder', 'cerrar', 'preferir', 'sentir', 'divertir', 'despertar', 'tener', 'venir', 'sentar'];
  const PRES_UE = ['poder', 'recordar', 'almorzar', 'dormir', 'morir', 'encontrar', 'volver', 'acostar', 'contar', 'mostrar', 'acordar'];
  const PRES_I = ['pedir', 'seguir', 'servir', 'repetir', 'decir', 'conseguir', 'vestir'];
  // -ir verbs whose stem vowel also closes in indefinido 3rd persons, gerundio and subjuntivo nosotros/vosotros.
  const E_TO_I = ['pedir', 'sentir', 'seguir', 'preferir', 'servir', 'repetir', 'divertir', 'conseguir', 'vestir', 'decir', 'venir'];
  const O_TO_U = ['dormir', 'morir', 'poder'];
  const FUT_STEM = { tener: 'tendr', poder: 'podr', poner: 'pondr', saber: 'sabr', hacer: 'har', decir: 'dir', querer: 'querr', venir: 'vendr', salir: 'saldr', haber: 'habr', oír: 'oir' };
  const PART = { hacer: 'hecho', decir: 'dicho', ver: 'visto', poner: 'puesto', volver: 'vuelto', escribir: 'escrito', abrir: 'abierto', romper: 'roto', morir: 'muerto' };
  const IMP_TU = { decir: 'di', hacer: 'haz', ir: 've', poner: 'pon', salir: 'sal', ser: 'sé', tener: 'ten', venir: 'ven' };

  function replaceLast(s, from, to) {
    const i = s.lastIndexOf(from);
    return i < 0 ? s : s.slice(0, i) + to + s.slice(i + from.length);
  }
  const vowelStem = (v, stem) => v === 'oír' || /[aeo]$/.test(stem); // leer, creer, caer, traer, oír

  function participle(v) {
    if (PART[v]) return PART[v];
    const stem = v.slice(0, -2);
    if (v.endsWith('ar')) return stem + 'ado';
    return stem + (vowelStem(v, stem) ? 'ído' : 'ido');
  }

  function gerund(v) {
    if (v === 'ir') return 'yendo';
    let stem = v.slice(0, -2);
    if (v.endsWith('ar')) return stem + 'ando';
    if (vowelStem(v, stem)) return stem + 'yendo';
    if (E_TO_I.includes(v)) stem = replaceLast(stem, 'e', 'i');
    if (O_TO_U.includes(v)) stem = replaceLast(stem, 'o', 'u');
    return stem + 'iendo';
  }

  function pres(v, p) {
    if (FULL_PRES[v]) return FULL_PRES[v][p];
    if (p === 0 && PRES_YO[v]) return PRES_YO[v];
    let stem = v.slice(0, -2);
    if (p !== 3 && p !== 4) {
      if (PRES_IE.includes(v)) stem = replaceLast(stem, 'e', 'ie');
      else if (PRES_UE.includes(v)) stem = replaceLast(stem, 'o', 'ue');
      else if (PRES_I.includes(v)) stem = replaceLast(stem, 'e', 'i');
      else if (v === 'jugar') stem = 'jueg';
    }
    const e = v.endsWith('ar') ? ['o', 'as', 'a', 'amos', 'áis', 'an']
      : v.endsWith('er') ? ['o', 'es', 'e', 'emos', 'éis', 'en'] : ['o', 'es', 'e', 'imos', 'ís', 'en'];
    return stem + e[p];
  }

  function subj(v, p) {
    if (FULL_SUBJ[v]) return FULL_SUBJ[v][p];
    const ar = v.endsWith('ar');
    let stem;
    if (PRES_YO[v]) stem = PRES_YO[v].slice(0, -1);
    else {
      stem = v.slice(0, -2);
      if (p !== 3 && p !== 4) {
        if (PRES_IE.includes(v)) stem = replaceLast(stem, 'e', 'ie');
        else if (PRES_UE.includes(v)) stem = replaceLast(stem, 'o', 'ue');
        else if (PRES_I.includes(v)) stem = replaceLast(stem, 'e', 'i');
        else if (v === 'jugar') stem = 'jueg';
      } else if (v.endsWith('ir')) { // sintamos, pidamos, durmamos
        if (PRES_IE.includes(v) || PRES_I.includes(v)) stem = replaceLast(stem, 'e', 'i');
        else if (PRES_UE.includes(v)) stem = replaceLast(stem, 'o', 'u');
      }
      if (ar) stem = stem.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/z$/, 'c'); // busque, llegue, empiece
    }
    return stem + (ar ? ['e', 'es', 'e', 'emos', 'éis', 'en'] : ['a', 'as', 'a', 'amos', 'áis', 'an'])[p];
  }

  function indef(v, p) {
    if (FULL_INDEF[v]) return FULL_INDEF[v][p];
    if (STRONG[v]) {
      const s = STRONG[v];
      if (v === 'hacer' && p === 2) return 'hizo';
      return s + ['e', 'iste', 'o', 'imos', 'isteis', s.endsWith('j') ? 'eron' : 'ieron'][p];
    }
    let stem = v.slice(0, -2);
    if (v.endsWith('ar')) {
      if (p === 0) return stem.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/z$/, 'c') + 'é';
      return stem + [, 'aste', 'ó', 'amos', 'asteis', 'aron'][p];
    }
    if (vowelStem(v, stem)) return stem + ['í', 'íste', 'yó', 'ímos', 'ísteis', 'yeron'][p];
    if (p === 2 || p === 5) {
      if (E_TO_I.includes(v)) stem = replaceLast(stem, 'e', 'i');
      if (O_TO_U.includes(v)) stem = replaceLast(stem, 'o', 'u');
    }
    return stem + ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'][p];
  }

  function imperf(v, p) {
    if (FULL_IMPERF[v]) return FULL_IMPERF[v][p];
    const stem = v.slice(0, -2);
    return stem + (v.endsWith('ar')
      ? ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban']
      : ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'])[p];
  }

  const fut = (v, p) => (FUT_STEM[v] || v) + ['é', 'ás', 'á', 'emos', 'éis', 'án'][p];
  const cond = (v, p) => (FUT_STEM[v] || v) + ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'][p];
  const imp = (v, p) => p === 1 ? (IMP_TU[v] || pres(v, 2)) : subj(v, p);

  // Write the accent that keeps the stress where it was once a pronoun is attached: levanta + te -> levántate.
  const ACC = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };
  function stressMark(w) {
    if (/[áéíóú]/.test(w)) return w;
    const nuclei = []; // [start, end) of each syllable nucleus
    for (let i = 0; i < w.length; i++) {
      const silentU = w[i] === 'u' && i > 0 && (w[i - 1] === 'q' || (w[i - 1] === 'g' && /[ei]/.test(w[i + 1] || '')));
      if (!/[aeiou]/.test(w[i]) || silentU) continue;
      const last = nuclei[nuclei.length - 1];
      const strong = c => /[aeo]/.test(c);
      if (last && last[1] === i && !(strong(w[i]) && strong(w[i - 1]))) last[1] = i + 1; // diphthong
      else nuclei.push([i, i + 1]);
    }
    if (nuclei.length < 2) return w; // pon + te -> ponte
    const n = nuclei[/[aeiouns]$/.test(w) ? nuclei.length - 2 : nuclei.length - 1];
    let at = n[1] - 1;
    for (let i = n[0]; i < n[1]; i++) if (/[aeo]/.test(w[i])) at = i;
    return w.slice(0, at) + ACC[w[at]] + w.slice(at + 1);
  }

  // conjugate('levantarse','indef',0) -> 'me levanté'
  function conjugate(inf, tense, p) {
    const refl = inf.endsWith('se');
    const v = refl ? inf.slice(0, -2) : inf;
    if (!persons(tense).includes(p)) throw new Error(`no person ${p} in ${tense}`);
    if (tense === 'imp') { const f = imp(v, p); return refl ? stressMark(f) + REFL[p] : f; }
    let form;
    if (tense === 'pres') form = pres(v, p);
    else if (tense === 'prog') form = ESTOY[p] + ' ' + gerund(v);
    else if (tense === 'indef') form = indef(v, p);
    else if (tense === 'imperf') form = imperf(v, p);
    else if (tense === 'perf') form = HE[p] + ' ' + participle(v);
    else if (tense === 'plus') form = HABIA[p] + ' ' + participle(v);
    else if (tense === 'fut') form = fut(v, p);
    else if (tense === 'cond') form = cond(v, p);
    else if (tense === 'subj') form = subj(v, p);
    else if (tense === 'futp') form = HABRE[p] + ' ' + participle(v);
    else throw new Error('unknown tense ' + tense);
    return refl ? REFL[p] + ' ' + form : form;
  }

  function isIrregular(inf, tense) {
    const v = inf.replace(/se$/, '');
    const stemChange = PRES_IE.includes(v) || PRES_UE.includes(v) || PRES_I.includes(v) || v === 'jugar';
    if (tense === 'pres') return !!(FULL_PRES[v] || PRES_YO[v] || stemChange);
    if (tense === 'subj') return !!(FULL_SUBJ[v] || PRES_YO[v] || stemChange || /(car|gar|zar)$/.test(v));
    if (tense === 'imp') return !!(IMP_TU[v] || FULL_SUBJ[v] || PRES_YO[v] || stemChange || /(car|gar|zar)$/.test(v));
    if (tense === 'fut' || tense === 'cond') return !!FUT_STEM[v];
    if (tense === 'indef') return !!(FULL_INDEF[v] || STRONG[v] || E_TO_I.includes(v) || O_TO_U.includes(v) || /(car|gar|zar)$/.test(v) || v === 'oír' || /[aeo](er|ir)$/.test(v));
    if (tense === 'imperf') return !!FULL_IMPERF[v];
    if (tense === 'prog') return gerund(v) !== v.slice(0, -2) + (v.endsWith('ar') ? 'ando' : 'iendo');
    return !!PART[v];
  }

  const Conj = { VERBS, TENSES, PRONOUNS, persons, conjugate, participle, gerund, isIrregular };
  root.Conj = Conj;
  if (typeof module !== 'undefined') module.exports = Conj;
})(typeof globalThis !== 'undefined' ? globalThis : this);
