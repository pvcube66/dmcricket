// Checks tournament fixtures, points, the final and head-to-head records. Run: node rooms/store.test.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), store = require('./store');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cricket-')), inn = (runs, wickets = 2, balls = 6) => ({ runs, wickets, balls });
let s = store(dir);
assert.equal(s.start(['A', 'a', 'B'], 1), false, 'the same name twice is one player');
for (let n = 3; n <= 8; n++) { assert.ok(s.start([...'ABCDEFGH'].slice(0, n), 3)); const f = s.cup.fixtures; assert.equal(f.length, n * (n - 1) / 2); assert.equal(new Set(f.map((x) => [x.a, x.b].sort().join())).size, f.length); }
assert.ok(s.start(['Asha', 'Ravi', 'Sam'], 1));
const play = (id, won, x = 10, y = 5) => { const f = s.fixture(id); s.save({ players: [f.a, f.b], won, innings: [inn(x), inn(y)], fixture: id }); return f; };
for (const f of [...s.cup.fixtures]) play(f.id, f.a === 'Asha' ? 0 : f.b === 'Asha' ? 1 : null, f.a === 'Asha' ? 20 : 8, f.b === 'Asha' ? 20 : 8);
let cup = s.cup; assert.deepStrictEqual(cup.table.map((r) => [r.name, r.points]), [['Asha', 4], ['Ravi', 1], ['Sam', 1]]);
assert.equal(cup.table[0].rate, 12); // 40 off 2 overs against 16 off 2 overs
const last = cup.fixtures.at(-1); assert.ok(last.final && last.a === 'Asha');
s = store(dir); play('final', 1); assert.equal(s.cup.winner, last.b, 'survives a restart'); assert.equal(s.fixture('final'), undefined);
assert.deepStrictEqual(s.record('asha', last.b.toUpperCase()), { played: 2, a: 1, b: 1, tied: 0 }); assert.equal(s.record('', 'Ravi'), null);
fs.rmSync(dir, { recursive: true }); console.log('PASS');
