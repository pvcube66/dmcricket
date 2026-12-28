// Checks when a ball counts as clearly seen. Run: node rooms/tracking.test.mjs
import fs from 'fs'; import assert from 'assert'; import { createRequire } from 'module';
const { patchGame } = createRequire(import.meta.url)('./patch.js');
const dir = new URL('../local-game/site/assets/', import.meta.url);
const file = fs.readdirSync(dir).find((f) => /^index-.*\.js$/.test(f));
const verdicts = (src) => {
  const from = src.indexOf('function J0('), to = src.indexOf('class Q0{');
  const Z0 = new Function(src.slice(from, to) + 'return Z0')();
  // Readings arrive `lag` ms after they were taken; `lost` is a gap with no readings.
  return ({ every, lag = 80, lost = [0, 0] }) => {
    const all = []; for (let t = 0; t < 4000; t += every) if (t < 2000 + lost[0] || t >= 2000 + lost[1]) all.push({ time: t });
    for (let now = 2000; now < 4000; now += 16) { const v = Z0(all.filter((r) => r.time + lag <= now), 2000, now); if (v !== 'wait') return v; }
    return 'stuck';
  };
};
const raw = fs.readFileSync(new URL(file, dir), 'utf8'), before = verdicts(raw), after = verdicts(patchGame(raw));
const cases = [
  ['30 a second', { every: 33 }, 'score'], ['8 a second', { every: 125 }, 'score'], ['5 a second', { every: 200 }, 'score'],
  ['hands blurred for 0.2 s', { every: 33, lost: [-100, 100] }, 'score'], ['readings half a second late', { every: 33, lag: 450 }, 'score'],
  ['nobody there', { every: 33, lost: [-2000, 2000] }, 'retry'], ['gone for 0.6 s', { every: 33, lost: [-300, 300] }, 'retry'],
];
for (const [name, c, want] of cases) { console.log(`${name}: was ${before(c)}, now ${after(c)}`); assert.equal(after(c), want, name); }
console.log('PASS');
