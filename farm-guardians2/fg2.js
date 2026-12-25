// Farm Guardians v2: short levels, one goal, one farmer, a 3D farm diorama.
// Walk into things to do chores. Sick hens glow and spread germs you can see. Medicine is a powerful
// power-up that clears bacteria, but every use (yours or the neighbour's) weakens it for everyone.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const TOUCH = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- levels
const LEVELS = [
  { name: 'Morning chores', icon: '🌾', hens: 6, time: 90, eggs: 25,
    intro: 'Walk to the feeder and the water to fill them. Pick up eggs. Clean up mess.',
    star2: { text: 'Feed and water never run out', test: s => !s.ranOut }, star3: { text: 'Collect 38 eggs', test: s => s.eggs >= 38 } },
  { name: 'A sick hen', icon: '🦠', hens: 8, time: 110, eggs: 40, bacteria: true, firstSick: 12,
    intro: 'Mess grows germs. If a hen turns green, pick her up and carry her to the pen.',
    star2: { text: 'No hens lost', test: s => s.lost === 0 }, star3: { text: 'Collect 60 eggs', test: s => s.eggs >= 60 } },
  { name: 'Medicine', icon: '💊', hens: 10, time: 120, eggs: 50, bacteria: true, medicine: true, outbreak: [18, 3],
    intro: 'Medicine cures every germ-sick hen at once, but each dose makes germs tougher. Save it for emergencies.',
    star2: { text: 'No hens lost', test: s => s.lost === 0 }, star3: { text: 'Medicine power stays above 70%', test: s => s.power >= 0.7 } },
  { name: 'Virus season', icon: '🛡️', hens: 10, time: 140, eggs: 60, bacteria: true, medicine: true, vaccine: true, virus: [55],
    intro: 'A virus is coming. Medicine can\'t stop viruses. Grab the vaccine spray and run past your hens before the wave hits.',
    star2: { text: 'No hens lost', test: s => s.lost === 0 }, star3: { text: 'Every hen vaccinated before the wave', test: s => s.allVaxed } },
  { name: 'The neighbour', icon: '🏚️', hens: 12, time: 150, eggs: 75, bacteria: true, medicine: true, vaccine: true, virus: [80], neighbour: 22, outbreak: [30, 2],
    intro: 'Your neighbour doses his chickens all the time. Watch your medicine get weaker. Keep your farm clean so you need it less.',
    star2: { text: 'No hens lost', test: s => s.lost === 0 }, star3: { text: 'Medicine power stays above 50%', test: s => s.power >= 0.5 } },
];
const SAVE = 'fg2save';
let save = { stars: [] };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (_) {}
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (_) {} };

// ---------------------------------------------------------------- renderer, scene
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd8e8);
scene.fog = new THREE.Fog(0x9fd8e8, 40, 75);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xfff4dd, 0x6b8f5a, 1.4));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.position.set(-9, 18, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 1, far: 60 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
scene.add(sun);
const W = 11, D = 7.5;    // half-size of the yard
function resize() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight;
  // fit the yard on screen whatever the shape of the screen
  const needW = W * 2 + 3, needD = D * 2 + 4, fov = THREE.MathUtils.degToRad(camera.fov);
  const distH = needD / 2 / Math.tan(fov / 2), distW = needW / 2 / Math.tan(fov / 2) / camera.aspect;
  camDist = Math.max(distH * 0.92, distW) + 2;
  scene.fog.near = Math.max(40, camDist * 1.5); scene.fog.far = Math.max(75, camDist * 2.9);   // on a tall screen the camera is far away: without this the farm fades into the sky
  camera.updateProjectionMatrix();
}
let camDist = 26;
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- materials and little helpers
const mats = {};
const M = (hex, opts = {}) => { const k = hex + JSON.stringify(opts); if (!mats[k]) { const { flat, ...rest } = opts; mats[k] = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, flatShading: !!flat, ...rest }); } return mats[k]; };
function mesh(geo, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(geo, typeof color === 'number' ? M(color, opts) : color);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z);
const rbox = (w, h, d, c, x, y, z, r = 0.12) => { const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2); roundBox(g, w, h, d, r); g.computeVertexNormals(); return mesh(g, c, x, y, z); };
function roundBox(g, w, h, d, r) { // pull the corner vertices in, for a soft toy-like look
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const ix = Math.abs(v.x) > w / 2 - 1e-4, iy = Math.abs(v.y) > h / 2 - 1e-4, iz = Math.abs(v.z) > d / 2 - 1e-4; if ((ix && iy) || (iy && iz) || (ix && iz)) { v.x -= Math.sign(v.x) * r * (ix ? 1 : 0) * 0.6; v.y -= Math.sign(v.y) * r * (iy ? 1 : 0) * 0.6; v.z -= Math.sign(v.z) * r * (iz ? 1 : 0) * 0.6; p.setXYZ(i, v.x, v.y, v.z); } }
}
const ball = (r, c, x, y, z, seg = 16) => mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), c, x, y, z);
const cyl = (rt, rb, h, c, x, y, z, seg = 16) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
const cone = (r, h, c, x, y, z, seg = 12) => mesh(new THREE.ConeGeometry(r, h, seg), c, x, y, z);
function label3d(text, size = 0.6) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.font = '96px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  s.scale.set(size * 2, size, 1); s.renderOrder = 10; return s;
}

// ---------------------------------------------------------------- the farm diorama
const world = new THREE.Group(); scene.add(world);
const P = { feeder: new THREE.Vector3(-4.5, 0, -3.2), water: new THREE.Vector3(-1.2, 0, -4.4), pen: new THREE.Vector3(8.2, 0, 3.4),
  coop: new THREE.Vector3(-8.2, 0, -4.2), vax: new THREE.Vector3(-8.6, 0, 4.4), gate: new THREE.Vector3(11, 0, -1.5) };
const PEN_R = 1.7;
let feederBar, waterBar, vaxStation, gateGlow;
function buildFarm() {
  // grass island with a dirt edge, like a little diorama
  const island = new THREE.Group(); world.add(island);
  const top = rbox(W * 2 + 3, 0.6, D * 2 + 3, 0x8cc65a, 0, -0.3, 0, 0.5); top.material = M(0x8cc65a); island.add(top);
  island.add(rbox(W * 2 + 3.2, 1.4, D * 2 + 3.2, 0x9b6b43, 0, -1.2, 0, 0.6));
  const yard = rbox(W * 2 - 1, 0.06, D * 2 - 1, 0xd9c08a, 0, 0.02, 0.2, 0.3); yard.receiveShadow = true; yard.castShadow = false; island.add(yard);   // it's thinner than its rounding, so its underside shaded all but the middle
  // fence around the yard, with a gap for the gate on the right
  const postM = 0xa8754b, railM = 0xc9925e;
  const fx = W - 0.4, fz = D - 0.2;
  const posts = [];
  for (let x = -fx; x <= fx + 0.01; x += 1.6) { posts.push([x, -fz]); posts.push([x, fz]); }
  for (let z = -fz + 1.6; z < fz; z += 1.6) { posts.push([-fx, z]); if (Math.abs(z - P.gate.z) > 1.2) posts.push([fx, z]); }
  for (const [x, z] of posts) world.add(rbox(0.22, 0.9, 0.22, postM, x, 0.45, z, 0.05));
  const rail = (x1, z1, x2, z2) => { const l = Math.hypot(x2 - x1, z2 - z1); for (const y of [0.35, 0.7]) { const r = box(l, 0.1, 0.08, railM, (x1 + x2) / 2, y, (z1 + z2) / 2); r.rotation.y = -Math.atan2(z2 - z1, x2 - x1); world.add(r); } };
  rail(-fx, -fz, fx, -fz); rail(-fx, fz, fx, fz); rail(-fx, -fz, -fx, fz); rail(fx, -fz, fx, P.gate.z - 1.2); rail(fx, P.gate.z + 1.2, fx, fz);
  // coop: red wooden house with a ramp
  const coop = new THREE.Group(); coop.position.copy(P.coop); world.add(coop);
  coop.add(rbox(3, 2, 2.4, 0xd9583b, 0, 1.3, 0, 0.1));
  coop.add(rbox(3.1, 0.25, 2.5, 0xf3e3c3, 0, 0.25, 0, 0.08));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.1, 1.3, 4, 1), M(0x7a4a2e, { flat: true })); roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.85); roof.position.y = 2.95; roof.castShadow = true; coop.add(roof);
  coop.add(rbox(0.8, 1, 0.1, 0x5a3420, 0.4, 0.9, 1.22, 0.05));
  const ramp = box(0.7, 0.08, 1.4, 0xc9925e, 0.4, 0.3, 1.8); ramp.rotation.x = 0.35; coop.add(ramp);
  coop.add(rbox(0.5, 0.5, 0.08, 0xffe39a, -0.8, 1.6, 1.22, 0.05));
  // feeder: red tube on a tray
  const fd = new THREE.Group(); fd.position.copy(P.feeder); world.add(fd);
  fd.add(cyl(0.75, 0.85, 0.22, 0xd94a3a, 0, 0.18, 0, 20));
  fd.add(cyl(0.6, 0.6, 0.06, 0xf1c75b, 0, 0.3, 0, 20));
  fd.add(cyl(0.32, 0.32, 1.3, 0xe8604c, 0, 0.95, 0, 16));
  fd.add(cyl(0.38, 0.32, 0.18, 0xb73a2c, 0, 1.65, 0, 16));
  feederBar = meterBar(fd, 2.15);
  // water trough
  const wt = new THREE.Group(); wt.position.copy(P.water); world.add(wt);
  wt.add(rbox(1.9, 0.5, 0.8, 0x7a8ea0, 0, 0.25, 0, 0.1));
  const wsurf = box(1.7, 0.05, 0.6, new THREE.MeshStandardMaterial({ color: 0x4fb3e8, roughness: 0.15, metalness: 0.1 }), 0, 0.47, 0); wt.add(wsurf);
  waterBar = meterBar(wt, 1.2);
  // isolation pen: small fence circle with a straw floor and a sign
  const pen = new THREE.Group(); pen.position.copy(P.pen); world.add(pen);
  const straw = cyl(PEN_R, PEN_R, 0.05, 0xe8c96a, 0, 0.05, 0, 28); straw.castShadow = false; pen.add(straw);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; if (Math.abs(a - Math.PI) < 0.35) continue; pen.add(rbox(0.16, 0.7, 0.16, 0xffffff, Math.cos(a) * PEN_R, 0.35, Math.sin(a) * PEN_R, 0.04)); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PEN_R, 0.05, 6, 40), M(0xffffff)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.6; pen.add(ring);
  const sign = label3d('➕', 0.9); sign.position.set(0, 1.6, -PEN_R); pen.add(sign);
  // vaccine station: blue cabinet
  vaxStation = new THREE.Group(); vaxStation.position.copy(P.vax); world.add(vaxStation);
  vaxStation.add(rbox(1, 1.3, 0.8, 0x3c8fd6, 0, 0.65, 0, 0.1));
  vaxStation.add(rbox(0.5, 0.14, 0.05, 0xffffff, 0, 0.85, 0.42, 0.02)); vaxStation.add(rbox(0.14, 0.5, 0.05, 0xffffff, 0, 0.85, 0.42, 0.02));
  const vl = label3d('🛡️', 0.8); vl.position.set(0, 1.9, 0); vaxStation.add(vl);
  // the neighbour's farm outside the fence, and the gate where trouble comes in
  const nb = new THREE.Group(); nb.position.set(W + 4.2, 0, 5.5); world.add(nb);
  nb.add(rbox(2.2, 1.6, 1.8, 0x9a8f86, 0, 0.8, 0, 0.1)); const nr = cone(1.8, 1, 0x5d5a57, 0, 2.1, 0, 4); nr.rotation.y = Math.PI / 4; nb.add(nr);
  gateGlow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), new THREE.MeshBasicMaterial({ color: 0xff4a4a, transparent: true, opacity: 0 }));
  gateGlow.rotation.x = -Math.PI / 2; gateGlow.position.set(P.gate.x - 0.2, 0.08, P.gate.z); world.add(gateGlow);
  // scenery: round trees, hay bales, flowers, clouds
  const trees = [[-12.6, -8.5], [-12.4, 1], [12.8, -8.2], [-13, 7.5], [13.3, 8.5], [0, -10], [7.5, -10], [-6, -10.2]];
  for (const [x, z] of trees) { const s = rand(0.85, 1.25); world.add(cyl(0.22 * s, 0.28 * s, 1.4 * s, 0x8a5a3a, x, 0.7 * s, z, 8)); world.add(ball(1.05 * s, 0x5fae4a, x, 1.9 * s, z, 10)); world.add(ball(0.75 * s, 0x6fc257, x + 0.45 * s, 2.35 * s, z + 0.2, 10)); }
  for (const [x, z] of [[5.5, -6.2], [6.8, -6.2], [6.15, -6.2]]) { const h = cyl(0.55, 0.55, 0.9, 0xe8c25a, x, 0.45, z, 18); h.rotation.z = Math.PI / 2; h.rotation.y = 0.2; world.add(h); }
  for (let i = 0; i < 40; i++) { const x = rand(-W - 1.2, W + 1.2), z = rand(-D - 1.3, D + 1.3); if (Math.abs(x) < W - 0.2 && Math.abs(z) < D) continue; world.add(ball(0.12, [0xff7aa8, 0xffe05a, 0xffffff, 0xb88cff][i % 4], x, 0.12, z, 6)); }
  for (let i = 0; i < 5; i++) { const c = new THREE.Group(); c.position.set(rand(-25, 25), rand(7, 10), rand(-22, -12)); for (let j = 0; j < 4; j++) c.add(ball(rand(0.9, 1.5), 0xffffff, j * 1.1 - 1.6, rand(-0.2, 0.3), rand(-0.3, 0.3), 10)); c.traverse(o => o.castShadow = false); world.add(c); clouds.push(c); }
}
const clouds = [];
// a small 3D fill bar that floats above the feeder and trough
function meterBar(parent, y) {
  const g = new THREE.Group(); g.position.y = y; parent.add(g);
  const bg = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 0.12), new THREE.MeshBasicMaterial({ color: 0x4a3524 })); g.add(bg);
  const fg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.13, 0.14), new THREE.MeshBasicMaterial({ color: 0x6fd36b })); fg.position.z = 0.01; g.add(fg);
  return { g, fg, set(v) { v = clamp(v, 0, 1); fg.scale.x = Math.max(0.001, v); fg.position.x = -0.6 * (1 - v); fg.material.color.setHex(v < 0.25 ? 0xff5a4a : v < 0.5 ? 0xffc23c : 0x6fd36b); g.quaternion.copy(camera.quaternion); } };
}

// ---------------------------------------------------------------- hens
const HEN_COLORS = [0xffffff, 0xc98b4f, 0x3c3a3a, 0xe9d2a8, 0xa0522d];
function makeHen(color) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const b = ball(0.42, color, 0, 0.5, 0); b.scale.set(1, 0.9, 1.15); body.add(b);
  const head = ball(0.24, color, 0, 0.95, 0.32); body.add(head);
  body.add(box(0.07, 0.16, 0.18, 0xe33b2e, 0, 1.2, 0.3));              // comb
  const beak = cone(0.07, 0.18, 0xffb02e, 0, 0.93, 0.58, 6); beak.rotation.x = Math.PI / 2; body.add(beak);
  body.add(ball(0.05, 0xe33b2e, 0, 0.82, 0.48, 6));                    // wattle
  for (const s of [-1, 1]) { body.add(ball(0.04, 0x222222, s * 0.13, 1.0, 0.5, 6)); const w = ball(0.2, color, s * 0.38, 0.52, -0.02); w.scale.set(0.45, 0.8, 1.1); body.add(w); }
  const tail = cone(0.2, 0.4, color, 0, 0.75, -0.48, 8); tail.rotation.x = -0.9; body.add(tail);
  for (const s of [-1, 1]) root.add(cyl(0.035, 0.035, 0.22, 0xffb02e, s * 0.14, 0.11, 0, 6));
  // status ring on the ground (germ colour, shield)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.66, 28), new THREE.MeshBasicMaterial({ color: 0x66dd44, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; root.add(ring);
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5ab0ff, transparent: true, opacity: 0, depthWrite: false }));
  shield.position.y = 0.6; root.add(shield);
  root.scale.setScalar(0.85);
  return { root, body, head, ring, shield, mats: [b.material] };
}

// ---------------------------------------------------------------- farmer (Kenney's character, MIT)
const loader = new GLTFLoader();
let farmerTemplate = null;
function loadFarmer() { return new Promise(res => loader.load('models/farmer.glb', g => { farmerTemplate = g; res(); }, undefined, () => res())); }
function makeFarmer() {
  const root = new THREE.Group(); let mixer = null, acts = {};
  if (farmerTemplate) {
    const m = farmerTemplate.scene.clone(true); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const bb = new THREE.Box3().setFromObject(m), h = bb.max.y - bb.min.y; m.scale.setScalar(1.5 / h); m.position.y = -bb.min.y * 1.5 / h; root.add(m);
    mixer = new THREE.AnimationMixer(m); for (const c of farmerTemplate.animations) acts[c.name] = mixer.clipAction(c);
    (acts.idle || acts.static)?.play();
  } else { root.add(ball(0.4, 0x4caf50, 0, 0.8, 0)); }
  const carry = new THREE.Group(); carry.position.y = 1.75; root.add(carry);
  const spray = new THREE.Group(); spray.add(cyl(0.12, 0.12, 0.45, 0x3c8fd6, 0, 0, 0)); spray.add(cyl(0.05, 0.05, 0.2, 0xffffff, 0, 0.3, 0)); spray.position.set(0.45, 0.9, 0.25); spray.visible = false; root.add(spray);
  const target = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  target.rotation.x = -Math.PI / 2; target.visible = false; world.add(target);
  return { root, mixer, acts, carry, spray, target, walking: false };
}

// ---------------------------------------------------------------- effects: particles, sound, pop text
const FX = (() => {
  const N = 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), grav = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.55, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.28, map: dot, vertexColors: true, transparent: true, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts); let next = 0; const C = new THREE.Color(), v = new THREE.Vector3();
  function burst(at, color, n = 12, speed = 3, up = 2, g = 6) {
    C.set(color);
    for (let i = 0; i < n; i++) { const k = next; next = (next + 1) % N; pos[k * 3] = at.x; pos[k * 3 + 1] = at.y; pos[k * 3 + 2] = at.z; v.randomDirection().multiplyScalar(speed * rand(0.3, 1)); vel[k * 3] = v.x; vel[k * 3 + 1] = Math.abs(v.y) + up; vel[k * 3 + 2] = v.z; col[k * 3] = C.r; col[k * 3 + 1] = C.g; col[k * 3 + 2] = C.b; life[k] = rand(0.5, 0.9); grav[k] = g; }
  }
  function update(dt) {
    for (let k = 0; k < N; k++) {
      if (life[k] <= 0) { pos[k * 3 + 1] = -99; continue; }
      life[k] -= dt; vel[k * 3 + 1] -= grav[k] * dt;
      pos[k * 3] += vel[k * 3] * dt; pos[k * 3 + 1] = Math.max(0.05, pos[k * 3 + 1] + vel[k * 3 + 1] * dt); pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
      if (life[k] < 0.25) { col[k * 3] *= 0.9; col[k * 3 + 1] *= 0.9; col[k * 3 + 2] *= 0.9; }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  }
  let ac = null, muted = false; try { muted = localStorage.getItem('fg2mute') === '1'; } catch (_) {}
  function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
    if (muted) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime + delay, o = ac.createOscillator(), gn = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(gn).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02); } catch (_) {}
  }
  const sfx = {
    egg: n => tone(600 + Math.min(n, 8) * 60, 1200 + Math.min(n, 8) * 80, 0.1, 'triangle', 0.1),
    lay: () => tone(300, 500, 0.08, 'sine', 0.06),
    clean: () => { tone(900, 1800, 0.12, 'sine', 0.06); tone(1200, 2200, 0.1, 'sine', 0.05, 0.05); },
    fill: () => tone(500, 700, 0.06, 'sine', 0.04),
    pick: () => tone(400, 800, 0.15, 'square', 0.05),
    drop: () => { tone(520, 520, 0.12, 'triangle', 0.08); tone(784, 784, 0.16, 'triangle', 0.08, 0.1); },
    sick: () => { tone(300, 180, 0.25, 'sawtooth', 0.06); },
    die: () => { tone(260, 80, 0.6, 'sawtooth', 0.09); },
    med: () => { tone(200, 1600, 0.5, 'sine', 0.12); [523, 659, 784].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.08, 0.3 + i * 0.07)); },
    fail: () => tone(300, 120, 0.35, 'square', 0.07),
    vax: () => tone(1500, 1800, 0.05, 'sine', 0.05),
    alarm: () => { for (let i = 0; i < 3; i++) tone(880, 660, 0.18, 'square', 0.06, i * 0.25); },
    win: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.28, 'triangle', 0.12, i * 0.11)); },
    star: i => tone(700 + i * 200, 1400 + i * 300, 0.25, 'triangle', 0.12),
    lose: () => { [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.3, 'triangle', 0.1, i * 0.18)); },
  };
  const toggleMute = () => { muted = !muted; try { localStorage.setItem('fg2mute', muted ? '1' : '0'); } catch (_) {} return muted; };
  return { burst, update, sfx, toggleMute, isMuted: () => muted };
})();
const V = new THREE.Vector3();
function pop(text, at, color = '#fff') {
  V.copy(at).project(camera); if (V.z > 1) return;
  const e = document.createElement('div'); e.className = 'pop'; e.textContent = text; e.style.color = color;
  e.style.left = ((V.x + 1) / 2 * innerWidth) + 'px'; e.style.top = ((1 - V.y) / 2 * innerHeight) + 'px';
  $('pops').appendChild(e); setTimeout(() => e.remove(), 1000);
}
let sayT = 0;
function say(text, secs = 4) { const s = $('say'); s.textContent = text; s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), secs * 1000); }
let shake = 0;

// ---------------------------------------------------------------- game state
const G = { running: false, paused: false, lv: null, li: 0, t: 0, hens: [], eggs: [], mess: [], clouds: [], farmer: null, feed: 1, water: 1, power: 1, medCd: 0, vaxT: 0,
  stats: null, hint: null, events: [] };
const goalTarget = () => LEVELS[G.li].eggs;

function clearLevel() {
  for (const h of G.hens) world.remove(h.m.root);
  for (const e of G.eggs) world.remove(e.m);
  for (const m of G.mess) world.remove(m.m);
  for (const c of G.clouds) world.remove(c.m);
  if (G.farmer) { world.remove(G.farmer.root); world.remove(G.farmer.target); }
  G.hens = []; G.eggs = []; G.mess = []; G.clouds = []; G.farmer = null;
}
function yardPoint(margin = 1) { return new THREE.Vector3(rand(-W + margin + 1, W - margin - 1), 0, rand(-D + margin, D - margin)); }
function inPen(p) { return Math.hypot(p.x - P.pen.x, p.z - P.pen.z) < PEN_R - 0.3; }

function startLevel(i) {
  clearLevel(); G.li = i; const L = LEVELS[i]; G.lv = L;
  G.t = 0; G.feed = 1; G.water = 1; G.power = 1; G.medCd = 0; G.vaxT = 0; G.events = [];
  G.stats = { eggs: 0, lost: 0, ranOut: false, power: 1, allVaxed: false, medUses: 0, cleaned: 0, combo: 0, lastEgg: -9 };
  for (let k = 0; k < L.hens; k++) {
    const m = makeHen(HEN_COLORS[k % HEN_COLORS.length]); const p = yardPoint(1.5); if (inPen(p)) p.x -= 4;
    m.root.position.copy(p); world.add(m.root);
    G.hens.push({ m, pos: p, vel: new THREE.Vector3(), target: yardPoint(), wait: rand(0, 2), state: 'ok', germ: null, sickT: 0, exposure: 0, layT: rand(4, 9), vax: false, inPen: false, penT: 0, hop: rand(0, 6), carried: false });
  }
  G.farmer = makeFarmer(); G.farmer.root.position.set(0, 0, 2); world.add(G.farmer.root);
  G.farmer.pos = G.farmer.root.position; G.farmer.goal = null; G.farmer.carrying = null;
  if (L.firstSick) G.events.push([L.firstSick, () => infect(G.hens[0], 'b', true)]);
  if (L.outbreak) G.events.push([L.outbreak[0], () => { let n = 0; for (const h of G.hens) if (h.state === 'ok' && n < L.outbreak[1]) { infect(h, 'b', true); n++; } say('Outbreak! Several hens are sick.', 4); FX.sfx.alarm(); }]);
  if (L.virus) for (const at of L.virus) { G.events.push([at - 12, () => { say('⚠️ A virus wave is coming from the neighbour\'s farm! Vaccinate your hens.', 6); FX.sfx.alarm(); G.waveWarn = at; }]); G.events.push([at, () => virusWave()]); }
  if (L.neighbour) for (let tt = L.neighbour; tt < L.time; tt += L.neighbour) G.events.push([tt, () => { G.power = Math.max(0.15, G.power - 0.06); flashPower(); say('The neighbour dosed his chickens again. Medicine got weaker for everyone.', 4); }]);
  G.events.sort((a, b) => a[0] - b[0]);
  $('power').hidden = !L.medicine; $('med').hidden = !L.medicine;
  vaxStation.visible = !!L.vaccine;
  $('hud').hidden = false; G.running = true; G.paused = false; G.waveWarn = 0;
  hud(); say(L.intro, 6);
}

function infect(h, kind, silent) {
  if (h.state !== 'ok') return false;
  if (kind === 'v' && h.vax) { FX.burst(h.pos.clone().setY(0.8), 0x5ab0ff, 10, 2, 1.5); pop('Blocked!', h.pos.clone().setY(1.4), '#9fd2ff'); return false; }
  h.state = 'sick'; h.germ = kind; h.sickT = 0; h.layT = 9;
  FX.burst(h.pos.clone().setY(0.8), kind === 'v' ? 0xc44dff : 0x66dd44, 14, 2.5, 1.5);
  if (!silent) FX.sfx.sick();
  if (!G.hint && !h.inPen) { G.hint = h; say(kind === 'v' ? 'A hen caught the virus! Carry her to the pen ➕ so it can\'t spread.' : 'A sick hen! Walk into her to pick her up, then carry her to the pen ➕.', 5); }
  return true;
}
function virusWave() {
  G.waveWarn = 0; FX.sfx.alarm(); say('The virus wave is here!', 3);
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Group(); for (let j = 0; j < 5; j++) { const b = ball(rand(0.35, 0.6), new THREE.MeshBasicMaterial({ color: 0xc44dff, transparent: true, opacity: 0.55 }), rand(-0.7, 0.7), rand(0.4, 1), rand(-0.7, 0.7), 10); b.castShadow = false; c.add(b); }
    const p = new THREE.Vector3(W + 2 + i * 1.5, 0, P.gate.z + rand(-3, 3)); c.position.copy(p); world.add(c);
    G.clouds.push({ m: c, pos: p, vel: new THREE.Vector3(-rand(1.6, 2.4), 0, rand(-0.6, 0.6)), life: 14 });
  }
  if (G.lv.vaccine) G.stats.allVaxed = G.hens.every(h => h.vax || h.state === 'dead');
}

// ---------------------------------------------------------------- input: tap to walk, or keys
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), keys = new Set();
canvas.addEventListener('pointerdown', e => {
  if (!G.running || G.paused) return;
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  const hit = new THREE.Vector3(); if (!ray.ray.intersectPlane(ground, hit)) return;
  hit.x = clamp(hit.x, -W + 0.8, W - 0.8); hit.z = clamp(hit.z, -D + 0.7, D - 0.7);
  G.farmer.goal = hit; G.farmer.target.position.set(hit.x, 0.06, hit.z); G.farmer.target.visible = true; G.farmer.target.scale.setScalar(1.4);
});
addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); if (e.key === ' ' && G.running) { useMedicine(); e.preventDefault(); } if (e.key === 'Escape') togglePause(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
$('med').onclick = () => useMedicine();
$('pause').onclick = () => togglePause();

function useMedicine() {
  if (!G.running || G.paused || !G.lv.medicine || G.medCd > 0) return;
  G.medCd = 14; G.stats.medUses++; FX.sfx.med(); shake = 0.6;
  // a shock wave of medicine from the farmer
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 40), new THREE.MeshBasicMaterial({ color: 0xff7ac0, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ringM.rotation.x = -Math.PI / 2; ringM.position.set(G.farmer.pos.x, 0.1, G.farmer.pos.z); world.add(ringM); G.shock = { m: ringM, t: 0 };
  let cured = 0, failed = 0, virus = 0;
  for (const h of G.hens) {
    if (h.state !== 'sick') continue;
    if (h.germ === 'v') { virus++; pop('No effect!', h.pos.clone().setY(1.4), '#e9b3ff'); continue; }
    if (Math.random() < G.power) { cure(h); cured++; } else { failed++; pop('Resistant!', h.pos.clone().setY(1.4), '#ff9a8a'); }
  }
  G.power = Math.max(0.15, G.power - 0.12); flashPower();
  if (virus && !cured) say('Medicine does nothing against a virus. Isolate the hen in the pen instead.', 5);
  else if (failed) say('Some germs survived the medicine: they have become resistant.', 4);
  else if (cured) say('Cured ' + cured + '! But medicine power dropped. Germs that survive get tougher.', 4);
  else say('No hens were sick! That dose only made germs tougher.', 4);
  hud();
}
function cure(h) { h.state = 'ok'; h.germ = null; h.sickT = 0; FX.burst(h.pos.clone().setY(0.8), 0xff9ad0, 16, 2.5, 2); pop('Cured!', h.pos.clone().setY(1.4), '#ffd1ea'); }
function flashPower() { const p = $('power'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); G.stats.power = Math.min(G.stats.power, G.power); hud(); }

// ---------------------------------------------------------------- simulation
function update(dt) {
  G.t += dt; const L = G.lv, F = G.farmer, S = G.stats;
  while (G.events.length && G.events[0][0] <= G.t) G.events.shift()[1]();
  if (G.medCd > 0) G.medCd = Math.max(0, G.medCd - dt);
  // farmer movement
  let mv = new THREE.Vector3();
  if (keys.has('w') || keys.has('arrowup')) mv.z -= 1; if (keys.has('s') || keys.has('arrowdown')) mv.z += 1;
  if (keys.has('a') || keys.has('arrowleft')) mv.x -= 1; if (keys.has('d') || keys.has('arrowright')) mv.x += 1;
  if (mv.lengthSq() > 0) { F.goal = null; F.target.visible = false; mv.normalize(); }
  else if (F.goal) { mv.subVectors(F.goal, F.pos); mv.y = 0; const l = mv.length(); if (l < 0.15) { F.goal = null; F.target.visible = false; mv.set(0, 0, 0); } else mv.multiplyScalar(1 / Math.max(l, 1)); }
  const speed = 5.2;
  F.pos.addScaledVector(mv, speed * dt); F.pos.x = clamp(F.pos.x, -W + 0.8, W - 0.8); F.pos.z = clamp(F.pos.z, -D + 0.7, D - 0.7);
  const moving = mv.lengthSq() > 0.01;
  if (moving) { const a = Math.atan2(mv.x, mv.z); let d = a - F.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); F.root.rotation.y += d * Math.min(1, dt * 12); }
  if (F.mixer) { if (moving !== F.walking) { F.walking = moving; const to = moving ? F.acts.walk : (F.acts.idle || F.acts.static); const from = moving ? (F.acts.idle || F.acts.static) : F.acts.walk; if (to) { to.reset().play(); if (from) to.crossFadeFrom(from, 0.15, false); } } F.mixer.update(dt * (moving ? 1.4 : 1)); }
  if (F.target.visible) F.target.scale.setScalar(Math.max(1, F.target.scale.x - dt * 2));
  // chores happen when you walk into things
  const near = (p, r) => Math.hypot(F.pos.x - p.x, F.pos.z - p.z) < r;
  if (near(P.feeder, 1.6) && G.feed < 1) { G.feed = Math.min(1, G.feed + dt * 0.8); if (Math.random() < dt * 12) { FX.burst(P.feeder.clone().setY(0.6), 0xf1c75b, 2, 1.5, 2); FX.sfx.fill(); } }
  if (near(P.water, 1.6) && G.water < 1) { G.water = Math.min(1, G.water + dt * 0.8); if (Math.random() < dt * 12) { FX.burst(P.water.clone().setY(0.6), 0x4fb3e8, 2, 1.5, 2); FX.sfx.fill(); } }
  G.feed = Math.max(0, G.feed - dt * 0.022 * (G.hens.filter(h => h.state !== 'dead').length / 8));
  G.water = Math.max(0, G.water - dt * 0.026 * (G.hens.filter(h => h.state !== 'dead').length / 8));
  if (G.feed <= 0 || G.water <= 0) { if (!S.ranOut) { S.ranOut = true; say(G.feed <= 0 ? 'The feeder is empty! Hungry hens don\'t lay eggs.' : 'The water ran out! Thirsty hens don\'t lay eggs.', 4); } }
  feederBar.set(G.feed); waterBar.set(G.water);
  if (L.vaccine && near(P.vax, 1.5) && G.vaxT <= 0) { G.vaxT = 12; FX.sfx.pick(); say('Vaccine spray! Run past your hens to protect them. 12 seconds.', 4); }
  if (G.vaxT > 0) { G.vaxT -= dt; F.spray.visible = true; if (Math.random() < dt * 20) FX.burst(F.pos.clone().setY(1), 0x9fd2ff, 2, 1.2, 0.5, 1); if (G.vaxT <= 0) F.spray.visible = false; } else F.spray.visible = false;
  // eggs: walk over them
  for (let i = G.eggs.length - 1; i >= 0; i--) {
    const e = G.eggs[i]; e.t += dt;
    e.m.position.y = 0.14 + Math.max(0, Math.sin(Math.min(e.t * 6, Math.PI)) * 0.5); e.m.rotation.z = Math.sin(e.t * 3) * 0.2;
    if (e.t > 16) { e.m.scale.multiplyScalar(0.92); if (e.m.scale.x < 0.1) { world.remove(e.m); G.eggs.splice(i, 1); } continue; }
    if (near(e.m.position, 0.75)) {
      world.remove(e.m); G.eggs.splice(i, 1); S.combo = G.t - S.lastEgg < 2.5 ? S.combo + 1 : 1; S.lastEgg = G.t; S.eggs++;
      FX.burst(e.m.position.clone().setY(0.5), e.gold ? 0xffd23a : 0xfff3c4, 10, 2.5, 2.5); FX.sfx.egg(S.combo);
      if (e.gold) { S.eggs += 2; pop('+3 Golden egg!', e.m.position.clone().setY(1.2), '#ffd23a'); } else pop(S.combo > 1 ? '+1 x' + S.combo : '+1', e.m.position.clone().setY(1), '#fff3c4');
      const ge = $('goal'); ge.classList.remove('shake'); void ge.offsetWidth; ge.classList.add('shake');
      hud();
    }
  }
  // mess: walk over it to clean
  if (Math.random() < dt * (0.25 + G.hens.length * 0.03) && G.mess.length < 10) {
    const h = G.hens[Math.floor(Math.random() * G.hens.length)];
    if (h && h.state !== 'dead' && !h.inPen && !h.carried) {
      const m = new THREE.Group(); for (let k = 0; k < 3; k++) m.add(ball(0.13 - k * 0.03, 0x7a5a3a, rand(-0.08, 0.08), 0.07 + k * 0.08, rand(-0.08, 0.08), 8));
      m.position.set(h.pos.x, 0, h.pos.z); world.add(m); G.mess.push({ m, t: 0 });
    }
  }
  for (let i = G.mess.length - 1; i >= 0; i--) {
    const ms = G.mess[i]; ms.t += dt;
    if (near(ms.m.position, 0.8)) { world.remove(ms.m); G.mess.splice(i, 1); S.cleaned++; FX.burst(ms.m.position.clone().setY(0.3), 0xffffff, 12, 2, 2.5); FX.sfx.clean(); pop('✨', ms.m.position.clone().setY(0.8)); continue; }
    // old mess grows germs: green puffs, and nearby hens can catch bacteria
    if (L.bacteria && ms.t > 10) {
      if (Math.random() < dt * 1.2) FX.burst(ms.m.position.clone().setY(0.3), 0x66dd44, 1, 0.6, 1.2, 0);
      for (const h of G.hens) if (h.state === 'ok' && !h.inPen && !h.carried && h.pos.distanceTo(ms.m.position) < 1.2 && Math.random() < dt * 0.06 * Math.min(3, ms.t / 10)) { infect(h); germArc(ms.m.position, h.pos, 0x66dd44); }
    }
  }
  // hens
  const alive = G.hens.filter(h => h.state !== 'dead');
  for (const h of G.hens) updateHen(h, dt, F, alive);
  // carrying and the pen
  if (F.carrying) {
    const h = F.carrying; h.pos.set(F.pos.x, 0, F.pos.z); h.m.root.position.set(F.pos.x, 1.45, F.pos.z); h.m.root.rotation.y = F.root.rotation.y; h.m.body.rotation.z = Math.sin(G.t * 20) * 0.25;
    if (near(P.pen, PEN_R + 0.2)) {
      F.carrying = null; h.carried = false; h.inPen = true; h.penT = 0; h.pos.set(P.pen.x + rand(-0.6, 0.6), 0, P.pen.z + rand(-0.6, 0.6)); h.m.body.rotation.z = 0;
      FX.sfx.drop(); FX.burst(h.pos.clone().setY(0.6), 0xffffff, 14, 2, 2); pop('Safe in the pen', h.pos.clone().setY(1.5), '#fff'); if (G.hint === h) G.hint = null;
    }
  }
  // virus clouds drift across the yard
  for (let i = G.clouds.length - 1; i >= 0; i--) {
    const c = G.clouds[i]; c.life -= dt; c.pos.addScaledVector(c.vel, dt); c.m.position.copy(c.pos); c.m.position.y = 0.2 + Math.sin(G.t * 3 + i) * 0.15; c.m.rotation.y += dt;
    if (Math.random() < dt * 6) FX.burst(c.pos.clone().setY(0.8), 0xc44dff, 1, 0.8, 0.5, 0);
    for (const h of G.hens) if (h.state === 'ok' && !h.inPen && !h.carried && h.pos.distanceTo(c.pos) < 1.4) infect(h, 'v');
    if (c.life <= 0 || c.pos.x < -W - 3) { world.remove(c.m); G.clouds.splice(i, 1); }
  }
  gateGlow.material.opacity = G.waveWarn ? 0.35 + 0.25 * Math.sin(G.t * 8) : Math.max(0, gateGlow.material.opacity - dt);
  if (G.waveWarn) $('tag').style.display = 'block', $('tag').textContent = '⚠️ Virus wave in ' + Math.max(0, Math.ceil(G.waveWarn - G.t)) + 's';
  else $('tag').style.display = 'none';
  if (G.shock) { G.shock.t += dt; const s = 1 + G.shock.t * 26; G.shock.m.scale.setScalar(s); G.shock.m.material.opacity = Math.max(0, 0.8 - G.shock.t * 1.4); if (G.shock.t > 0.6) { world.remove(G.shock.m); G.shock = null; } }
  // end of the day
  if (alive.length === 0) return endLevel(false);
  if (G.t >= L.time) return endLevel(true);
  if (Math.floor(G.t * 5) !== Math.floor((G.t - dt) * 5)) hud();
}
function germArc(from, to, color) { for (let k = 0; k < 6; k++) { const p = from.clone().lerp(to, k / 5); p.y = 0.4 + Math.sin(k / 5 * Math.PI) * 0.8; FX.burst(p, color, 1, 0.3, 0.2, 0); } }

function updateHen(h, dt, F, alive) {
  const m = h.m, L = G.lv;
  if (h.state === 'dead') { if (m.root.rotation.z < 1.5) m.root.rotation.z += dt * 4; m.ring.material.opacity = 0; return; }
  if (h.carried) return;
  h.hop += dt * 9;
  // pick up a sick hen by walking into her
  if (h.state === 'sick' && !h.inPen && !F.carrying && Math.hypot(F.pos.x - h.pos.x, F.pos.z - h.pos.z) < 0.9) {
    F.carrying = h; h.carried = true; FX.sfx.pick(); pop('Picked up!', h.pos.clone().setY(1.6), '#fff'); say('Now carry her to the pen ➕', 3); return;
  }
  // vaccine spray
  if (G.vaxT > 0 && !h.vax && Math.hypot(F.pos.x - h.pos.x, F.pos.z - h.pos.z) < 1.6) { h.vax = true; FX.sfx.vax(); FX.burst(h.pos.clone().setY(0.9), 0x5ab0ff, 12, 2, 1.5); pop('🛡️', h.pos.clone().setY(1.5)); m.shield.material.opacity = 0.5; }
  if (h.vax) m.shield.material.opacity = Math.max(0.12, m.shield.material.opacity - dt * 0.6);
  // wandering (inside the pen they stay in the pen)
  h.wait -= dt;
  const slow = h.state === 'sick' ? 0.35 : 1;
  if (h.inPen) {
    if (h.wait <= 0) { h.target = new THREE.Vector3(P.pen.x + rand(-0.9, 0.9), 0, P.pen.z + rand(-0.9, 0.9)); h.wait = rand(1.5, 3); }
  } else if (h.wait <= 0 || h.pos.distanceTo(h.target) < 0.2) {
    // hungry hens head for the feeder now and then
    h.target = Math.random() < 0.3 ? P.feeder.clone().add(new THREE.Vector3(rand(-1.2, 1.2), 0, rand(0.6, 1.4))) : yardPoint(1);
    if (inPen(h.target)) h.target.x -= 4;
    h.wait = rand(2, 5);
  }
  const to = V.subVectors(h.target, h.pos); to.y = 0; const dist = to.length();
  const walking = dist > 0.2;
  if (walking) { to.multiplyScalar(1 / dist); h.pos.addScaledVector(to, Math.min(dist, 1.3 * slow * dt)); m.root.rotation.y = Math.atan2(to.x, to.z); }
  if (!h.inPen && inPen(h.pos)) h.pos.x -= 0.1;
  h.pos.x = clamp(h.pos.x, -W + 0.8, W - 0.8); h.pos.z = clamp(h.pos.z, -D + 0.7, D - 0.7);
  m.root.position.set(h.pos.x, walking ? Math.abs(Math.sin(h.hop)) * 0.12 * slow : 0, h.pos.z);
  m.body.rotation.z = walking ? Math.sin(h.hop) * 0.12 : 0;
  m.head.position.y = 0.95 + (!walking && Math.sin(h.hop * 0.4) > 0.6 ? -0.25 : 0);   // pecking
  const sq = 1 + Math.sin(h.hop * 0.5) * 0.04; m.body.scale.set(1 / sq, sq, 1 / sq);
  // sickness: glow, germs, spread, and it can kill if nobody helps
  if (h.state === 'sick') {
    const c = h.germ === 'v' ? 0xc44dff : 0x66dd44;
    m.ring.material.color.setHex(c); m.ring.material.opacity = 0.55 + 0.35 * Math.sin(G.t * 6);
    m.mats[0].emissive = m.mats[0].emissive || new THREE.Color();
    h.sickT += dt * (h.inPen ? 0.25 : 1);
    if (!h.inPen && Math.random() < dt * 3) FX.burst(h.pos.clone().setY(1), c, 1, 0.7, 1, 0);
    if (!h.inPen) for (const o of alive) {
      if (o === h || o.state !== 'ok' || o.inPen || o.carried) continue;
      const d = o.pos.distanceTo(h.pos); if (d > 1.8) continue;
      if (h.germ === 'v' && o.vax) continue;
      o.exposure += dt * (h.germ === 'v' ? 0.5 : 0.22) * (1.8 - d);
      if (o.exposure > 1) { o.exposure = 0; if (infect(o, h.germ)) germArc(h.pos, o.pos, c); }
    }
    if (h.inPen) { h.penT += dt; if (h.penT > (h.germ === 'v' ? 16 : 10)) { cure(h); h.inPen = false; h.pos.set(P.pen.x - PEN_R - 0.8, 0, P.pen.z); pop('Recovered!', h.pos.clone().setY(1.4), '#c8ffc8'); } }
    if (h.sickT > (h.germ === 'v' ? 22 : 30)) { h.state = 'dead'; G.stats.lost++; FX.sfx.die(); FX.burst(h.pos.clone().setY(0.6), 0x888888, 18, 2, 2); pop('Lost a hen', h.pos.clone().setY(1.4), '#ffb3a8'); say('A hen died. Sick hens need the pen quickly.', 4); if (G.hint === h) G.hint = null; }
  } else { m.ring.material.opacity = Math.max(0, m.ring.material.opacity - dt * 2); }
  // healthy, fed hens lay eggs
  if (h.state === 'ok' && !h.inPen) {
    h.layT -= dt * (G.feed > 0 && G.water > 0 ? 1 : 0);
    if (h.layT <= 0) {
      h.layT = rand(9, 14);
      const gold = Math.random() < 0.07;
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), M(gold ? 0xffd23a : 0xfff3dc, gold ? { emissive: 0x806010, metalness: 0.3, roughness: 0.3 } : {}));
      e.scale.set(1, 1.3, 1); e.castShadow = true; e.position.set(h.pos.x + rand(-0.3, 0.3), 0.14, h.pos.z - 0.3); world.add(e);
      G.eggs.push({ m: e, t: 0, gold }); FX.sfx.lay(); m.body.scale.set(1.25, 0.8, 1.25);
    }
  }
}

// ---------------------------------------------------------------- HUD and screens
function hud() {
  if (!G.lv) return; const S = G.stats, tg = goalTarget();
  $('eggs').textContent = S.eggs + '/' + tg; $('eggBar').style.width = Math.min(100, S.eggs / tg * 100) + '%';
  $('sunBar').style.width = Math.min(100, G.t / G.lv.time * 100) + '%';
  const pw = Math.round(G.power * 100); $('powBar').style.width = pw + '%'; $('powPct').textContent = pw + '%';
  $('powBar').style.background = G.power > 0.6 ? '#4caf50' : G.power > 0.35 ? '#ffb02e' : '#e5533d';
  $('medCd').style.setProperty('--cd', (G.medCd / 14 * 100) + '%'); $('med').classList.toggle('off', G.medCd > 0);
}
function starsHTML(n) { return [0, 1, 2].map(i => i < n ? '★' : '<span class="no">★</span>').join(''); }
function showScreen(html) { $('screen').hidden = !html; if (html) $('card').innerHTML = html; }
function menu() {
  G.running = false; $('hud').hidden = true; clearLevel();
  const total = save.stars.reduce((a, b) => a + (b || 0), 0);
  showScreen(`<h1>Farm Guardians</h1><p>Keep your hens healthy, collect eggs, and keep the medicine working.</p>
    <div class="levels">${LEVELS.map((L, i) => { const open = i === 0 || (save.stars[i - 1] || 0) > 0; return `<div class="lv ${open ? '' : 'locked'}" data-i="${i}">${L.icon} ${i + 1}. ${L.name}<div class="stars">${starsHTML(save.stars[i] || 0)}</div></div>`; }).join('')}</div>
    <p class="stars" style="font-size:18px">${total} / ${LEVELS.length * 3} ★</p>
    <button class="btn sec" id="snd">Sound: ${FX.isMuted() ? 'off' : 'on'}</button>
    <div class="credits">Farmer: Kenney (MIT). Game: Copo Studio / E-Fish In Sea.</div>`);
  document.querySelectorAll('.lv').forEach(el => el.onclick = () => { const i = +el.dataset.i; if (i === 0 || (save.stars[i - 1] || 0) > 0) briefing(i); });
  $('snd').onclick = () => { $('snd').textContent = 'Sound: ' + (FX.toggleMute() ? 'off' : 'on'); };
}
function briefing(i) {
  const L = LEVELS[i];
  showScreen(`<div class="big">${L.icon}</div><h2>${i + 1}. ${L.name}</h2><p>${L.intro}</p>
    <div class="goals"><div>⭐ Collect ${L.eggs} eggs before sunset</div><div>⭐ ${L.star2.text}</div><div>⭐ ${L.star3.text}</div></div><br>
    <button class="btn go" id="go">Play</button><button class="btn sec" id="back">Back</button>`);
  $('go').onclick = () => { showScreen(null); startLevel(i); };
  $('back').onclick = menu;
}
function endLevel(dayDone) {
  G.running = false; const L = G.lv, S = G.stats; S.power = Math.min(S.power, G.power);
  if (L.vaccine && !L.virus) S.allVaxed = true;
  const s1 = dayDone && S.eggs >= L.eggs, s2 = s1 && L.star2.test(S), s3 = s1 && L.star3.test(S);
  const n = s1 ? 1 + (s2 ? 1 : 0) + (s3 ? 1 : 0) : 0;
  save.stars[G.li] = Math.max(save.stars[G.li] || 0, n); store();
  $('hud').hidden = true;
  const lesson = ['Clean, fed and watered hens stay healthy and lay more eggs.', 'Isolating sick animals quickly stops germs from spreading.', 'Medicine is powerful, but every dose helps germs become resistant.', 'Antibiotics can\'t stop viruses. Vaccines prevent them.', 'Resistance is shared: overuse anywhere weakens medicine everywhere.'][G.li];
  const row = (ok, t) => `<div>${ok ? '⭐' : '▫️'} ${t}</div>`;
  showScreen(`<h2>${n ? 'Sunset!' : (dayDone ? 'Not enough eggs' : 'All your hens are gone')}</h2>
    <div class="stars" style="font-size:52px" id="st">${starsHTML(0)}</div>
    <p>🥚 ${S.eggs} eggs · ✨ ${S.cleaned} cleaned${L.medicine ? ` · 💊 ${Math.round(G.power * 100)}% power` : ''}${S.lost ? ` · lost ${S.lost}` : ''}</p>
    <div class="goals">${row(s1, 'Collect ' + L.eggs + ' eggs')}${row(s2, L.star2.text)}${row(s3, L.star3.text)}</div>
    <p><b>${lesson}</b></p>
    ${n && G.li < LEVELS.length - 1 ? '<button class="btn go" id="next">Next level</button>' : ''}<button class="btn ${n ? 'sec' : 'go'}" id="again">Play again</button><button class="btn sec" id="levels">Levels</button>`);
  if (n) FX.sfx.win(); else FX.sfx.lose();
  for (let i = 0; i < n; i++) setTimeout(() => { const el = $('st'); if (el) { el.innerHTML = starsHTML(i + 1); FX.sfx.star(i); } }, 500 + i * 450);
  if ($('next')) $('next').onclick = () => briefing(G.li + 1);
  $('again').onclick = () => briefing(G.li); $('levels').onclick = menu;
}
function togglePause() {
  if (!G.lv || (!G.running && !G.paused)) return;
  G.paused = !G.paused; G.running = !G.paused;
  if (G.paused) { showScreen(`<h2>Paused</h2><button class="btn go" id="res">Resume</button><button class="btn sec" id="snd2">Sound: ${FX.isMuted() ? 'off' : 'on'}</button><button class="btn sec" id="quit">Quit level</button>`);
    $('res').onclick = togglePause; $('quit').onclick = () => { G.paused = false; menu(); }; $('snd2').onclick = () => { $('snd2').textContent = 'Sound: ' + (FX.toggleMute() ? 'off' : 'on'); }; }
  else showScreen(null);
}

// ---------------------------------------------------------------- camera and loop
const camBase = new THREE.Vector3();
function updateCamera(dt) {
  const fx = G.farmer ? G.farmer.pos.x * 0.12 : 0, fz = G.farmer ? G.farmer.pos.z * 0.08 : 0;
  camBase.set(fx, camDist * 0.78, camDist * 0.62 + fz);
  camera.position.lerp(camBase, 1 - Math.exp(-dt * 3));
  if (shake > 0) { shake = Math.max(0, shake - dt); camera.position.x += (Math.random() - 0.5) * shake * 0.6; camera.position.y += (Math.random() - 0.5) * shake * 0.6; }
  camera.lookAt(fx * 0.8, 0, fz + 0.6);
}
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (G.running && !G.paused) update(dt);
  else if (G.farmer && G.farmer.mixer) G.farmer.mixer.update(dt);
  FX.update(dt); updateCamera(dt);
  for (const c of clouds) { c.position.x += dt * 0.4; if (c.position.x > 30) c.position.x = -30; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

(async function boot() {
  buildFarm(); await loadFarmer();
  camera.position.set(0, camDist * 0.78, camDist * 0.62); camera.lookAt(0, 0, 0.6);
  menu(); requestAnimationFrame(frame);
})();

// test hooks
window.__fg = { G, showScreen, startLevel, update, LEVELS, useMedicine, save, endLevel, menu };
