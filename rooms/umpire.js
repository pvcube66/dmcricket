// Decisions made after the ball: risky extra runs, and DRS reviews of LBW calls.
// In a room the side that decides sends its choice, and both laptops work out the same result from it.
(() => {
  const NEED = [0, 3.05, 6.35, 9.65]; // seconds the fielders must take for each run
  // The same ball always gives the same number, on either laptop.
  const chance = (b, salt) => { const v = Math.sin(b.pace * 12.9898 + (b.line || 0) * 78.233 + b.length * 37.719 + salt) * 43758.5453; return v - Math.floor(v); };
  const later = (ms, run) => setTimeout(run, ms);

  // --- LBW: the umpire on the field is sometimes wrong ---
  function onField(result, flight) {
    const out = result.dismissal === 'LBW', at = flight.point(flight.stumps), near = Math.abs(Math.abs(at.x) - .11) < .09;
    const wrong = chance(flight.delivery, 1) < (near ? .4 : .12), given = out !== wrong;
    const truth = { out, reason: result.dismissal ? '' : result.tip };
    return { ...result, truth, wicket: given, dismissal: given ? 'LBW' : undefined, label: given ? 'LBW!' : 'Not out', tip: given ? 'Given out leg before' : 'The umpire says not out' };
  }
  const settled = (r, out) => ({ ...r, truth: undefined, wicket: out, dismissal: out ? 'LBW' : undefined, label: out ? 'LBW!' : 'Not out', tip: out ? 'Three reds · hitting the stumps' : r.truth.reason || 'Not out' });

  // --- Extra runs ---
  const short = (st) => NEED[st.runs + 1] - (st.fielding.time / 1000 + .48 + st.strike.end / 26);
  const canRun = (S, st) => !!st?.contact && !!st.fielding && !st.fielding.caught && !st.wicket && !st.extra && st.runs < 3 && !S.innings.complete;

  let going = false, opened = null, waitFrom = 0, busy = false, replay = null, review = null, upSince = 0, upFired = false, chip, board;
  const prompt = (title, detail, button, run) => {
    chip.replaceChildren(Object.assign(document.createElement('strong'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: detail }));
    if (button) chip.append(Object.assign(document.createElement('button'), { textContent: button, onclick: run }));
    chip.hidden = false;
  };
  const run = () => { if (opened && !going) { going = true; prompt('Running!', 'Go go go!'); } };

  window.UMP = {
    onField, chance, canRun, short,
    busy: () => busy,
    hold(ms) { return busy ? Infinity : ms; },
    // Both hands above the head for a moment: "run!" or "review!".
    track(body, now) {
      const up = [body.left, body.right].every((h) => h && h.y < body.headY);
      if (!up) { upSince = 0; upFired = false; return; }
      upSince ||= now;
      if (now - upSince > 330 && !upFired) { upFired = true; if (review) review(true); else run(); }
    },
    // Each frame while the ball is in the field. Returns true once the runs are final.
    running(S, st, batting, ms, end) {
      if (!canRun(S, st)) return ms >= end;
      if (batting) {
        if (opened !== st && ms > 450) { opened = st; going = false; const s = short(st); prompt(`Take ${st.runs ? 'another' : 'a quick'} run?`, (s < .6 ? 'Good chance' : s < 1.2 ? 'Risky' : 'Very risky') + ' · raise both hands or press Space', 'Run!', run); }
        return ms >= Math.max(end, 2100) || (going && ms >= end);
      }
      if (!window.ROOM) return ms >= end;
      if (ms < end) { waitFrom = 0; return false; }
      waitFrom ||= performance.now();
      return ROOM.runs.length > 0 || ROOM.closed || performance.now() - waitFrom > 20000;
    },
    runs(S, st, batting, ball) {
      if (!canRun(S, st)) return st;
      let go = going;
      if (batting) { if (window.ROOM) ROOM.send({ type: 'run', go }); } else go = window.ROOM ? !!ROOM.runs.shift() : short(st) < 1.1 && Math.random() < .18;
      opened = null; going = false; waitFrom = 0; chip.hidden = true;
      if (!go) return st;
      const safe = short(st) <= .2 + 1.5 * chance(ball, 2 + S.innings.balls), runs = st.runs + 1;
      return safe ? { ...st, runs, label: runs + (runs === 1 ? ' run' : ' runs'), tip: 'Quick running · just made it' }
        : { ...st, wicket: true, dismissal: 'Run out', label: 'Run out!', tip: `Thrown in from ${st.fielding.name.toLowerCase()}` };
    },
    // After an LBW shout: offer the review, show the ball track, then carry on.
    review(S, r, batting, flight, game, done) {
      if (!r.truth) return done();
      const left = S.innings.reviews ??= { bat: 1, field: 1 }, side = r.wicket ? 'bat' : 'field', human = (side === 'bat') === batting, wrong = r.truth.out !== r.wicket;
      const finish = () => { busy = false; replay = null; review = null; board.hidden = chip.hidden = true; game.touch(); done(); };
      if (!left[side]) return finish();
      busy = true;
      const decide = (yes) => {
        review = null; chip.hidden = true;
        if (!yes) return finish();
        const start = Math.max(0, flight.bounce - 420), length = (flight.stumps - start) / .27;
        replay = { from: performance.now(), start, stumps: flight.stumps, length };
        const pitched = !/Pitched/.test(r.truth.reason), hit = !/Impact/.test(r.truth.reason), wickets = r.truth.out || flight.onTarget;
        const rows = [['Pitching', pitched ? 'In line' : 'Outside leg', pitched], ['Impact', hit ? 'In line' : r.truth.reason.replace('Impact ', ''), hit], ['Wickets', wickets ? 'Hitting' : 'Missing', wickets]];
        board.replaceChildren(Object.assign(document.createElement('b'), { textContent: 'DRS · Ball tracking' }), ...rows.map(([n]) => Object.assign(document.createElement('div'), { textContent: n })), document.createElement('strong')); board.hidden = false;
        const cells = board.querySelectorAll('div');
        rows.forEach(([, text, red], i) => later([.35, .72, 1][i] * length + 500 * (i === 2), () => { cells[i].append(Object.assign(document.createElement('span'), { textContent: text })); cells[i].className = red ? 'red' : 'green'; }));
        later(length + 2200, () => {
          board.lastChild.textContent = wrong ? `Overturned: ${r.truth.out ? 'OUT!' : 'NOT OUT!'}` : `Decision stays: ${r.wicket ? 'OUT' : 'NOT OUT'}`;
          game.amend(settled(r, r.truth.out)); if (!wrong) left[side]--;
          later(2300, finish);
        });
      };
      if (!human) {
        if (!window.ROOM) return later(900, () => decide(Math.random() < (wrong ? .7 : .08)));
        prompt('Review?', 'Your friend is deciding…');
        const from = performance.now();
        return void (function wait() { if (ROOM.reviews.length) decide(ROOM.reviews.shift()); else if (ROOM.closed || performance.now() - from > 30000) decide(false); else later(100, wait); })();
      }
      let answered = false;
      review = (yes) => { if (answered) return; answered = true; if (window.ROOM) ROOM.send({ type: 'review', yes }); decide(yes); };
      prompt(r.wicket ? 'Given out! Review it?' : 'Not out! Review it?', 'Raise both hands or press R · 1 review left', 'Review', () => review?.(true));
      const ask = review; later(6000, () => ask(false));
    },
    // Slow the replay down, and only show the predicted path while reviewing.
    time(q) { if (!replay) return q; const t = performance.now() - replay.from; return t < replay.length ? replay.start + t * .27 : replay.stumps + t - replay.length; },
    view(st) { return replay && st ? { ...st, tracking: true, wicket: st.truth ? st.truth.out : st.wicket } : st; },
    clear() { chip.hidden = true; opened = null; going = false; },
  };

  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #decision{position:fixed;left:50%;top:128px;transform:translateX(-50%);z-index:18;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 14px;max-width:92vw;box-sizing:border-box;padding:12px 18px;border-radius:12px;background:#061333f2;border:2px solid #d3ff48;color:#fff;font:600 14px/1.4 "Inter Variable",Inter,sans-serif}
      #decision strong{font-size:18px}#decision button{font:800 15px Inter,sans-serif;padding:9px 18px;border:0;border-radius:8px;background:#d3ff48;color:#0a1a08;cursor:pointer}
      #drs{position:fixed;left:32px;top:92px;z-index:18;width:230px;padding:14px;border-radius:12px;background:#061333f2;color:#fff;display:grid;gap:7px;font:600 15px/1.4 "Inter Variable",Inter,sans-serif}
      #drs b{color:#53e6ff;font-size:13px}#drs div{display:flex;justify-content:space-between;padding:8px 11px;border-radius:7px;background:#ffffff14}#drs .red{background:#c5283d}#drs .green{background:#16834a}#drs strong{min-height:26px;font-size:18px}
      #decision[hidden],#drs[hidden]{display:none}`;
    document.head.append(style);
    chip = Object.assign(document.createElement('div'), { id: 'decision', hidden: true }); chip.setAttribute('role', 'status');
    board = Object.assign(document.createElement('div'), { id: 'drs', hidden: true }); board.setAttribute('role', 'status');
    document.body.append(chip, board);
    addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.code === 'Space' && opened) { e.preventDefault(); run(); } else if (e.key.toLowerCase() === 'r' && review && !e.ctrlKey && !e.metaKey) review(true);
    });
  });
})();
