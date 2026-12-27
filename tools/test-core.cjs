// node tools/test-core.cjs
const assert = require('assert');
const C = require('../js/core.js');
let s = C.grade(undefined, 2, 100); assert.deepStrictEqual([s.i, s.d, s.r], [1, 101, 1]);
s = C.grade(s, 2, 101); assert.deepStrictEqual([s.i, s.d], [3, 104]);
s = C.grade(s, 2, 104); assert.strictEqual(s.i, 8);
s = C.grade(s, 1, 112); assert.strictEqual(s.i, 10); assert.ok(s.e < 2.5);
s = C.grade(s, 0, 122); assert.deepStrictEqual([s.i, s.r, s.l, s.d], [1, 1, 1, 123]); // sat well: does not start from zero
{ const next = C.grade(s, 2, 123); assert.strictEqual(next.i, 3); const young = C.grade(C.grade(undefined, 2, 1), 0, 2); assert.strictEqual(young.r, 0); }
assert.strictEqual(C.check('Me gustan las cebollas. A mí no.', '—Me gustan las cebollas. —A mí no.').q, 2);
for (let k = 0; k < 30; k++) s = C.grade(s, 0, 1); assert.ok(s.e >= 1.3);
for (let k = 0; k < 30; k++) s = C.grade(s, 2, 1); assert.ok(s.i <= 365);
assert.strictEqual(C.check('Comí', 'comí', true).q, 2);
assert.strictEqual(C.check('comi', 'comí', true).q, 1);
assert.strictEqual(C.check('yo comí', 'comí', true).q, 2);
assert.strictEqual(C.check('comió', 'comí', true).q, 0);
assert.strictEqual(C.check('', 'comí', true).q, 0);
assert.strictEqual(C.check('ano', 'año').q, 0);
assert.strictEqual(C.check('manzana', 'la manzana').q, 1);
assert.strictEqual(C.check('el manzana', 'la manzana').q, 0);
assert.strictEqual(C.check('ayer comi tacos', '¡Ayer comí tacos!').q, 1);
assert.strictEqual(C.check('Ayer comí tacos.', 'Ayer comí tacos').q, 2);
assert.strictEqual(C.check('la manzanna', 'la manzana').q, 1);
assert.strictEqual(C.check('el perro', 'el gato').q, 0);
assert.strictEqual(C.check('la tiempo libre', 'el tiempo libre').q, 0);
assert.strictEqual(C.speechScore('ayer comi tacos', 'Ayer comí tacos.'), 1);
assert.ok(C.speechScore('ayer tacos', 'Ayer comí tacos.') < 0.8);
assert.strictEqual(C.today(new Date(2026, 0, 1, 23, 59)) + 1, C.today(new Date(2026, 0, 2, 0, 1)));
console.log('core ok');
