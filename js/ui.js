/* Snake Ludo – screens, animation and sound. */
(function () {
  'use strict';
  const E = self.Engine, R = self.Rooms, { Board, LOOKS, icon, emblem } = self.BoardView;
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

  /* ---------- environments ---------- */
  const THEMES = self.THEMES, ENVS = Object.keys(THEMES);
  let env = 'classic', chosen = R.store.get(localStorage, 'sl-env');   // what is on screen, and what the start page is set to
  if (ENVS.indexOf(chosen) < 0) chosen = 'classic';
  const cell = (t, e) => THEMES[e || env].cells[t], pic = (t, size) => icon(t, size, env), nameOf = t => cell(t)[1].toLowerCase();
  // What a cell does, in Bangla: shown on the start page and in the help. The pop-ups in the game only give the name.
  const explain = (t, e) => cell(t, e)[3].replace('{curse}', () => E.LAYOUTS[e || env].curse[0].toLocaleString('bn-BD'));
  // Fill a rules page with one board's rules.
  function teach(box, e) {
    const list = box.querySelector('.cellList'); box.dataset.env = e; list.textContent = '';
    const T = THEMES[e], mouth = box.querySelector('.mouth'); mouth.textContent = T.mouth || ''; mouth.parentNode.hidden = !T.mouth;
    box.querySelectorAll('.rules .own').forEach(li => li.remove()); (T.rules || []).forEach(r => box.querySelector('.rules').append(h('li', { className: 'own' }, r)));
    const first = {}; for (const c in T.crews) first[E.CREWS[c][0]] = c;
    for (const t in T.cells) {
      const c = first[t]; if (c) list.append(h('div', { className: 'crew' }, self.SPACE.alien(c, 50), h('dt', {}, T.crews[c].bn), h('dd', {}, T.crews[c].text)));
      list.append(h('div', {}, icon(t, 36, e), h('dt', {}, cell(t, e)[2]), h('dd', {}, explain(t, e))));
    }
  }
  // The start page shows one board's rules at a time; looking at the other board's does not change the game.
  const read = e => { tick('ruleEnv', e); teach($('learn'), e); };
  function wear(e) {
    if (ENVS.indexOf(e) < 0 || (e === env && document.documentElement.dataset.env)) return;
    env = e; document.documentElement.dataset.env = e; self.PLANET.show(!!THEMES[e].picture); teach($('guide'), e);
  }
  function envPicker(box, name, choose, short) {
    ENVS.forEach(e => box.append(h('label', {}, h('input', { type: 'radio', name: name, value: e, onchange: () => choose(e) }),
      h('span', { 'data-env': e }, emblem(e, short ? 24 : 44), short ? THEMES[e].bn : h('b', {}, THEMES[e].name)))));
  }
  const tick = (name, v) => document.querySelectorAll('[name=' + name + ']').forEach(r => { r.checked = r.value === String(v); });
  document.querySelector('#guide .rules').append(...Array.from(document.querySelector('#home .rules').children, n => n.cloneNode(true)));
  envPicker($('homeEnvs'), 'homeEnv', e => { chosen = e; R.store.set(localStorage, 'sl-env', e); wear(e); read(e); });
  envPicker($('optEnv'), 'env', e => room.setOpts({ env: e }));
  envPicker($('ruleEnvs'), 'ruleEnv', read, true);
  tick('homeEnv', chosen); wear(chosen); read(chosen);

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
    launch: () => { tone(60, 0, 1.5, 'sawtooth', .09, 420); tone(90, .45, 1.2, 'square', .04, 700); for (let i = 0; i < 12; i++) tone(300 + Math.random() * 900, i * .11, .1, 'sawtooth', .02); },
    pop: () => tone(300, 0, .12, 'sine', .09, 900), gulp: () => { tone(500, 0, .35, 'sine', .14, 90); tone(120, .3, .2, 'square', .05, 60); }, goo: () => [220, 180, 240].forEach((f, i) => tone(f, i * .09, .14, 'sine', .12, f * .6)),
    zap: () => { for (let i = 0; i < 4; i++) tone(1900 - i * 250, i * .08, .1, 'sawtooth', .06, 300); }, warp: () => { tone(240, 0, .6, 'sine', .11, 1500); tone(1500, .55, .5, 'sine', .09, 240); },
    boom: () => { tone(140, 0, .8, 'sawtooth', .13, 35); tone(75, 0, .9, 'square', .09, 30); }, ufo: () => { for (let i = 0; i < 7; i++) tone(i % 2 ? 620 : 480, i * .17, .2, 'sine', .08, i % 2 ? 480 : 620); },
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
  function create() { const n = myName(); if (n) enter(ui => { const host = new R.Host(ui, n); host.setOpts({ env: chosen }); return host; }); }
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
    show('home'); wear(chosen); read(chosen); note(why);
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
    wear(lobby.opts.env); tick('env', lobby.opts.env);
    show('lobby'); drawNet();
    const host = room && room.isHost, ul = $('seats'); ul.textContent = '';
    lobby.seats.forEach((s, i) => ul.append(h('li', {}, face(s), s.name, h('span', { className: 'kind' }, mine(i) && s.kind !== 'local' ? 'You' : KIND[s.kind]),
      host && i > 0 && h('button', { type: 'button', 'aria-label': 'Remove ' + s.name, onclick: () => room.remove(i) }, '×'))));
    $('optEnv').disabled = !host;
    const n = lobby.seats.length;
    $('start').disabled = n < 2; $('addBot').disabled = $('addLocal').disabled = n >= R.MAX;
    $('startNote').textContent = host ? (n < 2 ? 'Invite a friend or add a computer player.' : '') : 'Waiting for ' + lobby.seats[0].name + ' to start the game…';
  }
  $('addBot').onclick = () => room.addBot();
  $('addLocal').onclick = () => { const n = prompt('Name of the player sharing this device:'); if (n !== null) room.addLocal(n); };
  $('start').onclick = () => room.start();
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
        run++; queue = []; playing = false; V = final = m.state; wear(V.opts.env); $('label').hidden = true;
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
  const FLY = { slide: 900, float: 1000, dash: 400, warp: 600, throw: 900, worm: 500, rocket: 1200 };
  const PLACE = ['', '1st', '2nd', '3rd', '4th'];
  const GOOD = { curse: 1, sword: 1, balloon: 1, star: 1, bird: 1, boost: 1, swap: 1, rocket: 1 };
  async function show1(e, me) {
    const P = e.p != null ? V.players[e.p] : null, T = P && P.token;
    const tell = (a, b) => { $('status').textContent = a; $('sub').textContent = b || ''; };
    switch (e.e) {
      case 'roll':
        V.cur = e.p; V.die = e.d; tell(P.name + ' rolls…');
        SFX.roll(); drawDie(1 + Math.floor(Math.random() * 6), 'tumble'); await wait(450); if (me !== run) return;
        drawDie(e.d, 'shown'); tell(P.name + ' rolled ' + e.d, e.step == null || e.step === e.d || !T.pos ? '' : e.step < 0 ? 'Backwards! The baby alien is steering.' : 'Slimed: only ' + e.step + '.'); await wait(400); break;
      case 'walk':
        board.speed(calmMotion ? 1 : 150); board.arriving = e.p;
        for (let n = e.from; n !== e.to;) { n += e.to > e.from ? 1 : -1; T.pos = n; board.place(V); board.hop(e.p); SFX.step(); await wait(180); if (me !== run) return; }
        drawPlayers(); break;
      case 'out': T.pos = 1; board.speed(300); board.place(V); SFX.good(); drawPlayers(); tell(P.name + ' is on the board!'); await wait(550); break;
      case 'fly': {
        if (e.how === 'worm') {
          board.sink(e.p, true); SFX.gulp(); await wait(500); if (me !== run) return;
          board.speed(1); T.pos = e.to; board.place(V); drawPlayers(); await wait(120); board.sink(e.p, false); SFX.pop(); await wait(500); break;
        }
        const up = e.how === 'rocket', pad = T.pos;
        if (up) { board.launch(e.p, pad, e.to); SFX.launch(); if (!calmMotion) { board.shiver(e.p, true); await wait(500); if (me !== run) return; board.shiver(e.p, false); } }
        const ms = calmMotion ? 60 : FLY[e.how]; board.speed(ms); T.pos = e.to; board.place(V); drawPlayers(); await wait(ms + 120); if (up && me === run) { board.land(e.p, pad); board.burst('warp', e.to); } break; }
      case 'card':
        SFX[GOOD[e.type] ? 'good' : 'bad'](); tell(P.name + ': ' + cell(e.type)[1], e.text);
        await (THEMES[env].crews ? detail(e.type, e.type === 'rocket' ? 1500 : 3000) : label(cell(e.type)[2], e.type, '', 1300)); break;
      case 'dodge':
        SFX.good(); tell(P.name + ' is safe from the ' + nameOf(e.type) + '!', 'A 6 gives another roll, so it doesn’t count.');
        await label('সুরক্ষিত!', e.type, '', 1300); break;
      /* space */
      case 'fx': T.fx = e.fx; board.place(V); if (e.fx) { SFX.goo(); await wait(500); } break;
      case 'zap': SFX.zap(); board.burst('zap', e.at); await wait(900); break;
      case 'swap': {
        const o = V.players[e.q].token; SFX.warp(); [[e.p, e.a], [e.q, e.b]].forEach(x => { board.burst('warp', x[1]); board.sink(x[0], true); }); await wait(550); if (me !== run) return;
        board.speed(1); T.pos = e.b; o.pos = e.a; board.place(V); drawPlayers(); await wait(120); board.sink(e.p, false); board.sink(e.q, false); await wait(600); break;
      }
      case 'blast': {
        const hit = []; for (let n = Math.max(1, e.at - E.NOVA); n <= Math.min(E.GOAL - 1, e.at + E.NOVA); n++) hit.push(n);
        SFX.boom(); board.burst('blast', e.at, hit); await wait(350); if (me !== run) return;
        board.speed(calmMotion ? 60 : 800); e.hits.forEach(x => { V.players[x.p].token.pos = x.to; }); board.place(V); drawPlayers(); await wait(1000); break;
      }
      case 'wave': {
        const A = THEMES[env].crews[e.crew]; V.visit = { crew: e.crew, n: e.n };
        tell(e.n === 1 ? 'The ' + A.name + ' aliens are here!' : 'The ' + A.name + ' drop more traps!', 'Round ' + e.n + ' of ' + E.VISIT);
        board.fleet(V);
        if (e.n === 1) { SFX.ufo(); await label(A.bn + ' এসেছে!', self.SPACE.saucer(e.crew, 150, E.VISIT), A.hello, 3000, 'aliens'); if (me !== run) return; }
        for (const a of e.add) {
          board.aim(a.n, true); await wait(calmMotion ? 60 : 270); if (me !== run) return;
          V.cells[a.n] = { t: a.t }; board.place(V); SFX.pop(); await wait(calmMotion ? 20 : 110); if (me !== run) return;
        }
        board.park(V); await wait(350); break;
      }
      case 'peace':
        tell('The aliens are gone!', 'One round of peace.'); SFX.good(); V.visit = null; for (const n in V.cells) if (V.cells[n].t !== 'rocket') delete V.cells[n]; board.place(V);
        await label('শান্তি!', emblem('space', 52), '', 1200); break;
      case 'guard': T.guard = e.n; board.place(V); if (e.n) await wait(300); break;
      case 'saved':
        SFX.good(); tell(P.name + ' is protected from the ' + nameOf(e.type) + '!', 'The lucky bird’s light keeps you safe.');
        await label('সুরক্ষিত!', 'bird', '', 1300); break;
      case 'sixes': {
        const same = T.pos === e.to, bn = e.to.toLocaleString('bn-BD');
        SFX.bad(); tell(P.name + ' rolled three 6s in a row!', e.to ? (same ? 'Stays on ' : 'Back to ') + e.to + ', and the turn ends.' : 'Back to the start.');
        await label('পরপর তিনটি ৬!', h('div', { className: 'three' }, dieFace(6, P), dieFace(6, P), dieFace(6, P)), P.name + (!e.to ? ' আবার শুরুতে ফিরে গেল!' : same ? ' ' + bn + ' নম্বর ঘরেই থাকবে।' : ' আগের জায়গায়, ' + bn + ' নম্বর ঘরে ফিরে গেল!'), 2700, 'sixes'); if (me !== run) return;
        board.speed(same ? 60 : FLY.slide); T.pos = e.to; T.stuck = e.stuck; board.place(V); drawPlayers(); await wait(same ? 200 : FLY.slide + 200); break;
      }
      case 'say': tell(e.text); await wait(1000); break;
      case 'stick': T.stuck = true; board.place(V); break;
      case 'arm': P.swords = e.n; drawPlayers(); break;
      case 'fight': {
        const look = THEMES[env];
        tell(P.name + (e.win ? ' beats the ' + nameOf(e.foe) + '!' : ' is bitten!'), e.win ? (e.left ? look.blades + ' left: ' + e.left : 'That was the last one.') : 'Thrown back to ' + e.to + '.');
        SFX[e.win ? 'slash' : 'bite']();
        if (e.win) { P.swords = e.left; drawPlayers(); }
        await label(cell(e.foe)[2], self.FightScene(e.foe, e.win, LOOKS[P.look].color, Array.from(P.name)[0].toUpperCase(), P.look === 2, look.fight), e.win ? look.won[e.foe] : look.bitten, e.win ? 3000 : 2600, 'scene');
        break;
      }
      case 'curse': {
        const n = (e.from - e.to).toLocaleString('bn-BD');
        SFX.curse(); tell(V.players[e.by].name + ' curses ' + P.name + '!', 'Back from ' + e.from + ' to ' + e.to + '.');
        await label(cell('curse')[2], 'curse', P.name + ' ' + n + ' ঘর পিছিয়ে গেল!', 2100); if (me !== run) return;
        const ms = calmMotion ? 60 : 900; board.speed(ms); T.pos = e.to; T.stuck = false; board.place(V); drawPlayers(); await wait(ms + 120); break;
      }
      case 'roam':
        tell('The ' + nameOf('roam') + ' is on the move!', 'Now on ' + e.head + ', down to ' + e.to + '.'); SFX.hiss(); board.vanish(); await wait(500); if (me !== run) return;
        delete V.cells[e.from]; V.cells[e.head] = { t: 'roam', to: e.to }; board.place(V); await wait(1200); break;
      case 'free': T.stuck = false; board.place(V); tell(e.text); await wait(600); break;
      case 'turn': V.cur = e.p; drawPlayers(); if (mine(e.p)) SFX.turn(); break;
      case 'finish':
        SFX.win(); V.ranks = (V.ranks || []).concat(e.p); drawPlayers(); tell(P.name + ' finishes ' + PLACE[e.place] + '!');
        await label(PLACE[e.place] + ' place!', face(P, 'big'), P.name, 2200); board.arriving = -1; board.place(V); break;
    }
  }
  // On the alien planet a pop-up tells what the cell does; the other boards show only its name.
  const detail = (t, ms) => label(cell(t)[2], pic(t, 92), explain(t, env), ms, 'threat t-' + t);
  async function label(title, art, text, ms, cls) {
    const l = $('label'), me = run; l.hidden = true; l.getBoundingClientRect(); l.textContent = ''; l.className = cls || '';
    l.append(typeof art === 'string' ? pic(art, 52) : art, h('div', {}, h('strong', { lang: 'bn' }, title), text ? h('span', { lang: 'bn' }, text) : null));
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
      const rank = (V.ranks || []).indexOf(i);
      if (rank >= 0) pips.append(h('strong', {}, PLACE[rank + 1])); else if (off) pips.append('away'); else pips.append(h('i', { className: p.token.pos ? 'out' : '' }), String(p.token.pos || (p.swords ? '' : 'Start')));
      if (p.swords && rank < 0) pips.append(h('span', { className: 'swords' }, pic('sword', 12), String(p.swords)));
      ul.append(h('li', { className: (i === V.cur ? 'now' : '') + (off ? ' off' : ''), style: '--c:' + color(i), 'aria-label': p.name + ', ' + (p.token.pos ? 'on ' + p.token.pos : 'at the start') + (p.swords ? ', ' + THEMES[env].blades.toLowerCase() + ': ' + p.swords : '') + (rank >= 0 ? ', finished ' + PLACE[rank + 1] : '') + (off ? ', away' : '') },
        h('b', {}, s && mine(i) && s.kind !== 'local' ? 'You' : p.name), pips));
    });
  }
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  let lastDie = 6;
  function dieFace(n, p) {
    const d = h('span', { className: 'd6 l' + p.look, style: '--c:' + LOOKS[p.look].color });
    for (let i = 0; i < 9; i++) d.append(h('i', { className: PIPS[n].indexOf(i) >= 0 ? 'on' : '' }));
    return d;
  }
  function drawDie(n, cls) {
    const b = $('die');
    lastDie = n; b.textContent = ''; b.className = cls || ''; b.append(dieFace(n, V.players[V.cur]));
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
      else if (ready) { title = up('your turn!'); sub = V.tries ? 'No 6 yet. Try ' + (V.tries + 1) + ' of ' + E.TRIES : V.sixes === 2 ? 'Two 6s! One more takes you back' : P.token.guard ? (P.token.guard > 1 ? 'Protected for 2 rolls' : 'Protected for this roll') : P.token.fx === 'slime' ? 'Slimed: this roll counts half' : P.token.fx === 'egg' ? 'Baby alien: this roll goes backwards' : 'Tap the dice to roll'; }
      else if (my) {
        title = up('curse someone'); sub = 'Who gets the curse?';
        const cast = p => act({ a: 'curse', p: p });
        E.victims(V, me).forEach(v => {
          const o = V.players[v.p]; can.push(v.p);
          ch.append(h('button', { type: 'button', className: 'pick victim', style: '--c:' + color(v.p), onclick: () => cast(v.p), 'aria-label': 'Curse ' + o.name + ': from ' + v.from + ' to ' + v.to }, face(o), v.from + '→' + v.to));
        });
        board.onToken = cast;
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
  document.querySelectorAll('[data-guide]').forEach(b => { b.onclick = () => { if ($('menu').open) $('menu').close(); $('guide').showModal(); $('guide').scrollTop = 0; }; });
  $('menuOpen').onclick = () => $('menu').showModal();
  ['guide', 'menu'].forEach(id => $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); }));
  let tip = 0;
  board.onCell = n => {
    const o = V && V.cells[n]; if (!o || playing) return;
    const l = $('label'), full = !!THEMES[env].crews; l.textContent = ''; l.className = full ? 'threat t-' + o.t : '';
    l.append(pic(o.t, full ? 92 : 52), h('div', {}, h('strong', { lang: 'bn' }, cell(o.t)[2]), full ? h('span', { lang: 'bn' }, explain(o.t, env)) : null));
    l.hidden = false; clearTimeout(tip); tip = setTimeout(() => { if (!playing) l.hidden = true; }, full ? 5000 : 3000);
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
