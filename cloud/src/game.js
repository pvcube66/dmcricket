// Cloud version of rooms/server.js: same room rules and messages, living in one
// Durable Object so both players always meet in the same place. Rooms stay in
// memory (like the laptop server); only the tournament and match history are
// saved, in this object's storage instead of JSON files.
const TYPES = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (code, body) => new Response(JSON.stringify(body), { status: code, headers: TYPES });
const ri = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const cleanName = (n) => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 24);
const innings = (i) => i && ['runs', 'wickets', 'balls'].every((k) => Number.isInteger(i[k]) && i[k] >= 0 && i[k] < 2000) ? { runs: i.runs, wickets: i.wickets, balls: i.balls } : null;
const WAIT = 10e3, ROOM_LIFE = 3 * 3600e3;

// Same tournament and head-to-head record as rooms/store.js, kept in memory and
// saved with persist() instead of writing files.
function openStore(state) {
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  function save(match) {
    state.history.push(match);
    if (state.cup && match.fixture) {
      const f = state.cup.fixtures.find((x) => x.id === match.fixture && !x.done);
      if (f) { f.done = true; f.won = match.won === null ? null : match.players[match.won]; f.scores = Object.fromEntries(match.players.map((n, i) => [n, match.innings[i]])); final(); }
    }
  }
  function record(a, b) {
    if (!a || !b || same(a, b)) return null;
    const list = state.history.filter((m) => m.players.some((n) => same(n, a)) && m.players.some((n) => same(n, b))), wins = (n) => list.filter((m) => m.won !== null && same(m.players[m.won], n)).length;
    return { played: list.length, a: wins(a), b: wins(b), tied: list.filter((m) => m.won === null).length };
  }
  function table() {
    const cup = state.cup, rows = cup.players.map((name) => ({ name, played: 0, won: 0, lost: 0, tied: 0, points: 0, rate: 0, for: 0, faced: 0, against: 0, bowled: 0 }));
    for (const f of cup.fixtures) if (f.done && !f.final) for (const [me, you] of [[f.a, f.b], [f.b, f.a]]) {
      const r = rows.find((x) => x.name === me), mine = f.scores[me], yours = f.scores[you], full = cup.overs * 6;
      r.played++; if (f.won === null) { r.tied++; r.points++; } else if (f.won === me) { r.won++; r.points += 2; } else r.lost++;
      r.for += mine.runs; r.faced += mine.wickets >= 10 ? full : mine.balls; r.against += yours.runs; r.bowled += yours.wickets >= 10 ? full : yours.balls;
    }
    for (const r of rows) r.rate = Math.round(((r.faced ? r.for / r.faced : 0) - (r.bowled ? r.against / r.bowled : 0)) * 600) / 100;
    return rows.sort((a, b) => b.points - a.points || b.rate - a.rate || a.name.localeCompare(b.name));
  }
  function final() {
    const cup = state.cup;
    if (cup.fixtures.some((f) => !f.done)) return;
    const last = cup.fixtures.find((f) => f.final);
    if (last) { cup.winner = last.won ?? table().find((r) => r.name === last.a || r.name === last.b).name; return; }
    const [a, b] = table(); cup.fixtures.push({ id: 'final', a: a.name, b: b.name, final: true });
  }
  function start(names, overs) {
    const players = [];
    for (const n of names) if (n && !players.some((p) => same(p, n))) players.push(n);
    if (players.length < 3 || players.length > 8) return false;
    const ring = players.length % 2 ? [...players, null] : [...players], fixtures = [];
    for (let round = 0; round < ring.length - 1; round++) {
      for (let i = 0; i < ring.length / 2; i++) { const a = ring[i], b = ring[ring.length - 1 - i]; if (a && b) fixtures.push({ id: String(fixtures.length + 1), a, b }); }
      ring.splice(1, 0, ring.pop());
    }
    state.cup = { players, overs: [1, 3, 5, 10].includes(overs) ? overs : 1, fixtures };
    return true;
  }
  return {
    save, record, start,
    fixture: (id) => state.cup?.fixtures.find((f) => f.id === id && !f.done),
    stop() { state.cup = null; },
    get cup() { return state.cup && { ...state.cup, table: table() }; },
  };
}

export class GameDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.rooms = new Map();
    this.state = null;
  }
  async load() {
    if (!this.state) this.state = (await this.ctx.storage.get('state')) || { history: [], cup: null };
    return this.state;
  }
  async persist() { await this.ctx.storage.put('state', this.state); }

  seat() { return { token: crypto.randomUUID(), inbox: [], seen: Date.now(), wake: null }; }
  online(s) { return !!s && (!!s.wake || Date.now() - s.seen < 20000); }
  push(s, msg) { s.inbox.push(msg); s.wake?.(); }
  publish(room) { room.version = (room.version || 0) + 1; for (const wake of [...(room.watchers || [])]) wake(); }
  find(code, token) {
    const room = this.rooms.get(String(code || '').toUpperCase()), me = room?.seats.findIndex((s) => s.token === token);
    if (!room || me < 0) return;
    room.used = Date.now();
    return { room, me: room.seats[me], peer: room.seats[1 - me] };
  }
  // Hold a long-poll open until woken, the wait runs out, or the player goes away.
  waitFor(signal, setWake) {
    return new Promise((resolve) => {
      const done = () => { clearTimeout(timer); signal?.removeEventListener('abort', done); resolve(); };
      const timer = setTimeout(done, WAIT);
      setWake(done);
      if (signal?.aborted) done(); else signal?.addEventListener('abort', done, { once: true });
    });
  }

  async handle(action, b, signal, origin, store) {
    if (action === 'tracking') return reply(200, {}); // The laptop server only logs this; the cloud has nothing to log to.
    if (action === 'cup') return reply(200, { cup: store.cup, local: true });
    if (action === 'cup-start' || action === 'cup-stop') {
      if (action === 'cup-stop') store.stop(); else if (!store.start((Array.isArray(b.names) ? b.names : []).map(cleanName), b.overs)) return reply(400, { error: 'Enter 3 to 8 different names.' });
      await this.persist();
      return reply(200, { cup: store.cup, local: true });
    }
    if (action === 'rooms') return reply(200, { rooms: [...this.rooms].filter(([, r]) => r.started).map(([code, r]) => ({ code, names: r.matches.map((m, i) => m.name || `Player ${i + 1}`) })) });
    if (action === 'watch') {
      const room = this.rooms.get(String(b.code || '').toUpperCase());
      if (!room?.started) return reply(404, { error: 'That match is not on.' });
      const done = () => reply(200, { version: room.version || 0, live: room.live || null, reaction: room.reaction || null, wins: room.wins, series: room.host.series });
      if ((room.version || 0) !== Number(b.after)) return done();
      if ((room.watchers?.size || 0) > 100) return reply(503, { error: 'Too many people watching.' });
      const watchers = room.watchers ??= new Set();
      let mine;
      await this.waitFor(signal, (wake) => { mine = wake; watchers.add(wake); });
      watchers.delete(mine);
      return done();
    }
    if (action === 'create') {
      if (this.rooms.size >= 200) return reply(503, { error: 'Too many rooms open.' });
      const [us, them] = [Number(b.us), Number(b.them)];
      if (![us, them].every((n) => Number.isInteger(n) && n >= 0 && n < 50) || us === them) return reply(400, { error: 'Pick two different teams.' });
      const pick = (list, v) => list.includes(v) ? v : list[0], fixture = b.fixture && store.fixture(b.fixture);
      if (b.fixture && ![fixture?.a, fixture?.b].includes(b.name)) return reply(400, { error: 'That tournament match has already been played.' });
      let code;
      do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[ri(23)]).join(''); while (this.rooms.has(code));
      const s = this.seat();
      this.rooms.set(code, { used: Date.now(), seats: [s], host: { name: cleanName(b.name), us, them, overs: fixture ? store.cup.overs : [1, 3, 5].includes(b.overs) ? b.overs : 10, series: fixture ? 1 : pick([1, 3, 5], b.series), time: pick(['Night', 'Day', 'Sunset'], b.time), weather: pick(['Clear', 'Overcast', 'Rain', 'Dew'], b.weather), help: pick(['Full', 'Some', 'Off'], b.help), fixture: fixture?.id, surface: ['balanced', 'green', 'dry'][ri(3)] } });
      return reply(200, { code, token: s.token, link: `${origin}/?room=${code}` });
    }
    if (action === 'join') {
      const code = String(b.code || '').trim().toUpperCase(), room = this.rooms.get(code);
      if (!room) return reply(404, { error: 'No room with that code.' });
      if (room.seats.length > 1) return reply(409, { error: 'That room is full.' });
      const s = this.seat(), h = room.host, game = h.fixture && store.fixture(h.fixture), name = game ? [game.a, game.b].find((n) => n !== h.name) : cleanName(b.name), record = store.record(h.name, name);
      room.seats.push(s);
      room.matches = [{ ...h, host: true, opponentName: name, record }, { ...h, us: h.them, them: h.us, name, opponentName: h.name, record: record && { ...record, a: record.b, b: record.a } }];
      room.wins = [0, 0]; room.played = 0; room.game = 1;
      room.seats.forEach((seat, i) => this.push(seat, { type: 'joined', match: room.matches[i], calls: i === 1 }));
      return reply(200, { code, token: s.token });
    }
    const f = this.find(b.code, b.token);
    if (!f) return reply(404, { error: 'This room has closed.' });
    if (action === 'toss') {
      const { room } = f;
      if (!f.peer || room.winner || f.me !== room.seats[1] || !['heads', 'tails'].includes(b.call)) return reply(400, { error: 'You can’t call the toss now.' });
      const coin = ri(2) ? 'heads' : 'tails';
      room.winner = coin === b.call ? f.me : f.peer;
      for (const s of room.seats) this.push(s, { type: 'toss', coin, won: s === room.winner });
      return reply(200, {});
    }
    if (action === 'choose') {
      const { room } = f;
      if (room.winner !== f.me || room.started) return reply(400, { error: 'You can’t choose now.' });
      room.started = true;
      room.seats.forEach((s, i) => this.push(s, { type: 'start', match: { ...room.matches[i], batsFirst: (s === f.me) === !!b.bat } }));
      return reply(200, {});
    }
    if (action === 'result') {
      const { room } = f, i = room.seats.indexOf(f.me), mine = innings(b.mine), theirs = innings(b.theirs);
      if (!room.started || !mine || !theirs || ![true, false, null].includes(b.won)) return reply(400, { error: 'Not a result.' });
      if (b.game !== room.game) return reply(200, {});
      room.game++;
      const won = b.won === null ? null : b.won ? i : 1 - i, names = room.matches.map((m) => m.name), h = room.host;
      if (room.over) { room.wins = [0, 0]; room.played = 0; }
      room.played++; if (won !== null) room.wins[won]++;
      room.over = Math.max(...room.wins) > h.series / 2 || room.played >= h.series;
      if (names.every(Boolean)) { store.save({ at: new Date().toISOString(), players: names, won, innings: i ? [theirs, mine] : [mine, theirs], overs: h.overs, fixture: h.fixture }); await this.persist(); }
      h.fixture = undefined;
      const record = store.record(...names);
      room.seats.forEach((s, n) => this.push(s, { type: 'standing', wins: [room.wins[n], room.wins[1 - n]], over: room.over, series: h.series, record: record && (n ? { ...record, a: record.b, b: record.a } : record) }));
      this.publish(room);
      return reply(200, {});
    }
    if (action === 'live') {
      if (f.me !== f.room.seats[0]) return reply(403, { error: 'Not sent.' });
      f.room.live = b.live; this.publish(f.room);
      return reply(200, {});
    }
    if (action === 'send') {
      if (b.msg?.type === 'react') { f.room.reaction = { id: (f.room.reaction?.id || 0) + 1, k: Number(b.msg.k) || 0, by: f.room.matches?.[f.room.seats.indexOf(f.me)]?.name || '' }; this.publish(f.room); }
      if (!f.peer || !['ball', 'shot', 'left', 'field', 'run', 'review', 'react'].includes(b.msg?.type)) return reply(400, { error: 'Not sent.' });
      this.push(f.peer, b.msg);
      return reply(200, {});
    }
    if (action === 'poll') {
      const after = Number(b.after) || 0;
      f.me.wake?.();
      let wake;
      const done = () => { if (f.me.wake === wake) f.me.wake = null; f.me.seen = Date.now(); return reply(200, { messages: f.me.inbox.slice(after), next: f.me.inbox.length, peer: this.online(f.peer) }); };
      if (f.me.inbox.length > after) return done();
      await this.waitFor(signal, (w) => { wake = w; f.me.wake = w; });
      return done();
    }
    return reply(404, { error: 'Unknown request.' });
  }

  // Walk-out songs stay in memory and disappear with the room, same as the laptop server.
  async song(request, url) {
    const f = this.find(url.searchParams.get('code'), url.searchParams.get('token'));
    if (!f) return reply(404, { error: 'This room has closed.' });
    if (request.method === 'GET') {
      if (!f.peer?.song) return reply(404, { error: 'No song.' });
      return new Response(f.peer.song.data, { headers: { 'Content-Type': f.peer.song.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
    const type = request.headers.get('content-type') || '';
    if (request.method !== 'POST' || !/^audio\/[\w.+-]+$/.test(type)) return reply(400, { error: 'Pick a music file.' });
    const data = await request.arrayBuffer();
    if (data.byteLength > 10e6) return reply(400, { error: 'That file is too big.' });
    f.me.song = { type, data: new Uint8Array(data) };
    if (f.peer) this.push(f.peer, { type: 'song' });
    return reply(200, {});
  }

  async fetch(request) {
    // Old rooms close themselves after 3 hours, checked on the next request (no timers here).
    for (const [c, r] of this.rooms) if (Date.now() - r.used > ROOM_LIFE) this.rooms.delete(c);
    const url = new URL(request.url);
    const store = openStore(await this.load());
    if (url.pathname === '/song') return this.song(request, url);
    const action = url.pathname.slice(6); // after '/room/'
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return reply(400, { error: 'Bad request.' });
    return this.handle(action, body, request.signal, url.origin, store);
  }
}
