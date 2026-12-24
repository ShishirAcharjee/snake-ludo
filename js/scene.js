/* Snake Ludo – fights with crocodiles and snakes, as a small animated drawing. The motion is in style.css. */
self.FightScene = function (foe, win, color, initial, dark, look) {
  'use strict';   // look: the environment's colours, from themes.js
  const [crocTop, crocLow, crocLine] = look.croc, [skin, jaw, edge] = look.snake;
  const teeth = (xs, y, h) => xs.map(x => 'M' + x + ' ' + y + 'l6 ' + h + 'l6 ' + -h + 'z').join('');
  const croc =
    '<g class="beast" stroke="' + crocLine + '" stroke-width="3.500" stroke-linejoin="round">' +
      '<path d="' + teeth([192, 208, 224, 240, 256], 107, -11) + '" fill="#fff" stroke-width="2"/>' +
      '<path d="M540 98L300 102L192 106Q180 108 182 116Q186 126 210 128L300 134L540 138Z" fill="' + crocLow + '"/>' +
      '<g class="jaw"><path d="' + teeth([190, 206, 222, 238, 254], 99, 11) + '" fill="#fff" stroke-width="2"/>' +
        '<path d="M540 102V60L524 48L506 60L488 48L470 60L452 48L434 60L416 48L398 60L380 46L364 58L346 46L330 58Q312 48 298 56Q290 40 274 44Q260 49 258 64L200 78Q180 82 182 93Q184 101 198 102Z" fill="' + crocTop + '"/>' +
        '<circle cx="277" cy="60" r="10" fill="#fff" stroke-width="2.500"/><circle cx="273" cy="61" r="4.500" fill="#14221d" stroke="none"/><circle cx="194" cy="87" r="2.500" fill="' + crocLine + '" stroke="none"/></g>' +
    '</g>';
  const snake =
    '<g class="beast" stroke="' + edge + '" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M268 108Q300 146 340 118T420 108T500 118T580 108" fill="none" stroke-width="42"/><path d="M268 108Q300 146 340 118T420 108T500 118T580 108" fill="none" stroke="' + skin + '" stroke-width="35"/>' +
      '<path d="M290 121Q312 133 340 118T420 108T500 118" fill="none" stroke="#ffffffb0" stroke-width="5" stroke-dasharray="1 17"/>' +
      '<path d="M236 108L186 112M186 112l-13 -7M186 112l-12 8" fill="none" stroke="#d3123c" stroke-width="4"/>' +
      '<path d="M276 104L206 108Q194 111 200 119Q214 131 246 132Q276 132 284 116Z" fill="' + jaw + '"/>' +
      '<g class="jaw"><path d="M208 99l5 17l6 -17zM224 100l4 12l5 -12z" fill="#fff" stroke-width="2"/>' +
        '<path d="M288 112Q296 84 274 70Q250 58 226 74L200 90Q190 98 199 103L268 108Z" fill="' + skin + '"/>' +
        '<circle cx="252" cy="80" r="10" fill="#fff" stroke-width="2.500"/><circle cx="248" cy="81" r="4.500" fill="#14221d" stroke="none"/><circle cx="208" cy="92" r="2" fill="' + edge + '" stroke="none"/></g>' +
    '</g>';
  const box = document.createElement('div');
  box.className = (win ? 'win ' : 'bitten ') + foe; box.style.width = '100%';
  // Only fixed drawing goes in here; the player's initial is set as text below.
  box.innerHTML = '<svg class="croc-scene" viewBox="0 0 320 150" aria-hidden="true">' +
    '<rect width="320" height="150" fill="' + look.sky + '"/><path d="M0 118Q40 110 80 118T160 118T240 118T320 118V150H0Z" fill="' + look.ground + '"/>' +
    (foe === 'snake' ? snake : croc) +
    '<g class="hero">' +
      (win ? '<g class="steel" stroke="#14221d" stroke-width="3" stroke-linejoin="round"><path d="' + (look.machete ? 'M91 96V34Q93 28 100 27Q113 40 111 62L103 96Z' : 'M91 96V42L97 30L103 42V96Z') + '" fill="#e8eef4"/><path d="M80 94H114V102H80Z" fill="#e0a21b"/><path d="M93 102H101V118H93Z" fill="#7a4a21"/></g>' : '') +
      '<circle cx="72" cy="100" r="27" fill="#fff" stroke="#14221d" stroke-width="3.500"/><circle cx="72" cy="100" r="21" fill="' + color + '"/>' +
      '<text x="72" y="110" text-anchor="middle" font-weight="800" font-size="27" fill="' + (dark ? '#14221d' : '#fff') + '"></text>' +
    '</g>' +
    (win ? '<g class="flash" fill="none" stroke-linecap="round"><path d="M118 34Q182 44 176 112" stroke="#fff" stroke-width="11"/><path d="M118 34Q182 44 176 112" stroke="#ffc400" stroke-width="4"/><path d="M190 50l14 -14M200 66l20 -6M184 36l4 -18" stroke="#ff7a1a" stroke-width="5"/></g>' : '') +
    '</svg>';
  box.querySelector('text').textContent = initial;
  return box;
};
