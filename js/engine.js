/* Snake Ludo – rules engine. Pure logic: no DOM, no network.
   The host's browser runs this; everyone else receives the results. */
(function (root) {
  'use strict';

  const SIZE = 10;
  const LAST = 96;          // last cell on the track
  const GOAL = 97;          // the palace in the middle
  const HAND = 4;           // most cards a player can hold
  const BOMB_FUSE = 2;

  /* ---------- the coiled track ---------- */
  // Cell 1 is bottom-left; the track winds inwards to the 2x2 palace.
  const PATH = (function () {
    const out = [null], seen = {};
    let x = 0, y = SIZE - 1, d = 0;
    const D = [[1, 0], [0, -1], [-1, 0], [0, 1]];
    const free = (a, b) => a >= 0 && b >= 0 && a < SIZE && b < SIZE && !seen[a + ',' + b];
    while (out.length <= LAST) {
      seen[x + ',' + y] = 1;
      out.push({ x: x, y: y, d: d });
      if (!free(x + D[d][0], y + D[d][1])) d = (d + 1) % 4;
      out[out.length - 1].d = d;
      x += D[d][0]; y += D[d][1];
    }
    out.push({ x: 4.5, y: 4.5, d: 0 });
    return out;
  })();
  // Would a straight line between two cells run over the palace?
  const crossesPalace = (a, b) => {
    for (let i = 0; i <= 20; i++) {
      const x = PATH[a].x + (PATH[b].x - PATH[a].x) * i / 20, y = PATH[a].y + (PATH[b].y - PATH[a].y) * i / 20;
      if (x > 3.4 && x < 5.6 && y > 3.4 && y < 5.6) return true;
    }
    return false;
  };
  const ring = n => (n <= 36 ? 0 : n <= 64 ? 1 : n <= 84 ? 2 : n <= LAST ? 3 : 4);
  const dist = (a, b) => Math.hypot(PATH[a].x - PATH[b].x, PATH[a].y - PATH[b].y);

  /* ---------- what each cell does ---------- */
  // k: help | hurt | wild   n: how many on a [calm, wild] board
  const CELLS = {
    snake:    { k: 'hurt', n: [5, 6], name: 'Snake', rule: 'Slide from the head all the way down to the tail.' },
    balloon:  { k: 'help', n: [5, 5], name: 'Balloon Lift', rule: 'Float up the dotted line to a cell further along.' },
    treasure: { k: 'help', n: [4, 4], name: 'Treasure Chest', rule: 'A random reward: a card, extra steps, another roll or a shield.' },
    ice:      { k: 'hurt', n: [2, 2], name: 'Frozen Lake', rule: 'This token is frozen for your next turn.' },
    jail:     { k: 'hurt', n: [2, 2], name: 'Jail', rule: 'Locked up. Only an exact roll of 1 gets this token out.' },
    portal:   { k: 'wild', n: [3, 3], name: 'Magic Portal', rule: 'Teleport to one of the other portals, chosen at random.' },
    croc:     { k: 'hurt', n: [1, 2], name: 'Crocodile Swamp', rule: 'Dragged back 6 cells.' },
    tornado:  { k: 'wild', n: [1, 1], name: 'Tornado', rule: 'Every token on the board is blown up to 4 cells either way.' },
    rocket:   { k: 'help', n: [1, 1], name: 'Rocket Launch', rule: 'Blast forward 18 cells. One launch in five misfires: back 8.' },
    ship:     { k: 'help', n: [0, 1], name: 'Pirate Ship', rule: 'Sail to the island. You find treasure there, or get stranded for a turn.' },
    skate:    { k: 'help', n: [1, 2], name: 'Skateboard', rule: 'Roll on another 5 to 8 cells.' },
    sand:     { k: 'hurt', n: [1, 1], name: 'Quicksand', rule: 'Stuck. Only an even roll pulls this token free.' },
    volcano:  { k: 'hurt', n: [0, 1], name: 'Volcano', rule: 'The eruption throws you back 10 cells.' },
    ghost:    { k: 'hurt', n: [1, 1], name: 'Haunted Forest', rule: 'A ghost follows you: your whole next turn is skipped.' },
    wand:     { k: 'help', n: [0, 1], name: 'Magic Wand', rule: 'Collect a Magic Wand card.' },
    bomb:     { k: 'hurt', n: [0, 1], name: 'Time Bomb', rule: 'Goes off after 2 of your turns: back 12. Land on a rival to get rid of it.' },
    crown:    { k: 'help', n: [1, 1], name: 'Royal Crown', rule: 'This token gets a shield against the next bad thing.' },
    hole:     { k: 'wild', n: [0, 1], name: 'Black Hole', rule: 'Spat out on a random cell far from here.' },
    clock:    { k: 'wild', n: [0, 1], name: 'Time Machine', rule: 'Go back to wherever this token was 3 turns ago.' },
    mirror:   { k: 'wild', n: [0, 1], name: 'Mirror', rule: 'Repeats the last special cell that hit another player.' },
    thief:    { k: 'help', n: [0, 1], name: 'Thief', rule: 'Steal a random card from the rival with the most cards.' },
    quake:    { k: 'wild', n: [0, 1], name: 'Earthquake', rule: 'All tokens within 8 cells are shuffled between their places.' },
    flag:     { k: 'help', n: [3, 3], name: 'Checkpoint', rule: 'Plant a flag. This token can never be sent back past it, and is safe from capture here.' },
    double:   { k: 'wild', n: [0, 1], name: 'Double Trouble', rule: 'The next special cell this token lands on happens twice.' },
    fog:      { k: 'wild', n: [1, 2], name: 'Hidden Cell', rule: 'Nobody knows what is under the fog until a token lands on it.' },
    swap:     { k: 'wild', n: [0, 1], name: 'Swap Gate', rule: 'Trade places with the rival token that is furthest ahead.' },
    reverse:  { k: 'hurt', n: [1, 1], name: 'Time Reversal', rule: 'Walk backwards by the number you just rolled.' },
    duel:     { k: 'wild', n: [1, 2], name: 'Duel', rule: 'Challenge a rival token. Both roll; the loser drops back 8.' },
    mystery:  { k: 'wild', n: [2, 2], name: 'Mystery', rule: 'Unknown fate: steps forward, steps back, another roll, a card, or jail.' }
  };
  const CARDS = {
    shield: { name: 'Shield', icon: 'shield', rule: 'Put a shield on one of your tokens. It blocks the next bad thing.' },
    wand:   { name: 'Magic Wand', icon: 'wand', rule: 'Swap one of your tokens with any token within 20 cells, traps and all.' },
    lucky:  { name: 'Lucky Dice', icon: 'lucky', rule: 'Roll two dice this time and keep the one you like.' },
    extra:  { name: 'Extra Roll', icon: 'extra', rule: 'Take one more roll this turn.' },
    warp:   { name: 'Teleport', icon: 'warp', rule: 'Send a token to the next portal ahead. Works from jail too.' }
  };
  const CARD_POOL = ['shield', 'shield', 'wand', 'lucky', 'lucky', 'extra', 'extra', 'warp'];
  const WAND_REACH = 20;

  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const steps = n => n + (n === 1 ? ' cell' : ' cells');

  /* ---------- board generator ---------- */
  function makeBoard(rng, wild) {
    for (let tries = 0; tries < 500; tries++) {
      const b = tryBoard(rng, wild ? 1 : 0);
      if (b) return b;
    }
    throw new Error('Could not build a board');
  }
  function tryBoard(rng, lvl) {
    const cells = {}, used = { 1: 1, 2: 1 }, secret = {};
    const spot = (lo, hi, ok) => {
      const c = [];
      for (let i = lo; i <= hi; i++) if (!used[i] && (!ok || ok(i))) c.push(i);
      return c.length ? pick(rng, c) : 0;
    };
    const lines = [];   // keeps snakes and balloon ropes from lying on each other
    const mid = (a, b) => ({ x: (PATH[a].x + PATH[b].x) / 2, y: (PATH[a].y + PATH[b].y) / 2 });
    const clear = m => lines.every(l => Math.hypot(l.x - m.x, l.y - m.y) > 1.6);
    const put = (n, o) => { cells[n] = o; used[n] = 1; };

    // checkpoints
    for (const [lo, hi] of [[27, 34], [54, 62], [75, 82]]) put(spot(lo, hi), { t: 'flag' });
    // snakes: one always waits near the palace
    const heads = [[88, 95], [68, 86], [50, 72], [38, 60], [22, 40], [70, 94]];
    for (let i = 0; i < CELLS.snake.n[lvl]; i++) {
      let done = false;
      for (let k = 0; k < 40 && !done; k++) {
        const h = spot(heads[i][0], heads[i][1]);
        if (!h) return null;
        const t = spot(3, h - 9, n => h - n <= 34 && dist(h, n) >= 1.9 && dist(h, n) <= 4.6);
        if (!t || crossesPalace(h, t) || !clear(mid(h, t))) continue;
        put(h, { t: 'snake', to: t }); used[t] = 1; lines.push(mid(h, t)); done = true;
      }
      if (!done) return null;
    }
    // balloons
    const lifts = [[4, 14], [12, 28], [28, 46], [42, 62], [58, 76]];
    for (let i = 0; i < CELLS.balloon.n[lvl]; i++) {
      let done = false;
      for (let k = 0; k < 40 && !done; k++) {
        const a = spot(lifts[i][0], lifts[i][1]);
        if (!a) return null;
        const t = spot(a + 9, Math.min(92, a + 32), n => dist(a, n) >= 1 && dist(a, n) <= 4.3);
        if (!t || crossesPalace(a, t) || !clear(mid(a, t))) continue;
        put(a, { t: 'balloon', to: t }); used[t] = 1; lines.push(mid(a, t)); done = true;
      }
      if (!done) return null;
    }
    for (const [lo, hi] of [[8, 26], [38, 56], [64, 82]]) {
      const n = spot(lo, hi); if (!n) return null; put(n, { t: 'portal' });
    }
    if (CELLS.ship.n[lvl]) {
      const s = spot(12, 44); if (!s) return null;
      used[s] = 1;
      const isle = spot(s + 10, s + 24, n => dist(s, n) >= 1.5 && dist(s, n) <= 4.8 && !crossesPalace(s, n)); if (!isle) return null;
      put(s, { t: 'ship', to: isle }); put(isle, { t: 'island' });
    }
    const placed = { snake: 1, balloon: 1, flag: 1, portal: 1, ship: 1 };
    const range = { rocket: [6, 70], swap: [6, 60], hole: [20, 90], volcano: [34, 94], jail: [10, 94], wand: [5, 70], double: [5, 75], thief: [12, 90] };
    for (const t in CELLS) {
      if (placed[t]) continue;
      for (let i = 0; i < CELLS[t].n[lvl]; i++) {
        const r = range[t] || [4, 95];
        const n = spot(r[0], r[1], c => !(cells[c - 1] && cells[c - 1].t === t) && !(cells[c + 1] && cells[c + 1].t === t));
        if (!n) return null;
        put(n, { t: t });
        if (t === 'fog') secret[n] = pick(rng, ['treasure', 'crown', 'skate', 'rocket', 'jail', 'ice', 'volcano', 'croc']);
      }
    }
    return { cells: cells, secret: secret };
  }

  /* ---------- game setup ---------- */
  // players: [{name}]   opts: {tokens: 1-4, wild: bool}
  function create(players, opts, rng) {
    rng = rng || Math.random;
    const b = makeBoard(rng, opts.wild);
    const S = {
      opts: { tokens: opts.tokens, wild: !!opts.wild },
      cells: b.cells, secret: b.secret,
      players: players.map(p => ({
        name: p.name, look: p.look, skip: 0, cards: [pick(rng, ['shield', 'lucky', 'extra'])],
        tokens: Array.from({ length: opts.tokens }, () => ({ pos: 0, trap: null, shield: false, flag: 0, bomb: 0, bombAt: 0, dbl: false, hist: [] }))
      })),
      cur: int(rng, 0, players.length - 1), turn: 0, phase: 'roll',
      dice: [], die: 0, sixes: 0, extra: 0, lucky: false, lastFx: null, duelist: -1, winner: -1
    };
    // Everyone starts with one token already out, so nobody sits waiting for a 6.
    S.players.forEach(p => { p.tokens[0].pos = 1; });
    begin(S);
    return S;
  }
  function begin(S) {
    S.turn++; S.phase = 'roll'; S.sixes = 0; S.extra = 0; S.lucky = false; S.dice = []; S.die = 0; S.duelist = -1;
    S.players[S.cur].tokens.forEach(t => { t.hist.push(t.pos); if (t.hist.length > 4) t.hist.shift(); });
  }
  const onBoard = t => t.pos >= 1 && t.pos <= LAST;
  function canMove(t, d) {
    if (t.pos >= GOAL) return false;
    if (t.pos === 0) return d === 6 || d === 1;
    if (!t.trap) return true;
    if (t.trap.k === 'jail') return d === 1;
    if (t.trap.k === 'sand') return d % 2 === 0;
    return false;
  }
  const movable = (S, p, d) => S.players[p].tokens.map((t, i) => (canMove(t, d) ? i : -1)).filter(i => i >= 0);
  const isSafe = (S, pos) => pos === 1 || (S.cells[pos] && S.cells[pos].t === 'flag');
  function nextPortal(S, pos) {
    for (let i = pos + 1; i <= LAST; i++) if (S.cells[i] && S.cells[i].t === 'portal') return i;
    return 0;
  }
  function wandTargets(S, p, t) {
    const me = S.players[p].tokens[t], out = [];
    if (!me || !onBoard(me)) return out;
    S.players.forEach((pl, pi) => pl.tokens.forEach((o, ti) => {
      if (!(pi === p && ti === t) && onBoard(o) && o.pos !== me.pos && Math.abs(o.pos - me.pos) <= WAND_REACH) out.push([pi, ti]);
    }));
    return out;
  }
  const rivals = (S, p) => {
    const out = [];
    S.players.forEach((pl, pi) => { if (pi !== p) pl.tokens.forEach((o, ti) => { if (onBoard(o)) out.push([pi, ti]); }); });
    return out;
  };
  // Which tokens a card can be played on; null = the card needs no token.
  function cardTokens(S, p, card) {
    if (card === 'lucky' || card === 'extra') return null;
    return S.players[p].tokens.map((t, i) => i).filter(i => {
      const t = S.players[p].tokens[i];
      if (!onBoard(t)) return false;
      if (card === 'shield') return !t.shield;
      if (card === 'warp') return !!nextPortal(S, t.pos);
      if (card === 'wand') return wandTargets(S, p, i).length > 0;
      return false;
    });
  }

  /* ---------- actions ---------- */
  // Returns a list of events for the screens to play, or null if not allowed.
  function act(S, p, a, rng) {
    rng = rng || Math.random;
    if (!a || S.phase === 'over' || p !== S.cur) return null;
    const G = { S: S, rng: rng, ev: [] }, me = S.players[p];
    if (a.a === 'roll' && S.phase === 'roll') {
      if (S.lucky) {
        S.lucky = false;
        S.dice = [int(rng, 1, 6), int(rng, 1, 6)];
        G.ev.push({ e: 'roll', p: p, d: S.dice.slice() });
        S.phase = 'lucky';
      } else {
        const d = int(rng, 1, 6);
        S.dice = [d];
        G.ev.push({ e: 'roll', p: p, d: [d] });
        useDie(G, d);
      }
    } else if (a.a === 'keep' && S.phase === 'lucky') {
      const d = S.dice[a.i === 1 ? 1 : 0];
      S.dice = [d];
      G.ev.push({ e: 'keep', p: p, d: [d] });
      useDie(G, d);
    } else if (a.a === 'move' && S.phase === 'move') {
      if (movable(S, p, S.die).indexOf(a.t) < 0) return null;
      moveToken(G, a.t);
    } else if (a.a === 'card' && S.phase === 'roll') {
      const at = me.cards.indexOf(a.c);
      if (at < 0 || !playCard(G, a, at)) return null;
    } else if (a.a === 'duel' && S.phase === 'duel') {
      if (!rivals(S, p).some(r => r[0] === a.p && r[1] === a.t)) return null;
      duel(G, a.p, a.t);
    } else return null;
    return G.ev;
  }

  function useDie(G, d) {
    const S = G.S, p = S.cur, me = S.players[p];
    S.die = d;
    if (d === 6) {
      if (++S.sixes === 3) {
        say(G, me.name + ' rolled a third six in a row. Turn over!');
        return endTurn(G);
      }
      S.extra++;
    }
    const m = movable(S, p, d);
    if (!m.length) {
      const out = me.tokens.some(onBoard);
      say(G, out ? 'No token can move with a ' + d + '.' : 'A 1 or 6 is needed to leave the nest.');
      return afterMove(G);
    }
    const spots = {}; m.forEach(i => { spots[me.tokens[i].pos] = 1; });
    const same = Object.keys(spots).length === 1 && (m.length === 1 || me.tokens[m[0]].pos === 0);
    if (same) return moveToken(G, m[0]);
    S.phase = 'move';
  }

  function moveToken(G, i) {
    const S = G.S, p = S.cur, me = S.players[p], t = me.tokens[i], d = S.die;
    if (t.pos === 0) {
      t.pos = 1;
      G.ev.push({ e: 'hatch', p: p, t: i, to: 1 });
      return afterMove(G);
    }
    if (t.trap) {
      if (t.trap.k === 'jail' && --t.trap.n > 0) {
        say(G, me.name + ' picked one lock. One more 1 to go!');
        return afterMove(G);
      }
      say(G, me.name + (t.trap.k === 'jail' ? ' rolled a 1 and broke out of jail!' : ' pulled free of the quicksand!'));
      t.trap = null;
      G.ev.push({ e: 'free', p: p, t: i });
    }
    const from = t.pos;
    t.pos = Math.min(GOAL, t.pos + d);
    G.ev.push({ e: 'walk', p: p, t: i, from: from, to: t.pos });
    if (t.pos === GOAL) return arrive(G, i);
    bump(G, i);
    const cell = S.cells[t.pos];
    if (cell && cell.t === 'fog') {
      cell.t = S.secret[t.pos]; delete S.secret[t.pos];
      G.ev.push({ e: 'reveal', at: t.pos, type: cell.t });
    }
    if (cell && cell.t !== 'island') trigger(G, i, cell);
    if (S.phase !== 'duel') afterMove(G);
  }

  function arrive(G, i) {
    const S = G.S, me = S.players[S.cur], t = me.tokens[i];
    t.trap = null; t.shield = false; t.bomb = 0; t.dbl = false;
    G.ev.push({ e: 'home', p: S.cur, t: i, text: me.name + ' brought a token home to the palace!' });
    if (me.tokens.every(x => x.pos === GOAL)) {
      S.phase = 'over'; S.winner = S.cur;
      G.ev.push({ e: 'win', p: S.cur, text: me.name + ' rules the board!' });
      return;
    }
    S.extra++;
    afterMove(G);
  }

  // Landing on rivals by dice: capture them, or hand over a bomb.
  function bump(G, i) {
    const S = G.S, p = S.cur, t = S.players[p].tokens[i];
    let passed = false;
    S.players.forEach((pl, pi) => {
      if (pi === p) return;
      const here = pl.tokens.filter(o => o.pos === t.pos);
      if (!here.length) return;
      const o = here[0], oi = pl.tokens.indexOf(o);
      const guarded = isSafe(S, t.pos) || here.length > 1 || (o.trap && o.trap.k === 'jail');
      if (!guarded && !o.shield) {
        t.bomb = 0;
        const to = o.flag && o.flag < o.pos ? o.flag : 0;
        clean(o); o.pos = to;
        if (!to) o.flag = 0;
        S.extra++;
        G.ev.push({ e: 'capture', p: pi, t: oi, by: p, to: to, text: S.players[p].name + ' captured ' + pl.name + '’s token! Back to ' + (to ? 'its flag on ' + to : 'the nest') + '. Roll again!' });
      } else {
        if (!guarded && o.shield) {
          o.shield = false;
          G.ev.push({ e: 'block', p: pi, t: oi, text: pl.name + '’s shield stopped a capture.' });
        }
        if (t.bomb && !passed && !o.bomb) {
          passed = true; o.bomb = t.bomb; o.bombAt = 0; t.bomb = 0;
          G.ev.push({ e: 'pass', p: pi, t: oi, text: S.players[p].name + ' handed the bomb to ' + pl.name + '!' });
        }
      }
    });
  }
  function clean(t) { t.trap = null; t.bomb = 0; t.dbl = false; }

  /* ---------- special cells ---------- */
  function trigger(G, i, cell) {
    const S = G.S, t = S.players[S.cur].tokens[i];
    let type = cell.t, by = cell.to ? cell.to - t.pos : 0;
    if (type === 'mirror') {
      const l = S.lastFx;
      if (!l || l.p === S.cur) {
        // keep only effects that hit somebody else
        const o = S.prevFx && S.prevFx.p !== S.cur ? S.prevFx : null;
        if (!o) return card(G, 'mirror', i, 'The mirror is empty. Nothing to copy yet.');
        type = o.type; by = o.by;
      } else { type = l.type; by = l.by; }
      card(G, 'mirror', i, 'The mirror copies ' + CELLS[type].name + '!');
    }
    if (type !== 'double' && type !== 'flag' && type !== 'duel') {
      const twice = t.dbl; t.dbl = false;
      FX[type](G, i, by);
      if (twice && t.pos > 0) { say(G, 'Double trouble! It happens again.'); FX[type](G, i, by, true); }
    } else FX[type](G, i, by);
    if (!S.lastFx || S.lastFx.p !== S.cur) S.prevFx = S.lastFx;
    S.lastFx = { type: type, by: by, p: S.cur };
  }

  function card(G, type, i, text, more) {
    G.ev.push(Object.assign({ e: 'card', type: type, p: G.S.cur, t: i, text: text }, more || {}));
  }
  function say(G, text) { G.ev.push({ e: 'say', p: G.S.cur, text: text }); }
  function fly(G, moves, how) { if (moves.length) G.ev.push({ e: 'fly', how: how, moves: moves }); }

  function shielded(G, p, i, what) {
    const t = G.S.players[p].tokens[i];
    if (!t.shield) return false;
    t.shield = false;
    G.ev.push({ e: 'block', p: p, t: i, text: G.S.players[p].name + '’s shield took the hit' + (what ? ' from the ' + what : '') + '.' });
    return true;
  }
  function back(G, p, i, n, how) {
    const t = G.S.players[p].tokens[i], want = t.pos - n, to = Math.max(1, t.flag && t.flag <= t.pos ? Math.max(t.flag, want) : want);
    if (to > want && t.flag === to) say(G, 'The checkpoint flag on ' + to + ' holds!');
    if (to !== t.pos) { t.pos = to; fly(G, [{ p: p, t: i, to: to }], how); }
  }
  function forward(G, p, i, n, how) {
    const t = G.S.players[p].tokens[i], to = Math.min(LAST, t.pos + n);
    if (to !== t.pos) { t.pos = to; fly(G, [{ p: p, t: i, to: to }], how); }
  }
  function trap(G, i, k, again) {
    const t = G.S.players[G.S.cur].tokens[i];
    if (again && t.trap && t.trap.k === k) t.trap.n++;
    else t.trap = { k: k, n: 1, at: G.S.turn };
    G.ev.push({ e: 'trap', p: G.S.cur, t: i, k: k });
  }
  function give(G, c) {
    const me = G.S.players[G.S.cur];
    if (me.cards.length >= HAND) { say(G, me.name + ' already holds ' + HAND + ' cards, so this one is lost.'); return; }
    me.cards.push(c);
    G.ev.push({ e: 'gain', p: G.S.cur, c: c });
  }

  const FX = {
    snake(G, i, by) {
      const S = G.S; card(G, 'snake', i, S.players[S.cur].name + ' is swallowed: ' + steps(-by) + ' back!');
      if (!shielded(G, S.cur, i, 'snake')) back(G, S.cur, i, -by, 'slide');
    },
    balloon(G, i, by) {
      const S = G.S; card(G, 'balloon', i, S.players[S.cur].name + ' floats up ' + steps(by) + '.');
      forward(G, S.cur, i, by, 'float');
    },
    treasure(G, i) {
      const S = G.S, me = S.players[S.cur], r = G.rng();
      if (r < 0.45) { const c = pick(G.rng, CARD_POOL); card(G, 'treasure', i, 'A card! ' + CARDS[c].name + '.'); give(G, c); }
      else if (r < 0.65) { const n = int(G.rng, 3, 6); card(G, 'treasure', i, 'A treasure map: ' + n + ' cells forward.'); forward(G, S.cur, i, n, 'dash'); }
      else if (r < 0.83) { S.extra++; card(G, 'treasure', i, me.name + ' gets another roll.'); }
      else { me.tokens[i].shield = true; card(G, 'treasure', i, 'A shield for this token.'); G.ev.push({ e: 'shield', p: S.cur, t: i }); }
    },
    ice(G, i, by, again) { card(G, 'ice', i, 'Frozen solid. This token misses the next turn.'); if (!shielded(G, G.S.cur, i, 'cold')) trap(G, i, 'ice', again); },
    jail(G, i, by, again) { card(G, 'jail', i, again ? 'A second lock! Two 1s needed.' : 'Locked up! Only an exact 1 opens the door.'); if (!shielded(G, G.S.cur, i, 'jailer')) trap(G, i, 'jail', again); },
    sand(G, i) { card(G, 'sand', i, 'Sinking! Only an even roll gets this token out.'); if (!shielded(G, G.S.cur, i, 'quicksand')) trap(G, i, 'sand'); },
    portal(G, i) {
      const S = G.S, t = S.players[S.cur].tokens[i];
      const o = Object.keys(S.cells).map(Number).filter(n => S.cells[n].t === 'portal' && n !== t.pos);
      const to = pick(G.rng, o);
      card(G, 'portal', i, 'The portal opens on cell ' + to + '.');
      t.pos = to; fly(G, [{ p: S.cur, t: i, to: to }], 'warp');
    },
    croc(G, i) { card(G, 'croc', i, 'Snap! Dragged back 6 cells.'); if (!shielded(G, G.S.cur, i, 'crocodile')) back(G, G.S.cur, i, 6, 'slide'); },
    volcano(G, i) { card(G, 'volcano', i, 'Eruption! Thrown back 10 cells.'); if (!shielded(G, G.S.cur, i, 'lava')) back(G, G.S.cur, i, 10, 'throw'); },
    rocket(G, i) {
      if (G.rng() < 0.2) { card(G, 'rocket', i, 'Misfire! Back 8 cells.'); if (!shielded(G, G.S.cur, i, 'misfire')) back(G, G.S.cur, i, 8, 'throw'); }
      else { card(G, 'rocket', i, 'Lift-off! 18 cells forward.'); forward(G, G.S.cur, i, 18, 'dash'); }
    },
    ship(G, i, by, again) {
      const S = G.S, isle = Number(Object.keys(S.cells).find(n => S.cells[n].t === 'island')), t = S.players[S.cur].tokens[i];
      const win = G.rng() < 0.6;
      card(G, 'ship', i, again ? 'The crew searches the island again.' : 'All aboard! Next stop: the island on ' + isle + '.');
      if (isle && t.pos !== isle) { t.pos = isle; fly(G, [{ p: S.cur, t: i, to: isle }], 'sail'); }
      if (win) { const c = pick(G.rng, CARD_POOL); card(G, 'island', i, 'Buried treasure: ' + CARDS[c].name + '!'); give(G, c); }
      else { card(G, 'island', i, 'Stranded! This token misses the next turn.'); if (!shielded(G, S.cur, i, 'sea')) trap(G, i, 'strand', again); }
    },
    skate(G, i) { const n = int(G.rng, 5, 8); card(G, 'skate', i, 'Kick, push: ' + n + ' cells forward.'); forward(G, G.S.cur, i, n, 'dash'); },
    ghost(G, i) {
      const S = G.S; card(G, 'ghost', i, S.players[S.cur].name + ' is haunted and will skip the next turn.');
      if (!shielded(G, S.cur, i, 'ghost')) S.players[S.cur].skip++;
    },
    wand(G, i) { card(G, 'wand', i, G.S.players[G.S.cur].name + ' picks up a Magic Wand card.'); give(G, 'wand'); },
    bomb(G, i) {
      const S = G.S, t = S.players[S.cur].tokens[i];
      card(G, 'bomb', i, 'Tick, tick… Land on a rival within 2 turns or it blows.');
      if (!shielded(G, S.cur, i, 'bomb')) { t.bomb = BOMB_FUSE; t.bombAt = S.turn; G.ev.push({ e: 'bomb', p: S.cur, t: i, n: t.bomb }); }
    },
    crown(G, i) { const S = G.S; S.players[S.cur].tokens[i].shield = true; card(G, 'crown', i, 'Crowned! A shield guards this token.'); G.ev.push({ e: 'shield', p: S.cur, t: i }); },
    hole(G, i) {
      const S = G.S, t = S.players[S.cur].tokens[i], far = [];
      for (let n = Math.max(2, t.flag); n <= 90; n++) if (Math.abs(n - t.pos) >= 8) far.push(n);
      // A late checkpoint flag can leave nowhere far enough to go.
      if (!far.length) return card(G, 'hole', i, 'The black hole tugs, but the checkpoint flag holds.');
      const to = pick(G.rng, far);
      card(G, 'hole', i, 'Swallowed, and spat out on cell ' + to + '.');
      t.pos = to; fly(G, [{ p: S.cur, t: i, to: to }], 'warp');
    },
    clock(G, i) {
      const S = G.S, t = S.players[S.cur].tokens[i], was = Math.max(1, t.hist[0] || 0);
      if (was === t.pos) return card(G, 'clock', i, 'The clock spins, and nothing changes.');
      card(G, 'clock', i, 'Three turns ago this token was on cell ' + was + '.');
      if (was < t.pos) { if (!shielded(G, S.cur, i, 'clock')) back(G, S.cur, i, t.pos - was, 'warp'); }
      else forward(G, S.cur, i, was - t.pos, 'warp');
    },
    thief(G, i) {
      const S = G.S, me = S.players[S.cur];
      const most = Math.max.apply(null, S.players.map((p, x) => (x === S.cur ? 0 : p.cards.length)));
      if (!most) return card(G, 'thief', i, 'Nobody has a card worth stealing.');
      if (me.cards.length >= HAND) return card(G, 'thief', i, me.name + ' already holds ' + HAND + ' cards. The thief slinks off.');
      const v = pick(G.rng, S.players.map((p, x) => x).filter(x => x !== S.cur && S.players[x].cards.length === most));
      const c = S.players[v].cards.splice(int(G.rng, 0, most - 1), 1)[0];
      card(G, 'thief', i, me.name + ' stole ' + CARDS[c].name + ' from ' + S.players[v].name + '!');
      G.ev.push({ e: 'lose', p: v, c: c }); give(G, c);
    },
    tornado(G, i) {
      const S = G.S, mv = [];
      card(G, 'tornado', i, 'Everything on the board goes flying!');
      S.players.forEach((pl, pi) => pl.tokens.forEach((t, ti) => {
        if (!onBoard(t) || t.shield || (t.trap && t.trap.k === 'jail')) return;
        let n = int(G.rng, 1, 4) * (G.rng() < 0.5 ? -1 : 1);
        const to = Math.min(LAST, Math.max(1, t.flag <= t.pos ? t.flag : 1, t.pos + n));
        if (to !== t.pos) { t.pos = to; if (t.trap) t.trap = null; mv.push({ p: pi, t: ti, to: to }); }
      }));
      fly(G, mv, 'throw');
    },
    quake(G, i) {
      const S = G.S, at = S.players[S.cur].tokens[i].pos, near = [];
      S.players.forEach((pl, pi) => pl.tokens.forEach((t, ti) => {
        if (onBoard(t) && Math.abs(t.pos - at) <= 8 && !(t.shield && !(pi === S.cur && ti === i))) near.push([pi, ti]);
      }));
      if (near.length < 2) {
        const n = int(G.rng, 1, 3);
        card(G, 'quake', i, 'The ground shakes this token ' + steps(n) + ' forward.');
        return forward(G, S.cur, i, n, 'throw');
      }
      card(G, 'quake', i, 'The ground splits! Nearby tokens trade places.');
      const pl = near.map(n => { const t = S.players[n[0]].tokens[n[1]]; return [t.pos, t.trap]; });
      const k = int(G.rng, 1, near.length - 1), mv = [];
      near.forEach((n, x) => {
        const t = S.players[n[0]].tokens[n[1]], s = pl[(x + k) % pl.length];
        t.pos = s[0]; t.trap = s[1]; mv.push({ p: n[0], t: n[1], to: t.pos });
      });
      fly(G, mv, 'throw');
    },
    swap(G, i) {
      const S = G.S, t = S.players[S.cur].tokens[i];
      const r = rivals(S, S.cur).sort((a, b) => S.players[b[0]].tokens[b[1]].pos - S.players[a[0]].tokens[a[1]].pos)[0];
      const o = r && S.players[r[0]].tokens[r[1]];
      if (!o || o.pos <= t.pos) return card(G, 'swap', i, 'Already ahead of every rival. The gate stays shut.');
      card(G, 'swap', i, 'Trading places with ' + S.players[r[0]].name + ' on cell ' + o.pos + '!');
      if (!shielded(G, r[0], r[1], 'gate')) trade(G, S.cur, i, r[0], r[1]);
    },
    reverse(G, i) { card(G, 'reverse', i, 'Rewind! Back ' + steps(G.S.die) + '.'); if (!shielded(G, G.S.cur, i, 'rewind')) back(G, G.S.cur, i, G.S.die, 'slide'); },
    mystery(G, i) {
      const S = G.S, r = G.rng();
      if (r < 0.28) { const n = int(G.rng, 4, 9); card(G, 'mystery', i, 'Good fortune: ' + n + ' cells forward.'); forward(G, S.cur, i, n, 'dash'); }
      else if (r < 0.5) { const n = int(G.rng, 3, 7); card(G, 'mystery', i, 'Bad luck: ' + n + ' cells back.'); if (!shielded(G, S.cur, i)) back(G, S.cur, i, n, 'slide'); }
      else if (r < 0.7) { card(G, 'mystery', i, 'Another roll!'); S.extra++; }
      else if (r < 0.88) { const c = pick(G.rng, CARD_POOL); card(G, 'mystery', i, 'A card: ' + CARDS[c].name + '.'); give(G, c); }
      else { card(G, 'mystery', i, 'Arrested! Straight to jail. Roll a 1 to leave.'); if (!shielded(G, S.cur, i, 'jailer')) trap(G, i, 'jail'); }
    },
    flag(G, i) {
      const S = G.S, t = S.players[S.cur].tokens[i];
      t.flag = Math.max(t.flag, t.pos);
      card(G, 'flag', i, 'Flag planted. This token can’t be sent back past ' + t.flag + '.');
      G.ev.push({ e: 'flag', p: S.cur, t: i });
    },
    double(G, i) { G.S.players[G.S.cur].tokens[i].dbl = true; card(G, 'double', i, 'This token’s next special cell happens twice.'); G.ev.push({ e: 'dbl', p: G.S.cur, t: i }); },
    duel(G, i) {
      const S = G.S;
      if (!rivals(S, S.cur).length) return card(G, 'duel', i, 'Nobody on the board to challenge.');
      card(G, 'duel', i, S.players[S.cur].name + ' is looking for a fight…');
      S.phase = 'duel'; S.duelist = i;
    }
  };

  function trade(G, p1, t1, p2, t2) {
    const a = G.S.players[p1].tokens[t1], b = G.S.players[p2].tokens[t2];
    const pos = a.pos, tr = a.trap;
    a.pos = b.pos; a.trap = b.trap; b.pos = pos; b.trap = tr;
    fly(G, [{ p: p1, t: t1, to: a.pos }, { p: p2, t: t2, to: b.pos }], 'warp');
  }

  function duel(G, op, ot) {
    const S = G.S, p = S.cur, i = S.duelist; let a, b;
    do { a = int(G.rng, 1, 6); b = int(G.rng, 1, 6); } while (a === b);
    const won = a > b, L = won ? op : p, lt = won ? ot : i;
    G.ev.push({ e: 'fight', p: p, op: op, a: a, b: b, text: S.players[p].name + ' ' + a + ' – ' + b + ' ' + S.players[op].name + '. ' + S.players[L].name + ' drops back 8.' });
    if (!shielded(G, L, lt, 'duel')) back(G, L, lt, 8, 'throw');
    S.phase = 'move'; S.duelist = -1;
    afterMove(G);
  }

  function playCard(G, a, at) {
    const S = G.S, p = S.cur, me = S.players[p], t = me.tokens[a.t];
    const ok = cardTokens(S, p, a.c);
    if (ok && ok.indexOf(a.t) < 0) return false;
    if (a.c === 'wand' && !wandTargets(S, p, a.t).some(w => w[0] === a.op && w[1] === a.ot)) return false;
    if (a.c === 'lucky' && S.lucky) return false;
    me.cards.splice(at, 1);
    G.ev.push({ e: 'play', p: p, c: a.c, text: me.name + ' played ' + CARDS[a.c].name + '.' });
    if (a.c === 'shield') { t.shield = true; G.ev.push({ e: 'shield', p: p, t: a.t }); }
    if (a.c === 'lucky') S.lucky = true;
    if (a.c === 'extra') S.extra++;
    if (a.c === 'warp') { t.pos = nextPortal(S, t.pos); t.trap = null; fly(G, [{ p: p, t: a.t, to: t.pos }], 'warp'); }
    if (a.c === 'wand') {
      if (a.op === p || !shielded(G, a.op, a.ot, 'wand')) trade(G, p, a.t, a.op, a.ot);
    }
    return true;
  }

  /* ---------- turn order ---------- */
  function afterMove(G) {
    const S = G.S;
    if (S.phase === 'over') return;
    if (S.extra > 0) { S.extra--; S.phase = 'roll'; S.dice = []; S.die = 0; G.ev.push({ e: 'again', p: S.cur }); return; }
    endTurn(G);
  }
  function tick(G, p) {
    const S = G.S;
    S.players[p].tokens.forEach((t, i) => {
      if (t.trap && (t.trap.k === 'ice' || t.trap.k === 'strand') && t.trap.at !== S.turn && --t.trap.n <= 0) {
        t.trap = null; G.ev.push({ e: 'free', p: p, t: i });
      }
      if (t.bomb && t.bombAt !== S.turn) {
        t.bomb--;
        G.ev.push({ e: 'bomb', p: p, t: i, n: t.bomb });
        if (!t.bomb) {
          G.ev.push({ e: 'card', type: 'bomb', p: p, t: i, boom: true, text: 'Boom! ' + S.players[p].name + '’s token is blown back 12 cells.' });
          if (!shielded(G, p, i, 'blast')) { t.trap = null; back(G, p, i, 12, 'throw'); }
        }
      }
    });
  }
  function endTurn(G) {
    const S = G.S;
    tick(G, S.cur);
    for (let guard = 0; guard < 50; guard++) {
      S.cur = (S.cur + 1) % S.players.length;
      const pl = S.players[S.cur];
      if (!pl.skip) break;
      pl.skip--; S.turn++;
      say(G, 'The ghost holds ' + pl.name + ' back. Turn skipped.');
      tick(G, S.cur);
    }
    begin(S);
    G.ev.push({ e: 'turn', p: S.cur });
  }

  /* ---------- computer player (also stands in for people who drop out) ---------- */
  const TASTE = { treasure: 6, ice: -5, jail: -14, portal: 3, croc: -6, tornado: 0, rocket: 13, ship: 12, skate: 6, sand: -5, volcano: -10, ghost: -6, wand: 3, bomb: -8, crown: 6, hole: 0, clock: -7, mirror: 0, thief: 3, quake: 0, flag: 12, double: 0, fog: 0, swap: 4, reverse: -4, duel: 2, mystery: 1, island: 0 };
  function rate(S, p, i, d) {
    const t = S.players[p].tokens[i];
    if (t.pos === 0) return 11;
    if (t.trap && t.trap.k === 'jail') return 14;
    const to = t.pos + d;
    if (to >= GOAL) return 30;
    let v = d + (t.trap ? 4 : 0) + t.pos / 40;
    const c = S.cells[to];
    if (c) {
      let x = c.t === 'snake' || c.t === 'balloon' ? c.to - to : TASTE[c.t];
      if (x < 0 && t.shield) x = -2;
      if (t.dbl) x *= 2;
      v += x;
    }
    if (!isSafe(S, to)) S.players.forEach((pl, pi) => {
      if (pi === p) return;
      const h = pl.tokens.filter(o => o.pos === to);
      if (h.length === 1 && !h[0].shield && !(h[0].trap && h[0].trap.k === 'jail')) v += 10 + to / 5;
      if (h.length && t.bomb) v += 10;
    });
    return v;
  }
  const bestMove = (S, p, d) => movable(S, p, d).map(i => [rate(S, p, i, d), i]).sort((a, b) => b[0] - a[0])[0];
  function bot(S, p, useCards) {
    const me = S.players[p];
    if (S.phase === 'lucky') {
      const s = S.dice.map(d => { const m = bestMove(S, p, d); return (m ? m[0] : -5) + (d === 6 ? 4 : 0); });
      return { a: 'keep', i: s[1] > s[0] ? 1 : 0 };
    }
    if (S.phase === 'move') return { a: 'move', t: bestMove(S, p, S.die)[1] };
    if (S.phase === 'duel') {
      const r = rivals(S, p).sort((a, b) => {
        const v = q => { const t = S.players[q[0]].tokens[q[1]]; return t.pos - (t.shield ? 40 : 0); };
        return v(b) - v(a);
      })[0];
      return { a: 'duel', p: r[0], t: r[1] };
    }
    if (useCards && !S.dice.length) for (const c of me.cards) {
      const ok = cardTokens(S, p, c);
      if (c === 'extra' && me.tokens.some(onBoard)) return { a: 'card', c: c };
      if (c === 'lucky' && !S.lucky) return { a: 'card', c: c };
      if (!ok || !ok.length) continue;
      const far = ok.slice().sort((a, b) => me.tokens[b].pos - me.tokens[a].pos);
      if (c === 'shield' && me.tokens[far[0]].pos > 25) return { a: 'card', c: c, t: far[0] };
      if (c === 'warp') for (const i of far) if (nextPortal(S, me.tokens[i].pos) - me.tokens[i].pos >= 9) return { a: 'card', c: c, t: i };
      if (c === 'wand') for (const i of far) for (const w of wandTargets(S, p, i)) {
        if (w[0] !== p && !S.players[w[0]].tokens[w[1]].shield && !S.players[w[0]].tokens[w[1]].trap && S.players[w[0]].tokens[w[1]].pos - me.tokens[i].pos >= 9) return { a: 'card', c: c, t: i, op: w[0], ot: w[1] };
      }
    }
    return { a: 'roll' };
  }

  // What the other browsers may see: everything except what is under the fog.
  function publicState(S) { const c = Object.assign({}, S); delete c.secret; return c; }
  const score = pl => pl.tokens.reduce((s, t) => s + t.pos, 0);

  const API = { SIZE, LAST, GOAL, HAND, PATH, CELLS, CARDS, ring, create, act, bot, movable, cardTokens, wandTargets, rivals, publicState, score };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Engine = API;
})(typeof self !== 'undefined' ? self : this);
