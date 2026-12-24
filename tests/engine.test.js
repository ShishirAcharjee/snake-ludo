// Run with: node tests/engine.test.js
const E = require('../js/engine.js');
const assert = require('assert');
const dice = (...d) => { let i = 0; return () => (i < d.length ? (d[i++] - 0.5) / 6 : 0.5); };
function game(n, cells) {
  const S = E.create(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), {});
  S.cells = cells || {}; S.cur = 0; return S;
}
const again = S => { S.cur = 0; S.phase = 'roll'; S.tries = S.sixes = 0; };
const roll = (S, p, ...d) => E.act(S, p, { a: 'roll' }, dice(...d));

{ // numbering like a snakes and ladders board
  const at = (x, y) => E.PATH.findIndex(c => c && c.x === x && c.y === y);
  assert.deepEqual([0, 1, 9].map(x => at(x, 9)), [1, 2, 10]);
  assert.deepEqual([0, 1, 9].map(x => at(x, 8)), [20, 19, 11]);
  assert.deepEqual([0, 1, 9].map(x => at(x, 0)), [100, 99, 91]);
}
{ // only a 6 brings the token out, and it gives another roll
  const S = game(2), [a, b] = S.players.map(p => p.token);
  roll(S, 0, 1); assert.equal(a.pos, 0); assert.equal(S.cur, 0);   // two tries while it is not out
  roll(S, 0, 5); assert.equal(S.cur, 1);
  roll(S, 1, 6); assert.equal(b.pos, 1); assert.equal(S.cur, 1); assert.equal(S.phase, 'roll');
  roll(S, 1, 2); assert.equal(b.pos, 3); assert.equal(S.cur, 0);
}
{ // a 6 on the last try still counts; one roll per turn once the token is out; tries reset
  const S = game(2), t = S.players[0].token;
  roll(S, 0, 1); roll(S, 0, 6); assert.equal(t.pos, 1); assert.equal(S.cur, 0);
  roll(S, 0, 4); assert.equal(t.pos, 5); assert.equal(S.cur, 1);
  roll(S, 1, 2); roll(S, 1, 2); assert.equal(S.cur, 0); assert.equal(S.tries, 0);
  t.stuck = true; roll(S, 0, 4); assert.equal(S.cur, 1);   // a token in quicksand counts as out
}
{ // three 6s in a row take the token back to where it was before the first one, and end the turn; swords stay
  const S = game(2), me = S.players[0], t = me.token; me.swords = 2; t.pos = 50;
  roll(S, 0, 6); roll(S, 0, 6); assert.equal(t.pos, 62); assert.equal(S.cur, 0); assert.equal(S.sixes, 2);
  const ev = roll(S, 0, 6); assert.equal(ev.find(e => e.e === 'sixes').to, 50); assert.equal(t.pos, 50); assert.equal(S.cur, 1); assert.equal(me.swords, 2); assert.equal(S.sixes, 0);
  again(S); S.cells = { 52: { t: 'star' } };   // anything else in between starts the count again
  roll(S, 0, 6); assert.equal(t.pos, 56); t.pos = 50; roll(S, 0, 2); assert.equal(S.cur, 0); roll(S, 0, 6); roll(S, 0, 6); assert.equal(t.pos, 64); roll(S, 0, 6); assert.equal(t.pos, 52); assert.equal(S.cur, 1);
  again(S); S.cells = { 56: { t: 'balloon', to: 70 } }; t.pos = 50; roll(S, 0, 6); roll(S, 0, 6); assert.equal(t.pos, 76); roll(S, 0, 6); assert.equal(t.pos, 50);   // a ride is undone too
  again(S); S.cells = { 56: { t: 'sand' } }; roll(S, 0, 6); assert(t.stuck); roll(S, 0, 6); roll(S, 0, 6); assert.equal(t.pos, 50); assert(!t.stuck);
  again(S); S.cells = {}; t.pos = 0; roll(S, 0, 3); roll(S, 0, 6); roll(S, 0, 6); assert.equal(t.pos, 7); roll(S, 0, 6); assert.equal(t.pos, 0); assert.equal(S.cur, 1);   // it was not out yet
  roll(S, 1, 6); assert.equal(S.sixes, 1);   // each player has their own count
  again(S); t.pos = 50; t.stuck = true; roll(S, 0, 6); roll(S, 0, 6); roll(S, 0, 6); assert.equal(t.pos, 50); assert(t.stuck); assert.equal(S.cur, 1);
}
{ // a 6 onto any snake does nothing: no slide, no sword used, roll again; other dangers still count
  for (const type of ['snake', 'roam']) for (const swords of [0, 1]) {
    const S = game(2, { 20: { t: type, to: 5 } }), me = S.players[0]; me.swords = swords; me.token.pos = 14; S.first = -1;
    const ev = roll(S, 0, 6); assert(ev.some(e => e.e === 'dodge')); assert.equal(me.token.pos, 20); assert.equal(me.swords, swords); assert.equal(S.cur, 0);
    roll(S, 0, 3); assert.equal(me.token.pos, 23); assert.equal(S.cur, 1);
  }
  const S = game(2, { 50: { t: 'croc' } }), t = S.players[0].token; t.pos = 44; roll(S, 0, 6); assert(t.pos <= 25); assert.equal(S.cur, 0);
}
{ // snake, balloon, boost, star
  const S = game(2, { 12: { t: 'snake', to: 4 }, 8: { t: 'balloon', to: 30 }, 33: { t: 'boost' }, 38: { t: 'star' } }), t = S.players[0].token;
  t.pos = 10; roll(S, 0, 2); assert.equal(t.pos, 4);
  again(S); roll(S, 0, 4); assert.equal(t.pos, 30);
  again(S); roll(S, 0, 3); assert.equal(t.pos, 36);
  again(S); roll(S, 0, 2); assert.equal(t.pos, 38); assert.equal(S.cur, 0); assert.equal(S.phase, 'roll');
}
{ // the lucky bird: another roll, and two rolls without danger; a frog (bomb) gets through and ends it
  const cells = { 10: { t: 'bird' }, 12: { t: 'snake', to: 2 }, 13: { t: 'roam', to: 3 }, 14: { t: 'croc' }, 15: { t: 'sand' }, 16: { t: 'hole' }, 18: { t: 'bomb' }, 40: { t: 'curse' } };
  const S = game(3, cells), [me, b, c] = S.players, t = me.token; S.first = -1; b.token.pos = c.token.pos = 60; me.swords = 1;
  const land = () => { again(S); t.pos = 8; t.guard = 0; t.stuck = me.skip = false; const ev = roll(S, 0, 2); assert.equal(t.guard, 2); assert.equal(S.cur, 0); assert.equal(S.phase, 'roll'); assert(ev.some(e => e.e === 'guard' && e.n === 2)); };
  for (const d of [2, 3, 4, 5]) {   // every danger but the frog, on the first roll and on the second
    land(); let ev = roll(S, 0, d); assert(ev.some(e => e.e === 'saved')); assert.equal(t.pos, 10 + d); assert(!t.stuck); assert.equal(t.guard, 1); assert.equal(me.swords, 1); assert.equal(S.cur, 1);
    again(S); t.pos = 10; roll(S, 0, d); assert.equal(t.pos, 10 + d); assert.equal(t.guard, 0); assert.equal(me.swords, 1);
  }
  again(S); t.pos = 10; me.swords = 0; roll(S, 0, 2); assert.equal(t.pos, 2);   // the third roll is not protected
  land(); roll(S, 0, 6); assert.equal(t.pos, 16); assert.equal(t.guard, 1);   // the hole, reached with a 6
  roll(S, 0, 2); assert.equal(t.pos, 18); assert.equal(t.guard, 0); assert(me.skip);
  land(); t.pos = 14; roll(S, 0, 4); assert.equal(t.guard, 0); assert(me.skip); assert.equal(S.cur, 1);   // a frog on the first roll ends it at once
  land(); roll(S, 0, 1); assert.equal(t.guard, 1); S.cur = 1; S.phase = 'roll'; b.token.pos = 38; c.token.pos = 60; roll(S, 1, 2); assert.equal(c.token.pos, 40); assert.equal(t.pos, 11);   // a protected rival cannot be cursed
  land(); t.pos = 38; b.token.pos = c.token.pos = 60; roll(S, 0, 2); assert.equal(S.phase, 'curse'); assert.equal(t.guard, 1); E.act(S, 0, { a: 'curse', p: 1 }); assert.equal(t.guard, 1);   // choosing is not a roll
  land(); t.pos = 97; roll(S, 0, 5); assert.equal(t.guard, 1);   // a roll that cannot move still counts
}
{ // desert: slime halves the next roll, a baby alien turns it backwards, and both last for one roll
  const S = game(2, { 22: { t: 'slime' }, 32: { t: 'egg' } }), t = S.players[0].token, go = (pos, fx, d) => { again(S); t.pos = pos; t.fx = fx; return roll(S, 0, d); };
  go(20, null, 2); assert.equal(t.fx, 'slime'); go(22, 'slime', 5); assert.equal(t.pos, 25); assert.equal(t.fx, null); go(25, null, 5); assert.equal(t.pos, 30);
  go(22, 'slime', 1); assert.equal(t.pos, 23); go(97, 'slime', 6); assert.equal(t.pos, 100);   // half of 6 is the 3 that was needed
  const Z = game(2), z = Z.players[0].token; z.pos = 99; z.fx = 'slime'; roll(Z, 0, 3); assert.equal(z.pos, 99); assert.equal(z.fx, null);
  Object.assign(Z, { cur: 0 }); z.pos = 32; z.fx = 'egg'; roll(Z, 0, 4); assert.equal(z.pos, 28); Z.cur = 0; z.pos = 3; z.fx = 'egg'; roll(Z, 0, 5); assert.equal(z.pos, 1);
  Z.cur = 0; Z.sixes = 0; z.pos = 40; z.fx = 'egg'; roll(Z, 0, 6); assert.equal(z.pos, 34); assert.equal(Z.cur, 0); roll(Z, 0, 6); roll(Z, 0, 6); assert.equal(z.pos, 40);
}
{ // desert: the worm, the laser and the plasma bomb
  const S = game(4, { 50: { t: 'worm' }, 60: { t: 'laser' }, 80: { t: 'nova' } }), [a, b, c, d] = S.players.map(p => p.token);
  for (let i = 0; i < 100; i++) { again(S); a.pos = 49; E.act(S, 0, { a: 'roll' }, (() => { let k = 0; return () => (k++ ? Math.random() : 0); })()); assert(a.pos >= 22 && a.pos <= 40); }
  again(S); a.pos = 58; roll(S, 0, 2); assert(S.players[0].skip); S.players[0].skip = false;
  again(S); a.pos = 78; b.pos = 86; c.pos = 100; d.pos = 87; const ev = roll(S, 0, 2); assert.deepEqual([a.pos, b.pos, c.pos, d.pos], [70, 76, 100, 87]); assert.equal(ev.find(e => e.e === 'blast').hits.length, 2);
}
{ // the desert starts with its fixed cells; one round of peace, six of slime aliens, peace, six of robots, and so on
  const S = E.create([{ name: 'a' }, { name: 'b' }], { env: 'desert' }), seen = [], first = JSON.stringify(S.cells), fixed = Object.keys(S.cells), L = E.LAYOUTS.desert, ends = Object.values(L.snake).concat(Object.values(L.rocket));
  assert.equal(Object.keys(L.rocket).length, 3); assert.equal(Object.keys(L.snake).length, 4); for (const n in L.rocket) assert(L.rocket[n] > n); for (const n in L.snake) assert(L.snake[n] < n);
  assert.equal(new Set(ends).size, 7); ends.forEach(n => assert(!S.cells[n], 'a snake or a rocket lets go on a plain cell'));
  fixed.forEach(n => { if (E.DANGER[S.cells[n].t]) for (const k of [1, 2]) assert(!E.DANGER[(S.cells[+n + k] || {}).t], 'dangers are spread out'); });
  for (let k = 0; k < 60; k++) {
    S.players.forEach(p => { p.token.pos = 0; p.skip = false; }); S.tries = 1; S.phase = 'roll'; const ev = roll(S, S.cur, 1).filter(e => e.e === 'wave' || e.e === 'peace');
    assert.equal(ev.length, k % 2);   // once a round, when the turn is back at the first player
    ev.forEach(e => {
      const own = Object.keys(S.cells).filter(n => !fixed.includes(n)); seen.push(e.e === 'peace' ? '-' : e.crew[0] + e.n);
      assert.equal(own.length, e.e === 'peace' ? 0 : e.n * 2); own.forEach(n => assert(E.CREWS[e.crew].includes(S.cells[n].t) && !ends.includes(+n)));
      if (e.e === 'peace') assert.equal(JSON.stringify(S.cells), first); else assert.equal(e.add.length, 2);
    });
  }
  assert.equal(seen.join(' '), 'g1 g2 g3 g4 g5 g6 - z1 z2 z3 z4 z5 z6 - g1 g2 g3 g4 g5 g6 - z1 z2 z3 z4 z5 z6 - g1 g2');
  { const B = game(2, { 60: { t: 'nova' }, 50: { t: 'slime' } }); B.players[0].token.pos = 58; roll(B, 0, 2); assert.equal(B.players[0].token.pos, 49); assert(!B.players[0].token.fx); }   // never blown onto a trap
  { const B = game(2, { 60: { t: 'nova' }, 62: { t: 'sand' } }), o = B.players[1].token; B.players[0].token.pos = 58; o.pos = 62; o.stuck = true; roll(B, 0, 2); assert.equal(o.pos, 52); assert(!o.stuck); }   // a blast also frees from quicksand
  const Q = game(2, { 6: { t: 'rocket', to: 27 }, 50: { t: 'slime' } }), t = Q.players[0].token; t.pos = 4; const ev = roll(Q, 0, 2); assert.equal(t.pos, 27); assert(ev.some(e => e.e === 'fly' && e.how === 'rocket'));
}
{ // quicksand lets go on odd numbers only
  const S = game(2, { 13: { t: 'sand' } }), t = S.players[0].token; t.pos = 10;
  roll(S, 0, 3); assert(t.stuck);
  for (const d of [2, 4, 6]) { again(S); roll(S, 0, d); assert.equal(t.pos, 13); assert(t.stuck); }
  for (const d of [1, 3, 5]) { again(S); t.pos = 13; t.stuck = true; roll(S, 0, d); assert.equal(t.pos, 13 + d); assert(!t.stuck); }
}
{ // the crocodile throws a token 25 to 40 back; a sword stops it once
  const S = game(2, { 48: { t: 'sword' }, 50: { t: 'croc' } }), t = S.players[0].token; S.players[1].token.pos = 90;
  for (let i = 0; i < 200; i++) { again(S); t.pos = 49; E.act(S, 0, { a: 'roll' }, (() => { let k = 0; return () => (k++ ? Math.random() : 0); })()); assert(t.pos >= 10 && t.pos <= 25, String(t.pos)); }
  again(S); t.pos = 46; roll(S, 0, 2); assert.equal(S.players[0].swords, 1);
  again(S); const ev = roll(S, 0, 2); assert.equal(t.pos, 50); assert.equal(S.players[0].swords, 0); assert(ev.some(e => e.e === 'fight' && e.win));
  again(S); t.pos = 49; roll(S, 0, 1); assert(t.pos <= 25);
}
{ // swords add up and save you from snakes too, one each time, but not from the moving snake
  const S = game(2, { 8: { t: 'sword' }, 20: { t: 'snake', to: 6 }, 30: { t: 'roam', to: 9 }, 50: { t: 'croc' } }), me = S.players[0], t = me.token; S.first = -1;
  for (let k = 1; k <= 3; k++) { again(S); t.pos = 6; roll(S, 0, 2); assert.equal(me.swords, k); }
  again(S); t.pos = 18; roll(S, 0, 2); assert.equal(t.pos, 20); assert.equal(me.swords, 2);
  again(S); t.pos = 28; roll(S, 0, 2); assert.equal(t.pos, 9); assert.equal(me.swords, 2);
  again(S); t.pos = 47; roll(S, 0, 3); assert.equal(t.pos, 50); assert.equal(me.swords, 1);
  again(S); t.pos = 18; roll(S, 0, 2); assert.equal(me.swords, 0);
  again(S); t.pos = 18; roll(S, 0, 2); assert.equal(t.pos, 6); assert.equal(S.players[1].swords, 0);
}
const FIXED = Object.keys(E.LAYOUTS).filter(e => e !== 'desert');
for (const env of FIXED) { // each board is the same every game, dangers are spread out, and a game does not change the next one
  const make = () => E.create([{ name: 'a' }, { name: 'b' }], { env }), S = make(), c = S.cells, all = Object.keys(c).map(Number), count = {};
  all.forEach(n => { count[c[n].t] = (count[c[n].t] || 0) + 1; });
  assert.deepEqual(count, { snake: 4, roam: 1, balloon: 5, croc: 6, sword: 7, sand: 3, bomb: 3, hole: 2, curse: 1, [env === 'amazon' ? 'bird' : 'star']: 4, boost: 4 });
  all.forEach(n => { const o = c[n]; if (o.to) assert(!c[o.to] && (o.t === 'balloon' ? o.to > n : o.to < n)); if (o.t === 'boost') assert(!c[n + 3]); });
  const croc = all.filter(n => c[n].t === 'croc'), swords = all.filter(n => c[n].t === 'sword');
  assert.deepEqual([swords.filter(n => n < croc[0]).length, swords.filter(n => n > croc[2] && n < croc[3]).length], [6, 1]);
  const before = JSON.stringify(c); delete c[E.LAYOUTS[env].roam && Object.keys(E.LAYOUTS[env].roam)[0]]; c[Object.keys(E.LAYOUTS[env].snake)[0]].to = 1; assert.equal(JSON.stringify(make().cells), before);
  const T = make().cells, bad = all.filter(n => E.DANGER[T[n].t]);
  bad.forEach(n => { if (T[n].t !== 'croc') assert(E.clearOf(T, n), 'danger too close to ' + n); });
  for (let n = 1; n <= 94; n++) assert(bad.filter(b => b > n && b <= n + 6).length <= 3, 'from every cell at least half of the rolls are free of danger');
}
{ // an unknown board falls back to the classic one
  assert.equal(E.create([{ name: 'a' }, { name: 'b' }], { env: '__proto__' }).opts.env, 'classic');
}
{ // every environment names and draws every cell
  globalThis.self = globalThis; require('../js/icons.js'); require('../js/themes.js');
  assert.deepEqual(Object.keys(THEMES), Object.keys(E.LAYOUTS));
  for (const env in THEMES) for (const t in E.LAYOUTS[env]) { const c = THEMES[env].cells[t]; assert(ICONS[THEMES[env].emblem] && c.length === 4 && c.slice(1).every(Boolean) && (THEMES[env].crews || t === 'croc' || ICONS[c[0]]), env + ' ' + t); }   // the planet has drawings of its own
}
{ // the curse: pick a rival, their token goes 20 back
  const S = game(3, { 40: { t: 'curse' } }), [a, b, c] = S.players.map(p => p.token);
  a.pos = 38; roll(S, 0, 2); assert.equal(S.cur, 1);   // nobody to curse yet
  again(S); a.pos = 38; b.pos = 66; b.stuck = true; roll(S, 0, 2);
  assert.equal(b.pos, 46); assert(!b.stuck); assert.equal(S.cur, 1);   // only one rival: no question
  again(S); a.pos = 38; c.pos = 12; roll(S, 0, 2);
  assert.equal(S.phase, 'curse'); assert.equal(S.cur, 0);
  for (const bad of [{ a: 'curse', p: 0 }, { a: 'curse', p: 9 }, { a: 'curse' }, { a: 'roll' }]) assert.equal(E.act(S, 0, bad), null);
  E.act(S, 0, { a: 'curse', p: 2 }); assert.equal(c.pos, 1); assert.equal(b.pos, 46); assert.equal(S.phase, 'roll'); assert.equal(S.cur, 1);
  again(S); a.pos = 38; b.pos = 100; c.pos = 90; roll(S, 0, 2); assert.equal(c.pos, 70); assert.equal(b.pos, 100);   // home is safe
}
{ // the moving snake moves after every 3 full rounds, and not in between
  const S = E.create([{ name: 'a' }, { name: 'b' }, { name: 'c' }], {}), at = [];
  S.rounds = 0; S.cur = S.first;
  for (let k = 1; k <= 27; k++) { S.cur = (S.first + k - 1) % 3; S.phase = 'roll'; S.tries = 1; S.players.forEach(p => { p.token.pos = 0; }); let n = 0; const ev = E.act(S, S.cur, { a: 'roll' }, () => (n++ ? Math.random() : .3)); if (ev.some(e => e.e === 'roam')) at.push(k); }
  assert.deepEqual(at, [9, 18, 27]);
}
{ // black hole always goes back; bomb skips exactly one turn
  const S = game(2, { 50: { t: 'hole' }, 60: { t: 'bomb' } }), t = S.players[0].token, o = S.players[1].token; o.pos = 70;
  for (let i = 0; i < 200; i++) { again(S); t.pos = 48; E.act(S, 0, { a: 'roll' }, (() => { let k = 0; return () => (k++ ? Math.random() : 0.2); })()); assert(t.pos >= 20 && t.pos <= 45, String(t.pos)); }
  again(S); t.pos = 58; roll(S, 0, 2); assert.equal(S.cur, 1);
  roll(S, 1, 2); assert.equal(S.cur, 1); roll(S, 1, 2); assert.equal(S.cur, 0);
}
{ // tokens can share a cell
  const S = game(2), a = S.players[0].token, b = S.players[1].token;
  a.pos = 10; b.pos = 13; roll(S, 0, 3); assert.equal(a.pos, 13); assert.equal(b.pos, 13);
}
{ // 100 takes an exact roll; less is a normal move, more is no move
  const S = game(2), t = S.players[0].token; t.pos = 97;
  for (const d of [4, 5]) { again(S); roll(S, 0, d); assert.equal(t.pos, 97); assert.equal(S.cur, 1); }
  again(S); roll(S, 0, 6); assert.equal(t.pos, 97); assert.equal(S.cur, 0);   // a 6 still rolls again
  again(S); roll(S, 0, 2); assert.equal(t.pos, 99);
}
{ // the first one home wins
  const S = game(2); S.players[0].token.pos = 97; roll(S, 0, 3); assert.deepEqual(S.ranks, [0, 1]); assert.equal(S.phase, 'over');
}
{ // with more players the others play on, and finished players are passed over
  const S = game(3), [a, b, c] = S.players.map(p => p.token);
  a.pos = 94; b.pos = 50; c.pos = 97;
  roll(S, 0, 6); assert.deepEqual(S.ranks, [0]); assert.equal(S.phase, 'roll'); assert.equal(S.cur, 1);   // no extra roll once finished
  roll(S, 1, 2); assert.equal(S.cur, 2); b.pos = 97; S.cur = 1;
  roll(S, 1, 3); assert.deepEqual(S.ranks, [0, 1, 2]); assert.equal(S.phase, 'over');
}
{ // the real dice are fair: every face, and every pair of rolls in a row, is equally likely
  const S = game(2), one = Array(6).fill(0), two = Array(36).fill(0), N = 360000; let last = -1;
  for (let i = 0; i < N; i++) {
    again(S); S.players[0].token.pos = 0; const d = E.act(S, 0, { a: 'roll' })[0].d - 1;
    one[d]++; if (last >= 0) two[last * 6 + d]++; last = d;
  }
  const chi = (c, n) => c.reduce((s, x) => s + (x - n / c.length) ** 2 / (n / c.length), 0);
  // Limits a fair dice stays under all but about once in 100,000 runs.
  assert(chi(one, N) < 31, one.join()); assert(chi(two, N - 1) < 87, two.join());
  console.log('Dice over ' + N + ' rolls: ' + one.map((n, i) => (i + 1) + ' ' + (100 * n / N).toFixed(2) + '%').join(', '));
}
{ // bad input from the network is refused, never thrown on
  const S = game(2);
  for (const a of [null, {}, 7, { a: 'move', t: 0 }, { a: 'move', t: 'x' }, { a: '__proto__' }]) assert.equal(E.act(S, 0, a), null);
  assert.equal(E.act(S, 1, { a: 'roll' }), null);
}
console.log('Rule tests passed.');
