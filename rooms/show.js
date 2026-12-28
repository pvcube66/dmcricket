// Celebrations, free-hit badge and end-of-match awards.
(() => {
  const crossed = (now, added, marks) => marks.filter((m) => now >= m && now - added < m).at(-1);
  const streak = (list, test) => { let n = 0; while (n < list.length && test(list[list.length - 1 - n])) n++; return n; };

  // Everything worth celebrating about the ball just finished, biggest first.
  function milestones(S, r) {
    const inn = S.innings, ball = r.extra ? inn.extra : inn.entries.at(-1), found = [];
    if (!ball) return found;
    const add = (rank, title, detail, side) => found.push({ rank, title, detail, color: side.color });
    const batter = inn.batters[ball.striker], name = S.batting.players[ball.striker].name, bowler = S.fielding.players[ball.bowler].name;
    if (S.first && inn.complete && !S.tied) {
      const won = inn.runs > S.first.runs ? S.batting : S.fielding;
      add(100, `${won.name} win!`, S.verdict, won);
    }
    const own = crossed(batter.runs, r.runs, [25, 50, 100]);
    if (own) add(own === 100 ? 90 : own === 50 ? 70 : 40, own === 100 ? 'Century!' : own === 50 ? 'Fifty!' : '25 up!', `${name} · ${batter.runs} off ${batter.balls}`, S.batting);
    if (!r.extra && r.wicket && r.dismissal !== 'Run out') {
      const n = streak(inn.entries.filter((e) => e.bowler === ball.bowler), (e) => e.result.wicket && e.result.dismissal !== 'Run out');
      if (n && n % 3 === 0) add(80, 'Hat-trick!', `${bowler} · three wickets in three balls`, S.fielding);
    }
    if (!r.extra && r.runs === 6) {
      const n = streak(inn.entries, (e) => e.result.runs === 6);
      if (n % 3 === 0) add(60, n === 6 ? 'Six sixes!' : 'Three sixes in a row!', `${S.batting.name} · ${inn.score}`, S.batting);
    }
    const team = crossed(inn.runs, r.runs + (r.extra ? 1 : 0), [50, 100, 150, 200]);
    if (team) add(team === 50 ? 30 : 50, `${team} up!`, `${S.batting.name} · ${inn.score}`, S.batting);
    return found.sort((a, b) => b.rank - a.rank);
  }

  // Best players over the whole match, super overs included.
  function awards(S) {
    const people = new Map(), final = S;
    const get = (side, i) => {
      const key = side.code + i;
      if (!people.has(key)) people.set(key, { name: side.players[i].name, side, runs: 0, balls: 0, fours: 0, sixes: 0, wickets: 0, given: 0, bowled: 0 });
      return people.get(key);
    };
    const count = (inn, bat, field) => {
      inn.batters.forEach((b, i) => { if (b.balls || b.runs) { const p = get(bat, i); p.runs += b.runs; p.balls += b.balls; p.fours += b.fours; p.sixes += b.sixes; } });
      inn.bowlers.forEach((b, i) => { if (b.balls || b.runs) { const p = get(field, i); p.wickets += b.wickets; p.given += b.runs; p.bowled += b.balls; } });
    };
    for (let m = S; m; m = m.previous) { count(m.first, m.fielding, m.batting); count(m.innings, m.batting, m.fielding); }
    const winner = final.innings.runs > final.first.runs ? final.batting : final.fielding, all = [...people.values()];
    const value = (p) => p.runs + p.fours + 2 * p.sixes + 20 * p.wickets + Math.max(0, p.bowled * 1.4 - p.given) + (p.side === winner ? 5 : 0);
    const best = (list, by) => list.sort((a, b) => by(b) - by(a) || a.name.localeCompare(b.name))[0];
    const line = (p) => [p.balls && `${p.runs} off ${p.balls}`, p.bowled && `${p.wickets} for ${p.given}`].filter(Boolean).join(' · ');
    const star = best([...all], value), bat = best([...all], (p) => p.runs - p.balls / 1000), ball = best(all.filter((p) => p.wickets), (p) => p.wickets - p.given / 1000), six = best(all.filter((p) => p.sixes), (p) => p.sixes);
    return [
      ['Player of the match', star.name, line(star), star.side],
      bat.runs && ['Top score', bat.name, `${bat.runs} off ${bat.balls}`, bat.side],
      ball && ['Best bowling', ball.name, `${ball.wickets} for ${ball.given}`, ball.side],
      six && ['Most sixes', six.name, String(six.sixes), six.side],
    ].filter(Boolean);
  }

  let need = 0, banner, badge, canvas, timer;
  const text = (tag, value, cls) => Object.assign(document.createElement(tag), { textContent: value, className: cls || '' });

  function confetti(color) {
    const c = canvas.getContext('2d'), w = canvas.width = innerWidth, h = canvas.height = innerHeight, start = performance.now();
    const bits = Array.from({ length: 130 }, (_, i) => ({ x: Math.random() * w, y: -Math.random() * h * .6, vx: (Math.random() - .5) * 80, vy: 170 + Math.random() * 190, s: 5 + Math.random() * 7, r: Math.random() * 6, fill: [color, '#ffd257', '#fff', '#53e6ff'][i % 4] }));
    canvas.hidden = false;
    const id = timer = {};
    (function draw(now) {
      const t = (now - start) / 1000;
      c.clearRect(0, 0, w, h);
      if (t > 3.6 || timer !== id) { if (timer === id) canvas.hidden = true; return; }
      for (const b of bits) {
        c.save(); c.translate(b.x + b.vx * t, b.y + b.vy * t); c.rotate(b.r + t * 4); c.globalAlpha = Math.min(1, (3.6 - t) * 2);
        c.fillStyle = b.fill; c.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2 * Math.abs(Math.cos(t * 5 + b.r)) + 1); c.restore();
      }
      requestAnimationFrame(draw);
    })(start);
  }

  // A win: rockets climb over the ground and burst in the winner's colours.
  function fireworks(color) {
    const c = canvas.getContext('2d'), w = canvas.width = innerWidth, h = canvas.height = innerHeight, start = performance.now(), size = Math.min(w, h) * .32;
    const rockets = Array.from({ length: 16 }, (_, i) => ({ at: i * .4 + Math.random() * .2, x: w * (.1 + Math.random() * .8), y: h * (.12 + Math.random() * .33), size: size * (.7 + Math.random() * .6), fill: [color, '#ffd257', '#fff', '#53e6ff', '#ff6b8b'][i % 5], arms: 34 + i % 3 * 8, turn: Math.random() * 6 }));
    canvas.hidden = false; const id = timer = {};
    (function draw(now) {
      const t = (now - start) / 1000; c.clearRect(0, 0, w, h);
      if (t > 8.6 || timer !== id) { if (timer === id) canvas.hidden = true; return; }
      c.lineCap = 'round';
      for (const r of rockets) {
        const k = t - r.at; if (k < 0 || k > 2.3) continue;
        c.strokeStyle = r.fill;
        if (k < .6) { const y = h - (h - r.y) * (1 - (1 - k / .6) ** 2); c.globalAlpha = .8; c.lineWidth = 3; c.beginPath(); c.moveTo(r.x, y); c.lineTo(r.x, y + 26); c.stroke(); continue; }
        const b = k - .6, open = 1 - Math.exp(-3.2 * b), tail = 1 - Math.exp(-3.2 * Math.max(0, b - .12)); c.globalAlpha = Math.max(0, 1 - b / 1.7); c.lineWidth = 2.6;
        c.beginPath();
        for (let n = 0; n < r.arms; n++) { const a = r.turn + n / r.arms * Math.PI * 2, l = r.size * (n % 2 ? 1 : .62), drop = 60 * b * b; c.moveTo(r.x + Math.cos(a) * l * tail, r.y + Math.sin(a) * l * tail + drop); c.lineTo(r.x + Math.cos(a) * l * open, r.y + Math.sin(a) * l * open + drop); }
        c.stroke();
      }
      c.globalAlpha = 1; requestAnimationFrame(draw);
    })(start);
  }

  window.SHOW = {
    milestones, awards,
    // The result of a ball is on screen: celebrate, and say how long to stay on it.
    result(S, r, sound) {
      need = 0; badge.hidden = true;
      const found = milestones(S, r), top = found[0];
      const side = r.wicket ? S.fielding : S.batting;
      if (r.extra) this.flash(r.label, r.extra === 'noball' ? 'Free hit next' : '+1 run', '#ffd257', 1900);
      // The player's close-up first, then the squad for long enough to enjoy it.
      const dance = top ? top.rank === 100 ? 6500 : 5000 : r.runs === 6 ? 4500 : r.wicket || r.runs === 4 ? 3500 : 0;
      const kind = top?.rank === 100 ? 'win' : r.wicket ? 'wicket' : r.runs === 6 ? 'six' : r.runs === 4 ? 'four' : 'milestone';
      if (dance) { need = 1700 + dance; CHEER.cut(top?.color ?? side.color, 1700, dance, kind); }
      if (!top) return;
      setTimeout(() => {
        this.flash(top.title, top.detail, top.color, need - 1200, found[1]?.title);
        if (top.rank === 100) fireworks(top.color); else confetti(top.color);
        if (sound) { const a = new Audio('/crowd/cheer.mp3'); a.volume = .7; a.play().catch(() => {}); }
      }, r.extra ? 1900 : 900);
    },
    flash(title, detail, color, ms, more) {
      banner.replaceChildren(text('strong', title), text('span', detail), ...(more ? [text('em', 'and ' + more)] : []));
      banner.style.setProperty('--side', color); banner.hidden = false;
      clearTimeout(banner.timer); banner.timer = setTimeout(() => { banner.hidden = true; }, ms);
    },
    hold(base) { return UMP.hold(Math.max(base, need)); },
    ready(S) { need = 0; badge.hidden = !S.innings.freeHit; },
    clear() { need = 0; UMP.clear(); timer = null; clearTimeout(banner.timer); banner.hidden = badge.hidden = canvas.hidden = true; CHEER.stop(); },
    end(S, over) {
      let box = document.getElementById('awards');
      if (!box) { box = Object.assign(document.createElement('div'), { id: 'awards' }); document.getElementById('summary').after(box); }
      box.hidden = !over || !S.first || S.tied;
      if (over && S.first && !S.tied) { window.ROOM?.finished(S); LIVE.update(S); }
      if (box.hidden) return;
      box.replaceChildren(...awards(S).map(([title, name, detail, side], i) => {
        const card = text('div', '', i ? '' : 'star'); card.style.setProperty('--side', side.color);
        card.append(text('small', title), text('strong', name), text('span', `${side.code} · ${detail}`));
        return card;
      }));
    },
  };

  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #milestone{position:fixed;left:50%;top:17%;transform:translateX(-50%);z-index:19;display:grid;justify-items:center;gap:6px;max-width:92vw;box-sizing:border-box;padding:16px 34px;text-align:center;color:#fff;background:#061333ee;border-radius:14px;border-bottom:5px solid var(--side);pointer-events:none;font:600 16px/1.35 "Inter Variable",Inter,sans-serif;animation:milestone .35s cubic-bezier(.2,1.5,.4,1)}
      #milestone strong{font:italic 400 clamp(32px,6vw,68px)/1 Anton,Impact,sans-serif;text-transform:uppercase}#milestone em{color:#ffd257;font-style:normal}
      @keyframes milestone{from{transform:translateX(-50%) scale(.6);opacity:0}}
      #freeHit{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:18;padding:7px 18px;border-radius:99px;background:#ffd257;color:#1b1400;font:800 15px/1.4 Inter,sans-serif;pointer-events:none}
      #confetti{position:fixed;inset:0;z-index:17;width:100%;height:100%;pointer-events:none}
      #milestone[hidden],#freeHit[hidden],#confetti[hidden],#awards[hidden]{display:none}
      #awards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:14px 0}
      #awards div{display:grid;gap:2px;padding:10px 12px;border-radius:9px;background:#ffffff12;border-left:4px solid var(--side);text-align:left}
      #awards .star{grid-column:1/-1;background:#ffd2572b}#awards .star strong{font-size:22px}#awards small{color:#ffd257}
      @media (prefers-reduced-motion:reduce){#milestone{animation:none}}`;
    document.head.append(style);
    canvas = Object.assign(document.createElement('canvas'), { id: 'confetti', hidden: true });
    banner = Object.assign(document.createElement('div'), { id: 'milestone', hidden: true }); banner.setAttribute('role', 'status');
    badge = Object.assign(text('div', 'FREE HIT'), { id: 'freeHit', hidden: true });
    document.body.append(canvas, banner, badge);
  });
})();
