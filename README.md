<img src="assets/icon.svg" width="64" height="64" alt="">

# cricket

Created in [T3 Code](https://t3.codes).

## Play against a friend

Needs Node.js and the game files in `local-game/site` (kept on this computer only, not in git).

1. Double-click the **DM Cricket** desktop icon, or run `sh rooms/start.sh`. It starts the server if needed and opens the game. To stop it: `systemctl --user stop cricket`.
2. Pick teams and overs (1, 3, 5 or 10), and create a room. Your friend's screen copies these settings, and nobody can change them once the room exists.
3. On a laptop on the same Wi-Fi, your friend opens the link shown. The browser warns about the
   certificate because it was made on this computer: choose Advanced, then continue.
4. Both press **Play with camera**. After the first innings, both press **Continue** to swap.

When bowling, choose where the ball lands: hold one hand still at your chest and move it (up is closer to the
batter), click the pitch map, or use the arrow keys.

When your friend joins, they call the toss and the winner picks bat or bowl.

Extra rules: a ball too wide to reach is a wide, and stepping much closer to the camera than where you set up is a
no-ball. Each gives one run and is bowled again; after a no-ball the next ball is a free hit. A tied match goes to a
super over (one over each, two wickets). The camera cuts to the cheer squad after fours, sixes,
wickets, milestones and wins. The dancers need `local-game/dancers` (also not in git): `Michelle.glb` from the three.js
examples saved as `dancer.glb`, plus three.js 0.180. Without that folder the game plays on without them.

### Batting

The game knows 39 real shots. Press **B** for the shot book: how to play each one and which ball it suits. The right shot for the ball
gets more power; the wrong one costs timing. While the ball is on its way the screen says how full it is and a shot that suits it.

- Swing when the marker reaches the bright band. The paler band still connects. Afterwards you see how early or late you were.
- Finish with your hands above your head to hit in the air, or below your shoulders to keep it on the ground.
- **Batting help** (Full, Some, Off) slows the ball and forgives small mistakes. It also learns your camera's delay over the first few swings;
  press **Start again** next to "Learned timing" when you change camera or player.

### Captaincy and decisions

- Bowling: **F** sets the field, keys **1 to 4** pick a slower ball, yorker, bouncer or googly (limited each over). During the powerplay only two fielders may be outside the ring.
- After a close LBW, press **R** or raise both hands to review it. You lose the review only if you were wrong.
- When a ball stops in the field, press **Space** or raise both hands to risk another run.

### Extras

Under **Batting help, weather, series, song**: time of day, weather (cloud swings more; rain and dew take away spin), best of 3 or 5, and a walk-out song.
The room's creator decides everything except each player's own song. If both players enter names, the game keeps their all-time record.

- **Watch:** open `/watch` at the friend's address on any phone or TV on the same Wi-Fi.
- **Tournament:** 3 to 8 names, everyone plays everyone once, then a final. Start each match from the tournament window on this laptop.
- Results are saved in `local-game/history.json` and `local-game/tournament.json`.

Tests: `node rooms/store.test.js` checks tournaments and records, and `PLAYWRIGHT=/path/to/playwright node` runs `rooms/bat.test.js` (batting help), `rooms/shots.test.js` (shots), `rooms/decisions.test.js` (reviews, runs, fields) and `rooms/extras.test.js` (rooms, series, watching, weather). `node rooms/aim.test.mjs` checks aiming, `node rooms/tracking.test.mjs` checks camera tolerance, `PLAYWRIGHT=/path/to/playwright node rooms/rules.test.js` checks the extra rules, milestones and awards, `rooms/cheer.test.js` (same way) checks the cheer squad's screen time, and `PLAYWRIGHT=/path/to/playwright node rooms/test.js` plays a full match between two browsers (add `OVERS=3` or `OVERS=5` for a longer match, and `TEST_PORT` to run several at once).
