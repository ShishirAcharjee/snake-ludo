/* Snake Ludo – the alien planet behind the space board.
   paint() draws the whole landscape once, to fit the screen, and it is used as one still picture, so it costs a
   phone nothing. Only a few small things move over it: sky jellies, a sky ray, a falling star and glowing pollen. */
self.PLANET = (function () {
  'use strict';
  const n1 = v => Math.round(v * 10) / 10;

  function paint(W, H) {
    let seed = 20; const r = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
    const m = Math.min(W, H), out = [], defs = []; let ids = 0;
    const add = s => out.push(s), P = (x, y) => n1(x) + ' ' + n1(y);
    const grad = (stops, up) => { const id = 'g' + ids++; defs.push('<linearGradient id="' + id + '" x1="0" y1="' + (up ? 1 : 0) + '" x2="0" y2="' + (up ? 0 : 1) + '">' + stops.map(s => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>').join('') + '</linearGradient>'); return 'url(#' + id + ')'; };
    const ball = (stops, cx, cy) => { const id = 'g' + ids++; defs.push('<radialGradient id="' + id + '" cx="' + (cx || .5) + '" cy="' + (cy || .5) + '" r="' + (cx ? .8 : .5) + '">' + stops.map(s => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>').join('') + '</radialGradient>'); return 'url(#' + id + ')'; };
    const halo = {}, glow = (x, y, rad, c, o) => { const f = halo[c + o] || (halo[c + o] = ball([[0, c, o], [.4, c, o * .4], [1, c, 0]])); add('<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(rad) + '" fill="' + f + '"/>'); };
    defs.push('<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="' + n1(m * .03) + '"/></filter><filter id="mist" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="' + n1(m * .012) + '"/></filter>');

    /* sky */
    const hz = H * .6;
    add('<rect width="' + W + '" height="' + H + '" fill="' + grad([[0, '#140a45'], [.16, '#35137a'], [.32, '#7a2299'], [.46, '#d8438f'], [.55, '#ff8a6a'], [.61, '#ffd48a'], [1, '#ffd48a']]) + '"/>');
    add('<g filter="url(#soft)" opacity=".55"><ellipse cx="' + W * .2 + '" cy="' + H * .1 + '" rx="' + m * .5 + '" ry="' + m * .1 + '" fill="#2f6bff" transform="rotate(-24 ' + W * .2 + ' ' + H * .1 + ')"/><ellipse cx="' + W * .55 + '" cy="' + H * .3 + '" rx="' + m * .6 + '" ry="' + m * .08 + '" fill="#ff5fc4" transform="rotate(-14 ' + W * .55 + ' ' + H * .3 + ')"/></g>');
    for (let i = 0, k = 90 + W * H / 9000; i < k; i++) { const y = Math.pow(r(0, 1), 1.5) * H * .42; add('<circle cx="' + n1(r(0, W)) + '" cy="' + n1(y) + '" r="' + n1(r(.4, 1.5) * (m > 600 ? 1.4 : 1)) + '" fill="#fff" opacity="' + n1(r(.35, 1) * (1 - y / H)) + '"/>'); }
    // northern lights
    [['#4dffc3', .06, .15], ['#5ad1ff', .14, .1]].forEach((a, i) => {
      const f = grad([[0, a[0], 0], [.75, a[0], .55], [1, a[0], 0]]); let top = '', low = '';
      for (let k = -4; k <= 24; k++) { const x = W * k / 20, y = H * a[1] + Math.sin(k * .55 + i * 2) * H * .025 + k * H * .002; top += 'L' + P(x, y); low = 'L' + P(x, y + H * a[2]) + low; }
      add('<path d="M' + top.slice(1) + low + 'Z" fill="' + f + '" filter="url(#mist)"/>');
    });
    // the giant with the rings, and two moons
    { const R = m * (W > H ? .21 : .25), x = W * .7, y = H * .21, ring = (a, w, c, o) => '<ellipse rx="' + n1(R * a) + '" ry="' + n1(R * a * .24) + '" fill="none" stroke="' + c + '" stroke-width="' + n1(R * w) + '" stroke-opacity="' + o + '"/>';
      const rings = ring(1.5, .13, '#ffe3b0', .9) + ring(1.72, .17, '#ff9ed2', .8) + ring(1.94, .08, '#b9a2ff', .9) + ring(2.08, .03, '#fff', .6);
      glow(x, y, R * 2.1, '#ff9be0', .55);
      defs.push('<clipPath id="disc"><circle r="' + n1(R) + '"/></clipPath><clipPath id="far"><rect x="' + -R * 3 + '" y="' + -R * 2 + '" width="' + R * 6 + '" height="' + R * 2 + '"/></clipPath><clipPath id="near"><rect x="' + -R * 3 + '" y="0" width="' + R * 6 + '" height="' + R * 2 + '"/></clipPath>');
      let bands = ''; [[-.72, .14, '#ffd9a0'], [-.42, .2, '#ff8fb3'], [-.12, .12, '#ffe6bd'], [.12, .2, '#d765c8'], [.42, .13, '#ffb48a'], [.66, .2, '#8d4fd6']].forEach(b => { bands += '<path d="M' + P(-R, b[0] * R) + 'Q' + P(0, (b[0] + .16) * R) + ' ' + P(R, b[0] * R) + 'V' + n1((b[0] + b[1]) * R) + 'Q' + P(0, (b[0] + b[1] + .16) * R) + ' ' + P(-R, (b[0] + b[1]) * R) + 'Z" fill="' + b[2] + '" opacity=".75"/>'; });
      add('<g transform="translate(' + P(x, y) + ') rotate(-20)"><g clip-path="url(#far)">' + rings + '</g><g clip-path="url(#disc)"><circle r="' + n1(R) + '" fill="#f58fb4"/>' + bands + '<ellipse cx="' + n1(-R * .35) + '" cy="' + n1(R * .3) + '" rx="' + n1(R * .17) + '" ry="' + n1(R * .09) + '" fill="#fff0cf" opacity=".9"/><circle r="' + n1(R) + '" fill="' + ball([[0, '#fff', .5], [.45, '#fff', 0], [.7, '#3a0f6e', .25], [1, '#1c0850', .85]], .3, .32) + '"/></g><g clip-path="url(#near)">' + rings + '</g></g>');
    }
    [[.17, .19, .062, '#9ff3ff', '#2a6fb8'], [.38, .1, .024, '#ffe9c4', '#c27a5a']].forEach(a => {
      const x = W * a[0], y = H * a[1], R = m * a[2]; glow(x, y, R * 2.4, a[3], .5); add('<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(R) + '" fill="' + ball([[0, a[3]], [1, a[4]]], .35, .3) + '"/>');
      [[-.3, .2, .2], [.3, -.3, .14], [.25, .4, .11]].forEach(c => add('<circle cx="' + n1(x + c[0] * R) + '" cy="' + n1(y + c[1] * R) + '" r="' + n1(c[2] * R) + '" fill="' + a[4] + '" opacity=".45"/>'));
    });
    glow(W * .3, hz, m * .75, '#fff2b8', .95); add('<circle cx="' + W * .3 + '" cy="' + n1(hz - m * .06) + '" r="' + n1(m * .085) + '" fill="#fffbe6"/>');

    /* land */
    const ridge = (y, amp, step, fill, jag) => {
      let d = 'M0 ' + H + 'L' + P(0, y); const a = r(0, 6), b = r(0, 6);
      for (let x = step; x < W + step; x += step) d += 'L' + P(x + r(-.25, .25) * step, y - (Math.sin(x / m * 5 + a) * .5 + Math.sin(x / m * 11 + b) * .3 + r(-jag, jag)) * amp);
      add('<path d="' + d + 'L' + (W + step) + ' ' + H + 'Z" fill="' + fill + '"/>');
    };
    // tall rock pillars with green tops, some joined by an arch
    const pillar = (x, base, h, w, c) => {
      const t = base - h, f = grad([[0, c[0]], [1, c[1]]]);
      add('<path d="M' + P(x - w * .72, base) + 'C' + P(x - w * .35, base - h * .35) + ' ' + P(x - w * .62, t + h * .3) + ' ' + P(x - w * .5, t) + 'Q' + P(x, t - w * .4) + ' ' + P(x + w * .5, t) + 'C' + P(x + w * .4, t + h * .35) + ' ' + P(x + w * .65, base - h * .3) + ' ' + P(x + w * .8, base) + 'Z" fill="' + f + '"/>' +
        '<path d="M' + P(x + w * .1, t) + 'C' + P(x + w * .02, t + h * .4) + ' ' + P(x + w * .3, base - h * .3) + ' ' + P(x + w * .25, base) + 'L' + P(x + w * .8, base) + 'C' + P(x + w * .65, base - h * .3) + ' ' + P(x + w * .4, t + h * .35) + ' ' + P(x + w * .5, t) + 'Z" fill="#1c0b4a" opacity=".28"/>');
      let d = ''; for (let i = 0; i < 5; i++) d += '<ellipse cx="' + n1(x + (i - 2) * w * .24) + '" cy="' + n1(t - r(0, .1) * w) + '" rx="' + n1(w * .24) + '" ry="' + n1(w * .17) + '"/>'; add('<g fill="' + c[2] + '">' + d + '</g>');
    };
    const across = Math.max(1, W / H);
    ridge(hz - H * .01, H * .05, m * .035, grad([[0, '#e0709f'], [.12, '#ffb08c']]), .35);
    for (let i = 0; i < 6 * across; i++) pillar(W * (i + .5) / (6 * across) + r(-.04, .04) * m, hz + H * .05, H * r(.07, .16), m * r(.035, .06), ['#a54a9b', '#e58097', '#6fd6a8']);
    ridge(hz + H * .035, H * .035, m * .03, grad([[0, '#8d3f9c'], [.2, '#c25a95']]), .4);
    for (let i = 0; i < 4 * across; i++) pillar(W * (i + (i % 2 ? .95 : .15)) / (4 * across), hz + H * .09, H * r(.12, .24), m * r(.07, .1), ['#5a2b8f', '#8a3d95', '#35c79a']);

    /* floating islands, with a waterfall and a tree of light on each */
    const island = (x, y, s) => {
      add('<path d="M' + P(x - s, y) + 'L' + P(x - s * .72, y + s * .22) + 'L' + P(x - s * .55, y + s * .2) + 'L' + P(x - s * .34, y + s * .56) + 'L' + P(x - s * .2, y + s * .46) + 'L' + P(x + s * .06, y + s * .92) + 'L' + P(x + s * .2, y + s * .5) + 'L' + P(x + s * .42, y + s * .54) + 'L' + P(x + s * .62, y + s * .2) + 'L' + P(x + s * .8, y + s * .2) + 'L' + P(x + s, y) + 'Z" fill="' + grad([[0, '#a45bb8'], [1, '#42207a']]) + '"/><path d="M' + P(x + s * .1, y) + 'L' + P(x + s * .06, y + s * .92) + 'L' + P(x + s * .2, y + s * .5) + 'L' + P(x + s * .42, y + s * .54) + 'L' + P(x + s * .62, y + s * .2) + 'L' + P(x + s, y) + 'Z" fill="#200c52" opacity=".35"/>');
      add('<path d="M' + P(x - s * 1.04, y) + 'Q' + P(x - s * .6, y - s * .2) + ' ' + P(x, y - s * .15) + 'T' + P(x + s * 1.04, y) + 'Q' + P(x + s * .5, y + s * .14) + ' ' + P(x, y + s * .11) + 'T' + P(x - s * 1.04, y) + 'Z" fill="' + grad([[0, '#8dffb8'], [1, '#17a58b']]) + '"/>');
      add('<path d="M' + P(x - s * .1, y - s * .03) + 'h' + n1(s * .15) + 'V' + n1(y + s * 1.5) + 'h' + n1(-s * .13) + 'Z" fill="' + grad([[0, '#fff'], [.45, '#c9f5ff', .85], [1, '#9fe8ff', 0]]) + '"/>');
      [[.42, .6, '#ff7bd5'], [-.55, .42, '#ffd166']].forEach(t => {
        const tx = x + s * t[0], ty = y - s * .1, h = s * t[1]; glow(tx, ty - h, h * .95, t[2], .7);
        add('<path d="M' + P(tx - h * .06, ty + h * .05) + 'Q' + P(tx + h * .08, ty - h * .5) + ' ' + P(tx - h * .02, ty - h) + 'h' + n1(h * .07) + 'Q' + P(tx + h * .16, ty - h * .5) + ' ' + P(tx + h * .1, ty + h * .05) + 'Z" fill="#4a1f78"/>' + [[0, -1.05, .36], [-.32, -.85, .25], [.34, -.86, .27]].map(c => '<circle cx="' + n1(tx + c[0] * h) + '" cy="' + n1(ty + c[1] * h) + '" r="' + n1(c[2] * h) + '" fill="' + t[2] + '"/><circle cx="' + n1(tx + (c[0] - .08) * h) + '" cy="' + n1(ty + (c[1] - .1) * h) + '" r="' + n1(c[2] * h * .5) + '" fill="#fff" opacity=".45"/>').join(''));
      });
    };
    island(W * .23, H * .37, m * .15); island(W * .84, H * .45, m * .11); island(W * .55, H * .43, m * .06);
    if (across > 1.2) { island(W * .43, H * .3, m * .08); island(W * .95, H * .2, m * .09); }

    /* a shining lake */
    const lake = H * .69, shore = H * .84;
    add('<rect y="' + n1(lake) + '" width="' + W + '" height="' + n1(H - lake) + '" fill="' + grad([[0, '#ffc09a'], [.1, '#f0799f'], [.28, '#8d4cc0'], [.55, '#2c5fb8'], [1, '#143a80']]) + '"/>');
    add('<rect x="' + -W * .2 + '" y="' + n1(lake - H * .012) + '" width="' + W * 1.4 + '" height="' + n1(H * .03) + '" fill="#fff0d0" opacity=".55" filter="url(#mist)"/>');
    for (let i = 0; i < 26; i++) { const f = i / 26, y = lake + (shore - lake) * f; add('<ellipse cx="' + n1(W * .3 + r(-1, 1) * m * .05 * (1 + f)) + '" cy="' + n1(y) + '" rx="' + n1(m * r(.03, .12) * (.6 + f)) + '" ry="' + n1(m * .0035) + '" fill="#fff6d0" opacity="' + n1(.9 - f * .6) + '"/>'); }
    for (let i = 0; i < 40 * across; i++) { const f = r(0, 1); add('<ellipse cx="' + n1(r(0, W)) + '" cy="' + n1(lake + (shore - lake) * f) + '" rx="' + n1(m * r(.015, .06)) + '" ry="' + n1(m * .002) + '" fill="#d9f4ff" opacity=".35"/>'); }

    /* the near shore: crystals, giant mushrooms and curling ferns, all glowing */
    const crystal = (x, y, s, c) => {
      glow(x, y - s * .5, s * 1.15, c[0], .75);
      [[-.32, .55, -22, .15], [.34, .62, 20, .16], [-.12, .82, -8, .17], [.1, 1.05, 6, .2]].forEach(k => {
        const h = s * k[1], w = s * k[3]; add('<g transform="translate(' + P(x + k[0] * s * .6, y) + ') rotate(' + k[2] + ')"><path d="M' + P(-w, 0) + 'L' + P(-w * .8, -h * .72) + 'L' + P(0, -h) + 'L' + P(w * .15, 0) + 'Z" fill="' + c[1] + '"/><path d="M' + P(w * .15, 0) + 'L' + P(0, -h) + 'L' + P(w * .85, -h * .66) + 'L' + P(w, 0) + 'Z" fill="' + c[2] + '"/><path d="M' + P(-w * .8, -h * .72) + 'L' + P(0, -h) + 'L' + P(-w * .1, -h * .62) + 'Z" fill="#fff" opacity=".75"/></g>');
      });
    };
    const shroom = (x, y, s, c) => {
      glow(x, y - s * .85, s * 1.05, c[0], .65);
      const cap = 'M' + P(x - s * .52, y - s * .72) + 'C' + P(x - s * .5, y - s * 1.28) + ' ' + P(x + s * .5, y - s * 1.28) + ' ' + P(x + s * .52, y - s * .72) + 'Q' + P(x, y - s * .56) + ' ' + P(x - s * .52, y - s * .72) + 'Z';
      add('<path d="M' + P(x - s * .1, y) + 'Q' + P(x - s * .02, y - s * .4) + ' ' + P(x - s * .1, y - s * .75) + 'H' + n1(x + s * .1) + 'Q' + P(x + s * .06, y - s * .4) + ' ' + P(x + s * .14, y) + 'Z" fill="' + grad([[0, '#fff'], [1, '#7f8fe0']]) + '"/><path d="' + cap + '" fill="' + grad([[0, c[1]], [1, c[2]]]) + '"/><path d="M' + P(x - s * .52, y - s * .72) + 'Q' + P(x, y - s * .56) + ' ' + P(x + s * .52, y - s * .72) + 'Q' + P(x, y - s * .8) + ' ' + P(x - s * .52, y - s * .72) + 'Z" fill="#fff" opacity=".75"/>' +
        [[-.27, -.86, .07], [-.02, -1.02, .085], [.25, -.88, .06], [.08, -.83, .045]].map(k => '<ellipse cx="' + n1(x + k[0] * s) + '" cy="' + n1(y + k[1] * s) + '" rx="' + n1(k[2] * s) + '" ry="' + n1(k[2] * s * .8) + '" fill="#fff" opacity=".85"/>').join(''));
    };
    const fern = (x, y, s, c, k) => add('<path d="M' + P(x, y) + 'C' + P(x + k * s * .05, y - s * .6) + ' ' + P(x + k * s * .2, y - s) + ' ' + P(x + k * s * .5, y - s) + 'S' + P(x + k * s * .85, y - s * .5) + ' ' + P(x + k * s * .55, y - s * .48) + 'S' + P(x + k * s * .36, y - s * .76) + ' ' + P(x + k * s * .53, y - s * .74) + '" fill="none" stroke="' + c + '" stroke-width="' + n1(s * .075) + '" stroke-linecap="round"/>');
    const CR = [['#46f0ff', '#a8fbff', '#1ba4d8'], ['#ff6bd6', '#ffc2f0', '#c02fa8'], ['#a98bff', '#ddd0ff', '#6a3fd8']], SH = [['#ff5fa8', '#ff8fc0', '#d11f7a'], ['#4dffd0', '#8dffe0', '#0fa89a'], ['#ffb347', '#ffd98a', '#f06a2a']];
    ridge(shore - H * .015, H * .018, m * .04, grad([[0, '#1fae9a'], [.25, '#125a78'], [1, '#101c4a']]), .3);
    const k = 5 * across;
    for (let i = 0; i < k; i++) { const x = W * (i + .5) / k + r(-.05, .05) * m; (i % 2 ? shroom : crystal)(x, shore + H * r(.005, .03), m * r(.12, .2), i % 2 ? SH[i % 3] : CR[i % 3]); }
    ridge(shore + H * .055, H * .016, m * .03, grad([[0, '#0f7f86'], [.3, '#0d3f63'], [1, '#0a1238']]), .4);
    for (let i = 0; i < 9 * across; i++) fern(W * (i + r(.2, .8)) / (9 * across), shore + H * r(.06, .09), m * r(.09, .16), ['#4dffb8', '#29d6c0', '#ff8fd6', '#8fe8ff'][i % 4], i % 2 ? 1 : -1);
    for (let i = 0; i < k; i++) { const x = W * (i + 1) / k + r(-.06, .06) * m; (i % 2 ? crystal : shroom)(x, shore + H * r(.09, .13), m * r(.12, .19), i % 2 ? CR[(i + 1) % 3] : SH[(i + 1) % 3]); }
    for (let i = 0; i < 40 * across; i++) glow(r(0, W), H * r(.62, 1), m * r(.008, .022), ['#fff6a8', '#8dffe0', '#ffb3ec'][i % 3], .95);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><defs>' + defs.join('') + '</defs>' + out.join('') + '</svg>';
  }

  const JELLY = '<svg viewBox="-50 -50 100 130"><g fill="none" stroke-linecap="round" stroke-width="3.500"><path d="M-26 6q-10 18 0 34t-4 30M-9 9q-9 20 2 36t-3 32M9 9q9 20 -2 36t3 32M26 6q10 18 0 34t4 30" stroke="CC" opacity=".8"/></g><path d="M-38 6C-40 -56 40 -56 38 6Q28 14 19 6Q9 16 0 7Q-9 16 -19 6Q-28 14 -38 6Z" fill="CC" fill-opacity=".72" stroke="#fff" stroke-opacity=".8" stroke-width="2.500"/><path d="M-20 -4C-21 -30 21 -30 20 -4Z" fill="#fff" fill-opacity=".4"/><path d="M-27 -14Q-24 -30 -11 -36" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
  const RAY = '<svg viewBox="-100 -40 200 80"><path d="M70 2Q88 4 100 0Q86 12 66 8Z" fill="#2a1a6e"/><path d="M-62 0Q-40 -14 -12 -12Q0 -38 34 -40Q24 -16 44 -4Q72 -2 72 5Q44 12 26 10Q26 30 8 38Q-2 18 -18 12Q-46 12 -62 0Z" fill="#3c2a96"/><path d="M-50 1Q-20 -4 40 4Q0 14 -50 1Z" fill="#8f7bff" opacity=".8"/><circle cx="-44" cy="-3" r="2.500" fill="#8dffe0"/><g fill="#8dffe0"><circle cx="-8" cy="-14" r="2"/><circle cx="6" cy="-22" r="2"/><circle cx="18" cy="-30" r="2"/><circle cx="0" cy="17" r="2"/><circle cx="8" cy="26" r="2"/></g></svg>';

  // Put the planet behind the page, or take it away.
  let box = null, size = '', timer = 0;
  function draw() {
    // A phone's address bar coming and going is no reason to paint again.
    const w = innerWidth, h = innerHeight, old = size.split('x'); if (!box || !w || !h || (+old[0] === w && Math.abs(old[1] - h) < 130)) return;
    size = w + 'x' + h; box.firstChild.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(paint(w, h)) + '")';
  }
  function show(on) {
    if (!on) { if (box) box.hidden = true; return; }
    if (!box) {
      box = document.createElement('div'); box.id = 'planet'; box.setAttribute('aria-hidden', 'true');
      box.innerHTML = '<div class="land"></div><i class="meteor"></i><div class="ray-fish">' + RAY + '</div>' + ['#ff9be8', '#8df3ff', '#c6a8ff'].map((c, i) => '<div class="jelly j' + i + '"><div>' + JELLY.replace(/CC/g, c) + '</div></div>').join('') + Array.from({ length: 12 }, (_, i) => '<i class="pollen" style="left:' + (4 + i * 8.1) + '%;animation-delay:-' + (i * 5 % 13) + 's;animation-duration:' + (11 + i % 5 * 2) + 's"></i>').join('');
      document.body.prepend(box); addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(draw, 200); });
    }
    box.hidden = false; draw();
  }
  return { paint, show };
})();
