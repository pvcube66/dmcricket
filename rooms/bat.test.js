// Feeds made-up camera frames of real swings through the game's swing reader, with batting help off and on. Run: node rooms/bat.test.js
const { spawn } = require('child_process'), path = require('path'), assert = require('assert'), fs = require('fs'), os = require('os');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = Number(process.env.TEST_PORT) || 18600, SHOT = process.env.SHOT, errors = [], DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'cricket-'));
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, CRICKET_DATA: DATA, HTTP_PORT: PORT, HTTPS_PORT: PORT + 1, ROOM_TEST_EDITS: path.join(__dirname, 'test-edits.js') }, stdio: 'ignore' });
(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--mute-audio'] });
  const p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  p.on('pageerror', (e) => errors.push(e.stack));
  await p.goto(`http://localhost:${PORT}`); await p.waitForFunction(() => window.__game && window.BAT);
  const run = (cases, balls) => p.evaluate(([cases, balls]) => {
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bell = () => (rnd() + rnd() + rnd() - 1.5) * 1.15;
    const S = .15, base = { headY: .24, cx: .5, cy: .37, size: S, width: S, x: .5, y: .505, side: 1, turn: .45, stance: .45, lower: { hips: .62, knees: .78, ankles: .93, depth: 2 }, left: { x: .5, y: .5 }, right: { x: .5, y: .5 } };
    // Hands at a moment of the swing (ms from bat on ball): lift behind, down, through, finish.
    const path = (k, up, x) => { const pts = [[-900, 0, .47], [-420, -.02, .4], [-230, -.03, .29], [-90, 0, .43], [0, .005, .565], [90, .015, .5], [200, .02, up ? .3 : .555], [330, .02, up ? .19 : .56], [900, .02, up ? .2 : .55]]; let i = 1; while (i < pts.length - 1 && k > pts[i][0]) i++; const [a, c] = [pts[i - 1], pts[i]], f = Math.max(0, Math.min(1, (k - a[0]) / (c[0] - a[0]))); return [.5 + x + a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f]; };
    const play = ({ every, delay, bias, spread, aim = .06, lost = 0, up }) => {
      const e = __game.fly({ pace: 115 + 20 * rnd(), arm: 1, bend: 0, line: (rnd() - .5) * .3, length: 4 + rnd() * 2, surface: 'balanced' }, BAT.rate), Vt = 10000, hit = Vt + e.impact + bias + bell() * spread, handX = (e.contact.x + bell() * aim) / .48 * S;
      const loft = up ?? rnd() < .5, all = [];
      for (let t = Vt - 900 + rnd() * every; t < Vt + e.impact + 1500; t += every) {
        if (lost && t > hit - lost / 2 && t < hit + lost / 2) continue;
        const [x, y] = path(t - hit, loft, handX), hand = (s) => ({ x: x + s * .008 + bell() * .001, y: y + bell() * .001, z: 0, elbowX: x + s * .05, elbowY: y - .055, armExtension: .8, knuckleX: 0, knuckleY: .1 }), left = hand(-1), right = hand(1);
        all.push({ ...base, partial: false, knees: [], grip: 'both', time: t + delay, left, right, x: (left.x + right.x) / 2, y: (left.y + right.y) / 2, z: 0, elbowX: x, elbowY: y - .055, armExtension: .8 });
      }
      for (let now = Vt + e.impact; now < Vt + e.impact + 1500; now += 16) {
        const seen = all.filter((f) => f.time + 70 <= now && f.time > now - 1600), at = Vt + BAT.lag, read = (o = 0) => __game.read(seen, base, at + o, e.impact, e.contact, 1);
        let s = read(); const v = __game.wait(seen, at + e.impact, now, s ? at + s.time : undefined); if (v === 'wait') continue;
        s = BAT.shape(SHOTS.study(BAT.find(s, read), seen, base, at, e), e, seen, base, at);
        const r = SHOTS.play(__game.outcome, e, s, 1, {}); return { hit: r.contact, sweet: r.quality > .5, up: loft, air: r.strike?.elevation > 10, edge: !!r.strike?.edge, wait: now - Vt - e.impact, runs: r.runs, seen: !!s };
      }
    };
    return cases.map(([name, c]) => [name, ...['Off', 'Full'].map((level) => {
      BAT.forget(); BAT.setHelp(level); seed = 11; const list = Array.from({ length: balls }, () => play(c)), hits = list.filter((r) => r?.hit), clean = hits.filter((r) => !r.edge), of = (l, f) => l.length ? Math.round(l.filter(f).length / l.length * 100) : 0;
      return { hit: of(list, (r) => r?.hit), sweet: of(list, (r) => r?.sweet), loft: of(clean, (r) => r.air === r.up), wait: Math.round(list.reduce((a, r) => a + (r?.wait ?? 0), 0) / balls), runs: +(list.reduce((a, r) => a + (r?.runs ?? 0), 0) / balls).toFixed(2), lag: BAT.lag };
    })]);
  }, [cases, balls]);
  const good = { every: 33, delay: 0, bias: 0, spread: 45 }, results = await run([
    ['laptop camera, good timing', good], ['phone camera 150 ms behind', { ...good, delay: 150 }], ['phone camera 280 ms behind', { ...good, delay: 280 }], ['always a little late', { ...good, bias: 110 }], ['uneven timing', { ...good, spread: 130, aim: .14 }],
    ['hands blurred for 0.25 s', { ...good, lost: 250 }], ['slow camera, 8 a second', { ...good, every: 125 }], ['phone, blur and uneven timing', { every: 50, delay: 200, bias: 0, spread: 90, aim: .1, lost: 120 }],
  ], 160);
  for (const [name, off, full] of results) console.log(name.padEnd(32), 'before', JSON.stringify(off), '\n'.padEnd(33), 'now   ', JSON.stringify(full));
  for (const [name, off, full] of results) { assert.ok(full.hit >= 85 && full.hit >= off.hit, name + ': hits'); if (!/slow|blur/.test(name)) assert.ok(full.loft >= 80, name + ': loft'); }
  const still = await p.evaluate(() => { BAT.setHelp('Full'); const e = __game.fly({ pace: 120, arm: 1, bend: 0, line: 0, length: 5, surface: 'balanced' }, 1); return { none: BAT.shape(undefined, e) === undefined, miss: SHOTS.play(__game.outcome, e, BAT.shape({ time: e.impact + 430, line: e.contact.x, power: .8, lift: 0, stroke: { angle: 0, crossBat: 0, heightError: 0 } }, e, [], undefined, 0), 1, {}).contact }; });
  assert.deepStrictEqual(still, { none: true, miss: false }, 'a wild swing still misses');

  // What the batter sees: a shot to play, the honest bar, and how the timing was.
  await p.evaluate(() => { BAT.forget(); document.getElementById('three').click(); document.getElementById('batting').click(); document.getElementById('camera').click(); }); await p.waitForTimeout(1200);
  await p.evaluate(() => { RULES.cpu = (x) => x; window.__swing = (e) => ({ time: e.impact + 90, line: e.contact.x, power: .7, lift: 0, stroke: { angle: .6, crossBat: 0, low: false, handsHigh: false, heightError: 0 } }); __game.play(); });
  await p.waitForFunction(() => __game.state === 'ready'); await p.evaluate(() => __game.bowl({ pace: 100, arm: 1, bend: 0, line: .3, length: 5, surface: 'balanced' }));
  await p.waitForSelector('#meter:not([hidden])', { timeout: 15000 }); await p.waitForTimeout(150); if (SHOT) await p.screenshot({ path: SHOT + '-bar.png' });
  console.log('call:', await p.innerText('#keys')); assert.match(await p.innerText('#keys'), /Full, outside off.*Cover drive/i);
  await p.waitForSelector('#timing:not([hidden])', { timeout: 15000 }); console.log('after:', await p.innerText('#timing')); assert.match(await p.innerText('#timing'), /A touch late \(0.09 s\)/); if (SHOT) await p.screenshot({ path: SHOT + '-after.png' });
  assert.deepStrictEqual(errors, []); await b.close();
})().then(() => console.log('PASS'), (e) => { console.error('FAIL', e.message, errors, e.stack.match(/bat.test.js:\d+/g)); process.exitCode = 1; }).finally(() => { server.kill(); fs.rmSync(DATA, { recursive: true, force: true }); setTimeout(() => process.exit(), 300); });
