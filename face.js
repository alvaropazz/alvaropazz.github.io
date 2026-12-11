// The landing: half of Alvaro's face, scanned in 3D and cut down the middle,
// alone in the middle of the page. Only the left half is kept, seen from the
// left in profile, over a solid shadow of its own shape in the index's blue.
// Dragging turns it freely in every direction, as many times as you like:
// the hollow inside is polished copper, like the inside of a mask. It rests
// while the index is open. With CONFIG.look set to 'ascii' it is drawn
// as coloured characters instead.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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
  fill: { height: 0.76, width: 0.8 }, // the most of the page it may take, leaving room for the shadow
  shadow: { colour: '#1626ff', offset: [0.012, 0.014] }, // the index's blue; metres right and down, as if lit from the top left
  copper: { colour: '#c46a3c', roughness: 0.32 }, // the inside of the mask
  look: 'scan', // 'scan' shows the scan as it is; 'ascii' draws it in coloured characters
  fov: 24,
  // For 'ascii': characters from light to dark (even the palest skin gets a
  // solid one, so its colour shows) and their height in CSS pixels.
  ramp: '=+*xo%8#@',
  cell: { wide: 7, narrow: 5.5 },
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
  renderer.autoClear = false; // the shadow and the head share one frame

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
  // Soft studio light for the copper to reflect; the skin ignores it.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const inside = new THREE.MeshStandardMaterial({
    color: CONFIG.copper.colour,
    metalness: 1,
    roughness: CONFIG.copper.roughness,
    side: THREE.BackSide,
    clippingPlanes: planes,
  });
  const meshes = [];
  head.traverse((obj) => { if (obj.isMesh) meshes.push(obj); });
  for (const mesh of meshes) {
    // The scan's colour already holds its light, so it is used as it is.
    mesh.material = new THREE.MeshBasicMaterial({ map: mesh.material.map, clippingPlanes: planes });
    // The inside of the shell, seen through a cut, is the copper.
    mesh.add(new THREE.Mesh(mesh.geometry, inside));
  }
  pivot.add(head);

  // The shadow is the head drawn again in one flat colour, shifted on screen.
  const shade = new THREE.MeshBasicMaterial({ color: CONFIG.shadow.colour, side: THREE.DoubleSide, clippingPlanes: planes });
  const shift = { x: 0, y: 0 }; // CSS pixels
  let size = { w: 1, h: 1 };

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

    // Head and shadow together fit the page and sit in its middle.
    const [sx, sy] = CONFIG.shadow.offset;
    const perMetre = Math.min(CONFIG.fill.height * h / (CONFIG.size.up + sy), CONFIG.fill.width * w / (CONFIG.size.forward + sx));
    const distance = h / (perMetre * 2 * Math.tan(THREE.MathUtils.degToRad(CONFIG.fov / 2)));
    camera.aspect = w / h;
    camera.position.copy(target).addScaledVector(SIDE, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    size = { w, h };
    shift.x = CONFIG.shadow.offset[0] * perMetre;
    shift.y = CONFIG.shadow.offset[1] * perMetre;
    render();
  }

  // How the head is turned: the user's own turns, plus a small idle sway on top.
  const turned = new THREE.Quaternion();
  const swayed = new THREE.Quaternion();
  const screenUp = new THREE.Vector3(), screenRight = new THREE.Vector3();
  const step = new THREE.Quaternion();
  const around = new THREE.Matrix4();
  function turn(across, down) { // radians about the screen's vertical, then horizontal, axis
    screenRight.setFromMatrixColumn(camera.matrixWorld, 0);
    screenUp.setFromMatrixColumn(camera.matrixWorld, 1);
    turned.premultiply(step.setFromAxisAngle(screenUp, across));
    turned.premultiply(step.setFromAxisAngle(screenRight, down));
    turned.normalize();
  }

  function render() {
    pivot.quaternion.copy(swayed).multiply(turned);
    pivot.updateMatrixWorld(true);
    around.makeTranslation(target.x, target.y, target.z)
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(pivot.quaternion))
      .multiply(new THREE.Matrix4().makeTranslation(-target.x, -target.y, -target.z));
    planes.forEach((p, i) => p.copy(basePlanes[i]).applyMatrix4(around));
    if (!ascii) {
      renderer.clear();
      camera.setViewOffset(size.w, size.h, -shift.x / 2, -shift.y / 2, size.w, size.h);
      scene.overrideMaterial = shade;
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      camera.setViewOffset(size.w, size.h, shift.x / 2, shift.y / 2, size.w, size.h);
      renderer.clearDepth();
      renderer.render(scene, camera);
      return;
    }
    renderer.clear();
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(flat, flatCamera);
  }

  // Turning is free in every direction and has no end: drag across to spin it,
  // up or down to tumble it. A flick keeps it spinning until it slows to a
  // stop, and it stays wherever it lands. The idle sway fades in around that.
  let hold = null, dragged = false, frame = 0, calm = 1;
  const spin = { across: 0, down: 0 };                // radians per frame after a flick
  const pace = { across: 0, down: 0, at: 0 };         // radians per millisecond while dragging
  const resting = () => root.classList.contains('is-open') || document.hidden;
  const start = performance.now();
  const perPixel = () => Math.PI / (0.5 * Math.min(window.innerWidth, window.innerHeight)); // half the screen turns it round

  function tick(now) {
    frame = 0;
    if (resting() || reducedMotion.matches) return;
    if (!hold) {
      turn(spin.across, spin.down);
      spin.across *= 0.95;
      spin.down *= 0.95;
    }
    const still = !hold && Math.abs(spin.across) + Math.abs(spin.down) < 0.002;
    calm += ((still ? 1 : 0) - calm) * 0.03;
    const t = (now - start) / 1000;
    screenRight.setFromMatrixColumn(camera.matrixWorld, 0);
    screenUp.setFromMatrixColumn(camera.matrixWorld, 1);
    swayed.setFromAxisAngle(screenUp, 0.05 * Math.sin(t * 0.45) * calm)
      .multiply(step.setFromAxisAngle(screenRight, 0.035 * Math.sin(t * 0.33) * calm));
    render();
    frame = requestAnimationFrame(tick);
  }
  function run() {
    if (reducedMotion.matches) { swayed.identity(); render(); return; }
    if (!resting() && !frame) frame = requestAnimationFrame(tick);
  }

  // Dragging, with a mouse or a finger, turns the head; a click or tap
  // without a drag opens the index.
  stage.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
    spin.across = spin.down = 0;
    pace.across = pace.down = 0;
    pace.at = performance.now();
  });
  window.addEventListener('pointermove', (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    if (!hold.moved && Math.hypot(e.clientX - hold.startX, e.clientY - hold.startY) > 6) {
      hold.moved = true;
      stage.classList.add('dragging');
    }
    if (!hold.moved) return;
    const across = (e.clientX - hold.x) * perPixel(), down = (e.clientY - hold.y) * perPixel();
    hold.x = e.clientX;
    hold.y = e.clientY;
    turn(across, down);
    const now = performance.now(), dt = Math.max(1, now - pace.at);
    pace.across = pace.across * 0.6 + (across / dt) * 0.4;
    pace.down = pace.down * 0.6 + (down / dt) * 0.4;
    pace.at = now;
    if (reducedMotion.matches) render();
  }, { passive: true });
  const lift = (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    dragged = hold.moved;
    if (dragged && performance.now() - pace.at < 80) { // still moving when let go: keep spinning
      const cap = (v) => Math.max(-0.35, Math.min(0.35, v));
      spin.across = cap(pace.across * 16.7);
      spin.down = cap(pace.down * 16.7);
    }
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
