/* Snake Ludo for Android – the landscape behind each board. Drawn 400 wide by 860 high, anchored to the bottom. */
self.WORLDS = (function () {
  'use strict';
  const I = self.ICONS;
  const icon = (d, x, y, s, fill, turn) => '<path d="' + d + '" fill="' + fill + '" transform="translate(' + x + ' ' + y + ') rotate(' + (turn || 0) + ') scale(' + s / 512 + ') translate(-256 -256)"/>';
  const cloud = (x, y, k, o) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')" opacity="' + o + '"><path d="M-62 20Q-66 -4 -42 -8Q-36 -36 -8 -32Q14 -52 34 -28Q62 -28 62 -2Q78 4 70 20Z" fill="#fff"/><path d="M-62 20Q-64 8 -56 1Q-40 14 -8 8Q30 16 72 8Q74 14 70 20Z" fill="#cfeaf8"/></g>';
  const tree = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-4 0V-26H4V0Z" fill="#7a5230"/><circle cy="-42" r="24" fill="#2f9152"/><path d="M-12 -62A24 24 0 0 1 20 -30A26 26 0 0 0 -12 -62Z" fill="#54b86c"/></g>';
  const drape = (x, len, sway) => {   // a hanging jungle vine with leaves
    let s = '<path d="M' + x + ' -10Q' + (x + sway) + ' ' + len / 2 + ' ' + x + ' ' + len + '" fill="none" stroke="#1d5f38" stroke-width="5" stroke-linecap="round"/>';
    for (let i = 1; i < len / 26; i++) { const t = i * 26 / len, px = x + 2 * sway * t * (1 - t); s += '<path d="M0 0Q12 -14 26 -4Q14 8 0 0Z" fill="' + (i % 3 ? '#2f8a4c' : '#4bab5c') + '" transform="translate(' + px + ' ' + i * 26 + ') scale(' + (i % 2 ? 1 : -1) + ' 1) rotate(24)"/>'; }
    return s;
  };
  const stars = Array.from({ length: 34 }, (_, i) => '<circle cx="' + (i * 151 % 400) + '" cy="' + (i * 89 % 300) + '" r="' + (1 + i % 3 * .6) + '"/>').join('');
  const grad = (id, stops) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' + stops.map(s => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"/>').join('') + '</linearGradient>';
  const wrap = (env, body) => '<svg class="world ' + env + '" viewBox="0 0 400 860" preserveAspectRatio="xMidYMax slice">' + body + '</svg>';

  return {
    classic: wrap('classic', '<defs>' + grad('wc', [[0, '#1f8fdc'], [.62, '#9fe0fb']]) + '</defs><rect width="400" height="860" fill="url(#wc)"/>' +
      '<circle cx="332" cy="176" r="66" fill="#ffe98a" opacity=".35"/><circle cx="332" cy="176" r="44" fill="#ffd83d"/>' +
      '<g class="drift">' + cloud(70, 236, .8, .95) + cloud(352, 300, .62, .9) + cloud(210, 130, .5, .8) + '</g>' +
      '<path d="M0 470Q70 400 150 452T300 430T400 456V860H0Z" fill="#93dc9f"/>' + tree(60, 452, .7) + tree(92, 448, .5) + tree(330, 446, .75) +
      '<path d="M0 540Q90 470 210 526T400 500V860H0Z" fill="#5fc47a"/>' + tree(366, 522, 1.1) + tree(26, 530, 1.05) +
      '<path d="M0 632Q120 566 250 618T400 600V860H0Z" fill="#37a862"/><path d="M0 742Q140 692 270 732T400 716V860H0Z" fill="#23894c"/>'),
    amazon: wrap('amazon', '<defs>' + grad('wa', [[0, '#0b3b2d'], [.55, '#3f9a5f'], [.8, '#b7dd8e']]) + '</defs><rect width="400" height="860" fill="url(#wa)"/>' +
      '<path d="M150 0H210L120 620H-60ZM270 0H310L330 620H200Z" fill="#e8f7a8" opacity=".13"/>' +
      '<path d="M0 420Q40 330 90 380Q130 300 190 372Q250 310 290 376Q350 320 400 390V860H0Z" fill="#2f8353"/>' +
      '<path d="M0 520Q50 440 110 486Q170 420 230 492Q300 430 400 500V860H0Z" fill="#1f6b45"/>' +
      '<path d="M70 -5V520M338 -5V540" stroke="#0a2e22" stroke-width="26"/><path d="M62 -5V520M330 -5V540" stroke="#164d37" stroke-width="7"/>' +
      '<path d="M0 640Q120 600 200 634T400 620V860H0Z" fill="#124f38"/><path d="M400 660Q250 672 190 730T40 860H400Z" fill="#2a8fa3"/><path d="M400 690Q290 700 240 752T150 860M400 740Q330 750 300 800" fill="none" stroke="#7fd0d6" stroke-width="5" stroke-linecap="round" opacity=".7"/>' +
      drape(24, 250, 18) + drape(378, 320, -20) + drape(200, 90, 10) +
      icon(I.leaf, 10, 640, 190, '#1a7a47', 40) + icon(I.leaf, 392, 600, 170, '#238c50', -50) + icon(I.leaf, 0, 800, 230, '#0f5f3b', 60) + icon(I.leaf, 398, 830, 200, '#146b41', -30)),
    desert: wrap('desert', '<defs>' + grad('wd', [[0, '#2b1a5c'], [.3, '#8a2f7c'], [.5, '#ee6a4a'], [.6, '#ffc06a']]) + '</defs><rect width="400" height="860" fill="url(#wd)"/><g fill="#fff" opacity=".8">' + stars + '</g>' +
      '<circle cx="78" cy="196" r="42" fill="#ffe7c4"/><path d="M78 154A42 42 0 0 1 78 238A56 56 0 0 0 78 154Z" fill="#f0b48c"/><circle cx="66" cy="186" r="7" fill="#f3cda4"/><circle cx="84" cy="212" r="5" fill="#eab98f"/><circle cx="134" cy="146" r="12" fill="#ff9d7a"/>' +
      '<path d="M0 470L18 410H92L108 470ZM270 476L292 384H352L366 476ZM352 476L364 432H400V476Z" fill="#a83f56"/><path d="M60 410H92L108 470H72ZM328 384H352L366 476H336Z" fill="#7f2c4b"/>' +
      '<path d="M0 470Q110 430 220 474T400 462V860H0Z" fill="#e8895a"/><path d="M0 552Q130 480 260 540T400 520V860H0Z" fill="#dd9a4e"/><path d="M130 512Q200 512 260 540T400 520V640Q240 600 130 512Z" fill="#c47a3c"/>' +
      '<path d="M0 640Q90 590 210 640T400 622V860H0Z" fill="#efb765"/><path d="M0 742Q150 690 280 742T400 728V860H0Z" fill="#d9964a"/>' +
      icon(I.cactus, 36, 498, 92, '#2c6b4a') + icon(I.cactus, 368, 560, 120, '#24583f') +
      '<g transform="translate(300 262) scale(.5)"><g class="hover">' + self.ALIENS.ship('glorp', 4) + '</g></g>')
  };
})();
