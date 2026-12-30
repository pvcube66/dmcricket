<div align="center">

<img src="assets/icon.svg" width="112" height="112" alt="DM Cricket logo — a gold cricket bat and a red ball on a navy background">

# DM Cricket

**Camera cricket for two players.**

One of you **bats**, the other **bowls** — each on your own laptop, playing real cricket shots with your body in front of the webcam.

A fan-made add-on for [Bedroom Cricket](https://bedroomcricket.com) by [DM](https://github.com/pvcube66).

<br>

[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdmcricket.gem-proxy.workers.dev&label=Live%20demo&up_message=online&down_message=offline&color=brightgreen)](https://dmcricket.gem-proxy.workers.dev)
![License](https://img.shields.io/badge/License-MIT-blue)
![Runtime](https://img.shields.io/badge/Node.js-zero%20dependencies-brightgreen)
![Shots](https://img.shields.io/badge/Real%20shots-39-orange)
[![GitHub stars](https://img.shields.io/github/stars/pvcube66/dmcricket?style=flat)](https://github.com/pvcube66/dmcricket/stargazers)

<br>

<img src="assets/demo.gif" width="320" alt="Recorded match: a pull shot races away for four, then a lofted flick, with the player's tracked body shown below the game">

<sub>Real match recording — game on top, the player in the room below with camera body-tracking.</sub>

</div>

> **Credit:** the game itself — stadium, 3D players, artwork and commentary — is the work of the makers of
> [Bedroom Cricket](https://bedroomcricket.com). Those files are **not** in this repository.
> What is here is the add-on code that runs on top of their game. This project is not affiliated with or endorsed by them.

## ✨ Features

| | |
|---|---|
| 🎥 **Camera play** | Bat and bowl with your real body. The camera tracks you and learns your camera's delay over the first few swings |
| 🏏 **39 real shots** | Drives, pulls, cuts, sweeps, switch hits and more — press **B** for the shot book: how to play each shot and which ball it suits. The right shot hits harder; the wrong one costs you |
| 🎯 **Aim your bowling** | Choose where the ball lands — with your hand, the pitch map, or the arrow keys |
| 👥 **Two-player rooms** | Room codes, a coin toss, locked match settings, 1 / 3 / 5 / 10 overs. Your friend's screen copies your settings and nobody can change them mid-match |
| 🧢 **Full match rules** | Wides, no-balls, free hits, run-outs, a powerplay, umpire reviews (DRS), and a super over when the match is tied |
| 🎉 **Celebrations** | Cheer squad in team colours, confetti and crowd roar for milestones, hat-tricks, boundaries and wins |
| 🏆 **Beyond one match** | Best-of series, 3–8 player tournaments with a points table and final, an all-time head-to-head record, and match awards |
| 🌦️ **Atmosphere** | Day / sunset / night, weather that changes how the ball swings and spins, walk-out songs, fireworks |

## 🎮 How to play

1. **Create a room** — pick teams and overs (1, 3, 5 or 10). Your friend calls the coin toss; the winner picks bat or bowl.
2. **Bat** — swing when the marker reaches the bright band on the timing meter. Finish with hands **above your head** to hit in the air, **below your shoulders** to keep it down.
3. **Bowl** — aim where the ball lands, set your field with **F**, and pick special deliveries (slower ball, yorker, bouncer, googly) with keys **1–4**.
4. **After the first innings**, both players press **Continue** to swap ends.

**Batting help** (Full / Some / Off, on the home screen) slows the ball a little and forgives small mistakes while you're learning. Press **Start again** next to “Learned timing” when you change camera or player.

## 📸 Screenshots

### In real matches

<table>
<tr>
<td width="33%"><img src="assets/screenshots/real-batting.jpg" alt="Player finishing a pull shot with hands raised in follow-through while India are 16 for none in the game above"><br><sub><b>Batting.</b> Hands up in the follow-through after a pull.</sub></td>
<td width="33%"><img src="assets/screenshots/real-lofted-pull.jpg" alt="Player's full body tracked by the camera skeleton after a lofted pull to square leg, Australia 4 for none"><br><sub><b>Shot recognised.</b> A lofted pull, with the whole body tracked.</sub></td>
<td width="33%"><img src="assets/screenshots/real-bowling.jpg" alt="Player mid bowling action with a blurred arm while the game shows Axar Patel bowling at 78 kilometres per hour"><br><sub><b>Bowling.</b> The bowling action, arm in motion.</sub></td>
</tr>
</table>

### The add-on screens

<table>
<tr>
<td width="50%"><img src="assets/screenshots/bowling.jpg" alt="Bowler's view with the pitch map, field button and slower, yorker, bouncer and googly buttons"><br><sub><b>Bowling controls.</b> Pitch map, field setting and special deliveries.</sub></td>
<td width="50%"><img src="assets/screenshots/shot-book.jpg" alt="Shot book listing defensive shots and drives with how to play each"><br><sub><b>Shot book.</b> How to play each shot and which ball it suits.</sub></td>
</tr>
<tr>
<td width="50%"><img src="assets/screenshots/lobby.jpg" alt="Lobby on the friend's laptop with the match settings copied and locked"><br><sub><b>Joining a room.</b> Your friend gets the same settings, locked.</sub></td>
<td width="50%"></td>
</tr>
</table>

## 🚀 Quick start

**Online:** open the [live demo](https://dmcricket.gem-proxy.workers.dev), create a room, and share the room code with a friend.

**On your own computer** (needs Node.js and the game files in `local-game/site`, kept only on this computer — not in git):

```bash
git clone https://github.com/pvcube66/dmcricket.git
cd dmcricket
sh rooms/start.sh        # starts the server if needed and opens the game
```

Then open `http://localhost:8080`. On the same Wi-Fi, your friend opens the https link shown by the server and accepts the browser certificate warning (it was made on your computer).

Alternatively, double-click the **DM Cricket** icon on the desktop. To stop the server: `systemctl --user stop cricket`.

### Captaincy and decisions

- **F** sets the field. In the powerplay only two fielders may be outside the ring.
- After a close LBW, press **R** or raise both hands to review it — you only lose the review if you were wrong.
- When a ball stops in the field, press **Space** or raise both hands to risk another run.
- A ball too wide to reach is a **wide**; stepping much closer to the camera than where you set up is a **no-ball** (next ball is a free hit).

### Extras

Under **Batting help, weather, series, song**: time of day, weather (cloud swings more; rain and dew take away spin), best of 3 or 5, and a walk-out song. The room's creator decides everything except each player's own song. If both players enter names, the game keeps their all-time record.

- **Watch:** open `/watch` at the friend's address on any phone or TV on the same Wi-Fi.
- **Tournament:** 3 to 8 names, everyone plays everyone once, then a final. Start each match from the tournament window.
- Results are saved in `local-game/history.json` and `local-game/tournament.json`.
- The cheer squad needs `local-game/dancers` (also not in git): `Michelle.glb` from the three.js examples saved as `dancer.glb`, plus three.js 0.180. Without that folder the game plays on without them.

## 🛠️ Tech stack

| | |
|---|---|
| **Server** | Zero-dependency Node.js (HTTP / HTTPS / WebSocket rooms) — nothing to `npm install` |
| **Game** | Bedroom Cricket (external, not in this repo), patched at runtime by the add-on |
| **Add-on** | Rooms, shot recognition, timing help, field setting, reviews, tournaments, weather, cheer squad, spectator feed |

## 🧪 Tests

`node rooms/store.test.js` checks tournaments and records. The browser tests need Playwright:

```bash
PLAYWRIGHT=/path/to/playwright node rooms/bat.test.js      # batting help
PLAYWRIGHT=/path/to/playwright node rooms/shots.test.js    # the 39 shots
PLAYWRIGHT=/path/to/playwright node rooms/decisions.test.js
PLAYWRIGHT=/path/to/playwright node rooms/extras.test.js
PLAYWRIGHT=/path/to/playwright node rooms/rules.test.js
PLAYWRIGHT=/path/to/playwright node rooms/cheer.test.js
PLAYWRIGHT=/path/to/playwright node rooms/test.js          # full two-browser match (OVERS=3 / 5 for longer)
node rooms/aim.test.mjs                                    # bowling aim
node rooms/tracking.test.mjs                               # camera tolerance
```

## 🤝 Contributing

Issues and pull requests are welcome. If you change match rules or scoring, run the two-browser match test (`rooms/test.js`) before opening a PR — both screens must agree on the score after every ball.

## 📄 License

The add-on code in this repository is released under the [MIT License](LICENSE).

The original Bedroom Cricket game, its code, 3D models, artwork and audio are **not** included here and remain the property of their makers ([bedroomcricket.com](https://bedroomcricket.com)). Please play the original there, and get their permission before hosting any copy publicly.
