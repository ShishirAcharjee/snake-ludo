// Plays whole matches between computer players and checks the rules after every action.
// Run with: node tests/simulate.js [matches per setup] [classic|amazon|desert: only that board]
const E = require('../js/engine.js');
const assert = require('assert');
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const N = Number(process.argv[2]) || 1000, table = {}, mean = {}, t0 = Date.now();
const boards = process.argv[3] ? [process.argv[3]] : Object.keys(E.LAYOUTS);
for (const env of boards.filter(e => e !== 'desert')) {
const stats = {}, fx = {}, heads = {}; mean[env] = [];
for (const n of [2, 3, 4]) {
  const turns = [], rolls = [];
  for (let g = 0; g < N; g++) {
    const r = rng(g * 7919 + n * 31), S = E.create(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), { env }, r);
    // Nothing you are carried to may be a special cell.
    for (const c in S.cells) { const o = S.cells[c]; if (o.to) assert(!S.cells[o.to] && (o.t !== 'balloon' ? o.to < c : o.to > c)); if (o.t === 'boost') assert(!S.cells[+c + 3] && +c + 3 < 100); }
    assert.equal(S.cells[E.LAYOUTS[env].curse[0]].t, 'curse');
    const find = t => Object.keys(S.cells).map(Number).filter(n => S.cells[n].t === t);
    assert.equal(find('sword').filter(n => n > Math.min(...find('croc'))).length, 1, 'one sword after the first crocodile');
    find('croc').forEach(c => { const m = S.cells[c].at; assert(Math.abs(c - m) <= 1 && E.PATH[c].y === E.PATH[m].y, 'a crocodile fills three cells of one row'); });
    let k = 0, rolled = 0;
    while (S.phase !== 'over') {
      const a = E.bot(S, S.cur), was = Math.floor(S.rounds / 3), ev = E.act(S, S.cur, a, r);
      assert(ev, 'illegal move'); if (a.a === 'roll') rolled++;
      ev.forEach(e => { if (e.e === 'sixes' || e.e === 'dodge' || e.e === 'saved') fx[e.e] = (fx[e.e] || 0) + 1; assert(!(e.e === 'fight' && e.foe === 'roam'), 'a sword never beats the moving snake');
        if (e.e === 'curse') { fx.curse = (fx.curse || 0) + 1; assert(e.p !== e.by && e.to === Math.max(1, e.from - 20)); }
        if (e.e === 'roam') {
          fx.roam = (fx.roam || 0) + 1; heads[e.head] = 1;
          assert(e.head !== e.from && e.to < e.head && find('roam').join() === String(e.head) && !S.cells[e.to]);
          assert(E.clearOf(S.cells, e.head), 'the moving snake keeps away from other dangers');
          assert(S.players.every(p => p.token.pos !== e.head), 'the snake never lands on a token');
          for (const c in S.cells) assert(S.cells[c].t === 'roam' || (S.cells[c].to !== e.head && !(S.cells[c].t === 'boost' && +c + 3 === e.head)), 'nothing leads onto its head');
        } if (e.e === 'fight') { const k = e.foe === 'snake' ? 'beat snake' : e.win ? 'beat croc' : 'bitten'; fx[k] = (fx[k] || 0) + 1; } if (e.e === 'card') fx[e.type] = (fx[e.type] || 0) + 1; });
      assert.equal(ev.some(e => e.e === 'roam'), Math.floor(S.rounds / 3) > was, 'the snake moves every 3 rounds');
      S.players.forEach(p => { const t = p.token; assert([0, 1, 2].includes(t.guard)); assert(p.swords >= 0 && Number.isInteger(t.pos) && t.pos >= 0 && t.pos <= 100 && (!t.stuck || S.cells[t.pos].t === 'sand')); });
      assert(++k < 20000, 'match never ends');
    }
    assert.deepEqual(S.ranks.slice().sort(), S.players.map((p, i) => i));
    assert.equal(S.players.filter(p => p.token.pos === E.GOAL).length, n - 1);
    turns.push(S.turn / n); rolls.push(rolled);
  }
  mean[env].push(turns.reduce((a, b) => a + b, 0) / N);
  const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)];
  stats[n + ' players'] = table[env + ', ' + n + ' players'] = { 'turns each': Math.round(q(turns, .5)), 'slowest 5%': Math.round(q(turns, .95)), 'rolls in total': q(rolls, .5) };
}
for (const t of ['snake', 'balloon', 'sand', 'sword', 'beat croc', 'beat snake', 'sixes', 'dodge', 'bitten', 'hole', env === 'amazon' ? 'bird' : 'star', 'boost', 'bomb']) assert(fx[t], 'never seen: ' + t);
assert(fx.curse && fx.roam && Object.keys(heads).length > 12, 'the moving snake gets around');
console.log('\n' + env);
console.log('Three 6s in a row: ' + (fx.sixes / (N * Object.keys(stats).length)).toFixed(2) + ' times a match. Snakes that did not count: ' + (fx.dodge / (N * Object.keys(stats).length)).toFixed(2) + ' a match.');
if (env === 'amazon') console.log('Saved by the lucky bird: ' + (fx.saved / (N * Object.keys(stats).length)).toFixed(2) + ' times a match.');
console.log('Moving snake moved ' + fx.roam + ' times, to ' + Object.keys(heads).length + ' different cells (' + Object.keys(heads).join(' ') + '). Curses: ' + fx.curse + '.');
console.log('Crocodile met ' + (fx['beat croc'] + fx.bitten) + ' times, beaten with a sword ' + Math.round(100 * fx['beat croc'] / (fx['beat croc'] + fx.bitten)) + '%. Snakes: ' + Math.round(100 * fx['beat snake'] / (fx['beat snake'] + fx.snake)) + '%.');
}
if (boards.includes('desert')) { // here the traps that the aliens drop have to be checked too
  const fx = {}, cells = {}, L = E.LAYOUTS.desert, plain = E.create([{ name: 'a' }, { name: 'b' }], { env: 'desert' }).cells, ends = Object.values(L.snake).concat(Object.values(L.rocket)); mean.desert = [];
  for (const n of [2, 3, 4]) {
    const turns = [], rolls = [];
    for (let g = 0; g < N; g++) {
      const r = rng(g * 7919 + n * 31), S = E.create(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), { env: 'desert' }, r); let k = 0;
      while (S.phase !== 'over') {
        const ev = E.act(S, S.cur, { a: 'roll' }, r), traps = Object.keys(S.cells).map(Number).filter(c => !plain[c]); assert(ev && ++k < 20000);
        ev.forEach(e => {
          if (e.e === 'card') fx[e.type] = (fx[e.type] || 0) + 1;
          if (e.e === 'wave') e.add.forEach(a => { cells[a.n] = 1; assert(S.players.every(p => p.token.pos !== a.n), 'no trap under a token'); });
          if (e.e === 'blast') assert(e.hits.some(x => x.p === e.p) && e.hits.every(x => !S.cells[x.to] && x.to <= Math.max(1, x.from - E.NOVA_BACK) && x.to >= x.from - E.NOVA_BACK - 3));
        });
        assert.deepEqual(S.visit, E.visitIn(S.rounds)); assert.equal(traps.length, S.visit ? E.DROPS * S.visit.n : 0);
        traps.forEach(c => { assert(c > 2 && c < 99 && !ends.includes(c)); [c - 1, c + 1].forEach(k => assert(!S.cells[k] || S.cells[k].t === 'rocket', 'no two dangers side by side')); assert(E.CREWS[S.visit.crew].includes(S.cells[c].t)); });
        S.players.forEach(p => { const t = p.token; assert(Number.isInteger(t.pos) && t.pos >= 0 && t.pos <= 100 && [null, 'slime', 'egg'].includes(t.fx) && !(t.fx && !t.pos)); assert(!t.stuck || S.cells[t.pos].t === 'sand'); });
      }
      assert.deepEqual(S.ranks.slice().sort(), S.players.map((p, i) => i)); turns.push(S.turn / n); rolls.push(k);
    }
    mean.desert.push(turns.reduce((a, b) => a + b, 0) / N);
    const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)]; table['desert, ' + n + ' players'] = { 'turns each': Math.round(q(turns, .5)), 'slowest 5%': Math.round(q(turns, .95)), 'rolls in total': q(rolls, .5) };
  }
  const all = Object.keys(L).concat(...Object.values(E.CREWS)); all.forEach(t => assert(fx[t], 'never seen: ' + t)); assert(Object.keys(cells).length > 40);
  console.log('\ndesert\nTraps met in a match: ' + all.map(t => t + ' ' + (fx[t] / (3 * N)).toFixed(1)).join(', '));
}
console.table(table);
// Every board has to be equally hard: compare the average match length.
if (mean.classic) for (const env in mean) if (env !== 'classic') {
  const gaps = mean[env].map((m, i) => 100 * (m / mean.classic[i] - 1)); console.log(env + ' against classic, average match length: ' + gaps.map(g => (g > 0 ? '+' : '') + g.toFixed(1) + '%').join(', '));
  if (N >= 1000) assert(gaps.every(g => Math.abs(g) < 8), env + ' is not as hard as classic');
}
console.log('Simulation passed: ' + N * Object.keys(table).length + ' matches in ' + (Date.now() - t0) + ' ms.');
