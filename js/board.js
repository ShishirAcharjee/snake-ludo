/* Snake Ludo – draws the board, snakes and tokens as one SVG. */
(function () {
  'use strict';
  const E = self.Engine, ICONS = self.ICONS, NS = 'http://www.w3.org/2000/svg';
  const LOOKS = [
    { icon: 'elephant', name: 'Elephant', color: '#f04a35' },
    { icon: 'tiger', name: 'Tiger', color: '#ffd02e' },
    { icon: 'camel', name: 'Camel', color: '#4c9bf5' },
    { icon: 'monkey', name: 'Monkey', color: '#58c25a' },
    { icon: 'owl', name: 'Owl', color: '#ff8fc7' },
    { icon: 'rooster', name: 'Rooster', color: '#ffffff' }
  ];
  const SKINS = [['#1f9d6b', '#ffd02e'], ['#e4572e', '#ffe9b8'], ['#2b6cc4', '#ffb52e'], ['#8a3ea8', '#ffd02e'], ['#c0304f', '#ffe9b8'], ['#157a84', '#ff9d5c']];
  const at = n => ({ x: E.PATH[n].x * 100 + 50, y: E.PATH[n].y * 100 + 50 });

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function icon(name, size, cls) {
    const s = el('svg', { viewBox: '0 0 512 512', width: size || 24, height: size || 24, 'aria-hidden': 'true', class: 'icon ' + (cls || '') });
    el('path', { d: ICONS[name] || ICONS.mystery }, s);
    return s;
  }
  const stamp = (name, x, y, size, parent, cls) => el('path', { d: ICONS[name], class: cls || 'stamp', transform: 'translate(' + (x - size / 2) + ' ' + (y - size / 2) + ') scale(' + size / 512 + ')' }, parent);

  class Board {
    constructor(svg) {
      this.svg = svg; svg.setAttribute('viewBox', '-8 -8 1016 1016');
      this.toks = {}; this.key = '';
      svg.addEventListener('click', e => {
        const t = e.target.closest('[data-tok]');
        if (t && t.classList.contains('can') && this.onToken) { const [p, i] = t.dataset.tok.split('.').map(Number); return this.onToken(p, i); }
        const r = svg.getBoundingClientRect(), k = 1016 / r.width;
        const x = Math.floor(((e.clientX - r.left) * k - 8) / 100), y = Math.floor(((e.clientY - r.top) * k - 8) / 100);
        const n = E.PATH.findIndex((c, j) => j && j <= E.LAST && c.x === x && c.y === y);
        if (this.onCell) this.onCell(n > 0 ? n : E.GOAL);
      });
    }
    draw(cells) {
      const key = JSON.stringify(cells);
      if (key === this.key) return;
      this.key = key; this.toks = {}; this.svg.textContent = '';
      const base = el('g', {}, this.svg);
      this.marks = null;
      el('rect', { x: -4, y: -4, width: 1008, height: 1008, class: 'ground' }, base);
      for (let n = 1; n <= E.LAST; n++) {
        const c = E.PATH[n], x = c.x * 100, y = c.y * 100, o = cells[n], kind = o && E.CELLS[o.t] ? E.CELLS[o.t].k : o ? 'help' : '';
        el('rect', { x: x, y: y, width: 100, height: 100, class: 'cell r' + E.ring(n) + (n % 2 ? ' odd' : '') }, base);
        if (o) {
          el('rect', { x: x + 9, y: y + 9, width: 82, height: 82, rx: 12, class: 'tile ' + kind + (o.t === 'fog' ? ' fogged' : '') }, base);
          if (o.t !== 'snake') stamp(o.t, x + 50, y + 54, 58, base, 'stamp');
        }
        if (n === 1) { stamp('egg', x + 50, y + 52, 56, base, 'inkstamp'); }
        el('text', { x: x + 14, y: y + 29, class: 'num' + (o ? ' on' : '') }, base).textContent = n;
      }
      // Walls between neighbouring coils, so the way round is obvious.
      const idx = {}; for (let n = 1; n <= E.LAST; n++) idx[E.PATH[n].x + ',' + E.PATH[n].y] = n;
      let walls = '';
      for (let n = 1; n <= E.LAST; n++) {
        const c = E.PATH[n];
        [[1, 0], [0, 1]].forEach(d => {
          const m = idx[(c.x + d[0]) + ',' + (c.y + d[1])] || (c.x + d[0] < 10 && c.y + d[1] < 10 ? 97 : 0);
          if (m && Math.abs(m - n) !== 1) walls += d[0] ? 'M' + (c.x + 1) * 100 + ' ' + c.y * 100 + 'v100' : 'M' + c.x * 100 + ' ' + (c.y + 1) * 100 + 'h100';
        });
      }
      [[4, 4, 'h200'], [4, 4, 'v100'], [6, 4, 'v200'], [4, 6, 'h200']].forEach(w => { walls += 'M' + w[0] * 100 + ' ' + w[1] * 100 + w[2]; });
      el('path', { d: walls, class: 'wall' }, base);
      // Little arrows where the track turns.
      for (let n = 2; n <= E.LAST; n++) if (n === E.LAST || E.PATH[n].d !== E.PATH[n - 1].d) {
        const c = at(n), d = n === E.LAST ? 0 : E.PATH[n].d, r = [0, -90, 180, 90][d];
        const e = [[50, 0], [0, -50], [-50, 0], [0, 50]][d];
        el('path', { d: 'M-9 -11L11 0L-9 11Z', class: 'turn', transform: 'translate(' + (c.x + e[0]) + ' ' + (c.y + e[1]) + ') rotate(' + r + ')' }, base);
      }
      // The palace
      const g = el('g', { class: 'palace' }, base);
      el('rect', { x: 403, y: 403, width: 194, height: 194 }, g);
      for (let i = 0; i < 16; i++) el('path', { d: 'M500 500L' + (500 + 97 * Math.cos(i * Math.PI / 8)) + ' ' + (500 + 97 * Math.sin(i * Math.PI / 8)) + 'L' + (500 + 97 * Math.cos((i + .5) * Math.PI / 8)) + ' ' + (500 + 97 * Math.sin((i + .5) * Math.PI / 8)) + 'Z', class: 'ray' }, g);
      stamp('palace', 500, 492, 120, g, 'inkstamp');
      el('text', { x: 500, y: 587, class: 'home' }, g).textContent = 'HOME';
      const over = el('g', { class: 'over' }, this.svg);
      const nums = Object.keys(cells).map(Number);
      nums.filter(n => cells[n].t === 'balloon' || cells[n].t === 'ship').forEach(n => this.rope(over, n, cells[n].to, cells[n].t));
      nums.filter(n => cells[n].t === 'snake').forEach((n, i) => this.snake(over, n, cells[n].to, SKINS[i % SKINS.length]));
      this.flagLayer = el('g', {}, this.svg);
      this.tokLayer = el('g', {}, this.svg);
    }
    rope(g, a, b, t) {
      const p = at(a), q = at(b), dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, bend = Math.min(60, L * .22);
      const cx = (p.x + q.x) / 2 + nx * bend, cy = (p.y + q.y) / 2 + ny * bend;
      const s = 44 / Math.hypot(cx - p.x, cy - p.y), x0 = p.x + (cx - p.x) * s, y0 = p.y + (cy - p.y) * s;
      const e = 12 / Math.hypot(cx - q.x, cy - q.y), x1 = q.x + (cx - q.x) * e, y1 = q.y + (cy - q.y) * e;
      const d = 'M' + x0 + ' ' + y0 + 'Q' + cx + ' ' + cy + ' ' + x1 + ' ' + y1;
      el('path', { d: d, class: 'rope under' }, g); el('path', { d: d, class: 'rope ' + t }, g);
      if (t === 'balloon') el('circle', { cx: q.x, cy: q.y, r: 13, class: 'landing' }, g);
    }
    snake(g, head, tail, skin) {
      const a = at(head), b = at(tail), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const waves = Math.max(1, Math.round(L / 150)), N = 40, pts = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N, w = Math.sin(f * waves * 2 * Math.PI) * 24 * Math.min(1, f * 5) * Math.min(1, (1 - f) * 3);
        pts.push([a.x + dx * f - uy * w, a.y + dy * f + ux * w]);
      }
      const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
      const s = el('g', { class: 'snake' }, g);
      el('path', { d: d, class: 'sk-out' }, s);
      el('path', { d: d, class: 'sk-body', stroke: skin[0] }, s);
      el('path', { d: d, class: 'sk-mark', stroke: skin[1] }, s);
      const ang = Math.atan2(a.y - pts[3][1], a.x - pts[3][0]) * 180 / Math.PI;
      const h = el('g', { transform: 'translate(' + a.x + ' ' + a.y + ') rotate(' + ang + ')' }, s);
      el('path', { d: 'M24 0h15l8 -7M39 0l8 7', class: 'tongue' }, h);
      el('path', { d: 'M-24 -11C-14 -27 14 -25 25 -9C30 -3 30 3 25 9C14 25 -14 27 -24 11Z', fill: skin[0], class: 'sk-head' }, h);
      [-1, 1].forEach(k => { el('circle', { cx: 6, cy: 10 * k, r: 6.5, class: 'eye' }, h); el('circle', { cx: 8, cy: 10 * k, r: 3, class: 'pupil' }, h); });
    }
    // Put every token where the state says. opts.can: list of "p.t" that may be tapped.
    place(S, can) {
      this.draw(S.cells);
      const stacks = {}, live = {};
      S.players.forEach((pl, p) => pl.tokens.forEach((t, i) => { if (t.pos > 0) (stacks[t.pos] = stacks[t.pos] || []).push([p, i]); }));
      this.flagLayer.textContent = '';
      S.players.forEach((pl, p) => pl.tokens.forEach((t, i) => {
        if (t.flag && t.pos <= E.LAST) {
          const c = at(t.flag), k = p * 13 - 30;
          el('path', { d: 'M' + (c.x + k) + ' ' + (c.y + 46) + 'v-30l20 8l-20 8', class: 'pennant', fill: LOOKS[pl.look].color }, this.flagLayer);
        }
        const id = p + '.' + i;
        let g = this.toks[id];
        if (t.pos < 1) { if (g) { g.remove(); delete this.toks[id]; } return; }
        live[id] = 1;
        const st = stacks[t.pos], n = st.length, j = st.findIndex(s => s[0] === p && s[1] === i), c = at(t.pos);
        let x = c.x, y = c.y, k = 1;
        if (t.pos === E.GOAL) { k = .62; x = 430 + (j % 5) * 35; y = 430 + Math.floor(j / 5) * 34; if (y > 470) y += 0; }
        else if (n > 1) { k = n > 4 ? .5 : .68; const a = j / n * 2 * Math.PI - Math.PI / 2 - (n === 2 ? Math.PI / 4 : 0), r = n > 4 ? 30 : 23; x += Math.cos(a) * r; y += Math.sin(a) * r; }
        if (!g) { g = this.toks[id] = this.token(pl, p, i, S.players[p].tokens.length); g.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(.2)'; this.tokLayer.appendChild(g); g.getBoundingClientRect(); }
        g.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
        const cl = g.classList;
        cl.toggle('can', !!can && can.indexOf(id) >= 0);
        cl.toggle('cur', S.cur === p); cl.toggle('shielded', !!t.shield); cl.toggle('dbl', !!t.dbl); cl.toggle('caged', !!(t.trap && t.trap.k === 'jail'));
        const badge = t.bomb ? 'bomb' : t.trap ? t.trap.k : t.dbl ? 'double' : '';
        const mark = badge + (t.bomb || '');
        if (g.dataset.badge !== mark) {
          g.dataset.badge = mark; const b = g.querySelector('.badge'); b.textContent = '';
          if (badge) {
            el('circle', { cx: 28, cy: -28, r: 21, class: 'bdg ' + badge }, b);
            stamp(badge === 'strand' ? 'island' : badge, 28, -28, 27, b, 'stamp');
          }
        }
      }));
      for (const id in this.toks) if (!live[id]) { this.toks[id].remove(); delete this.toks[id]; }
    }
    token(pl, p, i, many) {
      const L = LOOKS[pl.look], g = el('g', { class: 'tok', 'data-tok': p + '.' + i });
      const b = el('g', { class: 'bob' }, g);
      el('circle', { r: 49, class: 'pulse' }, b);
      el('circle', { cy: 5, r: 38, class: 'shade' }, b);
      el('circle', { r: 45, class: 'ward' }, b);
      el('circle', { r: 38, class: 'rim' }, b);
      el('circle', { r: 31, class: 'disc', fill: L.color }, b);
      stamp(L.icon, 0, many > 1 ? -3 : 0, 44, b, 'inkstamp');
      if (many > 1) { el('circle', { cx: 0, cy: 31, r: 13, class: 'pipbg' }, b); el('text', { x: 0, y: 38, class: 'pip' }, b).textContent = i + 1; }
      el('g', { class: 'badge' }, b);
      return g;
    }
    speed(ms) { this.svg.style.setProperty('--fly', ms + 'ms'); }
    hop(p, i) { const g = this.toks[p + '.' + i]; if (g) { this.tokLayer.appendChild(g); const b = g.firstChild; b.classList.remove('hop'); b.getBoundingClientRect(); b.classList.add('hop'); } }
  }
  self.BoardView = { Board, LOOKS, icon };
})();
