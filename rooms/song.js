// Walk-out songs: each player's own music plays while they come out to bat, then fades.
(() => {
  const LONG = 12000, FADE = 2500, LIMIT = 10e6;
  let mine, theirs, audio, timer;
  const SONG = window.SONG = {
    LIMIT, get file() { return mine; }, get playing() { return audio && !audio.paused ? audio.src : ''; },
    pick(file) { mine = file || undefined; },
    friend(url) { theirs = url; },
    walk(batting) {
      this.stop();
      const src = batting ? mine && URL.createObjectURL(mine) : theirs; if (!src) return;
      const a = audio = new Audio(src), start = performance.now(); a.volume = .7; a.play().catch(() => {});
      timer = setInterval(() => { const left = LONG - (performance.now() - start); if (left <= 0 || a !== audio) this.stop(); else a.volume = .7 * Math.min(1, left / FADE); }, 100);
    },
    stop() { clearInterval(timer); if (audio) { audio.pause(); if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src); audio = undefined; } },
  };
})();
