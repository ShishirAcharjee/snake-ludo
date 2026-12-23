// Run with: node tests/engine.test.js
const E = require('../js/engine.js');
const assert = require('assert');
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mk = (n, o, r) => E.create(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), Object.assign({ tokens: 2, wild: true }, o), r || rng(1));
const dice = (...d) => { let i = 0; return () => (i < d.length ? (d[i++] - 0.5) / 6 : 0.5); };
function bare(n, o) { const S = mk(n, o); S.cells = {}; S.secret = {}; S.cur = 0; S.players.forEach(p => { p.cards = []; p.tokens.forEach(t => { t.pos = 0; }); }); return S; }

// The track is one continuous path that visits 96 different cells.
assert.equal(new Set(E.PATH.slice(1, 97).map(c => c.x + ',' + c.y)).size, 96);
for (let i = 2; i <= 96; i++) assert.equal(Math.abs(E.PATH[i].x - E.PATH[i - 1].x) + Math.abs(E.PATH[i].y - E.PATH[i - 1].y), 1);

{ // leaving the nest needs a 1 or a 6
  const S = bare(2);
  E.act(S, 0, { a: 'roll' }, dice(3)); assert.equal(S.players[0].tokens[0].pos, 0); assert.equal(S.cur, 1);
  E.act(S, 1, { a: 'roll' }, dice(1)); assert.equal(S.players[1].tokens[0].pos, 1);
}
{ // jail opens on exactly 1
  const S = bare(2, { tokens: 1 }); const t = S.players[0].tokens[0];
  t.pos = 10; S.cells[13] = { t: 'jail' };
  E.act(S, 0, { a: 'roll' }, dice(3)); assert.equal(t.trap.k, 'jail');
  for (const d of [2, 3, 4, 5]) { S.cur = 0; S.phase = 'roll'; E.act(S, 0, { a: 'roll' }, dice(d)); assert.equal(t.pos, 13); assert(t.trap); }
  S.cur = 0; S.phase = 'roll'; E.act(S, 0, { a: 'roll' }, dice(1)); assert.equal(t.pos, 14); assert.equal(t.trap, null);
}
{ // quicksand opens on even numbers
  const S = bare(2, { tokens: 1 }); const t = S.players[0].tokens[0]; t.pos = 10; t.trap = { k: 'sand', n: 1, at: 0 };
  E.act(S, 0, { a: 'roll' }, dice(5)); assert.equal(t.pos, 10);
  S.cur = 0; S.phase = 'roll'; E.act(S, 0, { a: 'roll' }, dice(4)); assert.equal(t.pos, 14);
}
{ // ice lasts exactly one of the owner's turns
  const S = bare(2, { tokens: 1 }); const t = S.players[0].tokens[0]; t.pos = 10; S.cells[12] = { t: 'ice' };
  E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(t.trap.k, 'ice');
  E.act(S, 1, { a: 'roll' }, dice(3)); E.act(S, 0, { a: 'roll' }, dice(4)); assert.equal(t.pos, 12); assert.equal(t.trap, null);
  E.act(S, 1, { a: 'roll' }, dice(3)); E.act(S, 0, { a: 'roll' }, dice(4)); assert.equal(t.pos, 16);
}
{ // capture sends a rival to the nest (or its flag) and grants a roll
  const S = bare(2, { tokens: 1 }), a = S.players[0].tokens[0], b = S.players[1].tokens[0];
  a.pos = 10; b.pos = 13; E.act(S, 0, { a: 'roll' }, dice(3)); assert.equal(b.pos, 0); assert.equal(S.cur, 0); assert.equal(S.phase, 'roll');
  b.pos = 15; b.flag = 9; E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(b.pos, 9);
}
{ // shield blocks one snake; flag stops a slide
  const S = bare(2, { tokens: 1 }), t = S.players[0].tokens[0];
  t.pos = 40; t.shield = true; S.cells[43] = { t: 'snake', to: 15 };
  E.act(S, 0, { a: 'roll' }, dice(3)); assert.equal(t.pos, 43); assert.equal(t.shield, false);
  t.pos = 40; t.flag = 30; S.cur = 0; S.phase = 'roll'; E.act(S, 0, { a: 'roll' }, dice(3)); assert.equal(t.pos, 30);
}
{ // the bomb gives two turns, then blows the token back 12
  const S = bare(2, { tokens: 1 }), t = S.players[0].tokens[0]; t.pos = 40; S.cells[42] = { t: 'bomb' };
  E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(t.bomb, 2);
  E.act(S, 1, { a: 'roll' }, dice(3)); E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(t.bomb, 1); assert.equal(t.pos, 44);
  E.act(S, 1, { a: 'roll' }, dice(3)); E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(t.bomb, 0); assert.equal(t.pos, 34);
}
{ // double trouble, ghost, turn checks, three sixes
  const S = bare(2, { tokens: 1 }), t = S.players[0].tokens[0]; t.pos = 40; t.dbl = true; S.cells[42] = { t: 'croc' };
  E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(t.pos, 30); assert.equal(t.dbl, false);
  assert.equal(E.act(S, 0, { a: 'roll' }), null);
  S.cur = 0; S.phase = 'roll'; S.cells[32] = { t: 'ghost' }; E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(S.players[0].skip, 1);
  E.act(S, 1, { a: 'roll' }, dice(3)); assert.equal(S.cur, 1);
  for (let i = 0; i < 3; i++) E.act(S, 1, { a: 'roll' }, dice(6)); assert.equal(S.cur, 0); assert.equal(S.players[1].tokens[0].pos, 7);
}
{ // the last token home wins
  const S = bare(2, { tokens: 1 }); S.players[0].tokens[0].pos = 94; E.act(S, 0, { a: 'roll' }, dice(5)); assert.equal(S.winner, 0); assert.equal(S.phase, 'over');
}
{ // a late flag leaves the black hole nowhere to send the token: it must not hang
  const S = bare(2, { tokens: 1 }), t = S.players[0].tokens[0]; t.pos = 84; t.flag = 82; S.cells[86] = { t: 'hole' };
  E.act(S, 0, { a: 'roll' }, dice(2)); assert.equal(t.pos, 86);
}
{ // hostile input from the network is refused, never thrown on
  const S = mk(2);
  for (const a of [null, {}, { a: 'move', t: 0 }, { a: 'move', t: 'x' }, { a: 'card', c: '__proto__' }, { a: 'card', c: 'wand', t: 99 }, { a: 'duel', p: 9, t: 9 }, { a: 'keep', i: 1 }]) assert.equal(E.act(S, S.cur, a), null);
}
assert(!('secret' in E.publicState(mk(2))));

console.log('Rule tests passed.');
