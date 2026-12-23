// Plays whole matches between computer players and checks the rules after every action.
// Run with: node tests/simulate.js [matches per setup]
const E = require('../js/engine.js');
const assert = require('assert');
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const N = Number(process.argv[2]) || 300, stats = {}, fx = {}, swords = {}, t0 = Date.now();
for (const capture of [false, true]) for (const tokens of [1, 2, 4]) for (const n of [2, 3, 4]) {
  const turns = [], rolls = [];
  for (let g = 0; g < N; g++) {
    const r = rng(g * 7919 + n * 31 + tokens), S = E.create(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), { tokens, capture }, r);
    // Nothing you are carried to may be a special cell.
    for (const c in S.cells) { const o = S.cells[c]; if (o.to) assert(!S.cells[o.to] && (o.t === 'snake' ? o.to < c : o.to > c)); if (o.t === 'boost') assert(!S.cells[+c + 3] && +c + 3 < 100); }
    for (const t in E.CELLS) assert.equal(Object.values(S.cells).filter(o => o.t === t).length, t === 'safe' && !capture ? 0 : E.CELLS[t].n, t);
    const find = t => Object.keys(S.cells).map(Number).filter(n => S.cells[n].t === t);
    assert(Math.max(...find('sword')) < Math.max(...find('croc')), 'every sword has a crocodile ahead');
    find('sword').forEach(w => { swords[w] = 1; });
    let k = 0, rolled = 0;
    while (S.phase !== 'over') {
      const a = E.bot(S, S.cur), ev = E.act(S, S.cur, a, r);
      assert(ev, 'illegal move'); if (a.a === 'roll') rolled++;
      ev.forEach(e => { if (e.e === 'fight') { const k = e.win ? 'beat croc' : 'bitten'; fx[k] = (fx[k] || 0) + 1; } if (e.e === 'card' || e.e === 'capture') fx[e.type || e.e] = (fx[e.type || e.e] || 0) + 1; });
      S.players.forEach(p => p.tokens.forEach(t => assert(Number.isInteger(t.pos) && t.pos >= 0 && t.pos <= 100 && (!t.stuck || S.cells[t.pos].t === 'sand'))));
      assert(++k < 20000, 'match never ends');
    }
    assert.deepEqual(S.ranks.slice().sort(), S.players.map((p, i) => i));
    assert.equal(S.players.filter(p => p.tokens.every(t => t.pos === E.GOAL)).length, n - 1);
    turns.push(S.turn / n); rolls.push(rolled);
  }
  const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)];
  stats[(capture ? 'capture, ' : '') + tokens + ' tokens, ' + n + ' players'] = { 'turns each': Math.round(q(turns, .5)), 'slowest 5%': Math.round(q(turns, .95)), 'rolls in total': q(rolls, .5) };
}
for (const t of ['snake', 'balloon', 'sand', 'sword', 'beat croc', 'bitten', 'hole', 'star', 'boost', 'bomb', 'capture']) assert(fx[t], 'never seen: ' + t);
assert(Object.keys(swords).length > 70, 'swords turn up all over the board');
console.table(stats);
console.log('Crocodile met ' + (fx['beat croc'] + fx.bitten) + ' times, beaten with a sword ' + Math.round(100 * fx['beat croc'] / (fx['beat croc'] + fx.bitten)) + '%.');
console.log('Simulation passed: ' + N * 18 + ' matches in ' + (Date.now() - t0) + ' ms.');
