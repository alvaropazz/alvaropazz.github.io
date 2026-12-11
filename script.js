// Two views: the landing (the face alone) and the index. Clicking the face
// opens the index as a circle growing from the click; Back, Escape or the
// alvaropaz.com link returns.
(function () {
  const root = document.documentElement;
  const landing = document.getElementById('landing');
  const index = document.getElementById('index');
  if (!landing || !index) return;
  const HASH = '#index';
  let pushed = false; // whether the open view has its own history entry

  // Closed, the index is taken out of the page altogether once its circle has
  // shrunk, so no blue can linger behind the face.
  let hideTimer = 0;
  function show(open, focus) {
    clearTimeout(hideTimer);
    if (open) {
      index.hidden = false;
      void index.offsetWidth; // let it lay out closed, so the circle grows
    } else {
      const done = () => { if (!root.classList.contains('is-open')) index.hidden = true; };
      hideTimer = setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 850);
    }
    root.classList.toggle('is-open', open);
    landing.inert = open;
    index.inert = !open;
    document.dispatchEvent(new CustomEvent('viewchange', { detail: { open } }));
    if (focus) (open ? index : landing).focus({ preventScroll: true });
  }

  landing.addEventListener('click', (e) => {
    e.preventDefault();
    if (e.detail) { // a pointer click: grow from there; from the keyboard, from the middle
      root.style.setProperty('--x', e.clientX + 'px');
      root.style.setProperty('--y', e.clientY + 'px');
    } else {
      root.style.removeProperty('--x');
      root.style.removeProperty('--y');
    }
    history.pushState(null, '', HASH);
    pushed = true;
    show(true, true);
  });
  window.addEventListener('popstate', () => {
    if (location.hash !== HASH) pushed = false;
    show(location.hash === HASH, true);
  });
  function close() {
    if (!root.classList.contains('is-open')) return;
    if (pushed) { history.back(); return; }
    history.replaceState(null, '', location.pathname + location.search);
    show(false, true);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const home = index.querySelector('.home');
  if (home) home.addEventListener('click', (e) => { e.preventDefault(); close(); });
  show(location.hash === HASH, false);
})();

// The title: "Alvaro Paz" as an engraved Fraktur lettering built from
// punctuation and figures, with a hatched shade falling down and to the
// right of every stroke. It assembles from loose characters on load and
// scatters where the pointer passes.
(function () {
  const art = document.getElementById('title-art');
  const blocks = art && art.querySelector('.title-blocks');
  const shadows = art && art.querySelector('.title-shadows');
  if (!art || !blocks || !shadows) return;

  const FRAKTUR = {
    wide: [
      "     ..                    ..    _                                                     ....      ..",
      "  :**888H: `: .xH\"\"  x .d88\"    u                                                    +^\"\"888h. ~\"888h",
      " X   `8888k XX888     5888R    88Nu.   u.                 .u    .          u.       8X.  ?8888X  8888f                   ..",
      "'8hx  48888 ?8888     '888R   '88888.o888c       u      .d88B :@8c   ...ue888b     '888x  8888X  8888~        u        .@88i",
      "'8888 '8888 `8888      888R    ^8888  8888    us888u.  =\"8888f8888r  888R Y888r    '88888 8888X   \"88x:    us888u.    \"\"%888>",
      " %888>'8888  8888      888R     8888  8888 .@88 \"8888\"   4888>'88\"   888R I888>     `8888 8888X  X88x.  .@88 \"8888\"     '88%",
      "   \"8 '888\"  8888      888R     8888  8888 9888  9888    4888> '     888R I888>       `*` 8888X '88888X 9888  9888    ..dILr~`",
      "  .-` X*\"    8888      888R     8888  8888 9888  9888    4888>       888R I888>      ~`...8888X  \"88888 9888  9888   '\".-%88b",
      "    .xhx.    8888      888R    .8888b.888P 9888  9888   .d888L .+   u8888cJ888        x8888888X.   `%8\" 9888  9888    @  '888k",
      "  .H88888h.~`8888.>   .888B .   ^Y8888*\"\"  9888  9888   ^\"8888*\"     \"*888*P\"        '%\"*8888888h.   \"  9888  9888   8F   8888",
      " .~  `%88!` '888*~    ^*888%      `Y\"      \"888*\"\"888\"     \"Y\"         'Y\"           ~    888888888!`   \"888*\"\"888\" '8    8888",
      "       `\"     \"\"        \"%                  ^Y\"   ^Y'                                     X888^\"\"\"       ^Y\"   ^Y'  '8    888F",
      "                                                                                          `88f                       %k  <88F",
      "                                                                                           88                         \"+:*%`",
      "                                                                                           \"\"",
    ],
    stacked: [
      "     ..                    ..    _",
      "  :**888H: `: .xH\"\"  x .d88\"    u",
      " X   `8888k XX888     5888R    88Nu.   u.                 .u    .          u.",
      "'8hx  48888 ?8888     '888R   '88888.o888c       u      .d88B :@8c   ...ue888b",
      "'8888 '8888 `8888      888R    ^8888  8888    us888u.  =\"8888f8888r  888R Y888r",
      " %888>'8888  8888      888R     8888  8888 .@88 \"8888\"   4888>'88\"   888R I888>",
      "   \"8 '888\"  8888      888R     8888  8888 9888  9888    4888> '     888R I888>",
      "  .-` X*\"    8888      888R     8888  8888 9888  9888    4888>       888R I888>",
      "    .xhx.    8888      888R    .8888b.888P 9888  9888   .d888L .+   u8888cJ888",
      "  .H88888h.~`8888.>   .888B .   ^Y8888*\"\"  9888  9888   ^\"8888*\"     \"*888*P\"",
      " .~  `%88!` '888*~    ^*888%      `Y\"      \"888*\"\"888\"     \"Y\"         'Y\"",
      "       `\"     \"\"        \"%                  ^Y\"   ^Y'",
      "                                        ....      ..",
      "                                      +^\"\"888h. ~\"888h",
      "                                     8X.  ?8888X  8888f                   ..",
      "                                    '888x  8888X  8888~        u        .@88i",
      "                                    '88888 8888X   \"88x:    us888u.    \"\"%888>",
      "                                     `8888 8888X  X88x.  .@88 \"8888\"     '88%",
      "                                       `*` 8888X '88888X 9888  9888    ..dILr~`",
      "                                      ~`...8888X  \"88888 9888  9888   '\".-%88b",
      "                                       x8888888X.   `%8\" 9888  9888    @  '888k",
      "                                      '%\"*8888888h.   \"  9888  9888   8F   8888",
      "                                      ~    888888888!`   \"888*\"\"888\" '8    8888",
      "                                           X888^\"\"\"       ^Y\"   ^Y'  '8    888F",
      "                                           `88f                       %k  <88F",
      "                                            88                         \"+:*%`",
      "                                            \"\"",
    ],
  };
  const SHADE = [[1, 1], [2, 1]]; // where a stroke casts its shade: [columns right, rows down]
  const HATCH = '/';
  const LOOSE = '.:\'`"*%8oxX';
  const MONO = '400 100px "IBM Plex Mono"';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 760px)');

  let ink = [];    // rows of characters in ink
  let shade = [];  // rows of characters in cobalt
  let heat = [];   // per character cell, 0..1: the pointer's trail
  let revealStart = 0;
  let frame = 0;

  // One character's width per pixel of font size.
  function advance() {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = MONO;
    return ctx.measureText('8').width / 100 || 0.6;
  }

  function build() {
    const width = art.parentElement.clientWidth;
    if (!width) return;
    const src = narrow.matches ? FRAKTUR.stacked : FRAKTUR.wide;
    const cols = Math.max(...src.map((l) => l.length)) + 2;
    ink = src.concat(['']).map((l) => l.padEnd(cols));
    const stroke = (r, c) => r >= 0 && c >= 0 && ink[r][c] !== undefined && ink[r][c] !== ' ';
    shade = ink.map((line, r) => Array.from(line, (ch, c) =>
      ch === ' ' && SHADE.some(([dx, dy]) => stroke(r - dy, c - dx)) ? HATCH : ' ').join(''));
    heat = ink.map(() => new Float32Array(cols));
    art.style.fontSize = width / (cols * advance()) + 'px';
  }

  const loose = () => LOOSE[Math.floor(Math.random() * LOOSE.length)];

  function render(now) {
    const reveal = reducedMotion.matches ? Infinity : (now - revealStart) / 7; // diagonal reached so far
    let b = '', s = '', busy = false;
    for (let r = 0; r < ink.length; r++) {
      if (r) { b += '\n'; s += '\n'; }
      for (let c = 0; c < ink[r].length; c++) {
        let a = ink[r][c], z = shade[r][c];
        const h = heat[r][c];
        if (h) { heat[r][c] = h > 0.03 ? h * 0.86 : 0; busy = true; }
        if (a !== ' ' || z !== ' ') {
          if (c + r * 4 > reveal) {
            busy = true;
            a = a !== ' ' ? loose() : ' ';
            z = ' ';
          } else if (h && Math.random() < h) {
            a = a !== ' ' ? loose() : ' ';
            z = z !== ' ' ? loose() : ' ';
          }
        }
        b += a;
        s += z;
      }
    }
    blocks.textContent = b;
    shadows.textContent = s;
    return busy;
  }

  function tick(now) {
    frame = 0;
    if (render(now)) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  art.parentElement.addEventListener('pointermove', (e) => {
    if (reducedMotion.matches || !heat.length) return;
    const box = blocks.getBoundingClientRect();
    const cw = box.width / heat[0].length, rh = box.height / heat.length;
    const px = e.clientX - box.left, py = e.clientY - box.top;
    const R = 36;
    const r0 = Math.max(0, Math.floor((py - R) / rh)), r1 = Math.min(heat.length - 1, Math.ceil((py + R) / rh));
    const c0 = Math.max(0, Math.floor((px - R) / cw)), c1 = Math.min(heat[0].length - 1, Math.ceil((px + R) / cw));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const d = Math.hypot((c + 0.5) * cw - px, (r + 0.5) * rh - py) / R;
        if (d < 1) heat[r][c] = Math.max(heat[r][c], 1 - d);
      }
    }
    wake();
  });

  let width = 0;
  const rebuild = () => {
    const w = art.parentElement.clientWidth;
    if (w === width) return;
    width = w;
    build();
    wake();
  };

  // Assemble each time the index opens.
  document.addEventListener('viewchange', (e) => {
    if (!e.detail.open) return;
    revealStart = performance.now();
    wake();
  });

  document.fonts.load(MONO).catch(() => {}).then(() => {
    rebuild();
    if (document.documentElement.classList.contains('is-open')) {
      revealStart = performance.now();
      wake();
    }
    new ResizeObserver(rebuild).observe(art.parentElement);
    narrow.addEventListener('change', () => { width = 0; rebuild(); });
  });
})();
