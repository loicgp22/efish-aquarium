// Demo Demo Lab bots: Unit 0 (posed live from his own rig) and the first five Demo Bots.
// Units are cm. Unit 0's "measure" is x ahead, y his right, z up; three.js is X right, Y up, Z toward you.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const D2R = Math.PI / 180;
const $ = (s) => document.querySelector(s);
const stage = $('#stage'), bubble = $('#bubble');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const qs = new URLSearchParams(location.search);
const MINI = qs.has('mini');                 // small embed (home page): one robot, no shelf
const SET = MINI ? 'unit0' : (qs.get('set') || 'all');   // 'unit0': just him; 'bots': just the five Demo Bots
document.body.classList.toggle('mini', MINI);
document.body.classList.toggle('solo', SET === 'unit0');

// ---------- renderer, camera, light ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: qs.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
scene.add(new THREE.HemisphereLight(0xfff3df, 0x6f675c, 1.25));
const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(160, 320, 260); scene.add(key);
const fill = new THREE.DirectionalLight(0xd2e2ff, 0.55); fill.position.set(-260, 140, -60); scene.add(fill);

const camera = new THREE.PerspectiveCamera(30, 1, 5, 4000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false; controls.rotateSpeed = 0.8;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.66;
function frame(h) {                      // h: robot height, cm
  const roomy = qs.get('set') === 'bots';  // the vote rows take more space at the bottom: sit the robot higher
  const t = h * (roomy ? 0.35 : 0.53), d = h * (roomy ? 2.8 : 2.35) + 60;
  controls.target.set(0, t, 0);
  controls.minDistance = h * 1.25; controls.maxDistance = h * 4.2;
  const az = 18 * D2R, el = 8 * D2R;
  camera.position.set(Math.sin(az) * Math.cos(el) * d, t + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
  controls.update();
}

// soft paper shadow under the feet
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(36,48,58,.42)'); r.addColorStop(.6, 'rgba(36,48,58,.16)'); r.addColorStop(1, 'rgba(36,48,58,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.3; scene.add(shadow);

function resize() {
  const w = stage.clientWidth || 300, h = stage.clientHeight || 300;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage); resize();

// ---------- small 3x3 maths (row-major nested arrays), for Unit 0's rig ----------
const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const mv = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nz = (a) => sc(a, 1 / (len(a) || 1));
const cols = (x, y, z) => [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]];
const smul = (A, k) => A.map((r) => r.map((x) => x * k));
function rot(yaw = 0, pitch = 0, roll = 0) {
  const y = yaw * D2R, p = pitch * D2R, r = roll * D2R;
  const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
  return mm(mm([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]], [[cp, 0, -sp], [0, 1, 0], [sp, 0, cp]]), [[1, 0, 0], [0, cr, -sr], [0, sr, cr]]);
}
function seg(a, b, ahead) { const z = nz(sub(a, b)); const x = nz(sub(ahead, sc(z, dot(ahead, z)))); return cols(x, cross(z, x), z); }
function bend(a, c, l1, l2, to) {
  const d = sub(c, a), L = len(d), L_ = Math.min(L, (l1 + l2) * 0.9995), u = sc(d, 1 / L); c = add(a, sc(u, L_));
  const k = (l1 * l1 - l2 * l2 + L_ * L_) / (2 * L_), h = Math.sqrt(Math.max(l1 * l1 - k * k, 0));
  const w = nz(sub(to, sc(u, dot(to, u)))); return [add(add(a, sc(u, k)), sc(w, h)), c];
}
// his measure -> three.js
const CONV = new THREE.Matrix4().set(0, -1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1);
const toThree = (v) => new THREE.Vector3(-v[1], v[2], v[0]);
const CONVI = CONV.clone().invert();
function hisMatrix(M, P, out) {           // CONV * [M | P]
  const m = new THREE.Matrix4().set(M[0][0], M[0][1], M[0][2], P[0], M[1][0], M[1][1], M[1][2], P[1], M[2][0], M[2][1], M[2][2], P[2], 0, 0, 0, 1);
  return out.multiplyMatrices(CONV, m);
}

// ---------- shared bits ----------
const texLoader = new THREE.TextureLoader();
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let soundOn = true;
const muteBtn = $('#mute');
muteBtn.onclick = () => { soundOn = !soundOn; muteBtn.textContent = soundOn ? 'Sound: on' : 'Sound: off'; muteBtn.setAttribute('aria-pressed', String(!soundOn)); if (!soundOn) stopAudio(); };
let audioEl = null;
function stopAudio() { if (audioEl) { audioEl.pause(); audioEl = null; } }
let actx = null;
function beep(pattern) {                    // the Demo Bots talk in beeps
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    let t = actx.currentTime + 0.02;
    for (const [f, d] of pattern) {
      const o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.12, t + d * 0.8);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.02); t += d + 0.03;
    }
  } catch (e) { /* no sound, no matter */ }
}

function geomFrom(buf, g, extra) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, g.pos, g.nv * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, g.nrm, g.nv * 3), 3, true));
  if (g.uv != null) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, g.uv, g.nv * 2), 2));
  geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf, g.col, g.nv * 3), 3, true));
  if (g.w != null) geo.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(buf, g.w, g.nv * 2), 2, true));
  const I = g.i32 ? new Uint32Array(buf, g.idx, g.nt * 3) : new Uint16Array(buf, g.idx, g.nt * 3);
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  if (extra) extra(geo);
  geo.computeBoundingSphere();
  return geo;
}

// ---------- Unit 0 ----------
const U0POSES = {
  stand: { look: [8, 4] },
  wave: { look: [-6, 2], lids: [34, 38], hands: { 1: [16, 86, 166], '-1': [14, -58, 66] }, elbow: { 1: [-0.2, 1, -0.6] }, head: [6, -4, -7], feet: { 1: [2, 20, 0], '-1': [4, -20, 0] }, boot: -14 },
  drawing: { lids: [28, 33], hands: { 1: [0, 108, 120], '-1': [0, -106, 115] }, elbow: { 1: [0, 0, -1], '-1': [0, 0, -1] } },
  scared: { look: [0, 8], lids: [50, 54], hands: { 1: [36, 20, 156], '-1': [36, -22, 152] }, elbow: { 1: [0.2, 1, -0.6], '-1': [0.2, -1, -0.6] }, head: [0, -10, 4], lift: -9, feet: { 1: [4, 11, 0], '-1': [4, -11, 0] }, squash: 0.66, boot: 12 },
  proud: { look: [4, 6], lids: [30, 34], hands: { 1: [26, 52, 96], '-1': [24, -52, 94] }, elbow: { 1: [-1, 0.6, 0], '-1': [-1, -0.6, 0] }, head: [0, 6, 0] },
};
const U0LINES = { hello: 'wave', hi: 'wave', meet: 'wave', friend: 'proud', drawing: 'drawing', works: 'proud', tickle: 'scared', dizzy: 'scared' };

class Unit0 {
  constructor() { this.name = 'Unit 0'; this.height = 196; }
  async load() {
    const base = new URL('./', import.meta.url);
    const [J, buf, skin, lines] = await Promise.all([
      fetch(new URL('u0.json', base)).then((r) => r.json()),
      fetch(new URL('u0.bin?v=2', base)).then((r) => r.arrayBuffer()),
      texLoader.loadAsync(new URL('skin.jpg', base).href),
      fetch(new URL('voice/lines.json', base)).then((r) => r.json()).catch(() => ({})),
      document.fonts && document.fonts.load('700 60px "Saira Stencil One"').catch(() => 0),
      document.fonts && document.fonts.load('60px "Bebas Neue"').catch(() => 0),
    ]);
    this.R = J.rig; this.lines = lines; this.base = base;
    skin.colorSpace = THREE.SRGBColorSpace; skin.anisotropy = 4;
    // both sides drawn: some of his parts are open shells (barrels, lids, plates), so nothing ever shows through
    const skinMat = new THREE.MeshStandardMaterial({ map: skin, vertexColors: true, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
    const glow = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    this.lampMat = glow(); this.talkMat = glow(); const eyeMat = glow();
    const geos = {};
    for (const g of J.groups) (geos[g.mesh] = geos[g.mesh] || []).push([g.mat, geomFrom(buf, g)]);
    this.root = new THREE.Group(); this.root.name = 'unit0';
    this.pickables = [];
    // one group per instance that pieces() hands back
    this.inst = this.pieces(this.full({})).map(([name]) => {
      const grp = new THREE.Group(); grp.matrixAutoUpdate = false;
      for (const [mat, geo] of geos[name] || []) {
        const m = new THREE.Mesh(geo, mat === 'eye' ? (name === 'lamp' ? this.lampMat : name === 'talk' ? this.talkMat : eyeMat) : skinMat);
        grp.add(m); this.pickables.push(m);
      }
      this.root.add(grp); return grp;
    });
    this.buildTag(J.tag);
    this.P = this.full(U0POSES.stand); this.from = this.P; this.to = this.P; this.blendT = 1; this.hold = 0;
    this.look = { yaw: 0, pitch: 0, eyeY: 0, eyeP: 0 }; this.wander = { yaw: 0, pitch: 0, next: 1 };
    this.blink = { next: 1.5, t: -1 }; this.swing = { a: 0, v: 0, prevRoll: 0 }; this.say = 0; this.line = null;
    this.order = ['hello', 'hi', 'drawing', 'friend', 'meet', 'works'].filter((k) => this.lines[k]); this.oi = 0;
    return this;
  }
  full(p) {
    const R = this.R, H = p.hands || {}, E = p.elbow || {}, F = p.feet || {};
    return {
      hands: { 1: H[1] || [9, 61, 68], '-1': H['-1'] || [9, -61, 68] },
      elbow: { 1: E[1] || [-0.5, 0.4, -0.8], '-1': E['-1'] || [-0.5, -0.4, -0.8] },
      feet: { 1: F[1] || R.FT['1'], '-1': F['-1'] || R.FT['-1'] },
      head: p.head || [0, 0, 0], lift: p.lift || 0, squash: p.squash == null ? 1 : p.squash, boot: p.boot || 0,
      sway: p.sway || [0, 0], look: p.look || [0, 0], lids: p.lids || [27, 31], say: p.say || 0,
    };
  }
  mix(a, b, t) {
    const L = (x, y) => (Array.isArray(x) ? x.map((v, i) => lerp(v, y[i], t)) : lerp(x, y, t));
    const o = {};
    for (const k in a) o[k] = (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) ? { 1: L(a[k][1], b[k][1]), '-1': L(a[k]['-1'], b[k]['-1']) } : L(a[k], b[k]);
    return o;
  }
  pieces(q) {
    const R = this.R, HZ = R.HZ;
    const C = [q.sway[0], q.sway[1], HZ + q.lift], H = rot(...q.head);
    const w = (p) => add(C, mv(H, sub(p, [0, 0, HZ])));
    const O = [['core', H, C], ['face', H, C], ['lamp', H, C], ['brow', H, C]];
    for (const [s, op] of [[1, q.lids[0]], [-1, q.lids[1]]]) {
      const e = R.EY[s], B = cols(e.a, cross(e.u, e.a), e.u), k = e.lid / R.LID0, c = w(e.c), HB = mm(H, B);
      O.push(['eyeball', smul(mm(HB, rot(q.look[0], q.look[1])), k), c], ['lid_r', smul(mm(HB, rot(op)), k), c], ['lid_l', smul(mm(HB, rot(-op)), k), c]);
    }
    const M = mm(H, cols(R.MN, cross(R.MU, R.MN), R.MU));
    for (const z of [1.03 + 0.9 * q.say, -1.03 - 1.5 * q.say]) O.push(['lip', M, w(add(add(R.MC, sc(R.MN, 1.1)), sc(R.MU, z)))]);
    O.push(['talk', M, w(sub(R.MC, sc(R.MN, 1.1)))]);
    const f = [1, 0, 0];
    for (const [s, n] of [[1, 'r'], [-1, 'l']]) {
      let a = w(R.SH[s]); const [e, h] = bend(a, q.hands[s], R.L1, R.L2, q.elbow[s]);
      O.push(['uarm_' + n, seg(a, e, f), a], ['farm_' + n, seg(e, h, f), e]);
      a = w(R.HP[s]); const an0 = add(q.feet[s], [0, 0, s > 0 ? R.SPR * q.squash : R.ANK]);
      const [k2, an] = bend(a, an0, R.T1[s], R.S1[s], [1, s < 0 ? 0.45 : 0.05, 0]);
      O.push(['thigh_' + n, seg(a, k2, f), a], ['shin_' + n, seg(k2, an, f), k2], s > 0 ? ['spring', [[1, 0, 0], [0, 1, 0], [0, 0, q.squash]], an] : ['boot', rot(q.boot), an]);
    }
    this._C = C; this._H = H;
    return O;
  }
  buildTag(T) {
    // his KEEP tag, tied just under the antenna knob on a short string, hanging clear of his head
    const W = T.w, Hh = T.h, tie = toThree(T.tie), n3 = toThree(T.n), r3 = toThree(T.r), up = new THREE.Vector3(0, 1, 0);
    const holeX = W * 0.38;                                   // hole near the right end, right under the knot
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
    const card = '#c9a876', inner = 'rgb(198,163,110)';
    g.fillStyle = '#66492e'; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = inner; g.fillRect(12, 12, 1000, 488);
    g.fillStyle = 'rgba(77,51,26,.18)'; g.fillRect(12, 436, 1000, 52);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,240,210' : '90,60,30'},${Math.random() * .06})`; g.fillRect(Math.random() * 1024, Math.random() * 512, 2 + Math.random() * 6, 1 + Math.random() * 2); }
    const hx = 512 + (holeX / W) * 1024, k = 512 * 0.1;
    g.fillStyle = '#8c331a'; g.beginPath(); g.arc(hx, 256, k, 0, 7); g.fill();
    g.fillStyle = '#17120d'; g.beginPath(); g.arc(hx, 256, k * 0.52, 0, 7); g.fill();
    const X = (12 + hx - k * 1.8) / 2, maxW = hx - k * 1.8 - 60;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#1a1612'; g.font = `${Math.round(512 * 0.17)}px "Bebas Neue", Impact, sans-serif`; g.fillText('UNIT 0', X, 512 * 0.27, maxW);
    g.fillStyle = '#9e1f0f'; g.font = `${Math.round(512 * 0.42)}px "Saira Stencil One", Impact, sans-serif`; g.fillText('KEEP', X, 512 * 0.63, maxW);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
    const backTex = (() => { const b = document.createElement('canvas'); b.width = 256; b.height = 128; const q = b.getContext('2d'); q.fillStyle = '#66492e'; q.fillRect(0, 0, 256, 128); q.fillStyle = '#b48f5c'; q.fillRect(4, 4, 248, 120); const bx = 128 - (holeX / W) * 256; q.fillStyle = '#8c331a'; q.beginPath(); q.arc(bx, 64, 12.8, 0, 7); q.fill(); q.fillStyle = '#17120d'; q.beginPath(); q.arc(bx, 64, 6.6, 0, 7); q.fill(); const t = new THREE.CanvasTexture(b); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const back = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.9 }), edge = new THREE.MeshStandardMaterial({ color: 0x6b4d30, roughness: 0.9 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(W, Hh, 0.35), [edge, edge, edge, edge, face, back]);
    // card in its own frame: x along r3 (hole end toward the knot), y up, z out of the face (n3)
    const cardFrame = new THREE.Group(); cardFrame.matrixAutoUpdate = false;
    cardFrame.matrix.makeBasis(r3, up, n3);
    box.position.set(-holeX, -(T.string + Hh * 0.5), 0.5);      // knot sits straight above the hole
    cardFrame.add(box);
    const strG = new THREE.CylinderGeometry(0.28, 0.28, T.string + Hh * 0.5, 6); strG.translate(0, -(T.string + Hh * 0.5) / 2, 0.68);
    const string = new THREE.Mesh(strG, new THREE.MeshStandardMaterial({ color: 0xc9bb97, roughness: 1 }));
    cardFrame.add(string);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), string.material); knot.position.set(0, 0, 0.3); cardFrame.add(knot);
    this.tagSwing = new THREE.Group(); this.tagSwing.position.copy(tie); this.tagSwing.add(cardFrame);
    this.tagRoot = new THREE.Group(); this.tagRoot.matrixAutoUpdate = false; this.tagRoot.add(this.tagSwing);
    this.root.add(this.tagRoot); this.pickables.push(box);
    this.tagAxes = { n3, up };
  }
  setPose(name, hold = 1.6) { this.from = this.P; this.to = this.full(U0POSES[name] || U0POSES.stand); this.blendT = 0; this.hold = hold; this.poseName = name; }
  speak(key) {
    if (!key) { key = this.order[this.oi % this.order.length]; this.oi++; }
    const L = this.lines[key]; if (!L) return;
    this.setPose(U0LINES[key] || 'wave', L.dur + 0.5);
    this.line = { key, t0: performance.now() / 1000, dur: L.dur, env: L.env };
    showBubble(L.text, this);
    if (key === 'dizzy') this.dizzyT = 2.2;
    if (key === 'tickle') this.giggleT = 1.4;
    stopAudio();
    if (soundOn) { audioEl = new Audio(new URL('voice/' + key + '.mp3', this.base).href); audioEl.play().catch(() => {}); }
  }
  headWorld() { const C = this._C || [0, 0, this.R.HZ]; return toThree([C[0], C[1], C[2] + 52]); }
  update(t, dt, ctx) {
    // pose blending: go to the action pose, hold it, come back to standing
    if (this.blendT < 1) this.blendT = Math.min(1, this.blendT + dt / 0.45);
    else if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0 && this.poseName !== 'stand') { this.from = this.P; this.to = this.full(U0POSES.stand); this.blendT = 0; this.poseName = 'stand'; } }
    const P = (this.P = this.mix(this.from, this.to, ease(this.blendT)));
    const q = JSON.parse(JSON.stringify(P));
    const amp = reduce ? 0.35 : 1;
    // breathing on the spring, a slow sway
    const br = Math.sin(t * 1.7);
    q.lift += amp * 1.3 * br; q.squash *= 1 - amp * 0.035 * (0.5 - 0.5 * br);
    q.sway[1] += amp * 1.6 * Math.sin(t * 0.63); q.head[2] += amp * 2.2 * Math.sin(t * 0.63 + 0.8);
    // where to look: the pointer, else you (the camera), with a wander now and then
    this.wander.next -= dt;
    if (this.wander.next <= 0) { const r = Math.random(); this.wander.yaw = r < 0.55 ? 0 : (Math.random() * 2 - 1) * 30; this.wander.pitch = r < 0.55 ? 0 : (Math.random() * 2 - 1) * 8; this.wander.next = 1.6 + Math.random() * 2.8; }
    const hw = this.headWorld(); const tgt = ctx.lookAt || camera.position;
    const v = new THREE.Vector3().subVectors(tgt, hw); const his = [v.z, -v.x, v.y];
    let yaw = Math.atan2(his[1], his[0]) / D2R, pitch = Math.atan2(his[2], Math.hypot(his[0], his[1])) / D2R;
    const seen = Math.abs(yaw) < 100;
    yaw = seen ? clamp(yaw, -42, 42) : this.wander.yaw; pitch = clamp(pitch, -14, 16);
    if (!ctx.lookAt) { yaw += this.wander.yaw; pitch += this.wander.pitch; }
    const k = 1 - Math.exp(-dt * 4);
    this.look.yaw = lerp(this.look.yaw, clamp(yaw, -45, 45) * 0.7, k); this.look.pitch = lerp(this.look.pitch, pitch * 0.55, k);
    this.look.eyeY = lerp(this.look.eyeY, clamp((yaw - this.look.yaw) * 0.6, -14, 14), 1 - Math.exp(-dt * 10));
    this.look.eyeP = lerp(this.look.eyeP, clamp((pitch - this.look.pitch) * 0.6, -10, 10), 1 - Math.exp(-dt * 10));
    q.head[0] += this.look.yaw; q.head[1] += this.look.pitch;
    q.look[0] += this.look.eyeY; q.look[1] += this.look.eyeP;
    // dizzy: eyes roll; giggle: bouncy squash
    if (this.dizzyT > 0) { this.dizzyT -= dt; q.look[0] += 14 * Math.sin(t * 9); q.look[1] += 9 * Math.cos(t * 9); q.head[2] += 5 * Math.sin(t * 4.5); }
    if (this.giggleT > 0) { this.giggleT -= dt; const g = Math.sin(t * 22) * Math.min(1, this.giggleT); q.squash *= 1 + 0.08 * g; q.head[2] += 4 * g; }
    // blink
    this.blink.next -= dt;
    if (this.blink.next <= 0 && this.blink.t < 0) { this.blink.t = 0; this.blink.next = 2.2 + Math.random() * 3.8; }
    let shut = 0;
    if (this.blink.t >= 0) { this.blink.t += dt; const b = this.blink.t / 0.17; shut = b < 0.5 ? b * 2 : 2 - b * 2; if (b >= 1) this.blink.t = -1; }
    q.lids = q.lids.map((x) => x * (1 - clamp(shut, 0, 1)));
    // talking: the mouth follows the voice
    let say = 0;
    if (this.line) {
      const lt = performance.now() / 1000 - this.line.t0, i = Math.floor(lt * 30);
      if (i < this.line.env.length) say = (+this.line.env[i] || 0) / 9; else this.line = null;
    }
    this.say = lerp(this.say, say, 1 - Math.exp(-dt * 25)); q.say = Math.max(q.say * 0.35, this.say);
    // place every piece
    const O = this.pieces(q);
    O.forEach(([, M, Pp], i) => { const g = this.inst[i]; hisMatrix(M, Pp, g.matrix); g.matrixWorldNeedsUpdate = true; });
    hisMatrix(this._H, this._C, this.tagRoot.matrix).multiply(CONVI); this.tagRoot.matrixWorldNeedsUpdate = true;
    // the tag swings a little when his head moves
    const roll = q.head[2], s = this.swing; const acc = -60 * s.a - 5 * s.v - (roll - s.prevRoll) / Math.max(dt, 1e-3) * 0.9;
    s.v += acc * dt; s.a = clamp(s.a + s.v * dt, -9, 9); s.prevRoll = roll;
    this.tagSwing.quaternion.setFromAxisAngle(this.tagAxes.n3, (s.a + 1.5 * Math.sin(t * 1.3)) * D2R)
      .multiply(new THREE.Quaternion().setFromAxisAngle(this.tagAxes.up, 5 * Math.sin(t * 0.9) * D2R));
    // lamp pulse, talk light
    const p = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(t * 2.4));
    this.lampMat.color.setScalar(p * 1.35);
    this.talkMat.color.setScalar(0.18 + 1.5 * this.say);
  }
}

// ---------- Demo Bots ----------
const BOTLINES = ['Beep!', 'Boop?', 'Bzzt!', 'Ready!', 'Hi!', 'Beep boop!'];
function addSway(mat, U) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec2 aW;\nuniform mat3 uHeadR;\nuniform vec3 uNeck;\nuniform mat3 uUpR;\nuniform vec3 uHip;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mix(objectNormal, uHeadR * objectNormal, aW.x);\nobjectNormal = mix(objectNormal, uUpR * objectNormal, aW.y);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = mix(transformed, uHeadR * (transformed - uNeck) + uNeck, aW.x);\ntransformed = mix(transformed, uUpR * (transformed - uHip) + uHip, aW.y);');
  };
  mat.customProgramCacheKey = () => 'sway';
  return mat;
}
class DemoBot {
  constructor(name, info, manifest) { this.name = info.label || name; this.key = name; this.info = info; this.manifest = manifest; this.height = info.height; }
  async load() {
    const base = new URL('./', import.meta.url), I = this.info;
    const buf = await fetch(new URL(I.file, base)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    const marks = this.manifest.marks ? await texLoader.loadAsync(new URL(this.manifest.marks, base).href).catch(() => null) : null;
    if (marks) { marks.colorSpace = THREE.SRGBColorSpace; marks.wrapS = marks.wrapT = THREE.RepeatWrapping; marks.anisotropy = 4; }
    this.U = { uHeadR: { value: new THREE.Matrix3() }, uNeck: { value: new THREE.Vector3(...I.neck) }, uUpR: { value: new THREE.Matrix3() }, uHip: { value: new THREE.Vector3(...I.hip) } };
    const MAT = {
      paint: { roughness: 0.5, metalness: 0 }, iron: { roughness: 0.55, metalness: 0.35 }, steel: { roughness: 0.38, metalness: 0.8 },
      rubber: { roughness: 0.8, metalness: 0 },
    };
    const mk = (mat, sway) => {
      let m;
      if (mat === 'eye') m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      else if (mat === 'mark') m = new THREE.MeshStandardMaterial({ map: marks, vertexColors: true, transparent: true, alphaTest: 0.35, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      else m = new THREE.MeshStandardMaterial({ vertexColors: true, ...(MAT[mat] || MAT.paint) });
      return sway ? addSway(m, this.U) : m;
    };
    this.root = new THREE.Group(); this.root.name = this.key; this.pickables = [];
    this.up = new THREE.Group(); this.head = new THREE.Group();
    this.up.matrixAutoUpdate = this.head.matrixAutoUpdate = false;
    this.root.add(this.up); this.up.add(this.head);
    for (const g of I.body) { const m = new THREE.Mesh(geomFrom(buf, g), mk(g.mat, true)); this.root.add(m); this.pickables.push(m); }
    this.parts = [];
    for (const p of I.parts) {
      const holder = new THREE.Group(); holder.position.set(...p.pivot);
      const spin = new THREE.Group(); holder.add(spin);
      for (const g of p.groups) { const m = new THREE.Mesh(geomFrom(buf, g), mk(g.mat, false)); spin.add(m); this.pickables.push(m); }
      (p.bone === 'head' ? this.head : this.up).add(holder);
      this.parts.push({ ...p, spin, axis: new THREE.Vector3(...p.axis).normalize() });
    }
    this.look = { yaw: 0, pitch: 0 }; this.wander = { yaw: 0, pitch: 0, next: 1 }; this.blink = { next: 1.2, t: -1 }; this.talkT = 0; this.puff = 0; this.spinA = 0;
    return this;
  }
  speak() {
    const s = BOTLINES[Math.floor(Math.random() * BOTLINES.length)];
    showBubble(s, this); this.talkT = 1.1; this.puff = 1;
    const f = 380 + Math.random() * 300; beep([[f, 0.09], [f * 1.35, 0.07], [f * 0.9, 0.12]].slice(0, 2 + (Math.random() * 2 | 0)));
  }
  headWorld() { return new THREE.Vector3(...this.info.neck).add(new THREE.Vector3(0, this.info.headTop - this.info.neck[1], 0)); }
  update(t, dt, ctx) {
    const amp = reduce ? 0.35 : 1, I = this.info;
    this.wander.next -= dt;
    if (this.wander.next <= 0) { const r = Math.random(); this.wander.yaw = r < 0.5 ? 0 : (Math.random() * 2 - 1) * 26; this.wander.pitch = r < 0.5 ? 0 : (Math.random() * 2 - 1) * 6; this.wander.next = 1.5 + Math.random() * 3; }
    const hw = new THREE.Vector3(...I.neck); const tgt = ctx.lookAt || camera.position;
    const v = new THREE.Vector3().subVectors(tgt, hw);
    let yaw = Math.atan2(v.x, v.z) / D2R, pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)) / D2R;
    yaw = Math.abs(yaw) < 100 ? clamp(yaw, -35, 35) : this.wander.yaw; pitch = clamp(pitch, -10, 12);
    if (!ctx.lookAt) { yaw += this.wander.yaw; pitch += this.wander.pitch; }
    const k = 1 - Math.exp(-dt * 3.5);
    this.look.yaw = lerp(this.look.yaw, yaw * 0.6, k); this.look.pitch = lerp(this.look.pitch, pitch * 0.5, k);
    const talk = this.talkT > 0 ? (this.talkT -= dt, Math.abs(Math.sin(t * 17)) * Math.min(1, this.talkT * 3)) : 0;
    const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.look.pitch * D2R + talk * 0.05, this.look.yaw * D2R, amp * 2.5 * D2R * Math.sin(t * 0.7 + 0.6), 'YXZ'));
    const uq = new THREE.Quaternion().setFromEuler(new THREE.Euler(amp * 1.1 * D2R * Math.sin(t * 1.6), amp * 1.6 * D2R * Math.sin(t * 0.45), amp * 1.4 * D2R * Math.sin(t * 0.63), 'YXZ'));
    const piv = (q, p, out) => { const P = new THREE.Vector3(...p); out.makeTranslation(P.x, P.y, P.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-P.x, -P.y, -P.z)); };
    piv(uq, I.hip, this.up.matrix); piv(hq, I.neck, this.head.matrix); this.up.matrixWorldNeedsUpdate = true;
    this.U.uHeadR.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(hq));
    this.U.uUpR.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(uq));
    // blink, chatter, spin, puff
    this.blink.next -= dt;
    if (this.blink.next <= 0 && this.blink.t < 0) { this.blink.t = 0; this.blink.next = 2 + Math.random() * 4; }
    let shut = 0;
    if (this.blink.t >= 0) { this.blink.t += dt; const b = this.blink.t / 0.2; shut = b < 0.5 ? b * 2 : 2 - b * 2; if (b >= 1) this.blink.t = -1; }
    this.spinA += dt * (2.2 + 9 * Math.min(1, this.talkT));
    this.puff = Math.max(0, this.puff - dt * 1.2);
    for (const p of this.parts) {
      let a = 0;
      if (p.how === 'lid') a = shut * p.shut;
      else if (p.how === 'jaw') a = talk * p.talk;
      else if (p.how === 'brow') a = talk * p.talk * 0.5;
      else if (p.how === 'spin') a = this.spinA * (p.speed || 1);
      else if (p.how === 'flap') a = (Math.sin(t * 3) * 0.08 + ease(this.puff * 1.4)) * p.talk;
      p.spin.quaternion.setFromAxisAngle(p.axis, a);
    }
  }
}

// ---------- the speech bubble, the confetti ----------
let bubbleT = 0, bubbleBot = null;
function showBubble(text, bot) {
  bubble.textContent = text; bubble.classList.remove('on'); void bubble.offsetWidth; bubble.classList.add('on');
  bubble.style.setProperty('--rot', ((Math.random() * 6) - 3).toFixed(1) + 'deg');
  bubbleT = Math.max(1.8, text.length * 0.09 + 1.2); bubbleBot = bot; burst();
}
function placeBubble() {
  if (!bubbleBot || bubbleT <= 0) { bubble.classList.remove('on'); return; }
  const p = bubbleBot.headWorld().clone().project(camera);
  const w = stage.clientWidth, h = stage.clientHeight;
  let x = (p.x * 0.5 + 0.5) * w + 18, y = (-p.y * 0.5 + 0.5) * h - bubble.offsetHeight - 26;
  x = clamp(x, 8, w - bubble.offsetWidth - 8); y = clamp(y, 8, h - bubble.offsetHeight - 90);
  const at = `translate(${x | 0}px,${y | 0}px)`; bubble.style.setProperty('--at', at); bubble.style.transform = `${at} rotate(var(--rot,-2deg))`;
}
const CONF = ['#e2513a', '#ffd23f', '#2bb3a3', '#3d7ad6', '#ff8fb1', '#7ac74f'];
function burst() {
  if (reduce || MINI || !bubbleBot) return;
  const p = bubbleBot.headWorld().clone().project(camera), w = stage.clientWidth, h = stage.clientHeight;
  const x0 = (p.x * 0.5 + 0.5) * w, y0 = (-p.y * 0.5 + 0.5) * h;
  for (let i = 0; i < 16; i++) {
    const d = document.createElement('div'); d.className = 'burst'; d.style.background = CONF[i % CONF.length];
    if (i % 3 === 0) d.style.borderRadius = '50%';
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 80, dx = Math.cos(a) * r, dy = Math.sin(a) * r - 30;
    d.animate([{ transform: `translate(${x0}px,${y0}px) rotate(0deg) scale(1)`, opacity: 1 }, { transform: `translate(${x0 + dx}px,${y0 + dy + 60}px) rotate(${(Math.random() * 720 - 360) | 0}deg) scale(.6)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => d.remove();
  }
}

// ---------- picking, dizzy, tickle ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null, lookAt = null, lookIdle = 0, taps = [];
renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera); if (!bot) return;
  const hw = bot.headWorld(), n = camera.getWorldDirection(new THREE.Vector3()).negate();
  const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, hw.clone().addScaledVector(n, 120)); const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(pl, p)) { lookAt = p; lookIdle = 2.5; }
});
renderer.domElement.addEventListener('pointerleave', () => { lookAt = null; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || !bot) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dtp = performance.now() - down.t; down = null;
  if (moved > 8 || dtp > 450) return;
  const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.intersectObjects(bot.pickables, false).length) {
    const now = performance.now(); taps = taps.filter((x) => now - x < 1400); taps.push(now);
    if (bot instanceof Unit0 && taps.length >= 3) { taps = []; bot.speak('tickle'); } else bot.speak();
  }
});
$('#hi').onclick = () => bot && bot.speak();
let lastAz = 0, spinFast = 0, dizzyCool = 0;

// ---------- the vote (Demo Bots viewer only) ----------
// One vote per visit (kept in this tab's session), and it can be undone or moved to another bot.
// Counts live on Abacus (free, no sign-up), which only counts up, so each bot has two counters:
// up-<bot> (votes) and down-<bot> (votes taken back). A bot's score is up minus down.
const VOTE = SET === 'bots';
const VNS = 'copostudio-demobots-v2', VAPI = 'https://abacus.jasoncameron.dev';
const ups = {}, downs = {}; let myVote = null, voteOK = false, voteBusy = false;
const store = { get() { try { return sessionStorage.getItem('ddvote'); } catch (e) { return this.m || null; } },
  set(v) { try { v ? sessionStorage.setItem('ddvote', v) : sessionStorage.removeItem('ddvote'); } catch (e) { this.m = v; } } };
myVote = store.get();
const botName = (k) => (manifest.bots[k] && manifest.bots[k].label) || k;
const score = (k) => Math.max(0, (ups[k] || 0) - (downs[k] || 0));
const getCount = (key) => fetch(`${VAPI}/get/${VNS}/${key}`, { cache: 'no-store' })
  .then((r) => (r.status === 404 ? { value: 0 } : r.ok ? r.json() : Promise.reject(r.status))).then((j) => Math.max(0, +j.value || 0));
const hit = (key) => fetch(`${VAPI}/hit/${VNS}/${key}`, { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((j) => Math.max(0, +j.value || 0));
async function loadVotes() {
  const keys = manifest.order || Object.keys(manifest.bots); if (!keys.length) return;
  try {
    const vals = await Promise.all(keys.flatMap((k) => [getCount('up-' + k), getCount('down-' + k)]));
    keys.forEach((k, i) => { ups[k] = vals[2 * i]; downs[k] = vals[2 * i + 1]; }); voteOK = true;
  } catch (e) { voteOK = false; }
  renderVotes();
}
function renderVotes() {
  if (!VOTE) return;
  for (const b of shelf.children) { const n = b.querySelector('.n'); if (n) n.textContent = voteOK ? String(score(b.dataset.key)) : ''; }
  const vb = $('#vote'), ub = $('#undo'), note = $('#votenote'); vb.hidden = false; note.hidden = false;
  if (!voteOK) { vb.disabled = true; ub.hidden = true; vb.textContent = 'Voting is resting'; note.textContent = "Votes aren't loading right now. Try again later."; return; }
  const cur = bot && manifest.bots[bot.key] ? bot.key : null;
  ub.hidden = !myVote; ub.disabled = voteBusy;
  if (!myVote) { vb.disabled = voteBusy || !cur; vb.textContent = '\u2665 Vote for ' + (cur ? botName(cur) : 'this bot'); }
  else if (cur === myVote || !cur) { vb.disabled = true; vb.textContent = '\u2665 You picked ' + botName(myVote); }
  else { vb.disabled = voteBusy; vb.textContent = '\u2665 Switch my vote to ' + botName(cur); }
  const keys = manifest.order || Object.keys(manifest.bots);
  const total = keys.reduce((a, k) => a + score(k), 0);
  const top = keys.slice().sort((a, b) => score(b) - score(a))[0];
  note.textContent = total ? `${total} vote${total === 1 ? '' : 's'} so far. Favorite right now: ${botName(top)}` : 'No votes yet. Pick your favorite!';
}
async function castVote() {
  const cur = bot && manifest.bots[bot.key] ? bot.key : null;
  if (voteBusy || !cur || !voteOK || cur === myVote) return;
  voteBusy = true; renderVotes();
  try {
    if (myVote) { downs[myVote] = await hit('down-' + myVote); }      // moving the vote: take the old one back first
    ups[cur] = await hit('up-' + cur); myVote = cur; store.set(cur);
    showBubble('Thanks for voting!', bot); beep([[660, 0.08], [880, 0.12]]);
  } catch (e) { /* the buttons stay, so they can try again */ }
  voteBusy = false; renderVotes();
}
async function undoVote() {
  if (voteBusy || !myVote || !voteOK) return;
  voteBusy = true; renderVotes();
  try { downs[myVote] = await hit('down-' + myVote); myVote = null; store.set(null); beep([[520, 0.08], [390, 0.12]]); } catch (e) { /* try again */ }
  voteBusy = false; renderVotes();
}
$('#vote').onclick = castVote; $('#undo').onclick = undoVote;
setInterval(() => { if (VOTE && !document.hidden) loadVotes(); }, 30000);

// ---------- the bot shelf ----------
const shelf = $('#bots'); let bot = null; const cache = {};
async function pick(key) {
  if (bot && bot.key === key) return;
  for (const b of shelf.children) b.setAttribute('aria-pressed', String(b.dataset.key === key));
  if (key !== 'unit0' && !manifest.bots[key]) return;
  $('#load').style.display = ''; const B = cache[key] || (cache[key] = (key === 'unit0' ? new Unit0() : new DemoBot(key, manifest.bots[key], manifest)).load());
  let nb; try { nb = await B; } catch (e) { $('#load').innerHTML = '<span>Could not load that robot. Try again?</span>'; delete cache[key]; return; }
  if (bot) scene.remove(bot.root);
  bot = nb; bot.key = key; scene.add(bot.root); $('#load').style.display = 'none';
  shadow.scale.setScalar(key === 'unit0' ? 78 : 62); frame(bot.height); renderVotes();
  $('#tip').textContent = key === 'unit0' ? 'Drag to spin him. Tap him to say hi.' : (SET === 'bots' ? 'Pick a bot. Drag to spin it, tap it.' : 'Drag to spin. Tap the robot.');
  if (MINI) { controls.enableZoom = false; controls.minPolarAngle = controls.maxPolarAngle = controls.getPolarAngle(); }   // on the home page: only turn him, never trap the page's scroll
}
const chip = (key, label) => { const b = document.createElement('button'); b.className = 'bot'; b.dataset.key = key; b.textContent = label; if (VOTE) { const n = document.createElement('span'); n.className = 'n'; b.appendChild(n); } b.setAttribute('aria-pressed', 'false'); b.onclick = () => pick(key); shelf.appendChild(b); return b; };
let manifest = { bots: {} };
if (SET === 'all') chip('unit0', 'Unit 0');
const manifestP = (SET === 'unit0' ? Promise.resolve(new Response('null')) : fetch(new URL('botsweb.json?v=1', import.meta.url))).then((r) => (r.ok ? r.json() : null)).then((m) => {
  if (!m) return; manifest = m; for (const k of m.order || Object.keys(m.bots)) chip(k, m.bots[k].label || k);
  for (const b of shelf.children) b.setAttribute('aria-pressed', String(!!bot && b.dataset.key === bot.key));
}).catch(() => {});
manifestP.then(() => { const first = SET === 'bots' ? (manifest.order || Object.keys(manifest.bots))[0] : 'unit0'; pick(manifest.bots[qs.get('bot')] ? qs.get('bot') : first); if (VOTE) loadVotes(); });

// ---------- loop ----------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  controls.update();
  if (lookIdle > 0) { lookIdle -= dt; if (lookIdle <= 0) lookAt = null; }
  if (bot) {
    bot.update(t, dt, { lookAt });
    const az = controls.getAzimuthalAngle(); let d = az - lastAz; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; lastAz = az;
    const speed = Math.abs(d) / Math.max(dt, 1e-3); spinFast = speed > 5 ? spinFast + dt : Math.max(0, spinFast - dt * 2); dizzyCool -= dt;
    if (spinFast > 0.35 && dizzyCool <= 0) { dizzyCool = 9; spinFast = 0; if (bot instanceof Unit0) bot.speak('dizzy'); else bot.speak(); }
  }
  if (bubbleT > 0) bubbleT -= dt;
  placeBubble();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();
window.__bots = { get bot() { return bot; }, camera, controls, scene, renderer, pick, ready: () => !!bot };
