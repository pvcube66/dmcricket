// Sends a small summary of the match to people watching on a phone or TV. Only the room creator's laptop sends it.
(() => {
  let ball = 0, last;
  function shot(S) {
    const i = S.innings, people = S.batting.players, side = (t) => ({ name: t.name, code: t.code, color: t.color });
    const who = (bats) => (S.role === 'batting') === bats ? ROOM.name || 'Player 1' : ROOM.opponentName || 'Player 2';
    const over = i.card.map((e) => e.result.wicket ? 'W' : String(e.result.runs));
    return {
      batting: { ...side(S.batting), player: who(true) }, fielding: { ...side(S.fielding), player: who(false) }, superOver: !!S.previous,
      score: i.score, overs: `${Math.floor(i.balls / 6)}.${i.balls % 6}`, limit: S.limit, target: S.first ? S.first.runs + 1 : null, over, freeHit: i.freeHit,
      batters: [i.striker, i.nonStriker].map((n, on) => i.batters[n] && people[n] && { name: people[n].name, runs: i.batters[n].runs, balls: i.batters[n].balls, on: !on }).filter(Boolean),
      bowler: S.fielding.players[i.bowler] && { name: S.fielding.players[i.bowler].name, wickets: i.bowlers[i.bowler].wickets, runs: i.bowlers[i.bowler].runs },
      field: CAPTAIN.current.map((f) => [Math.round(f.x), Math.round(f.d)]), time: SKY.time, weather: SKY.weather, verdict: S.first && i.complete && !S.tied ? S.verdict : '',
    };
  }
  const send = (S, extra) => { if (window.ROOM?.host) { last = JSON.stringify(shot(S)); ROOM.live({ ...JSON.parse(last), ...extra }); } };
  window.LIVE = {
    update(S) { if (window.ROOM?.host && JSON.stringify(shot(S)) !== last) send(S); },
    ball(S, r, delivery) {
      const s = r.contact && r.strike;
      send(S, { ball: { id: ++ball, label: r.label, shot: s ? s.shot || s.name : '', pace: delivery.pace, wicket: !!r.wicket, angle: s ? r.direction : null, far: s ? Math.round(s.end) : 0, ms: s ? Math.round(s.duration) : 0 } });
    },
  };
})();
