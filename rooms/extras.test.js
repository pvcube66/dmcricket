// Checks room extras: series, rivalry, tournament, reactions, songs, watching, weather, dances. Run: node rooms/extras.test.js
const { spawn } = require('child_process'), path = require('path'), assert = require('assert'), fs = require('fs'), os = require('os');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const PORT = Number(process.env.TEST_PORT) || 18500, SHOT = process.env.SHOT, errors = [], DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'cricket-'));
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, CRICKET_DATA: DATA, HTTP_PORT: PORT, HTTPS_PORT: PORT + 1, ROOM_TEST_EDITS: path.join(__dirname, 'test-edits.js') }, stdio: 'ignore' });
const wav = () => { const n = 8000 * 14, b = Buffer.alloc(44 + n, 128); b.write('RIFF'); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b; };
(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const page = async (url = '/', size = { width: 1000, height: 640 }) => { const p = await (await b.newContext({ viewport: size })).newPage(); p.on('pageerror', (e) => errors.push(e.stack)); await p.goto(`http://localhost:${PORT}${url}`); return p; };
  const text = (p, id, want) => p.waitForFunction(([i, w]) => new RegExp(w).test(document.getElementById(i).innerText), [id, want], { timeout: 15000 });
  const enter = async (host, guest) => { // create, join, toss, choose
    await host.waitForSelector('#roomStatus a'); const code = (await host.innerText('#roomStatus')).match(/code (\w{4})/)[1];
    await guest.fill('#roomCode', code); await guest.click('#roomEnter'); await guest.click('#roomAsk button:has-text("Heads")');
    await Promise.race([host, guest].map((p) => p.click('#roomAsk button:has-text("Bat first")', { timeout: 15000 }).catch(() => new Promise(() => {}))));
    await Promise.all([host, guest].map((p) => p.waitForFunction(() => window.ROOM, null, { timeout: 15000 }))); return code;
  };
  const finish = (p, mine, theirs) => p.evaluate(([m, t]) => { const i = (runs) => ({ runs, wickets: 1, balls: 6, complete: true }), S = { role: 'batting', innings: i(m), first: i(t) }; ROOM.current = S; ROOM.finished(S); }, [mine, theirs]);

  const [host, guest] = await Promise.all([page(), page()]);
  await host.fill('#playerName', 'Asha'); await guest.fill('#playerName', 'Ravi'); await guest.click('#three');
  await host.click('#quick'); await host.click('#extras summary'); if (SHOT) await host.screenshot({ path: SHOT + '-extras.png' });
  for (const [id, v] of [['skyTime', 'Sunset'], ['skyWeather', 'Rain'], ['seriesLength', '3'], ['battingHelp', 'Some']]) await host.selectOption('#' + id, v);
  await host.setInputFiles('#songPick', { name: 'my song.wav', mimeType: 'audio/wav', buffer: wav() });
  await host.click('#roomNew'); await enter(host, guest);
  assert.deepStrictEqual(await guest.evaluate(() => [SKY.time, SKY.weather, BAT.help, ROOM.series, ROOM.overs, document.getElementById('skyWeather').disabled]), ['Sunset', 'Rain', 'Some', 3, 1, true]);
  assert.notEqual(await host.evaluate(() => ROOM.batsFirst), await guest.evaluate(() => ROOM.batsFirst));
  await guest.waitForFunction(() => { SONG.walk(false); return SONG.playing.includes('/song?'); }, null, { timeout: 10000 }); assert.ok(await host.evaluate(() => { SONG.walk(true); return SONG.playing.startsWith('blob:'); }));
  assert.equal(await guest.evaluate(async () => (await fetch(SONG.playing)).headers.get('content-type')), 'audio/wav'); await Promise.all([host, guest].map((p) => p.evaluate(() => SONG.stop())));
  console.log('room: same weather, help and series on both screens, song heard by the friend');

  for (const p of [host, guest]) await p.evaluate(() => document.getElementById('camera').click());
  await Promise.all([host, guest].map((p) => p.waitForFunction(() => window.__game?.S))); for (const p of [host, guest]) await p.evaluate(() => __game.play());
  await Promise.all([host, guest].map((p) => p.waitForFunction(() => __game.state === 'ready', null, { timeout: 30000 })));
  const tv = await page('/watch', { width: 390, height: 800 }); await text(tv, 'who', 'batting');
  const [batter, bowler] = await host.evaluate(() => __game.S.role) === 'batting' ? [host, guest] : [guest, host];
  await batter.evaluate(() => { window.__swing = (e) => ({ time: e.impact, line: e.contact.x, power: .95, lift: .6, stroke: { angle: .3, crossBat: 0, low: false, handsHigh: false, heightError: 0 } }); });
  await bowler.evaluate(() => __game.bowl({ pace: 110, arm: 1, bend: .4, line: 0, length: 5, surface: __game.S.surface }));
  await Promise.all([host, guest].map((p) => p.waitForFunction(() => __game.S.innings.balls === 1, null, { timeout: 30000 })));
  const balls = await Promise.all([host, guest].map((p) => p.evaluate(() => { const e = __game.S.innings.entries[0]; return [e.ball.bend, e.result.runs, e.result.strike.shot]; })));
  assert.deepStrictEqual(balls[0], balls[1]); assert.ok(balls[0][0] < .4, 'a wet ball swings less');
  await text(tv, 'score', String(balls[0][1])); await text(tv, 'last', 'km/h');
  await guest.click('#reactions button >> nth=1'); await host.waitForFunction(() => /Ravi: Well played/.test(document.querySelector('.reaction')?.textContent), null, { timeout: 8000 }); await text(tv, 'react', 'Well played Ravi');
  if (SHOT) { await host.screenshot({ path: SHOT + '-rain.png' }); await tv.screenshot({ path: SHOT + '-watch.png' }); }
  console.log('watching:', (await tv.innerText('main')).replace(/\s*\n\s*/g, ' | ').slice(0, 160));

  const first = await host.evaluate(() => ROOM.batsFirst);
  await finish(host, 20, 10); await finish(guest, 10, 20); await text(host, 'standing', '').catch(() => {}); const line = (p, want) => p.waitForFunction((w) => new RegExp(w).test(document.getElementById('standing').textContent), want, { timeout: 8000 });
  await line(host, 'You lead the series 1–0 .best of 3.*All time: you 1, Ravi 0'); await line(guest, 'Asha leads the series 1–0.*All time: you 0, Asha 1');
  for (const p of [host, guest]) await p.evaluate(() => { ROOM.prepare(ROOM.current); ROOM.newMatch({}); });
  assert.equal(await host.evaluate(() => ROOM.batsFirst), !first, 'the other player bats first next time');
  await finish(guest, 5, 9); await finish(host, 9, 5); await line(host, 'You win the series 2–0'); await line(guest, 'Asha wins the series 2–0');
  assert.equal(JSON.parse(fs.readFileSync(path.join(DATA, 'history.json'))).length, 2, 'each match is counted once'); console.log('series and rivalry: counted once each, best of 3 won 2–0');

  // Tournament: three names, one match played through a room, and the table updates.
  const [one, two] = await Promise.all([page(), page()]);
  await one.click('text=Tournament'); for (const [i, n] of ['Asha', 'Ravi', 'Sam'].entries()) await one.fill(`#cup input >> nth=${i}`, n);
  await one.click('text=Start tournament'); await one.waitForSelector('#cup table'); if (SHOT) await one.screenshot({ path: SHOT + '-cup.png' });
  const [a, z] = await one.evaluate(() => [...document.querySelector('#cup li div').children].map((x) => x.textContent.replace(' plays here', '')));
  await one.click('#cup li button >> nth=1'); await enter(one, two); assert.deepStrictEqual(await one.evaluate(() => [ROOM.name, ROOM.opponentName, ROOM.overs]), [z, a, 1]); assert.equal(await two.evaluate(() => ROOM.name), a);
  await finish(two, 12, 6); await two.waitForFunction(() => document.getElementById('standing').textContent, null, { timeout: 8000 });
  const cup = await one.evaluate(async () => (await (await fetch('/room/cup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json()).cup);
  assert.deepStrictEqual([cup.table[0].name, cup.table[0].points, cup.fixtures[0].won], [a, 2, a]); console.log('tournament: room uses the fixture, winner gets 2 points');

  // Weather looks and dances, in a match against the computer.
  const solo = await page(); await solo.evaluate(() => { document.getElementById('three').click(); document.getElementById('batting').click(); document.getElementById('camera').click(); }); await solo.waitForTimeout(1000); await solo.evaluate(() => __game.play()); await solo.waitForTimeout(2500);
  if (SHOT) for (const [t, w] of [['Day', 'Clear'], ['Sunset', 'Clear'], ['Day', 'Overcast'], ['Night', 'Dew']]) { await solo.evaluate(([t, w]) => { SKY.set(t, w); __game.pause(); __game.resume(); }, [t, w]); await solo.waitForTimeout(500); await solo.screenshot({ path: `${SHOT}-sky-${t}-${w}.png` }); }
  await solo.evaluate(() => SKY.set('Night', 'Clear'));
  for (const kind of ['four', 'six', 'wicket', 'win']) { await solo.evaluate((k) => CHEER.cut('#1d6fe0', 0, 2500, k), kind); await solo.waitForTimeout(1500); assert.equal(await solo.evaluate(() => CHEER.routine), kind); if (SHOT) await solo.screenshot({ path: `${SHOT}-dance-${kind}.png` }); }
  assert.deepStrictEqual(errors, []); await b.close();
})().then(() => console.log('PASS'), (e) => { console.error('FAIL', e.message, errors, e.stack.match(/extras.test.js:\d+/g)); process.exitCode = 1; }).finally(() => { server.kill(); fs.rmSync(DATA, { recursive: true, force: true }); setTimeout(() => process.exit(), 300); });
