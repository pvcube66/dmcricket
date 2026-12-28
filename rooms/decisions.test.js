// Checks reviews, risky runs, field limits and special balls in the real game. Run: node rooms/decisions.test.js
const { spawn } = require('child_process'), path = require('path'), assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = Number(process.env.TEST_PORT) || 18900, SHOT = process.env.SHOT, errors = [];
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, CRICKET_DATA: require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'cricket-')), HTTP_PORT: PORT, HTTPS_PORT: PORT + 1, ROOM_TEST_EDITS: path.join(__dirname, 'test-edits.js') }, stdio: 'ignore' });
const open = async (b, mode) => {
  const p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  p.on('pageerror', (e) => errors.push(e.stack));
  await p.goto(`http://localhost:${PORT}`); await p.waitForFunction(() => window.__game);
  await p.evaluate((m) => { document.getElementById('three').click(); document.getElementById(m).click(); document.getElementById('camera').click(); }, mode); await p.waitForTimeout(1200);
  await p.evaluate(() => { RULES.cpu = (x) => x; __game.play(); }); await p.waitForFunction(() => __game.state === 'ready');
  return p;
};
const bowl = (p, ball) => p.evaluate((x) => __game.bowl({ pace: 118, arm: 1, bend: 0, line: 0, length: 5, surface: 'balanced', ...x }), ball);
const state = (p) => p.evaluate(() => { const i = __game.S.innings; return { score: i.score, balls: i.balls, last: i.entries.at(-1)?.result.dismissal, reviews: i.reviews, striker: i.striker }; });
(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--mute-audio'] });
  await Promise.all([
    (async () => { // reviews: find a ball the umpire gets wrong, review it, and see it overturned
      const p = await open(b, 'batting');
      const wrongOut = await p.evaluate(() => {
        window.__swing = () => undefined;
        for (let pace = 95; pace < 140; pace++) for (let x = -20; x < 21; x++) {
          const ball = { pace, arm: 1, bend: 0, line: x / 50, length: 5, surface: 'balanced' }, f = __game.fly(ball, BAT.rate), pad = f.pad;
          if (pad.y > .7 || Math.abs(pad.x + .085) > .11) continue;
          const st = UMP.onField({ padHit: true, dismissal: undefined, tip: 'Missing the stumps', label: '' }, f);
          if (!f.onTarget && Math.abs(f.point(f.bounce).x) < .1 && st.wicket) return ball;
        }
      });
      assert.ok(wrongOut, 'found a wrong decision');
      await bowl(p, wrongOut); await p.waitForFunction(() => __game.state === 'result', null, { timeout: 30000 });
      const before = await state(p); assert.equal(before.score, '0/1');
      await p.waitForSelector('#decision:not([hidden])'); if (SHOT) await p.screenshot({ path: SHOT + '-ask.png' });
      await p.keyboard.press('r'); await p.waitForFunction(() => document.querySelectorAll('#drs span').length === 3, null, { timeout: 15000 });
      await p.waitForTimeout(300); if (SHOT) await p.screenshot({ path: SHOT + '-drs.png' });
      await p.waitForFunction(() => /Overturned/.test(document.getElementById('drs').textContent), null, { timeout: 20000 });
      const after = await state(p); assert.deepStrictEqual([after.score, after.balls, after.last, after.reviews.bat], ['0/0', 1, undefined, 1]);
      await p.waitForFunction(() => __game.state === 'ready', null, { timeout: 15000 }); console.log('review: wrong LBW overturned, review kept');
    })(),
    (async () => { // runs: the player takes an extra run on balls that stop in the field
      const p = await open(b, 'batting'); let took = 0;
      await p.evaluate(() => { window.__swing = (e) => ({ time: e.impact + 5, line: e.contact.x, power: [.55, .3, .42][__game.S.innings.balls % 3], lift: 0, stroke: { intent: 'drive', angle: [.5, -.5, .9, -.8][__game.S.innings.balls % 4], crossBat: 0, low: false, handsHigh: false, heightError: 0 } }); });
      for (let n = 0; n < 12 && took < 2; n++) {
        await bowl(p, { length: 4 + n % 4 }); await p.waitForFunction((k) => __game.S.innings.balls > k, n, { timeout: 30000 });
        const first = await p.evaluate(() => { const r = __game.S.innings.entries.at(-1).result; return { runs: r.runs, can: UMP.canRun(__game.S, r), short: UMP.canRun(__game.S, r) && +UMP.short(r).toFixed(2) }; });
        if (first.can) { await p.waitForSelector('#decision:not([hidden])'); if (SHOT) await p.screenshot({ path: SHOT + '-run.png' }); await p.keyboard.press('Space'); took++; }
        await p.waitForFunction(() => __game.state === 'result', null, { timeout: 15000 });
        const r = await p.evaluate(() => { const x = __game.S.innings.entries.at(-1).result; return { runs: x.runs, out: x.dismissal, label: x.label }; });
        console.log('run:', JSON.stringify(first), '->', JSON.stringify(r));
        if (first.can) assert.ok(r.out === 'Run out' ? r.runs === first.runs : r.runs === first.runs + 1);
        await p.waitForFunction(() => __game.state === 'ready', null, { timeout: 15000 });
      }
      assert.ok(took); const total = await p.evaluate(() => { const i = __game.S.innings; return [i.runs, i.entries.reduce((s, e) => s + e.result.runs, 0), i.batters.reduce((s, x) => s + x.runs, 0), i.bowlers.reduce((s, x) => s + x.wickets, 0)]; });
      assert.ok(total[0] === total[1] && total[1] === total[2] && total[3] === 0, 'scorecard adds up and run-outs are not the bowler’s');
    })(),
    (async () => { // captain: powerplay keeps two outside the ring, special balls change the delivery and run out
      const p = await open(b, 'bowling');
      const out = () => p.evaluate(() => CAPTAIN.current.filter((f) => Math.hypot(f.x, Math.max(0, Math.abs(f.d - 8.41) - 10.06)) > 27.4).length);
      await p.evaluate(() => { CAPTAIN.set([[0, 60], [40, 40], [-40, 40], [50, 0], [-50, 0], [10, 20], [-10, 20], [20, 5], [-20, 5]].map(([x, d]) => ({ name: 'x', x, d })), 'My field'); });
      assert.equal(await out(), 2); await p.keyboard.press('f'); await p.waitForTimeout(300); if (SHOT) await p.screenshot({ path: SHOT + '-field.png' });
      await p.click('[data-field=Defend]'); assert.equal(await out(), 2); await p.keyboard.press('f');
      await p.keyboard.press('2'); await p.evaluate(() => AIM.set(0, 7)); await bowl(p, {});
      await p.waitForFunction(() => __game.S.innings.balls + __game.S.innings.extraRuns > 0, null, { timeout: 30000 });
      const ball = await p.evaluate(() => (__game.S.innings.entries.at(-1) || __game.S.innings.extra).ball); assert.deepStrictEqual([ball.variation, ball.length, 'land' in ball], ['Yorker', 2.3, false]);
      const limits = await p.evaluate(() => { const v = []; for (let i = 0; i < 3; i++) { if (!i) CAPTAIN.choose('Bouncer'); else if (i === 1) CAPTAIN.choose('Bouncer'); else CAPTAIN.choose('Slower'); v.push(CAPTAIN.vary({ pace: 100, arm: 1, bend: 0 }).variation); } return v; });
      assert.deepStrictEqual(limits, ['Bouncer', undefined, 'Slower ball']); console.log('captain: powerplay limit, yorker and one bouncer per over');
    })(),
  ]);
  assert.deepStrictEqual(errors, []); await b.close();
})().then(() => console.log('PASS'), (e) => { console.error('FAIL', e.message, errors, e.stack.match(/decisions.test.js:\d+/g)); process.exitCode = 1; }).finally(() => { server.kill(); setTimeout(() => process.exit(), 300); });
