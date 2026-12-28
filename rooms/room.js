// Room panel and the link between the two games. window.ROOM exists only during a room match.
(() => {
  const post = async (action, body) => {
    const r = await fetch('/room/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok) throw Object.assign(new Error(data.error), { status: r.status });
    return data;
  };
  // Numbers only, no video: shows in the server log why a ball was called unclear.
  window.trackingUnclear = (info) => { post('tracking', info).catch(() => {}); };
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let me, closed = false, outbox = Promise.resolve();

  const say = (text) => { $('roomStatus').textContent = text; };
  const badge = (text) => { $('roomBadge').textContent = text; $('roomBadge').hidden = !text; };

  // Messages are sent in order and retried until they arrive.
  const send = (msg) => {
    outbox = outbox.then(async () => {
      while (!closed) {
        try { await post('send', { ...me, msg }); return; }
        catch (e) { if (e.status) return end(e.message); badge('Connection lost, retrying'); await wait(1000); }
      }
    });
  };

  function end(text) {
    if (closed) return;
    closed = true;
    badge(text + ' Reload the page to play again.');
    say(text + ' Reload the page to play again.');
  }

  // The room's creator picks the match. Show it on both screens and stop further changes.
  const overs = () => [...document.querySelectorAll('[aria-label="Overs per innings"] button')];
  let locked = false;
  function lock(m) {
    if (locked) return;
    locked = true;
    $('match').click();
    overs().find((b) => parseInt(b.textContent, 10) === m.overs).click();
    $('teamUs').selectedIndex = m.us; $('teamThem').selectedIndex = m.them;
    $('teamUs').dispatchEvent(new Event('change'));
    for (const el of [...overs(), ...['match', 'batting', 'bowling', 'teamUs', 'teamThem', 'playerName'].map($)]) el.disabled = true;
    $('goal').textContent = 'Match settings are locked for this room.';
    $('skyTime').value = m.time; $('skyWeather').value = m.weather; $('seriesLength').value = m.series; $('battingHelp').value = m.help; BAT.setHelp(m.help); SKY.set(m.time, m.weather);
    for (const id of ['skyTime', 'skyWeather', 'seriesLength', 'battingHelp']) $(id).disabled = true;
  }
  const REACTIONS = ['🔥 What a shot!', '👏 Well played', '🎯 Good ball', '😂 Too easy', '😮 No way!', '💪 Come on!'];
  function react(k, who) {
    const [face, ...words] = REACTIONS[k]?.split(' ') ?? []; if (!face) return;
    const e = Object.assign(document.createElement('div'), { className: 'reaction' }); e.append(Object.assign(document.createElement('b'), { textContent: face }), `${who}: ${words.join(' ')}`);
    document.body.append(e); setTimeout(() => e.remove(), 2600);
  }
  const against = (r) => r?.played ? `All time: you ${r.a}, ${friend} ${r.b}` + (r.tied ? `, ${r.tied} tied` : '') : '';
  function standing(m) {
    const [a, b] = m.wins, lead = a === b ? `Series level ${a}–${b}` : a > b ? `You ${m.over ? 'win' : 'lead'} the series ${a}–${b}` : `${friend} ${m.over ? 'wins' : 'leads'} the series ${b}–${a}`;
    $('standing').textContent = [m.series > 1 && `${lead} (best of ${m.series})`, against(m.record)].filter(Boolean).join('  ·  ');
    $('standing').hidden = !$('standing').textContent;
  }
  async function shareSong() {
    if (!SONG.file || !me || closed) return;
    try { const r = await fetch('/song?' + new URLSearchParams(me), { method: 'POST', headers: { 'Content-Type': SONG.file.type }, body: SONG.file }); if (!r.ok) throw 0; } catch { songNote('Your friend won’t hear it: sending the song failed.'); }
  }
  const songNote = (text) => { $('songNote').textContent = text; };

  const overText = (m) => m.overs === 1 ? '1 over' : m.overs + ' overs';
  const act = (action, body) => post(action, { ...me, ...body }).catch((e) => say(e.message || 'Connection lost. Try again.'));
  // Two buttons under the status line; either one answers the question once.
  function ask(options) {
    $('roomAsk').replaceChildren(...options.map(([label, run]) => Object.assign(document.createElement('button'), { textContent: label, onclick: () => { $('roomAsk').hidden = true; run(); } })));
    $('roomAsk').hidden = !options.length;
  }
  let friend = 'Your friend';
  function joined(m, calls) {
    lock(m);
    friend = m.opponentName || 'Your friend';
    for (const id of ['roomCreate', 'roomJoin']) $(id).hidden = true;
    say(`${friend} is in. ${overText(m)} each. ` + (m.record?.played ? against(m.record) + '. ' : '') + (calls ? 'Call the toss:' : `${friend} is calling the toss…`));
    if (calls) ask([['Heads', () => act('toss', { call: 'heads' })], ['Tails', () => act('toss', { call: 'tails' })]]);
  }
  async function toss(coin, won) {
    $('coin').hidden = false; $('coin').textContent = ''; $('coin').className = 'flip';
    say('The coin is in the air…');
    await wait(1500);
    if (closed || window.ROOM) return;
    $('coin').className = ''; $('coin').textContent = coin === 'heads' ? 'H' : 'T';
    say(`It’s ${coin}. ` + (won ? 'You won the toss! What will you do?' : `${friend} won the toss and is choosing…`));
    if (won) ask([['Bat first', () => act('choose', { bat: true })], ['Bowl first', () => act('choose', { bat: false })]]);
  }

  function start(m) {
    lock(m);
    $('roomAsk').hidden = $('coin').hidden = true; $('reactions').hidden = false; shareSong();
    $('goal').textContent = `You ${m.batsFirst ? 'bat' : 'bowl'} first. Match settings are locked for this room.`;
    window.ROOM = {
      ...m, sent: false, ball: null, shot: null, field: null, runs: [], reviews: [], send,
      get closed() { return closed; },
      sendField(field) { send({ type: 'field', field }); },
      game: 1, current: null,
      // Playing again after a finished match: the other player bats first, and it counts as the next match.
      prepare(old) { if (old && old === this.current && old.first && old.innings.complete) { this.game++; this.batsFirst = !this.batsFirst; } },
      newMatch(S) { this.sent = false; this.current = S; $('standing').hidden = true; },
      live(live) { post('live', { ...me, live }).catch(() => {}); },
      finished(S) {
        if (this.reported === this.game) return;
        this.reported = this.game;
        const won = S.innings.runs === S.first.runs ? null : (S.role === 'batting') === (S.innings.runs > S.first.runs);
        let main = S; while (main.previous) main = main.previous;
        const plain = (i) => ({ runs: i.runs, wickets: i.wickets, balls: i.balls }), batting = main.role === 'batting';
        const result = { game: this.game, won, mine: plain(batting ? main.innings : main.first), theirs: plain(batting ? main.first : main.innings) };
        (async () => { while (!closed) { try { await post('result', { ...me, ...result }); return; } catch (e) { if (e.status) return; await wait(1000); } } })();
      },
      bowl(delivery) { this.sent = true; send({ type: 'ball', delivery, field: CAPTAIN.current }); },
      recorded(batting, shot) {
        if (batting) { this.ball = null; send({ type: 'shot', shot }); return; }
        if (shot.runs !== this.shot.runs || shot.wicket !== this.shot.wicket || shot.extra !== this.shot.extra) console.error('ROOM score mismatch', shot, this.shot);
        this.shot = null; this.sent = false;
      },
    };
    say(`${overText(m)} each. You ${m.batsFirst ? 'bat' : 'bowl'} first. Press “Play with camera”.`);
    $('camera').disabled = false;
    badge('Room ' + me.code);
  }

  async function listen() {
    let after = 0;
    while (!closed) {
      try {
        const r = await post('poll', { ...me, after });
        after = r.next;
        for (const m of r.messages) {
          if (m.type === 'joined') joined(m.match, m.calls);
          else if (m.type === 'toss') toss(m.coin, m.won);
          else if (m.type === 'start') start(m.match);
          else if (m.type === 'ball') { ROOM.field = m.field; ROOM.ball = m.delivery; }
          else if (m.type === 'field') { ROOM.field = m.field; }
          else if (m.type === 'run') ROOM.runs.push(m.go);
          else if (m.type === 'review') ROOM.reviews.push(m.yes);
          else if (m.type === 'shot') window.ROOM.shot = m.shot;
          else if (m.type === 'react') react(m.k, friend);
          else if (m.type === 'standing') standing(m);
          else if (m.type === 'song') SONG.friend('/song?' + new URLSearchParams({ ...me, v: after }));
          else if (m.type === 'left') end('Your friend left.');
        }
        if (window.ROOM && !closed) badge('Room ' + me.code + (r.peer ? '' : '  ·  Friend disconnected'));
      } catch (e) {
        if (e.status) return end(e.message);
        badge('Connection lost, retrying'); await wait(1000);
      }
    }
  }

  async function enter(action, body) {
    document.querySelectorAll("#roomPanel button").forEach((b) => { b.disabled = true; });
    try {
      const r = await post(action, body);
      me = { code: r.code, token: r.token };
      $('camera').disabled = true;
      if (action === 'create') lock({ ...body, overs: body.overs });
      $('roomCreate').hidden = $('roomJoin').hidden = true;
      if (r.link) {
        say(`Room code ${r.code}. On your friend’s laptop open:`);
        const a = Object.assign(document.createElement('a'), { href: r.link, textContent: r.link, target: '_blank' });
        $('roomStatus').append(document.createElement('br'), a, document.createElement('br'), `To watch on a phone or TV: ${new URL(r.link).origin}/watch`);
      } else say('Joining…');
      listen();
    } catch (e) {
      say(e.message || 'Could not reach the game server.');
      document.querySelectorAll("#roomPanel button").forEach((b) => { b.disabled = false; });
    }
  }

  // Tournament matches use the tournament's overs and both players' names.
  window.ROOMS = { fixture(f, name, overs) {
    if (me) return say('Reload the page first, then start the tournament match.');
    $('playerName').value = name;
    enter('create', { ...choices(), name, overs, fixture: f.id, series: 1 });
  } };
  const choices = () => ({ us: $('teamUs').selectedIndex, them: $('teamThem').selectedIndex, series: +$('seriesLength').value, time: $('skyTime').value, weather: $('skyWeather').value, help: $('battingHelp').value });

  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #roomPanel{position:fixed;right:20px;bottom:20px;z-index:20;width:min(330px,calc(100vw - 40px));box-sizing:border-box;padding:16px;border-radius:12px;background:#061333f2;border:1px solid #ffffff2e;color:#fff;font:500 14px/1.45 "Inter Variable",Inter,sans-serif}
      #home[hidden]~#roomPanel{display:none}
      #roomPanel h2{margin:0 0 8px;font-size:16px}#roomPanel p{margin:0;overflow-wrap:anywhere}#roomPanel a{color:#53e6ff}
      #roomPanel button,#roomPanel input{font:inherit;padding:9px 12px;border-radius:8px;border:1px solid #ffffff40;background:#ffffff14;color:#fff;box-sizing:border-box}
      #roomPanel button{cursor:pointer;font-weight:700}#roomPanel button:disabled{opacity:.5}
      #roomPanel :focus-visible{outline:2px solid #53e6ff;outline-offset:2px}
      #roomPanel [hidden]{display:none!important}#roomCreate,#roomJoin,#roomAsk{display:flex;gap:8px;margin-top:10px}
      #roomCreate button,#roomAsk button{flex:1}#coin{width:54px;height:54px;margin:12px auto 0;border-radius:50%;display:grid;place-items:center;background:#ffd257;border:3px solid #b98a1e;box-sizing:border-box;color:#5a3f00;font-weight:900;font-size:24px}#coin.flip{animation:coin .3s linear infinite}@keyframes coin{50%{transform:translateY(-14px) scaleY(.08)}}@media (prefers-reduced-motion:reduce){#coin.flip{animation:none}}#roomCode{width:0;flex:1;text-transform:uppercase}
      #roomBadge{position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:21;padding:4px 12px;border-radius:99px;background:#061333e6;color:#fff;font:600 12px/1.5 Inter,sans-serif;pointer-events:none}#roomBadge[hidden]{display:none}
      #home .matchOptions button:disabled{cursor:not-allowed}#home .matchOptions button:disabled:not([aria-pressed=true]){opacity:.35}#home select:disabled,#home input:disabled{opacity:.8;cursor:not-allowed}
      #roomPanel{max-height:calc(100vh - 40px);overflow:auto}#extras{margin-top:12px;border-top:1px solid #ffffff2e;padding-top:10px}#extras summary{cursor:pointer;font-weight:700}#extras label{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:8px}
      #extras select{font:inherit;padding:7px 10px;border-radius:8px;border:1px solid #ffffff40;background:#122757;color:#fff}#extras select:disabled{opacity:.6}#songNote{font-size:12px;color:#b9c9ea;overflow-wrap:anywhere}#songPick{position:absolute;opacity:0;width:1px;height:1px}#extras .file{padding:7px 10px;border-radius:8px;border:1px solid #ffffff40;cursor:pointer}#songPick:focus-visible+.file{outline:2px solid #53e6ff}
      #reactions{position:absolute;left:182px;top:22px;z-index:6;display:flex;gap:4px}#reactions[hidden],#standing[hidden]{display:none}#reactions button{width:36px;height:36px;padding:0;border-radius:50%;border:1px solid #ffffff38;background:#061333d0;font-size:18px;line-height:1;cursor:pointer}#reactions button:disabled{opacity:.4}
      .reaction{position:fixed;left:50%;bottom:270px;translate:-50% 0;z-index:19;display:grid;justify-items:center;padding:8px 20px;border-radius:14px;background:#061333e6;color:#fff;font:700 16px/1.4 Inter,sans-serif;pointer-events:none;animation:reaction 2.6s ease-out both}.reaction b{font-size:46px;line-height:1.15}@keyframes reaction{0%{transform:translateY(30px) scale(.6);opacity:0}12%{transform:none;opacity:1}80%{opacity:1}100%{transform:translateY(-30px);opacity:0}}
      #standing{margin:10px 0;padding:8px 12px;border-radius:8px;background:#53e6ff24;font-weight:700}
      body.inRoom #reset{display:none!important}`;
    document.head.append(style);
    const panel = document.createElement('section');
    panel.id = 'roomPanel';
    panel.innerHTML = `<h2>Play with a friend</h2>
      <p id="roomStatus" role="status">Choose teams, overs and your name, then create a room. Or enter a friend’s code to join with their settings.</p>
      <div id="coin" aria-hidden="true" hidden></div><div id="roomAsk" hidden></div>
      <div id="roomCreate"><button id="roomNew">Create a room</button></div>
      <form id="roomJoin"><input id="roomCode" maxlength="4" autocomplete="off" placeholder="Room code" aria-label="Room code"><button id="roomEnter">Join</button></form>
      <details id="extras"><summary>Batting help, weather, series, song</summary>
        <label>Batting help<select id="battingHelp">${BAT.LEVELS.map((t) => `<option>${t}</option>`).join('')}</select></label>
        <label>Learned timing<button id="forgetTiming" type="button">Start again</button></label>
        <label>Time of day<select id="skyTime">${SKY.TIMES.map((t) => `<option>${t}</option>`).join('')}</select></label>
        <label>Weather<select id="skyWeather">${SKY.WEATHER.map((t) => `<option>${t}</option>`).join('')}</select></label>
        <label>Room series<select id="seriesLength"><option value="1">Single match</option><option value="3">Best of 3</option><option value="5">Best of 5</option></select></label>
        <label for="songPick">Walk-out song<input id="songPick" type="file" accept="audio/*"><span class="file">Choose</span></label><p id="songNote" role="status">Plays while you come out to bat.</p></details>`;
    $('home').after(panel);
    const b = Object.assign(document.createElement('div'), { id: 'roomBadge', hidden: true });
    document.body.append(b);
    $('battingHelp').value = BAT.help; $('battingHelp').onchange = (e) => BAT.setHelp(e.target.value, true);
    $('forgetTiming').onclick = (e) => { BAT.forget(); e.target.textContent = 'Cleared'; };
    $('skyTime').onchange = $('skyWeather').onchange = () => SKY.set($('skyTime').value, $('skyWeather').value);
    $('songPick').onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      if (!/^audio\//.test(file.type) || file.size > SONG.LIMIT) return songNote('Pick a music file smaller than 10 MB.');
      SONG.pick(file); songNote(file.name); if (window.ROOM) shareSong();
    };
    const row = Object.assign(document.createElement('div'), { id: 'reactions', hidden: true }); row.setAttribute('aria-label', 'Send a reaction');
    row.append(...REACTIONS.map((text, k) => Object.assign(document.createElement('button'), { type: 'button', textContent: text.split(' ')[0], title: text, ariaLabel: text, onclick: () => {
      send({ type: 'react', k }); react(k, 'You'); for (const x of row.children) x.disabled = true; setTimeout(() => { for (const x of row.children) x.disabled = false; }, 1500);
    } })));
    $('play').append(row);
    $('summary').after(Object.assign(document.createElement('p'), { id: 'standing', hidden: true }));
    $('roomCreate').onclick = (e) => {
      const button = e.target.closest('button');
      if (button) enter('create', { ...choices(), name: $('playerName').value, overs: parseInt(overs().find((b) => b.getAttribute('aria-pressed') === 'true').textContent, 10) });
    };
    $('roomJoin').onsubmit = (e) => { e.preventDefault(); enter('join', { code: $('roomCode').value, name: $('playerName').value }); };
    const code = new URLSearchParams(location.search).get('room');
    if (code) { $('roomCode').value = code; say('Add your name if you like, then press Join.'); }
    // Going back to the menu ends the room, because both scorecards must stay in step.
    $('camera').addEventListener('click', () => { if (window.ROOM) document.body.classList.add('inRoom'); }, true);
    const quit = () => { if (window.ROOM && !closed) { send({ type: 'left' }); outbox.then(() => location.assign('/')); } };
    $('leave').addEventListener('click', quit);
    $('exitSetup').addEventListener('click', quit);
  });
})();
