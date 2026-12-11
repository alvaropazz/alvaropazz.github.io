// The landing: half of Alvaro's face, scanned in 3D and cut down the middle,
// alone in the middle of the page. Only the left half is kept, seen from the
// left in profile. Dragging leans it a little, never far enough to show the
// cut, and rests while the index is open. With CONFIG.look set to
// 'ascii' it is drawn as coloured characters instead.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// The scan's own axes (metres), fitted to the face: SIDE points to his left,
// FORWARD out of his face, UP to the crown.
const SIDE = new THREE.Vector3(0.9935, 0.071, -0.0886);
const FORWARD = new THREE.Vector3(0.0888, 0, 0.996);
const UP = new THREE.Vector3(-0.0707, 0.9974, 0.0063);

const CONFIG = {
  model: 'models/face.glb',
  // Each cut keeps side·s + forward·f + up·u ≥ at, measured along the axes above.
  cuts: [
    { side: 1, at: 0.0003 },              // down the middle: keep his left half
    { forward: 1, at: -0.082 },           // behind the hair, where the scan caught the room
    { forward: 1, up: -1, at: -0.433 },   // the top of the back, same
    { forward: 2.3, up: 1, at: 0.0994 },  // the nape, same
    { forward: 2, up: 1, at: 0.125 },     // the corner where the hair meets the neck
    { forward: 0.44, up: 1, at: 0.1616 }, // the neck, just above the sweater
    { up: 1, at: 0.154 },                 // the sweater's front, under the chin
    { forward: -2.92, up: -1, at: -0.648 }, // a tuft of hair jutting past the forehead
  ],
  // The middle of what is left, and its size seen from the side, in metres.
  centre: { side: 0.03, forward: 0.021, up: 0.287 },
  size: { forward: 0.206, up: 0.274 },
  fill: { height: 0.8, width: 0.86 }, // the most of the page it may take
  look: 'scan', // 'scan' shows the scan as it is; 'ascii' draws it in coloured characters
  fov: 24,
  // For 'ascii': characters from light to dark (even the palest skin gets a
  // solid one, so its colour shows) and their height in CSS pixels.
  ramp: '=+*xo%8#@',
  cell: { wide: 7, narrow: 5.5 },
  maxYaw: 0.22,   // radians the head may turn toward or away from us
  maxPitch: 0.16, // radians it may nod
};

const stage = document.getElementById('landing');
const canvas = stage && stage.querySelector('.face-canvas');
const root = document.documentElement;
const ascii = CONFIG.look === 'ascii';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const along = (c) => new THREE.Vector3()
  .addScaledVector(SIDE, c.side || 0)
  .addScaledVector(FORWARD, c.forward || 0)
  .addScaledVector(UP, c.up || 0);
const target = along(CONFIG.centre);

// The inside of the cut, drawn like the ballpoint glyph page: combs, spirals, suns, waves.
function glyphTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = '#1f2fbf';
  g.lineCap = 'round';
  let seed = 5;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const wobble = (v) => v + (rand() - 0.5) * 3;
  const glyphs = [
    (x, y, s) => { for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(wobble(x + i * s / 7), wobble(y)); g.lineTo(wobble(x + i * s / 7), wobble(y + s * 0.6)); g.stroke(); } },
    (x, y, s) => { for (let r = s / 2; r > 4; r -= 7) { g.beginPath(); g.arc(x + s / 2, y + s / 2, r, 0, Math.PI * 2); g.stroke(); } },
    (x, y, s) => { g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 5, 0, Math.PI * 2); g.stroke(); for (let a = 0; a < 12; a++) { const t = (a / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + s / 2 + Math.cos(t) * s / 3.6, y + s / 2 + Math.sin(t) * s / 3.6); g.lineTo(x + s / 2 + Math.cos(t) * s / 2.1, y + s / 2 + Math.sin(t) * s / 2.1); g.stroke(); } },
    (x, y, s) => { for (let k = 0; k < 4; k++) { g.beginPath(); for (let i = 0; i <= 20; i++) { const px = x + (i / 20) * s, py = y + k * 9 + Math.sin(i / 2.2) * 5; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); } },
    (x, y, s) => { g.beginPath(); for (let t = 0; t < 18; t += 0.2) { const r = t * s / 40; const px = x + s / 2 + Math.cos(t) * r, py = y + s / 2 + Math.sin(t) * r; t ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); },
  ];
  for (let y = 10; y < size; y += 88) {
    for (let x = 10 + (y % 176 ? 40 : 0); x < size; x += 96) {
      g.lineWidth = 2.2 + rand() * 1.6;
      glyphs[(rand() * glyphs.length) | 0](x, y, 60 + rand() * 16);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

// The ramp's characters side by side in white, one cell each, sharp at this screen's density.
function glyphAtlas(cellHeight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const h = Math.ceil(cellHeight * dpr * 2), w = Math.ceil(h * 0.6);
  const c = document.createElement('canvas');
  c.width = w * CONFIG.ramp.length;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.font = `700 ${Math.round(h * 0.92)}px "IBM Plex Mono", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...CONFIG.ramp].forEach((ch, i) => g.fillText(ch, (i + 0.5) * w, h * 0.54));
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

// Turns the render into characters: one cell samples the render at its middle,
// picks a character by how dark it is, and draws it in the render's colour.
const ASCII = {
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    uniform sampler2D scene;
    uniform sampler2D glyphs;
    uniform vec2 grid;
    uniform float count;
    uniform vec2 range;
    varying vec2 vUv;
    vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main() {
      vec2 cell = floor(vUv * grid);
      vec4 c = texture2D(scene, (cell + 0.5) / grid);
      if (c.a < 0.5) discard;
      vec3 rgb = toSRGB(c.rgb / c.a);
      float l = dot(rgb, vec3(0.299, 0.587, 0.114));
      float t = clamp((l - range.x) / (range.y - range.x), 0.0, 1.0);
      float index = floor((1.0 - t) * (count - 1.0) + 0.5);
      // A little more colour and a little darker, to hold up on white.
      rgb = mix(vec3(l), rgb, 1.35) * 0.85;
      vec2 inCell = fract(vUv * grid);
      float ink = texture2D(glyphs, vec2((index + inCell.x) / count, inCell.y)).a;
      gl_FragColor = vec4(clamp(rgb, 0.0, 1.0) * ink, ink);
    }`,
};

async function main() {
  if (!stage || !canvas) return;
  if (ascii) await document.fonts.load('700 20px "IBM Plex Mono"').catch(() => {});
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !ascii, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.fov, 1, 0.01, 20);
  camera.up.copy(UP);

  // Everything leans around the middle of the head.
  const pivot = new THREE.Group();
  pivot.position.copy(target);
  scene.add(pivot);

  const planes = CONFIG.cuts.map((cut) => {
    const normal = along(cut);
    const length = normal.length();
    return new THREE.Plane(normal.divideScalar(length), -cut.at / length);
  });
  const basePlanes = planes.map((p) => p.clone()); // the cuts live in world space; they lean with the head

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(CONFIG.model);
  const head = gltf.scene;
  head.position.sub(target);
  const inside = glyphTexture();
  const meshes = [];
  head.traverse((obj) => { if (obj.isMesh) meshes.push(obj); });
  for (const mesh of meshes) {
    // The scan's colour already holds its light, so it is used as it is.
    mesh.material = new THREE.MeshBasicMaterial({ map: mesh.material.map, clippingPlanes: planes });
    // The inside of the shell, seen through a cut, carries the drawn pattern.
    mesh.add(new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ map: inside, side: THREE.BackSide, clippingPlanes: planes })));
  }
  pivot.add(head);

  // The head renders into this, at two pixels per cell each way, and the
  // character pass reads it.
  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  const pass = new THREE.ShaderMaterial({
    ...ASCII,
    uniforms: {
      scene: { value: rt.texture },
      glyphs: { value: null },
      grid: { value: new THREE.Vector2(1, 1) },
      count: { value: CONFIG.ramp.length },
      range: { value: new THREE.Vector2(0.1, 0.8) },
    },
    transparent: true,
    depthTest: false,
  });
  const flat = new THREE.Scene();
  flat.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass));
  const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let atlasCell = 0;

  // Stretch the scan's own range of tones across the ramp, measured once.
  function calibrate() {
    const n = 128;
    const probe = new THREE.WebGLRenderTarget(n, n);
    renderer.setRenderTarget(probe);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    const px = new Uint8Array(n * n * 4);
    renderer.readRenderTargetPixels(probe, 0, 0, n, n, px);
    probe.dispose();
    const srgb = (v) => { const c = v / 255; return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; };
    const tones = [];
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] > 128) tones.push(0.299 * srgb(px[i]) + 0.587 * srgb(px[i + 1]) + 0.114 * srgb(px[i + 2]));
    }
    if (tones.length < 100) return;
    tones.sort((a, b) => a - b);
    const lo = tones[Math.floor(tones.length * 0.02)], hi = tones[Math.floor(tones.length * 0.98)];
    if (hi > lo) pass.uniforms.range.value.set(lo, hi);
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);

    if (ascii) {
      const cellHeight = w < 760 ? CONFIG.cell.narrow : CONFIG.cell.wide;
      const grid = pass.uniforms.grid.value.set(w / (cellHeight * 0.6), h / cellHeight);
      rt.setSize(Math.ceil(grid.x * 2), Math.ceil(grid.y * 2));
      if (cellHeight !== atlasCell) {
        if (pass.uniforms.glyphs.value) pass.uniforms.glyphs.value.dispose();
        pass.uniforms.glyphs.value = glyphAtlas(cellHeight);
        atlasCell = cellHeight;
      }
    }

    // Size the head to the page and put it in the middle.
    const perMetre = Math.min(CONFIG.fill.height * h / CONFIG.size.up, CONFIG.fill.width * w / CONFIG.size.forward);
    const distance = h / (perMetre * 2 * Math.tan(THREE.MathUtils.degToRad(CONFIG.fov / 2)));
    camera.aspect = w / h;
    camera.position.copy(target).addScaledVector(SIDE, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    render();
  }

  const lean = { yaw: 0, pitch: 0 }, aim = { yaw: 0, pitch: 0 };
  const around = new THREE.Matrix4();
  function render() {
    pivot.rotation.set(lean.pitch, lean.yaw, 0);
    pivot.updateMatrixWorld(true);
    around.makeTranslation(target.x, target.y, target.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(pivot.rotation))
      .multiply(new THREE.Matrix4().makeTranslation(-target.x, -target.y, -target.z));
    planes.forEach((p, i) => p.copy(basePlanes[i]).applyMatrix4(around));
    if (!ascii) { renderer.render(scene, camera); return; }
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(flat, flatCamera);
  }

  let pointerUntil = 0, frame = 0;
  const resting = () => root.classList.contains('is-open') || document.hidden;
  const start = performance.now();
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  function tick(now) {
    frame = 0;
    if (resting() || reducedMotion.matches) return;
    if (now > pointerUntil) {
      const t = (now - start) / 1000;
      aim.yaw = 0.05 * Math.sin(t * 0.45);
      aim.pitch = 0.035 * Math.sin(t * 0.33);
    }
    lean.yaw += (aim.yaw - lean.yaw) * 0.07;
    lean.pitch += (aim.pitch - lean.pitch) * 0.07;
    render();
    frame = requestAnimationFrame(tick);
  }
  function run() {
    if (reducedMotion.matches) { lean.yaw = lean.pitch = 0; render(); return; }
    if (!resting() && !frame) frame = requestAnimationFrame(tick);
  }

  // Dragging, with a mouse or a finger, leans the head; a click or tap
  // without a drag opens the index.
  let hold = null, dragged = false;
  stage.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: aim.yaw, pitch: aim.pitch, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
    if (!hold.moved && Math.hypot(dx, dy) > 6) {
      hold.moved = true;
      stage.classList.add('dragging');
    }
    if (!hold.moved) return;
    aim.yaw = clamp(hold.yaw + dx * 0.004, CONFIG.maxYaw);
    aim.pitch = clamp(hold.pitch + dy * 0.004, CONFIG.maxPitch);
    pointerUntil = performance.now() + 2500;
    if (reducedMotion.matches) { Object.assign(lean, aim); render(); }
  }, { passive: true });
  const lift = (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    dragged = hold.moved;
    hold = null;
    stage.classList.remove('dragging');
  };
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  // The click that follows a drag must not open the index.
  canvas.addEventListener('click', (e) => {
    if (!dragged) return;
    e.preventDefault();
    e.stopPropagation();
    dragged = false;
  });
  // Dragging a link's image would start the browser's own drag.
  stage.addEventListener('dragstart', (e) => e.preventDefault());

  new ResizeObserver(resize).observe(stage);
  document.addEventListener('viewchange', run);
  document.addEventListener('visibilitychange', run);
  reducedMotion.addEventListener('change', run);
  resize();
  if (ascii) calibrate();
  run();
}

main().catch((error) => console.error('face:', error));
