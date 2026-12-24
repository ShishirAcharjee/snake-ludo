/* Snake Ludo – drawings for the space board: the traps, the two kinds of aliens and their ships.
   Everything is fixed SVG markup, drawn around 0,0. A trap is about 80 wide, a ship about 190. */
self.SPACE = (function () {
  'use strict';
  const L = 'stroke-linejoin="round" stroke-linecap="round"';
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n, i)).join('');
  const flame = '<g class="flame"><path d="M-11 24Q-15 40 0 54Q15 40 11 24Z" fill="#ff8a1f"/><path d="M-6 24Q-8 35 0 44Q8 35 6 24Z" fill="#fff0a0"/></g>';
  const body = '<path d="M-14 6L-27 21L-25 32L-11 25ZM14 6L27 21L25 32L11 25Z" fill="#ff4d6d" stroke="#4d0b2a" stroke-width="3.500"/><path d="M0 -45C15 -32 18 -8 13 26H-13C-18 -8 -15 -32 0 -45Z" fill="#fff" stroke="#2b1b5e" stroke-width="3.500"/><path d="M0 -45C8 -38 12 -30 14 -22H-14C-12 -30 -8 -38 0 -45Z" fill="#ff4d6d" stroke="#2b1b5e" stroke-width="3.500"/><circle cy="-5" r="8" fill="#5ad1ff" stroke="#2b1b5e" stroke-width="3.500"/><path d="M-7 15H7" stroke="#b9a2ff" stroke-width="5"/>';
  const TRAPS = {
    rocket: '<g ' + L + '><ellipse cy="38" rx="34" ry="7" fill="#ffd166" stroke="#7a4a00" stroke-width="3"/><g class="ready" transform="translate(0 -1)"><g class="purr">' + body + '</g></g></g>',
    slime: '<g ' + L + '><path d="M-39 15Q-46 -4 -28 -8Q-25 -32 -1 -27Q20 -36 27 -13Q47 -9 40 14Q37 32 12 27Q-3 39 -16 27Q-36 32 -39 15Z" fill="#7fe23b" stroke="#1f5208" stroke-width="4"/>' +
      '<path d="M-27 1Q-20 -17 -4 -17" fill="none" stroke="#d9ffb8" stroke-width="5"/><circle class="blip" cx="12" cy="-3" r="8" fill="#b6f57f" stroke="#1f5208" stroke-width="3"/><circle class="blip late" cx="-10" cy="13" r="5.500" fill="#b6f57f" stroke="#1f5208" stroke-width="3"/><circle cx="26" cy="12" r="3.500" fill="#1f5208"/></g>',
    egg: '<g class="wobble" ' + L + '><path d="M0 -37C19 -37 29 -9 29 8A29 28 0 0 1 -29 8C-29 -9 -19 -37 0 -37Z" fill="#c49bff" stroke="#3d1673" stroke-width="4"/><circle cx="-13" cy="-13" r="5" fill="#8a4fe0"/><circle cx="11" cy="-20" r="4" fill="#8a4fe0"/><circle cx="-8" cy="25" r="4" fill="#8a4fe0"/>' +
      '<path d="M-27 -1L-15 -9L-6 1L4 -9L14 0L27 -6L28 11L16 17L6 9L-5 18L-16 10L-28 14Z" fill="#26093f" stroke="#3d1673" stroke-width="3"/><circle cx="-8" cy="5" r="5.500" fill="#fff"/><circle cx="10" cy="4" r="5.500" fill="#fff"/><circle cx="-7" cy="5" r="2.500" fill="#14221d"/><circle cx="9" cy="4" r="2.500" fill="#14221d"/></g>',
    worm: '<g ' + L + '><circle r="38" fill="#ff7b9c" stroke="#6b1030" stroke-width="4"/><circle r="31" fill="none" stroke="#ffb3c6" stroke-width="4"/><circle r="26" fill="#4a0820" stroke="#6b1030" stroke-width="3"/><g class="chew">' + ring(9, a => '<path d="M-6 -26L0 -11L6 -26Z" fill="#fff" stroke="#6b1030" stroke-width="2" transform="rotate(' + a + ')"/>') + '</g><circle r="7" fill="#14020a"/></g>',
    laser: '<g ' + L + '><g class="beams">' + ring(4, a => '<path d="M0 -20V-40" stroke="#ff2b4a" stroke-width="9" transform="rotate(' + (a + 45) + ')"/><path d="M0 -20V-40" stroke="#ffd0d6" stroke-width="3" transform="rotate(' + (a + 45) + ')"/>') + '</g><path d="M-22 -9L-9 -22H9L22 -9V9L9 22H-9L-22 9Z" fill="#9fb0c8" stroke="#1b2740" stroke-width="4"/><circle r="12" fill="#ff2b4a" stroke="#1b2740" stroke-width="4"/><circle cx="-4" cy="-4" r="3.500" fill="#fff"/></g>',
    swap: '<g ' + L + ' fill="none"><ellipse cy="24" rx="33" ry="10" fill="#0c3b57" stroke="#22d3ee" stroke-width="4"/><ellipse class="lift" cy="24" rx="25" ry="7" stroke="#a5f3fc" stroke-width="3"/><g stroke="#0b2b40" stroke-width="13"><path d="M-26 0V-23H4M26 -10V12H-4"/></g><g stroke="#22d3ee" stroke-width="7"><path d="M-26 0V-23H4M26 -10V12H-4"/></g><path d="M3 -36L21 -23L3 -10ZM-3 -1L-21 12L-3 25Z" fill="#22d3ee" stroke="#0b2b40" stroke-width="3.500"/></g>',
    nova: '<g ' + L + '><path class="beams" d="' + ring(8, (a, i) => { const p = (r, d) => { const t = (a + d) * Math.PI / 180; return (r * Math.sin(t)).toFixed(1) + ' ' + (-r * Math.cos(t)).toFixed(1); }; return (i ? 'L' : 'M') + p(i % 2 ? 34 : 42, 0) + 'L' + p(24, 22); }) + 'Z" fill="#ff9d1f" stroke="#7a2600" stroke-width="4"/><circle r="20" fill="#3b1050" stroke="#7a2600" stroke-width="4"/><path d="M5 -14L-9 3H0L-5 15L10 -3H1Z" fill="#ffe14d" stroke="#3b1050" stroke-width="1.500"/></g>'
  };
  const pilot = {
    glorp: '<path d="M-14 -62Q-20 -78 -28 -80M12 -62Q18 -78 26 -80" fill="none" stroke="#1f5208" stroke-width="4"/><circle cx="-29" cy="-81" r="6" fill="#ff7bd5" stroke="#1f5208" stroke-width="3"/><circle cx="27" cy="-81" r="6" fill="#ff7bd5" stroke="#1f5208" stroke-width="3"/>' +
      '<path d="M-31 -6Q-35 -64 0 -66Q35 -64 31 -6Z" fill="#7fe23b" stroke="#1f5208" stroke-width="4"/><circle cx="0" cy="-40" r="16" fill="#fff" stroke="#1f5208" stroke-width="3.500"/><circle class="look" cx="0" cy="-39" r="7" fill="#14221d"/><path d="M-13 -18Q0 -6 13 -18" fill="#1f5208" stroke="#1f5208" stroke-width="3"/><path d="M-6 -15l4 6l4 -5z" fill="#fff"/>',
    zyrax: '<path d="M0 -66V-82" stroke="#1b2740" stroke-width="4"/><circle class="blink" cx="0" cy="-84" r="6" fill="#ff2b4a" stroke="#1b2740" stroke-width="3"/><path d="M-37 -46H-29M29 -46H37" stroke="#1b2740" stroke-width="9"/>' +
      '<rect x="-30" y="-66" width="60" height="48" rx="10" fill="#b4c2d8" stroke="#1b2740" stroke-width="4"/><rect x="-23" y="-56" width="46" height="17" rx="8" fill="#1b2740"/><circle class="look" cx="0" cy="-47.500" r="6" fill="#ff2b4a"/><path d="M-13 -28H13M-7 -32V-24M0 -32V-24M7 -32V-24" stroke="#1b2740" stroke-width="3"/><path d="M-16 -18H16V-4H-16Z" fill="#7f90ad" stroke="#1b2740" stroke-width="4"/>'
  };
  const hull = { glorp: ['#b06cf5', '#7e35cf', '#3d1673'], zyrax: ['#ff6a5c', '#c42a35', '#4d0b18'] };
  // left: how many of the ship's six lamps are lit, one for every round the aliens still stay.
  function ship(crew, left) {
    const c = hull[crew];
    return '<g ' + L + '><path class="ray" d="M-26 22L-52 92H52L26 22Z" fill="' + (crew === 'glorp' ? '#b8ff7a' : '#ff9aa5') + '"/><path d="M-46 0C-46 -62 -30 -92 0 -92S46 -62 46 0Z" fill="#bfe9ff" fill-opacity=".3" stroke="none"/>' + pilot[crew] +
      '<path d="M-46 0C-46 -62 -30 -92 0 -92S46 -62 46 0" fill="none" stroke="#e6f7ff" stroke-width="4"/><path d="M-33 -50Q-29 -72 -15 -80" fill="none" stroke="#fff" stroke-width="5"/>' +
      '<path d="M-92 8Q-60 -10 0 -10T92 8Q62 34 0 34T-92 8Z" fill="' + c[0] + '" stroke="' + c[2] + '" stroke-width="5"/><path d="M-88 10Q-50 18 0 18T88 10Q60 32 0 32T-88 10Z" fill="' + c[1] + '"/>' +
      [-65, -39, -13, 13, 39, 65].map((x, i) => '<circle class="lamp' + (i < left ? ' lit' : '') + '" cx="' + x + '" cy="' + [2, 6, 9, 9, 6, 2][i] + '" r="8" stroke="' + c[2] + '" stroke-width="3.500"/>').join('') + '</g>';
  }
  // A drawing as an <svg> for the page.
  function svg(inner, box, size, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), b = box.split(' ');
    s.setAttribute('viewBox', box); s.setAttribute('width', size); s.setAttribute('height', size * b[3] / b[2]); s.setAttribute('class', 'icon ' + (cls || '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = inner;
    return s;
  }
  // The rocket a token rides, its nose along +y up.
  const RIDE = '<g ' + L + '>' + flame + body + '</g>';
  return { TRAPS, RIDE, ship,
    trap: (t, size) => svg(TRAPS[t], '-50 -50 100 100', size),
    alien: (crew, size) => svg(pilot[crew], '-44 -94 88 92', size),
    saucer: (crew, size, left) => svg(ship(crew, left), '-100 -98 200 196', size, 'saucer') };
})();
