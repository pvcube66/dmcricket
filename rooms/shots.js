// Works out which real cricket shot was played, from the swing, the footwork and the ball,
// and rewards picking the right shot for that ball. Both laptops get the same answer.
(() => {
  // [group, how to play it, the ball it suits, shortest-longest pitch, lowest-highest contact, leg-off line], metres.
  const LIST = {
    'Forward defence': ['Defence', 'Hold the bat still in front of you', 'full or good length at the stumps', 1.8, 7, 0, .8, -.25, .25],
    'Back-foot defence': ['Defence', 'Lean back, hands high, bat still', 'short of a length at the body', 6, 11, .5, 1.3, -.25, .25],
    'Straight drive': ['Drives', 'Full downswing straight at the camera', 'full and straight', 2.4, 6.2, 0, .65, -.2, .22],
    'On drive': ['Drives', 'Drive, hands finishing just to the leg side', 'full on middle or leg', 2.4, 6.2, 0, .65, -.4, .08],
    'Off drive': ['Drives', 'Drive, hands finishing just to the off side', 'full on or outside off', 2.4, 6.2, 0, .65, 0, .4],
    'Cover drive': ['Drives', 'Drive on a wider angle through the off side', 'full and outside off', 2.4, 6.4, 0, .7, .08, .6],
    'Square drive': ['Drives', 'Drive with the face wide open', 'full and wide of off', 2.4, 6.4, 0, .75, .2, .8],
    'Check drive': ['Drives', 'Drive, but stop the bat early', 'full, when you want placement over power', 2.4, 6.8, 0, .75, -.3, .5],
    'Lofted drive': ['Drives', 'Drive and swing right up', 'full enough to get under', 3, 6.5, .1, .75, -.25, .4],
    'Inside-out drive': ['Drives', 'Step to leg, loft it over the off side', 'full at leg stump, or spin', 2.8, 6.8, .1, .8, -.55, .06],
    'Down-the-track drive': ['Drives', 'Step towards the camera and loft it straight', 'slow or good length', 4, 8, .1, .9, -.3, .35],
    'Helicopter shot': ['Drives', 'Flick from below, whip the hands over your head', 'a yorker or very full ball', 1.5, 4.4, 0, .5, -.45, .2],
    'Back-foot punch': ['Back foot', 'Lean back, short straight push to the off side', 'short of a length outside off', 6.4, 9.2, .5, 1.1, 0, .5],
    'Back-foot drive': ['Back foot', 'Lean back, straight bat past the bowler', 'short of a length at the stumps', 6.4, 9.2, .5, 1.1, -.25, .2],
    'Square cut': ['Back foot', 'Flat swing across to the off side', 'short and wide of off', 6.6, 11, .45, 1.2, .15, .85],
    'Back cut': ['Back foot', 'Flat off-side swing, a touch late', 'short and wide, with pace', 6.4, 11, .4, 1.1, .12, .8],
    'Late cut': ['Back foot', 'Wait, then chop behind you', 'short or spinning, close to off', 5.8, 10, .3, .95, .05, .6],
    'Upper cut': ['Back foot', 'Hands high, lift it over third man', 'a bouncer outside off', 8, 12, .8, 1.6, .08, .8],
    Pull: ['Leg side', 'Flat swing across to the leg side', 'short at the body', 7, 11, .6, 1.25, -.6, .25],
    'Front-foot pull': ['Leg side', 'Pull without leaning back', 'just short of a length', 6, 8.4, .4, .85, -.5, .25],
    'Short-arm jab': ['Leg side', 'Half a pull: short, quick punch to leg', 'chest high and cramped', 7, 10.4, .65, 1.25, -.4, .2],
    Hook: ['Leg side', 'Hands at head height, swing to leg', 'a bouncer at the head', 8.4, 12, .95, 1.8, -.6, .2],
    Flick: ['Leg side', 'Roll the wrists towards leg', 'full on the pads', 2.2, 6.8, 0, .75, -.6, .04],
    'Pick-up shot': ['Leg side', 'Flick and lift it over the leg side', 'full or good length on leg stump', 3, 7, .1, .8, -.6, .05],
    'Leg glance': ['Leg side', 'Soft hands, turn it fine past your leg', 'anything drifting onto leg', 2.2, 9, 0, 1, -.8, -.02],
    Slog: ['Leg side', 'Big swing across the line and up', 'good length in your half', 4.4, 7.6, .25, .85, -.45, .18],
    Sweep: ['Sweeps', 'Get low, swing across to leg', 'full or good length spin', 3.2, 6.8, .05, .55, -.5, .2],
    'Hard sweep': ['Sweeps', 'Get low and hit it hard and flat', 'good length spin', 3.6, 7, .1, .6, -.5, .2],
    'Slog sweep': ['Sweeps', 'Get low, swing across and up', 'spin you can reach', 3.4, 7, .1, .65, -.45, .15],
    'Paddle sweep': ['Sweeps', 'Get low, just help it round fine', 'full on leg stump', 2.4, 6.4, 0, .5, -.6, .1],
    'Reverse sweep': ['Sweeps', 'Get low, swing across to the off side', 'full on or outside off', 3, 6.8, .05, .55, -.15, .55],
    'Reverse slog sweep': ['Sweeps', 'Reverse sweep and lift it', 'full spin outside off', 3.2, 6.8, .1, .6, -.1, .55],
    'Reverse paddle': ['Sweeps', 'Get low, guide it fine past off', 'full outside off', 2.4, 6.4, 0, .5, -.1, .6],
    'Switch hit': ['Sweeps', 'Turn your body the other way before the ball lands, then swing', 'slow or full, with the off side empty', 3, 7, .05, .75, -.35, .45],
    Ramp: ['Cheeky', 'Open the face, lift it over slips', 'fast, off stump or wider', 1.8, 11, .1, 1.3, 0, .6],
    Scoop: ['Cheeky', 'Get under it, lift it over your shoulder', 'full and straight, with pace', 1.8, 5.4, 0, .65, -.45, .15],
    Dilscoop: ['Cheeky', 'Go low, flip it straight over your own head', 'full and dead straight', 1.8, 5.8, 0, .7, -.2, .2],
    'Reverse scoop': ['Cheeky', 'Get low, lift it over third man', 'full outside off, with pace', 1.8, 5.8, 0, .65, -.05, .55],
    'Late dab': ['Cheeky', 'Dead hands, let it run to third man', 'pace close to off stump', 4.5, 10, .3, 1.1, .02, .5],
  };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mid = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  const soft = (v, low, high, fade) => clamp(1 - Math.max(low - v, v - high, 0) / fade);
  const read = (flight, side) => ({ length: flight.delivery.length, y: flight.contact.y, off: flight.contact.x * side });

  // How well the shot suits the ball, 0 to 1.
  function fit(name, ball) {
    const s = LIST[name];
    return s ? soft(ball.length, s[3], s[4], 2) * soft(ball.y, s[5], s[6], .4) * soft(ball.off, s[7], s[8], .35) : .6;
  }
  // The game's own reading gives a basic name; the ball, height, power and footwork say which version of it this was.
  function name(strike, stroke, ball, body, side, direction) {
    const base = strike.name, off = direction * side > 0, wide = Math.abs(direction), power = strike.power ?? 0, up = (strike.elevation ?? 0) > 12;
    if (strike.edge) return base;
    if (base === 'Defence') return body.back || ball.length > 7 ? 'Back-foot defence' : 'Forward defence';
    if (base === 'Late glide') return 'Late dab';
    if (body.switched && off && power > .4) return 'Switch hit';
    if (base === 'Ramp') return ball.y < .6 ? 'Reverse scoop' : 'Ramp';
    if (base === 'Scoop') return strike.sector === 'Over the keeper' ? 'Dilscoop' : 'Scoop';
    if (body.whip && up && ball.length < 4.4 && power > .55 && !stroke.low && (!off || wide < .3)) return 'Helicopter shot';
    if (/pull/i.test(base)) return up && power > .7 && ball.y < .7 ? 'Slog' : ball.y < .75 && !body.back ? 'Front-foot pull' : power < .55 ? 'Short-arm jab' : 'Pull';
    if (/hook/i.test(base)) return 'Hook';
    if (/flick/i.test(base)) return up ? 'Pick-up shot' : 'Flick';
    if (/cut/i.test(base)) return /upper|late/i.test(base) ? base.replace(/^Lofted u/, 'U') : up && ball.y > .8 ? 'Upper cut' : wide > 1.4 ? 'Back cut' : 'Square cut';
    if (/reverse sweep/i.test(base)) return up ? 'Reverse slog sweep' : 'Reverse sweep';
    if (/^(lofted )?sweep$/i.test(base)) return up ? 'Slog sweep' : power > .7 ? 'Hard sweep' : 'Sweep';
    if (/drive/i.test(base)) {
      if (up) return body.charge ? 'Down-the-track drive' : off && wide > .3 && (ball.off < .02 || body.room) ? 'Inside-out drive' : 'Lofted drive';
      if ((ball.length > 6.9 || body.back) && ball.y > .5 && wide < 1.1) return off && wide > .25 ? 'Back-foot punch' : 'Back-foot drive';
      return power < .45 ? 'Check drive' : base === 'Lofted drive' ? 'Straight drive' : base.replace(/^Lofted (.)/, (_, c) => c.toUpperCase());
    }
    return base;
  }

  const TOUCH = /defence|dab|glance|paddle|check|ramp|scoop/i;
  const SHOTS = window.SHOTS = {
    LIST, fit,
    // Footwork and finish, read from the batter's camera; travels with the swing to the other laptop.
    study(swing, frames, base, start, flight) {
      if (!swing || swing.body || !base?.lower || !frames?.length) return swing;
      const at = start + flight.impact, tall = (f) => f.lower.hips - f.headY, window = (a, b) => frames.filter((f) => !f.partial && f.lower && f.time >= at + a && f.time <= at + b);
      const near = window(-180, 60), early = window(-420, -80), after = window(20, 220), body = {};
      if (near.length >= 2 && tall(base) > 0) {
        const step = mid(near.map(tall)) / tall(base) - 1, across = mid(near.map((f) => f.cx - base.cx)) / base.size * base.side;
        if (!swing.stroke?.low) { body.charge = step > .16; body.back = step < -.07; }
        body.room = across < -.3;
      }
      body.switched = early.length >= 2 && Math.abs(base.turn) > .35 && mid(early.map((f) => f.turn * Math.sign(base.turn))) < -.35;
      body.whip = after.some((f) => [f.left, f.right].some((h) => h && h.y < f.headY - .1 * f.size));
      return { ...swing, body };
    },
    play(outcome, flight, swing, side, options) {
      const first = outcome(flight, swing, side, options), shown = first.strike ?? first.attempt;
      if (!swing?.stroke || !shown) return first;
      const ball = read(flight, side), shot = name(shown, swing.stroke, ball, swing.body || {}, side, first.direction), suits = fit(shot, ball);
      if (!first.contact || !LIST[shot]) return first.attempt ? { ...first, attempt: { ...first.attempt, shot } } : first;
      const s = swing.stroke, touch = TOUCH.test(shot);
      const played = outcome(flight, {
        ...swing, power: touch ? swing.power : clamp(swing.power * (.86 + .22 * suits)),
        lift: shot === 'Helicopter shot' ? Math.max(swing.lift, .5) : swing.lift,
        stroke: { ...s, heightError: Math.min(Math.max(.5, s.heightError || 0), (s.heightError || 0) + .22 * (1 - suits)) },
      }, side, options);
      if (!played.strike) return first;
      const named = played.strike.edge ? played.strike.name : shot, plain = !played.fielding && !played.wicket && !played.strike.edge;
      return {
        ...played, strike: { ...played.strike, shot: named, suits },
        tip: plain && suits > .8 && played.quality > .5 ? `${shot} · the right ball for it` : plain && suits < .4 ? `Wrong ball for it · ${shot} suits ${LIST[shot][2]}` : played.tip,
      };
    },
    title: (strike) => strike.shot ?? strike.name,
    choice: (strike) => strike.suits > .8 ? ' · right ball' : strike.suits < .4 ? ' · wrong ball' : '',
    // Remembers what this player has played, for the shot book.
    count(result) {
      const shot = result.strike?.shot;
      if (!LIST[shot] || !result.contact) return;
      const all = saved(), was = all[shot] || { played: 0, runs: 0 };
      all[shot] = { played: was.played + 1, runs: was.runs + result.runs };
      try { localStorage.shotBook = JSON.stringify(all); } catch {}
      if (!was.played) { toast.textContent = 'New shot in your book: ' + shot; toast.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { toast.hidden = true; }, 3200); }
    },
    open() {
      const all = saved(), groups = [...new Set(Object.values(LIST).map((s) => s[0]))];
      book.innerHTML = `<header><h2>Shot book</h2><span>${Object.keys(all).filter((n) => LIST[n]).length} of ${Object.keys(LIST).length} played</span><button autofocus>Close</button></header>` + groups.map((g) => `<h3>${g}</h3><div>${Object.entries(LIST).filter(([, s]) => s[0] === g).map(([n, s]) => `<section class="${all[n] ? 'done' : ''}"><b>${n}</b><i>${all[n] ? `${all[n].played} played · ${all[n].runs} runs` : 'Not yet'}</i><p>${s[1]}.</p><small>Best ball: ${s[2]}.</small></section>`).join('')}</div>`).join('');
      book.querySelector('button').onclick = () => book.close();
      if (!book.open) book.showModal();
    },
  };
  const saved = () => { try { return JSON.parse(localStorage.shotBook) || {}; } catch { return {}; } };
  const book = Object.assign(document.createElement('dialog'), { id: 'shotBook' }), toast = Object.assign(document.createElement('div'), { id: 'newShot', hidden: true });
  book.setAttribute('aria-label', 'Shot book'); toast.setAttribute('role', 'status');

  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #shotBook{width:min(960px,92vw);max-height:86vh;margin:auto;padding:0 24px 24px;box-sizing:border-box;border:1px solid #ffffff38;border-radius:14px;background:#061333;color:#fff;font:500 14px/1.45 "Inter Variable",Inter,sans-serif;overflow:auto}
      #shotBook::backdrop{background:#000a}#shotBook header{position:sticky;top:0;display:flex;align-items:center;gap:14px;padding:18px 0 12px;background:#061333}
      #shotBook h2{margin:0;font-size:22px}#shotBook header span{flex:1;color:#53e6ff;font-weight:600}#shotBook h3{margin:16px 0 8px;font-size:15px;color:#b9c9ea}
      #shotBook button,.shotBookOpen{font:600 14px Inter,sans-serif;padding:9px 16px;border-radius:8px;border:1px solid #ffffff38;background:#122757;color:#fff;cursor:pointer}
      #shotBook div{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}#shotBook section{padding:10px 12px;border-radius:8px;background:#ffffff0f}
      #shotBook section.done{background:#d3ff4824;box-shadow:inset 0 0 0 1px #d3ff4880}#shotBook b,#shotBook i{display:block}#shotBook i{font-style:normal;font-size:12px;color:#d3ff48}
      #shotBook section:not(.done) i{color:#93a4c8}#shotBook p{margin:6px 0 4px}#shotBook small{color:#b9c9ea}
      .shotBookOpen{margin-top:12px;width:auto!important;padding:9px 16px!important;white-space:nowrap}#alternatives{flex-wrap:wrap}
      #newShot{position:fixed;right:20px;top:122px;z-index:7;padding:8px 18px;border-radius:99px;background:#d3ff48;color:#0a1a08;font:700 14px Inter,sans-serif;pointer-events:none}#newShot[hidden]{display:none}`;
    document.head.append(style);
    document.body.append(book, toast);
    for (const place of ['alternatives', 'break']) document.getElementById(place).append(Object.assign(document.createElement('button'), { type: 'button', className: 'shotBookOpen', textContent: 'Shot book (B)', onclick: SHOTS.open }));
    addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'b' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName) || book.open) return;
      const pause = document.getElementById('pause');
      if (!pause.hidden && !document.querySelector('dialog[open]')) pause.click();
      SHOTS.open();
    });
  });
})();
