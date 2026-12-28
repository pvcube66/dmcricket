// Cricket rules the downloaded game leaves out: wides, no-balls and free hits.
// Both laptops run the same check on the same ball, so their scorecards agree.
(() => {
  const RULES = window.RULES = {
    WIDE: .85, // metres from the middle stump, where the ball passes the batter
    STEP: 1.5, // how much bigger the bowler may look than at setup before it counts as overstepping
    // Called with the ball's normal outcome; returns what the umpire makes of it.
    judge(result, flight, innings) {
      const noBall = !!flight.delivery.noBall, safe = result.wicket && (noBall || innings.freeHit);
      if (safe) {
        result = {
          ...result, wicket: false, dismissal: result.dismissal === 'Bowled' ? 'Bowled' : undefined, label: 'Not out', tip: 'Free hit · you can’t be out',
          fielding: result.fielding && { ...result.fielding, caught: false },
        };
      }
      if (noBall) return { ...result, extra: 'noball', label: result.runs ? `No ball + ${result.runs}` : 'No ball', tip: '+1 run · next ball is a free hit' };
      if (!result.contact && !result.padHit && !result.wicket && !safe && Math.abs(flight.contact.x) > RULES.WIDE)
        return { ...result, extra: 'wide', runs: 0, label: 'Wide', tip: '+1 run · bowl it again' };
      if (result.padHit && !safe && !innings.freeHit) return UMP.onField(result, flight);
      return result;
    },
    // The computer's bowlers slip up now and then.
    cpu(ball, fly, random = Math.random) {
      const slip = random();
      if (slip < .03) return { ...ball, noBall: true };
      if (slip > .06) return ball;
      return { ...ball, line: ball.line + (random() < .5 ? -.95 : .95) - fly(ball).contact.x };
    },
    // Coming much closer to the camera than the setup position is overstepping.
    step(ball, body, base) { return body?.size > base?.size * RULES.STEP ? { ...ball, noBall: true } : ball; },
  };
})();
