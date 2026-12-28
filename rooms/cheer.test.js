// Checks how long the cheer squad really stays on screen after a four, a six and a wicket. Run: node rooms/cheer.test.js (CALM=1 for a computer with desktop animations off)
const { spawn } = require('child_process'), path = require('path'), assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = Number(process.env.TEST_PORT) || 18800;
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, CRICKET_DATA: require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'cricket-')), HTTP_PORT: PORT, HTTPS_PORT: PORT + 1, ROOM_TEST_EDITS: path.join(__dirname, 'test-edits.js') }, stdio: 'ignore' });
const swings = { four: { time: 5, power: .8, lift: .1 }, six: { time: 5, power: 1, lift: .85 }, wicket: null };
(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--mute-audio'] });
  const reducedMotion = process.env.CALM ? 'reduce' : 'no-preference';
  await Promise.all(Object.entries(swings).map(async ([name, swing]) => {
    const p = await (await b.newContext({ viewport: { width: 640, height: 400 }, reducedMotion })).newPage();
    await p.goto(`http://localhost:${PORT}`); await p.waitForFunction(() => window.__game);
    await p.evaluate(() => document.getElementById('camera').click()); await p.waitForTimeout(1500);
    const seen = await p.evaluate(async (s) => {
      RULES.cpu = (x) => x;
      window.__swing = (e) => s ? { time: e.impact + s.time, line: e.contact.x, power: s.power, lift: s.lift, stroke: { intent: 'drive', angle: 0, crossBat: 0, low: false, handsHigh: false, heightError: 0 } } : undefined;
      const frame = CHEER.frame; let first, last, ready, frames = 0;
      CHEER.frame = (v, c) => { const on = frame(v, c); if (on) { first ??= performance.now(); last = performance.now(); frames++; } return on; };
      __game.play();
      while (__game.state !== 'ready') await new Promise((r) => setTimeout(r, 30));
      __game.bowl({ pace: 118, arm: 1, bend: 0, line: 0, length: 3, surface: 'balanced' });
      let result; const start = performance.now();
      while (performance.now() - start < 30000) {
        if (!result && __game.state === 'result') result = performance.now();
        if (result && __game.state === 'ready') { ready = performance.now(); break; }
        await new Promise((r) => setTimeout(r, 20));
      }
      const e = __game.S.innings.entries[0].result;
      return { runs: e.runs, wicket: e.wicket, label: e.label, shownAfter: Math.round(first - result), onScreen: Math.round(last - first), nextBall: Math.round(ready - result), framesPerSecond: Math.round(frames / (last - first) * 1000) };
    }, swing);
    console.log(name, JSON.stringify(seen));
    assert.ok(seen.onScreen >= 3000, name + ' shows the squad for at least 3 seconds');
  }));
  await b.close();
})().then(() => console.log('PASS'), (e) => { console.error('FAIL', e.message); process.exitCode = 1; }).finally(() => { server.kill(); setTimeout(() => process.exit(), 300); });
