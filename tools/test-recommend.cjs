const assert = require('assert');
const Rec = require('../js/recommend.js');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // repeatable

const channels = [{ name: 'A', kind: 'native' }, { name: 'B', kind: 'native' }, { name: 'C', kind: 'learn' }];
const videos = [];
for (let c = 0; c < 3; c++) for (let i = 0; i < 400; i++) videos.push([`${c}-${i}`, c]);

// learn: a skip, a full watch, a like
let t = Rec.learn({}, 'A', 1, 30, false);
assert.deepStrictEqual(t.A, { a: 0, b: 1 });
t = Rec.learn({}, 'A', 45, 30, false);
assert.deepStrictEqual(t.A, { a: 1, b: 0 });
assert.strictEqual(Rec.learn({}, 'A', 30, 30, true).A.a, 3);
assert.ok(Number.isFinite(Rec.learn({ A: { a: NaN, b: -3 } }, 'A', 10, 0, false).A.a)); // broken stored data

// taste: A watched through, B always skipped
let taste = {};
for (let i = 0; i < 30; i++) { taste = Rec.learn(taste, 'A', 30, 30, false); taste = Rec.learn(taste, 'B', 0, 30, false); }
const count = [0, 0, 0], skip = new Set(), recent = [];
for (let i = 0; i < 300; i++) {
  const k = Rec.pick(videos, channels, taste, skip, recent, 'all', rnd);
  assert.ok(k >= 0 && !skip.has(videos[k][0]), 'never a video twice while unseen ones are left');
  skip.add(videos[k][0]); recent.push(videos[k][1]); count[videos[k][1]]++;
}
assert.ok(count[0] > count[1] * 3, `the liked channel comes far more often: ${count}`);
assert.ok(count[2] > 10, `an unknown channel still gets its chance: ${count}`);
let run = 0, longest = 0;
recent.forEach((c, i) => { run = i && recent[i - 1] === c ? run + 1 : 1; longest = Math.max(longest, run); });
assert.ok(longest <= 4, `no long runs of one channel: ${longest}`);

// kind filter, exhaustion, empty input
for (let i = 0; i < 50; i++) assert.strictEqual(videos[Rec.pick(videos, channels, {}, new Set(), [], 'learn', rnd)][1], 2);
assert.ok(Rec.pick(videos, channels, {}, new Set(videos.map(v => v[0])), [], 'all', rnd) >= 0, 'starts over when all are seen');
assert.strictEqual(Rec.pick([], channels, {}, new Set(), [], 'all', rnd), -1);
assert.strictEqual(Rec.pick([['x', 9]], channels, {}, new Set(), [], 'all', rnd), -1); // unknown channel
console.log('recommend ok', count.join('/'));
