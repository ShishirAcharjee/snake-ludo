// Plays whole matches between computer players and checks the rules after every action.
// Run with: node tests/simulate.js [players] [matches per setup]
const E = require('../js/engine.js');
const assert = require('assert');
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sizes = process.argv[2] ? [Number(process.argv[2])] : [2, 4, 6], N = Number(process.argv[3]) || 150;
const stats = {}, fx = {}, t0 = Date.now();
let boardMs = 0;
for (const wild of [true, false]) for (const tokens of [1, 2, 3, 4]) for (const n of sizes) {
  const turns = [], acts = [];
  for (let g = 0; g < N; g++) {
    const r = rng(g * 7919 + n * 31 + tokens), b0 = Date.now();
    const S = E.create(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), { tokens, wild }, r);
    boardMs += Date.now() - b0;
    let k = 0;
    while (S.phase !== 'over') {
      const a = E.bot(S, S.cur, true), ev = E.act(S, S.cur, a, r);
      assert(ev, 'bot made an illegal move ' + JSON.stringify(a));
      ev.forEach(e => { if (e.e === 'card') fx[e.type] = (fx[e.type] || 0) + 1; });
      S.players.forEach(p => { assert(p.cards.length <= E.HAND); p.tokens.forEach(t => assert(Number.isInteger(t.pos) && t.pos >= 0 && t.pos <= E.GOAL && !(t.trap && (t.pos < 1 || t.pos > 96)))); });
      assert(++k < 20000, 'match never ends');
    }
    turns.push(S.turn / n); acts.push(k);
  }
  const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)];
  stats[(wild ? 'wild ' : 'calm ') + tokens + ' tokens ' + n + 'p'] = { 'turns each (median)': Math.round(q(turns, .5)), p95: Math.round(q(turns, .95)), 'actions (median)': q(acts, .5) };
}
for (const t in E.CELLS) if (t !== 'fog') assert(fx[t], 'never seen: ' + t);
console.table(stats);
console.log('Simulation passed: ' + N * 8 * sizes.length + ' matches in ' + (Date.now() - t0) + ' ms (' + boardMs + ' ms building boards).');
