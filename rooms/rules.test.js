// Checks extras, free hits, super overs, milestones and awards inside the real game. Run: node rooms/rules.test.js
const { spawn } = require('child_process'), path = require('path'), assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = Number(process.env.TEST_PORT) || 18500, SHOT = process.env.SHOT, errors = [];
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, CRICKET_DATA: require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'cricket-')), HTTP_PORT: PORT, HTTPS_PORT: PORT + 1, ROOM_TEST_EDITS: path.join(__dirname, 'test-edits.js') }, stdio: 'inherit' });
(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--mute-audio'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => /cheer squad/i.test(m.text()) && errors.push(m.text()));
  await p.goto(`http://localhost:${PORT}`);
  await p.waitForFunction(() => window.__game && window.SHOW);
  const got = await p.evaluate(() => {
    const out = {}, ball = { pace: 120, length: 6, line: 0, bend: 0, arm: 1 };
    const hit = (runs, more) => ({ runs, wicket: false, contact: runs > 0, label: '', ...more }), out1 = hit(0, { wicket: true, dismissal: 'Bowled' });
    const flight = (x, noBall) => ({ delivery: { ...ball, noBall }, contact: { x } });
    const play = (m, r, x = 0, noBall) => { const st = RULES.judge(r, flight(x, noBall), m.innings); m.innings.record({ ...ball, noBall }, st); if (m.innings.overComplete) m.innings.nextOver(); return st; };
    const state = (m) => [m.innings.runs, m.innings.wickets, m.innings.balls, m.innings.striker, m.innings.freeHit];

    let m = __game.make(3, 'batting');
    out.wide = [play(m, hit(0), 1).extra, ...state(m)];
    out.wideHit = play(m, hit(1), 1).extra;
    out.noball = [play(m, hit(4), 0, true).extra, ...state(m)];
    out.freeWide = [play(m, hit(0), -1).extra, ...state(m)];
    out.freeHit = [play(m, out1).wicket, ...state(m)];
    out.after = [play(m, out1).wicket, ...state(m)];
    out.extras = m.innings.extraRuns;

    m = __game.make(3, 'batting');
    const titles = () => (r) => SHOW.milestones(m, r).map((x) => x.title);
    out.sixes = [0, 1, 2].map(() => titles()(play(m, hit(6))));
    play(m, hit(6)); out.twentyfive = titles()(play(m, hit(4)));
    for (let i = 0; i < 3; i++) play(m, hit(4)); out.team = m.innings.runs;
    const three = []; for (let i = 0; i < 4; i++) play(m, hit(0)); for (let i = 0; i < 3; i++) three.push(titles()(play(m, out1))); out.hat = three;

    const match = (a, c) => { const g = __game.make(1, 'batting'); a.forEach((r) => play(g, r)); g.switchEnds(); c.forEach((r) => { if (!g.innings.complete) play(g, r); }); return g; };
    const six = (n) => Array.from({ length: 6 }, (_, i) => hit(i < n ? 6 : 0));
    m = match(six(1), six(2)); out.win = [m.verdict, m.tied, titles()(m.innings.entries.at(-1).result)[0], SHOW.awards(m).map((x) => x.slice(0, 3).join(' | '))];
    m = match(six(1), [hit(4), hit(2), ...six(0).slice(2)]);
    out.tie = [m.verdict, m.tied, SHOW.milestones(m, m.innings.entries.at(-1).result).length];
    const so = m.superOver(); out.super = [so.limit, so.role, m.role, so.innings.maxWickets, so.tied];
    play(so, out1); out.oneDown = so.innings.complete; play(so, out1); out.twoDown = so.innings.complete;
    so.switchEnds(); out.secondMax = so.innings.maxWickets; play(so, hit(1)); out.superVerdict = so.verdict; out.superAwards = SHOW.awards(so)[0][1];
    const slips = [.01, .04, .5].map((v) => { let first = true; return RULES.cpu({ ...ball }, (d) => __game.fly(d, 1), () => { if (first) { first = false; return v; } return .7; }); });
    out.cpu = [slips[0].noBall, +__game.fly(slips[1], 1).contact.x.toFixed(2), slips[2].noBall];
    out.step = [RULES.step(ball, { size: 1.6 }, { size: 1 }).noBall, RULES.step(ball, { size: 1.3 }, { size: 1 }).noBall];
    return out;
  });
  assert.deepStrictEqual(got, {
    wide: ['wide', 1, 0, 0, 0, false], wideHit: undefined, noball: ['noball', 7, 0, 1, 1, true], freeWide: ['wide', 8, 0, 1, 1, true], freeHit: [false, 8, 0, 2, 1, false], after: [true, 8, 1, 3, 2, false], extras: 3,
    sixes: [[], [], ['Three sixes in a row!']], twentyfive: ['25 up!'], team: 40, hat: [[], [], got.hat[2]],
    win: ['Ravi', false, got.win[2], got.win[3]].map((v, i) => i ? v : got.win[0]), tie: ['Match tied', true, 0], super: [1, 'bowling', 'bowling', 2, false],
    oneDown: false, twoDown: true, secondMax: 2, superVerdict: got.superVerdict, superAwards: got.superAwards, cpu: [true, .95, undefined], step: [true, undefined],
  });
  assert.ok(got.hat[2].includes('Hat-trick!')); assert.ok(/won by 10 wickets/.test(got.win[0]) && /win!$/.test(got.win[2])); assert.ok(/won the super over/.test(got.superVerdict));
  console.log(got.win, got.twentyfive, got.superVerdict, got.superAwards);
  if (SHOT) {
    await p.click('#camera'); await p.waitForTimeout(1500); await p.evaluate(() => __game.play()); await p.waitForTimeout(3500);
    await p.screenshot({ path: SHOT + '-far.png' });
    await p.evaluate(() => { CHEER.cut('#1f6fd6', 0, 6000); SHOW.flash('Fifty!', 'Asha · 52 off 21', '#1f6fd6', 1500); }); await p.waitForTimeout(900);
    await p.screenshot({ path: SHOT + '-cheer1.png' }); await p.waitForTimeout(1900); await p.screenshot({ path: SHOT + '-cheer2.png' });
  }
  assert.deepStrictEqual(errors, []); await b.close();
})().then(() => console.log('PASS'), (e) => { console.error('FAIL', e.message, errors); process.exitCode = 1; }).finally(() => { server.kill(); setTimeout(() => process.exit(), 300); });
