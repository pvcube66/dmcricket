// Local server: serves the game and passes messages between the two players in a room.
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const os = require('os'), crypto = require('crypto'), { execFileSync } = require('child_process');
const { apply, patchGame, patchPage } = require('./patch'), openStore = require('./store');

const HTTP_PORT = Number(process.env.HTTP_PORT) || 8080, HTTPS_PORT = Number(process.env.HTTPS_PORT) || 8443;
const DATA = path.join(__dirname, '../local-game'), SITE = path.join(DATA, 'site'), store = openStore(process.env.CRICKET_DATA || DATA);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', mp3: 'audio/mpeg', wasm: 'application/wasm', woff2: 'font/woff2', woff: 'font/woff', glb: 'model/gltf-binary' };

const main = fs.readdirSync(path.join(SITE, 'assets')).find((f) => /^index-.*\.js$/.test(f));
let game = patchGame(fs.readFileSync(path.join(SITE, 'assets', main), 'utf8'));
if (process.env.ROOM_TEST_EDITS) game = apply(game, require(path.resolve(process.env.ROOM_TEST_EDITS)));
// Read once, so editing files never changes a match in progress.
const scripts = Object.fromEntries(['sky', 'song', 'live', 'aim', 'umpire', 'captain', 'shots', 'bat', 'rules', 'cheer', 'show', 'cup', 'room'].map((f) => [`/${f}.js`, fs.readFileSync(path.join(__dirname, f + '.js'))]));
const watchPage = fs.readFileSync(path.join(__dirname, 'watch.html'));
const page = patchPage(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'));

const lan = Object.entries(os.networkInterfaces())
  .filter(([name]) => !/^(docker|br-|virbr|veth|lo)/.test(name))
  .flatMap(([, list]) => list).find((i) => i.family === 'IPv4' && !i.internal)?.address || '127.0.0.1';

const rooms = new Map(), ROOM_LIFE = 3 * 3600e3, WAIT = 10e3;
const cleanName = (n) => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 24);
const seat = () => ({ token: crypto.randomUUID(), inbox: [], seen: Date.now(), wake: null });
const online = (s) => !!s && (!!s.wake || Date.now() - s.seen < 20000);
const reply = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
function push(s, msg) { s.inbox.push(msg); s.wake?.(); }
setInterval(() => { for (const [c, r] of rooms) if (Date.now() - r.used > ROOM_LIFE) rooms.delete(c); }, 60e3).unref();

// Anyone watching a room gets the newest summary as soon as it changes.
function publish(room) { room.version = (room.version || 0) + 1; for (const wake of [...(room.watchers || [])]) wake(); }
const isLocal = (res) => /^(::ffff:)?127\.0\.0\.1$|^::1$/.test(res.socket.remoteAddress);
const innings = (i) => i && ['runs', 'wickets', 'balls'].every((k) => Number.isInteger(i[k]) && i[k] >= 0 && i[k] < 2000) ? { runs: i.runs, wickets: i.wickets, balls: i.balls } : null;

function find(code, token) {
  const room = rooms.get(String(code || '').toUpperCase()), me = room?.seats.findIndex((s) => s.token === token);
  if (!room || me < 0) return;
  room.used = Date.now();
  return { room, me: room.seats[me], peer: room.seats[1 - me] };
}

function handle(action, b, res) {
  if (action === 'tracking') {
    const num = (n) => Number.isFinite(n) ? Math.round(n) : 'never';
    const times = (Array.isArray(b.times) ? b.times : []).slice(-60).map(num);
    console.log(`unclear ball on ${/127\.0\.0\.1$|::1$/.test(res.socket.remoteAddress) ? 'this laptop' : "friend's laptop"}: ${b.again ? 'second time, scored' : 'replayed'}, camera readings per second ${num(b.fps)}, body seen ${num(b.body)} ms ago, hands ${num(b.hands)} ms ago, readings around contact [${times.filter((n) => n > -800)}]`);
    return reply(res, 200, {});
  }
  if (action === 'cup') return reply(res, 200, { cup: store.cup, local: isLocal(res) });
  if (action === 'cup-start' || action === 'cup-stop') {
    if (!isLocal(res)) return reply(res, 403, { error: 'Only the laptop running the game can change the tournament.' });
    if (action === 'cup-stop') store.stop(); else if (!store.start((Array.isArray(b.names) ? b.names : []).map(cleanName), b.overs)) return reply(res, 400, { error: 'Enter 3 to 8 different names.' });
    return reply(res, 200, { cup: store.cup, local: true });
  }
  if (action === 'rooms') return reply(res, 200, { rooms: [...rooms].filter(([, r]) => r.started).map(([code, r]) => ({ code, names: r.matches.map((m, i) => m.name || `Player ${i + 1}`) })) });
  if (action === 'watch') {
    const room = rooms.get(String(b.code || '').toUpperCase());
    if (!room?.started) return reply(res, 404, { error: 'That match is not on.' });
    const watchers = room.watchers ??= new Set(); let timer;
    const done = () => { clearTimeout(timer); watchers.delete(done); if (!res.writableEnded) reply(res, 200, { version: room.version || 0, live: room.live || null, reaction: room.reaction || null, wins: room.wins, series: room.host.series }); };
    if ((room.version || 0) !== Number(b.after)) return done();
    if (watchers.size > 100) return reply(res, 503, { error: 'Too many people watching.' });
    watchers.add(done); timer = setTimeout(done, WAIT); res.on('close', () => { clearTimeout(timer); watchers.delete(done); });
    return;
  }
  if (action === 'create') {
    if (rooms.size >= 200) return reply(res, 503, { error: 'Too many rooms open.' });
    const [us, them] = [Number(b.us), Number(b.them)];
    if (![us, them].every((n) => Number.isInteger(n) && n >= 0 && n < 50) || us === them) return reply(res, 400, { error: 'Pick two different teams.' });
    const pick = (list, v) => list.includes(v) ? v : list[0], fixture = b.fixture && store.fixture(b.fixture);
    if (b.fixture && ![fixture?.a, fixture?.b].includes(b.name)) return reply(res, 400, { error: 'That tournament match has already been played.' });
    let code;
    do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[crypto.randomInt(23)]).join(''); while (rooms.has(code));
    const s = seat();
    rooms.set(code, { used: Date.now(), seats: [s], host: { name: cleanName(b.name), us, them, overs: fixture ? store.cup.overs : [1, 3, 5].includes(b.overs) ? b.overs : 10, series: fixture ? 1 : pick([1, 3, 5], b.series), time: pick(['Night', 'Day', 'Sunset'], b.time), weather: pick(['Clear', 'Overcast', 'Rain', 'Dew'], b.weather), help: pick(['Full', 'Some', 'Off'], b.help), fixture: fixture?.id, surface: ['balanced', 'green', 'dry'][crypto.randomInt(3)] } });
    return reply(res, 200, { code, token: s.token, link: `https://${lan}:${HTTPS_PORT}/?room=${code}` });
  }
  if (action === 'join') {
    const code = String(b.code || '').trim().toUpperCase(), room = rooms.get(code);
    if (!room) return reply(res, 404, { error: 'No room with that code.' });
    if (room.seats.length > 1) return reply(res, 409, { error: 'That room is full.' });
    const s = seat(), h = room.host, game = h.fixture && store.fixture(h.fixture), name = game ? [game.a, game.b].find((n) => n !== h.name) : cleanName(b.name), record = store.record(h.name, name);
    room.seats.push(s);
    room.matches = [{ ...h, host: true, opponentName: name, record }, { ...h, us: h.them, them: h.us, name, opponentName: h.name, record: record && { ...record, a: record.b, b: record.a } }];
    room.wins = [0, 0]; room.played = 0; room.game = 1;
    room.seats.forEach((seat, i) => push(seat, { type: 'joined', match: room.matches[i], calls: i === 1 }));
    return reply(res, 200, { code, token: s.token });
  }
  const f = find(b.code, b.token);
  if (!f) return reply(res, 404, { error: 'This room has closed.' });
  // The visitor calls the toss, the server flips, and the winner picks bat or bowl.
  if (action === 'toss') {
    const { room } = f;
    if (!f.peer || room.winner || f.me !== room.seats[1] || !['heads', 'tails'].includes(b.call)) return reply(res, 400, { error: 'You can’t call the toss now.' });
    const coin = crypto.randomInt(2) ? 'heads' : 'tails';
    room.winner = coin === b.call ? f.me : f.peer;
    for (const s of room.seats) push(s, { type: 'toss', coin, won: s === room.winner });
    return reply(res, 200, {});
  }
  if (action === 'choose') {
    const { room } = f;
    if (room.winner !== f.me || room.started) return reply(res, 400, { error: 'You can’t choose now.' });
    room.started = true;
    room.seats.forEach((s, i) => push(s, { type: 'start', match: { ...room.matches[i], batsFirst: (s === f.me) === !!b.bat } }));
    return reply(res, 200, {});
  }
  // The first laptop to report a finished match counts it: series score, rivalry record and tournament table.
  if (action === 'result') {
    const { room } = f, i = room.seats.indexOf(f.me), mine = innings(b.mine), theirs = innings(b.theirs);
    if (!room.started || !mine || !theirs || ![true, false, null].includes(b.won)) return reply(res, 400, { error: 'Not a result.' });
    if (b.game !== room.game) return reply(res, 200, {});
    room.game++;
    const won = b.won === null ? null : b.won ? i : 1 - i, names = room.matches.map((m) => m.name), h = room.host;
    if (room.over) { room.wins = [0, 0]; room.played = 0; }
    room.played++; if (won !== null) room.wins[won]++;
    room.over = Math.max(...room.wins) > h.series / 2 || room.played >= h.series;
    if (names.every(Boolean)) store.save({ at: new Date().toISOString(), players: names, won, innings: i ? [theirs, mine] : [mine, theirs], overs: h.overs, fixture: h.fixture });
    h.fixture = undefined; // a rematch is just for fun
    const record = store.record(...names);
    room.seats.forEach((s, n) => push(s, { type: 'standing', wins: [room.wins[n], room.wins[1 - n]], over: room.over, series: h.series, record: record && (n ? { ...record, a: record.b, b: record.a } : record) }));
    publish(room);
    return reply(res, 200, {});
  }
  if (action === 'live') {
    if (f.me !== f.room.seats[0]) return reply(res, 403, { error: 'Not sent.' });
    f.room.live = b.live; publish(f.room);
    return reply(res, 200, {});
  }
  if (action === 'send') {
    if (b.msg?.type === 'react') { f.room.reaction = { id: (f.room.reaction?.id || 0) + 1, k: Number(b.msg.k) || 0, by: f.room.matches?.[f.room.seats.indexOf(f.me)]?.name || '' }; publish(f.room); }
    if (!f.peer || !['ball', 'shot', 'left', 'field', 'run', 'review', 'react'].includes(b.msg?.type)) return reply(res, 400, { error: 'Not sent.' });
    push(f.peer, b.msg);
    return reply(res, 200, {});
  }
  if (action === 'poll') {
    const after = Number(b.after) || 0;
    f.me.wake?.();
    let timer;
    const done = () => {
      clearTimeout(timer); if (f.me.wake === done) f.me.wake = null;
      f.me.seen = Date.now();
      if (!res.writableEnded) reply(res, 200, { messages: f.me.inbox.slice(after), next: f.me.inbox.length, peer: online(f.peer) });
    };
    if (f.me.inbox.length > after) return done();
    f.me.wake = done; timer = setTimeout(done, WAIT);
    res.on('close', () => { clearTimeout(timer); if (f.me.wake === done) { f.me.wake = null; f.me.seen = Date.now(); } });
    return;
  }
  reply(res, 404, { error: 'Unknown request.' });
}

// Walk-out songs stay in memory and disappear with the room.
function song(req, res, query) {
  const f = find(query.get('code'), query.get('token'));
  if (!f) return reply(res, 404, { error: 'This room has closed.' });
  if (req.method === 'GET') {
    if (!f.peer?.song) return reply(res, 404, { error: 'No song.' });
    res.writeHead(200, { 'Content-Type': f.peer.song.type, 'Content-Length': f.peer.song.data.length, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    return res.end(f.peer.song.data);
  }
  const type = req.headers['content-type'] || '', parts = []; let size = 0;
  if (req.method !== 'POST' || !/^audio\/[\w.+-]+$/.test(type)) return reply(res, 400, { error: 'Pick a music file.' });
  req.on('data', (c) => { size += c.length; if (size > 10e6) req.destroy(); else parts.push(c); });
  req.on('end', () => { f.me.song = { type, data: Buffer.concat(parts) }; if (f.peer) push(f.peer, { type: 'song' }); reply(res, 200, {}); });
}

function serve(req, res) {
  let url, query;
  try { const full = new URL(req.url, 'http://x'); url = decodeURIComponent(full.pathname); query = full.searchParams; } catch { res.writeHead(400).end(); return; }
  if (url.startsWith('/room/')) {
    if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] || '')) return reply(res, 405, { error: 'Not allowed.' });
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { raw += c; if (raw.length > 1e5) req.destroy(); });
    req.on('end', () => {
      let body;
      try { body = JSON.parse(raw); } catch { }
      if (!body || typeof body !== 'object') return reply(res, 400, { error: 'Bad request.' });
      handle(url.slice(6), body, res);
    });
    return;
  }
  const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : data); };
  if (url === '/song') return song(req, res, query);
  if (url === '/') return send(TYPES.html, page);
  if (url === '/watch') return send(TYPES.html, watchPage);
  if (scripts[url]) return send(TYPES.js, scripts[url]);
  if (url === '/assets/' + main) return send(TYPES.js, game);
  const root = url.startsWith('/dancers/') ? DATA : SITE, file = path.join(root, url);
  if (!file.startsWith((root === DATA ? path.join(DATA, 'dancers') : SITE) + path.sep)) { res.writeHead(404).end(); return; }
  fs.readFile(file, (err, data) => {
    if (!err) return send(TYPES[path.extname(file).slice(1)] || 'application/octet-stream', data);
    if (process.env.LOG_MISSING) console.log('missing', url);
    res.writeHead(404).end();
  });
}

// Browsers only allow the camera on a secure page, so friends connect over https.
const key = path.join(DATA, 'key.pem'), cert = path.join(DATA, `cert-${lan}.pem`);
if (!fs.existsSync(cert) || !fs.existsSync(key))
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-keyout', key, '-out', cert, '-subj', '/CN=cricket-room', '-addext', `subjectAltName=IP:${lan},IP:127.0.0.1,DNS:localhost`], { stdio: 'ignore' });
http.createServer(serve).listen(HTTP_PORT, '127.0.0.1', () => console.log(`You:         http://localhost:${HTTP_PORT}`));
https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve).listen(HTTPS_PORT, () => console.log(`Your friend: https://${lan}:${HTTPS_PORT}\nWatching:    https://${lan}:${HTTPS_PORT}/watch`));
