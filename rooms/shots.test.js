// Checks that real shots are recognised and that picking the right one matters. Run: node rooms/shots.test.js
const { spawn } = require('child_process'), path = require('path'), assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = Number(process.env.TEST_PORT) || 18700, SHOT = process.env.SHOT, errors = [];
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, CRICKET_DATA: require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'cricket-')), HTTP_PORT: PORT, HTTPS_PORT: PORT + 1, ROOM_TEST_EDITS: path.join(__dirname, 'test-edits.js') }, stdio: 'ignore' });
(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--mute-audio'] });
  const p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  p.on('pageerror', (e) => errors.push(e.stack));
  await p.goto(`http://localhost:${PORT}`); await p.waitForFunction(() => window.__game && window.SHOTS);

  // One swing per shot: pitch length, line, angle, power, lift, then the swing's own reading and the footwork.
  const names = await p.evaluate(() => {
    const play = ([length, line, angle, power, lift, stroke = {}, body = {}], side) => {
      const f = __game.fly({ pace: 120, arm: 1, bend: 0, line: line * side, length, surface: 'balanced' }, 1);
      const swing = { time: f.impact, line: f.contact.x, power, lift, body, stroke: { angle: angle * side, crossBat: 0, handsHigh: false, low: false, heightError: 0, grounded: lift < .05, ...stroke } };
      const r = SHOTS.play(__game.outcome, f, swing, side, {}); return r.strike?.shot;
    };
    const flat = { crossBat: .8 }, low = { crossBat: .8, low: true, intent: 'sweep' };
    const cases = {
      'Forward defence': [5, 0, 0, .05, 0, { intent: 'block' }], 'Back-foot defence': [8.5, 0, 0, .05, 0, { intent: 'block' }],
      'Straight drive': [4.5, 0, 0, .7, 0], 'On drive': [4.5, 0, -.4, .7, 0], 'Off drive': [4.5, .1, .4, .7, 0], 'Cover drive': [4.5, .2, .8, .7, 0], 'Square drive': [4, .3, 1.3, .7, 0, { intent: 'square' }],
      'Check drive': [4.5, 0, 0, .35, 0], 'Lofted drive': [5, 0, 0, .8, .6], 'Inside-out drive': [5, -.2, .7, .8, .6], 'Down-the-track drive': [6, 0, 0, .8, .6, {}, { charge: true }], 'Helicopter shot': [2.6, 0, -.8, .85, .4, {}, { whip: true }],
      'Back-foot punch': [8, .2, .7, .6, 0], 'Back-foot drive': [8, 0, 0, .6, 0], 'Square cut': [8.5, .35, 1.2, .7, 0, flat], 'Back cut': [8.5, .35, 1.55, .7, 0, flat], 'Late cut': [8, .3, 1.8, .5, 0, flat], 'Upper cut': [10, .3, 1.8, .7, .6, flat],
      Pull: [9, 0, -1.2, .8, 0, flat], 'Front-foot pull': [6.3, 0, -1.2, .8, 0, flat], 'Short-arm jab': [9, 0, -1.2, .45, 0, flat], Hook: [10, 0, -1.3, .8, .3, { ...flat, handsHigh: true }], Slog: [5.6, 0, -1, .9, .7, flat],
      Flick: [4, -.2, -.9, .5, 0], 'Pick-up shot': [4.6, -.2, -.9, .7, .6], 'Leg glance': [5, -.3, -2, .4, 0, { intent: 'glance' }],
      Sweep: [5, 0, -1.2, .5, 0, low], 'Hard sweep': [5, 0, -1.2, .85, 0, low], 'Slog sweep': [5, 0, -1.2, .85, .6, low], 'Paddle sweep': [4, -.1, -2.2, .4, 0, { ...low, intent: 'paddle' }],
      'Reverse sweep': [5, .1, 1.2, .6, 0, low], 'Reverse slog sweep': [5, .1, 1.2, .85, .6, low], 'Reverse paddle': [4, .1, 2.2, .4, 0, { ...low, intent: 'paddle' }], 'Switch hit': [5, 0, 1.1, .8, .5, flat, { switched: true }],
      Ramp: [8, .2, 2.2, .6, .6, { intent: 'ramp' }], Scoop: [4, 0, -2.3, .6, .6, { intent: 'ramp' }], Dilscoop: [4, 0, -2.9, .6, .6, { intent: 'ramp' }], 'Reverse scoop': [4, .2, 2.3, .6, .6, { intent: 'ramp' }], 'Late dab': [6.5, .15, 2, .4, 0, { intent: 'glide' }],
    };
    return { all: Object.keys(SHOTS.LIST), got: Object.entries(cases).map(([want, c]) => [want, play(c, 1), play(c, -1)]) };
  });
  const wrong = names.got.filter(([want, r, l]) => r !== want || l !== want);
  console.log(`${names.got.length - wrong.length} of ${names.all.length} shots recognised, right and left handed`, JSON.stringify(wrong));
  assert.deepStrictEqual(wrong, []); assert.deepStrictEqual(names.got.map((g) => g[0]).sort(), names.all.sort());

  // The wrong shot for the ball must cost something, and the balance of the game must not run away.
  const balance = await p.evaluate(() => {
    const rnd = (a, z) => a + Math.random() * (z - a), sum = { before: 0, after: 0, right: [0, 0], poor: [0, 0], same: true, odd: new Set(), seen: new Set(), n: 0 };
    for (let i = 0; i < 4000; i++) {
      const f = __game.fly({ pace: rnd(75, 145), arm: 1, bend: rnd(-.4, .4), line: rnd(-.5, .5), length: rnd(2, 10.5), surface: 'balanced' }, 1), angle = rnd(-2.6, 2.6), low = Math.random() < .2;
      const swing = { time: f.impact + rnd(-70, 70), line: f.contact.x + rnd(-.2, .2), power: rnd(.2, 1), lift: Math.random() < .5 ? 0 : rnd(0, .9), body: {}, stroke: { angle, crossBat: Math.random(), handsHigh: f.contact.y > 1, low, heightError: rnd(0, .3), grounded: false } };
      const was = __game.outcome(f, swing, 1, {}), now = SHOTS.play(__game.outcome, f, swing, 1, {}), again = SHOTS.play(__game.outcome, f, JSON.parse(JSON.stringify(swing)), 1, {});
      if (now.runs !== again.runs || now.strike?.shot !== again.strike?.shot || now.contact !== was.contact) sum.same = false;
      if (!now.strike) continue;
      sum.n++; sum.before += was.runs; sum.after += now.runs; sum.seen.add(now.strike.shot); if (!SHOTS.LIST[now.strike.shot] && !now.strike.edge) sum.odd.add(now.strike.shot);
      const g = now.strike.suits > .8 ? sum.right : now.strike.suits < .4 ? sum.poor : null; if (g) { g[0] += now.runs - was.runs; g[1]++; }
    }
    return { ...sum, odd: [...sum.odd], seen: sum.seen.size };
  });
  const each = ([runs, n]) => runs / n, was = balance.before / balance.n, now = balance.after / balance.n;
  console.log(`runs a hit: ${was.toFixed(2)} before, ${now.toFixed(2)} now; right ball ${each(balance.right).toFixed(2)} (${balance.right[1]}), wrong ball ${each(balance.poor).toFixed(2)} (${balance.poor[1]}); ${balance.seen} different names`);
  assert.ok(balance.same, 'both laptops agree, and no hit becomes a miss'); assert.deepStrictEqual(balance.odd, []);
  assert.ok(each(balance.right) > .05 && each(balance.poor) < -.1 && Math.abs(now - was) < .35);

  // Footwork read from camera frames.
  const feet = await p.evaluate(() => {
    const base = { headY: .2, lower: { hips: .6 }, cx: .5, size: .15, side: 1, turn: .8 }, flight = { impact: 600 };
    const run = (change) => SHOTS.study({ stroke: {} }, Array.from({ length: 20 }, (_, i) => ({ time: 1100 + i * 40, headY: .2, lower: { hips: .6 }, cx: .5, size: .15, turn: .6, left: { x: .5, y: .4 }, right: { x: .5, y: .4 }, ...change(1100 + i * 40 - 1600) })), base, 1000, flight).body;
    return { still: run(() => ({})), charge: run((t) => t > -200 ? { headY: .1, lower: { hips: .62 } } : {}), back: run(() => ({ lower: { hips: .55 } })), room: run(() => ({ cx: .44 })), turned: run((t) => ({ turn: t > -420 ? -.7 : .7 })), whip: run((t) => t > 60 ? { left: { x: .5, y: .1 } } : {}) };
  });
  console.log(JSON.stringify(feet)); const on = (o) => Object.keys(o).filter((k) => o[k]).join();
  assert.deepStrictEqual(Object.values(feet).map(on), ['', 'charge', 'back', 'room', 'switched', 'whip']);

  // A real ball: name on screen, counted in the book, and the computer's shots work too.
  await p.evaluate(() => { document.getElementById('three').click(); document.getElementById('batting').click(); document.getElementById('camera').click(); }); await p.waitForTimeout(1200);
  await p.evaluate(() => { RULES.cpu = (x) => x; window.__swing = (e) => ({ time: e.impact, line: e.contact.x, power: .85, lift: .4, body: { whip: true }, stroke: { angle: -.8, crossBat: 0, low: false, handsHigh: false, heightError: 0 } }); __game.play(); });
  await p.waitForFunction(() => __game.state === 'ready'); await p.evaluate(() => __game.bowl({ pace: 125, arm: 1, bend: 0, line: 0, length: 2.6, surface: 'balanced' }));
  await p.waitForSelector('#stroke:not([hidden])', { timeout: 20000 }); await p.waitForTimeout(300);
  console.log('on screen:', (await p.innerText('#stroke')).replace(/\n+/g, ' | ')); assert.match(await p.innerText('#shotName'), /helicopter shot/i); if (SHOT) await p.screenshot({ path: SHOT + '-shot.png' });
  await p.waitForFunction(() => __game.state === 'ready', null, { timeout: 30000 });
  await p.keyboard.press('b'); await p.waitForSelector('#shotBook[open]'); assert.match(await p.innerText('#shotBook'), /1 of 39 played/); if (SHOT) await p.screenshot({ path: SHOT + '-book.png' });
  const cpu = await p.evaluate(() => { const seen = {}; for (let i = 0; i < 800; i++) { const f = __game.fly({ pace: 70 + i % 70, arm: 1, bend: 0, line: (i % 9 - 4) / 10, length: 2 + i % 8, spin: i % 3 ? 0 : .8, surface: 'balanced' }, 1), r = SHOTS.play(__game.outcome, f, __game.cpu(f, CAPTAIN.current, 1), 1, { field: CAPTAIN.current }), n = r.strike?.shot; if (n) seen[n] = (seen[n] || 0) + 1; } return seen; });
  console.log('computer plays:', JSON.stringify(cpu)); assert.ok(Object.keys(cpu).length > 12);
  assert.deepStrictEqual(errors, []); await b.close();
})().then(() => console.log('PASS'), (e) => { console.error('FAIL', e.message, errors, e.stack.match(/shots.test.js:\d+/g)); process.exitCode = 1; }).finally(() => { server.kill(); setTimeout(() => process.exit(), 300); });
