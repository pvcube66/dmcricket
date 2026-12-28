// The bowling captain's choices: where the fielders stand, powerplay limits and special deliveries.
(() => {
  const RING = 27.4, HALF = 10.06, CREASE = 1.65, POWERPLAY = { 3: 1, 5: 2, 10: 3 };
  const PRESETS = {
    Attack: [[-6, 10], [7, 12], [-13, 1], [13, 3], [9, -7], [-20, 14], [20, 17], [30, -38], [-30, 40]],
    Balanced: [[-9, 23], [10, 25], [19, 12], [22, 2], [-20, 8], [28, -30], [-30, -26], [17, 55], [-42, 34]],
    Defend: [[-9, 24], [10, 25], [21, 5], [-21, 4], [46, 36], [-46, 34], [17, 58], [-17, 58], [-44, -24]],
  };
  const SPECIALS = { Slower: 2, Yorker: 2, Bouncer: 1, Googly: 1 }; // how many of each per over
  const NAMES = [['Mid-on', -19], ['Mid-off', 20], ['Midwicket', -48], ['Square leg', -83], ['Fine leg', -125], ['Cover', 45], ['Point', 85], ['Third man', 125], ['Straight', 0]];
  let mine = null, mineSide = 1, side = 1, game, batting = true, refresh, pick = '', used = {}, over = -1, innings, shown = false, panel, spots, drag = -1, current = [], preset = 'Auto';

  // Distance outside the 30-yard circle (two half circles joined by straight lines).
  const outside = (f) => Math.hypot(f.x, Math.max(0, Math.abs(f.d + CREASE - HALF) - HALF)) - RING;
  const fromCentre = (f) => Math.hypot(f.x, f.d + CREASE - HALF);
  const scaled = (f, k) => ({ ...f, x: f.x * k, d: (f.d + CREASE - HALF) * k + HALF - CREASE });
  const title = (x, d) => { const a = Math.atan2(x * side, d) * 180 / Math.PI, near = NAMES.map(([n, b]) => [n, Math.abs(((a - b + 540) % 360) - 180)]).sort((p, q) => p[1] - q[1])[0][0]; return (Math.hypot(x, d) > 40 && !/Fine|Third/.test(near) ? 'Deep ' : '') + (Math.hypot(x, d) > 40 && !/Fine|Third/.test(near) ? near.toLowerCase() : near); };
  function legal(field, limit) {
    const out = field.map((f) => ({ ...f })), deep = out.map((f, i) => [outside(f), i]).filter(([d]) => d > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (const [, i] of deep.slice(limit)) while (outside(out[i]) > -.5) out[i] = scaled(out[i], .97);
    return out;
  }

  const CAPTAIN = window.CAPTAIN = {
    powerplay(S) { return S.innings.over < (POWERPLAY[S.limit] || 0); },
    // The field for the next ball, after the fielding restrictions.
    field(usual, S, isBatting, hand) {
      side = hand;
      const chosen = isBatting ? window.ROOM?.field : mine?.map((f) => ({ ...f, x: f.x * hand * mineSide }));
      return current = legal(chosen || usual, this.powerplay(S) ? 2 : 5);
    },
    get current() { return current; },
    get label() { return batting ? (window.ROOM?.field ? 'Their field' : '') : mine ? preset : ''; },
    // Special deliveries change the ball itself; the landing spot is taken over for yorkers and bouncers.
    vary(ball) {
      const kind = pick;
      if (!kind || (used[kind] || 0) >= SPECIALS[kind]) return ball;
      used[kind] = (used[kind] || 0) + 1; pick = ''; draw();
      if (kind === 'Slower') return { ...ball, pace: Math.round(ball.pace * .8), variation: 'Slower ball' };
      if (kind === 'Yorker') return { ...ball, pace: Math.round(Math.min(150, ball.pace * 1.04)), land: 2.3, variation: 'Yorker' };
      if (kind === 'Bouncer') return { ...ball, pace: Math.round(Math.min(150, ball.pace * 1.06)), land: 10.2, variation: 'Bouncer' };
      return { ...ball, pace: Math.min(92, ball.pace), bend: ball.bend * .3, spin: ball.spin ? -ball.spin : -.85 * (ball.arm || 1), variation: 'Googly' };
    },
    ready(S, isBatting, redraw) {
      game = S; batting = isBatting; refresh = redraw;
      if (innings !== S.innings) { innings = S.innings; over = -1; if (isBatting) mine = null; }
      if (over !== S.innings.over) { over = S.innings.over; used = {}; pick = ''; }
      badge.hidden = !this.powerplay(S); draw();
    },
    show(on) { if (on === shown) return; shown = on; if (panel) { panel.hidden = !on; if (!on) panel.classList.remove('open'); } },
    set(list, name) { mine = list; mineSide = side; preset = name; changed(); },
    choose(kind) { pick = pick === kind ? '' : kind; draw(); },
  };
  function changed() { refresh?.(); if (window.ROOM && !batting) ROOM.sendField(current); draw(); }

  const badge = Object.assign(document.createElement('div'), { id: 'powerplay', textContent: 'POWERPLAY', hidden: true });
  function draw() {
    if (!panel || !game) return;
    panel.querySelectorAll('[data-ball]').forEach((b) => { const kind = b.dataset.ball, left = SPECIALS[kind] - (used[kind] || 0); b.disabled = !left; b.setAttribute('aria-pressed', String(pick === kind)); b.lastChild.textContent = ' ×' + left; });
    panel.querySelectorAll('[data-field]').forEach((b) => b.setAttribute('aria-pressed', String(preset === b.dataset.field)));
    panel.querySelector('small').textContent = CAPTAIN.powerplay(game) ? 'Powerplay: 2 outside the ring' : 'Up to 5 outside the ring';
    spots.replaceChildren(...current.map((f, i) => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', f.x); c.setAttribute('cy', f.d + CREASE - HALF); c.setAttribute('r', 4.5); c.setAttribute('fill', outside(f) > 0 ? '#53e6ff' : '#fff'); c.dataset.i = i; return c; }));
  }

  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #captain{position:absolute;right:162px;bottom:120px;z-index:5;width:128px;display:grid;gap:5px;color:#fff;font:600 12px/1.3 "Inter Variable",Inter,sans-serif}
      #captain[hidden],#powerplay[hidden]{display:none}
      #captain button{font:inherit;padding:7px 8px;border-radius:7px;border:1px solid #ffffff38;background:#061333e0;color:#fff;cursor:pointer;text-align:left}
      #captain button[aria-pressed=true]{background:#d3ff48;color:#0a1a08;border-color:#d3ff48}#captain button:disabled{opacity:.4;cursor:default}
      #fieldEdit{display:none;position:absolute;right:136px;bottom:0;width:230px;padding:10px;border-radius:10px;background:#061333f2;border:1px solid #ffffff38;box-sizing:border-box;text-align:center}
      #captain.open #fieldEdit{display:block}#fieldEdit svg{display:block;width:100%;height:auto;aspect-ratio:1;margin:6px 0;touch-action:none}#fieldEdit circle[data-i]{cursor:grab}
      #fieldEdit div{display:grid;grid-template-columns:1fr 1fr;gap:4px}#fieldEdit button{text-align:center}
      #powerplay{position:fixed;right:20px;top:84px;z-index:6;padding:5px 12px;border-radius:99px;background:#53e6ff;color:#04203a;font:800 12px/1.4 Inter,sans-serif;pointer-events:none}
      @media(max-height:560px){#captain{bottom:auto;top:56px;right:124px}#fieldEdit{bottom:auto;top:0;width:200px}}`;
    document.head.append(style);
    panel = document.createElement('div'); panel.id = 'captain'; panel.hidden = !shown;
    panel.innerHTML = `<div id="fieldEdit">Drag your fielders<svg viewBox="-68 -68 136 136" role="img" aria-label="Field map. Drag fielders to move them"><circle r="65" fill="#17643c" stroke="#fff"/>
        <path d="M-27.4 -10.06v20.12a27.4 27.4 0 0 0 54.8 0v-20.12a27.4 27.4 0 0 0 -54.8 0" fill="#ffffff1c" stroke="#ffffffa0" stroke-dasharray="3 3"/><rect x="-1.7" y="-11" width="3.4" height="22" fill="#d8ba86"/><circle cy="-8.4" r="2" fill="#ffd257"/><g></g></svg>
        <small></small><div>${['Auto', ...Object.keys(PRESETS)].map((n) => `<button data-field="${n}">${n}</button>`).join('')}</div></div>
      <button id="fieldOpen" aria-expanded="false">Set field (F)</button>${Object.keys(SPECIALS).map((n, i) => `<button data-ball="${n}" title="Key ${i + 1}">${n}<span></span></button>`).join('')}`;
    spots = panel.querySelector('g');
    const svg = panel.querySelector('svg'), open = () => { const on = panel.classList.toggle('open'); panel.querySelector('#fieldOpen').setAttribute('aria-expanded', String(on)); };
    panel.querySelector('#fieldOpen').onclick = open;
    panel.querySelectorAll('[data-ball]').forEach((b) => { b.onclick = () => CAPTAIN.choose(b.dataset.ball); });
    panel.querySelectorAll('[data-field]').forEach((b) => { b.onclick = () => { const n = b.dataset.field; CAPTAIN.set(PRESETS[n]?.map(([x, d]) => ({ name: title(x * side, d), x: x * side, d })) ?? null, n); }; });
    svg.onpointerdown = (e) => { if (e.target.dataset.i) { drag = +e.target.dataset.i; svg.setPointerCapture(e.pointerId); mine = current.map((f) => ({ ...f })); mineSide = side; } };
    svg.onpointermove = (e) => {
      if (drag < 0) return;
      const r = svg.getBoundingClientRect(); let f = { x: ((e.clientX - r.left) / r.width - .5) * 136, d: ((e.clientY - r.top) / r.height - .5) * 136 + HALF - CREASE };
      if (fromCentre(f) > 62) f = scaled(f, 62 / fromCentre(f));
      if (Math.abs(f.x) < 3 && Math.abs(f.d + CREASE - HALF) < 12) f.x = f.x < 0 ? -3 : 3; // not on the pitch
      mine[drag] = { name: title(f.x, f.d), ...f }; current = mine; draw();
    };
    svg.onpointerup = svg.onpointercancel = () => { if (drag >= 0) { drag = -1; preset = 'My field'; changed(); } };
    document.getElementById('play').append(panel, badge);
    addEventListener('keydown', (e) => {
      if (!shown || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
      const kind = Object.keys(SPECIALS)[+e.key - 1];
      if (kind && (used[kind] || 0) < SPECIALS[kind]) CAPTAIN.choose(kind); else if (e.key.toLowerCase() === 'f') open();
    });
  });
})();
