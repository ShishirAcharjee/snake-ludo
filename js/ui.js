/* Snake Ludo – screens, animation and sound. */
(function () {
  'use strict';
  const E = self.Engine, R = self.Rooms, { Board, LOOKS, icon } = self.BoardView;
  const $ = id => document.getElementById(id);
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let room = null, lobby = null, V = null, final = null, limit = 0, queue = [], playing = false, run = 0, clock = 0, sent = false;

  function h(tag, props) {
    const n = document.createElement(tag);
    for (const k in props || {}) { if (k === 'style') n.style.cssText = props[k]; else if (k in n) n[k] = props[k]; else n.setAttribute(k, props[k]); }
    for (let i = 2; i < arguments.length; i++) { const c = arguments[i]; if (c != null && c !== false) n.append(c); }
    return n;
  }
  const face = (p, cls) => h('span', { className: 'face l' + p.look + ' ' + (cls || ''), style: 'background:' + LOOKS[p.look].color }, Array.from(p.name)[0].toUpperCase());
  const show = s => { ['home', 'lobby', 'game'].forEach(x => { $(x).hidden = x !== s; }); };
  const mine = p => !!lobby && lobby.mine.indexOf(p) >= 0;

  // What each cell does, in Bangla: shown on the start page, in the help and in the pop-ups.
  const BN = {
    snake: ['সাপ', 'সাপের মুখে পড়লে লেজের ঘরে নেমে যাবে। তলোয়ার থাকলে বেঁচে যাবে।'],
    roam: ['চলন্ত সাপ', 'এর মুখে পড়লেও লেজের ঘরে নেমে যাবে। এই সাপ প্রতি ৩ রাউন্ড পর পর নতুন জায়গায় চলে যায়। এর বিরুদ্ধে তলোয়ার কাজ করে না।'],
    balloon: ['বেলুন', 'বেলুনে চড়ে তীর চিহ্নের ঘরে উঠে যাবে।'],
    croc: ['কুমির', 'কুমির পাশাপাশি ৩টি ঘর জুড়ে থাকে। যেকোনোটিতে পড়লে কামড় দিয়ে অনেক পেছনে পাঠিয়ে দেবে। তলোয়ার থাকলে বেঁচে যাবে।'],
    sword: ['তলোয়ার', 'একটি তলোয়ার পাবে। যত খুশি তলোয়ার জমাতে পারবে, তোমার সব গুটিই তা ব্যবহার করতে পারবে। প্রতিটি তলোয়ার একবার কুমির বা সাপের হাত থেকে বাঁচাবে, তবে চলন্ত সাপের হাত থেকে নয়।'],
    curse: ['অভিশাপ', '৪০ নম্বর ঘরে পড়লে অন্য একজন খেলোয়াড়কে বেছে নেবে। তার সবচেয়ে এগিয়ে থাকা গুটি ২০ ঘর পিছিয়ে যাবে।'],
    sand: ['চোরাবালি', 'চোরাবালিতে আটকে যাবে। বিজোড় সংখ্যা (১, ৩ বা ৫) উঠলে তবেই ছাড়া পাবে।'],
    hole: ['ব্ল্যাক হোল', 'পেছনের যেকোনো একটি ঘরে টেনে নিয়ে যাবে।'],
    star: ['লাকি স্টার', 'আরও একবার ডাইস চালার সুযোগ পাবে।'],
    boost: ['স্পিড বুস্ট', 'এক লাফে আরও ৩ ঘর এগিয়ে যাবে।'],
    bomb: ['বোমা', 'বোমা ফাটবে! পরের দান খেলতে পারবে না।'],
    safe: ['নিরাপদ ঘর', 'এখানে কেউ তোমার গুটি কাটতে পারবে না। গুটি কাটা চালু থাকলে এই ঘর থাকে।']
  };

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
    good: () => [523, 659, 784].forEach((f, i) => tone(f, i * .08, .2)), bad: () => tone(330, 0, .5, 'sawtooth', .08, 80),
    turn: () => [660, 880].forEach((f, i) => tone(f, i * .1, .14)),
    curse: () => { tone(330, 0, .5, 'sawtooth', .07, 110); tone(311, .3, .9, 'sine', .12, 80); },
    hiss: () => { for (let i = 0; i < 6; i++) tone(2600 + Math.random() * 1800, i * .07, .06, 'sawtooth', .025); },
    slash: () => { tone(200, .5, .3, 'sawtooth', .06, 90); tone(1800, 1.25, .18, 'sawtooth', .08, 500); [523, 784, 1047].forEach((f, i) => tone(f, 1.7 + i * .1, .2)); },
    bite: () => { tone(200, .3, .4, 'sawtooth', .06, 90); tone(120, .95, .2, 'square', .12, 60); tone(700, 1.15, .7, 'sine', .12, 150); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .13, .28))
  };
  addEventListener('pointerdown', () => { const A = self.AudioContext || self.webkitAudioContext; if (!audio && A) audio = new A(); if (audio && audio.state === 'suspended') audio.resume(); }, { passive: true });
  const drawSound = () => { $('sound').setAttribute('aria-pressed', soundOn); $('soundText').textContent = soundOn ? 'Sound on' : 'Sound off'; };
  $('sound').onclick = () => { soundOn = !soundOn; R.store.set(localStorage, 'sl-sound', soundOn); drawSound(); };
  drawSound();

  /* ---------- home ---------- */
  const NOTES = {
    missing: 'No room has that code. Check it with your friend; they need to keep their page open.',
    offline: 'Could not connect. Check your internet connection and try again.',
    started: 'That game has already started. Ask your friend to finish it and play again.',
    full: 'That room already has 4 players.', removed: 'The host removed you from the room.',
    closed: 'The host closed the room.', gone: 'The host has been away too long, so the game ended.'
  };
  function note(t) { $('homeMsg').textContent = t || ''; $('homeMsg').classList.toggle('bad', !!t); }
  $('name').value = R.store.get(localStorage, 'sl-name') || '';
  function myName() {
    const n = R.cleanName($('name').value);
    if (!n) { note('Type your name first.'); $('name').focus(); return ''; }
    R.store.set(localStorage, 'sl-name', n); note(''); return n;
  }
  function reset() { run++; queue = []; playing = false; lobby = V = final = null; sent = false; clearInterval(clock); $('label').hidden = true; ['over', 'guide', 'menu'].forEach(d => { if ($(d).open) $(d).close(); }); }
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
  $('gameLeave').onclick = () => { $('menu').close(); if (confirm(room && room.isHost && lobby.seats.some(s => s.kind === 'remote') ? 'You are hosting. Leaving ends the game for everyone. Leave?' : 'Leave this game?')) leave(); };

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
    n.textContent = netState === 'online' ? 'Keep this page open: the game runs on your device.' :
      netState === 'failed' ? 'Can’t get online right now. You can still play on this device.' : 'Opening the room…';
    $('share').disabled = netState !== 'online';
  }

  /* ---------- lobby ---------- */
  const KIND = { host: 'Host', local: 'Same device', bot: 'Computer', remote: 'Online' };
  function drawLobby() {
    document.body.classList.toggle('host', !!room && room.isHost);
    $('lobbyCode').textContent = $('gameCode').textContent = lobby.code;
    if (location.hash !== '#' + lobby.code && !(room && room.isHost)) history.replaceState(null, '', '#' + lobby.code);
    if (lobby.started) return;
    show('lobby'); drawNet();
    const host = room && room.isHost, ul = $('seats'); ul.textContent = '';
    lobby.seats.forEach((s, i) => ul.append(h('li', {}, face(s), s.name, h('span', { className: 'kind' }, mine(i) && s.kind !== 'local' ? 'You' : KIND[s.kind]),
      host && i > 0 && h('button', { type: 'button', 'aria-label': 'Remove ' + s.name, onclick: () => room.remove(i) }, '×'))));
    document.querySelectorAll('[name=tokens]').forEach(r => { r.checked = +r.value === lobby.opts.tokens; });
    document.querySelectorAll('[name=capture]').forEach(r => { r.checked = !!+r.value === !!lobby.opts.capture; });
    $('optTokens').disabled = $('optCapture').disabled = !host;
    const n = lobby.seats.length;
    $('start').disabled = n < 2; $('addBot').disabled = $('addLocal').disabled = n >= R.MAX;
    $('startNote').textContent = host ? (n < 2 ? 'Invite a friend or add a computer player.' : '') : 'Waiting for ' + lobby.seats[0].name + ' to start the game…';
  }
  $('addBot').onclick = () => room.addBot();
  $('addLocal').onclick = () => { const n = prompt('Name of the player sharing this device:'); if (n !== null) room.addLocal(n); };
  $('start').onclick = () => room.start();
  document.querySelectorAll('[name=tokens]').forEach(r => { r.onchange = () => room.setOpts({ tokens: +r.value }); });
  document.querySelectorAll('[name=capture]').forEach(r => { r.onchange = () => room.setOpts({ capture: !!+r.value }); });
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
        show('game'); awake();
        settle();
      } else { queue.push(m); if (!playing) play(); }
    }
  }
  async function awake() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && V) awake(); });

  /* ---------- playing events ---------- */
  // Timers, not animation frames: the referee's tab has to keep going in the background.
  const wait = ms => new Promise(ok => {
    if (document.hidden) return ok();
    setTimeout(ok, ms * (queue.length > 2 ? .4 : 1));
  });
  async function play() {
    playing = true; const me = run; clearInterval(clock);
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
  const FLY = { slide: 900, float: 1000, dash: 400, warp: 600, throw: 900 };
  const PLACE = ['', '1st', '2nd', '3rd', '4th'];
  const GOOD = { curse: 1, sword: 1, balloon: 1, star: 1, boost: 1 };
  async function show1(e, me) {
    const P = e.p != null ? V.players[e.p] : null, T = P && e.t != null ? P.tokens[e.t] : null;
    const tell = (a, b) => { $('status').textContent = a; $('sub').textContent = b || ''; };
    switch (e.e) {
      case 'roll':
        V.cur = e.p; V.die = e.d; tell(P.name + ' rolls…');
        SFX.roll(); drawDie(1 + Math.floor(Math.random() * 6), 'tumble'); await wait(450); if (me !== run) return;
        drawDie(e.d, 'shown'); tell(P.name + ' rolled ' + e.d); await wait(400); break;
      case 'walk':
        board.speed(calmMotion ? 1 : 150); board.arriving = e.p + '.' + e.t;
        for (let n = e.from + 1; n <= e.to; n++) { T.pos = n; board.place(V); board.hop(e.p, e.t); SFX.step(); await wait(180); if (me !== run) return; }
        break;
      case 'out': T.pos = 1; board.speed(300); board.place(V); SFX.good(); drawPlayers(); tell(P.name + ' brings a token out!'); await wait(550); break;
      case 'fly': { const ms = calmMotion ? 60 : FLY[e.how]; board.speed(ms); T.pos = e.to; board.place(V); await wait(ms + 120); break; }
      case 'card': SFX[GOOD[e.type] ? 'good' : 'bad'](); tell(P.name + ': ' + E.CELLS[e.type].name, e.text); await label(BN[e.type][0], e.type, BN[e.type][1], 2100); break;
      case 'capture': SFX.bad(); T.pos = 0; T.stuck = false; board.place(V); drawPlayers(); tell(e.text, 'Back to the start.'); await wait(1400); break;
      case 'home': SFX.good(); drawPlayers(); tell(e.text); await wait(900); board.arriving = ''; board.place(V); break;
      case 'say': tell(e.text); await wait(1000); break;
      case 'stick': T.stuck = true; board.place(V); break;
      case 'arm': P.swords = e.n; drawPlayers(); break;
      case 'fight': {
        const snake = e.foe === 'snake';
        tell(P.name + (e.win ? ' beats the ' + (snake ? 'snake!' : 'crocodile!') : ' is bitten!'), e.win ? (e.left ? 'Swords left: ' + e.left : 'That was the last sword.') : 'Thrown back to ' + e.to + '.');
        SFX[e.win ? 'slash' : 'bite']();
        if (e.win) { P.swords = e.left; drawPlayers(); }
        await label(BN[e.foe][0], self.FightScene(e.foe, e.win, LOOKS[P.look].color, Array.from(P.name)[0].toUpperCase(), P.look === 2), e.win ? 'তলোয়ার দিয়ে ' + (snake ? 'সাপকে' : 'কুমিরকে') + ' হারিয়ে বেঁচে গেলে!' : 'কুমির কামড় দিয়ে অনেক পেছনে ছুড়ে ফেলল!', e.win ? 3000 : 2600, 'scene');
        break;
      }
      case 'curse': {
        const n = (e.from - e.to).toLocaleString('bn-BD');
        SFX.curse(); tell(V.players[e.by].name + ' curses ' + P.name + '!', 'Back from ' + e.from + ' to ' + e.to + '.');
        await label(BN.curse[0], 'curse', P.name + ' ' + n + ' ঘর পিছিয়ে গেল!', 2100); if (me !== run) return;
        const ms = calmMotion ? 60 : 900; board.speed(ms); T.pos = e.to; T.stuck = false; board.place(V); await wait(ms + 120); break;
      }
      case 'roam':
        tell('The moving snake is on the move!', 'Now on ' + e.head + ', down to ' + e.to + '.'); SFX.hiss(); board.vanish(); await wait(500); if (me !== run) return;
        delete V.cells[e.from]; V.cells[e.head] = { t: 'roam', to: e.to }; board.place(V); await wait(1200); break;
      case 'free': T.stuck = false; board.place(V); tell(e.text); await wait(600); break;
      case 'turn': V.cur = e.p; drawPlayers(); if (mine(e.p)) SFX.turn(); break;
      case 'finish':
        SFX.win(); V.ranks = (V.ranks || []).concat(e.p); drawPlayers(); tell(P.name + ' finishes ' + PLACE[e.place] + '!');
        await label(PLACE[e.place] + ' place!', face(P, 'big'), P.name, 2200); break;
    }
  }
  async function label(title, pic, text, ms, cls) {
    const l = $('label'), me = run; l.hidden = true; l.getBoundingClientRect(); l.textContent = ''; l.className = cls || '';
    l.append(typeof pic === 'string' ? icon(pic, 52) : pic, h('div', {}, h('strong', { lang: 'bn' }, title), h('span', { lang: 'bn' }, text)));
    l.hidden = false; await wait(ms); if (me === run) l.hidden = true;
  }

  /* ---------- players, dice, choices ---------- */
  const board = new Board($('board')), stage = document.querySelector('.stage');
  const fit = () => board.fit(stage.clientWidth, stage.clientHeight);
  if (self.ResizeObserver) new ResizeObserver(fit).observe(stage); else addEventListener('resize', fit);
  const color = i => LOOKS[V.players[i].look].color;
  function drawPlayers() {
    const ul = $('players'); ul.textContent = '';
    V.players.forEach((p, i) => {
      const s = lobby && lobby.seats[i], off = !!s && !s.online, pips = h('span', { className: 'pips' });
      const home = p.tokens.filter(t => t.pos === E.GOAL).length;
      const rank = (V.ranks || []).indexOf(i);
      if (rank >= 0) pips.append(h('strong', {}, PLACE[rank + 1])); else if (off) pips.append('away'); else p.tokens.slice().sort((a, b) => b.pos - a.pos).forEach(t => pips.append(h('i', { className: t.pos === E.GOAL ? 'home' : t.pos ? 'out' : '' })));
      ul.append(h('li', { className: (i === V.cur ? 'now' : '') + (p.swords && rank < 0 ? ' armed' : '') + (off ? ' off' : ''), style: '--c:' + color(i), 'aria-label': p.name + ', ' + home + ' of ' + p.tokens.length + ' home' + (p.swords ? ', ' + p.swords + (p.swords > 1 ? ' swords' : ' sword') : '') + (rank >= 0 ? ', finished ' + PLACE[rank + 1] : '') + (off ? ', away' : '') },
        h('b', {}, s && mine(i) && s.kind !== 'local' ? 'You' : p.name), pips, p.swords && rank < 0 ? h('span', { className: 'swords' }, icon('sword', 13), String(p.swords)) : null));
    });
  }
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  let lastDie = 6;
  function drawDie(n, cls) {
    const b = $('die'), d = h('span', { className: 'd6 l' + V.players[V.cur].look, style: '--c:' + color(V.cur) });
    for (let i = 0; i < 9; i++) d.append(h('i', { className: PIPS[n].indexOf(i) >= 0 ? 'on' : '' }));
    lastDie = n; b.textContent = ''; b.className = cls || ''; b.append(d);
  }
  const act = a => { if (sent || playing) return; sent = true; clearInterval(clock); room.mine(a); if (sent) drawDock(); setTimeout(() => { if (sent && !playing && V) { sent = false; drawDock(); } }, 4000); };

  function drawDock() {
    const me = V.cur, P = V.players[me], my = mine(me) && !playing && !sent && V.phase !== 'over', ch = $('choices');
    ch.textContent = ''; clearInterval(clock); board.onToken = null;
    $('dock').classList.toggle('mine', my); $('dock').classList.toggle('picking', my && V.phase !== 'roll'); $('dock').style.setProperty('--c', color(me));
    const can = [], ready = my && V.phase === 'roll';
    if (!playing) {
      const who = lobby && lobby.mine.length > 1 ? P.name + ', ' : '', up = s => (who ? who + s : s[0].toUpperCase() + s.slice(1));
      let title = P.name + '’s turn', sub = '';
      if (V.phase === 'over') title = 'Game over';
      else if (ready) { title = up('your turn!'); sub = V.tries ? 'No 6 yet. Try ' + (V.tries + 1) + ' of ' + E.TRIES : 'Tap the dice to roll'; }
      else if (my && V.phase === 'curse') {
        title = up('curse someone'); sub = 'Who gets the curse?';
        const cast = p => act({ a: 'curse', p: p });
        E.victims(V, me).forEach(v => {
          const o = V.players[v.p]; can.push(v.p + '.' + v.t);
          ch.append(h('button', { type: 'button', className: 'pick victim', style: '--c:' + color(v.p), onclick: () => cast(v.p), 'aria-label': 'Curse ' + o.name + ': from ' + v.from + ' to ' + v.to }, face(o), v.from + '→' + v.to));
        });
        board.onToken = id => cast(+id.split('.')[0]);
      } else if (my) {
        title = up('pick a token'); const seen = {};
        E.movable(V, me, V.die).forEach(i => {
          const t = P.tokens[i]; if (t.pos) can.push(me + '.' + i);
          const key = t.pos + (t.stuck ? 'q' : ''); if (seen[key]) return; seen[key] = 1;
          const to = t.pos ? Math.min(E.GOAL, t.pos + V.die) : 1, c = V.cells[to];
          ch.append(h('button', { type: 'button', className: 'pick', onclick: () => act({ a: 'move', t: i }), 'aria-label': t.pos ? 'Move from ' + t.pos + ' to ' + to + (c ? ', ' + E.CELLS[c.t].name : '') : 'Bring a token out' }, h('span', {}, t.pos ? t.pos + '→' + (to === E.GOAL ? '100' : to) : 'New'), t.pos && c ? icon(c.t, 18) : null));
        });
        board.onToken = id => act({ a: 'move', t: +id.split('.')[1] });
      }
      drawDie(V.die || lastDie, V.die ? 'shown' : '');
      $('status').textContent = title; $('sub').textContent = sub;
      if (my && limit) {
        let left = limit;
        clock = setInterval(() => { if (--left <= 15 && left >= 0) $('sub').textContent = 'Playing for you in ' + left + 's'; }, 1000);
      }
    }
    const b = $('die'); b.disabled = !ready; b.classList.toggle('ready', ready); b.onclick = ready ? () => act({ a: 'roll' }) : null;
    board.place(V, can);
  }

  function drawOver() {
    const d = $('over'), box = d.firstElementChild, win = V.ranks[0], W = V.players[win]; box.textContent = '';
    const ol = h('ul'); V.ranks.forEach((i, k) => { const p = V.players[i]; ol.append(h('li', {}, face(p), p.name, h('span', {}, PLACE[k + 1]))); });
    box.append(face(W, 'big'), h('h2', {}, mine(win) && lobby.mine.length === 1 ? 'You win!' : W.name + ' wins!'), ol,
      room && room.isHost ? h('button', { type: 'button', className: 'btn main', onclick: () => { d.close(); room.again(); } }, 'Play again') : h('p', { className: 'msg' }, 'Waiting for the host to play again…'),
      h('button', { type: 'button', className: 'link', onclick: () => leave() }, 'Leave room'));
    if (!d.open) d.showModal();
  }

  /* ---------- help ---------- */
  document.querySelectorAll('.cellList').forEach(l => { for (const t in BN) l.append(h('div', {}, icon(t, 36), h('dt', {}, BN[t][0]), h('dd', {}, BN[t][1]))); });
  document.querySelector('#guide .rules').append(...Array.from(document.querySelector('#home .rules').children, n => n.cloneNode(true)));
  document.querySelectorAll('[data-guide]').forEach(b => { b.onclick = () => { if ($('menu').open) $('menu').close(); $('guide').showModal(); $('guide').scrollTop = 0; }; });
  $('menuOpen').onclick = () => $('menu').showModal();
  ['guide', 'menu'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); }));
  let tip = 0;
  board.onCell = n => {
    const o = V && V.cells[n]; if (!o || playing) return;
    const l = $('label'); l.textContent = ''; l.className = ''; l.append(icon(o.t, 52), h('div', {}, h('strong', { lang: 'bn' }, BN[o.t][0]), h('span', { lang: 'bn' }, BN[o.t][1])));
    l.hidden = false; clearTimeout(tip); tip = setTimeout(() => { if (!playing) l.hidden = true; }, 3000);
  };

  /* ---------- full screen and rotation ---------- */
  const root = document.documentElement, turn = screen.orientation, touch = matchMedia('(pointer: coarse)').matches;
  const goFull = root.requestFullscreen || root.webkitRequestFullscreen, fullNow = () => document.fullscreenElement || document.webkitFullscreenElement;
  const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
  function drawFull() {
    const on = !!fullNow();
    document.body.classList.toggle('full', on || installed);
    $('full').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); $('full').title = on ? 'Exit full screen' : 'Full screen';
    // Browsers only let a page turn the screen while it is full screen, and only on phones and tablets.
    $('rotate').hidden = !((on || installed) && touch && turn && turn.lock);
  }
  $('full').hidden = installed;
  $('full').onclick = async () => {
    if (!goFull) { $('iosTip').hidden = false; $('menu').showModal(); return; }
    try { if (fullNow()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else await goFull.call(root); } catch (e) { /* refused */ }
    drawFull();
  };
  $('rotate').onclick = async () => {
    $('menu').close();
    try { await turn.lock(innerWidth > innerHeight ? 'portrait' : 'landscape'); } catch (e) { $('rotate').hidden = true; $('sub').textContent = 'Turn your phone to rotate.'; }
  };
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(e => document.addEventListener(e, drawFull));
  $('iosTip').hidden = !!goFull || installed;
  drawFull();

  /* ---------- start ---------- */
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
