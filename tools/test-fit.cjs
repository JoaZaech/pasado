const assert = require('assert');
const { fit, isVerb, known } = require('../js/fit.js');
const v = (es, de, w) => ({ es, de, w });
const elegir = v('elegir', 'auswählen, wählen', 'he elegido');
assert.strictEqual(fit(elegir, elegir), 'he elegido');
assert.strictEqual(fit(elegir, v('perder', 'verlieren')), 'he perdido');
assert.strictEqual(fit(elegir, v('volver', 'zurückkehren')), 'he vuelto');
assert.strictEqual(fit(v('ser', 'sein', 'fue'), v('tener', 'haben')), 'tuvo');
assert.strictEqual(fit(v('venir', 'kommen', 'Vienes'), v('salir', 'ausgehen')), 'Sales');
assert.strictEqual(fit(v('fijarse en', 'bemerken', 'fijaste en'), v('volver a', 'wieder tun')), 'volviste a');
assert.ok(!isVerb(v('ayer', 'gestern')));
assert.strictEqual(fit(v('conducir', 'fahren', 'conducir'), v('hablar', 'sprechen')), 'hablar');
assert.strictEqual(fit(v('la ventaja', 'der Vorteil', 'ventajas'), v('el detalle', 'das Detail')), 'detalles');
assert.strictEqual(fit(v('la ventaja', 'der Vorteil', 'ventajas'), v('la luz', 'das Licht')), 'luces');
assert.strictEqual(fit(v('el lunes', 'der Montag', 'lunes'), v('el martes', 'der Dienstag')), 'martes');
assert.strictEqual(fit(v('cansado', 'müde', 'cansadas'), v('contento', 'zufrieden')), 'contentas');
assert.strictEqual(fit(v('cansado', 'müde', 'cansada'), v('feliz', 'glücklich')), 'feliz');
assert.strictEqual(fit(v('alguien', 'jemand', 'Alguien'), v('nadie', 'niemand')), 'Nadie');
assert.strictEqual(fit(elegir, v('el regalo', 'das Geschenk')), 'regalo'); // different kind of word: left alone
assert.strictEqual(fit(v('suponer', 'annehmen', 'Supuse'), v('tener', 'haben')), 'Tuve');
assert.strictEqual(fit(v('agradecer', 'danken', 'agradezco'), v('mentir', 'lügen')), 'mentir'); // not in the conjugator's list: never guessed
assert.strictEqual(fit(v('agradecer', 'danken', 'agradezco'), v('pedir', 'bitten')), 'pido');
assert.strictEqual(fit(v('alegrarse', 'sich freuen', 'Me alegré'), v('llamar', 'anrufen')), 'Me llamé');
assert.strictEqual(fit(v('invitar', 'einladen', 'invitarte'), v('llamar', 'anrufen')), 'llamarte');
assert.strictEqual(fit(v('mentir', 'lügen', 'mintió'), v('hablar', 'sprechen')), 'habló');
assert.ok(!isVerb(v('popular', 'beliebt')) && !isVerb(v('primer', 'erster')) && isVerb(v('ser', 'sein')));
console.log('fit ok');
