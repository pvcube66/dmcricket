// Plays a whole match between two browsers. Run: node rooms/test.js (OVERS=3, 5 or 10 for a longer one)
const { spawn } = require('child_process'), path = require('path'), assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = Number(process.env.TEST_PORT) || 18080;
const env = { ...process.env, HTTP_PORT: PORT, HTTPS_PORT: PORT + 1, ROOM_TEST_EDITS: path.join(__dirname, 'test-edits.js'), LOG_MISSING: '1' };
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...env, CRICKET_DATA: require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'cricket-')) } });
let log = ''; server.stdout.on('data', (d) => log += d); server.stderr.on('data', (d) => log += d);
const errors = [], pages = [], OVERS = Number(process.env.OVERS) || 1;
(async () => {
  await new Promise((r) => setTimeout(r, 1500));
  const browsers = [];
  for (const url of [`http://localhost:${PORT}`, `https://127.0.0.1:${PORT + 1}`]) {
    const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--mute-audio'] });
    browsers.push(b);
    const p = await (await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 480, height: 320 } })).newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => /mismatch/.test(m.text()) && errors.push(m.text()));
    await p.goto(url); pages.push(p);
  }
  const [host, guest] = pages;
  await host.click({ 1: '#quick', 3: '#three', 5: '#five', 10: '#ten' }[OVERS]); await host.fill('#playerName', 'Asha'); await guest.fill('#playerName', 'Ravi');
  await host.click('#roomNew');
  await host.waitForSelector('#roomStatus a');
  const code = (await host.locator('#roomStatus').textContent()).match(/code (\w{4})/)[1];
  if (process.env.SHOT) await host.screenshot({ path: process.env.SHOT + '-room.png' });
  // The guest picks different settings first; joining must replace them and lock both screens.
  await guest.click('#ten'); await guest.click('#bowling'); await guest.selectOption('#teamUs', { index: 3 });
  await guest.fill('#roomCode', code); await guest.click('#roomEnter');
  // The guest calls the toss; whoever wins puts the host in to bat.
  await guest.click('#roomAsk button:has-text("Heads")');
  const winner = await Promise.any([[host, 'Bat first'], [guest, 'Bowl first']].map(async ([p, choice]) => { await p.click(`#roomAsk button:has-text("${choice}")`, { timeout: 15000 }); return p; }));
  console.log('Toss won by', winner === host ? 'host' : 'guest');
  await Promise.all(pages.map((p) => p.waitForFunction(() => window.ROOM)));
  assert.deepStrictEqual(await Promise.all(pages.map((p) => p.evaluate(() => ROOM.batsFirst))), [true, false]);
  const menu = (p) => p.evaluate(() => {
    const all = [...document.querySelectorAll('.matchOptions .choices button, .matchOptions .modes button, #teamUs, #teamThem')];
    return { on: all.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim()), teams: [teamUs.selectedIndex, teamThem.selectedIndex], open: all.filter((b) => !b.disabled).length };
  });
  const [hostMenu, guestMenu] = [await menu(host), await menu(guest)];
  assert.deepStrictEqual(guestMenu.on, hostMenu.on); assert.deepStrictEqual(guestMenu.teams, [...hostMenu.teams].reverse());
  assert.ok(guestMenu.on.includes('Match') && parseInt(guestMenu.on.find((t) => /over/.test(t)), 10) === OVERS);
  assert.equal(hostMenu.open + guestMenu.open, 0, 'settings are locked');
  console.log('Same locked settings on both screens:', guestMenu.on.join(', '));
  if (process.env.SHOT) { await guest.setViewportSize({ width: 1280, height: 800 }); await guest.screenshot({ path: process.env.SHOT + '-guest.png' }); await guest.setViewportSize({ width: 480, height: 320 }); }
  // Skip the camera step, then run the game exactly as it would after setup.
  for (const p of pages) { await p.evaluate(() => { document.getElementById('camera').click(); }); }
  await Promise.all(pages.map((p) => p.waitForFunction(() => window.__game?.S, null, { timeout: 60000 })));
  const view = (p) => p.evaluate(() => { const s = __game.S; return { bat: s.batting.name, field: s.fielding.name, order: s.batting.players.map((x) => x.name), bowlers: s.innings.schedule, score: s.innings.score, card: s.innings.entries.map((e) => [e.ball.pace, e.result.runs, e.result.wicket, e.striker]), first: s.first?.score, verdict: s.verdict, surface: s.surface, target: s.innings.target }; });
  for (const p of pages) await p.evaluate(() => { __game.play(); });

  // Two innings end level, then a super over (guest bats first) settles it.
  for (let innings = 0; innings < 4; innings++) {
    const [batter, bowler] = innings === 0 || innings === 3 ? [host, guest] : [guest, host], length = innings < 2 ? OVERS * 6 : 6;
    assert.deepStrictEqual(await view(host), await view(guest));
    await batter.evaluate(() => { window.__n = 0; window.__swing = (e) => { const t = [5, 60, -30, 400, 20, 0][__game.S.innings.balls % 6]; return { time: e.impact + t, line: e.contact.x, power: .8, lift: t === 5 ? .5 : .1, stroke: { intent: 'drive', angle: .7 - t / 60, crossBat: 0, low: false, handsHigh: false, heightError: 0 } }; }; });
    if (innings === 3) await batter.evaluate(() => { window.__swing = () => undefined; });
    for (let ball = 0; ball < length; ball++) {
      if (await host.evaluate(() => __game.S.innings.complete)) break;
      await bowler.waitForFunction(() => __game.state === 'ready', null, { timeout: 90000 });
      if (!ball && !innings) { await batter.waitForFunction(() => /Waiting for the bowler/.test(__game.prompt), null, { timeout: 30000 }); if (process.env.SHOT) await batter.screenshot({ path: process.env.SHOT + '-wait.png' }); }
      const aim = [[0, 2.5], [.2, 5], [-.2, 6], [.1, 8], [0, 10], [-.3, 4]][ball % 6];
      await bowler.waitForSelector('#aimPanel:not([hidden])');
      await bowler.evaluate(([x, d]) => AIM.set(x, d), aim);
      if (!ball && !innings) { // the map and arrow keys must move the target too
        const map = await bowler.locator('#aimPanel svg').boundingBox();
        await bowler.mouse.click(map.x + map.width * .6, map.y + map.height * .4);
        assert.ok(await bowler.evaluate(() => AIM.x > .1 && AIM.d > 4 && AIM.d < 7));
        const before = await bowler.evaluate(() => AIM.d);
        await bowler.keyboard.press('ArrowUp'); assert.ok(await bowler.evaluate((d) => AIM.d < d, before));
        assert.ok(await batter.locator('#aimPanel').isHidden());
        if (process.env.SHOT) { await bowler.setViewportSize({ width: 1100, height: 720 }); await bowler.waitForTimeout(600); await bowler.screenshot({ path: process.env.SHOT + '-aim.png' }); await bowler.setViewportSize({ width: 480, height: 320 }); }
        await bowler.evaluate(([x, d]) => AIM.set(x, d), aim);
      }
      if (innings < 2 && ball === 3) { // a wide, then a no-ball, neither counting as a ball; same in both innings so they end level
        for (const [kind, total] of [['wide', 1], ['noball', 2]]) {
          await bowler.waitForFunction(() => __game.state === 'ready', null, { timeout: 90000 });
          await Promise.all(pages.map((p) => p.evaluate((k) => { RULES.WIDE = k === 'wide' ? 0 : .85; }, kind)));
          if (kind === 'wide') await batter.evaluate(() => { window.__old = window.__swing; window.__swing = () => undefined; });
          await bowler.evaluate((k) => { AIM.set(k === 'wide' ? .5 : 0, 8); __game.bowl({ pace: 120, arm: 1, bend: .1, line: 0, length: 5.5, surface: __game.S.surface, noBall: k === 'noball' }); }, kind);
          await Promise.all(pages.map((p) => p.waitForFunction((n) => __game.S.innings.extraRuns === n, total, { timeout: 90000 })));
          await batter.evaluate(() => { window.__swing = window.__old; });
          assert.deepStrictEqual(await view(host), await view(guest));
          assert.deepStrictEqual(await host.evaluate(() => [__game.S.innings.extra.result.extra, __game.S.innings.balls, __game.S.innings.freeHit]), [kind, 3, kind === 'noball']);
          console.log(`${kind}: ${(await view(host)).score}`);
        }
        await bowler.waitForFunction(() => __game.state === 'ready', null, { timeout: 90000 });
        await bowler.waitForSelector('#freeHit:not([hidden])');
        await bowler.evaluate(([x, d]) => AIM.set(x, d), aim);
      }
      await bowler.evaluate((n) => __game.bowl({ pace: 110 + (n % 6) * 4, arm: 1, bend: .1, line: -.1 + (n % 6) * .04, length: 5.5, surface: __game.S.surface }), ball);
      if (ball === 2) await batter.evaluate(() => { window.__unclear = 1; }); // camera never clear: replay once, then score
      if (ball === 1) { await bowler.evaluate(() => { __game.pause(); __game.resume(); }); }
      await Promise.all(pages.map((p) => p.waitForFunction((n) => __game.S.innings.balls === n, ball + 1, { timeout: 90000 })));
      const [a, b] = [await view(host), await view(guest)];
      assert.deepStrictEqual(a, b);
      assert.equal(await batter.evaluate(() => __game.S.innings.entries.at(-1).ball.length), aim[1], 'ball lands where the bowler aimed');
      if (ball === 2) assert.equal(await batter.evaluate(() => { const n = window.__unclear; window.__unclear = 0; return n; }), 3, 'unclear ball is replayed only once');
      console.log(`innings ${innings + 1}, ball ${ball + 1}: ${a.score}`);
    }
    await Promise.all(pages.map((p) => p.waitForFunction(() => __game.state === 'end', null, { timeout: 90000 })));
    if (process.env.SHOT) await bowler.screenshot({ path: `${process.env.SHOT}-end${innings}.png` });
    if (innings === 1) assert.match((await view(host)).verdict, OVERS ? /tied|won/ : /./);
    if (innings === 1 && !(await host.evaluate(() => __game.S.tied))) break;
    if (innings < 3) for (const p of pages) await p.evaluate(() => __game.next());
    if (innings === 1) { assert.equal(await host.evaluate(() => __game.S.limit), 1); console.log('Tied: super over'); }
  }
  const end = await view(host);
  const best = await Promise.all(pages.map((p) => p.locator('#awards').innerText())); assert.equal(best[0], best[1]); assert.match(best[0], /player of the match/i);
  console.log(best[0].replace(/\s*\n\s*/g, ' | '));
  assert.ok(end.verdict); assert.deepStrictEqual(errors, []);
  console.log('Result on both screens:', end.verdict);
  await Promise.all(browsers.map((b) => b.close()));
})().then(() => { console.log('PASS'); }, async (e) => {
  console.error('FAIL', e.message, errors, e.stack.match(/\w+\.js:\d+/g)); process.exitCode = 1;
  for (const p of pages) console.error(await p.evaluate(() => { const { S, state, prompt } = __game, i = S.innings; return JSON.stringify({ role: S.role, state, prompt, score: i.score, balls: i.balls, freeHit: i.freeHit, ball: ROOM.ball, shot: ROOM.shot, sent: ROOM.sent, wide: RULES.WIDE }); }).catch(String));
})
  .finally(() => { server.kill(); console.log(log); setTimeout(() => process.exit(), 500); });
