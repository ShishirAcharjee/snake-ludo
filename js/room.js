/* Snake Ludo – rooms. The player who creates a room is the referee: their browser runs
   the engine and sends the results to everyone else over WebRTC (PeerJS). */
(function () {
  'use strict';
  const E = self.Engine, CFG = self.SL_CONFIG;
  const MAX = 4, ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE_LEN = 5;
  const BOT_NAMES = ['Moti', 'Bijli', 'Raja', 'Golu'];
  const PING = 4000, DEAD = 15000;

  const store = {
    get(area, k) { try { return JSON.parse(area.getItem(k)); } catch (e) { return null; } },
    set(area, k, v) { try { v === null ? area.removeItem(k) : area.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const random = (n, abc) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => abc[v % abc.length]).join('');
  const cleanName = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 14);
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
  const newPeer = id => new self.Peer(id, Object.assign({ debug: 0 }, CFG.PEER));
  const send = (c, m) => { try { if (c && c.open) c.send(JSON.stringify(m)); } catch (e) { /* closing */ } };
  const parse = d => { try { return JSON.parse(d); } catch (e) { return null; } };

  /* ---------- the referee ---------- */
  class Host {
    // ui: { message(m), net(status) }
    constructor(ui, name, saved) {
      this.ui = ui; this.isHost = true; this.timer = 0; this.tries = 0; this.closed = false; this.conns = new Set();
      if (saved) {
        this.code = saved.code; this.opts = saved.opts; this.S = saved.S; if (this.S && !this.S.ranks) this.S.ranks = []; this.seats = saved.seats;
        this.seats.forEach(s => { if (s.kind === 'remote') { s.online = false; s.offAt = Date.now(); } });
      } else {
        this.code = random(CODE_LEN, ALPHABET); this.opts = { capture: false, env: 'classic' }; this.S = null;
        this.seats = [{ kind: 'host', name: cleanName(name) || 'Player 1', look: 0, online: true }];
      }
      this.beat = setInterval(() => this.heartbeat(), PING);
      this.open();
      this.lobby();
      if (this.S) this.sync(null);
    }
    open() {
      if (this.closed) return;
      if (!self.Peer) return this.ui.net('failed');
      this.ui.net('connecting');
      const peer = this.peer = newPeer(CFG.PREFIX + this.code);
      peer.on('open', () => { this.tries = 0; this.ui.net('online'); });
      peer.on('connection', c => this.accept(c));
      peer.on('disconnected', () => { if (!this.closed && !peer.destroyed) { this.ui.net('connecting'); setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); } });
      peer.on('error', e => {
        if (this.closed || peer !== this.peer) return;
        if (e.type === 'peer-unavailable' || e.type === 'webrtc') return;
        const taken = e.type === 'unavailable-id', used = this.S || this.seats.some(s => s.kind === 'remote');
        // Right after a refresh the old room can linger for a moment, so keep asking for the same code.
        if (taken && !used && this.tries > 2) { this.code = random(CODE_LEN, ALPHABET); this.lobby(); }
        this.ui.net(++this.tries > 3 ? 'failed' : 'connecting');
        peer.destroy();
        setTimeout(() => this.open(), Math.min(15000, 1500 * this.tries));
      });
    }
    accept(c) {
      let hi = false;
      this.conns.add(c); c.seen = Date.now();
      c.on('data', d => {
        c.seen = Date.now();
        const m = typeof d === 'string' && d.length < 4000 ? parse(d) : null;
        if (!m) return;
        if (m.t === 'hello' && !hi) { hi = true; this.hello(c, m); }
        else if (m.t === 'act') { const i = this.seats.findIndex(s => s.conn === c); if (i >= 0) this.act(i, m.a); }
        else if (m.t === 'bye') this.drop(c, true);
      });
      c.on('close', () => this.drop(c)); c.on('error', () => this.drop(c));
    }
    hello(c, m) {
      const deny = why => { send(c, { t: 'deny', why: why }); setTimeout(() => c.close(), 500); };
      const old = this.seats.find(s => s.kind === 'remote' && typeof m.key === 'string' && s.key === m.key && (!m.maybe || !s.online));
      if (old) {
        if (old.conn && old.conn !== c) { const was = old.conn; old.conn = null; was.close(); }
        old.conn = c; old.online = true;
      } else {
        if (this.S) return deny('started');
        if (this.seats.length >= MAX) return deny('full');
        this.seats.push({ kind: 'remote', key: random(20, ALPHABET), name: this.unique(cleanName(m.name) || 'Player'), look: this.look(), online: true, conn: c });
      }
      const s = old || this.seats[this.seats.length - 1];
      send(c, { t: 'welcome', key: s.key });
      this.lobby();
      if (this.S) { send(c, this.syncMsg()); this.idle(); }
    }
    drop(c, left) {
      this.conns.delete(c);
      const i = this.seats.findIndex(s => s.conn === c);
      if (i < 0) return;
      const s = this.seats[i];
      s.conn = null; s.online = false; s.offAt = left ? 0 : Date.now();
      if (!this.S) this.seats.splice(i, 1);
      this.lobby(); this.idle();
    }
    heartbeat() {
      const now = Date.now();
      this.conns.forEach(c => { if (now - c.seen > DEAD) { c.close(); this.drop(c); } else send(c, { t: 'ping' }); });
    }
    look() { for (let i = 0; i < MAX; i++) if (!this.seats.some(s => s.look === i)) return i; return 0; }
    unique(n) { let out = n, k = 2; while (this.seats.some(s => s.name === out)) out = n.slice(0, 12) + ' ' + k++; return out; }

    /* lobby controls */
    addBot() { if (!this.S && this.seats.length < MAX) { this.seats.push({ kind: 'bot', name: BOT_NAMES.find(n => !this.seats.some(s => s.name === n)) || 'Bot', look: this.look(), online: true }); this.lobby(); } }
    addLocal(name) { if (!this.S && this.seats.length < MAX) { this.seats.push({ kind: 'local', name: this.unique(cleanName(name) || 'Player ' + (this.seats.length + 1)), look: this.look(), online: true }); this.lobby(); } }
    remove(i) {
      const s = this.seats[i];
      if (this.S || !s || i === 0) return;
      this.seats.splice(i, 1);
      if (s.conn) { const c = s.conn; send(c, { t: 'deny', why: 'removed' }); setTimeout(() => c.close(), 500); }
      this.lobby();
    }
    setOpts(o) { if (!this.S) { Object.assign(this.opts, o); this.lobby(); } }
    start() {
      if (this.S || this.seats.length < 2) return;
      this.S = E.create(this.seats.map(s => ({ name: s.name, look: s.look })), this.opts);
      this.lobby(); this.sync(null);
    }
    again() {
      this.S = null; clearTimeout(this.timer);
      this.seats = this.seats.filter(s => s.kind !== 'remote' || s.online);
      this.lobby();
    }

    /* play */
    act(i, a) {
      if (!this.S || i !== this.S.cur) return;
      let ev = null;
      try { ev = E.act(this.S, i, a); } catch (e) { console.error(e); }
      if (!ev) return;
      clearTimeout(this.timer);
      if (this.S.cur !== i || !this.autoplaying) this.seats[i].afk = false;
      this.sync(ev);
    }
    mine(a) { if (this.S && this.isMine(this.S.cur)) this.act(this.S.cur, a); }
    isMine(i) { const k = this.seats[i] && this.seats[i].kind; return k === 'host' || k === 'local'; }
    limit() { return this.seats.some(s => s.kind === 'remote' && s.online) ? CFG.TURN_SECONDS : 0; }
    syncMsg(ev) { return { t: 'state', ev: ev || null, state: this.S, limit: this.limit() }; }
    sync(ev) { this.cast(this.syncMsg(ev)); this.save(); }
    lobby() {
      const seats = this.seats.map(s => ({ name: s.name, look: s.look, kind: s.kind, online: s.online }));
      const m = { t: 'lobby', code: this.code, opts: this.opts, seats: seats, started: !!this.S };
      this.seats.forEach((s, i) => { if (s.conn) send(s.conn, Object.assign({ mine: [i] }, m)); });
      this.ui.message(parse(JSON.stringify(Object.assign({ mine: seats.map((s, i) => i).filter(i => this.isMine(i)) }, m))));
      this.save();
    }
    cast(m) { const d = JSON.stringify(m); this.seats.forEach(s => send(s.conn, m)); this.ui.message(parse(d)); }
    // Called when this screen has finished its animations: time for the next automatic move, if any.
    idle() {
      clearTimeout(this.timer);
      const S = this.S;
      if (!S || S.phase === 'over' || this.closed) return;
      const s = this.seats[S.cur], i = S.cur;
      let wait = 0;
      if (s.kind === 'bot') wait = 650;
      else if (s.kind === 'remote' && !s.online) wait = Math.max(1200, 10000 - (Date.now() - s.offAt));
      else if (s.afk) wait = 1200;
      else if (this.limit()) wait = this.limit() * 1000;
      if (!wait) return;
      this.timer = setTimeout(() => {
        if (this.S !== S || S.cur !== i) return;
        if (s.kind !== 'bot') s.afk = true;
        this.autoplaying = true;
        this.act(i, E.bot(S, i));
        this.autoplaying = false;
      }, wait);
    }
    save() {
      store.set(sessionStorage, 'sl7-host', { code: this.code, opts: this.opts, S: this.S, seats: this.seats.map(s => ({ kind: s.kind, name: s.name, look: s.look, key: s.key, online: s.online })) });
    }
    leave() {
      this.closed = true; clearTimeout(this.timer); clearInterval(this.beat);
      store.set(sessionStorage, 'sl7-host', null);
      this.conns.forEach(c => send(c, { t: 'deny', why: 'closed' }));
      const p = this.peer; setTimeout(() => p && p.destroy(), 300);
    }
    hush() { if (this.peer) this.peer.destroy(); }   // page is unloading; free the code for a refresh
  }

  /* ---------- everyone else ---------- */
  class Guest {
    constructor(ui, name, code) {
      this.ui = ui; this.isHost = false; this.name = cleanName(name); this.code = cleanCode(code);
      this.closed = false; this.joined = false; this.tries = 0; this.seen = Date.now();
      this.key = store.get(sessionStorage, 'sl7-seat-' + this.code);
      this.maybe = !this.key;
      if (!this.key) this.key = store.get(localStorage, 'sl7-seat-' + this.code);
      this.beat = setInterval(() => {
        if (this.conn && this.conn.open) { send(this.conn, { t: 'ping' }); if (Date.now() - this.seen > DEAD) this.lost(); }
      }, PING);
      this.open();
    }
    open() {
      if (this.closed) return;
      if (!self.Peer) return this.fail('offline');
      this.ui.net(this.joined ? 'lost' : 'connecting');
      const peer = this.peer = newPeer();
      clearTimeout(this.wait);
      this.wait = setTimeout(() => { if (peer === this.peer && !(this.conn && this.conn.open)) this.lost('timeout'); }, 15000);
      peer.on('open', () => {
        if (peer !== this.peer) return;
        const c = this.conn = peer.connect(CFG.PREFIX + this.code, { reliable: true });
        c.on('open', () => { this.seen = Date.now(); send(c, { t: 'hello', name: this.name, key: this.key, maybe: this.maybe }); });
        c.on('data', d => { if (c === this.conn) { this.seen = Date.now(); this.got(parse(d)); } });
        c.on('close', () => { if (c === this.conn) this.lost(); });
      });
      peer.on('error', e => { if (peer === this.peer) this.lost(e.type); });
    }
    got(m) {
      if (!m) return;
      if (m.t === 'welcome') {
        this.key = m.key; this.maybe = false; this.joined = true; this.tries = 0;
        store.set(sessionStorage, 'sl7-seat-' + this.code, m.key); store.set(localStorage, 'sl7-seat-' + this.code, m.key);
        this.ui.net('online');
      } else if (m.t === 'deny') this.fail(m.why);
      else if (m.t === 'lobby' || m.t === 'state') this.ui.message(m);
    }
    lost(type) {
      if (this.closed) return;
      if (this.peer) { const p = this.peer; this.peer = null; this.conn = null; p.destroy(); }
      this.tries++;
      if (!this.joined && (type === 'peer-unavailable' || this.tries >= 3)) return this.fail(type === 'peer-unavailable' ? 'missing' : 'offline');
      if (this.tries > 40) return this.fail('gone');
      this.ui.net(this.joined ? 'lost' : 'connecting');
      setTimeout(() => this.open(), 2500);
    }
    fail(why) { this.leave(); this.ui.net('denied', why); }
    mine(a) { send(this.conn, { t: 'act', a: a }); }
    idle() {}
    leave() {
      if (this.closed) return;
      this.closed = true; clearInterval(this.beat); clearTimeout(this.wait);
      store.set(sessionStorage, 'sl7-seat-' + this.code, null);
      send(this.conn, { t: 'bye' });
      const p = this.peer; setTimeout(() => p && p.destroy(), 300);
    }
    hush() { if (this.peer) this.peer.destroy(); }
  }

  self.Rooms = { Host, Guest, store, cleanCode, cleanName, CODE_LEN, MAX, saved: () => store.get(sessionStorage, 'sl7-host'), hasSeat: code => !!store.get(sessionStorage, 'sl7-seat-' + code) };
})();
