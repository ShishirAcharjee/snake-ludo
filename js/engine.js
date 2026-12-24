/* Snake Ludo – rules engine. Pure logic: no DOM, no network.
   The host's browser runs this; everyone else receives the results. */
(function (root) {
  'use strict';

  const GOAL = 100;
  const CURSE_BACK = 20;   // how far the curse sends a rival back
  const ROAM_ROUNDS = 3;   // the moving snake moves after this many rounds
  const SIXES = 3;   // this many 6s in a row take you back to where you were before the first of them
  const GUARD = 2;   // rolls a lucky bird protects you for
  const TRIES = 2;   // rolls you get per turn while your token is not out

  // Cell 1 is bottom-left; rows run back and forth up to 100 at top-left.
  const PATH = [null];
  for (let n = 1; n <= GOAL; n++) {
    const row = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    PATH.push({ x: row % 2 ? 9 - i : i, y: 9 - row });
  }
  const dist = (a, b) => Math.hypot(PATH[a].x - PATH[b].x, PATH[a].y - PATH[b].y);

  // Cryptographic random numbers, so nobody can predict or influence a roll.
  const box = new Uint32Array(1);
  const random = () => root.crypto.getRandomValues(box)[0] / 4294967296;
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  /* ---------- board ---------- */
  // One fixed board per environment, except in space. All of them have the same number of each cell and are equally hard. Dangers are spread out: at least 2 other cells between any two of them, and 3 beside a crocodile.
  // Snakes, balloons and the moving snake: from: to. Crocodiles: the middle one of their three cells.
  const LAYOUTS = {};
  LAYOUTS.classic = {
    snake: { 33: 14, 44: 19, 68: 36, 98: 61 },
    roam: { 17: 3 },   // where the moving snake starts
    balloon: { 5: 26, 30: 49, 42: 64, 51: 72, 76: 88 },
    croc: [56, 85],
    sword: [8, 13, 21, 35, 39, 45, 73],   // the last one is after the first crocodile
    sand: [10, 65, 90],
    bomb: [29, 50, 74],
    hole: [62, 71],
    curse: [40],
    star: [18, 48, 67, 96],
    boost: [9, 34, 63, 89]
  };
  LAYOUTS.amazon = {
    snake: { 32: 15, 42: 21, 73: 54, 96: 76 },
    roam: { 20: 4 },
    balloon: { 11: 30, 24: 35, 48: 69, 60: 81, 71: 91 },
    croc: [58, 88],
    sword: [7, 16, 26, 34, 43, 55, 75],
    sand: [10, 66, 78],
    bomb: [23, 47, 83],
    hole: [63, 93],
    curse: [38],
    bird: [6, 25, 41, 70],   // a star that also protects you
    boost: [5, 46, 62, 92]
  };
  /* The alien planet starts with nothing but its rockets. Two kinds of aliens take turns: one round of peace, then
     a crew stays for as many rounds as DROPS has numbers, and drops that many more traps in each of them. Then the
     traps are cleared for the next peace. */
  LAYOUTS.space = { rocket: { 7: 25, 22: 38, 41: 59, 55: 67, 74: 86 } };
  const CREWS = { glorp: ['slime', 'egg', 'worm'], zyrax: ['laser', 'swap', 'nova'] };
  const DROPS = [4, 3, 4, 3, 4, 3], VISIT = DROPS.length, AIMED = 3;   // AIMED: how many of a round's traps land just ahead of somebody
  const NOVA = 6, NOVA_BACK = 10;          // how far a plasma bomb reaches, and how far it throws
  // Who is there in this round: null in peace, or { crew, n } with n counting from 1 to VISIT.
  function visitIn(round) {
    const names = Object.keys(CREWS), n = round % (VISIT + 1);
    return n ? { crew: names[Math.floor(round / (VISIT + 1)) % names.length], n: n } : null;
  }
  function makeBoard(env) {
    const cells = {}, LAYOUT = LAYOUTS[env];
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
    const env = Object.keys(LAYOUTS).indexOf(opts.env) >= 0 ? opts.env : 'classic';
    const S = {
      opts: { env: env }, cells: makeBoard(env),
      players: players.map(p => ({ name: p.name, look: p.look, skip: false, swords: 0, token: { pos: 0, stuck: false, guard: 0, fx: null } })),
      cur: int(rng, 0, players.length - 1), turn: 0, phase: 'roll', die: 0, tries: 0, sixes: 0, before: null, again: false, ranks: [], rounds: 0, visit: null
    };
    S.first = S.cur;   // a round is over each time the turn comes back to this player
    begin(S);
    return S;
  }
  function begin(S) { S.turn++; S.phase = 'roll'; S.die = 0; S.tries = S.sixes = 0; S.before = null; S.again = false; }

  const done = pl => pl.token.pos === GOAL;
  // Slime halves the next roll, rounded up; a baby alien turns it backwards.
  const stepOf = (t, d) => (t.fx === 'slime' ? Math.ceil(d / 2) : t.fx === 'egg' ? -d : d);
  // Reaching 100 takes an exact roll; anything higher is not a move.
  const canMove = (t, d) => (t.pos === 0 ? d === 6 : t.pos < GOAL && t.pos + stepOf(t, d) <= GOAL && (!t.stuck || d % 2 === 1));

  // Returns a list of events for the screens to play, or null if the action is not allowed.
  function act(S, p, a, rng) {
    if (!a || S.phase === 'over' || p !== S.cur) return null;
    const G = { S: S, rng: rng || random, ev: [] };
    if (a.a === 'roll' && S.phase === 'roll') roll(G);
    else if (a.a === 'curse' && S.phase === 'curse' && victims(S, p).some(v => v.p === a.p)) { curse(G, a.p); finish(G); }
    else return null;
    return G.ev;
  }
  const say = (G, text) => G.ev.push({ e: 'say', p: G.S.cur, text: text });

  function roll(G) {
    const S = G.S, p = S.cur, t = S.players[p].token, d = S.die = int(G.rng, 1, 6);
    const ok = canMove(t, d), slow = t.fx === 'slime'; G.step = stepOf(t, d);
    G.ev.push({ e: 'roll', p: p, d: d, step: G.step });
    if (t.fx) { t.fx = null; G.ev.push({ e: 'fx', p: p, fx: null }); }   // it lasts for one roll
    G.safe = t.guard > 0;
    S.again = d === 6;
    S.sixes = S.again ? S.sixes + 1 : 0;
    if (S.sixes === 1) S.before = { pos: t.pos, stuck: t.stuck };
    if (S.sixes === SIXES) {
      t.pos = S.before.pos; t.stuck = S.before.stuck; S.again = false;
      G.ev.push({ e: 'sixes', p: p, to: t.pos, stuck: t.stuck });
      return finish(G);
    }
    if (ok) return move(G);
    if (t.pos === 0 && ++S.tries < TRIES) { G.ev.push({ e: 'again', p: p }); return; }   // still in the roll phase: try again
    const need = GOAL - t.pos;
    say(G, t.pos === 0 ? 'No 6 this time.' : t.stuck && d % 2 === 0 ? 'Stuck! An odd number gets you out.' : slow ? 'Still too high!' : 'Too high! ' + need + (need > 1 ? ' or less' : '') + ' needed.');
    finish(G);
  }

  // A random plain cell between min and max steps back.
  function behind(G, pos, min, max) {
    const o = []; for (let n = Math.max(1, pos - max); n <= pos - min; n++) if (!G.S.cells[n]) o.push(n);
    return o.length ? pick(G.rng, o) : 1;
  }

  // Who can be cursed: every rival on the board, unless a lucky bird protects them.
  function victims(S, p) {
    const o = [];
    S.players.forEach((pl, k) => { const n = pl.token.pos; if (k !== p && n > 1 && n < GOAL && !pl.token.guard) o.push({ p: k, from: n, to: Math.max(1, n - CURSE_BACK) }); });
    return o;
  }
  // The cell a cursed token lands on has no effect.
  function curse(G, k) {
    const v = victims(G.S, G.S.cur).find(x => x.p === k), t = G.S.players[k].token;
    t.pos = v.to; t.stuck = false;
    G.ev.push({ e: 'curse', p: k, by: G.S.cur, from: v.from, to: v.to });
  }

  function move(G) {
    const S = G.S, p = S.cur, me = S.players[p], t = me.token;
    const card = (type, text) => G.ev.push({ e: 'card', type: type, p: p, text: text });
    const fly = (to, how) => { t.pos = to; G.ev.push({ e: 'fly', p: p, to: to, how: how }); };
    if (t.pos === 0) {
      t.pos = 1; G.ev.push({ e: 'out', p: p });
      return finish(G);
    }
    if (t.stuck) { t.stuck = false; G.ev.push({ e: 'free', p: p, text: me.name + ' is free!' }); }
    const from = t.pos;
    t.pos = Math.max(1, from + G.step);
    G.ev.push({ e: 'walk', p: p, from: from, to: t.pos });
    if (t.pos === GOAL) {
      S.ranks.push(p); S.again = false;
      G.ev.push({ e: 'finish', p: p, place: S.ranks.length });
      const left = S.players.map((x, k) => k).filter(k => !done(S.players[k]));
      // Everyone else plays on; the game ends when only one player is still out there.
      if (left.length === 1) { S.ranks.push(left[0]); S.phase = 'over'; G.ev.push({ e: 'over' }); return; }
      return finish(G);
    }
    const c = S.cells[t.pos];
    if (c) {
      const guard = n => { t.guard = n; G.safe = false; G.ev.push({ e: 'guard', p: p, n: n }); };
      if (c.t === 'bomb' && G.safe) guard(0);   // the one danger that gets through, and it ends the protection
      // A snake does nothing to someone who got there with a 6: they still have another roll.
      if ((c.t === 'snake' || c.t === 'roam') && S.die === 6) G.ev.push({ e: 'dodge', p: p, type: c.t });
      else if (G.safe && DANGER[c.t]) G.ev.push({ e: 'saved', p: p, type: c.t });
      // A sword is used up by itself on a crocodile or an ordinary snake. The moving snake is too quick for it.
      else if ((c.t === 'snake' || c.t === 'croc') && me.swords) { me.swords--; G.ev.push({ e: 'fight', p: p, foe: c.t, win: true, left: me.swords }); }
      else if (c.t === 'snake' || c.t === 'roam') { card(c.t, 'Down to ' + c.to + '!'); fly(c.to, 'slide'); }
      else if (c.t === 'balloon') { card('balloon', 'Up to ' + c.to + '!'); fly(c.to, 'float'); }
      else if (c.t === 'rocket') { card('rocket', 'Lift-off to ' + c.to + '!'); fly(c.to, 'rocket'); }
      else if (c.t === 'boost') { card('boost', '3 cells forward!'); fly(t.pos + 3, 'dash'); }
      else if (c.t === 'hole') {
        // Always lands on a plain cell, 5 to 30 back, so nothing chains.
        const to = behind(G, t.pos, 5, 30);
        card('hole', 'Pulled back to ' + to + '!'); fly(to, 'warp');
      } else if (c.t === 'star') { S.again = true; card('star', 'Roll again!'); }
      else if (c.t === 'bird') { S.again = true; guard(GUARD); card('bird', 'Roll again, protected for ' + GUARD + ' rolls!'); }
      else if (c.t === 'sand') { t.stuck = true; card('sand', 'Roll an odd number to get out.'); G.ev.push({ e: 'stick', p: p }); }
      else if (c.t === 'sword') { me.swords++; G.ev.push({ e: 'arm', p: p, n: me.swords }); card('sword', me.swords > 1 ? 'That makes ' + me.swords + '.' : 'Ready for a fight!'); }
      else if (c.t === 'croc') {
        const to = behind(G, t.pos, 25, 40); G.ev.push({ e: 'fight', p: p, foe: 'croc', win: false, to: to }); fly(to, 'throw');
      }
      else if (c.t === 'slime' || c.t === 'egg') {
        t.fx = c.t; card(c.t, c.t === 'slime' ? 'The next roll counts half.' : 'The next roll goes backwards.'); G.ev.push({ e: 'fx', p: p, fx: t.fx });
      } else if (c.t === 'worm') {
        const to = behind(G, t.pos, 10, 28); card('worm', 'Swallowed, and spat out on ' + to + '!'); fly(to, 'worm');
      } else if (c.t === 'laser') { me.skip = true; card('laser', me.name + ' misses the next turn!'); G.ev.push({ e: 'zap', p: p, at: t.pos }); }
      else if (c.t === 'swap') {
        const o = S.players.map((x, k) => k).filter(k => k !== p && S.players[k].token.pos > 0 && !done(S.players[k]));
        if (!o.length) card('swap', 'Nobody to swap with.');
        else {
          const q = pick(G.rng, o), other = S.players[q].token, a = t.pos, b = other.pos; t.pos = b; other.pos = a;
          card('swap', me.name + ' and ' + S.players[q].name + ' swap places!'); G.ev.push({ e: 'swap', p: p, q: q, a: a, b: b });
        }
      } else if (c.t === 'nova') {
        const mid = t.pos, hits = []; card('nova', 'Everyone nearby is blown ' + NOVA_BACK + ' cells back!');
        S.players.forEach((x, k) => {
          const y = x.token, was = y.pos; if (was < 2 || was === GOAL || Math.abs(was - mid) > NOVA) return;
          // Nobody is blown onto another trap.
          let to = Math.max(1, was - NOVA_BACK); while (S.cells[to]) to--;
          y.pos = to; hits.push({ p: k, from: was, to: y.pos });
        });
        G.ev.push({ e: 'blast', p: p, at: mid, hits: hits });
      }
      else if (c.t === 'bomb') { me.skip = true; card('bomb', me.name + ' misses the next turn!'); }
    }
    if (c && c.t === 'curse') {
      const v = victims(S, p);
      if (v.length > 1) { card('curse', 'Choose who to curse.'); spend(G); S.phase = 'curse'; return; }
      if (v.length) curse(G, v[0].p); else card('curse', 'Nobody to curse yet.');
    }
    finish(G);
  }

  function roam(G) {
    const S = G.S, from = Object.keys(S.cells).map(Number).find(n => S.cells[n].t === 'roam');
    if (!from) return;
    const old = S.cells[from], busy = [from]; delete S.cells[from];
    S.players.forEach(pl => busy.push(pl.token.pos));   // it never appears right on top of a token
    const all = lairs(S.cells, busy);
    if (!all.length) { S.cells[from] = old; return; }
    const r = pick(G.rng, all), to = pick(G.rng, r.tails);
    S.cells[r.head] = { t: 'roam', to: to };
    G.ev.push({ e: 'roam', from: from, head: r.head, to: to });
  }

  // A new round in space: a crew arrives, drops more traps, or leaves.
  function invade(G, round) {
    const S = G.S, was = S.visit, now = S.visit = visitIn(round);
    if (!now) { S.cells = makeBoard('space'); G.ev.push({ e: 'peace', crew: was && was.crew }); return; }
    const kinds = CREWS[now.crew], add = [], ends = Object.values(LAYOUTS.space.rocket), here = S.players.map(x => x.token.pos), out = here.filter(n => n > 0 && n < GOAL);
    // Never on a cell with a token, never where a rocket starts or lands, and never side by side: at least half of the rolls from any cell are free of traps.
    const trap = n => !!S.cells[n] && S.cells[n].t !== 'rocket';
    const free = (n, t) => n > (t === 'worm' ? 8 : 2) && n < GOAL - 1 && !S.cells[n] && !trap(n - 1) && !trap(n + 1) && here.indexOf(n) < 0 && ends.indexOf(n) < 0;
    const before = DROPS.slice(0, now.n - 1).reduce((a, b) => a + b, 0);
    for (let i = 0; i < DROPS[now.n - 1]; i++) {
      const t = kinds[(before + i) % kinds.length];
      const spots = (from, to) => { const o = []; for (let n = from; n <= Math.min(GOAL, to); n++) if (free(n, t)) o.push(n); return o; };
      const base = i < AIMED && out.length ? pick(G.rng, out) : 0, near = base ? spots(base + 1, base + 9) : [], o = near.length ? near : spots(1, GOAL);
      if (!o.length) continue;
      const n = pick(G.rng, o); S.cells[n] = { t: t }; add.push({ n: n, t: t });
    }
    G.ev.push({ e: 'wave', crew: now.crew, n: now.n, add: add });
  }
  // Each roll uses up one of the protected ones.
  function spend(G) {
    const p = G.S.cur, t = G.S.players[p].token; if (!G.safe) return;
    G.safe = false; G.ev.push({ e: 'guard', p: p, n: --t.guard });
  }
  function finish(G) {
    spend(G);
    const S = G.S, space = S.opts.env === 'space', news = []; let moves = false;
    if (S.again) { S.again = false; S.phase = 'roll'; S.die = 0; G.ev.push({ e: 'again', p: S.cur }); return; }
    for (;;) {
      S.cur = (S.cur + 1) % S.players.length;
      if (S.cur === S.first) { if (++S.rounds % ROAM_ROUNDS === 0) moves = true; news.push(S.rounds); }
      const pl = S.players[S.cur];
      if (done(pl)) continue;
      if (!pl.skip) break;
      pl.skip = false; say(G, pl.name + ' misses a turn.');
    }
    begin(S);
    if (space) news.forEach(r => invade(G, r)); else if (moves) roam(G);
    G.ev.push({ e: 'turn', p: S.cur });
  }

  /* ---------- computer player (also stands in for people who drop out) ---------- */
  function bot(S, p) {
    if (S.phase === 'curse') return { a: 'curse', p: victims(S, p).sort((a, b) => b.from - a.from)[0].p };   // whoever is furthest ahead
    return { a: 'roll' };
  }
  const API = { GOAL, TRIES, PATH, LAYOUTS, CREWS, VISIT, DROPS, NOVA, NOVA_BACK, visitIn, create, act, bot, victims, clearOf, DANGER, random };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Engine = API;
})(typeof self !== 'undefined' ? self : globalThis);
