/* Snake Ludo for Android – what the app adds around the shared game in js/: its start page, offline games,
   sheets instead of browser pop-ups, vibration, the Back button and coming back to a game after the app was closed.
   Loaded before js/ui.js. `Native` is the Kotlin side (MainActivity.kt); without it the page also runs in a browser. */
(function () {
  'use strict';
  const R = self.Rooms, E = self.Engine, ENVS = Object.keys(self.THEMES), $ = id => document.getElementById(id);
  const SITE = 'https://shishiracharjee.github.io/snake-ludo/';   // invites open here for friends without the app
  const KEEP = 10 * 60000;   // an online room is not worth coming back to after this long
  const native = (what, ...a) => { try { if (self.Native && self.Native[what]) return self.Native[what](...a); } catch (e) { /* an older app */ } };
  let solo = false, wanted = false, host = null, screenNow = 'home';

  /* ---------- the session outlives the app being closed ---------- */
  const { get, set } = R.store, kept = (area, k) => (area === sessionStorage ? [localStorage, 'app:' + k] : [area, k]);
  R.store.get = (area, k) => {
    const [a, key] = kept(area, k), v = get(a, key);
    if (k === 'sl13-host' && v && !(v.S && v.S.phase !== 'over' && (v.solo || Date.now() - v.at < KEEP))) return null;
    return v;
  };
  R.store.set = (area, k, v) => { const [a, key] = kept(area, k); set(a, key, k === 'sl13-host' && v ? Object.assign({ solo: solo, at: Date.now() }, v) : v); };
  const mark = (code) => R.store.set(localStorage, 'app-guest', code ? { code: code, at: Date.now() } : null);
  (function () {
    const g = R.store.get(localStorage, 'app-guest');
    if (!location.hash && g && Date.now() - g.at < KEEP && R.hasSeat(g.code)) history.replaceState(null, '', '#' + g.code);
  })();

  /* ---------- offline games are a room that never goes online ---------- */
  const mode = on => { solo = on; document.body.classList.toggle('solo', on); native('online', !on); };
  const ended = () => { host = null; mark(''); native('online', false); };
  const Host = R.Host, Guest = R.Guest;
  R.Host = class extends Host {
    constructor(ui, name, saved) { mode(saved ? !!saved.solo : wanted); super(ui, name, saved); host = this; }
    open() { if (!solo) super.open(); }
    leave() { super.leave(); ended(); }
  };
  R.Guest = class extends Guest {
    constructor(ui, name, code) { mode(false); super(ui, name, code); }
    leave() { super.leave(); ended(); }
  };

  self.SL_SKIN = { invite: 'Send invite', hostNote: 'Your phone runs the game, so keep the app open.' };

  /* ---------- vibration and confetti ---------- */
  let buzzOn = R.store.get(localStorage, 'app-buzz') !== false;
  const buzz = kind => { if (buzzOn) native('haptic', kind); };
  function confetti() {
    const box = $('confetti'); box.textContent = '';
    for (let i = 0; i < 46; i++) {
      const b = document.createElement('i'), side = i % 2 ? 1 : -1;
      b.style.cssText = '--x:' + side * (8 + Math.random() * 44) + 'vw;--y:' + -(34 + Math.random() * 40) + 'vh;--r:' + (Math.random() * 1400 - 700) + 'deg;--d:' + (Math.random() * .3).toFixed(2) + 's;background:' + ['#ffd02e', '#e5322d', '#1668dc', '#0c9a4b', '#fff'][i % 5];
      box.append(b);
    }
    setTimeout(() => { box.textContent = ''; }, 3600);
  }
  const FEEL = { roll: 'tick', out: 'good', curse: 'bad', blast: 'bad', zap: 'bad', finish: 'win' };
  const NICE = { sword: 1, balloon: 1, star: 1, bird: 1, boost: 1, rocket: 1, curse: 1 };
  addEventListener('sl-event', ev => {
    const { e, mine } = ev.detail;
    if (e.e === 'finish' && e.place === 1) confetti();
    if (e.e === 'blast' || (mine && FEEL[e.e])) buzz(FEEL[e.e]);
    else if (mine && e.e === 'turn') buzz('turn');
    else if (mine && e.e === 'card') buzz(NICE[e.type] ? 'good' : 'bad');
    else if (mine && e.e === 'fight') setTimeout(() => buzz(e.win ? 'good' : 'bad'), 1100);
  });

  /* ---------- recorded sounds: dice, bad, sword, chest and bonus, from android/music; without one, js/ui.js makes its own ---------- */
  const clips = {}, Ctx = self.AudioContext, speaker = Ctx && new Ctx();
  if (speaker) {
    ['dice', 'bad', 'sword', 'chest', 'bonus'].forEach(n => fetch('sound/' + n + '.mp3').then(r => (r.ok ? r.arrayBuffer() : null)).then(b => (b && b.byteLength ? speaker.decodeAudioData(b) : null)).then(d => { if (d) clips[n] = d; }).catch(() => { /* not there */ }));
    addEventListener('pointerdown', () => { if (speaker.state === 'suspended') speaker.resume(); }, { passive: true });
  }
  self.SL_SKIN.clip = (name, delay) => {
    if (!clips[name] || speaker.state !== 'running') return false;
    const s = speaker.createBufferSource(); s.buffer = clips[name]; s.connect(speaker.destination); s.start(speaker.currentTime + delay); return true;
  };
  Object.assign(self.BoardView.Board.prototype, { wide: 1.8, tall: 2.15 });

  /* ---------- theme song: on every screen but the game, if android/music/theme.mp3 was there at build time ---------- */
  const song = new Audio(); let fade = 0;
  song.loop = true;
  function tune() {
    if (!song.src) return;
    const on = $('sound').getAttribute('aria-pressed') === 'true' && screenNow !== 'game' && !document.hidden;
    clearInterval(fade);
    if (on) { song.volume = .5; song.play().catch(() => { /* a browser waits for the first tap */ }); }
    else if (screenNow !== 'game' || document.hidden || song.paused) song.pause();
    else fade = setInterval(() => { if (song.volume > .06) song.volume -= .05; else { clearInterval(fade); song.pause(); song.currentTime = 0; } }, 60);
  }
  // Loaded whole, so that it can start over without a server that knows how to send parts of a file.
  fetch('sound/theme.mp3').then(r => (r.ok ? r.blob() : null)).then(b => { if (b && b.size) { song.src = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); tune(); } }).catch(() => { /* no song */ });
  addEventListener('pointerdown', () => { if (song.paused) tune(); }, { passive: true });

  /* ---------- lobby ---------- */
  addEventListener('sl-lobby', ev => {
    const L = ev.detail, code = $('lobbyCode'), seats = $('seats');
    shut();
    $('lobbyTitle').textContent = solo ? 'On this phone' : 'Room';
    code.textContent = ''; code.setAttribute('aria-label', L.code.split('').join(' '));
    L.code.split('').forEach(c => { const i = document.createElement('i'); i.textContent = c; code.append(i); });
    for (let i = L.seats.length; i < R.MAX; i++) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Free seat'; seats.append(li); }
    if (!host && !document.body.classList.contains('host')) mark(L.code);
    if (!document.body.classList.contains('host')) return;
    $('startNote').textContent = L.seats.length < 2 ? (solo ? 'Add one more player to start.' : 'Invite a friend or add a computer player.') : '';
  });

  /* ---------- sheets ---------- */
  function shut() { document.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  function ask(title, text, yes, done, input) {
    $('askTitle').textContent = title; $('askText').textContent = text; $('askYes').textContent = yes;
    $('askInput').hidden = !input; $('askInput').value = '';
    const d = $('ask'); d.returnValue = 'no';
    d.onclose = () => { if (d.returnValue === 'yes') done($('askInput').value); };
    d.showModal(); if (input) $('askInput').focus();
  }

  // Everything below needs js/ui.js to have set up its own buttons first.
  addEventListener('DOMContentLoaded', () => {
    const boxes = Array.from(document.querySelectorAll('dialog'));
    document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
    boxes.forEach(d => { if (d.id !== 'over') d.addEventListener('click', e => { if (e.target === d) d.close(); }); });

    /* home */
    $('scene').innerHTML = ENVS.map(e => self.WORLDS[e]).join('');
    const wide = matchMedia('(min-aspect-ratio: 1/1)'), pan = () => document.querySelectorAll('.world').forEach(w => w.setAttribute('preserveAspectRatio', wide.matches ? 'xMidYMid slice' : 'xMidYMax slice'));
    wide.addEventListener('change', pan); pan();
    const name = $('name'), msg = $('homeMsg'), entry = $('entry');
    const drawMe = () => { const n = R.cleanName(name.value); $('meFace').textContent = n ? Array.from(n)[0].toUpperCase() : '?'; };
    name.addEventListener('input', drawMe); drawMe();
    name.addEventListener('change', () => { const n = R.cleanName(name.value); if (n) { R.store.set(localStorage, 'sl-name', n); if (msg.textContent === 'Type your name first.') msg.textContent = ''; } });
    name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
    const named = () => { if (R.cleanName(name.value)) return true; msg.textContent = 'Type your name first.'; msg.classList.add('bad'); name.focus(); return false; };

    $('playHere').onclick = () => {
      if (!named()) return;
      document.body.classList.remove('invited'); wanted = true; $('create').click(); wanted = false;
      if (host && !host.S) { host.addBot(); host.addBot(); }
    };
    const openJoin = () => {
      if (!named()) return false;
      msg.textContent = ''; $('joinMsg').append(msg); $('joinBox').showModal(); $('code').focus(); return true;
    };
    $('openJoin').onclick = openJoin;
    $('joinBox').addEventListener('close', () => { msg.textContent = ''; entry.insertBefore(msg, $('playHere')); });
    $('code').addEventListener('input', () => { msg.textContent = ''; });
    $('quit').hidden = !self.Native; $('quit').onclick = () => native('quit');
    $('openRules').onclick = () => { $('rulesBox').showModal(); $('rulesBox').scrollTop = 0; };

    const drawSound = () => { $('homeSound').setAttribute('aria-pressed', $('sound').getAttribute('aria-pressed')); };
    $('homeSound').onclick = () => $('sound').click(); $('sound').addEventListener('click', () => { drawSound(); tune(); }); drawSound();
    const drawBuzz = () => { $('buzz').lastElementChild.textContent = buzzOn ? 'Vibration on' : 'Vibration off'; $('buzz').setAttribute('aria-pressed', buzzOn); };
    $('buzz').onclick = () => { buzzOn = !buzzOn; R.store.set(localStorage, 'app-buzz', buzzOn); drawBuzz(); buzz('turn'); }; drawBuzz();
    $('turnScreen').hidden = !self.Native; $('turnScreen').onclick = () => { $('menu').close(); native('rotate'); };

    /* the three boards to swipe through, drawn by the game itself with a few tokens on them */
    const worlds = $('worlds'), radios = ENVS.map(e => document.querySelector('[name=homeEnv][value=' + e + ']'));
    ENVS.forEach(e => {
      const slide = document.createElement('div'), slab = document.createElement('div'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      slide.className = 'slide'; slab.className = 'slab'; slab.append(svg); slide.append(slab); worlds.append(slide);
      const S = E.create([0, 1, 2, 3].map(i => ({ name: 'RAMI'[i], look: i })), { env: e });
      [23, 47, 58, 77].forEach((n, i) => { while (S.cells[n]) n++; S.players[i].token.pos = n; });
      new self.BoardView.Board(svg).place(S);
    });
    const at = () => Math.max(0, radios.findIndex(r => r.checked));
    const slideTo = (i, smooth) => worlds.scrollTo({ left: worlds.children[i].offsetLeft - (worlds.clientWidth - worlds.children[i].offsetWidth) / 2, behavior: smooth ? 'smooth' : 'instant' });
    const mid = () => { const x = worlds.scrollLeft + worlds.clientWidth / 2; let best = 0, d = 1e9; Array.from(worlds.children).forEach((s, i) => { const k = Math.abs(s.offsetLeft + s.offsetWidth / 2 - x); if (k < d) { d = k; best = i; } }); return best; };
    let quiet = 0;
    worlds.addEventListener('scroll', () => { clearTimeout(quiet); quiet = setTimeout(() => { if (screenNow !== 'home') return; const i = mid(); if (i !== at()) { radios[i].click(); buzz('tick'); } }, 90); }, { passive: true });
    worlds.addEventListener('click', e => { const s = e.target.closest('.slide'); if (s) slideTo(Array.from(worlds.children).indexOf(s), true); });
    radios.forEach((r, i) => r.addEventListener('change', () => { if (mid() !== i) slideTo(i, true); }));
    new ResizeObserver(() => { if (worlds.clientWidth) slideTo(at()); }).observe(worlds);

    /* sheets in place of the browser's own prompts */
    const leaveGame = $('gameLeave').onclick, leaveLobby = $('lobbyLeave').onclick;
    const quit = () => {
      $('menu').close();
      ask('Leave this game?', solo ? 'The game ends and is not saved.' : host ? 'You are hosting, so it ends for everyone.' : 'The computer will play for you. You can come back with the same code.', 'Leave', () => { self.confirm = () => true; leaveGame(); });
    };
    $('gameLeave').onclick = quit;
    const back = () => { if (solo || !host || host.seats.every(s => s.kind !== 'remote')) leaveLobby(); else ask('Close this room?', 'Your friends will be sent out.', 'Close room', leaveLobby); };
    $('lobbyLeave').onclick = back;
    $('addLocal').onclick = () => ask('Friend’s name', 'They play on this phone; pass it over when it is their turn.', 'Add', n => { if (host) host.addLocal(n); }, true);
    if (self.Native) Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { const code = d.url.split('#')[1]; native('share', 'Join my Snake Ludo room!\nCode: ' + code + '\n' + SITE + '#' + code); } });

    /* the whole strip rolls the dice, not just the dice */
    $('dock').addEventListener('click', e => { if (!e.target.closest('button') && !$('die').disabled) $('die').click(); });

    /* which screen is showing */
    const look = () => {
      screenNow = ['home', 'lobby', 'game'].find(s => !$(s).hidden); document.body.dataset.screen = screenNow; native('playing', screenNow === 'game'); tune();
      if (screenNow === 'home') { const c = $('code').value; drawMe(); requestAnimationFrame(() => slideTo(at())); if (msg.textContent && c) $('code').select(); }
    };
    ['home', 'lobby', 'game'].forEach(s => new MutationObserver(look).observe($(s), { attributes: true, attributeFilter: ['hidden'] })); look();
    document.addEventListener('visibilitychange', () => { tune(); const g = R.store.get(localStorage, 'app-guest'); if (document.hidden && g) mark(g.code); });

    /* called by MainActivity.kt */
    self.SL_APP = {
      // The Back button. Returns false when there is nothing left to close, so the app goes to the background.
      back() {
        const open = Array.from(document.querySelectorAll('dialog[open]')).filter(d => d.id !== 'over').pop();
        if (open) { open.close(); return true; }
        if ($('over').open) { $('over').close(); leaveLobby(); return true; }
        if (screenNow === 'game') { $('menu').showModal(); return true; }
        if (screenNow === 'lobby') { back(); return true; }
        return false;
      },
      invite(code) {
        code = R.cleanCode(code); if (code.length !== R.CODE_LEN) return;
        if (screenNow !== 'home') { ask('You are already in a game', 'Leave it first, then join room ' + code + '.', 'OK', () => {}); return; }
        shut(); $('code').value = code;
        if (!openJoin()) msg.textContent = 'Type your name, then tap Join room.';
      }
    };
    if (screenNow === 'home' && document.body.classList.contains('invited') && !R.hasSeat($('code').value)) self.SL_APP.invite($('code').value);
    native('ready');
  });
})();
