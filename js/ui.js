/* Snake Ludo – screens, animation and sound. */
(function () {
  'use strict';
  const E = self.Engine, R = self.Rooms, { Board, LOOKS, icon } = self.BoardView;
  const $ = id => document.getElementById(id);
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let room = null, lobby = null, V = null, final = null, limit = 0, queue = [], playing = false, run = 0, aim = null, clock = 0, sent = false;

  function h(tag, props) {
    const n = document.createElement(tag);
    for (const k in props || {}) { if (k === 'style') n.style.cssText = props[k]; else if (k in n) n[k] = props[k]; else n.setAttribute(k, props[k]); }
    for (let i = 2; i < arguments.length; i++) { const c = arguments[i]; if (c != null && c !== false) n.append(c); }
    return n;
  }
  const face = (look, size) => h('span', { className: 'face', style: 'background:' + LOOKS[look].color }, icon(LOOKS[look].icon, size || 26));
  const show = s => { document.body.dataset.screen = s; ['home', 'lobby', 'game'].forEach(x => { $(x).hidden = x !== s; }); };
  const mine = p => !!lobby && lobby.mine.indexOf(p) >= 0;

  /* ---------- sound ---------- */
  let audio = null, soundOn = R.store.get(localStorage, 'sl-sound') !== false;
  function tone(f, t, len, type, vol, to) {
    if (!soundOn || !audio || document.hidden) return;
    const o = audio.createOscillator(), g = audio.createGain(), s = audio.currentTime + t;
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(vol || .12, s); g.gain.exponentialRampToValueAtTime(.001, s + len);
    o.connect(g).connect(audio.destination); o.start(s); o.stop(s + len);
  }
  const SFX = {
    step: () => tone(420, 0, .06), roll: () => { for (let i = 0; i < 5; i++) tone(180 + Math.random() * 160, i * .08, .05, 'square', .05); },
    help: () => [523, 659, 784].forEach((f, i) => tone(f, i * .08, .2)), hurt: () => tone(330, 0, .5, 'sawtooth', .08, 80),
    wild: () => tone(260, 0, .45, 'sine', .14, 900), turn: () => [660, 880].forEach((f, i) => tone(f, i * .1, .14)),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .13, .28))
  };
  addEventListener('pointerdown', () => { const A = self.AudioContext || self.webkitAudioContext; if (!audio && A) audio = new A(); if (audio && audio.state === 'suspended') audio.resume(); }, { passive: true });
  const drawSound = () => { $('sound').setAttribute('aria-pressed', soundOn); $('sound').title = soundOn ? 'Sound is on' : 'Sound is off'; };
  $('sound').onclick = () => { soundOn = !soundOn; R.store.set(localStorage, 'sl-sound', soundOn); drawSound(); };
  drawSound();

  /* ---------- home ---------- */
  const NOTES = {
    missing: 'No room has that code. Check it with your friend; they need to keep their page open.',
    offline: 'Could not connect. Check your internet connection and try again.',
    started: 'That game has already started. Ask your friend to finish it and play again.',
    full: 'That room already has 6 players.', removed: 'The host removed you from the room.',
    closed: 'The host closed the room.', gone: 'The host has been away too long, so the game ended.'
  };
  function note(t) { $('homeMsg').textContent = t || ''; $('homeMsg').classList.toggle('bad', !!t); }
  $('name').value = R.store.get(localStorage, 'sl-name') || '';
  function myName() {
    const n = R.cleanName($('name').value);
    if (!n) { note('Type your name first.'); $('name').focus(); return ''; }
    R.store.set(localStorage, 'sl-name', n); note(''); return n;
  }
  function reset() { run++; queue = []; playing = false; lobby = V = final = aim = null; sent = false; clearInterval(clock); $('label').hidden = true; $('log').textContent = ''; ['over', 'cellInfo', 'guide'].forEach(d => { if ($(d).open) $(d).close(); }); }
  function enter(make) {
    reset(); $('net').hidden = true;
    let r = null;
    // The room may report back while it is still being built, so bind it on first contact.
    const ui = { message: m => { room = room || r; onMessage(m); }, net: (s, why) => onNet(s, why) };
    room = null; r = make(ui); room = r;
    if (lobby) drawLobby();
    if (final && !playing) settle();
  }
  function create() { const n = myName(); if (n) enter(ui => new R.Host(ui, n)); }
  function join() {
    const n = myName(); if (!n) return;
    const c = R.cleanCode($('code').value);
    if (c.length !== R.CODE_LEN) { note('A room code has 5 letters and numbers.'); $('code').focus(); return; }
    note('Looking for room ' + c + '…'); $('homeMsg').classList.remove('bad');
    enter(ui => new R.Guest(ui, n, c));
  }
  const invited = () => document.body.classList.contains('invited');
  $('entry').onsubmit = e => { e.preventDefault(); const c = document.activeElement; if (c === $('code') || (invited() && c !== $('create'))) join(); else create(); };
  $('join').onclick = join;
  function leave(why) {
    if (room) room.leave();
    room = null; reset(); $('net').hidden = true;
    document.body.classList.remove('host', 'invited'); history.replaceState(null, '', location.pathname + location.search);
    show('home'); note(why);
  }
  $('lobbyLeave').onclick = () => leave();
  $('gameLeave').onclick = () => { if (confirm(room && room.isHost && lobby.seats.some(s => s.kind === 'remote') ? 'You are hosting. Leaving ends the game for everyone. Leave?' : 'Leave this game?')) leave(); };

  /* ---------- connection messages ---------- */
  let netState = '';
  function onNet(s, why) {
    netState = s;
    if (s === 'denied') { const code = room && room.code; leave(NOTES[why] || NOTES.offline); if (code && why !== 'closed') $('code').value = code; return; }
    $('net').hidden = s !== 'lost';
    if (s === 'lost') $('net').textContent = 'Connection to the host lost. Reconnecting…';
    if (s === 'online' && !sent) return drawNet();
    drawNet();
  }
  function drawNet() {
    const n = $('lobbyNet'); if (!room || !room.isHost) { n.textContent = ''; return; }
    n.textContent = netState === 'online' ? 'Friends can join now. Keep this page open: your browser runs the game.' :
      netState === 'failed' ? 'Online play can’t be reached right now. You can still play on this device; retrying in the background.' : 'Opening the room…';
    $('share').disabled = netState !== 'online';
  }

  /* ---------- lobby ---------- */
  const KIND = { host: 'Host', local: 'On host’s device', bot: 'Computer', remote: 'Online' };
  function drawLobby() {
    document.body.classList.toggle('host', !!room && room.isHost);
    $('lobbyCode').textContent = $('gameCode').textContent = lobby.code;
    if (location.hash !== '#' + lobby.code && !(room && room.isHost)) history.replaceState(null, '', '#' + lobby.code);
    if (lobby.started) return;
    show('lobby'); drawNet();
    const host = room && room.isHost, ul = $('seats'); ul.textContent = '';
    lobby.seats.forEach((s, i) => ul.append(h('li', {}, face(s.look), s.name, h('span', { className: 'kind' }, mine(i) && s.kind !== 'local' ? 'You' : KIND[s.kind]),
      host && i > 0 && h('button', { type: 'button', 'aria-label': 'Remove ' + s.name, onclick: () => room.remove(i) }, 'Remove'))));
    document.querySelectorAll('[name=tokens]').forEach(r => { r.checked = +r.value === lobby.opts.tokens; });
    document.querySelectorAll('[name=wild]').forEach(r => { r.checked = !!+r.value === lobby.opts.wild; });
    $('optTokens').disabled = $('optWild').disabled = !host;
    $('optNote').textContent = (lobby.opts.wild ? 'Half the board is special cells, from volcanoes to time machines.' : 'Fewer surprises: mostly snakes, balloons and treasure.') + ' Every game gets a new layout.';
    const n = lobby.seats.length;
    $('start').disabled = n < 2; $('addBot').disabled = $('addLocal').disabled = n >= R.MAX;
    $('startNote').textContent = host ? (n < 2 ? 'You need at least 2 players.' : '') : 'Waiting for ' + lobby.seats[0].name + ' to start the game…';
  }
  $('addBot').onclick = () => room.addBot();
  $('addLocal').onclick = () => { const n = prompt('Name of the player sharing this device:'); if (n !== null) room.addLocal(n); };
  $('start').onclick = () => room.start();
  document.querySelectorAll('[name=tokens]').forEach(r => { r.onchange = () => room.setOpts({ tokens: +r.value }); });
  document.querySelectorAll('[name=wild]').forEach(r => { r.onchange = () => room.setOpts({ wild: !!+r.value }); });
  $('share').onclick = async () => {
    const url = location.href.split('#')[0] + '#' + lobby.code, b = $('share');
    let ok = true;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Snake Ludo', text: 'Join my Snake Ludo room: ' + lobby.code, url: url });
      else { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; }
    } catch (e) { ok = e.name === 'AbortError'; }
    if (!ok) prompt('Copy this link:', url);
    setTimeout(() => { b.textContent = 'Copy invite link'; }, 2000);
  };

  /* ---------- messages from the room ---------- */
  function onMessage(m) {
    if (m.t === 'lobby') {
      const was = lobby; lobby = m;
      if (was && was.started && !m.started) { const l = lobby; reset(); lobby = l; }
      drawLobby();
      if (V && m.started) { drawPlayers(); if (!playing) drawDock(); }
    } else if (m.t === 'state') {
      sent = false; limit = m.limit;
      if (!m.ev || !V) {
        run++; queue = []; playing = false; V = final = m.state; $('label').hidden = true;
        if (m.state.phase !== 'over' && $('over').open) $('over').close();
        show('game'); awake(); if (!$('log').children.length) log('New board. ' + V.players[V.cur].name + ' goes first.', V.cur);
        settle();
      } else { queue.push(m); if (!playing) play(); }
    }
  }
  async function awake() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && V) awake(); });

  /* ---------- playing events ---------- */
  let skip = null;
  // Timers, not animation frames: the referee's tab has to keep going in the background.
  const wait = ms => new Promise(ok => {
    if (document.hidden) return ok();
    const t = setTimeout(done, ms * (queue.length > 2 ? .4 : 1));
    function done() { clearTimeout(t); skip = null; ok(); }
    skip = done;
  });
  $('label').onclick = () => { if (skip) skip(); };
  async function play() {
    playing = true; const me = run; aim = null; clearInterval(clock);
    while (queue.length) {
      const m = queue.shift();
      drawDock();
      for (const e of m.ev) { await show1(e, me); if (me !== run) return; }
      V = final = m.state; board.place(V);
    }
    playing = false; settle();
  }
  function settle() {
    if (!V) return;
    drawPlayers(); drawDock();
    if (V.phase === 'over') drawOver();
    if (room) room.idle();
  }
  const FLY = { slide: 900, float: 1000, dash: 550, warp: 450, throw: 600, sail: 1100 };
  async function show1(e, me) {
    const P = e.p != null ? V.players[e.p] : null, T = P && e.t != null ? P.tokens[e.t] : null;
    if (e.text && e.e !== 'card') log(e.text, e.p);
    switch (e.e) {
      case 'roll': case 'keep':
        V.dice = e.d; V.cur = e.p;
        if (e.e === 'roll') { SFX.roll(); drawDie(e.d.map(() => 1 + Math.floor(Math.random() * 6)), 'tumble'); await wait(480); if (me !== run) return; }
        drawDie(e.d); $('status').textContent = P.name + ' rolled ' + e.d.join(' and '); $('sub').textContent = '';
        log(P.name + ' rolled ' + e.d.join(' and ') + '.', e.p); await wait(420); break;
      case 'walk':
        board.speed(calmMotion ? 1 : 150);
        for (let n = e.from + 1; n <= e.to; n++) { T.pos = n; board.place(V); board.hop(e.p, e.t); SFX.step(); await wait(185); if (me !== run) return; }
        break;
      case 'hatch': T.pos = 1; board.speed(300); board.place(V); SFX.help(); log(P.name + ' hatched a token.', e.p); drawPlayers(); await wait(500); break;
      case 'fly': {
        const ms = calmMotion ? 60 : FLY[e.how] || 600; board.speed(ms);
        e.moves.forEach(m => { V.players[m.p].tokens[m.t].pos = m.to; });
        board.place(V); await wait(ms + 150); drawPlayers(); break;
      }
      case 'card': {
        const k = e.type === 'island' ? 'help' : E.CELLS[e.type].k; SFX[k]();
        log(e.text, e.p);
        await label(k, e.boom ? 'Time Bomb' : e.type === 'island' ? 'Treasure Island' : E.CELLS[e.type].name, e.type, e.text, 1500 + e.text.length * 14); break;
      }
      case 'capture': SFX.hurt(); T.pos = e.to; T.trap = null; T.bomb = 0; board.speed(700); board.place(V); drawPlayers(); $('status').textContent = e.text; await wait(1300); break;
      case 'home': SFX.help(); T.shield = false; board.place(V); drawPlayers(); $('status').textContent = e.text; await wait(1000); break;
      case 'fight': {
        const vs = h('div', { className: 'vs' }, die(e.a, LOOKS[P.look].color), die(e.b, LOOKS[V.players[e.op].look].color)); SFX.roll(); $('status').textContent = 'Duel!'; $('sub').textContent = '';
        await label('wild duel', 'Duel!', vs, e.text, 2400); break;
      }
      case 'say': $('status').textContent = e.text; await wait(900 + e.text.length * 8); break;
      case 'block': T.shield = false; board.place(V); SFX.wild(); await label('help', 'Blocked!', 'shield', e.text, 1500); break;
      case 'play': SFX.wild(); P.cards.splice(P.cards.indexOf(e.c), 1); drawPlayers(); await label('wild', E.CARDS[e.c].name, E.CARDS[e.c].icon, e.text, 1300); break;
      case 'gain': P.cards.push(e.c); drawPlayers(); break;
      case 'lose': P.cards.splice(P.cards.indexOf(e.c), 1); drawPlayers(); break;
      case 'shield': T.shield = true; board.place(V); break;
      case 'trap': T.trap = { k: e.k }; board.place(V); drawPlayers(); break;
      case 'free': T.trap = null; board.place(V); drawPlayers(); break;
      case 'bomb': T.bomb = e.n; board.place(V); if (e.n) { log('The bomb on ' + P.name + '’s token: ' + e.n + (e.n === 1 ? ' turn left.' : ' turns left.'), e.p); } break;
      case 'pass': V.players.forEach((q, i) => { if (i !== e.p) q.tokens.forEach(t => { if (t.pos === T.pos && t.bomb) { T.bomb = t.bomb; t.bomb = 0; } }); }); board.place(V); $('status').textContent = e.text; await wait(1200); break;
      case 'flag': T.flag = Math.max(T.flag, T.pos); board.place(V); break;
      case 'dbl': T.dbl = true; board.place(V); break;
      case 'reveal': V.cells = Object.assign({}, V.cells, { [e.at]: { t: e.type } }); board.place(V); await wait(500); break;
      case 'turn': V.cur = e.p; drawPlayers(); if (mine(e.p)) SFX.turn(); break;
      case 'win': SFX.win(); break;
    }
  }
  async function label(kind, title, pic, text, ms) {
    const l = $('label'), me = run; l.hidden = true; l.getBoundingClientRect(); l.className = kind; l.textContent = '';
    l.append(h('div', {}, typeof pic === 'string' ? icon(pic, 100) : pic, h('strong', {}, title), h('span', {}, text)));
    l.hidden = false; await wait(ms); if (me === run) l.hidden = true;
  }
  function log(text, p) {
    const li = h('li', p != null && V ? { style: '--c:' + LOOKS[V.players[p].look].color } : {}, text), l = $('log');
    l.prepend(li); while (l.children.length > 60) l.lastChild.remove();
  }

  /* ---------- players, dice, choices ---------- */
  const board = new Board($('board'));
  const TRAPS = { jail: 'in jail', ice: 'frozen', sand: 'in quicksand', strand: 'stranded' };
  function drawPlayers() {
    const ul = $('players'); ul.textContent = ''; ul.className = V.players.length === 2 || V.players.length === 4 ? 'two' : '';
    V.players.forEach((p, i) => {
      const s = lobby && lobby.seats[i], off = s && !s.online;
      const prog = h('span', { className: 'prog' });
      if (off) prog.append('away'); else p.tokens.forEach(t => prog.append(t.pos > 0 && t.pos < E.GOAL ? h('span', {}, String(t.pos)) : h('span', { role: 'img', 'aria-label': t.pos ? 'home' : 'in the nest', title: t.pos ? 'Home' : 'In the nest' }, icon(t.pos ? 'palace' : 'egg', 15))));
      const li = h('li', { className: (i === V.cur ? 'now' : '') + (off ? ' off' : ''), title: p.cards.length + (p.cards.length === 1 ? ' card' : ' cards') }, face(p.look, 22), h('b', {}, p.name, mine(i) && s.kind !== 'local' && h('i', { className: 'you' }, ' (you)')), prog);
      ul.append(li);
    });
  }
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function die(n, color) { const d = h('span', { className: 'd6', style: '--c:' + color }); for (let i = 0; i < 9; i++) d.append(h('i', { className: PIPS[n].indexOf(i) >= 0 ? 'on' : '' })); return d; }
  let lastDice = [6];
  function drawDie(d, cls) {
    const b = $('die'); lastDice = d; b.textContent = ''; b.className = (cls || '') + (d.length > 1 ? ' two' : '');
    d.forEach(n => b.append(die(n, LOOKS[V.players[V.cur].look].color)));
  }
  const act = a => { if (sent || playing) return; sent = true; aim = null; clearInterval(clock); room.mine(a); if (sent) drawDock(); setTimeout(() => { if (sent && !playing && V) { sent = false; drawDock(); } }, 4000); };

  function drawDock() {
    const me = V.cur, P = V.players[me], my = mine(me) && !playing && !sent && V.phase !== 'over';
    const ch = $('choices'), cs = $('cards'); ch.textContent = ''; cs.textContent = '';
    $('dock').classList.toggle('mine', my); clearInterval(clock);
    const can = [], pick = (label, small, pic, fn) => ch.append(h('button', { type: 'button', className: 'pick', onclick: fn }, pic, h('span', {}, label, small && h('small', {}, small))));
    const shared = lobby && lobby.mine.length > 1;
    let ready = false, title = '', sub = '';
    board.onToken = null;
    if (!playing) {
      drawDie(V.dice.length ? V.dice : [lastDice[0]]);
      if (!my) { title = V.phase === 'over' ? 'Game over' : P.name + '’s turn'; sub = V.phase === 'over' ? '' : V.phase === 'roll' ? 'Waiting for the roll…' : 'Choosing…'; }
      else {
        const who = shared ? P.name + ', ' : '', up = s => (who ? who + s : s[0].toUpperCase() + s.slice(1));
        if (aim) {
          const c = E.CARDS[aim.c];
          title = aim.t == null ? c.name + ': pick your token' : c.name + ': swap with whom?'; sub = c.rule;
          const go = (p, i) => {
            if (aim.t == null && aim.c === 'wand') { aim = { c: 'wand', t: i }; drawDock(); }
            else act(aim.t == null ? { a: 'card', c: aim.c, t: i } : { a: 'card', c: 'wand', t: aim.t, op: p, ot: i });
          };
          (aim.t == null ? E.cardTokens(V, me, aim.c).map(i => [me, i]) : E.wandTargets(V, me, aim.t)).forEach(r => target(r, go));
          pick('Cancel', '', null, () => { aim = null; drawDock(); });
        } else if (V.phase === 'roll') {
          ready = true; title = up('your roll!'); sub = V.lucky ? 'Lucky Dice: you get two to choose from.' : P.cards.length ? 'Tap the dice, or play a card first.' : 'Tap the dice.';
        } else if (V.phase === 'lucky') {
          title = up('keep which dice?');
          V.dice.forEach((d, i) => pick('Keep the ' + d, '', die1(d), () => act({ a: 'keep', i: i })));
        } else if (V.phase === 'move') {
          title = up('move which token?'); sub = 'You rolled ' + V.die + '.';
          const seen = {};
          E.movable(V, me, V.die).forEach(i => {
            const t = P.tokens[i];
            if (t.pos === 0) { if (seen.nest) return; seen.nest = 1; }
            const to = t.pos === 0 ? 1 : Math.min(E.GOAL, t.pos + V.die), c = V.cells[to];
            const hit = to > 1 && to <= E.LAST && V.players.some((q, x) => x !== me && q.tokens.some(o => o.pos === to));
            const locked = t.trap && t.trap.k === 'jail' && t.trap.n > 1;
            const what = locked ? 'Pick one lock' : (t.trap ? 'Break free! ' : '') + (to === E.GOAL ? 'Home!' : t.pos === 0 ? 'Start on cell 1' : (c ? (c.t === 'island' ? 'Island' : E.CELLS[c.t].name) + ' on ' + to : 'To cell ' + to)) + (hit ? ', rival there' : '');
            const go = () => act({ a: 'move', t: i });
            can.push(me + '.' + i);
            pick(t.pos === 0 ? 'Hatch a token' : 'Token ' + (i + 1) + ' on ' + t.pos, what, face(P.look, 20), go);
          });
          board.onToken = (p, i) => { if (p === me) act({ a: 'move', t: i }); };
        } else if (V.phase === 'duel') {
          title = up('challenge who?'); sub = 'Both roll. The loser drops back 8 cells.';
          E.rivals(V, me).forEach(r => target(r, (p, i) => act({ a: 'duel', p: p, t: i })));
        }
        if (!aim) P.cards.forEach(c => {
          const toks = E.cardTokens(V, me, c), ok = V.phase === 'roll' && !(c === 'lucky' && V.lucky) && (!toks || toks.length > 0);
          cs.append(cardBtn(c, !ok, () => { if (!toks) act({ a: 'card', c: c }); else if (toks.length === 1 && c !== 'wand') act({ a: 'card', c: c, t: toks[0] }); else { aim = { c: c, t: c === 'wand' && toks.length === 1 ? toks[0] : null }; drawDock(); } }));
        });
        if (limit) {
          let left = limit;
          clock = setInterval(() => { if (--left <= 15 && left >= 0) $('sub').textContent = 'Playing for you in ' + left + (left === 1 ? ' second' : ' seconds'); }, 1000);
        }
      }
      $('status').textContent = title; $('sub').textContent = sub;
    }
    if (!my) { const own = lobby && lobby.mine.length === 1 ? V.players[lobby.mine[0]] : null; if (own) own.cards.forEach(c => cs.append(cardBtn(c, true))); }
    const b = $('die'); b.disabled = !ready; b.classList.toggle('ready', ready); b.onclick = ready ? () => act({ a: 'roll' }) : null;
    board.place(V, can);
    function target(r, go) {
      const q = V.players[r[0]], t = q.tokens[r[1]];
      can.push(r.join('.'));
      pick(r[0] === me ? 'Your token ' + (r[1] + 1) : q.name, 'on ' + t.pos + (t.trap ? ', ' + TRAPS[t.trap.k] : '') + (t.shield ? ', shielded' : ''), face(q.look, 20), () => go(r[0], r[1]));
      board.onToken = (p, i) => { if (can.indexOf(p + '.' + i) >= 0) go(p, i); };
    }
  }
  const die1 = d => { const x = die(d, '#fff'); x.style.cssText += ';zoom:.5'; return x; };
  const cardBtn = (c, off, fn) => h('button', { type: 'button', className: 'gamecard', disabled: off, title: E.CARDS[c].rule, onclick: fn || null }, icon(E.CARDS[c].icon, 28), E.CARDS[c].name);

  function drawOver() {
    const d = $('over'), box = d.firstElementChild, W = V.players[V.winner]; box.textContent = '';
    const order = V.players.map((p, i) => i).sort((a, b) => (b === V.winner) - (a === V.winner) || E.score(V.players[b]) - E.score(V.players[a]));
    const ol = h('ol'); order.forEach((i, k) => { const p = V.players[i], n = p.tokens.filter(t => t.pos === E.GOAL).length; ol.append(h('li', {}, (k + 1) + '.', face(p.look), p.name, h('span', {}, n + ' of ' + p.tokens.length + ' home'))); });
    box.append(face(W.look, 60), h('h2', {}, mine(V.winner) && lobby.mine.length === 1 ? 'You rule the board!' : W.name + ' rules the board!'), ol,
      room && room.isHost ? h('button', { type: 'button', className: 'btn main', onclick: () => { d.close(); room.again(); } }, 'Play again') : h('p', { className: 'msg' }, 'Waiting for the host to play again…'),
      h('button', { type: 'button', className: 'link', onclick: () => leave() }, 'Leave room'));
    if (!d.open) d.showModal();
  }

  /* ---------- guide and cell info ---------- */
  function entry(kind, ic, name, rule) { return h('div', {}, h('span', { className: 'sq ' + kind, style: 'grid-row:1/3' }, icon(ic, 32)), h('dt', {}, name), h('dd', {}, rule)); }
  document.querySelectorAll('#guide dl').forEach(dl => {
    const k = dl.dataset.kind;
    if (k === 'card') for (const c in E.CARDS) dl.append(entry('wild', E.CARDS[c].icon, E.CARDS[c].name, E.CARDS[c].rule));
    else for (const t in E.CELLS) if (E.CELLS[t].k === k) dl.append(entry(k, t, E.CELLS[t].name, E.CELLS[t].rule));
  });
  document.querySelectorAll('[data-guide]').forEach(b => { b.onclick = () => { $('guide').showModal(); $('guide').scrollTop = 0; }; });
  ['guide', 'cellInfo'].forEach(id => { $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); }); });
  board.onCell = n => {
    if (!V) return;
    const o = V.cells[n], c = o && E.CELLS[o.t], box = $('cellInfo').firstElementChild; box.textContent = '';
    const name = n === E.GOAL ? 'The palace' : n === 1 ? 'The nest exit' : !o ? 'Plain cell' : o.t === 'island' ? 'Treasure Island' : c.name;
    const rule = n === E.GOAL ? 'Bring every token here to win. You don’t need an exact roll.' : n === 1 ? 'Tokens hatch here on a 1 or a 6. Nobody can be captured here.' : !o ? 'Nothing happens here.' : o.t === 'island' ? 'Where the pirate ship lands. Walking here does nothing.' : c.rule;
    const to = o && o.to && o.t !== 'ship' ? ' This one leads to cell ' + o.to + '.' : '';
    box.append(h('span', { className: 'sq ' + (c ? c.k : 'help') }, icon(n === E.GOAL ? 'palace' : n === 1 ? 'egg' : o ? o.t : 'step', 32)), h('h2', {}, name), n < E.GOAL && h('p', { className: 'small' }, 'Cell ' + n), h('p', {}, rule + to), h('button', { type: 'button', className: 'btn slim', onclick: () => $('cellInfo').close() }, 'Close'));
    if (!o && n > 1 && n < E.GOAL) box.firstChild.remove();
    $('cellInfo').showModal();
  };

  /* ---------- start ---------- */
  const demoGame = E.create([{ name: 'a', look: 0 }, { name: 'b', look: 1 }, { name: 'c', look: 2 }, { name: 'd', look: 4 }], { tokens: 1, wild: true });
  [71, 44, 58, 15].forEach((n, i) => { while (demoGame.cells[n]) n++; demoGame.players[i].tokens[0].pos = n; });
  new Board($('demo')).place(demoGame);
  addEventListener('pagehide', () => { if (room) room.hush(); });
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  addEventListener('beforeunload', e => { if (room && room.isHost && room.S && room.S.phase !== 'over' && lobby.seats.some(s => s.kind === 'remote' && s.online)) e.preventDefault(); });

  const code = R.cleanCode(location.hash.slice(1)), saved = R.saved();
  if (saved) enter(ui => new R.Host(ui, '', saved));
  else if (code.length === R.CODE_LEN) {
    $('code').value = code; document.body.classList.add('invited');
    if (R.hasSeat(code) && $('name').value) join();
  }
  addEventListener('hashchange', () => { const c = R.cleanCode(location.hash.slice(1)); if (!room && c.length === R.CODE_LEN) { $('code').value = c; document.body.classList.add('invited'); } });
})();
