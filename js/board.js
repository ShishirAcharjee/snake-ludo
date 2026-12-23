/* Snake Ludo – draws the board, snakes and tokens as one SVG. */
(function () {
  'use strict';
  const E = self.Engine, ICONS = self.ICONS, NS = 'http://www.w3.org/2000/svg';
  const LOOKS = [{ color: '#e5322d' }, { color: '#1668dc' }, { color: '#ffc400' }, { color: '#0c9a4b' }];
  const SKINS = [['#2fb457', '#0d6b2c'], ['#23a9d6', '#0b5f86'], ['#ef4f4f', '#94181d'], ['#ff8a1f', '#a64700'], ['#a35be0', '#5b2391']];
  const at = n => ({ x: E.PATH[n].x * 100 + 50, y: E.PATH[n].y * 100 + 50 });

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function icon(name, size) {
    const s = el('svg', { viewBox: '0 0 512 512', width: size, height: size, 'aria-hidden': 'true', class: 'icon i-' + name });
    el('path', { d: ICONS[name] }, s);
    return s;
  }

  class Board {
    constructor(svg) {
      this.svg = svg; svg.setAttribute('viewBox', '0 0 1000 1000');
      this.toks = {}; this.key = ''; this.arriving = '';
      svg.addEventListener('click', e => {
        const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 10, y = (e.clientY - r.top) / r.height * 10;
        const t = e.target.closest('.tok.can');
        const n = E.PATH.findIndex(c => c && c.x === Math.floor(x) && c.y === Math.floor(y));
        if (t && this.onToken) return this.onToken(+t.dataset.i);
        // A tap anywhere on a movable token's cell counts too: fingers are bigger than tokens.
        const near = Object.values(this.toks).find(g => g.classList.contains('can') && +g.dataset.pos === n);
        if (near && this.onToken) return this.onToken(+near.dataset.i);
        if (this.onCell && n > 0) this.onCell(n);
      });
    }
    draw(cells) {
      const key = JSON.stringify(cells);
      if (key === this.key) return;
      this.key = key; this.toks = {}; this.svg.textContent = '';
      const g = el('g', {}, this.svg);
      for (let n = 1; n <= E.GOAL; n++) {
        const c = E.PATH[n], x = c.x * 100, y = c.y * 100, o = cells[n];
        el('rect', { x: x, y: y, width: 100, height: 100, class: 'cell c' + (c.x + c.y * 2) % 5 }, g);
        if (n === E.GOAL) {
          el('rect', { x: x + 5, y: y + 5, width: 90, height: 90, rx: 14, class: 'tile goal' }, g);
          el('text', { x: x + 50, y: y + 48, class: 'num' }, g).textContent = 100;
          el('text', { x: x + 50, y: y + 78, class: 'word' }, g).textContent = 'HOME';
        } else if (o && o.t !== 'snake') {
          el('rect', { x: x + 5, y: y + 5, width: 90, height: 90, rx: 14, class: 'tile' }, g);
          el('path', { d: ICONS[o.t], class: 'i-' + o.t, transform: 'translate(' + (x + 22) + ' ' + (y + 31) + ') scale(.111)' }, g);
          el('text', { x: x + 14, y: y + 32, class: 'num small' }, g).textContent = n;
        } else {
          el('text', o ? { x: x + 8, y: y + 28, class: 'num small' } : { x: x + 50, y: y + (n === 1 ? 54 : 65), class: 'num' }, g).textContent = n;
          if (n === 1) el('text', { x: x + 50, y: y + 82, class: 'word' }, g).textContent = 'START';
        }
      }
      const over = el('g', { class: 'over' }, this.svg);
      const nums = Object.keys(cells).map(Number);
      nums.filter(n => cells[n].t === 'balloon').forEach(n => this.rope(over, n, cells[n].to));
      nums.filter(n => cells[n].t === 'snake').forEach((n, i) => this.snake(over, n, cells[n].to, SKINS[i % SKINS.length]));
      this.layer = el('g', {}, this.svg);
    }
    rope(g, a, b) {
      const p = at(a), q = at(b), L = Math.hypot(q.x - p.x, q.y - p.y), f = 46 / L, e = 44 / L;
      const d = 'M' + (p.x + (q.x - p.x) * f) + ' ' + (p.y + (q.y - p.y) * f) + 'L' + (q.x - (q.x - p.x) * e) + ' ' + (q.y - (q.y - p.y) * e);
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
      el('path', { d: 'M' + side(1).concat(side(-1).reverse()).join('L') + 'Z', class: 'sk', fill: skin[0], stroke: skin[1] }, s);
      el('path', { d: 'M' + pts.slice(3, N - 6).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'), class: 'spots' }, s);
      const h = el('g', { transform: 'translate(' + a.x + ' ' + a.y + ') rotate(' + Math.atan2(a.y - pts[3][1], a.x - pts[3][0]) * 180 / Math.PI + ')' }, s);
      el('path', { d: 'M28 0h14l8 -7M42 0l8 7', class: 'tongue' }, h);
      el('path', { d: 'M-24 -13C-12 -31 18 -29 29 -11C34 -4 34 4 29 11C18 29 -12 31 -24 13Z', class: 'sk', fill: skin[0], stroke: skin[1] }, h);
      [-1, 1].forEach(k => { el('circle', { cx: 6, cy: 12 * k, r: 9, fill: '#fff' }, h); el('circle', { cx: 9, cy: 12 * k, r: 4.5, fill: '#14221d' }, h); });
    }
    // Put every token where the state says. can: indexes of the current player's tokens that may be tapped.
    place(S, can) {
      this.draw(S.cells);
      const stacks = {}, live = {}, out = (t, id) => t.pos > 0 && (t.pos < E.GOAL || id === this.arriving);
      S.players.forEach((pl, p) => pl.tokens.forEach((t, i) => { if (out(t, p + '.' + i)) (stacks[t.pos] = stacks[t.pos] || []).push(p + '.' + i); }));
      S.players.forEach((pl, p) => pl.tokens.forEach((t, i) => {
        const id = p + '.' + i; let g = this.toks[id];
        if (!out(t, id)) return;
        live[id] = 1;
        const st = stacks[t.pos], n = st.length, j = st.indexOf(id), c = at(t.pos);
        let x = c.x, y = c.y, k = 1;
        if (n > 1) { k = n > 4 ? .48 : n > 2 ? .6 : .72; const a = j / n * 2 * Math.PI - Math.PI / 2 - (n === 2 ? Math.PI / 4 : 0), r = n > 4 ? 31 : 25; x += Math.cos(a) * r; y += Math.sin(a) * r; }
        if (!g) { g = this.toks[id] = this.token(pl, id, i); g.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(.1)'; this.layer.appendChild(g); g.getBoundingClientRect(); }
        g.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
        g.dataset.pos = t.pos;
        g.classList.toggle('can', S.cur === p && !!can && can.indexOf(i) >= 0);
        g.classList.toggle('jailed', !!t.jail);
      }));
      for (const id in this.toks) if (!live[id]) { this.toks[id].remove(); delete this.toks[id]; }
      if (can && can.length) Object.values(this.toks).forEach(g => { if (g.classList.contains('can')) this.layer.appendChild(g); });
    }
    token(pl, id, i) {
      const g = el('g', { class: 'tok', 'data-i': i }), b = el('g', { class: 'bob' }, g);
      el('circle', { r: 42, class: 'pulse' }, b);
      el('ellipse', { cy: 7, rx: 35, ry: 35, class: 'shade' }, b);
      el('circle', { r: 35, class: 'rim' }, b);
      el('circle', { r: 28, fill: LOOKS[pl.look].color }, b);
      el('text', { y: 13, class: 'ini' + (pl.look === 2 ? ' dark' : '') }, b).textContent = Array.from(pl.name)[0].toUpperCase();
      el('path', { d: 'M-18 -31V31M-6 -35V35M6 -35V35M18 -31V31', class: 'bars' }, b);
      return g;
    }
    speed(ms) { this.svg.style.setProperty('--fly', ms + 'ms'); }
    hop(p, i) { const g = this.toks[p + '.' + i]; if (g) { this.layer.appendChild(g); const b = g.firstChild; b.classList.remove('hop'); b.getBoundingClientRect(); b.classList.add('hop'); } }
  }
  self.BoardView = { Board, LOOKS, icon };
})();
