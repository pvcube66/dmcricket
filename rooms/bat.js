// Helps the batter: learns the camera's delay, forgives small mistakes, shows an honest timing bar,
// names a good shot for each ball, and decides ground or air from where the hands finish.
(() => {
  // Share of each mistake that still counts, how fast the ball comes, and the furthest swing that can still connect (ms).
  const LEVELS = {
    Full: { time: .5, line: .45, height: .4, rate: .82, reach: 340 },
    Some: { time: .75, line: .7, height: .7, rate: .92, reach: 260 },
    Off: { time: 1, line: 1, height: 1, rate: 1, reach: 200 },
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  const load = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch { } };
  let help = load('battingHelp', 'Full'), seen = load('swingTimes', []), strip, called;
  if (!LEVELS[help]) help = 'Full'; if (!Array.isArray(seen)) seen = [];

  // Typical lateness of the last few swings. It mostly comes from the camera, so later swings are judged from there.
  const learned = () => seen.length < 2 ? 0 : Math.round(clamp(mid(seen) * (seen.length / (seen.length + 1)), -80, 380));
  let lag = learned();

  const BAT = window.BAT = {
    LEVELS: Object.keys(LEVELS), get help() { return help; }, get lag() { return help === 'Off' ? 0 : lag; }, get rate() { return LEVELS[help].rate; },
    setHelp(name, remember) { help = LEVELS[name] ? name : 'Full'; if (remember) keep('battingHelp', help); },
    forget() { seen = []; lag = 0; keep('swingTimes', seen); },
    // The game only looks for a swing near the moment it expects one. If it saw none, look a little later and earlier too.
    find(swing, look) {
      if (swing || help === 'Off') return swing;
      for (const s of [200, 380, -200]) { const other = look(s); if (other && other.stroke?.intent !== 'block') return { ...other, time: other.time + s }; }
    },
    // Runs once per ball, before the result. The changed swing is what the other laptop receives.
    shape(swing, flight, frames, base, start) {
      if (!swing) return swing;
      const L = LEVELS[help], late = swing.time - flight.impact, s = swing.stroke, block = s?.intent === 'block';
      if (!block && swing.power > .22 && Math.abs(late) < 450) { seen = [...seen, Math.round(late + this.lag)].slice(-7); keep('swingTimes', seen); lag = learned(); }
      let { lift } = swing, grounded = s?.grounded;
      if (help !== 'Off' && s && !/block|glide|glance|paddle|ramp/.test(s.intent || '') && swing.power > .3 && base?.lower) {
        const finish = this.finish(frames, base, start + swing.time);
        if (finish === 'high') { lift = Math.max(lift, .5); grounded = false; } else if (finish === 'low') { lift = Math.min(lift, .03); grounded = true; }
      }
      return {
        ...swing, late, lift, time: flight.impact + late * L.time, line: flight.contact.x - (flight.contact.x - swing.line) * L.line,
        ...(s && { stroke: { ...s, ...(grounded === undefined ? {} : { grounded }), heightError: (s.heightError || 0) * L.height, heightOffset: (s.heightOffset || 0) * L.height } }),
      };
    },
    // Hands above the head at the end: in the air. Below the shoulders: along the ground. Between: the game decides.
    finish(frames, base, swingAt) {
      const hand = (f) => { const y = [f.left, f.right].filter(Boolean).map((h) => h.y); return y.length ? y.reduce((a, b) => a + b) / y.length : undefined; };
      const after = (frames || []).filter((f) => f.time > swingAt + 20 && f.time < swingAt + 420 && hand(f) !== undefined); if (after.length < 2) return '';
      const z = after.at(-1), a = after.findLast((f) => f.time <= z.time - 45) ?? after[0], speed = (hand(z) - hand(a)) / Math.max(15, z.time - a.time);
      if (z.time < swingAt + 100) return '';
      const end = Math.min(...after.map(hand), hand(z) + clamp(speed, -.004, 0) * 110); // hands still rising will end up higher
      return end < base.headY + .1 * base.size ? 'high' : end > base.cy + .25 * base.size ? 'low' : '';
    },
    // While the ball is in the air: how full or short it is, where, and a shot that suits it.
    call(flight, side) {
      if (called?.flight === flight) return called.text;
      const { length } = flight.delivery, off = flight.contact.x * side, ball = { length, y: flight.contact.y, off };
      const size = length < 3.2 ? 'Yorker' : length < 5.2 ? 'Full' : length < 7 ? 'Good length' : length < 9 ? 'Short' : 'Bouncer', where = off > .16 ? 'outside off' : off < -.12 ? 'on your legs' : 'at the stumps';
      const best = ['Straight drive', 'Cover drive', 'On drive', 'Flick', 'Pull', 'Square cut', 'Hook', 'Upper cut', 'Back-foot punch', 'Back-foot drive', 'Leg glance', 'Forward defence', 'Back-foot defence'].map((n) => [SHOTS.fit(n, ball) - (/defence/.test(n) ? .3 : 0), n]).sort((a, b) => b[0] - a[0])[0][1];
      called = { flight, text: `${size}, ${where}  ·  ${best}` };
      return called.text;
    },
    // The timing bar: a bright band where timing is sweet and a paler one where the bat still connects.
    meter(time, flight) {
      const L = LEVELS[help], at = 76, per = at / flight.impact, sweet = Math.min(70 / L.time, 130) * per, reach = Math.min(L.reach * .85, 300) * per, now = time * per, m = document.getElementById('meter'), n = document.getElementById('needle');
      m.style.setProperty('--sweet', `${at - sweet}% ${at + sweet}%`); m.style.setProperty('--from', at - sweet + '%'); m.style.setProperty('--to', at + sweet + '%'); m.style.setProperty('--wide0', Math.max(0, at - reach) + '%'); m.style.setProperty('--wide1', Math.min(100, at + reach) + '%');
      n.classList.toggle('now', Math.abs(now - at) < sweet);
    },
    // After the ball: where the swing really was, in plain words.
    report(swing, result) {
      if (!strip) return;
      const late = swing?.late, block = swing?.stroke?.intent === 'block';
      strip.hidden = !swing || block; if (strip.hidden) { if (!swing && !result.extra) { strip.hidden = false; strip.lastChild.textContent = 'No swing seen · keep both hands in the picture'; strip.firstChild.hidden = true; } return; }
      strip.firstChild.hidden = false; strip.firstChild.firstChild.style.left = 50 + clamp(late / 350, -1, 1) * 48 + '%';
      const by = Math.round(Math.abs(late) / 10) * 10, word = by < 50 ? 'Perfect timing' : `${by < 120 ? 'A touch' : 'Too'} ${late > 0 ? 'late' : 'early'} (${by / 1000} s)`;
      strip.lastChild.textContent = result.contact ? word : `Missed: ${Math.abs(late) > 120 ? word.toLowerCase() : result.tip.toLowerCase()}`;
    },
    clear() { if (strip) strip.hidden = true; called = undefined; },
  };
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #meter{background:linear-gradient(90deg,transparent var(--from,70%),#d3ff48 0 var(--to,82%),transparent 0),linear-gradient(90deg,#0b1a3dcc var(--wide0,55%),#4f8f5c 0 var(--wide1,95%),#0b1a3dcc 0)!important}#target{display:none}
      #needle.now{width:9px;background:#fff;box-shadow:0 0 0 3px #0a1a08,0 0 16px 5px #d3ff48}
      #timing{position:absolute;left:42px;bottom:341px;z-index:5;width:206px;box-sizing:border-box;padding:9px 12px;border-radius:6px;background:#061333e0;color:#fff;font:700 13px/1.35 "Inter Variable",Inter,sans-serif}#timing[hidden],#timing [hidden]{display:none}
      #timing div{position:relative;height:8px;margin:3px 0 8px;border-radius:4px;background:linear-gradient(90deg,transparent 42%,#d3ff48 0 58%,transparent 0),#ffffff2e}#timing i{position:absolute;top:-4px;width:5px;height:16px;margin-left:-2px;border-radius:3px;background:#fff}
      @media(max-height:560px){#timing{bottom:auto;top:104px}}`;
    document.head.append(style);
    strip = Object.assign(document.createElement('div'), { id: 'timing', hidden: true }); strip.setAttribute('role', 'status');
    const bar = document.createElement('div'); bar.append(document.createElement('i')); strip.append(bar, document.createElement('span')); document.getElementById('play').append(strip);
  });
})();
