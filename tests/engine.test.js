// Run with: node tests/engine.test.js
const E = require('../js/engine.js');
const assert = require('assert');
const dice = (...d) => { let i = 0; return () => (i < d.length ? (d[i++] - 0.5) / 6 : 0.5); };
function game(n, tokens, cells) {
  const S = E.create(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), { tokens, capture: true });
  S.cells = cells || {}; S.cur = 0; return S;
}
const again = S => { S.cur = 0; S.phase = 'roll'; S.tries = 0; };
const roll = (S, p, ...d) => E.act(S, p, { a: 'roll' }, dice(...d));

{ // numbering like a snakes and ladders board
  const at = (x, y) => E.PATH.findIndex(c => c && c.x === x && c.y === y);
  assert.deepEqual([0, 1, 9].map(x => at(x, 9)), [1, 2, 10]);
  assert.deepEqual([0, 1, 9].map(x => at(x, 8)), [20, 19, 11]);
  assert.deepEqual([0, 1, 9].map(x => at(x, 0)), [100, 99, 91]);
}
{ // only a 6 brings a token out, and it gives another roll
  const S = game(2, 4);
  roll(S, 0, 1); assert.equal(S.players[0].tokens[0].pos, 0); assert.equal(S.cur, 0);   // two tries while nothing is out
  roll(S, 0, 5); assert.equal(S.cur, 1);
  roll(S, 1, 6); assert.equal(S.players[1].tokens[0].pos, 1); assert.equal(S.cur, 1); assert.equal(S.phase, 'roll');
  roll(S, 1, 2); assert.equal(S.players[1].tokens[0].pos, 3); assert.equal(S.cur, 0);
}
{ // a 6 on the last try still counts; one roll per turn once a token is out; tries reset
  const S = game(2, 2), t = S.players[0].tokens;
  roll(S, 0, 1); roll(S, 0, 6); assert.equal(t[0].pos, 1); assert.equal(S.cur, 0);
  roll(S, 0, 4); assert.equal(t[0].pos, 5); assert.equal(S.cur, 1);
  roll(S, 1, 2); roll(S, 1, 2); assert.equal(S.cur, 0); assert.equal(S.tries, 0);
  t[0].stuck = true; roll(S, 0, 4); assert.equal(S.cur, 1);   // a token in quicksand counts as out
}
{ // snake, balloon, boost, star
  const S = game(2, 1, { 12: { t: 'snake', to: 4 }, 8: { t: 'balloon', to: 30 }, 33: { t: 'boost' }, 38: { t: 'star' } }), t = S.players[0].tokens[0];
  t.pos = 10; roll(S, 0, 2); assert.equal(t.pos, 4);
  again(S); roll(S, 0, 4); assert.equal(t.pos, 30);
  again(S); roll(S, 0, 3); assert.equal(t.pos, 36);
  again(S); roll(S, 0, 2); assert.equal(t.pos, 38); assert.equal(S.cur, 0); assert.equal(S.phase, 'roll');
}
{ // quicksand lets go on odd numbers only
  const S = game(2, 1, { 13: { t: 'sand' } }), t = S.players[0].tokens[0]; t.pos = 10;
  roll(S, 0, 3); assert(t.stuck);
  for (const d of [2, 4, 6]) { again(S); roll(S, 0, d); assert.equal(t.pos, 13); assert(t.stuck); }
  for (const d of [1, 3, 5]) { again(S); t.pos = 13; t.stuck = true; roll(S, 0, d); assert.equal(t.pos, 13 + d); assert(!t.stuck); }
}
{ // the crocodile throws a token 25 to 40 back; a sword stops it once
  const S = game(2, 1, { 48: { t: 'sword' }, 50: { t: 'croc' } }), t = S.players[0].tokens[0]; S.players[1].tokens[0].pos = 90;
  for (let i = 0; i < 200; i++) { again(S); t.pos = 49; E.act(S, 0, { a: 'roll' }, (() => { let k = 0; return () => (k++ ? Math.random() : 0); })()); assert(t.pos >= 10 && t.pos <= 25, String(t.pos)); }
  again(S); t.pos = 46; roll(S, 0, 2); assert.equal(S.players[0].swords, 1);
  again(S); const ev = roll(S, 0, 2); assert.equal(t.pos, 50); assert.equal(S.players[0].swords, 0); assert(ev.some(e => e.e === 'fight' && e.win));
  again(S); t.pos = 49; roll(S, 0, 1); assert(t.pos <= 25);
}
{ // swords add up, any token can use them, on snakes too, but not on the moving snake
  const S = game(2, 2, { 8: { t: 'sword' }, 20: { t: 'snake', to: 6 }, 30: { t: 'roam', to: 9 }, 50: { t: 'croc' } }), me = S.players[0], [t, o] = me.tokens; S.opts.capture = false; S.first = -1; o.pos = 100;
  for (let k = 1; k <= 3; k++) { again(S); t.pos = 6; roll(S, 0, 2); assert.equal(me.swords, k); }
  again(S); t.pos = 100; o.pos = 18; roll(S, 0, 2); assert.equal(o.pos, 20); assert.equal(me.swords, 2);
  again(S); o.pos = 28; roll(S, 0, 2); assert.equal(o.pos, 9); assert.equal(me.swords, 2);
  again(S); o.pos = 47; roll(S, 0, 3); assert.equal(o.pos, 50); assert.equal(me.swords, 1);
  again(S); o.pos = 18; roll(S, 0, 2); assert.equal(me.swords, 0);
  again(S); o.pos = 18; roll(S, 0, 2); assert.equal(o.pos, 6); assert.equal(S.players[1].swords, 0);
}
{ // the board is the same every game, dangers are spread out, and a game does not change the next one
  const make = () => E.create([{ name: 'a' }, { name: 'b' }], { tokens: 1, capture: true }), S = make(), c = S.cells, all = Object.keys(c).map(Number), count = {};
  all.forEach(n => { count[c[n].t] = (count[c[n].t] || 0) + 1; });
  assert.deepEqual(count, { snake: 4, roam: 1, balloon: 5, croc: 6, sword: 7, sand: 3, bomb: 3, hole: 2, curse: 1, star: 4, boost: 4, safe: 4 });
  all.forEach(n => { const o = c[n]; if (o.to) assert(!c[o.to] && (o.t === 'balloon' ? o.to > n : o.to < n)); if (o.t === 'boost') assert(!c[n + 3]); if (o.t === 'sword') assert(n < 55 || (n > 57 && n < 84)); });
  const before = JSON.stringify(c); delete c[17]; c[98].to = 1; assert.equal(JSON.stringify(make().cells), before);
  const T = make().cells, bad = all.filter(n => E.DANGER[T[n].t]);
  bad.forEach(n => { if (T[n].t !== 'croc') assert(E.clearOf(T, n), 'danger too close to ' + n); });
  for (let n = 1; n <= 94; n++) assert(bad.filter(b => b > n && b <= n + 6).length <= 3, 'from every cell at least half of the rolls are free of danger');
}
{ // the curse: pick a rival, their front token goes 20 back
  const S = game(3, 2, { 40: { t: 'curse' } }), [a, b, c] = S.players.map(p => p.tokens); S.opts.capture = false;
  a[0].pos = 38; roll(S, 0, 2); assert.equal(S.cur, 1);   // nobody to curse yet
  again(S); a[0].pos = 38; b[0].pos = 30; b[1].pos = 66; b[1].stuck = true; roll(S, 0, 2);
  assert.equal(b[1].pos, 46); assert(!b[1].stuck); assert.equal(b[0].pos, 30); assert.equal(S.cur, 1);   // only one rival: no question
  again(S); a[0].pos = 38; c[0].pos = 12; c[1].pos = 100; roll(S, 0, 2);
  assert.equal(S.phase, 'curse'); assert.equal(S.cur, 0);
  for (const bad of [{ a: 'curse', p: 0 }, { a: 'curse', p: 9 }, { a: 'curse' }, { a: 'roll' }, { a: 'move', t: 0 }]) assert.equal(E.act(S, 0, bad), null);
  E.act(S, 0, { a: 'curse', p: 2 }); assert.equal(c[0].pos, 1); assert.equal(c[1].pos, 100); assert.equal(S.phase, 'roll'); assert.equal(S.cur, 1);
}
{ // the moving snake moves after every 3 full rounds, and not in between
  const S = E.create([{ name: 'a' }, { name: 'b' }, { name: 'c' }], { tokens: 1 }), at = [];
  S.rounds = 0; S.cur = S.first;
  for (let k = 1; k <= 27; k++) { S.cur = (S.first + k - 1) % 3; S.phase = 'roll'; S.tries = 1; S.players.forEach(p => { p.tokens[0].pos = 0; }); let n = 0; const ev = E.act(S, S.cur, { a: 'roll' }, () => (n++ ? Math.random() : .3)); if (ev.some(e => e.e === 'roam')) at.push(k); }
  assert.deepEqual(at, [9, 18, 27]);
}
{ // black hole always goes back; bomb skips exactly one turn
  const S = game(2, 1, { 50: { t: 'hole' }, 60: { t: 'bomb' } }), t = S.players[0].tokens[0], o = S.players[1].tokens[0]; o.pos = 70;
  for (let i = 0; i < 200; i++) { again(S); t.pos = 48; E.act(S, 0, { a: 'roll' }, (() => { let k = 0; return () => (k++ ? Math.random() : 0.2); })()); assert(t.pos >= 20 && t.pos <= 45, String(t.pos)); }
  again(S); t.pos = 58; roll(S, 0, 2); assert.equal(S.cur, 1);
  roll(S, 1, 2); assert.equal(S.cur, 1); roll(S, 1, 2); assert.equal(S.cur, 0);
}
{ // capture sends a rival back to the start, but not from a safe zone or cell 1
  const S = game(2, 1, { 20: { t: 'safe' } }), a = S.players[0].tokens[0], b = S.players[1].tokens[0];
  a.pos = 10; b.pos = 13; roll(S, 0, 3); assert.equal(b.pos, 0); assert.equal(S.cur, 1);
  again(S); a.pos = 17; b.pos = 20; roll(S, 0, 3); assert.equal(b.pos, 20);
}
{ // with capturing off, tokens share a cell and there are no safe zones
  const S = game(2, 1), a = S.players[0].tokens[0], b = S.players[1].tokens[0]; S.opts.capture = false;
  a.pos = 10; b.pos = 13; roll(S, 0, 3); assert.equal(a.pos, 13); assert.equal(b.pos, 13);
  const cells = Object.values(E.create([{ name: 'a' }, { name: 'b' }], { tokens: 1 }).cells);
  assert(!cells.some(c => c.t === 'safe')); assert(cells.some(c => c.t === 'sand'));
}
{ // 100 takes an exact roll; less is a normal move, more is no move
  const S = game(2, 2), [t, o] = S.players[0].tokens; t.pos = 97; o.pos = 100;
  for (const d of [4, 5]) { again(S); roll(S, 0, d); assert.equal(t.pos, 97); assert.equal(S.cur, 1); }
  again(S); roll(S, 0, 6); assert.equal(t.pos, 97); assert.equal(S.cur, 0);   // a 6 still rolls again
  again(S); roll(S, 0, 2); assert.equal(t.pos, 99); again(S); t.pos = 97; o.pos = 50;
  roll(S, 0, 4); assert.equal(o.pos, 54); assert.equal(t.pos, 97);   // the other token has to move
  again(S); roll(S, 0, 3); assert.equal(S.phase, 'move'); E.act(S, 0, { a: 'move', t: 0 }); assert.equal(t.pos, 100);
}
{ // the last token home wins
  const S = game(2, 1); S.players[0].tokens[0].pos = 97; roll(S, 0, 3); assert.deepEqual(S.ranks, [0, 1]); assert.equal(S.phase, 'over');
}
{ // with more players the others play on, and finished players are passed over
  const S = game(3, 1), [a, b, c] = S.players.map(p => p.tokens[0]);
  a.pos = 94; b.pos = 50; c.pos = 97;
  roll(S, 0, 6); assert.deepEqual(S.ranks, [0]); assert.equal(S.phase, 'roll'); assert.equal(S.cur, 1);   // no extra roll once finished
  roll(S, 1, 2); assert.equal(S.cur, 2); b.pos = 97; S.cur = 1;
  roll(S, 1, 3); assert.deepEqual(S.ranks, [0, 1, 2]); assert.equal(S.phase, 'over');
}
{ // the real dice are fair: every face, and every pair of rolls in a row, is equally likely
  const S = game(2, 1), one = Array(6).fill(0), two = Array(36).fill(0), N = 360000; let last = -1;
  for (let i = 0; i < N; i++) {
    again(S); S.players[0].tokens[0].pos = 0; const d = E.act(S, 0, { a: 'roll' })[0].d - 1;
    one[d]++; if (last >= 0) two[last * 6 + d]++; last = d;
  }
  const chi = (c, n) => c.reduce((s, x) => s + (x - n / c.length) ** 2 / (n / c.length), 0);
  // Limits a fair dice stays under all but about once in 100,000 runs.
  assert(chi(one, N) < 31, one.join()); assert(chi(two, N - 1) < 87, two.join());
  console.log('Dice over ' + N + ' rolls: ' + one.map((n, i) => (i + 1) + ' ' + (100 * n / N).toFixed(2) + '%').join(', '));
}
{ // bad input from the network is refused, never thrown on
  const S = game(2, 4);
  for (const a of [null, {}, 7, { a: 'move', t: 0 }, { a: 'move', t: 'x' }, { a: '__proto__' }]) assert.equal(E.act(S, 0, a), null);
  assert.equal(E.act(S, 1, { a: 'roll' }), null);
}
console.log('Rule tests passed.');
