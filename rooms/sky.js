// Time of day and weather: changes the stadium light, adds rain, and changes what the ball does.
(() => {
  const TIMES = {
    Night: null,
    Day: { sky: '#4f9be0', low: '#d9ecfa', cloud: '#ffffff', tint: '#fff8ea', light: 1.55, around: 1.5 },
    Sunset: { sky: '#4a4a86', low: '#ff9a56', cloud: '#ffc7a0', tint: '#ffb27a', light: 1.15, around: 1.05 },
  };
  // How much swing, spin and pace are left, and how bright it stays.
  const WEATHER = {
    Clear: { bend: 1, spin: 1, pace: 1, light: 1, note: '' },
    Overcast: { bend: 1.6, spin: .9, pace: 1, light: .78, note: 'More swing' },
    Rain: { bend: .7, spin: .55, pace: .95, light: .66, note: 'Wet ball: less spin and swing' },
    Dew: { bend: .6, spin: .45, pace: 1.03, light: 1, note: 'Slippery ball: hardly any spin' },
  };
  const clamp = (v, a) => Math.max(-a, Math.min(a, v));
  let time = 'Night', weather = 'Clear', scene, lights, plain, canvas, chip, raining = false;

  // The game's far wall is a photo of a night sky; by day it is swapped for a painted one.
  function paint(t, grey) {
    if (!plain.wall) return;
    plain.glow.forEach((g) => { g.visible = !t; });
    if (!t) { plain.wall.material = plain.night; return; }
    const c = document.createElement('canvas'), W = c.width = 2048, H = c.height = 512, g = c.getContext('2d'), fade = g.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, grey ? '#7f8a95' : t.sky); fade.addColorStop(.85, grey ? '#b6bec6' : t.low); g.fillStyle = fade; g.fillRect(0, 0, W, H);
    let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < (grey ? 40 : 16); i++) { // soft clouds, each a cluster of puffs
      const x = rnd() * W, y = 60 + rnd() * 300, s = 30 + rnd() * 50;
      for (let n = 0; n < 9; n++) { const px = x + (n - 4) * s * .55, py = y + (rnd() - .5) * s * .5, r = s * (.5 + rnd() * .5); for (const at of [px, px - W, px + W]) { const puff = g.createRadialGradient(at, py, 0, at, py, r); puff.addColorStop(0, (grey ? '#99a3ad' : t.cloud) + '66'); puff.addColorStop(1, (grey ? '#99a3ad' : t.cloud) + '00'); g.fillStyle = puff; g.fillRect(at - r, py - r, r * 2, r * 2); } }
    }
    const old = plain.night.map, map = new old.constructor(c); map.colorSpace = old.colorSpace; map.needsUpdate = true;
    plain.day?.map.dispose(); plain.day ??= plain.night.clone(); plain.day.map = map; plain.day.color.set('#ffffff'); plain.day.fog = false; plain.day.needsUpdate = true; plain.wall.material = plain.day;
  }

  function light() {
    if (!scene) return;
    const t = TIMES[time], w = WEATHER[weather].light;
    for (const { l, power, color } of lights) { l.intensity = power * (t?.light ?? 1) * w; l.color.copy(color); if (t) l.color.lerp(l.color.clone().set(t.tint), .7); }
    scene.environmentIntensity = plain.around * (t?.around ?? 1) * w;
    scene.background.copy(plain.sky); if (t) scene.background.set(t.sky);
    if (weather === 'Overcast' || weather === 'Rain') scene.background.lerp(plain.sky.clone().set(t ? '#8a939c' : '#10151c'), .75);
    paint(t, weather === 'Overcast' || weather === 'Rain');
    if (scene.fog) { scene.fog.color.copy(plain.fog); if (t) scene.fog.color.copy(scene.background); scene.fog.density = plain.density * (weather === 'Rain' ? 2.2 : 1); }
  }
  function rain() {
    if (raining || weather !== 'Rain') return;
    raining = true;
    const drops = Array.from({ length: 130 }, () => [Math.random(), Math.random(), .6 + Math.random() * .8]), c = canvas.getContext('2d');
    (function draw(now) {
      if (weather !== 'Rain') { raining = false; canvas.hidden = true; return; }
      requestAnimationFrame(draw);
      if (canvas.hidden = document.getElementById('play').hidden) return;
      const w = innerWidth, h = innerHeight; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      c.clearRect(0, 0, w, h); c.strokeStyle = '#cfe2ff66'; c.lineWidth = 1.3; c.beginPath();
      for (const [x, y, s] of drops) { const at = (y + now / 1000 * 1.5 * s) % 1.1 * h, side = ((x - at / h * .08 + 1) % 1) * w; c.moveTo(side, at); c.lineTo(side - 3 * s, at + 26 * s); }
      c.stroke();
    })(performance.now());
  }

  const SKY = window.SKY = {
    TIMES: Object.keys(TIMES), WEATHER: Object.keys(WEATHER),
    get time() { return time; }, get weather() { return weather; },
    set(t, w) {
      time = t in TIMES ? t : 'Night'; weather = w in WEATHER ? w : 'Clear'; light(); rain();
      const note = WEATHER[weather].note;
      if (chip) { chip.textContent = [time, weather !== 'Clear' && weather, note].filter(Boolean).join(' · '); chip.hidden = time === 'Night' && weather === 'Clear'; }
    },
    attach(s) {
      scene = s; lights = []; s.traverse((l) => { if (l.isLight) lights.push({ l, power: l.intensity, color: l.color.clone() }); });
      plain = { sky: s.background.clone(), around: s.environmentIntensity, fog: s.fog?.color.clone(), density: s.fog?.density, glow: [] };
      s.traverse((m) => { if (m.isSprite && m.getWorldPosition(m.position.clone()).y > 18) plain.glow.push(m); if (m.geometry?.parameters?.radiusTop === 101) { plain.wall = m; plain.night = m.material; } });
      light();
    },
    // Changes the ball once, as it is bowled, so both laptops see the same delivery.
    ball(b) {
      const w = WEATHER[weather]; if (weather === 'Clear') return b;
      return { ...b, pace: Math.round(b.pace * w.pace), bend: clamp((b.bend || 0) * w.bend, .8), ...(b.spin ? { spin: b.spin * w.spin } : {}) };
    },
  };
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `#rain{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#rain[hidden],#conditions[hidden]{display:none}
      #conditions{position:absolute;left:42px;top:70px;z-index:5;padding:4px 10px;border-radius:6px;background:#061333d0;color:#cfe2ff;font:600 12px/1.4 "Inter Variable",Inter,sans-serif;pointer-events:none}`;
    document.head.append(style);
    canvas = Object.assign(document.createElement('canvas'), { id: 'rain', hidden: true }); chip = Object.assign(document.createElement('div'), { id: 'conditions', hidden: true });
    document.getElementById('pitch').after(canvas, chip); SKY.set(time, weather);
  });
})();
