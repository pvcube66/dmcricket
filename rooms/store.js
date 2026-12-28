// Remembers finished room matches (for head-to-head records) and runs a small tournament. Everything stays on this laptop.
const fs = require('fs'), path = require('path');
module.exports = (folder) => {
  const read = (file, empty) => { try { return JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')); } catch { return empty; } };
  const write = (file, data) => { const to = path.join(folder, file); fs.writeFileSync(to + '.new', JSON.stringify(data, null, 1)); fs.renameSync(to + '.new', to); };
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const history = read('history.json', []);
  let cup = read('tournament.json', null);

  // Each match stores both players' names and innings; `won` is 0, 1 or null for a tie.
  function save(match) {
    history.push(match); write('history.json', history);
    if (cup && match.fixture) {
      const f = cup.fixtures.find((x) => x.id === match.fixture && !x.done);
      if (f) { f.done = true; f.won = match.won === null ? null : match.players[match.won]; f.scores = Object.fromEntries(match.players.map((n, i) => [n, match.innings[i]])); final(); write('tournament.json', cup); }
    }
  }
  function record(a, b) {
    if (!a || !b || same(a, b)) return null;
    const list = history.filter((m) => m.players.some((n) => same(n, a)) && m.players.some((n) => same(n, b))), wins = (n) => list.filter((m) => m.won !== null && same(m.players[m.won], n)).length;
    return { played: list.length, a: wins(a), b: wins(b), tied: list.filter((m) => m.won === null).length };
  }

  function table() {
    const rows = cup.players.map((name) => ({ name, played: 0, won: 0, lost: 0, tied: 0, points: 0, rate: 0, for: 0, faced: 0, against: 0, bowled: 0 }));
    for (const f of cup.fixtures) if (f.done && !f.final) for (const [me, you] of [[f.a, f.b], [f.b, f.a]]) {
      const r = rows.find((x) => x.name === me), mine = f.scores[me], yours = f.scores[you], full = cup.overs * 6;
      r.played++; if (f.won === null) { r.tied++; r.points++; } else if (f.won === me) { r.won++; r.points += 2; } else r.lost++;
      // As in real cricket, a side that is bowled out counts as having faced all its overs.
      r.for += mine.runs; r.faced += mine.wickets >= 10 ? full : mine.balls; r.against += yours.runs; r.bowled += yours.wickets >= 10 ? full : yours.balls;
    }
    for (const r of rows) r.rate = Math.round(((r.faced ? r.for / r.faced : 0) - (r.bowled ? r.against / r.bowled : 0)) * 600) / 100;
    return rows.sort((a, b) => b.points - a.points || b.rate - a.rate || a.name.localeCompare(b.name));
  }
  // Once every group game is played, the top two meet in the final.
  function final() {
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
    for (let round = 0; round < ring.length - 1; round++) { // everybody plays everybody, nobody twice in a round
      for (let i = 0; i < ring.length / 2; i++) { const a = ring[i], b = ring[ring.length - 1 - i]; if (a && b) fixtures.push({ id: String(fixtures.length + 1), a, b }); }
      ring.splice(1, 0, ring.pop());
    }
    cup = { players, overs: [1, 3, 5, 10].includes(overs) ? overs : 1, fixtures }; write('tournament.json', cup);
    return true;
  }
  return { save, record, start, fixture: (id) => cup?.fixtures.find((f) => f.id === id && !f.done), stop() { cup = null; write('tournament.json', null); }, get cup() { return cup && { ...cup, table: table() }; } };
};
