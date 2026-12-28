// The tournament window: names, fixtures, points table. Only the laptop running the game can change it.
(() => {
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const ask = async (action, body = {}) => { const r = await fetch('/room/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), d = await r.json(); if (!r.ok) throw new Error(d.error); return d; };
  const box = el('dialog', { id: 'cup' }); box.setAttribute('aria-labelledby', 'cupTitle');
  let names = ['', '', ''];

  function tableOf(cup) {
    return el('table', {}, el('thead', {}, el('tr', {}, ...['Player', 'Played', 'Won', 'Lost', 'Tied', 'Run rate', 'Points'].map((t) => el('th', { textContent: t, scope: 'col' })))),
      el('tbody', {}, ...cup.table.map((r) => el('tr', {}, ...[r.name, r.played, r.won, r.lost, r.tied, (r.rate > 0 ? '+' : '') + r.rate.toFixed(2), r.points].map((t) => el('td', { textContent: t }))))));
  }
  function setup() {
    const inputs = names.map((n, i) => el('input', { value: n, maxLength: 24, placeholder: `Player ${i + 1}`, ariaLabel: `Player ${i + 1}`, oninput: (e) => { names[i] = e.target.value; } }));
    const overs = el('select', { ariaLabel: 'Overs each' }, ...[1, 3, 5, 10].map((n) => el('option', { value: n, textContent: n === 1 ? '1 over each' : `${n} overs each` }))), note = el('p', { className: 'note' }); note.setAttribute('role', 'status');
    return [el('p', { textContent: 'Everyone plays everyone once. A win is 2 points, a tie is 1. The top two play the final.' }), el('div', { className: 'names' }, ...inputs),
      el('div', { className: 'row' }, el('button', { textContent: 'Add a player', disabled: names.length > 7, onclick: () => { names.push(''); show(); } }), overs,
        el('button', { className: 'go', textContent: 'Start tournament', onclick: async () => { try { draw(await ask('cup-start', { names, overs: +overs.value })); } catch (e) { note.textContent = e.message; } } })), note];
  }
  function draw({ cup, local }) {
    const close = el('button', { textContent: 'Close', onclick: () => box.close() }), head = el('header', {}, el('h2', { id: 'cupTitle', textContent: 'Tournament' }), close);
    if (!cup) return box.replaceChildren(head, ...(local ? setup() : [el('p', { textContent: 'No tournament is running. It is started on the laptop that runs the game.' })]));
    const line = (f) => {
      const score = (n) => { const s = f.scores[n]; return `${n} ${s.runs}/${s.wickets}`; }, name = f.final ? 'Final' : `Match ${f.id}`;
      const right = f.done ? [el('b', { textContent: f.won ? `${f.won} won` : 'Tied' })] : [f.a, f.b].map((n) => el('button', { textContent: `${n} plays here`, title: `Makes a room with ${n} on this laptop`, onclick: () => { box.close(); ROOMS.fixture(f, n, cup.overs); } }));
      return el('li', { className: f.final ? 'final' : '' }, el('small', { textContent: name }), el('span', { textContent: f.done ? `${score(f.a)}, ${score(f.b)}` : `${f.a} v ${f.b}` }), el('div', {}, ...right));
    };
    const stop = el('button', { textContent: 'End tournament', onclick: async () => { if (stop.dataset.sure) { names = ['', '', '']; draw(await ask('cup-stop')); } else { stop.dataset.sure = 1; stop.textContent = 'Press again to delete it'; } } });
    box.replaceChildren(head, ...(cup.winner ? [el('p', { className: 'champion', textContent: `${cup.winner} wins the tournament!` })] : []), tableOf(cup), el('ul', {}, ...cup.fixtures.map(line)), ...(local ? [stop] : []));
  }
  const show = async () => { try { draw(await ask('cup')); if (!box.open) box.showModal(); } catch { } };
  window.CUP = { show };
  addEventListener('DOMContentLoaded', () => {
    document.head.append(el('style', { textContent: `
      #cup{width:min(720px,92vw);max-height:86vh;margin:auto;padding:0 24px 24px;box-sizing:border-box;border:1px solid #ffffff38;border-radius:14px;background:#061333;color:#fff;font:500 14px/1.45 "Inter Variable",Inter,sans-serif;overflow:auto}#cup::backdrop{background:#000a}
      #cup header{position:static;width:auto;display:flex;justify-content:space-between;align-items:center;padding:18px 0 8px}#cup h2{margin:0;font-size:22px}#cup button,#cup input,#cup select{font:inherit;font-weight:600;padding:8px 12px;border-radius:8px;border:1px solid #ffffff38;background:#122757;color:#fff;box-sizing:border-box}#cup button{cursor:pointer}#cup button:disabled{opacity:.4}
      #cup .names{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin:12px 0}#cup .row{display:flex;flex-wrap:wrap;gap:8px}#cup .go{background:#d3ff48;color:#0a1a08;border-color:#d3ff48}#cup .note{color:#ffd257;min-height:1.4em}
      #cup table{width:100%;border-collapse:collapse;margin:8px 0 16px;font-variant-numeric:tabular-nums}#cup th,#cup td{padding:8px;text-align:right;border-bottom:1px solid #ffffff1f}#cup th:first-child,#cup td:first-child{text-align:left}#cup th{color:#b9c9ea;font-size:12px}
      #cup ul{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:6px}#cup li{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:8px 12px;border-radius:8px;background:#ffffff0f}#cup li span{flex:1;min-width:150px;font-weight:600}#cup li small{color:#b9c9ea;width:58px}#cup li div{display:flex;gap:6px}#cup .final{background:#ffd2572b}#cup .champion{font-size:20px;font-weight:700;color:#ffd257}` }));
    document.body.append(box);
    document.getElementById('alternatives').append(el('button', { type: 'button', className: 'shotBookOpen', textContent: 'Tournament', onclick: show }));
  });
})();
