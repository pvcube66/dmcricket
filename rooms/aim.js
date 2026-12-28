// Lets the bowler choose where the ball lands: by hand, on the pitch map, or with the arrow keys.
(() => {
  const MIN = 2, MAX = 10.4; // metres from the batter's stumps
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // Shorter balls pitch nearer the middle, otherwise they would fly too wide to hit.
  const reach = (d) => { const j = (18.6 - d) / 16.95; return .62 * j - (1 - j) * .4; };
  const name = (d) => d < 3.6 ? 'Yorker' : d < 5 ? 'Full' : d < 7.3 ? 'Good length' : d < 9.45 ? 'Short' : 'Bouncer';
  const HOLD = 450, REWIND = 300;
  let hold = 0, last, trail = [], shown = false, aiming = false;

  const AIM = window.AIM = {
    x: 0, d: 5.6,
    set(x, d) {
      this.d = clamp(d, MIN, MAX);
      this.x = clamp(x, -reach(this.d), reach(this.d));
      draw();
    },
    // Keep the bowler's pace, swing and spin, and find the line that lands on the target.
    apply(ball, fly) {
      hold = 0; trail = []; aiming = false;
      const { land, ...rest } = ball, length = land ?? this.d; ball = rest;
      const lands = (line) => { const f = fly({ ...ball, length, line }); return f.point(f.bounce).x; };
      const middle = lands(0), slope = (lands(.5) - middle) / .5;
      return { ...ball, length, line: clamp((clamp(this.x, -reach(length), reach(length)) - middle) / slope, -.7, .7) };
    },
    // Hold one hand still in front of the chest to grab the target, move it, then drop the hand.
    track(body, now) {
      if (!body || body.partial) return;
      const size = body.size, hips = body.lower?.hips, hands = [body.left, body.right].filter((h) => h && !h.cropped);
      const top = hands[0]?.shoulderY - .2 * size, low = hips - .2 * size;
      const hand = hands.sort((a, b) => a.y - b.y)[0];
      const inside = hand && low > top && hand.y > top - .15 * size && hand.y < low;
      const step = last && now - last.now;
      const speed = inside && last && step > 0 && step < 250 ? Math.hypot(hand.x - last.x, hand.y - last.y) / size / (step / 1000) : Infinity;
      last = inside ? { x: hand.x, y: hand.y, now } : undefined;
      if (!aiming) {
        hold = speed < .9 ? hold + step : 0;
        if (hold >= HOLD) { aiming = true; trail = []; draw(); }
        return;
      }
      if (speed > 3) { // the hand dropped or the run-up began: undo that last movement
        const kept = trail.filter((p) => now - p.now >= REWIND).at(-1) ?? trail[0];
        aiming = false; hold = 0;
        if (kept) this.set(kept.x, kept.d); else draw();
        return;
      }
      trail.push({ now, x: this.x, d: this.d });
      if (trail.length > 60) trail.shift();
      const d = MIN + (MAX - MIN) * clamp((hand.y - top) / (low - top), 0, 1); // hand up = nearer the batter
      const x = clamp((hand.x - body.cx) / (size * .8), -1, 1) * reach(d);
      this.set(this.x + (x - this.x) * .25, this.d + (d - this.d) * .25);
    },
    frame(show) {
      if (show === shown) return;
      shown = show; hold = 0; window.CAPTAIN?.show(show); aiming = false; last = undefined;
      if (panel) { panel.hidden = !show; draw(); }
    },
  };

  let panel, dot, label;
  const X = 60, sx = (x) => X + x * 62, sy = (d) => 14 + (d - MIN) * 17;
  function draw() {
    if (!panel) return;
    dot.setAttribute('cx', sx(AIM.x)); dot.setAttribute('cy', sy(AIM.d));
    label.textContent = name(AIM.d);
    panel.classList.toggle('aiming', aiming);
  }
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #aimPanel{position:absolute;right:20px;bottom:120px;z-index:5;width:132px;padding:10px;box-sizing:border-box;border-radius:10px;background:#061333e0;border:2px solid #ffffff2e;color:#fff;text-align:center;font:600 12px/1.35 "Inter Variable",Inter,sans-serif}
      #aimPanel[hidden]{display:none}#aimPanel.aiming{border-color:#d3ff48}
      #aimPanel svg{display:block;width:100%;height:auto;aspect-ratio:120/168;margin:6px 0;cursor:crosshair;touch-action:none}#aimPanel strong{display:block;font-size:14px}
      @media(max-height:560px){#aimPanel{bottom:auto;top:56px;width:96px;padding:6px}}`;
    document.head.append(style);
    const edge = [MIN, MAX].map((d) => [d, reach(d)]);
    const zone = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([side, i]) => `${sx(side * edge[i][1])},${sy(edge[i][0])}`).join(' ');
    panel = document.createElement('div');
    panel.id = 'aimPanel'; panel.hidden = !shown;
    panel.innerHTML = `Ball lands here
      <svg viewBox="0 0 120 168" role="img" aria-label="Pitch map. Click or use the arrow keys to choose where the ball lands">
        <rect x="14" y="0" width="92" height="168" rx="4" fill="#b99a6b"/>
        <path d="M54 5v-5M60 5v-5M66 5v-5M34 6h52" stroke="#fff" stroke-width="2"/>
        <polygon points="${zone}" fill="#ffffff2b" stroke="#ffffff80" stroke-dasharray="3 3"/>
        ${[3.6, 5, 7.3, 9.45].map((d) => `<path d="M14 ${sy(d)}h92" stroke="#06133355"/>`).join('')}
        <circle r="7" fill="#d3ff48" stroke="#061333" stroke-width="2"/>
      </svg><strong></strong>`;
    dot = panel.querySelector('circle'); label = panel.querySelector('strong');
    const svg = panel.querySelector('svg');
    const point = (e) => {
      const r = svg.getBoundingClientRect();
      AIM.set(((e.clientX - r.left) / r.width * 120 - X) / 62, ((e.clientY - r.top) / r.height * 168 - 14) / 17 + MIN);
    };
    svg.onpointerdown = (e) => { svg.setPointerCapture(e.pointerId); point(e); };
    svg.onpointermove = (e) => { if (e.buttons) point(e); };
    document.getElementById('play').append(panel);
    addEventListener('keydown', (e) => {
      const move = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.3], ArrowDown: [0, .3] }[e.key];
      if (!shown || !move || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      AIM.set(AIM.x + move[0], AIM.d + move[1]);
    });
    draw();
  });
})();
