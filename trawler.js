// Trawler: a short top-down classroom fishing game about bycatch and a living sea, from Loic's NetChase / Bycatch Simulator design.
// v2 (classroom): the sea runs a small food web every day (plankton → mackerel → mahi and sharks; seaweed → reef angelfish;
// jellyfish), the water temperature changes it (mackerel move away when warm, warm water holds less oxygen, jellyfish bloom),
// and a teacher can set the class code, temperature, warming, gear, quota, closed reefs and a heat wave.
// Fish with a trawl, gillnets or trolling lines. Bring back mackerel and mahi mahi; sharks and angelfish are bycatch.
// The trawl tears up seaweed; every 6 days fish repopulate and seaweed grows back.
// Score = environment health × (target catch kg − bycatch kg).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const $ = id => document.getElementById(id);
// seeded random numbers: everyone with the same class code gets the same sea
let SEED = 1;
function rnd() { SEED = SEED + 0x6D2B79F5 | 0; let t = Math.imul(SEED ^ SEED >>> 15, 1 | SEED); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function seedFrom(str) { let h = 1779033703; for (const c of str.toUpperCase()) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; } SEED = h >>> 0; }
function randCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
// class settings (from the link, or the setup screen)
const Q = new URLSearchParams(location.search);
const CFG = {
  code: (Q.get('code') || randCode()).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'SEA1',
  temp: clampN(+(Q.get('temp') ?? 19), 14, 28), warm: clampN(+(Q.get('warm') ?? 0), -2, 6),
  gear: (Q.get('gear') || 'trawl,gillnet,troll').split(',').filter(g => ['trawl', 'gillnet', 'troll'].includes(g)),
  quota: clampN(+(Q.get('quota') || 0), 0, 5000), closed: Q.get('closed') === '1', heat: Q.get('heat') === '1',
  len: [12, 24].includes(+Q.get('len')) ? +Q.get('len') : 12, preset: Q.get('preset') || '', go: Q.get('go') === '1',
};
if (!CFG.gear.length) CFG.gear = ['trawl', 'gillnet', 'troll'];
function clampN(x, a, b) { return isNaN(x) ? a : Math.max(a, Math.min(b, x)); }
seedFrom(CFG.code);
const rand = (a, b) => a + rnd() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = a => a[Math.floor(rnd() * a.length)];
const TOUCH = matchMedia('(pointer: coarse)').matches;

// ---------------- rules (from the design doc)
const SPECIES = {
  mackerel: { name: 'Atlantic mackerel', file: 'AtlanticMackerel', kg: [0.3, 0.9], target: true, len: 1.0, speed: 2.6, depth: [-1.6, -0.8], color: '#7be0a0' },
  mahi: { name: 'Mahi mahi', file: 'MahiMahi', kg: [7, 15], target: true, len: 1.9, speed: 3.2, depth: [-0.9, -0.5], color: '#7be0a0' },
  shark: { name: 'Great white shark', file: 'GreatWhiteShark', kg: [1500, 2400], target: false, len: 4.2, speed: 2.0, depth: [-2.6, -1.4], color: '#ff7a6b' },
  angel: { name: 'Emperor angelfish', file: 'EmperorAngelfish', kg: [0.45, 1.36], target: false, len: 0.9, speed: 1.4, depth: [-2.8, -2.0], color: '#ff7a6b' },
  jelly: { name: 'Moon jellyfish', file: null, kg: [0.5, 2], target: false, len: 0.8, speed: 0.35, depth: [-1.3, -0.4], color: '#ff7a6b' },
};
const START = { mackerel: 56, mahi: 12, shark: 3, angel: 30, jelly: 2 };
const CAP = { mackerel: 90, mahi: 18, shark: 5, angel: 38, jelly: 45 };
const GRAPH = [ // live graph lines: % of the starting number
  { k: 'here', label: 'Mackerel here', col: '#7be0a0' }, { k: 'mackerel', label: 'Mackerel (all, incl. moved away)', col: '#7be0a0', dash: [6, 4], thin: true }, { k: 'mahi', label: 'Mahi mahi', col: '#ffd866' },
  { k: 'shark', label: 'Sharks', col: '#ff7a6b' }, { k: 'angel', label: 'Angelfish', col: '#c59cff' },
  { k: 'weed', label: 'Seaweed', col: '#3fbf6a', dash: [4, 3] }, { k: 'plankton', label: 'Plankton', col: '#7fd0ff', dash: [2, 3] },
  { k: 'jelly', label: 'Jellyfish (100% = bloom)', col: '#f3b6d8' },
];
const GEAR = {
  trawl: { name: 'Trawl', how: 'Lower the net and drag it behind the boat. It scoops up everything in its path and scrapes the seaweed off the bottom.' },
  gillnet: { name: 'Gillnet', how: 'Set a wall of net where fish swim, then come back and haul it. It catches fish by the gills: anything the right size, sharks included.' },
  troll: { name: 'Trolling', how: 'Put lures out and keep moving. Fast fish like mahi mahi chase them. Little bycatch, but you catch less.' },
};
const DAY = 30; // seconds per in-game day
const SEASONS = { short: 12, full: 24 };
const W = 70, H = 44; // half-size of the fishing grounds
const DOCK = new THREE.Vector3(-W + 8, 0, 0);

// ---------------- scene
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d4a63');
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 400);
scene.add(new THREE.HemisphereLight(0xeaf8ff, 0x335566, 2.0));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-20, 40, 10); scene.add(sun);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// sea floor: shallow reef patches where seaweed and angelfish live, deeper sand elsewhere
const REEFS = [];
for (let i = 0; i < 9; i++) REEFS.push({ x: rand(-W + 22, W - 8), z: rand(-H + 6, H - 6), r: rand(5, 9) });
function depthAt(x, z) { let d = -4.2; for (const r of REEFS) { const k = 1 - Math.hypot(x - r.x, z - r.z) / r.r; if (k > 0) d = Math.max(d, -4.2 + k * 1.6); } const isl = 1 - Math.hypot(x - DOCK.x + 6, z) / 12; if (isl > 0) d = Math.max(d, -4.2 + isl * 6); return d; }
{
  const g = new THREE.PlaneGeometry(W * 2 + 40, H * 2 + 40, 120, 80); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), d = depthAt(x, z); pos.setY(i, d);
    c.set(d > -0.3 ? '#e8d9a6' : d > -2.8 ? '#c9b98a' : '#a8a07c').lerp(new THREE.Color('#5d7f7a'), clamp((-d - 2.5) / 2, 0, 1) * 0.6); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
  // the island with the dock
  const isl = new THREE.Mesh(new THREE.ConeGeometry(9, 3.5, 20), new THREE.MeshLambertMaterial({ color: '#5f9e4a' })); isl.position.set(DOCK.x - 6, 0.6, 0); scene.add(isl);
  const dock = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 2), new THREE.MeshLambertMaterial({ color: '#8a6a45' })); dock.position.set(DOCK.x - 1, 0.25, 0); scene.add(dock);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.6), dock.material); p.position.set(DOCK.x - 4 + i * 2, -0.3, 1); scene.add(p); const q = p.clone(); q.position.z = -1; scene.add(q); }
  const shed = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 3), new THREE.MeshLambertMaterial({ color: '#c75b3a' })); shed.position.set(DOCK.x - 8, 2.2, 0); scene.add(shed);
}
const water = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + 40, H * 2 + 40), new THREE.MeshPhongMaterial({ color: '#1d7fa1', transparent: true, opacity: 0.42, shininess: 80, specular: 0x88ccee, depthWrite: false }));
water.rotation.x = -Math.PI / 2; water.renderOrder = 5; scene.add(water);

// seaweed beds (the environment health in the design doc = seaweed %)
const weedMat = new THREE.MeshLambertMaterial({ color: '#3f8f3a' });
const weedGeo = new THREE.ConeGeometry(0.28, 1.6, 5); weedGeo.translate(0, 0.8, 0);
const WEEDS = [];
const weedMesh = new THREE.InstancedMesh(weedGeo, weedMat, 900); scene.add(weedMesh);
for (const r of REEFS) for (let i = 0; i < 70; i++) {
  const a = rand(0, 6.28), d = Math.sqrt(rnd()) * r.r * 0.9, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
  if (WEEDS.length < 900) { const mx = rand(0.8, 1.3); WEEDS.push({ x, z, y: depthAt(x, z), s: mx, max: mx, ph: rand(0, 6) }); }
}
const D0 = new THREE.Object3D();
function drawWeeds(t) {
  WEEDS.forEach((w, i) => { D0.position.set(w.x, w.y, w.z); const s = w.s < 0.15 ? 0 : w.s; D0.scale.set(s, s * (1 + 0.05 * Math.sin(t + w.ph)), s); D0.rotation.set(0.12 * Math.sin(t * 0.8 + w.ph), w.ph, 0); D0.updateMatrix(); weedMesh.setMatrixAt(i, D0.matrix); });
  weedMesh.count = WEEDS.length; weedMesh.instanceMatrix.needsUpdate = true;
}
const envHealth = () => WEEDS.reduce((a, w) => a + Math.min(1, w.s / w.max) * (w.s >= 0.15 ? 1 : 0), 0) / WEEDS.length;

// floating sargassum: mahi mahi gather under floating weed, a real behaviour
const MATS = [];
for (let i = 0; i < 4; i++) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(rand(2.2, 3.2), 10), new THREE.MeshLambertMaterial({ color: '#b8902e', transparent: true, opacity: 0.85 }));
  m.rotation.x = -Math.PI / 2; m.position.set(rand(-10, W - 10), 0.03, rand(-H + 8, H - 8)); m.renderOrder = 6; scene.add(m);
  MATS.push({ mesh: m, vel: new THREE.Vector2(rand(-0.3, 0.3), rand(-0.3, 0.3)) });
}

// ---------------- models
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
function loadModel(file) {
  return fetch(`models/${file}.txt`).then(r => r.text()).then(b64 => new Promise(res => {
    const bin = atob(b64.trim()), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    loader.parse(u8.buffer, '', g => { g.scene.traverse(o => { if (o.isMesh) { const m = o.material; o.material = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.map ? 0xffffff : (m.color || 0xffffff) }); o.frustumCulled = false; } }); const box = new THREE.Box3().setFromObject(g.scene); res({ scene: g.scene, clips: g.animations, size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()) }); }, () => res(null));
  }));
}
const MODELS = {};
function makeFish(kind) {
  const sp = SPECIES[kind], m = MODELS[kind], holder = new THREE.Group();
  if (kind === 'jelly') {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#f6c4e0', emissive: '#4a2040', transparent: true, opacity: 0.7 }));
    holder.add(bell); holder.userData.bell = bell;
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28, t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.01, 1.1, 4), bell.material); t.position.set(Math.cos(a) * 0.25, -0.55, Math.sin(a) * 0.25); holder.add(t); }
  } else if (m) {
    const inner = SkeletonUtils.clone(m.scene), k = sp.len / (Math.max(m.size.x, m.size.y, m.size.z) || 1);
    inner.scale.setScalar(k); inner.position.copy(m.center).multiplyScalar(-k); holder.add(inner);
    if (m.clips.length) { holder.userData.mixer = new THREE.AnimationMixer(inner); const a = holder.userData.mixer.clipAction(m.clips[0]); a.time = rnd(); a.play(); }
  } else holder.add(new THREE.Mesh(new THREE.ConeGeometry(sp.len * 0.2, sp.len, 6).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x889999 })));
  // sonar marker: green ring = target catch, red ring = bycatch
  const ring = new THREE.Mesh(new THREE.RingGeometry(sp.len * 0.55, sp.len * 0.55 + 0.12, 20), new THREE.MeshBasicMaterial({ color: sp.color, transparent: true, opacity: 0.9, depthTest: false }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 10; ring.visible = false; scene.add(ring);
  scene.add(holder);
  return { holder, ring };
}

// ---------------- the boat
const boat = new THREE.Group();
{
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 5), new THREE.MeshLambertMaterial({ color: '#2f5f8a' })); hull.position.y = 0.2; boat.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.8, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), hull.material); bow.scale.set(1, 0.55, 1); bow.position.set(0, 0.2, 3.3); boat.add(bow);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 4.8), new THREE.MeshLambertMaterial({ color: '#d9c9a3' })); deck.position.y = 0.72; boat.add(deck);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.6), new THREE.MeshLambertMaterial({ color: '#f2f0e8' })); cab.position.set(0, 1.4, 0.9); boat.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.15, 1.8), new THREE.MeshLambertMaterial({ color: '#c75b3a' })); roof.position.set(0, 2.1, 0.9); boat.add(roof);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 6, 12, Math.PI), new THREE.MeshLambertMaterial({ color: '#e0a030' })); frame.position.set(0, 0.8, -2.3); boat.add(frame);
}
scene.add(boat);
const B = { pos: new THREE.Vector3(DOCK.x + 6, 0, 0), heading: Math.PI / 2, speed: 0, target: null };

// gear visuals
function netTex(rep) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.strokeStyle = 'rgba(240,240,230,.85)'; x.lineWidth = 2; for (let i = 0; i <= 32; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 32); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(32, i); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); return t; }
const trawlNet = new THREE.Mesh(new THREE.PlaneGeometry(6, 7), new THREE.MeshBasicMaterial({ map: netTex([9, 10]), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
trawlNet.rotation.x = -Math.PI / 2; trawlNet.renderOrder = 8; trawlNet.visible = false; scene.add(trawlNet);
const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
const trollLines = new THREE.Group(); scene.add(trollLines); trollLines.visible = false;
for (const s of [-1, 1]) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(s * 1, 0.5, -1), new THREE.Vector3(s * 3, 0, -9)]); trollLines.add(new THREE.Line(g, lineMat)); const lure = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5fa0' })); lure.position.set(s * 3, -0.1, -9); trollLines.add(lure); }
const GILLNETS = [];
function setGillnet() {
  if (GILLNETS.filter(g => !g.hauled).length >= 2) return toast('You can only have 2 gillnets in the water. Haul one first.');
  if (inClosed(B.pos.x, B.pos.z)) return toast('Closed area: you can\'t set a net over the reefs.');
  const len = 10, dir = new THREE.Vector3(Math.cos(B.heading), 0, -Math.sin(B.heading)); // across the boat's path
  const g = new THREE.Group(); const net = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), new THREE.MeshBasicMaterial({ map: netTex([10, 3]), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  net.position.y = -1.3; g.add(net);
  for (let i = 0; i <= 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshLambertMaterial({ color: '#ff8a2e' })); f.position.set(-len / 2 + len * i / 6, 0.05, 0); g.add(f); }
  g.position.copy(B.pos).addScaledVector(new THREE.Vector3(Math.sin(B.heading), 0, Math.cos(B.heading)), -4); g.position.y = 0;
  g.rotation.y = B.heading; scene.add(g);
  GILLNETS.push({ g, dir, len, catch: [], hauled: false, set: S.day });
  stats('gillnet').sets++; toast('Gillnet set. Come back later and haul it.');
}

// ---------------- fish populations
const FISH = [];
function spawnFish(kind, near) {
  const sp = SPECIES[kind], f = makeFish(kind);
  let p;
  if (near) p = near.clone().add(new THREE.Vector3(rand(-3, 3), 0, rand(-3, 3)));
  else if (kind === 'angel') { const r = pick(REEFS); p = new THREE.Vector3(r.x + rand(-r.r, r.r) * 0.7, 0, r.z + rand(-r.r, r.r) * 0.7); }
  else if (kind === 'mahi') { const m = pick(MATS).mesh.position; p = new THREE.Vector3(m.x + rand(-4, 4), 0, m.z + rand(-4, 4)); }
  else p = new THREE.Vector3(rand(-W + 20, W - 4), 0, rand(-H + 4, H - 4));
  p.y = rand(sp.depth[0], sp.depth[1]);
  f.holder.position.copy(p);
  const a = { kind, sp, ...f, vel: new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(sp.speed * 0.5), goal: p.clone(), t: rand(0, 4), school: null, home: null, kg: rand(sp.kg[0], sp.kg[1]), caught: false };
  if (kind === 'angel') a.home = REEFS.reduce((b, r) => Math.hypot(r.x - p.x, r.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? r : b, REEFS[0]);
  if (kind === 'mahi') a.home = MATS.reduce((b, m) => m.mesh.position.distanceTo(p) < b.mesh.position.distanceTo(p) ? m : b, MATS[0]);
  FISH.push(a); return a;
}
const SCHOOLS = [];
function spawnSchool(n) { const c = new THREE.Vector3(rand(-W + 24, W - 6), -1.2, rand(-H + 6, H - 6)); const sc = { c, goal: c.clone(), vel: new THREE.Vector3(), t: 0 }; SCHOOLS.push(sc); for (let i = 0; i < n; i++) { const f = spawnFish('mackerel', c); f.school = sc; f.off = new THREE.Vector3(rand(-2, 2), rand(-0.3, 0.3), rand(-2, 2)); } }
const count = kind => FISH.filter(f => f.kind === kind && !f.caught).length;
function removeFish(f) { f.caught = true; scene.remove(f.holder); scene.remove(f.ring); }

// ---------------- game state
const S = { running: false, day: 1, t: 0, len: SEASONS.short, gear: 'trawl', active: false, hold: [], holdKg: 0, holdCap: 900, trawlKg: 0, totals: {}, byGear: {}, damage: 0, paused: false, speedUp: 1 };
function stats(g) { return S.byGear[g] || (S.byGear[g] = { target: 0, bycatch: 0, sets: 0, weedLost: 0 }); }
const kgFmt = k => k >= 1000 ? (k / 1000).toFixed(1) + ' t' : k < 10 && k > 0 ? k.toFixed(1) + ' kg' : Math.round(k) + ' kg';
function totals() { let t = 0, b = 0; for (const [k, v] of Object.entries(S.totals)) (SPECIES[k].target ? (t += v.kg) : (b += v.kg)); return { t, b }; }
function score() { const { t, b } = totals(); return Math.round(envHealth() * (t - b)); }

function quotaLeft() { if (!CFG.quota) return Infinity; let t = 0; for (const c of S.hold) if (SPECIES[c.kind].target) t += c.kg; for (const [k, v] of Object.entries(S.totals)) if (SPECIES[k].target) t += v.kg; return CFG.quota - t; }
function addCatch(f, gear) {
  if (f.caught) return; removeFish(f);
  if (f.kind === 'jelly') { S.clog = (S.clog || 0) + 1; if (S.clog % 4 === 1) toast('Jellyfish in the net! They clog it and slow you down.'); }
  S.hold.push({ kind: f.kind, kg: f.kg, gear });
  S.holdKg += f.kg;
  const g = stats(gear); if (f.sp.target) g.target += f.kg; else g.bycatch += f.kg;
  feed((f.sp.target ? '+ ' : 'Bycatch: ') + f.sp.name + ' ' + kgFmt(f.kg), f.sp.target ? 'ok' : 'bad');
  if (S.holdKg > S.holdCap) { toast('The hold is full! Go back to the dock to unload.'); }
  if (f.sp.target && quotaLeft() <= 0 && !S.quotaHit) { S.quotaHit = true; S.active = false; renderPanel(); banner('Quota reached', 'You have caught your ' + kgFmt(CFG.quota) + ' of target fish. Fishing is over for this season: head back and unload.'); }
}

// ---------------- update
function updateBoat(dt) {
  const K = keys; let turn = 0, thr = 0;
  if (K.has('a') || K.has('arrowleft')) turn += 1; if (K.has('d') || K.has('arrowright')) turn -= 1;
  if (K.has('w') || K.has('arrowup')) thr += 1; if (K.has('s') || K.has('arrowdown')) thr -= 0.5;
  if (turn || thr) B.target = null;
  if (B.target) { // click / tap to move
    const dx = B.target.x - B.pos.x, dz = B.target.z - B.pos.z, d = Math.hypot(dx, dz);
    if (d < 1.2) B.target = null; else { let dy = Math.atan2(dx, dz) - B.heading; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); turn = clamp(dy * 2, -1, 1); thr = clamp(d / 6, 0.3, 1); }
  }
  const drag = (S.active && S.gear === 'trawl' ? 0.5 : 1) * (1 - Math.min(0.4, (S.clog || 0) * 0.03)), max = 7 * drag * (S.holdKg > S.holdCap ? 0.5 : 1);
  B.speed = THREE.MathUtils.lerp(B.speed, thr * max, 1 - Math.exp(-dt * 1.5));
  B.heading += turn * dt * 1.4 * clamp(Math.abs(B.speed) / 3 + 0.3, 0.3, 1);
  const fw = new THREE.Vector3(Math.sin(B.heading), 0, Math.cos(B.heading));
  B.pos.addScaledVector(fw, B.speed * dt);
  B.pos.x = clamp(B.pos.x, -W + 2, W); B.pos.z = clamp(B.pos.z, -H, H);
  if (depthAt(B.pos.x, B.pos.z) > -0.6) { B.pos.addScaledVector(fw, -B.speed * dt * 1.5); B.speed *= -0.3; } // ran aground
  boat.position.copy(B.pos); boat.position.y = Math.sin(performance.now() / 600) * 0.06; boat.rotation.set(0, B.heading, -turn * 0.06 * Math.abs(B.speed) / 4);
  // gear follows the boat
  trawlNet.visible = S.active && S.gear === 'trawl';
  if (trawlNet.visible) { trawlNet.position.copy(B.pos).addScaledVector(fw, -7); trawlNet.position.y = Math.max(depthAt(trawlNet.position.x, trawlNet.position.z) + 0.15, -3.9); trawlNet.rotation.z = B.heading; }
  trollLines.visible = S.active && S.gear === 'troll'; trollLines.position.copy(B.pos); trollLines.rotation.y = B.heading;
  return fw;
}
const inClosed = (x, z) => CFG.closed && REEFS.some(r => Math.hypot(x - r.x, z - r.z) < r.r + 1.5);
function updateGear(dt, fw) {
  if (!S.active) return;
  if (S.gear === 'trawl' && inClosed(trawlNet.position.x, trawlNet.position.z)) { S.active = false; renderPanel(); toast('Closed area: no fishing over the reefs. The trawl is up.'); return; }
  if (S.gear === 'trawl') {
    const c = trawlNet.position, right = new THREE.Vector3(fw.z, 0, -fw.x);
    for (const f of FISH) { if (f.caught) continue; const d = f.holder.position.clone().sub(c); if (Math.abs(d.dot(fw)) < 3.5 && Math.abs(d.dot(right)) < 3.2) { addCatch(f, 'trawl'); S.trawlKg += f.kg; } }
    if (Math.abs(B.speed) > 0.5) for (const w of WEEDS) { if (w.s < 0.15) continue; const d = new THREE.Vector3(w.x - c.x, 0, w.z - c.z); if (Math.abs(d.dot(fw)) < 3.5 && Math.abs(d.dot(right)) < 3.2 && c.y < w.y + 1.2) { const before = w.s; w.s = Math.max(0, w.s - dt * 2.2); stats('trawl').weedLost += before - w.s; if (w.s < 0.15 && before >= 0.15) S.damage++; } }
  } else if (S.gear === 'troll' && Math.abs(B.speed) > 2.5) {
    for (const s of [-1, 1]) {
      const lure = B.pos.clone().addScaledVector(fw, -9).add(new THREE.Vector3(fw.z, 0, -fw.x).multiplyScalar(s * 3));
      if (inClosed(lure.x, lure.z)) continue;
      for (const f of FISH) { if (f.caught) continue; const d = Math.hypot(f.holder.position.x - lure.x, f.holder.position.z - lure.z); if (d < 4) {
        const p = { mahi: 0.9, mackerel: 0.25, shark: 0.05, angel: 0, jelly: 0 }[f.kind] * dt; if (rnd() < p) addCatch(f, 'troll');
      } }
    }
  }
}
function updateGillnets(dt) {
  for (const n of GILLNETS) {
    if (n.hauled) continue;
    const c = n.g.position, along = new THREE.Vector3(Math.cos(n.g.rotation.y), 0, -Math.sin(n.g.rotation.y)), norm = new THREE.Vector3(Math.sin(n.g.rotation.y), 0, Math.cos(n.g.rotation.y));
    for (const f of FISH) { if (f.caught || f.inNet) continue; const d = f.holder.position.clone().sub(c); if (Math.abs(d.dot(norm)) < 0.4 && Math.abs(d.dot(along)) < n.len / 2 && f.holder.position.y > -2.6) { f.inNet = n; n.catch.push(f); f.vel.set(0, 0, 0); } }
  }
}
function haulNearest() {
  const n = GILLNETS.filter(g => !g.hauled).sort((a, b) => a.g.position.distanceTo(B.pos) - b.g.position.distanceTo(B.pos))[0];
  if (!n || n.g.position.distanceTo(B.pos) > 7) return toast('Drive up to one of your gillnets (orange floats) to haul it.');
  n.hauled = true; scene.remove(n.g);
  for (const f of n.catch) addCatch(f, 'gillnet');
  if (!n.catch.length) toast('Nothing in that net. Try setting it across a school\'s path.');
}
function updateFish(dt) {
  for (const sc of SCHOOLS) {
    sc.t -= dt; if (sc.t <= 0 || sc.c.distanceTo(sc.goal) < 2) { sc.goal.set(rand(-W + 24, W - 6), rand(-1.6, -0.9), rand(-H + 6, H - 6)); sc.t = rand(10, 20); }
    // schools turn away from a fast boat
    const away = sc.c.clone().sub(B.pos); away.y = 0; const flee = away.length() < 5 && Math.abs(B.speed) > 4.5;
    const dir = flee ? away.normalize() : sc.goal.clone().sub(sc.c).normalize();
    sc.vel.lerp(dir.multiplyScalar((flee ? 3.2 : 1.8) * (0.4 + 0.6 * E.O)), 1 - Math.exp(-dt)); sc.c.addScaledVector(sc.vel, dt);
  }
  for (const f of FISH) {
    if (f.caught) continue;
    const p = f.holder.position;
    if (f.inNet) { p.y += Math.sin(performance.now() / 150 + f.kg) * 0.002; f.ring.position.set(p.x, 0.05, p.z); continue; }
    let desired;
    if (f.school) desired = f.school.c.clone().add(f.off).sub(p).multiplyScalar(1.2);
    else {
      f.t -= dt;
      if (f.t <= 0 || p.distanceTo(f.goal) < 1) {
        f.t = rand(3, 8);
        if (f.kind === 'angel' && f.home) f.goal.set(f.home.x + rand(-f.home.r, f.home.r) * 0.7, rand(f.sp.depth[0], f.sp.depth[1]), f.home.z + rand(-f.home.r, f.home.r) * 0.7);
        else if (f.kind === 'mahi' && f.home) { const m = f.home.mesh.position; f.goal.set(m.x + rand(-5, 5), rand(-0.9, -0.5), m.z + rand(-5, 5)); }
        else f.goal.set(rand(-W + 20, W - 4), rand(f.sp.depth[0], f.sp.depth[1]), rand(-H + 4, H - 4));
      }
      desired = f.goal.clone().sub(p).normalize().multiplyScalar(f.sp.speed * (f.kind === 'angel' ? 0.5 : 0.8) * (0.4 + 0.6 * E.O));
      // sharks hunt mackerel now and then (they are part of the food web, not just bycatch)
      if (f.kind === 'shark') { const prey = FISH.find(o => !o.caught && o.kind === 'mackerel' && !o.inNet && o.holder.position.distanceTo(p) < 3); if (prey && rnd() < dt * 0.15) removeFish(prey); }
    }
    f.vel.lerp(desired, 1 - Math.exp(-dt * 1.5)); p.addScaledVector(f.vel, dt);
    p.x = clamp(p.x, -W + 14, W); p.z = clamp(p.z, -H, H); p.y = clamp(p.y, Math.max(depthAt(p.x, p.z) + 0.3, -4), -0.35);
    const h = Math.hypot(f.vel.x, f.vel.z); if (h > 0.05) f.holder.rotation.y = THREE.MathUtils.lerp(f.holder.rotation.y, f.holder.rotation.y + Math.atan2(Math.sin(Math.atan2(f.vel.x, f.vel.z) - f.holder.rotation.y), Math.cos(Math.atan2(f.vel.x, f.vel.z) - f.holder.rotation.y)), 1 - Math.exp(-dt * 4));
    if (f.holder.userData.mixer) f.holder.userData.mixer.update(dt);
    if (f.holder.userData.bell) { const k = 1 + 0.12 * Math.sin(performance.now() / 400 + f.kg * 9); f.holder.userData.bell.scale.set(k, 2 - k, k); }
    // sonar: highlight fish near the boat
    const near = Math.hypot(p.x - B.pos.x, p.z - B.pos.z) < 12; f.ring.visible = near; if (near) f.ring.position.set(p.x, 0.05, p.z);
  }
  for (const m of MATS) { m.mesh.position.x += m.vel.x * dt; m.mesh.position.z += m.vel.y * dt; if (Math.abs(m.mesh.position.x) > W - 6) m.vel.x *= -1; if (Math.abs(m.mesh.position.z) > H - 6) m.vel.y *= -1; if (m.mesh.position.x < -10) m.vel.x = Math.abs(m.vel.x); }
}

// each new day the sea takes one step
function newDay() {
  if (E.shiftDays > 0 && --E.shiftDays === 0) { E.shift = 0; banner('Back to normal', 'The water temperature is settling back.'); }
  if (CFG.heat && !E.heatDone && S.day + 1 === Math.ceil(S.len / 2)) heatWave();
  S.day++;
  ecoDay(); record();
  if (S.day > S.len) return endSeason();
  feed('Day ' + S.day + ' of ' + S.len + ' · ' + temp().toFixed(1) + ' °C', 'info');
}
function heatWave() { E.heatDone = true; E.shift = 3; E.shiftDays = 3; event('heat', 'Heat wave!', 'The sea is 3 °C warmer for the next 3 days. Watch the oxygen, the mackerel and the jellyfish.', 1); }
function coldSnap() { E.shift = -3; E.shiftDays = 3; event('cold', 'Cold snap', 'The sea is 3 °C cooler for the next 3 days.', 1); }

// ---------------- the living sea: food web + temperature (one step per in-game day)
const E = { plankton: 0.85, away: 0, O: 1, shift: 0, shiftDays: 0, hist: [], events: [], cool: {}, s0: null, peakJ: 0, prev: [], fishKill: 0, heatDone: false, maxT: 0, minT: 99 };
const dayF = () => S.day - 1 + S.t / DAY;
function temp() { return CFG.temp + CFG.warm * dayF() / Math.max(1, S.len - 1) + E.shift; }
const oxygen = T => clamp(1 - 0.055 * (T - 20), 0.45, 1);        // warm water holds less oxygen
const presence = T => clamp(1 - (T - 21) / 4, 0.12, 1);         // mackerel are a cool-water fish: they leave as it warms
const totalMack = () => count('mackerel') + E.away;
function removeSome(kind, n) { const list = FISH.filter(f => f.kind === kind && !f.caught && !f.inNet); for (let i = 0; i < n && list.length; i++) removeFish(list.splice(Math.floor(rnd() * list.length), 1)[0]); }
function addSome(kind, n) { if (n <= 0) return; if (kind === 'mackerel') { while (n > 0) { const m = Math.min(7, n); spawnSchool(m); n -= m; } } else for (let i = 0; i < n; i++) spawnFish(kind, kind === 'jelly' ? null : FISH.find(f => f.kind === kind && !f.caught)?.holder.position); }
function snapshot() {
  const T = temp();
  return { d: +dayF().toFixed(2), mackerel: totalMack(), here: count('mackerel'), mahi: count('mahi'), shark: count('shark'), angel: count('angel'), jelly: count('jelly'),
    weed: +envHealth().toFixed(3), plankton: +E.plankton.toFixed(3), T: +T.toFixed(1), O: +oxygen(T).toFixed(2) };
}
function record() { const h = snapshot(); E.hist.push(h); E.peakJ = Math.max(E.peakJ, h.jelly); E.maxT = Math.max(E.maxT, h.T); E.minT = Math.min(E.minT, h.T); }
function event(key, title, text, cooldown = 3) {
  if (E.cool[key] && S.day - E.cool[key] < cooldown) return; E.cool[key] = S.day;
  E.events.push({ day: S.day, title, text }); banner(title, text); feed('Day ' + S.day + ': ' + title, 'info');
}
function ecoDay() {
  const T = temp(), O = oxygen(T), hab = envHealth(); E.O = O;
  let nM = count('mackerel'), nMa = count('mahi'), nS = count('shark'), nA = count('angel'), nJ = count('jelly');
  const M = nM + E.away;
  // plankton: grows, is eaten by mackerel and jellyfish; very warm water slows it down
  E.plankton = clamp(E.plankton + 0.55 * E.plankton * (1 - E.plankton) * (T > 25 ? 0.6 : 1) - 0.0022 * M * E.plankton - 0.007 * nJ * E.plankton, 0.05, 1);
  // mackerel: born from plankton, eaten by mahi and sharks
  const mBirth = Math.max(0, Math.round(0.5 * O * E.plankton * M * (1 - M / CAP.mackerel)));
  const eatMahi = Math.round(nMa * 0.36 * nM / (nM + 25)), eatShark = Math.round(nS * 0.8 * nM / (nM + 25));
  // mahi need about 3 mackerel each; sharks eat mackerel and mahi
  const foodMahi = nMa ? clamp(nM / (nMa * 3), 0, 1.5) : 1;
  const maBirth = Math.max(0, Math.round(0.16 * O * Math.min(1, foodMahi) * nMa * (1 - nMa / CAP.mahi)));
  const maStarve = foodMahi < 0.5 ? Math.ceil(nMa * 0.14 * (1 - foodMahi)) : 0;
  const foodShark = nS ? (nM + nMa * 3) / (nS * 14) : 1;
  const sBirth = nS && nS < CAP.shark && rnd() < 0.03 * Math.min(1, foodShark) * nS ? 1 : 0, sStarve = nS && foodShark < 0.35 && rnd() < 0.25 ? 1 : 0;
  // angelfish live on the seaweed reefs; heat stresses the reef
  const aBirth = Math.max(0, Math.round(0.2 * O * hab * nA * (1 - nA / CAP.angel)));
  const aLoss = hab < 0.45 ? Math.ceil(nA * 0.12 * (0.45 - hab) / 0.45) : 0;
  // jellyfish bloom in warm water when there are few fish eating the same plankton
  const warmJ = clamp((T - 22) / 4, 0, 1), fewFish = clamp(1 - nM / 40, 0, 1);
  let jChange = nJ ? Math.round(nJ * (0.08 + 0.4 * warmJ + 0.35 * fewFish) * E.plankton - (T < 18 ? nJ * 0.3 : nJ * 0.06)) : (warmJ > 0.25 || fewFish > 0.5 ? 2 : 0);
  jChange = Math.min(jChange, CAP.jelly - nJ);
  // apply
  removeSome('mackerel', eatMahi + eatShark);
  const share = presence(T); addSome('mackerel', Math.round(mBirth * share)); E.away += mBirth - Math.round(mBirth * share);
  removeSome('mahi', maStarve); addSome('mahi', maBirth);
  removeSome('shark', sStarve); addSome('shark', sBirth);
  removeSome('angel', aLoss); addSome('angel', aBirth);
  if (jChange > 0) addSome('jelly', jChange); else removeSome('jelly', -jChange);
  // range shift: move mackerel away to cooler/deeper water (or back) to match the temperature
  const Mt = count('mackerel') + E.away, wantHere = Math.round(Mt * share), here = count('mackerel');
  if (here > wantHere) { removeSome('mackerel', here - wantHere); E.away += here - wantHere; }
  else if (here < wantHere && E.away > 0) { const back = Math.min(E.away, wantHere - here); E.away -= back; addSome('mackerel', back); }
  // low oxygen fish kill
  if (O < 0.72) { const k = ['mackerel', 'mahi', 'angel'].reduce((a, kind) => { const n = Math.ceil(count(kind) * 0.06); removeSome(kind, n); return a + n; }, 0); E.fishKill += k; event('oxygen', 'Low oxygen', 'The water is so warm it holds little oxygen. Fish are slow, and ' + k + ' died today.', 2); }
  // seaweed: grows back slowly; a heat wave stresses it
  for (const w of WEEDS) { if (w.s >= 0.15) w.s = T > 27 ? Math.max(0.16, w.s - 0.04) : Math.min(w.max, w.s + 0.05); else if (hab > 0.15 && rnd() < 0.12) w.s = 0.2; }
  explain(T, O);
}
// cause-and-effect pop-ups: compare with a few days ago
function explain(T, O) {
  const now = snapshot(); E.prev.push(now); const old = E.prev[Math.max(0, E.prev.length - 4)];
  const pct = (a, b) => b ? Math.round((a - b) / b * 100) : 0;
  const dM = pct(now.mackerel, old.mackerel), dMa = pct(now.mahi, old.mahi), dA = pct(now.angel, old.angel);
  if (T > 21 && now.here < now.mackerel * 0.85) event('shift', 'Mackerel are moving away', 'The water is ' + T.toFixed(1) + ' °C. Atlantic mackerel like cooler water, so ' + E.away + ' have moved north and deeper. Fewer here for you, the mahi and the sharks.', 4);
  if (O < 0.85) event('oxy', 'Warm water, less oxygen', 'Oxygen is down to ' + Math.round(O * 100) + '%. Fish swim slower and spread out; they are harder to find and grow more slowly.', 4);
  if (dM <= -30) event('mackDown', 'Mackerel down ' + (-dM) + '%', 'Less food for mahi and sharks: they will go hungry or leave. Plankton has fewer grazers, which helps jellyfish.', 3);
  if (dM >= 20 && (now.mahi + now.shark) < (E.s0.mahi + E.s0.shark) * 0.7) event('mackUp', 'Mackerel up ' + dM + '%', 'With fewer mahi and sharks eating them, more young mackerel survive.', 3);
  if (now.mahi && now.mackerel / now.mahi < 1.5) event('mahiHungry', 'Mahi are going hungry', 'There are not enough mackerel for the mahi mahi to eat. Expect their numbers to drop.', 4);
  if (dMa <= -30) event('mahiDown', 'Mahi down ' + (-dMa) + '%', 'Mahi eat mackerel. Fewer mahi means more mackerel survive, for now.', 4);
  if (now.jelly >= 15) event('bloom', 'Jellyfish bloom!', 'Warm water and fewer fish eating plankton let jellyfish take over. They clog nets and eat fish eggs and larvae.', 5);
  if (now.weed < 0.5) event('weed', 'Seaweed below half', 'The reefs are losing their seaweed. Angelfish lose their homes and will not breed.', 4);
  if (dA <= -25) event('angelDown', 'Angelfish down ' + (-dA) + '%', 'Reef fish depend on healthy seaweed. Trawling the reefs and heat both hurt them.', 4);
}

// ---------------- dock
function atDock() { return B.pos.distanceTo(DOCK) < 9; }
function unload() {
  if (!S.hold.length) return toast('Nothing to unload.');
  for (const c of S.hold) { const t = S.totals[c.kind] || (S.totals[c.kind] = { n: 0, kg: 0 }); t.n++; t.kg += c.kg; }
  const kg = S.holdKg; S.hold = []; S.holdKg = 0; S.trawlKg = 0; S.clog = 0;
  toast('Unloaded ' + kgFmt(kg) + '.');
}
function switchGear(g) {
  if (!CFG.gear.includes(g)) return toast('Your teacher has not allowed that gear this season.');
  if (!atDock()) return toast('You switch gear at the dock.');
  if (S.hold.length) unload();
  S.gear = g; S.active = false; renderPanel(); toast(GEAR[g].name + ': ' + GEAR[g].how);
}

// ---------------- UI
const keys = new Set();
addEventListener('keydown', e => { const k = e.key.toLowerCase(); keys.add(k); if (S.running && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); if (k === ' ' && S.running) mainAction(); if (k === 'escape' && S.running) togglePause(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
canvas.addEventListener('pointerdown', e => {
  if (!S.running || S.paused) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const p = new THREE.Vector3(); if (ray.ray.intersectPlane(plane, p)) { B.target = p; marker.position.set(p.x, 0.06, p.z); marker.visible = true; }
});
const marker = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 24), new THREE.MeshBasicMaterial({ color: '#ffd866', depthTest: false })); marker.rotation.x = -Math.PI / 2; marker.renderOrder = 11; marker.visible = false; scene.add(marker);

function mainAction() {
  if (S.quotaHit) return toast('Quota reached: no more fishing this season.');
  if (S.gear === 'gillnet') return setGillnet();
  S.active = !S.active;
  if (S.active) stats(S.gear).sets++;
  if (!S.active && S.gear === 'trawl') { feed('Trawl hauled: ' + kgFmt(S.trawlKg), 'info'); S.trawlKg = 0; }
  renderPanel();
}
function renderPanel() {
  const g = S.gear, dock = atDock();
  $('gearName').textContent = GEAR[g].name;
  $('bMain').textContent = g === 'trawl' ? (S.active ? 'Haul up trawl' : 'Lower trawl') : g === 'troll' ? (S.active ? 'Reel in lines' : 'Lines out') : 'Set gillnet';
  $('bHaul').hidden = g !== 'gillnet';
  $('dock').hidden = !dock;
  document.querySelectorAll('[data-gear]').forEach(b => b.classList.toggle('on', b.dataset.gear === g));
}
function hud() {
  const { t, b } = totals(), eh = envHealth();
  $('hDay').textContent = 'Day ' + S.day + ' / ' + S.len;
  $('hDayBar').style.width = Math.round(S.t / DAY * 100) + '%';
  $('hEnv').textContent = Math.round(eh * 100) + '%'; $('hEnvBar').style.width = Math.round(eh * 100) + '%'; $('hEnvBar').className = eh < 0.5 ? 'low' : '';
  $('hHold').textContent = kgFmt(S.holdKg) + ' / ' + kgFmt(S.holdCap); $('hHoldBar').style.width = Math.min(100, S.holdKg / S.holdCap * 100) + '%';
  $('hScore').textContent = score().toLocaleString();
  $('hCatch').textContent = kgFmt(t); $('hBy').textContent = kgFmt(b);
  const pl = Object.keys(SPECIES).map(k => `<div><span class="dot" style="background:${SPECIES[k].color}"></span>${SPECIES[k].name}<b>${count(k)}${k === 'mackerel' && E.away ? ' <span class="mute">(+' + E.away + ' moved away)</span>' : ''}</b></div>`).join('');
  $('pops').innerHTML = pl; $('pops2').innerHTML = pl;
  const T = temp(), O = oxygen(T); E.O = O;
  $('hT').textContent = T.toFixed(1) + ' °C'; $('hTBar').style.width = clamp((T - 12) / 18 * 100, 4, 100) + '%';
  $('hO').textContent = Math.round(O * 100) + '%'; $('hOBar').style.width = Math.round(O * 100) + '%'; $('hOBar').style.background = O < 0.75 ? 'var(--bad)' : O < 0.9 ? 'var(--acc)' : '#7fd0ff';
  drawGraph($('graph'), false);
  renderPanel();
}
let toastT; function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); }
let banT; function banner(h, m) { const b = $('banner'); b.innerHTML = `<b>${h}</b><span>${m}</span>`; b.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('on'), 7000); }
function feed(m, cls) { const f = $('feed'); const d = document.createElement('div'); d.className = cls; d.textContent = m; f.prepend(d); while (f.children.length > 6) f.lastChild.remove(); setTimeout(() => d.classList.add('old'), 4000); }
function togglePause() { S.paused = !S.paused; $('pause').hidden = !S.paused; }

function endSeason() {
  S.running = false; if (S.hold.length) unload(); record();
  const { t, b } = totals(), eh = envHealth(), sc = score(), s0 = E.s0, end = E.hist[E.hist.length - 1];
  const rows = Object.entries(S.byGear).filter(([, v]) => v.target + v.bycatch > 0 || v.sets).map(([g, v]) => {
    const tot = v.target + v.bycatch; return `<tr><td>${GEAR[g].name}</td><td>${kgFmt(v.target)}</td><td>${kgFmt(v.bycatch)}</td><td>${tot ? Math.round(v.bycatch / tot * 100) : 0}%</td><td>${g === 'trawl' ? Math.round(v.weedLost / WEEDS.length * 100) + '%' : '0%'}</td></tr>`; }).join('');
  const sp = Object.entries(S.totals).map(([k, v]) => `${v.n} ${SPECIES[k].name} (${kgFmt(v.kg)})`).join(', ') || 'nothing';
  const keys = [['mackerel', 'Atlantic mackerel (all)'], ['here', 'Mackerel in your area'], ['mahi', 'Mahi mahi'], ['shark', 'Sharks'], ['angel', 'Emperor angelfish'], ['jelly', 'Moon jellyfish'], ['weed', 'Seaweed health'], ['plankton', 'Plankton'], ['T', 'Water °C'], ['O', 'Oxygen']];
  const fmt = (k, v) => k === 'weed' || k === 'plankton' || k === 'O' ? Math.round(v * 100) + '%' : k === 'T' ? v.toFixed(1) : v;
  const popRows = keys.map(([k, n]) => { const vals = E.hist.map(h => h[k]); return `<tr><td>${n}</td><td>${fmt(k, s0[k])}</td><td>${fmt(k, Math.min(...vals))}</td><td>${fmt(k, Math.max(...vals))}</td><td>${fmt(k, end[k])}</td></tr>`; }).join('');
  const evs = E.events.map(e => `<li><b>Day ${e.day}: ${e.title}.</b> ${e.text}</li>`).join('') || '<li>A calm season: no big changes.</li>';
  const lesson = t + b === 0 ? 'You didn\'t land any fish this season. Try lowering the trawl through a school, setting a gillnet across their path, or trolling past a weed mat.' : b > t ? 'You brought in more bycatch than target fish. A few sharks outweigh a whole hold of mackerel.'
    : eh < 0.5 ? 'You caught plenty, but the trawl stripped the seaweed. With less habitat, angelfish and the reef food web recover slowly.'
    : 'Good balance: a decent catch, little bycatch and a healthy sea floor.';
  $('endBody').innerHTML = `<h2>Season report · class ${CFG.code}</h2><p class="mute small">${settingsText()}</p>
    <canvas id="bigGraph" width="1640" height="520"></canvas><div id="legend2" class="small" style="display:flex;flex-wrap:wrap;gap:4px 12px">${legendHTML().replace(/<span>/g, '<span class="mute">')}</div>
    <h3>What changed in the sea</h3><table><tr><th></th><th>Start</th><th>Lowest</th><th>Highest</th><th>End</th></tr>${popRows}</table>
    <h3>What happened</h3><ul class="ev">${evs}</ul>
    <h3>Your fishing</h3><p>You landed ${sp}. Score <b>${sc.toLocaleString()}</b> <span class="mute small">(seaweed ${Math.round(eh * 100)}% × (target ${kgFmt(t)} − bycatch ${kgFmt(b)}))</span></p>
    <table><tr><th>Gear</th><th>Target</th><th>Bycatch</th><th>Bycatch share</th><th>Seaweed lost</th></tr>${rows || '<tr><td colspan="5">No fishing this season.</td></tr>'}</table>
    <p>${lesson}</p>
    <h3 class="noprint">Quick quiz</h3><div class="qz noprint" id="qz"></div>
    <p class="mute small">Real world: bottom trawls often have the highest bycatch of any gear; trolling and pole-and-line among the lowest. As the ocean warms, many cool-water fish such as mackerel are shifting toward the poles and into deeper water, and warm water holds less oxygen.</p>
    <div class="row noprint"><button class="primary" id="again">Play another season</button><button id="bPrint">Print / save as PDF</button><button id="bCsv">Download the data (CSV)</button><a href="trawler-lab.html" target="_blank" style="color:inherit;text-decoration:none"><button>Worksheets</button></a></div>`;
  $('end').hidden = false; $('hud').hidden = true; $('toast').classList.remove('on'); $('banner').classList.remove('on'); $('evMenu').hidden = true;
  drawGraph($('bigGraph'), true); showQuiz($('qz'), buildQuiz());
  $('again').onclick = () => { location.href = classLink(); }; $('bPrint').onclick = () => print(); $('bCsv').onclick = csv;
}

// ---------------- graphs
function drawGraph(cv, big) {
  const x = cv.getContext('2d'), W2 = cv.width, H2 = cv.height, L = big ? 70 : 30, R = big ? 60 : 30, T0 = 14, B0 = big ? 44 : 20;
  x.clearRect(0, 0, W2, H2); x.font = (big ? 24 : 16) + 'px system-ui,sans-serif';
  const gw = W2 - L - R, gh = H2 - T0 - B0, maxD = S.len, yMax = 200;
  const X = d => L + gw * d / maxD, Y = v => T0 + gh * (1 - clamp(v, 0, yMax) / yMax);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.fillStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1;
  for (const v of [0, 50, 100, 150, 200]) { x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(L + gw, Y(v)); x.stroke(); x.fillText(v + '%', 2, Y(v) + (big ? 8 : 5)); }
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(L, Y(100)); x.lineTo(L + gw, Y(100)); x.stroke();
  for (let d = 0; d < maxD; d += maxD > 12 ? 4 : 2) x.fillText('day ' + (d + 1), X(d) - 10, H2 - 4);
  const h = E.hist; if (!h.length || !E.s0) return;
  const val = (p, k) => k === 'weed' || k === 'plankton' ? p[k] / E.s0[k] * 100 : k === 'jelly' ? p.jelly / 15 * 100 : E.s0[k] ? p[k] / E.s0[k] * 100 : 0;
  for (const g of GRAPH) { x.strokeStyle = g.col; x.lineWidth = (big ? 4.5 : 3) * (g.thin ? 0.6 : 1); x.setLineDash(g.dash || []); x.beginPath(); h.forEach((p, i) => { const px = X(p.d), py = Y(val(p, g.k)); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); }
  x.setLineDash([6, 4]); x.strokeStyle = '#ffffff'; x.lineWidth = big ? 3 : 2.2; const YT = t => T0 + gh * (1 - (t - 12) / 20);
  x.beginPath(); h.forEach((p, i) => { i ? x.lineTo(X(p.d), YT(p.T)) : x.moveTo(X(p.d), YT(p.T)); }); x.stroke(); x.setLineDash([]);
  x.fillStyle = 'rgba(255,255,255,.75)'; for (const t of [12, 17, 22, 27, 32]) x.fillText(t + '°', W2 - R + 6, YT(t) + 5);
}
function legendHTML() { return GRAPH.map(g => `<span><i style="background:${g.col}"></i>${g.label}</span>`).join('') + '<span><i style="background:#fff"></i>Water °C (right)</span>'; }

// ---------------- end-of-season quiz built from this run
function buildQuiz() {
  const s0 = E.s0, end = E.hist[E.hist.length - 1], { t, b } = totals(), qs = [];
  const ch = k => end[k] / Math.max(1, s0[k]) - 1;
  const fish = ['here', 'mahi', 'shark', 'angel'], names = { here: 'Atlantic mackerel (in your area)', mahi: 'Mahi mahi', shark: 'Sharks', angel: 'Emperor angelfish' };
  const worst = fish.slice().sort((a, c) => ch(a) - ch(c))[0];
  qs.push({ q: 'Look at your graph. Which population fell the most (as a share of where it started)?', opts: fish.map(k => names[k]), a: fish.indexOf(worst), why: names[worst] + ' changed by ' + Math.round(ch(worst) * 100) + '% this season.' });
  const share = t + b ? Math.round(b / (t + b) * 100) : 0, bands = ['Under 10%', '10–30%', '30–60%', 'Over 60%'], bi = share < 10 ? 0 : share < 30 ? 1 : share < 60 ? 2 : 3;
  qs.push({ q: 'About how much of everything you caught (by weight) was bycatch?', opts: bands, a: bi, why: 'Your bycatch was ' + share + '% of your catch (' + kgFmt(b) + ' of ' + kgFmt(t + b) + ').' });
  qs.push({ q: 'In this sea, what do mahi mahi eat?', opts: ['Atlantic mackerel', 'Seaweed', 'Jellyfish', 'Sharks'], a: 0, why: 'Mahi hunt mackerel, so when mackerel are fished out, mahi go hungry.' });
  const warm = E.maxT > 21.5;
  qs.push(warm ? { q: 'The water went above 21 °C. What did the mackerel do?', opts: ['Moved away to cooler, deeper water', 'Grew faster', 'Nothing changed', 'Turned into jellyfish food only'], a: 0, why: 'Atlantic mackerel are a cool-water fish. ' + Math.max(0, ...E.hist.map(h => h.mackerel - h.here)) + ' left the area at the warmest point.' }
    : { q: 'If the sea warmed by 4 °C, what would most likely happen?', opts: ['Mackerel move away, oxygen drops and jellyfish bloom', 'More oxygen and more mackerel', 'Nothing: fish do not notice temperature', 'Seaweed grows twice as fast'], a: 0, why: 'Warm water holds less oxygen, cool-water fish like mackerel move north and deeper, and jellyfish do well.' });
  const used = Object.entries(S.byGear).filter(([, v]) => v.target + v.bycatch > 0);
  if (used.length > 1) { const best = used.map(([g, v]) => [g, v.bycatch / (v.target + v.bycatch)]).sort((a, c) => a[1] - c[1])[0][0];
    qs.push({ q: 'Which gear had the lowest share of bycatch in your season?', opts: used.map(([g]) => GEAR[g].name), a: used.findIndex(([g]) => g === best), why: GEAR[best].name + ' had the lowest bycatch share in your run.' }); }
  else qs.push({ q: 'Which gear usually catches the least bycatch?', opts: ['Trolling lines', 'Bottom trawl', 'Gillnet', 'They are all the same'], a: 0, why: 'Lures pulled behind a moving boat mostly catch fast predators like mahi; trawls catch everything in their path.' });
  return qs;
}
function showQuiz(el, qs) {
  let i = 0, right = 0;
  const step = () => {
    if (i >= qs.length) { el.innerHTML = `<p class="big">Quiz: <b>${right} / ${qs.length}</b></p>`; return; }
    const q = qs[i], order = q.opts.map((_, k) => k).sort(() => Math.random() - 0.5);
    el.innerHTML = `<p class="mute small">Question ${i + 1} of ${qs.length}</p><p><b>${q.q}</b></p>` + order.map(k => `<button data-k="${k}">${q.opts[k]}</button>`).join('') + '<p id="qWhy"></p>';
    el.querySelectorAll('button[data-k]').forEach(btn => btn.onclick = () => {
      const k = +btn.dataset.k, ok = k === q.a; if (ok) right++;
      el.querySelectorAll('button[data-k]').forEach(b2 => { b2.disabled = true; if (+b2.dataset.k === q.a) b2.classList.add('ok'); }); if (!ok) btn.classList.add('no');
      $('qWhy').innerHTML = (ok ? '✔ ' : '✘ ') + q.why + ' <button class="primary" id="qNext" style="display:inline-block;width:auto;margin-left:6px">' + (i < qs.length - 1 ? 'Next' : 'See score') + '</button>';
      $('qNext').onclick = () => { i++; step(); };
    });
  };
  step();
}
function csv() {
  const cols = ['d', 'T', 'O', 'mackerel', 'here', 'mahi', 'shark', 'angel', 'jelly', 'weed', 'plankton'];
  const head = ['day', 'water_C', 'oxygen', 'mackerel_total', 'mackerel_here', 'mahi', 'sharks', 'angelfish', 'jellyfish', 'seaweed', 'plankton'];
  const body = E.hist.map(h => cols.map(c => h[c]).join(',')).join('\n');
  const blob = new Blob(['# Trawler class ' + CFG.code + ', ' + settingsText() + '\n' + head.join(',') + '\n' + body], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'trawler-' + CFG.code + '-season.csv'; a.click();
}
function settingsText() { return `start ${CFG.temp} °C, warming +${CFG.warm} °C, ${CFG.heat ? 'heat wave, ' : ''}gear: ${CFG.gear.map(g => GEAR[g].name).join(' / ')}, quota: ${CFG.quota ? kgFmt(CFG.quota) : 'none'}, ${CFG.closed ? 'reefs closed' : 'no closed areas'}, ${CFG.len} days`; }

// ---------------- closed reefs: red buoys round each reef
const closedMarks = new THREE.Group(); scene.add(closedMarks); closedMarks.visible = false;
for (const r of REEFS) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshLambertMaterial({ color: i % 2 ? '#ffffff' : '#e8403a' })); b.position.set(r.x + Math.cos(a) * (r.r + 1.5), 0.08, r.z + Math.sin(a) * (r.r + 1.5)); closedMarks.add(b); }

// ---------------- setup screen
function classLink() { const u = new URL(location.href.split('?')[0]); const p = u.searchParams; p.set('code', CFG.code); p.set('temp', CFG.temp); p.set('warm', CFG.warm); p.set('gear', CFG.gear.join(',')); if (CFG.quota) p.set('quota', CFG.quota); if (CFG.closed) p.set('closed', 1); if (CFG.heat) p.set('heat', 1); p.set('len', CFG.len); return u.toString(); }
function setupUI() {
  const opt = (id, get, set) => { const el = $(id); const sync = () => el.querySelectorAll('button').forEach(b => b.classList.toggle('on', get(b.dataset.v))); el.querySelectorAll('button').forEach(b => b.onclick = () => { set(b.dataset.v); sync(); }); sync(); return sync; };
  $('sCode').value = CFG.code;
  const syncs = [
    opt('sLen', v => +v === CFG.len, v => CFG.len = +v),
    opt('sWarm', v => +v === CFG.warm, v => CFG.warm = +v),
    opt('sHeat', v => (v === '1') === CFG.heat, v => CFG.heat = v === '1'),
    opt('sGear', v => CFG.gear.includes(v), v => { CFG.gear = CFG.gear.includes(v) ? CFG.gear.filter(g => g !== v) : [...CFG.gear, v]; if (!CFG.gear.length) CFG.gear = [v]; }),
    opt('sQuota', v => +v === CFG.quota, v => CFG.quota = +v),
    opt('sClosed', v => (v === '1') === CFG.closed, v => CFG.closed = v === '1'),
  ];
  const T = $('sT'); T.value = CFG.temp; $('sTv').textContent = CFG.temp; T.oninput = () => { CFG.temp = +T.value; $('sTv').textContent = CFG.temp; };
  const P = { gear: { temp: 19, warm: 0, heat: false, gear: ['trawl', 'gillnet', 'troll'], quota: 0, closed: false }, web: { temp: 19, warm: 0, heat: false, gear: ['trawl'], quota: 0, closed: false },
    warm: { temp: 20, warm: 4, heat: true, gear: ['trawl', 'gillnet', 'troll'], quota: 0, closed: false }, rules: { temp: 19, warm: 0, heat: false, gear: ['trawl', 'gillnet', 'troll'], quota: 600, closed: true } };
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { Object.assign(CFG, JSON.parse(JSON.stringify(P[b.dataset.p]))); CFG.preset = b.dataset.p; T.value = CFG.temp; $('sTv').textContent = CFG.temp; syncs.forEach(f => f()); document.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x === b)); });
  if (CFG.preset) document.querySelector(`[data-p="${CFG.preset}"]`)?.classList.add('on');
  if (Q.has('temp') || Q.has('gear') || CFG.preset) $('teacher').open = true;
  $('bLink').onclick = () => { CFG.code = $('sCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || CFG.code; const l = classLink(); navigator.clipboard?.writeText(l).then(() => $('linkMsg').textContent = 'Copied! Share it with the class.', () => $('linkMsg').textContent = l); };
  $('bStart').onclick = () => {
    const code = $('sCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || CFG.code;
    if (code !== CFG.code) { CFG.code = code; location.href = classLink() + '&go=1'; return; }   // a new code builds a new sea
    startSeason(CFG.len);
  };
}

// ---------------- start
function startSeason(len) {
  S.len = len; S.running = true; $('start').hidden = true; $('hud').hidden = false;
  if (!CFG.gear.includes(S.gear)) S.gear = CFG.gear[0];
  closedMarks.visible = CFG.closed;
  document.querySelectorAll('[data-gear]').forEach(b => b.hidden = !CFG.gear.includes(b.dataset.gear));
  E.O = oxygen(temp()); const sn = snapshot(); E.s0 = { ...sn }; E.hist = [sn]; E.prev = [sn]; E.maxT = E.minT = sn.T;
  $('legend').innerHTML = legendHTML();
  banner('Welcome, captain', 'Bring back mackerel and mahi mahi. Sharks, angelfish and jellyfish are bycatch. Each day the sea answers what you do: watch the graph.' + (CFG.quota ? ' Quota: ' + kgFmt(CFG.quota) + '.' : '') + (CFG.closed ? ' The reefs (red and white buoys) are closed.' : ''));
  hud();
}
const clock = new THREE.Clock(); let hudT = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), now = clock.elapsedTime;
  if (S.running && !S.paused) {
    const sdt = dt * S.speedUp;
    const fw = updateBoat(sdt); updateGear(sdt, fw); updateGillnets(sdt); updateFish(sdt);
    S.t += sdt; if (S.t >= DAY) { S.t -= DAY; newDay(); }
    S.sampleT = (S.sampleT || 0) + sdt; if (S.sampleT > 3 && S.running) { S.sampleT = 0; record(); }
    hudT += dt; if (hudT > 0.25) { hudT = 0; hud(); }
    if (marker.visible && !B.target) marker.visible = false;
  } else if (!S.running) { B.heading += dt * 0.1; }
  drawWeeds(now);
  // camera follows the boat from above and behind
  const back = new THREE.Vector3(Math.sin(B.heading), 0, Math.cos(B.heading)).multiplyScalar(-10);
  const zoomOut = camera.aspect < 1 ? 1.7 : 1;
  const want = B.pos.clone().add(back.multiplyScalar((S.running ? 1 : 2) * zoomOut)).add(new THREE.Vector3(0, (S.running ? 22 : 24) * zoomOut, 0));
  camera.position.lerp(want, 1 - Math.exp(-dt * 2)); camera.lookAt(B.pos.x, -1, B.pos.z);
  renderer.render(scene, camera); requestAnimationFrame(frame);
}

$('bMain').onclick = mainAction; $('bHaul').onclick = haulNearest; $('bUnload').onclick = unload; $('bPause').onclick = togglePause; $('bResume').onclick = togglePause;
document.querySelectorAll('[data-gear]').forEach(b => b.onclick = () => switchGear(b.dataset.gear));
$('bWait').onclick = () => { if (!atDock()) return toast('You can only rest at the dock.'); S.t = DAY; toast('You rest at the dock for the night.'); };
$('bInfo').onclick = () => $('info').classList.toggle('open');
$('bSpeed').onclick = () => { S.speedUp = S.speedUp === 1 ? 2 : S.speedUp === 2 ? 4 : 1; $('bSpeed').textContent = '×' + S.speedUp; };
$('bEvents').onclick = () => $('evMenu').hidden = !$('evMenu').hidden; $('bEvClose').onclick = () => $('evMenu').hidden = true;
$('bHeat').onclick = () => { heatWave(); $('evMenu').hidden = true; }; $('bCold').onclick = () => { coldSnap(); $('evMenu').hidden = true; };
setupUI();

(async function boot() {
  for (const k of Object.keys(SPECIES)) MODELS[k] = SPECIES[k].file ? await loadModel(SPECIES[k].file).catch(() => null) : null;
  for (let i = 0; i < START.mackerel / 7; i++) spawnSchool(7);
  for (const k of ['mahi', 'shark', 'angel', 'jelly']) for (let i = 0; i < START[k]; i++) spawnFish(k);
  $('loading').hidden = true;
  if (CFG.go) startSeason(CFG.len); else $('start').hidden = false;
  requestAnimationFrame(frame);
})();
window.__tr = { E, CFG, ecoDay, temp, snapshot, record, buildQuiz, heatWave, count, keys, step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { const fw = updateBoat(dt); updateGear(dt, fw); updateGillnets(dt); updateFish(dt); } }, S, B, FISH, WEEDS, envHealth, score, startSeason, mainAction, setGillnet, haulNearest, unload, newDay, endSeason, switchGear };
