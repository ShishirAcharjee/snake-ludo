/* Snake Ludo – rules engine. Pure logic: no DOM, no network.
   The host's browser runs this; everyone else receives the results. */
(function (root) {
  'use strict';

  const GOAL = 100;
  const CURSE = 40, CURSE_BACK = 20;   // the curse cell, and how far it sends a rival back
  const ROAM_ROUNDS = 3;               // the moving snake moves after this many rounds
  const TRIES = 2;   // rolls you get per turn while none of your tokens are out

  // Cell 1 is bottom-left; rows run back and forth up to 100 at top-left.
  const PATH = [null];
  for (let n = 1; n <= GOAL; n++) {
    const row = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    PATH.push({ x: row % 2 ? 9 - i : i, y: 9 - row });
  }
  const dist = (a, b) => Math.hypot(PATH[a].x - PATH[b].x, PATH[a].y - PATH[b].y);

  // n: how many are on the board
  const CELLS = {
    snake:   { n: 5, name: 'Snake', rule: 'Slide down to its tail.' },
    roam:    { n: 1, name: 'Moving Snake', rule: 'Slide down to its tail. It moves every ' + ROAM_ROUNDS + ' rounds.' },
    balloon: { n: 5, name: 'Balloon Ride', rule: 'Fly up the dotted line to its end.' },
    croc:    { n: 2, name: 'Crocodile', rule: 'Covers 3 cells. Bites and throws you far back, unless you carry a sword.' },
    sword:   { n: 4, name: 'Sword', rule: 'Carry it to beat one crocodile.' },
    curse:   { n: 1, name: 'Curse', rule: 'Send a rival back ' + CURSE_BACK + ' cells.' },
    sand:    { n: 3, name: 'Quicksand', rule: 'Stuck until you roll an odd number.' },
    hole:    { n: 2, name: 'Black Hole', rule: 'Pulled back to a random cell behind you.' },
    star:    { n: 4, name: 'Lucky Star', rule: 'Roll again.' },
    safe:    { n: 4, name: 'Safe Zone', rule: 'Nobody can capture you here.' },
    boost:   { n: 4, name: 'Speed Boost', rule: 'Zoom 3 cells forward.' },
    bomb:    { n: 3, name: 'Bomb', rule: 'Boom! You miss your next turn.' }
  };

  // Cryptographic random numbers, so nobody can predict or influence a roll.
  const box = new Uint32Array(1);
  const random = () => root.crypto.getRandomValues(box)[0] / 4294967296;
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  /* ---------- board ---------- */
  function makeBoard(rng) {
    for (let i = 0; i < 1000; i++) { const b = tryBoard(rng); if (b) return b; }
    throw new Error('Could not build a board');
  }
  // Snakes and balloon lines are kept apart, so each one is easy to follow.
  const along = (a, b, f) => [PATH[a].x + (PATH[b].x - PATH[a].x) * f, PATH[a].y + (PATH[b].y - PATH[a].y) * f];
  const memo = make => { const m = {}; return (a, b) => m[a * 128 + b] || (m[a * 128 + b] = make(a, b)); };
  const points = memo((a, b) => [0, .25, .5, .75, 1].map(f => along(a, b, f)));
  const apart = (lines, pts, gap) => lines.every(l => l.every(p => pts.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > gap)));
  const covered = memo((a, b) => {
    const o = {};
    for (let f = 0; f <= 1; f += .05) { const p = along(a, b, f); for (let n = 1; n <= GOAL; n++) if (Math.hypot(p[0] - PATH[n].x, p[1] - PATH[n].y) < .52) o[n] = 1; }
    return Object.keys(o).map(Number);
  });

  // Finds a random place for the moving snake: a tidy one if there is any, or a tighter one if the board is crowded.
  const TIDY = [[.95, true], [.7, true]], TIGHT = [[.6, false], [0, false]];
  function lair(cells, busy, levels, rng) {
    const no = { 1: 1, 2: 1, 100: 1 }, lines = [];
    busy.forEach(n => { no[n] = 1; });
    for (const k in cells) { const o = cells[k], n = +k; no[n] = 1; if (o.to) { no[o.to] = 1; lines.push(points(n, o.to)); } if (o.t === 'boost') no[n + 3] = 1; }
    for (const [gap, clean] of levels) for (let k = 0; k < 150; k++) {
      const a = int(rng, 15, 98), b = int(rng, Math.max(3, a - 40), a - 8);
      if (no[a] || cells[b] || PATH[a].y === PATH[b].y || dist(a, b) > 5 || !apart(lines, points(a, b), gap)) continue;
      if (clean && covered(a, b).some(n => cells[n])) continue;
      return { head: a, to: b };
    }
    return null;
  }

  function tryBoard(rng) {
    const cells = {}, used = { 1: 1, 2: 1, 100: 1 }, lines = [], under = {};
    const spot = (lo, hi, ok) => {
      const c = [];
      for (let n = lo; n <= hi; n++) if (!used[n] && (!ok || ok(n))) c.push(n);
      return c.length ? pick(rng, c) : 0;
    };
    const put = (n, o) => { cells[n] = o; used[n] = 1; if (o.to) used[o.to] = 1; };
    put(CURSE, { t: 'curse' });
    const link = (t, lo, hi, range) => {
      for (let k = 0; k < 50; k++) {
        const a = spot(lo, hi); if (!a) return false;
        const b = spot(range(a)[0], range(a)[1], n => PATH[n].y !== PATH[a].y && dist(a, n) <= 5);
        if (!b) continue;
        const pts = points(a, b), over = covered(a, b);
        if (!apart(lines, pts, .95) || under[a] || under[b] || over.some(n => cells[n])) continue;
        lines.push(pts); put(a, { t: t, to: b });
        // Nothing special goes underneath, so every icon stays readable.
        over.forEach(n => { under[n] = used[n] = 1; });
        return true;
      }
      return false;
    };
    for (const [lo, hi] of [[92, 98], [72, 90], [54, 74], [36, 56], [18, 38]]) if (!link('snake', lo, hi, a => [3, a - 8])) return null;
    for (const [lo, hi] of [[4, 16], [18, 34], [36, 50], [52, 66], [66, 80]]) if (!link('balloon', lo, hi, a => [a + 8, 95])) return null;
    // Boosts first: the cell 3 ahead has to stay plain.
    for (const [lo, hi] of [[4, 25], [26, 50], [51, 75], [76, 95]]) {
      const n = spot(lo, hi, c => !used[c + 3]); if (!n) return null;
      put(n, { t: 'boost' }); used[n + 3] = 1;
    }
    let last = 0;
    for (const [lo, hi] of [[46, 62], [76, 94]]) {
      // A crocodile lies across three cells of one row; at is its middle cell.
      last = spot(lo, hi, c => !used[c - 1] && !used[c + 1] && PATH[c - 1].y === PATH[c + 1].y);
      if (!last) return null;
      for (let n = last - 1; n <= last + 1; n++) put(n, { t: 'croc', at: last });
    }
    // Swords can be anywhere, as long as there is still a crocodile ahead to use them on.
    for (let k = 0; k < CELLS.sword.n; k++) { const w = spot(3, last - 2); if (!w) return null; put(w, { t: 'sword' }); }
    const areas = { safe: [[12, 30], [34, 52], [56, 74], [78, 94]], star: [[5, 28], [29, 52], [53, 76], [77, 97]], sand: [[10, 38], [40, 68], [70, 96]], bomb: [[10, 36], [40, 66], [70, 97]], hole: [[36, 62], [68, 97]] };
    for (const t in areas) for (const [lo, hi] of areas[t]) {
      const n = spot(lo, hi); if (!n) return null; put(n, { t: t });
    }
    const r = lair(cells, [], TIDY, rng); if (!r) return null;
    put(r.head, { t: 'roam', to: r.to });
    return cells;
  }

  /* ---------- game ---------- */
  function create(players, opts, rng) {
    rng = rng || random;
    const S = {
      opts: { tokens: opts.tokens, capture: !!opts.capture }, cells: makeBoard(rng),
      players: players.map(p => ({ name: p.name, look: p.look, skip: false, tokens: Array.from({ length: opts.tokens }, () => ({ pos: 0, stuck: false, sword: false })) })),
      cur: int(rng, 0, players.length - 1), turn: 0, phase: 'roll', die: 0, tries: 0, again: false, ranks: [], rounds: 0
    };
    S.first = S.cur;   // a round is over each time the turn comes back to this player
    // Safe zones only mean something when tokens can be captured.
    if (!S.opts.capture) for (const n in S.cells) if (S.cells[n].t === 'safe') delete S.cells[n];
    begin(S);
    return S;
  }
  function begin(S) { S.turn++; S.phase = 'roll'; S.die = 0; S.tries = 0; S.again = false; }

  const done = pl => pl.tokens.every(t => t.pos === GOAL);
  // Reaching 100 takes an exact roll; anything higher is not a move.
  const canMove = (t, d) => (t.pos === 0 ? d === 6 : t.pos < GOAL && t.pos + d <= GOAL && (!t.stuck || d % 2 === 1));
  const movable = (S, p, d) => S.players[p].tokens.map((t, i) => (canMove(t, d) ? i : -1)).filter(i => i >= 0);
  const isSafe = (S, n) => n === 1 || (!!S.cells[n] && S.cells[n].t === 'safe');

  // Returns a list of events for the screens to play, or null if the action is not allowed.
  function act(S, p, a, rng) {
    if (!a || S.phase === 'over' || p !== S.cur) return null;
    const G = { S: S, rng: rng || random, ev: [] };
    if (a.a === 'roll' && S.phase === 'roll') roll(G);
    else if (a.a === 'curse' && S.phase === 'curse' && victims(S, p).some(v => v.p === a.p)) { curse(G, a.p); finish(G); }
    else if (a.a === 'move' && S.phase === 'move' && movable(S, p, S.die).indexOf(a.t) >= 0) move(G, a.t);
    else return null;
    return G.ev;
  }
  const say = (G, text) => G.ev.push({ e: 'say', p: G.S.cur, text: text });

  function roll(G) {
    const S = G.S, p = S.cur, me = S.players[p], d = S.die = int(G.rng, 1, 6);
    G.ev.push({ e: 'roll', p: p, d: d });
    S.again = d === 6;
    const m = movable(S, p, d);
    if (!m.length) {
      if (me.tokens.every(t => t.pos === 0 || t.pos === GOAL) && ++S.tries < TRIES) {
        G.ev.push({ e: 'again', p: p });   // still in the roll phase: try again
        return;
      }
      const near = me.tokens.filter(t => t.pos > 0 && t.pos < GOAL && t.pos + d > GOAL).map(t => GOAL - t.pos);
      say(G, near.length ? 'Too high! ' + Math.max(...near) + (Math.max(...near) > 1 ? ' or less' : '') + ' needed.' : me.tokens.some(t => t.stuck) ? 'Stuck! An odd number gets you out.' : 'No 6 this time.');
      return finish(G);
    }
    // Only one real choice: play it straight away.
    if (m.every(i => me.tokens[i].pos === me.tokens[m[0]].pos && me.tokens[i].stuck === me.tokens[m[0]].stuck && me.tokens[i].sword === me.tokens[m[0]].sword)) return move(G, m[0]);
    S.phase = 'move';
  }

  // A random plain cell between min and max steps back.
  function behind(G, pos, min, max) {
    const o = []; for (let n = Math.max(1, pos - max); n <= pos - min; n++) if (!G.S.cells[n]) o.push(n);
    return o.length ? pick(G.rng, o) : 1;
  }

  // Who can be cursed: for each rival, their front token on the board.
  function victims(S, p) {
    const o = [];
    S.players.forEach((pl, k) => {
      let t = -1;
      pl.tokens.forEach((x, i) => { if (x.pos > 1 && x.pos < GOAL && (t < 0 || x.pos > pl.tokens[t].pos)) t = i; });
      if (k !== p && t >= 0) o.push({ p: k, t: t, from: pl.tokens[t].pos, to: Math.max(1, pl.tokens[t].pos - CURSE_BACK) });
    });
    return o;
  }
  // The cell a cursed token lands on has no effect.
  function curse(G, k) {
    const v = victims(G.S, G.S.cur).find(x => x.p === k), t = G.S.players[k].tokens[v.t];
    t.pos = v.to; t.stuck = false;
    G.ev.push({ e: 'curse', p: k, t: v.t, by: G.S.cur, from: v.from, to: v.to });
  }

  function move(G, i) {
    const S = G.S, p = S.cur, me = S.players[p], t = me.tokens[i];
    const card = (type, text) => G.ev.push({ e: 'card', type: type, p: p, t: i, text: text });
    const fly = (to, how) => { t.pos = to; G.ev.push({ e: 'fly', p: p, t: i, to: to, how: how }); };
    if (t.pos === 0) {
      t.pos = 1; G.ev.push({ e: 'out', p: p, t: i });
      return finish(G);
    }
    if (t.stuck) { t.stuck = false; G.ev.push({ e: 'free', p: p, t: i, text: me.name + ' is out of the quicksand!' }); }
    const from = t.pos;
    t.pos = from + S.die;
    G.ev.push({ e: 'walk', p: p, t: i, from: from, to: t.pos });
    if (t.pos === GOAL) {
      G.ev.push({ e: 'home', p: p, t: i, text: me.name + ' got a token home!' });
      if (done(me)) {
        S.ranks.push(p); S.again = false;
        G.ev.push({ e: 'finish', p: p, place: S.ranks.length });
        const left = S.players.map((x, k) => k).filter(k => !done(S.players[k]));
        // Everyone else plays on; the game ends when only one player is still out there.
        if (left.length === 1) { S.ranks.push(left[0]); S.phase = 'over'; G.ev.push({ e: 'over' }); return; }
      }
      return finish(G);
    }
    const c = S.cells[t.pos];
    if (c) {
      if (c.t === 'snake' || c.t === 'roam') { card(c.t, 'Down to ' + c.to + '!'); fly(c.to, 'slide'); }
      else if (c.t === 'balloon') { card('balloon', 'Up to ' + c.to + '!'); fly(c.to, 'float'); }
      else if (c.t === 'boost') { card('boost', '3 cells forward!'); fly(t.pos + 3, 'dash'); }
      else if (c.t === 'hole') {
        // Always lands on a plain cell, 5 to 30 back, so nothing chains.
        const to = behind(G, t.pos, 5, 30);
        card('hole', 'Pulled back to ' + to + '!'); fly(to, 'warp');
      } else if (c.t === 'star') { S.again = true; card('star', 'Roll again!'); }
      else if (c.t === 'sand') { t.stuck = true; card('sand', 'Roll an odd number to get out.'); G.ev.push({ e: 'stick', p: p, t: i }); }
      else if (c.t === 'sword') { t.sword = true; card('sword', 'Ready for a crocodile!'); G.ev.push({ e: 'arm', p: p, t: i }); }
      else if (c.t === 'croc') {
        if (t.sword) { t.sword = false; G.ev.push({ e: 'fight', p: p, t: i, win: true }); }
        else { const to = behind(G, t.pos, 25, 40); G.ev.push({ e: 'fight', p: p, t: i, win: false, to: to }); fly(to, 'throw'); }
      }
      else if (c.t === 'bomb') { me.skip = true; card('bomb', me.name + ' misses the next turn!'); }
    }
    if (S.opts.capture && !isSafe(S, t.pos)) S.players.forEach((pl, pi) => {
      if (pi !== p) pl.tokens.forEach((o, oi) => {
        if (o.pos !== t.pos) return;
        o.pos = 0; o.stuck = o.sword = false;
        G.ev.push({ e: 'capture', p: pi, t: oi, by: p, text: me.name + ' captured ' + pl.name + '!' });
      });
    });
    if (c && c.t === 'curse') {
      const v = victims(S, p);
      if (v.length > 1) { card('curse', 'Choose who to curse.'); S.phase = 'curse'; return; }
      if (v.length) curse(G, v[0].p); else card('curse', 'Nobody to curse yet.');
    }
    finish(G);
  }

  function roam(G) {
    const S = G.S, from = Object.keys(S.cells).map(Number).find(n => S.cells[n].t === 'roam');
    if (!from) return;
    const old = S.cells[from], busy = [from]; delete S.cells[from];
    S.players.forEach(pl => pl.tokens.forEach(t => busy.push(t.pos)));   // it never appears right on top of a token
    const r = lair(S.cells, busy, TIDY.concat(TIGHT), G.rng);
    if (!r) { S.cells[from] = old; return; }
    S.cells[r.head] = { t: 'roam', to: r.to };
    G.ev.push({ e: 'roam', from: from, head: r.head, to: r.to });
  }

  function finish(G) {
    const S = G.S; let moves = false;
    if (S.again) { S.again = false; S.phase = 'roll'; S.die = 0; G.ev.push({ e: 'again', p: S.cur }); return; }
    for (;;) {
      S.cur = (S.cur + 1) % S.players.length;
      if (S.cur === S.first && ++S.rounds % ROAM_ROUNDS === 0) moves = true;
      const pl = S.players[S.cur];
      if (done(pl)) continue;
      if (!pl.skip) break;
      pl.skip = false; say(G, pl.name + ' misses a turn.');
    }
    begin(S);
    if (moves) roam(G);
    G.ev.push({ e: 'turn', p: S.cur });
  }

  /* ---------- computer player (also stands in for people who drop out) ---------- */
  function rate(S, p, i) {
    const t = S.players[p].tokens[i];
    if (t.pos === 0) return 12;
    const to = t.pos + S.die, c = S.cells[to];
    if (to >= GOAL) return 40;
    let v = t.pos / 25 + (t.stuck ? 8 : 0) - (isSafe(S, t.pos) ? 2 : 0);
    if (c) v += c.to ? c.to - to : { star: 7, safe: 5, boost: 3, curse: victims(S, p).length ? 15 : 0, sand: -6, hole: -16, bomb: -8, sword: t.sword ? 0 : 9, croc: t.sword ? 2 : -32 }[c.t];
    const end = c && c.to ? c.to : c && c.t === 'boost' ? to + 3 : to;
    if (S.opts.capture && !isSafe(S, end) && !(c && (c.t === 'hole' || (c.t === 'croc' && !t.sword)))) S.players.forEach((pl, pi) => { if (pi !== p) pl.tokens.forEach(o => { if (o.pos === end) v += 8 + end / 5; }); });
    return v;
  }
  function bot(S, p) {
    if (S.phase === 'curse') {
      const sum = k => S.players[k].tokens.reduce((s, t) => s + t.pos, 0);
      return { a: 'curse', p: victims(S, p).sort((a, b) => sum(b.p) - sum(a.p))[0].p };   // whoever is furthest ahead
    }
    if (S.phase !== 'move') return { a: 'roll' };
    return { a: 'move', t: movable(S, p, S.die).sort((a, b) => rate(S, p, b) - rate(S, p, a))[0] };
  }
  const API = { GOAL, TRIES, PATH, CELLS, create, act, bot, movable, victims, isSafe, random };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Engine = API;
})(typeof self !== 'undefined' ? self : globalThis);
