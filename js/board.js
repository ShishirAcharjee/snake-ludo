/* Snake Ludo – draws the board, snakes and tokens as one SVG. */
(function () {
  'use strict';
  const E = self.Engine, ICONS = self.ICONS, THEMES = self.THEMES, NS = 'http://www.w3.org/2000/svg';
  const LOOKS = [{ color: '#e5322d' }, { color: '#1668dc' }, { color: '#ffc400' }, { color: '#0c9a4b' }];
  // Cells are 100 units on their short side and stretch to fill the screen the other way.
  let W = 100, H = 100;
  let clips = 0;
  // Twelve rays of light around a protected token.
  const RAYS = Array.from({ length: 12 }, (_, i) => { const p = (r, d) => { const a = (i * 30 + d) * Math.PI / 180; return (r * Math.cos(a)).toFixed(1) + ' ' + (r * Math.sin(a)).toFixed(1); }; return 'M' + p(38, -9) + 'L' + p(i % 2 ? 56 : 66, 0) + 'L' + p(38, 9) + 'Z'; }).join('');
  const at = n => ({ x: E.PATH[n].x * W + W / 2, y: E.PATH[n].y * H + H / 2 });

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  // The same crocodile as in the fight scene, mouth open, drawn 150 wide by 104 high.
  function croc(g) {
    const teeth = (xs, y, h) => xs.map(x => 'M' + x + ' ' + y + 'l7 ' + h + 'l7 ' + -h + 'z').join('');
    const jaw = (parent, ds, part) => { el('path', { d: ds[0], fill: '#fff', class: 'croc-line' }, parent); el('path', { d: ds[1], class: 'croc-line ' + part }, parent); };
    jaw(g, [teeth([14, 34, 54, 74], 80, -14), 'M150 70L120 74L12 79Q0 81 2 89Q6 99 30 101L120 103L150 104Z'], 'croc-low');
    const up = el('g', { transform: 'rotate(17 148 74)' }, g);
    jaw(up, [teeth([10, 30, 50, 70], 71, 14), 'M150 74V30Q132 20 118 28Q110 12 94 16Q80 21 78 36L20 50Q0 54 2 65Q4 73 18 74Z'], 'croc-top');
    el('circle', { cx: 97, cy: 32, r: 12, fill: '#fff', class: 'croc-line' }, up); el('circle', { cx: 92, cy: 33, r: 5.5, fill: '#14221d' }, up);
  }
  // The whole crocodile, head on the left, lying across three cells. 300 wide by 88 high.
  function longCroc(g) {
    const part = (d, cls) => el('path', { d: d, class: 'croc-line ' + cls }, g);
    [128, 196].forEach(x => part('M' + x + ' 62l-6 20q12 8 24 0l2 -20z', 'croc-low'));
    part('M84 36L100 24L112 34L126 18L140 31L154 16L168 30L182 17L194 31L207 21L218 35L230 28L240 41Q270 50 297 34Q284 66 236 68Q160 80 86 72Z', 'croc-top');
    part('M88 58Q160 70 236 62L236 68Q160 82 86 74Z', 'croc-low');
    croc(el('g', { transform: 'translate(2 8) scale(.68)' }, g));
  }
  // The picture for a type of cell, as that environment shows it.
  function emblem(env, size) {
    const s = el('svg', { viewBox: '0 0 512 512', width: size, height: size, 'aria-hidden': 'true', class: 'icon emblem' });
    el('path', { d: ICONS[THEMES[env].emblem] }, s);
    return s;
  }
  function icon(type, size, env) {
    if (type !== 'croc' && !THEMES[env].cells[type][0]) return self.ALIENS.trap(type, size);
    if (type === 'croc') { const c = el('svg', { viewBox: '-4 -14 158 122', width: size, height: size, 'aria-hidden': 'true', class: 'icon' }); croc(c); return c; }
    const s = el('svg', { viewBox: '0 0 512 512', width: size, height: size, 'aria-hidden': 'true', class: 'icon i-' + type });
    el('path', { d: ICONS[THEMES[env].cells[type][0]] }, s);
    return s;
  }

  class Board {
    constructor(svg) {
      this.svg = svg; svg.setAttribute('viewBox', '0 0 1000 1000'); this.last = null;
      this.toks = {}; this.key = ''; this.arriving = ''; this.whose = -1;
      svg.addEventListener('click', e => {
        const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 10, y = (e.clientY - r.top) / r.height * 10;
        const t = e.target.closest('.tok.can'), id = g => this.onToken(+g.dataset.p);
        const n = E.PATH.findIndex(c => c && c.x === Math.floor(x) && c.y === Math.floor(y));
        if (t && this.onToken) return id(t);
        // A tap anywhere on such a token's cell counts too: fingers are bigger than tokens.
        const near = Object.values(this.toks).find(g => g.classList.contains('can') && +g.dataset.pos === n);
        if (near && this.onToken) return id(near);
        if (this.onCell && n > 0) this.onCell(n);
      });
    }
    // Fit the board to a box of w x h pixels.
    fit(w, h) {
      if (w < 10 || h < 10) return;
      w = Math.min(w, h * this.wide); h = Math.min(h, w * this.tall);
      this.svg.style.width = w + 'px'; this.svg.style.height = h + 'px';
      const m = Math.min(w, h), nw = Math.round(w / m * 50) * 2, nh = Math.round(h / m * 50) * 2;
      if (nw === W && nh === H) return;
      W = nw; H = nh; this.key = '';
      this.svg.setAttribute('viewBox', '0 0 ' + W * 10 + ' ' + H * 10);
      if (this.last) this.place(this.last[0], this.last[1]);
    }
    draw(cells, env) {
      const T = this.theme = THEMES[env];
      // The moving snake has layers of its own, so the rest stays put when it moves.
      // So do the aliens' traps and the rockets: those are the cells without an icon.
      const all = cells, loose = o => T.crews && !T.cells[o.t][0]; if (T.crews) { cells = {}; for (const n in all) if (!loose(all[n])) cells[n] = all[n]; }
      const extra = {}; for (const n in all) if (loose(all[n])) extra[n] = all[n];
      const key = JSON.stringify(cells, (k, v) => (v && v.t === 'roam' ? undefined : v)) + env;
      if (key === this.key) return T.crews ? this.traps(extra) : this.roam(cells);
      this.key = key; this.lair = ''; this.toks = {}; this.svg.textContent = ''; this.svg.dataset.env = env; this.nums = {}; this.homes = {}; this.tags = {}; this.lines = [];
      const g = el('g', {}, this.svg);
      const tall = H >= 124, wide = W >= 124, size = tall || wide ? 72 : 57;
      for (let n = 1; n <= E.GOAL; n++) {
        const c = E.PATH[n], x = c.x * W, y = c.y * H, cx = x + W / 2, cy = y + H / 2, o = cells[n];
        el('rect', { x: x, y: y, width: W, height: H, class: 'cell c' + (c.x + c.y * 2) % 5 }, g);
        if (T.dunes) this.dune(g, n, x, y);
        if (n === E.GOAL) {
          el('rect', { x: x + 5, y: y + 5, width: W - 10, height: H - 10, rx: 14, class: 'tile goal' }, g);
          const lines = wide ? [T.home] : T.home.split(' '), up = 10 * (lines.length - 1) - (tall ? 6 : 0) * (lines.length - 1);
          el('text', { x: cx, y: cy - 2 - up, class: 'num' }, g).textContent = 100;
          lines.forEach((w, i) => { el('text', { x: cx, y: cy + 28 - up * 1.2 + i * 21, class: 'word' + (T.home.length > 5 ? ' long' : '') }, g).textContent = w; });
        } else if (o && o.t !== 'snake' && o.t !== 'roam' && o.t !== 'croc') {
          el('rect', { x: x + 5, y: y + 5, width: W - 10, height: H - 10, rx: 14, class: 'tile' }, g);
          const ix = cx + (wide ? 14 : 0), iy = cy + (tall ? 14 : wide ? 2 : 9);
          el('path', { d: ICONS[T.cells[o.t][0]], class: 'i-' + o.t, transform: 'translate(' + (ix - size / 2) + ' ' + (iy - size / 2) + ') scale(' + size / 512 + ')' }, g);
          this.tags[n] = el('text', { x: x + 13, y: y + 33, class: 'num small' }, g); this.tags[n].textContent = n;
        } else if (!o || o.t !== 'croc') {
          const t = this.nums[n] = el('text', o && o.t === 'snake' ? { x: x + 8, y: y + 28, class: 'num small' } : { x: cx, y: cy + (n === 1 ? 4 : 15), class: 'num' }, g);
          t.textContent = n;
          if (n === 1) el('text', { x: cx, y: cy + 32, class: 'word' }, g).textContent = 'START';
        }
      }
      const nums = Object.keys(cells).map(Number);
      nums.filter(n => cells[n].t === 'croc' && cells[n].at === n).forEach(n => {
        const a = E.PATH[n - 1].x, x = Math.min(a, E.PATH[n + 1].x) * W, y = E.PATH[n].y * H, k = Math.min((3 * W - 24) / 300, (H - 24) / 88), sx = Math.min((3 * W - 24) / 300, k * 1.35);
        el('rect', { x: x + 5, y: y + 5, width: 3 * W - 10, height: H - 10, rx: 14, class: 'tile' }, g);
        // It faces whoever is coming.
        longCroc(el('g', { transform: 'translate(' + (x + 1.5 * W) + ' ' + (y + H - 8 - 88 * k) + ') scale(' + (a * W === x ? sx : -sx) + ' ' + k + ') translate(-150 0)' }, g));
        [n - 1, n, n + 1].forEach(m => { el('text', { x: E.PATH[m].x * W + 13, y: y + 33, class: 'num small halo' }, g).textContent = m; });
      });
      this.den = el('g', {}, this.svg);
      const over = el('g', { class: 'over' }, this.svg);
      nums.filter(n => cells[n].t === 'balloon').forEach(n => {
        this[T.vines ? 'vine' : 'rope'](over, n, cells[n].to);
        el('text', { x: E.PATH[n].x * W + 13, y: E.PATH[n].y * H + 33, class: 'num small halo' }, over).textContent = n;   // stays on top of the line
      });
      for (const n in extra) if (extra[n].to) this.rope(over, n, extra[n].to);
      nums.filter(n => cells[n].t === 'snake').forEach((n, i) => this.snake(over, n, cells[n].to, T.skins[i % T.skins.length]));
      // Numbers that a vine or a snake would hide move to the corner of their cell.
      if (T.vines || T.crews) for (const k in this.nums) {
        const c = at(k); if (+k === 1 || (cells[k] && cells[k].t === 'snake') || !this.lines.some(p => Math.hypot(p[0] - c.x, p[1] - c.y) < 38)) continue;
        const t = over.appendChild(this.nums[k]); t.setAttribute('x', E.PATH[k].x * W + 8); t.setAttribute('y', E.PATH[k].y * H + 28); t.setAttribute('class', 'num small halo');
      }
      if (T.vines) for (const k in this.tags) {
        const x = E.PATH[k].x * W + 28, y = E.PATH[k].y * H + 24; if (cells[k].t === 'balloon' || !this.lines.some(p => Math.hypot(p[0] - x, p[1] - y) < 34)) continue;
        over.appendChild(this.tags[k]).setAttribute('class', 'num small halo');
      }
      this.roamer = el('g', { class: 'over' }, this.svg);
      this.field = el('g', { class: 'over' }, this.svg); this.laid = {};
      this.layer = el('g', {}, this.svg);
      this.sky = el('g', { class: 'over' }, this.svg); this.craft = null; this.crew = '';
      if (T.crews) this.traps(extra); else this.roam(cells);
    }
    // Ripples of sand in every cell, and here and there a small cactus.
    dune(g, n, x, y) {
      const s = Math.max(W, H) >= 124 ? 42 : 30, k = n * 37 % 23 / 23, a = H * (.62 + k * .16), w = 5 + k * 5;
      [[a, 1], [a + H * .13, -1]].forEach(l => el('path', { d: 'M' + x + ' ' + (y + l[0]) + 'q' + W / 4 + ' ' + -w * l[1] + ' ' + W / 2 + ' 0t' + W / 2 + ' 0', class: 'dune' }, g));
      if (n % 7 === 4) el('path', { d: ICONS.cactus, class: 'plant', transform: 'translate(' + (x + (n % 2 ? W - s - 4 : 5)) + ' ' + (y + H - s - 5) + ') scale(' + s / 512 + ')' }, g);
    }
    // Show exactly the traps in cells: new ones pop up, old ones fizzle out.
    traps(cells) {
      const k = Math.min(1.25, Math.min(W, H) / 100 * (Math.max(W, H) > 123 ? 1.12 : .98));
      for (const n in this.laid) if (!cells[n]) { const old = this.laid[n]; delete this.laid[n]; old.classList.add('gone'); setTimeout(() => old.remove(), 450); if (this.nums[n]) this.mark(n, false); }
      for (const n in cells) if (!this.laid[n]) {
        const c = at(n), g = this.laid[n] = el('g', { class: 'trap', 'data-n': n, transform: 'translate(' + c.x + ' ' + c.y + ')' }, this.field);
        el('rect', { x: 7 - W / 2, y: 7 - H / 2, width: W - 14, height: H - 14, rx: 13, class: 'pad t-' + cells[n].t }, g);
        const wide = W >= 124, art = el('g', { class: 'pops' }, el('g', { transform: 'translate(' + (wide ? 14 : 0) + ' ' + (wide ? 0 : 9) + ') scale(' + (k * .82).toFixed(3) + ')' }, g)); art.innerHTML = self.ALIENS.TRAPS[cells[n].t];
        this.mark(n, true);
      }
    }
    // A token climbs into its rocket and rides it to cell b.
    launch(p, a, b) {
      const g = this.toks[p], u = at(a), v = at(b), pad = this.laid[a]; if (!g) return;
      g.firstChild.querySelector('.ride').setAttribute('transform', 'rotate(' + (Math.atan2(v.y - u.y, v.x - u.x) * 180 / Math.PI + 90) + ') scale(1.5)');
      g.classList.add('riding'); if (pad) pad.classList.add('empty'); this.layer.appendChild(g); this.burst('smoke', a);
    }
    // Stop every animation halfway: the state was sent again.
    settle() {
      for (const p in this.toks) { this.toks[p].classList.remove('riding'); this.toks[p].firstChild.classList.remove('sunk', 'shiver'); }
      for (const n in this.laid) this.laid[n].classList.remove('empty');
    }
    shiver(p, on) { const g = this.toks[p]; if (g) g.firstChild.classList.toggle('shiver', on); }
    land(p, a) { const g = this.toks[p], pad = this.laid[a]; if (g) g.classList.remove('riding'); if (pad) pad.classList.remove('empty'); }
    // The number of a cell steps aside into the corner while there is a trap on it.
    mark(n, small) {
      const t = this.nums[n], p = E.PATH[n], old = this.homes[n], put = (x, y, c) => { t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('class', c); };
      if (small) { this.homes[n] = [t.parentNode, t.getAttribute('x'), t.getAttribute('y'), t.getAttribute('class')]; this.field.appendChild(t); put(p.x * W + 13, p.y * H + 33, 'num small halo'); }
      else { old[0].appendChild(t); put(old[1], old[2], old[3]); }
    }
    // The aliens' ship. It waits over a quiet cell, far from every token.
    fleet(S) {
      const v = S.visit;
      if (!v) { if (this.craft) { const c = this.craft; this.craft = null; this.crew = ''; c.style.transform = 'translate(' + W * 11 + 'px,' + -H * 3 + 'px)'; setTimeout(() => c.remove(), 1200); } return; }
      const sign = v.crew + v.n;
      if (!this.craft) { this.craft = el('g', { class: 'craft' }, this.sky); this.body = el('g', { class: 'hover' }, this.craft); this.fly2(W * 5, -H * 2.5); this.craft.getBoundingClientRect(); }
      if (this.crew !== sign) { this.crew = sign; this.body.innerHTML = self.ALIENS.ship(v.crew, E.VISIT + 1 - v.n); }
    }
    fly2(x, y) { this.craft.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(.62)'; }
    aim(n, on) { if (!this.craft) return; const c = at(n); this.fly2(c.x, Math.max(20, c.y - 62)); this.craft.classList.toggle('firing', !!on); }
    park(S) {
      if (!this.craft) return;
      const toks = S.players.map(p => p.token.pos).filter(n => n > 0 && n < E.GOAL).map(n => E.PATH[n]), room = [];
      for (let n = 2; n < E.GOAL; n++) {
        const a = E.PATH[n]; if (S.cells[n] || a.x < 1 || a.x > 8 || a.y < 1) continue;
        room.push([Math.min(4, ...toks.map(t => Math.hypot(a.x - t.x, a.y - t.y))), n]);
      }
      const far = Math.max(...room.map(r => r[0])), quiet = room.filter(r => r[0] > far - .5), best = quiet[Math.floor(Math.random() * quiet.length)][1];
      const c = at(best); this.craft.classList.remove('firing'); this.fly2(c.x, Math.max(58, c.y + 8));
    }
    // Short effects on top of the board.
    burst(kind, n, cells) {
      const c = at(n), g = el('g', { class: 'fx-' + kind }, this.sky);
      if (kind === 'zap') ['M0 ' + c.y + 'H' + W * 10, 'M' + c.x + ' 0V' + H * 10].forEach(d => { el('path', { d: d, class: 'wide' }, g); el('path', { d: d, class: 'thin' }, g); });
      else if (kind === 'blast') {
        cells.forEach(k => { const p = E.PATH[k], r = el('rect', { x: p.x * W + 2, y: p.y * H + 2, width: W - 4, height: H - 4, rx: 10 }, g); r.style.animationDelay = Math.abs(k - n) * 60 + 'ms'; });
        el('circle', { cx: c.x, cy: c.y, r: 60 }, g); this.svg.classList.add('shake'); setTimeout(() => this.svg.classList.remove('shake'), 600);
      } else if (kind === 'smoke') for (let i = 0; i < 9; i++) { const o = el('circle', { cx: c.x, cy: c.y + 26, r: 15 + i % 3 * 6 }, g); o.style.setProperty('--x', (i - 4) * 17 + 'px'); o.style.setProperty('--y', (i % 3 * 9 - 4) + 'px'); }
      else [0, 1, 2].forEach(i => { const o = el('ellipse', { cx: c.x, cy: c.y, rx: 44, ry: 44 }, g); o.style.animationDelay = i * 130 + 'ms'; });
      setTimeout(() => g.remove(), 1300);
    }
    sink(p, on) { const g = this.toks[p]; if (g) g.firstChild.classList.toggle('sunk', on); }
    roam(cells) {
      const n = Object.keys(cells).map(Number).find(k => cells[k].t === 'roam'), lair = n ? n + '>' + cells[n].to : '';
      if (lair === this.lair) return;
      this.lair = lair; this.den.textContent = this.roamer.textContent = ''; this.roamer.classList.remove('gone');
      for (const k in this.nums) this.nums[k].removeAttribute('display');
      if (!n) return;
      const c = E.PATH[n];
      if (this.nums[n]) this.nums[n].setAttribute('display', 'none');
      el('text', { x: c.x * W + 8, y: c.y * H + 28, class: 'num small' }, this.den).textContent = n;
      this.snake(this.roamer, n, cells[n].to, this.theme.roamer);
    }
    vanish() { this.roamer.classList.add('gone'); }
    // A leafy vine to climb, instead of the balloon's dotted line.
    vine(g, a, b) {
      const p = at(a), q = at(b), L = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / L, uy = (q.y - p.y) / L, end = L - 40;
      const pt = s => { const w = Math.sin((s - 40) / 26) * 8 * Math.min(1, (end - s) / 30); return [p.x + ux * s - uy * w, p.y + uy * s + ux * w]; };
      let d = ''; for (let s = 40; s <= end; s += 5) d += (d ? 'L' : 'M') + pt(s).map(v => v.toFixed(1)).join(' ');
      el('path', { d: d, class: 'vine under' }, g);
      const turn = Math.atan2(uy, ux) * 180 / Math.PI;
      for (let s = 40; s <= end; s += 10) this.lines.push(pt(s));
      for (let s = 58, k = 1; s < end - 16; s += 30, k = -k) {
        const c = pt(s); el('path', { d: 'M0 0Q9 -13 25 -7Q17 7 0 0Z', class: 'leaf', transform: 'translate(' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + ') rotate(' + turn.toFixed(1) + ') scale(1 ' + k + ') rotate(-32)' }, g);
      }
      el('path', { d: d, class: 'vine' }, g);
      el('path', { d: 'M-15 13L0 -15L15 13Z', class: 'tip', transform: 'translate(' + (p.x + ux * end) + ' ' + (p.y + uy * end) + ') rotate(' + (turn + 90) + ')' }, g);
    }
    rope(g, a, b) {
      const p = at(a), q = at(b), L = Math.hypot(q.x - p.x, q.y - p.y), f = 46 / L, e = 44 / L;
      const d = 'M' + (p.x + (q.x - p.x) * f) + ' ' + (p.y + (q.y - p.y) * f) + 'L' + (q.x - (q.x - p.x) * e) + ' ' + (q.y - (q.y - p.y) * e);
      if (this.theme.crews) for (let i = 0; i <= 12; i++) this.lines.push([p.x + (q.x - p.x) * (f + (1 - f - e) * i / 12), p.y + (q.y - p.y) * (f + (1 - f - e) * i / 12)]);
      el('path', { d: d, class: 'rope under' }, g); el('path', { d: d, class: 'rope' }, g);
      el('path', { d: 'M-15 13L0 -15L15 13Z', class: 'tip', transform: 'translate(' + (q.x - (q.x - p.x) * e) + ' ' + (q.y - (q.y - p.y) * e) + ') rotate(' + (Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI + 90) + ')' }, g);
    }
    snake(g, head, tail, skin) {
      const a = at(head), q = at(tail), cut = 1 - 36 / Math.hypot(q.x - a.x, q.y - a.y), dx = (q.x - a.x) * cut, dy = (q.y - a.y) * cut, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const waves = Math.max(1, Math.round(L / 190)), N = 48, pts = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N, w = Math.sin(f * waves * 2 * Math.PI) * 28 * Math.min(1, f * 6) * Math.min(1, (1 - f) * 4);
        pts.push([a.x + dx * f - uy * w, a.y + dy * f + ux * w]);
      }
      // A body that tapers towards the tail.
      const side = k => pts.map((p, i) => {
        const q = pts[Math.min(N, i + 1)], r = pts[Math.max(0, i - 1)], tx = q[0] - r[0], ty = q[1] - r[1], l = Math.hypot(tx, ty) || 1, w = 15 * Math.pow(1 - i / N, .45) + 1.5;
        return (p[0] - ty / l * w * k).toFixed(1) + ' ' + (p[1] + tx / l * w * k).toFixed(1);
      });
      const s = el('g', {}, g);
      if (g !== this.roamer) this.lines.push(...pts);
      const outline = 'M' + side(1).concat(side(-1).reverse()).join('L') + 'Z', spine = (i, j) => 'M' + pts.slice(i, j).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
      el('path', { d: outline, class: 'sk', fill: skin[0], stroke: skin[1] }, s);
      if (skin[2] === 'coral') {   // rings of black and yellow, cut to the shape of the body
        const id = 'body' + ++clips; el('path', { d: outline }, el('clipPath', { id: id }, s));
        const rings = el('g', { 'clip-path': 'url(#' + id + ')', fill: 'none', 'stroke-width': 40 }, s);
        el('path', { d: spine(0, N + 1), stroke: '#ffd23f', 'stroke-dasharray': '20 26' }, rings); el('path', { d: spine(0, N + 1), stroke: '#14221d', 'stroke-dasharray': '10 36', 'stroke-dashoffset': -5 }, rings);
        el('path', { d: outline, class: 'sk', fill: 'none', stroke: skin[1] }, s);
      } else el('path', { d: spine(3, N - 6), class: 'spots', style: skin[2] === 'blotch' || skin[2] === 'rattle' ? 'stroke:' + skin[1] + ';stroke-width:14;stroke-dasharray:1 31' : '' }, s);
      if (skin[2] === 'rattle') {   // the rings at the end of a rattlesnake's tail
        const e = pts[N], f = pts[N - 3], r = el('g', { transform: 'translate(' + e[0] + ' ' + e[1] + ') rotate(' + Math.atan2(e[1] - f[1], e[0] - f[0]) * 180 / Math.PI + ')' }, s);
        [9, 8, 6.5, 5].forEach((k, i) => el('ellipse', { cx: i * 8 - 4, rx: 5.5, ry: k, class: 'ring' }, r));
      }
      const h = el('g', { transform: 'translate(' + a.x + ' ' + a.y + ') rotate(' + Math.atan2(a.y - pts[3][1], a.x - pts[3][0]) * 180 / Math.PI + ')' }, s);
      el('path', { d: 'M28 0h14l8 -7M42 0l8 7', class: 'tongue' }, h);
      el('path', { d: 'M-24 -13C-12 -31 18 -29 29 -11C34 -4 34 4 29 11C18 29 -12 31 -24 13Z', class: 'sk', fill: skin[0], stroke: skin[1] }, h);
      [-1, 1].forEach(k => { el('circle', { cx: 6, cy: 12 * k, r: 9, fill: '#fff' }, h); el('circle', { cx: 9, cy: 12 * k, r: 4.5, fill: '#14221d' }, h); });
    }
    // Put every token where the state says. can: the players whose tokens may be tapped.
    place(S, can) {
      this.last = [S, can];
      this.draw(S.cells, S.opts.env);
      if (this.theme.crews) { const had = this.craft; this.fleet(S); if (this.craft && !had) this.park(S); }
      const stacks = {}, live = {}, out = (t, p) => t.pos > 0 && (t.pos < E.GOAL || p === this.arriving);
      S.players.forEach((pl, p) => { if (out(pl.token, p)) (stacks[pl.token.pos] = stacks[pl.token.pos] || []).push(p); });
      S.players.forEach((pl, p) => {
        const t = pl.token; let g = this.toks[p];
        if (!out(t, p)) return;
        live[p] = 1;
        const st = stacks[t.pos], n = st.length, j = st.indexOf(p), c = at(t.pos);
        let x = c.x, y = c.y, k = 1;
        if (n > 1) { k = n > 2 ? .6 : .72; const a = j / n * 2 * Math.PI - Math.PI / 2 - (n === 2 ? Math.PI / 4 : 0), r = 25; x += Math.cos(a) * r; y += Math.sin(a) * r; }
        if (!g) { g = this.toks[p] = this.token(pl, p); g.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(.1)'; this.layer.appendChild(g); g.getBoundingClientRect(); }
        g.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
        g.dataset.pos = t.pos;
        g.classList.toggle('here', p === this.whose); g.classList.toggle('top', E.PATH[t.pos].y === 0);
        g.classList.toggle('can', !!can && can.indexOf(p) >= 0);
        g.classList.toggle('stuck', !!t.stuck); g.dataset.guard = t.guard || 0; g.dataset.fx = t.fx || '';
      });
      for (const id in this.toks) if (!live[id]) { this.toks[id].remove(); delete this.toks[id]; }
      if (this.toks[this.whose] && this.layer.lastChild !== this.toks[this.whose]) this.layer.appendChild(this.toks[this.whose]);
      if (can && can.length) Object.values(this.toks).forEach(g => { if (g.classList.contains('can')) this.layer.appendChild(g); });
    }
    token(pl, p) {
      const g = el('g', { class: 'tok', 'data-p': p }), b = el('g', { class: 'bob' }, g);
      const light = el('g', { class: 'light' }, b); el('circle', { r: 58, class: 'glow' }, light); el('path', { d: RAYS, class: 'rays' }, light);
      el('circle', { r: 42, class: 'pulse' }, b);
      // Points out the token of the player on this device whose turn it is. Only the Android app shows it.
      const find = el('g', { class: 'finder' }, b); el('circle', { r: 47, class: 'ring1' }, find); el('circle', { r: 47, class: 'ring2' }, find); el('path', { d: 'M-27 -104H27L0 -60Z', class: 'point' }, el('g', {}, find));
      el('g', { class: 'ride' }, b).innerHTML = self.ALIENS.RIDE;
      el('ellipse', { cy: 7, rx: 35, ry: 35, class: 'shade' }, b);
      el('circle', { r: 35, class: 'rim' }, b);
      el('circle', { r: 28, fill: LOOKS[pl.look].color }, b);
      el('path', { d: 'M-38 0H38M0 -38V38M-27 -27L27 27M27 -27L-27 27M0 -17L12 -12L17 0L12 12L0 17L-12 12L-17 0L-12 -12ZM0 -31L22 -22L31 0L22 22L0 31L-22 22L-31 0L-22 -22Z', class: 'webbed' }, b);
      el('path', { d: 'M-37 -4Q-36 -38 0 -39Q36 -38 37 -4Q39 14 31 15Q25 14 26 2Q20 -8 14 0Q15 22 7 23Q-1 22 0 4Q-7 -6 -13 3Q-12 14 -19 14Q-26 13 -25 1Q-31 -5 -31 6Q-34 9 -37 -4Z', class: 'goo' }, b);
      el('text', { y: 13, class: 'ini' + (pl.look === 2 ? ' dark' : '') }, b).textContent = Array.from(pl.name)[0].toUpperCase();
      el('path', { d: 'M-36 9Q-18 -5 0 9T36 9A37 37 0 0 1 -36 9Z', class: 'mud' }, b);
      el('g', { class: 'baby', transform: 'translate(2 -24) scale(.5)' }, b).innerHTML = '<path d="M-24 6Q-34 14 -38 24M24 6Q34 14 38 24" fill="none" stroke="#3d1673" stroke-width="7" stroke-linecap="round"/><path d="M-26 14Q-32 -30 0 -32Q32 -30 26 14Q0 26 -26 14Z" fill="#c49bff" stroke="#3d1673" stroke-width="5"/><circle cx="-10" cy="-8" r="8" fill="#fff"/><circle cx="11" cy="-8" r="8" fill="#fff"/><circle cx="-9" cy="-7" r="4" fill="#14221d"/><circle cx="10" cy="-7" r="4" fill="#14221d"/><path d="M-8 8Q0 15 8 8" fill="none" stroke="#3d1673" stroke-width="4" stroke-linecap="round"/>';
      return g;
    }
    point(p) { this.whose = p; }
    speed(ms) { this.svg.style.setProperty('--fly', ms + 'ms'); }
    hop(p) { const g = this.toks[p]; if (g) { this.layer.appendChild(g); const b = g.firstChild; b.classList.remove('hop'); b.getBoundingClientRect(); b.classList.add('hop'); } }
  }
  Board.prototype.wide = 1.6; Board.prototype.tall = 1.95;   // how far the cells may stretch
  self.BoardView = { Board, LOOKS, icon, emblem };
})();
