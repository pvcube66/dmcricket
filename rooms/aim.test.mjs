// Checks that balls land on the chosen spot, and that hand aiming ignores the bowling action.
import fs from 'fs'; import assert from 'assert'; import { pathToFileURL } from 'url'; import path from 'path'; import os from 'os';
const dir = new URL('../local-game/site/assets/', import.meta.url);
const file = fs.readdirSync(dir).find((f) => /^wicket-.*js$/.test(f));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aim-'));
for (const f of fs.readdirSync(dir)) if (/^(wicket|three)-.*js$/.test(f)) fs.copyFileSync(new URL(f, dir), path.join(tmp, f));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
globalThis.document = { createElement: () => ({ relList: { supports: () => true } }) };
const { L: fly } = await import(pathToFileURL(path.join(tmp, file)));
fs.rmSync(tmp, { recursive: true });
globalThis.window = globalThis; globalThis.addEventListener = () => {};
await import('./aim.js');
let worst = 0, total = 0, n = 0;
for (const d of [2, 3, 4.5, 6, 8, 10.4]) for (const side of [-9, -.2, 0, .2, 9]) for (const arm of [-1, 1]) for (const offset of [-.6, 0, .6])
  for (const [pace, spin, bend] of [[70, .9, -.09], [70, -.9, .09], [105, 0, .3], [138, 0, -.5], [138, 0, .06]]) {
    AIM.set(side, d);
    const f = fly(AIM.apply({ fromBowler: true, slot: { offset, height: .8 }, pace, spin, bend, arm, surface: 'balanced', line: .3, length: 9 }, (b) => fly(b, 1)), 1), p = f.point(f.bounce);
    assert.ok(Math.abs(p.d - AIM.d) < .01); const miss = Math.abs(p.x - AIM.x); worst = Math.max(worst, miss); total += miss; n++;
  }
console.log(`${n} balls: average sideways miss ${(total / n * 100).toFixed(1)} cm, worst ${(worst * 100).toFixed(1)} cm`);
assert.ok(worst < .2);

let now = 0;
const body = (x, y) => ({ size: 1, cx: 2, lower: { hips: 2 }, right: { x, y, shoulderY: 1 } });
const go = (from, to, ms) => { for (let t = 0; t < ms; t += 33) { now += 33; const k = t / ms; AIM.track(body(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k), now); } };
AIM.set(0, 5.6);
go([2, 2.1], [2, 2.1], 1000); assert.equal(AIM.d, 5.6, 'hands down: no change');
go([2.4, 1.0], [2.4, 1.0], 1500); assert.ok(AIM.d < 4 && AIM.x > .15, 'hand up and right: full, right');
const kept = [AIM.x, AIM.d];
go([2.4, 1.0], [2.3, 2.3], 250); assert.ok(Math.abs(AIM.d - kept[1]) < .3 && Math.abs(AIM.x - kept[0]) < .05, 'dropping the hand keeps the target');
const locked = AIM.d;
go([2.3, 2.3], [2.5, .2], 200); go([2.5, .2], [1.8, 2.2], 200); assert.equal(AIM.d, locked, 'bowling action does not move it');
console.log('PASS');
