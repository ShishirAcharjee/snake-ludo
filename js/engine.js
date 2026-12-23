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

  const CELLS = {
    snake:   { name: 'Snake', rule: 'Slide down to its tail, unless you have a sword.' },
    roam:    { name: 'Moving Snake', rule: 'Slide down to its tail. It moves every ' + ROAM_ROUNDS + ' rounds.' },
    balloon: { name: 'Balloon Ride', rule: 'Fly up the dotted line to its end.' },
    croc:    { name: 'Crocodile', rule: 'Covers 3 cells. Bites and throws you far back, unless you have a sword.' },
    sword:   { name: 'Sword', rule: 'Collect them. Each one beats a crocodile or a snake once.' },
    curse:   { name: 'Curse', rule: 'Send a rival back ' + CURSE_BACK + ' cells.' },
    sand:    { name: 'Quicksand', rule: 'Stuck until you roll an odd number.' },
    hole:    { name: 'Black Hole', rule: 'Pulled back to a random cell behind you.' },
    star:    { name: 'Lucky Star', rule: 'Roll again.' },
    safe:    { name: 'Safe Zone', rule: 'Nobody can capture you here.' },
    boost:   { name: 'Speed Boost', rule: 'Zoom 3 cells forward.' },
    bomb:    { name: 'Bomb', rule: 'Boom! You miss your next turn.' }
  };

  // Cryptographic random numbers, so nobody can predict or influence a roll.
  const box = new Uint32Array(1);
  const random = () => root.crypto.getRandomValues(box)[0] / 4294967296;
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  /* ---------- board ---------- */
  // The same board every game. Dangers are spread out: at least 2 other cells between any two of them, and 3 beside a crocodile.
  // Snakes, balloons and the moving snake: from: to. Crocodiles: the middle one of their three cells.
  const LAYOUT = {
    snake: { 33: 14, 44: 19, 68: 36, 98: 61 },
    roam: { 17: 3 },   // where the moving snake starts
    balloon: { 5: 26, 30: 49, 42: 64, 51: 72, 76: 88 },
    croc: [56, 85],
    sword: [8, 13, 21, 35, 39, 45, 73],   // the last one is after the first crocodile
    sand: [10, 65, 90],
    bomb: [29, 50, 74],
    hole: [62, 71],
    curse: [CURSE],
    star: [18, 48, 67, 96],
    boost: [9, 34, 63, 89],
    safe: [22, 43, 60, 80]
  };
  function makeBoard() {
    const cells = {};
    for (const t in LAYOUT) {
      if (!Array.isArray(LAYOUT[t])) for (const n in LAYOUT[t]) cells[n] = { t: t, to: LAYOUT[t][n] };
      else LAYOUT[t].forEach(n => { if (t !== 'croc') cells[n] = { t: t }; else for (let k = n - 1; k <= n + 1; k++) cells[k] = { t: t, at: n }; });
    }
    return cells;
  }
  const DANGER = { snake: 1, roam: 1, croc: 1, sand: 1, bomb: 1, hole: 1 };
  // Is n far enough from every other danger, so that they never line up?
  function clearOf(cells, n) {
    for (let k = -3; k <= 3; k++) { const c = k && cells[n + k]; if (c && DANGER[c.t] && (Math.abs(k) < 3 || c.t === 'croc')) return false; }
    return true;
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

  // Every cell the moving snake's head could go to, each with its best tails: tidy ones, or tighter ones if it is crowded there.
  const FITS = [[.95, true], [.7, true], [.55, true], [.6, false], [.45, false]];
  let known = '', found = [];   // the rest of the board does not change, so this is worked out once
  function lairs(cells, busy) {
    const key = JSON.stringify(cells);
    if (key !== known) { known = key; found = search(cells); }
    return found.filter(r => busy.indexOf(r.head) < 0);
  }
  function search(cells) {
    const no = { 1: 1, 2: 1, 100: 1 }, lines = [], found = [];
    for (const k in cells) { const o = cells[k], n = +k; no[n] = 1; if (o.to) { no[o.to] = 1; lines.push(points(n, o.to)); } if (o.t === 'boost') no[n + 3] = 1; }
    for (let a = 15; a <= 98; a++) {
      if (no[a] || !clearOf(cells, a)) continue;
      const tails = [];
      for (let b = Math.max(3, a - 40); b <= a - 8; b++) if (!cells[b] && PATH[a].y !== PATH[b].y && dist(a, b) <= 5) tails.push(b);
      for (const [gap, clean] of FITS) {
        const ok = tails.filter(b => apart(lines, points(a, b), gap) && !(clean && covered(a, b).some(n => cells[n])));
        if (ok.length) { found.push({ head: a, tails: ok }); break; }
      }
    }
    return found;
  }

  /* ---------- game ---------- */
  function create(players, opts, rng) {
    rng = rng || random;
    const S = {
      opts: { tokens: opts.tokens, capture: !!opts.capture }, cells: makeBoard(),
      players: players.map(p => ({ name: p.name, look: p.look, skip: false, swords: 0, tokens: Array.from({ length: opts.tokens }, () => ({ pos: 0, stuck: false })) })),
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
    if (m.every(i => me.tokens[i].pos === me.tokens[m[0]].pos && me.tokens[i].stuck === me.tokens[m[0]].stuck)) return move(G, m[0]);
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
      // A sword is used up by itself on a crocodile or an ordinary snake. The moving snake is too quick for it.
      if ((c.t === 'snake' || c.t === 'croc') && me.swords) { me.swords--; G.ev.push({ e: 'fight', p: p, t: i, foe: c.t, win: true, left: me.swords }); }
      else if (c.t === 'snake' || c.t === 'roam') { card(c.t, 'Down to ' + c.to + '!'); fly(c.to, 'slide'); }
      else if (c.t === 'balloon') { card('balloon', 'Up to ' + c.to + '!'); fly(c.to, 'float'); }
      else if (c.t === 'boost') { card('boost', '3 cells forward!'); fly(t.pos + 3, 'dash'); }
      else if (c.t === 'hole') {
        // Always lands on a plain cell, 5 to 30 back, so nothing chains.
        const to = behind(G, t.pos, 5, 30);
        card('hole', 'Pulled back to ' + to + '!'); fly(to, 'warp');
      } else if (c.t === 'star') { S.again = true; card('star', 'Roll again!'); }
      else if (c.t === 'sand') { t.stuck = true; card('sand', 'Roll an odd number to get out.'); G.ev.push({ e: 'stick', p: p, t: i }); }
      else if (c.t === 'sword') { me.swords++; G.ev.push({ e: 'arm', p: p, n: me.swords }); card('sword', me.swords > 1 ? 'That makes ' + me.swords + ' swords.' : 'Ready for a fight!'); }
      else if (c.t === 'croc') {
        const to = behind(G, t.pos, 25, 40); G.ev.push({ e: 'fight', p: p, t: i, foe: 'croc', win: false, to: to }); fly(to, 'throw');
      }
      else if (c.t === 'bomb') { me.skip = true; card('bomb', me.name + ' misses the next turn!'); }
    }
    if (S.opts.capture && !isSafe(S, t.pos)) S.players.forEach((pl, pi) => {
      if (pi !== p) pl.tokens.forEach((o, oi) => {
        if (o.pos !== t.pos) return;
        o.pos = 0; o.stuck = false;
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
    const all = lairs(S.cells, busy);
    if (!all.length) { S.cells[from] = old; return; }
    const r = pick(G.rng, all), to = pick(G.rng, r.tails);
    S.cells[r.head] = { t: 'roam', to: to };
    G.ev.push({ e: 'roam', from: from, head: r.head, to: to });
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
    const t = S.players[p].tokens[i], armed = S.players[p].swords;
    if (t.pos === 0) return 12;
    const to = t.pos + S.die, c = S.cells[to];
    if (to >= GOAL) return 40;
    let v = t.pos / 25 + (t.stuck ? 8 : 0) - (isSafe(S, t.pos) ? 2 : 0);
    const beats = armed && c && (c.t === 'snake' || c.t === 'croc');
    if (beats) v -= 3; else if (c) v += c.to ? c.to - to : { star: 7, safe: 5, boost: 3, curse: victims(S, p).length ? 15 : 0, sand: -6, hole: -16, bomb: -8, sword: armed > 2 ? 3 : 9, croc: -32 }[c.t];
    const end = c && c.to && !beats ? c.to : c && c.t === 'boost' ? to + 3 : to;
    if (S.opts.capture && !isSafe(S, end) && !(c && (c.t === 'hole' || (c.t === 'croc' && !beats)))) S.players.forEach((pl, pi) => { if (pi !== p) pl.tokens.forEach(o => { if (o.pos === end) v += 8 + end / 5; }); });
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
  const API = { GOAL, TRIES, PATH, CELLS, create, act, bot, movable, victims, clearOf, DANGER, isSafe, random };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Engine = API;
})(typeof self !== 'undefined' ? self : globalThis);
