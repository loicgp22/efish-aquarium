// Fish Life (E-Fish In Sea): live as a fish, climb your biome's food chain to its apex predator.
// Levels are biomes. XP from playing unlocks the next species up the chain; you can play any species
// at your unlocked tier or lower. Three age modes change how hard and how deep it is.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { Environment } from './env.js';
import { MODES, HAND, TASKS, FOOD, GEAR, CONTINENTS, WORKSHEET } from './fishlife-data.js';
let BIOMES = [];

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const TOUCH = matchMedia('(pointer: coarse)').matches;
const SMALL = Math.min(innerWidth, innerHeight) < 700;

// ---------------- save
const SAVE_KEY = 'efishLife';
let save = { mode: null, prog: {}, permadeath: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (_) {}
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) {} };
function progOf(mode, bk) { const m = save.prog[mode] || (save.prog[mode] = {}); return m[bk] || (m[bk] = { xp: 0, tasks: {}, quiz: {}, dives: 0, apex: false }); }
function tierOf(mode, biome) {
  const p = progOf(mode, biome.key), need = MODES[mode].tierXP; let t = 1;
  for (let i = 1; i < biome.tiers.length; i++) { if (p.xp >= need * i && (mode !== 'bio' || p.tasks[i])) t = i + 1; else break; }
  return t;
}
const tierOfKey = (biome, key) => biome.tiers.findIndex(l => l.includes(key)) + 1;

// ---------------- renderer, scene, camera
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !SMALL, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, SMALL ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 260);
scene.add(new THREE.HemisphereLight(0xeaf8ff, 0x6a7a80, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 10, -2); scene.add(sun);
scene.add(camera);
const env = new Environment(scene);
const world = new THREE.Group(); scene.add(world);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------------- models (same loader as the aquarium)
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const modelCache = new Map();
function loadModel(file) {
  if (!file) return Promise.resolve(null);
  if (!modelCache.has(file)) modelCache.set(file, new Promise(res => fetch(`models/${file}.txt`).then(r => { if (!r.ok) throw 0; return r.text(); }).then(b64 => {
    const bin = atob(b64.trim()), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    loader.parse(u8.buffer, '', g => {
      g.scene.traverse(o => { if (o.isMesh) { const m = o.material; o.material = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.map ? 0xffffff : (m.color || 0xffffff) }); o.frustumCulled = false; } });
      const box = new THREE.Box3().setFromObject(g.scene); const s = box.getSize(new THREE.Vector3());
      res({ scene: g.scene, clips: g.animations, size: s, center: box.getCenter(new THREE.Vector3()) });
    }, () => res(null));
  }).catch(() => res(null))));
  return modelCache.get(file);
}
const FLAT = /flounder|plaice|sole|turbot|halibut/i;
function instance(model, displayLen, flat) {
  const holder = new THREE.Group(), bank = new THREE.Group(), pivot = new THREE.Group();
  holder.add(bank); bank.add(pivot);
  const inner = SkeletonUtils.clone(model.scene);
  const longest = Math.max(model.size.x, model.size.y, model.size.z) || 1, k = displayLen / longest;
  inner.scale.setScalar(k); inner.position.copy(model.center).multiplyScalar(-k); pivot.add(inner);
  if (flat) pivot.rotation.z = Math.PI / 2;
  let mixer = null;
  if (model.clips.length) { mixer = new THREE.AnimationMixer(inner); const a = mixer.clipAction(model.clips[0]); a.time = Math.random(); a.play(); }
  return { holder, bank, mixer };
}
const displayLength = m => { const t = clamp((Math.log(Math.max(m, 0.03)) - Math.log(0.03)) / (Math.log(12) - Math.log(0.03)), 0, 1); return 0.5 + t * (3.0 - 0.5); };

let SPECIES = {};
const spName = k => (SPECIES[k] && SPECIES[k].name) || k;

// ---------------- game state
const G = {
  mode: null, biome: null, key: null, running: false, paused: false,
  agents: [], schools: [], food: [], gold: [], gear: [], player: null, R: 28,
  t: 0, dive: null, phase: 'calm', phaseAt: [], pop: {}, fleet: { target: 0, bycatch: 0, by: {} },
};
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), look = new THREE.Vector3(), Q0 = new THREE.Quaternion(), M0 = new THREE.Matrix4(), ORIGIN = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

function vRange(x, z, len) { const lo = env.heightAt(x, z) + 0.2 + len * 0.18, hi = env.t.surfaceY - 0.35 - len * 0.15; return [lo, Math.max(lo + 0.3, hi)]; }
const RX = 7; // half-width of a river channel
function randPoint(zone, len, rMin = 0, rMax = G.R * 0.92) {
  let p;
  if (G.river) { const sg = Math.random() < 0.5 ? -1 : 1; p = new THREE.Vector3(rand(-RX, RX), 0, sg * rand(Math.min(rMin, rMax * 0.9), rMax)); }
  else { const a = rand(0, 6.28), r = Math.sqrt(rand((rMin / rMax) ** 2, 1)) * rMax; p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); }
  const [lo, hi] = vRange(p.x, p.z, len); p.y = lo + (hi - lo) * rand(zone[0], zone[1]); return p;
}
const ZONE = { school: [0.25, 0.85], dart: [0.05, 0.45], ambush: [0.05, 0.4], cruise: [0.2, 0.8], bottom: [0, 0.05], patrol: [0.15, 0.7] };
// a few scenery builds can produce a stray bad vertex; clean it so culling and lighting stay correct
function sanitizeEnv() { env.group.traverse(o => { const a = o.geometry?.attributes?.position?.array; if (!a) return; let bad = false; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { a[i] = 0; bad = true; } if (bad) { o.geometry.attributes.position.needsUpdate = true; o.geometry.computeBoundingSphere(); } }); }
function buildEnv(biome, detail) { env.build(biome.region, detail, { visibility: 70, fogVis: biome.fog || undefined }); env.setNight(0); sanitizeEnv(); }
// keep a point inside the play area; returns true if it had to be moved
function clampXZ(p, k = 1) {
  if (G.river) { let moved = false; if (Math.abs(p.x) > RX * k) { p.x = Math.sign(p.x) * RX * k; moved = true; } if (Math.abs(p.z) > G.R * k) { p.z = Math.sign(p.z) * G.R * k; moved = true; } return moved; }
  const r = Math.hypot(p.x, p.z); if (r > G.R * k) { p.x *= G.R * k / r; p.z *= G.R * k / r; return true; } return false;
}
function covers() { const A = env.anchors || {}; return [...(A.reef || []), ...(A.grass || []), ...(A.rocks || []), ...(A.kelp || []), ...(A.trunks || [])]; }
let COVER = [];
function nearCover(p, r = 1.8) {
  for (const c of COVER) { const dx = c.x - p.x, dz = c.z - p.z; if (dx * dx + dz * dz < r * r && p.y < env.heightAt(p.x, p.z) + 2.6) return true; }
  return false;
}

// ---------------- agents (fish other than you)
function gp(key) { return G.biome.sp[key]; }
function canEat(eater, preyKey) { const g = gp(eater); return !!g && g.eats.includes(preyKey); }
function spawnAgent(key, model, p, school) {
  const s = SPECIES[key], g = gp(key), len = displayLength(s.lengthMeters || 0.3), flat = FLAT.test(s.name);
  const { holder, bank, mixer } = instance(model, len, flat);
  holder.position.copy(p); world.add(holder);
  const base = clamp(len * 1.1, 0.9, 3.0) * g.speed;
  const a = { key, s, g, len, flat, holder, bank, mixer, roll: 0, vel: new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(base * 0.5),
    goal: p.clone(), timer: rand(0, 3), base, state: 'wander', target: null, chase: 0, alive: true, back: 0, school, off: null, tier: tierOfKey(G.biome, key), hunger: rand(10, 40), lost: 0 };
  if (school && school.player) { const sd = Math.random() < 0.5 ? -1 : 1; a.off = new THREE.Vector3(sd * len * rand(1.1, 2.8), len * rand(-0.7, 0.7), len * rand(-0.2, 2.6)); school.members.push(a); } // beside and ahead of you, never between you and the camera
  else if (school) { a.off = new THREE.Vector3().randomDirection().multiplyScalar(school.spread * Math.cbrt(Math.random())); a.off.y *= 0.5; school.members.push(a); }
  G.agents.push(a); return a;
}
function makeSchool(key, n, center, len, isPlayers) {
  const sc = { key, center: center.clone(), goal: center.clone(), vel: new THREE.Vector3(), spread: len * 0.9 * Math.cbrt(n), timer: 0, members: [], player: !!isPlayers, flee: null };
  G.schools.push(sc); return sc;
}
function hideAgent(a, why) {
  a.alive = false; a.holder.visible = false; a.state = 'wander'; a.target = null;
  a.back = G.t + (G.phase === 'recovery' ? rand(6, 12) : rand(14, 26)) * (G.mode === 'bio' ? clamp(100 / Math.max(G.pop[a.key] || 100, 15), 0.7, 4) : 1);
  if (G.mode === 'bio' && why) G.pop[a.key] = clamp((G.pop[a.key] ?? 100) - (why === 'fleet' ? 2.5 : 1.5), 0, 160);
}
function reviveAgent(a) {
  if (G.mode === 'bio' && (G.pop[a.key] ?? 100) < 5) { a.back = G.t + 20; return; } // too few left to come back
  const p = randPoint(ZONE[a.g.style], a.len, G.R * 0.75, G.R * 0.95); // swims in from the edge
  if (a.school) { p.copy(a.school.center).add(a.off); }
  a.holder.position.copy(p); a.alive = true; a.holder.visible = true; a.goal.copy(randPoint(ZONE[a.g.style], a.len));
}

// ---------------- food bits (plankton, algae, worms)
const foodGeo = new THREE.IcosahedronGeometry(1, 0);
function buildFood(kinds) {
  for (const f of G.food) world.remove(f.mesh);
  G.food = [];
  for (const kind of kinds) {
    const F = FOOD[kind], n = kind === 'plankton' ? 220 : 90;
    const mesh = new THREE.InstancedMesh(foodGeo, new THREE.MeshBasicMaterial({ color: F.color }), n);
    mesh.frustumCulled = false; world.add(mesh);
    const items = [];
    const clouds = Array.from({ length: 9 }, () => randPoint([0.3, 0.85], 0.1));
    for (let i = 0; i < n; i++) items.push({ p: new THREE.Vector3(), alive: true, back: 0, ph: rand(0, 6.28), cloud: pick(clouds) });
    const f = { kind, F, mesh, items, clouds }; G.food.push(f);
    for (const it of items) placeFood(f, it);
  }
}
function placeFood(f, it) {
  if (f.kind === 'plankton') { it.p.copy(it.cloud).add(tmp.randomDirection().multiplyScalar(rand(0.3, 3.2))); it.p.y = clamp(it.p.y, env.heightAt(it.p.x, it.p.z) + 0.4, env.t.surfaceY - 0.3); }
  else {
    let p = null;
    if (f.kind === 'algae' && COVER.length && Math.random() < 0.8) { const c = pick(COVER); p = new THREE.Vector3(c.x + rand(-1.2, 1.2), 0, c.z + rand(-1.2, 1.2)); }
    else p = randPoint([0, 0], 0.1, 0, G.R * 0.9);
    p.y = env.heightAt(p.x, p.z) + 0.12; it.p.copy(p);
  }
}
const D0 = new THREE.Object3D();
function updateFood(dt) {
  for (const f of G.food) {
    let i = 0;
    for (const it of f.items) {
      if (!it.alive && G.t > it.back) { it.alive = true; placeFood(f, it); }
      const s = it.alive ? f.F.size * (1 + 0.25 * Math.sin(G.t * 3 + it.ph)) : 0;
      D0.position.copy(it.p); if (f.kind === 'plankton') D0.position.y += Math.sin(G.t * 0.8 + it.ph) * 0.15;
      D0.scale.setScalar(s); D0.rotation.set(it.ph, G.t + it.ph, 0); D0.updateMatrix(); f.mesh.setMatrixAt(i++, D0.matrix);
    }
    f.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------- fishing gear
function netTexture(color = 'rgba(235,240,235,0.75)') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.strokeStyle = color; x.lineWidth = 2; for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const floatMat = new THREE.MeshLambertMaterial({ color: 0xff7a2e, emissive: 0x552200 });
const ropeMat = new THREE.MeshBasicMaterial({ color: 0x2a2a22 });
function addGillnet(bright) {
  const w = rand(9, 14), h = rand(2.5, 4), a = rand(0, Math.PI), c = randPoint([0.15, 0.6], h, 4, G.R * 0.8);
  const tex = netTexture(bright ? 'rgba(255,230,120,0.95)' : 'rgba(230,236,230,0.55)'); tex.repeat.set(w * 2, h * 2);
  const g = new THREE.Group(); g.position.copy(c); g.rotation.y = a;
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
  for (let i = 0; i <= 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(bright ? 0.22 : 0.14, 8, 6), floatMat); f.position.set(-w / 2 + w * i / 6, h / 2, 0); g.add(f); }
  world.add(g);
  const n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), along = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  const gear = { type: 'gillnet', obj: g, c, n, along, w, h, bright, caught: 0 };
  gear.hit = (p, r) => { tmp.copy(p).sub(c); return Math.abs(tmp.dot(n)) < r * 0.6 + 0.1 && Math.abs(tmp.dot(along)) < w / 2 && Math.abs(tmp.y) < h / 2; };
  G.gear.push(gear); return gear;
}
function addTrawl() {
  const R0 = 3.2, L = 9, a = rand(0, 6.28), dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
  const start = dir.clone().multiplyScalar(-G.R * 1.1); const tex = netTexture('rgba(220,226,214,0.7)'); tex.repeat.set(10, 6);
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, R0, L, 16, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  cone.rotation.x = -Math.PI / 2; cone.position.z = -L / 2; g.add(cone); // wide mouth at z=0, bag trails behind (−z)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.08, 6, 24), floatMat); g.add(ring);
  const ropeGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 4); ropeGeo.translate(0, 0.5, 0);
  const rope = new THREE.Mesh(ropeGeo, ropeMat); g.add(rope);
  const boat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 6), new THREE.MeshLambertMaterial({ color: 0x2b3640 })); world.add(boat);
  world.add(g);
  const gear = { type: 'trawl', obj: g, boat, rope, dir, pos: start.clone(), R0, L, speed: G.mode === 'bio' ? 2.3 : 1.9, near: false, nearT: 0, caught: 0 };
  gear.hit = (p, r) => { tmp.copy(p).sub(gear.mouth); const along = tmp.dot(dir); if (along > 0.4 || along < -L) return false; const rad = R0 * (1 + along / L) + 0.2; tmp.addScaledVector(dir, -along); return tmp.length() < rad; };
  g.position.set(start.x, env.heightAt(start.x, start.z) + R0 + 0.2, start.z); gear.mouth = g.position;
  G.gear.push(gear); return gear;
}
function addLine() {
  const p = randPoint([0.3, 0.6], 0.5, 3, G.R * 0.8), top = env.t.surfaceY;
  const g = new THREE.Group(); world.add(g);
  const len = top - (env.heightAt(p.x, p.z) + 1);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), ropeMat); line.position.set(p.x, top - len / 2, p.z); g.add(line);
  const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), floatMat); buoy.position.set(p.x, top, p.z); g.add(buoy);
  const hooks = [];
  for (let i = 0; i < 3; i++) {
    const y = top - len * (0.3 + i * 0.28); const h = new THREE.Group(); h.position.set(p.x + 0.25, y, p.z);
    const bait = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe86a6a, emissive: 0x401010 }));
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 4, 10, Math.PI * 1.4), new THREE.MeshBasicMaterial({ color: 0xd8dde0 })); hook.position.y = -0.1;
    h.add(bait, hook); g.add(h); hooks.push(h);
  }
  const gear = { type: 'line', obj: g, hooks, caught: 0 };
  gear.hit = (p, r) => hooks.some(h => h.visible && h.position.distanceTo(p) < r * 0.5 + 0.18);
  G.gear.push(gear); return gear;
}
function clearGear() { for (const g of G.gear) { world.remove(g.obj); if (g.boat) world.remove(g.boat); } G.gear = []; }
function setPhase(ph) {
  if (G.phase === ph) return; G.phase = ph; const M = MODES[G.mode];
  if (ph === 'fishing') {
    const kinds = G.biome.gear;
    if (M.fishing === 'boats') { if (kinds.includes('trawl')) addTrawl(); addGillnet(false); if (kinds.includes('line')) addLine(); }
    else { for (const k of kinds) { if (k === 'trawl') addTrawl(); if (k === 'gillnet') addGillnet(false); if (k === 'line') { addLine(); addLine(); } } }
    banner('Fishing boats are here', 'Nets and lines are in the water. Prey is getting scarce and hunters are hungrier. ' + G.biome.gear.map(k => GEAR[k].name).join(', ') + '.', 'warn');
  } else if (ph === 'recovery') {
    clearGear();
    banner('The boats have left', 'Fishing has stopped. Prey is coming back, and so are the predators that eat it.', 'ok');
  }
}

// ---------------- FX: particle bursts, sounds, camera kick, aim marker, sprint bubbles
const FX = (() => {
  const N = 600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; scene.add(pts); let next = 0;
  const C = new THREE.Color();
  function burst(at, color, n = 14, speed = 2.2, up = 0.6) {
    C.set(color);
    for (let i = 0; i < n; i++) {
      const k = next; next = (next + 1) % N;
      pos[k * 3] = at.x; pos[k * 3 + 1] = at.y; pos[k * 3 + 2] = at.z;
      tmp3.randomDirection().multiplyScalar(speed * rand(0.4, 1)); vel[k * 3] = tmp3.x; vel[k * 3 + 1] = tmp3.y + up; vel[k * 3 + 2] = tmp3.z;
      col[k * 3] = C.r; col[k * 3 + 1] = C.g; col[k * 3 + 2] = C.b; life[k] = rand(0.5, 0.9);
    }
  }
  function update(dt) {
    for (let k = 0; k < N; k++) {
      if (life[k] <= 0) { pos[k * 3 + 1] = -999; continue; }
      life[k] -= dt; const f = Math.exp(-dt * 3);
      vel[k * 3] *= f; vel[k * 3 + 1] = vel[k * 3 + 1] * f + dt * 0.4; vel[k * 3 + 2] *= f;   // bubbles drift up
      pos[k * 3] += vel[k * 3] * dt; pos[k * 3 + 1] += vel[k * 3 + 1] * dt; pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
      const a = Math.max(0, life[k]); col[k * 3] *= 0.985; col[k * 3 + 1] *= 0.985; col[k * 3 + 2] *= 0.985; if (a <= 0) pos[k * 3 + 1] = -999;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  }
  // sound, made in code (no files)
  let ac = null, muted = false;
  try { muted = localStorage.getItem('efishLifeMute') === '1'; } catch (_) {}
  function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (_) {}
  }
  const sfx = {
    bite: c => tone(380 * Math.pow(1.122, c), 760 * Math.pow(1.122, c), 0.09, 'triangle', 0.1),   // pitch climbs with the combo
    gulp: () => { tone(220, 90, 0.18, 'sine', 0.18); tone(520, 260, 0.12, 'triangle', 0.08, 0.04); },
    gold: () => { [880, 1175, 1568].forEach((f, i) => tone(f, f * 1.01, 0.18, 'sine', 0.1, i * 0.07)); },
    goal: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.11, i * 0.09)); },
    unlock: () => { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.26, 'triangle', 0.12, i * 0.1)); },
    escape: () => tone(300, 900, 0.25, 'sine', 0.09),
    danger: () => { tone(110, 90, 0.12, 'sine', 0.16); tone(110, 90, 0.12, 'sine', 0.16, 0.18); },
    hurt: () => tone(200, 60, 0.4, 'sawtooth', 0.12),
  };
  const toggleMute = () => { muted = !muted; try { localStorage.setItem('efishLifeMute', muted ? '1' : '0'); } catch (_) {} return muted; };
  // camera kick: a quick zoom-in punch on bites
  let kick = 0;
  const punch = k => { kick = Math.min(1, kick + k); };
  function camFX(dt) { kick = Math.max(0, kick - dt * 3); camera.fov = 62 - kick * 5; camera.updateProjectionMatrix(); }
  // a ring that sits on whatever the aim help is steering you toward
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthTest: false }));
  ring.renderOrder = 5; scene.add(ring); ring.visible = false;
  function aimMarker(p) {
    if (!p || !p.aim || !G.running) { ring.visible = false; return; }
    ring.visible = true; ring.position.copy(p.aim); ring.lookAt(camera.position); const s = 1 + 0.15 * Math.sin(G.t * 8); ring.scale.setScalar(s);
  }
  return { burst, update, sfx, toggleMute, isMuted: () => muted, punch, camFX, aimMarker, hideRing: () => { ring.visible = false; } };
})();
// floating text at a point in the world (falls back to the centre column)
function floatAt(s, at, cls = '') {
  const e = document.createElement('div'); e.className = 'float ' + cls; e.textContent = s;
  if (at) { tmp3.copy(at).project(camera); if (tmp3.z < 1) { e.style.position = 'fixed'; e.style.left = ((tmp3.x + 1) / 2 * innerWidth) + 'px'; e.style.top = ((1 - tmp3.y) / 2 * innerHeight - 30) + 'px'; } }
  $('floats').appendChild(e); setTimeout(() => e.remove(), 1400);
}

// ---------------- golden bites: rare glowing food worth 6x
const goldGeo = new THREE.IcosahedronGeometry(0.24, 1), goldMat = new THREE.MeshBasicMaterial({ color: 0xffd23a });
const haloMat = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,220,90,0.9)'); g.addColorStop(1, 'rgba(255,220,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); })();
function buildGold() {
  for (const g of G.gold || []) world.remove(g.mesh);
  G.gold = [];
  const n = G.mode === 'young' ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(goldGeo, goldMat); world.add(m);
    const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(1.3); m.add(halo);
    const g = { mesh: m, alive: true, back: 0, ph: rand(0, 6) }; placeGold(g); G.gold.push(g);
  }
}
function placeGold(g) {
  const p = G.player, z = ZONE[p.g.style] || [0.2, 0.8];
  const pt = randPoint(z, 0.2, 3, G.R * 0.8); if (p.g.style === 'bottom') pt.y = env.heightAt(pt.x, pt.z) + 0.35;
  g.mesh.position.copy(pt); g.mesh.visible = true; g.alive = true;
}
function updateGold(dt) {
  for (const g of G.gold) {
    if (!g.alive) { if (G.t > g.back) { placeGold(g); FX.burst(g.mesh.position, 0xffd23a, 10, 1.2); } continue; }
    g.mesh.rotation.y += dt * 2; g.mesh.scale.setScalar(1 + 0.25 * Math.sin(G.t * 5 + g.ph));
  }
}
// nearest thing the player can eat, in a cone in front of it
const tmp3 = new THREE.Vector3();
function aimTarget(p) {
  const dir = playerDir(p, new THREE.Vector3()), range = 3.5 + p.len * 3;
  let best = null, bs = 1e9;
  const consider = q => { const v = tmp3.copy(q).sub(p.pos), dd = v.length(); if (dd > range || dd < 0.05) return; const c = v.dot(dir) / dd; if (c < 0.6) return; const sc = dd * (1.6 - c); if (sc < bs) { bs = sc; best = q; } };
  for (const f of G.food) if (p.g.eats.includes(f.kind)) for (const it of f.items) if (it.alive) consider(it.p);
  for (const g of G.gold) if (g.alive) consider(g.mesh.position);
  for (const a of G.agents) if (a.alive && p.g.eats.includes(a.key)) consider(a.holder.position);
  return best ? best.clone() : null;
}

// ---------------- the player
const input = { x: 0, y: 0, sprint: false, slow: false, keys: new Set() };
function makePlayer(key, model) {
  const s = SPECIES[key], g = gp(key), len = displayLength(s.lengthMeters || 0.3), flat = FLAT.test(s.name);
  const { holder, bank, mixer } = instance(model, len, flat); world.add(holder);
  const cruise = clamp(len * 1.1, 0.9, 3.0) * g.speed;
  const p = { key, s, g, len, holder, bank, mixer, flat, pos: new THREE.Vector3(), yaw: rand(0, 6.28), pitch: 0, speed: cruise, cruise, roll: 0, tier: tierOfKey(G.biome, key),
    hunger: 100, stamina: 100, air: g.air ? 100 : null, still: 0, strikeUntil: 0, alive: true, shield: 4, hunted: null };
  const start = randPoint(ZONE[g.style], len, 0, G.R * 0.4); if (g.style === 'bottom') start.y = env.heightAt(start.x, start.z) + 0.25;
  p.pos.copy(start); holder.position.copy(start);
  return p;
}
function playerDir(p, out = tmp) { return out.set(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch)); }
function updatePlayer(dt) {
  const p = G.player, M = MODES[G.mode], d = G.dive; if (!p.alive) return;
  // input: keyboard + stick
  let ix = input.x, iy = input.y; const K = input.keys;
  if (K.has('a') || K.has('arrowleft')) ix -= 1; if (K.has('d') || K.has('arrowright')) ix += 1;
  if (K.has('w') || K.has('arrowup')) iy += 1; if (K.has('s') || K.has('arrowdown')) iy -= 1;
  const sprint = input.sprint || K.has('shift') || K.has(' '), slow = input.slow || K.has('x') || K.has('control');
  ix = clamp(ix, -1, 1); iy = clamp(iy, -1, 1);
  // small dead zone and a softer middle, so small stick moves give small turns
  const curve = v => { const a = Math.abs(v); return a < 0.1 ? 0 : Math.sign(v) * Math.pow((a - 0.1) / 0.9, 1.4); };
  ix = curve(ix); iy = curve(iy);
  const steering = input.held || Math.abs(input.x) > 0.02 || Math.abs(input.y) > 0.02 || ['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].some(k => K.has(k));
  if (steering || p.lastSteer === undefined) p.lastSteer = G.t;
  const hold = G.mode === 'young' ? 1.5 : 0.7, engaged = clamp(1 - (G.t - p.lastSteer - hold), 0, 1);   // stays on a moment after you let go, then fades over a second
  const turn = (p.g.style === 'patrol' ? 2.1 : p.g.style === 'cruise' ? 2.4 : 3.0);
  p.yaw -= ix * turn * dt;
  p.pitch = THREE.MathUtils.lerp(p.pitch, iy * 0.95, 1 - Math.exp(-dt * 5));
  // aim help: gently steer toward the nearest thing you can eat in front of you
  const aim = aimTarget(p);
  if (aim && Math.abs(ix) < 0.7 && engaged > 0) {
    const to = tmp3.copy(aim).sub(p.pos), dist = to.length();
    let dyaw = Math.atan2(to.x, to.z) - p.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const k = M.assist * (1 - Math.abs(ix)) * engaged;
    p.yaw += clamp(dyaw, -1, 1) * k * 3.2 * dt;
    if (Math.abs(iy) < 0.5) p.pitch = THREE.MathUtils.lerp(p.pitch, clamp(Math.asin(clamp(to.y / Math.max(dist, 0.01), -1, 1)), -0.9, 0.9), 1 - Math.exp(-dt * 3 * k));
  }
  p.aim = aim;
  if (p.g.style === 'bottom' && slow) p.pitch = Math.min(p.pitch, 0);
  // speed: cruise; sprint uses stamina; "still" lets you hover and hide (needs a swim bladder: mackerel can't stop)
  const canStop = p.key !== 'AtlanticMackerel' && p.g.style !== 'cruise';
  let target = p.cruise;
  if (slow) target = canStop ? 0.06 : p.cruise * 0.6;
  const canSprint = !M.stamina || p.stamina > 4;
  if (sprint && canSprint) target = p.cruise * 2.1;
  else if (!slow) target *= 1 - 0.4 * Math.abs(ix);   // ease off while turning hard, for a tighter turn
  p.speed = THREE.MathUtils.lerp(p.speed, target, 1 - Math.exp(-dt * (target > p.speed ? 3 : 4)));
  if (M.stamina) p.stamina = clamp(p.stamina + (sprint && canSprint ? -26 : 15) * dt, 0, 100);
  // ambush: being still for 2 s arms a strike for 1.5 s after you move
  if (p.speed < p.cruise * 0.25) { p.still += dt; } else { if (p.still > 2) p.strikeUntil = G.t + 1.5; p.still = 0; }
  // move
  const dir = playerDir(p, tmp2).clone();
  p.pos.addScaledVector(dir, p.speed * dt);
  // stay in the world: soft wall, floor and surface
  if (clampXZ(p.pos)) { const toC = G.river ? Math.atan2(-p.pos.x * 0.3, -p.pos.z) : Math.atan2(-p.pos.x, -p.pos.z); let dy = toC - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += clamp(dy, -1.5 * dt, 1.5 * dt); }
  const [lo, hi] = vRange(p.pos.x, p.pos.z, p.len);
  const floor = p.g.style === 'bottom' ? env.heightAt(p.pos.x, p.pos.z) + 0.2 : lo;
  if (p.pos.y < floor) { p.pos.y = floor; p.pitch = Math.max(p.pitch, 0); }
  if (p.pos.y > hi) { p.pos.y = hi; p.pitch = Math.min(p.pitch, 0); }
  p.holder.position.copy(p.pos);
  look.copy(dir); if (p.flat) look.y = 0;
  if (look.lengthSq() > 1e-6) { Q0.setFromRotationMatrix(M0.lookAt(ORIGIN, look.multiplyScalar(-1), UP)); p.holder.quaternion.slerp(Q0, 1 - Math.exp(-dt * 8)); }
  if (!p.flat) { p.roll = THREE.MathUtils.lerp(p.roll, clamp(ix * 0.5, -0.5, 0.5), 1 - Math.exp(-dt * 4)); p.bank.rotation.z = p.roll; }
  if (p.mixer) p.mixer.update(dt * clamp(0.5 + p.speed / p.cruise, 0.3, 3));
  // hidden in cover?
  p.hidden = nearCover(p.pos) || (p.g.style === 'bottom' && p.pos.y < env.heightAt(p.pos.x, p.pos.z) + 0.5 && p.speed < p.cruise * 0.4);
  // hunger
  if (M.hunger) { p.hunger -= dt * 100 / (70 + p.tier * 20); if (p.hunger <= 0) return endDive('starved'); }
  // air-breathers (seals, dolphins, turtles, crocodiles, arapaima...) must come up to breathe
  if (p.g.air) {
    if (p.pos.y >= hi - 0.4) p.air = Math.min(100, p.air + 70 * dt);
    else p.air -= dt * 100 / (G.mode === 'young' ? 100 : 55 + p.tier * 10);
    if (p.air < 25 && !p.airWarned) { p.airWarned = true; toast('Low on air! Swim up to the surface to breathe.'); }
    if (p.air > 60) p.airWarned = false;
    if (p.air <= 0) { if (G.mode === 'young') { p.air = 35; p.pitch = 0.8; p.pos.y = Math.min(hi, p.pos.y + 1.5); toast('You need air! Animals like you breathe at the surface.'); } else return endDive('air'); }
  }
  // school time (staying close to your school-mates)
  if (p.g.style === 'school') { const sc = G.schools.find(s => s.player); if (sc && sc.members.some(m => m.alive && m.holder.position.distanceTo(p.pos) < 4)) d.schoolTime += dt; }
  eatStuff(p, dir);
  if (p.shield > 0) p.shield -= dt;
  // gear
  for (const g of G.gear) {
    if (g.type === 'line') { for (const h of g.hooks) if (h.visible && h.position.distanceTo(p.pos.clone().addScaledVector(dir, p.len * 0.45)) < p.len * 0.25 + 0.2) { if (G.mode === 'young') { h.visible = false; bump('That food had a hook in it! Fishers use bait to catch fish.'); } else return endDive('hooked', g); } continue; }
    if (g.hit(p.pos, p.len)) {
      if (G.mode === 'young' || p.shield > 0) { bumpFrom(g); continue; }
      return endDive(g.type === 'trawl' ? 'trawled' : 'netted', g);
    }
    if (g.type === 'trawl') { // dodge check
      const dd = p.pos.distanceTo(g.mouth); if (dd < 5) { g.near = true; g.nearT = G.t; } else if (g.near && dd > 9 && G.t - g.nearT < 8) { g.near = false; d.trawlDodges++; gainXP(M.escape, 'Escaped the trawl!'); }
    }
  }
}
function bump(msg) { toast(msg); G.player.shield = 1.5; }
function bumpFrom(g) {
  const p = G.player; if (p.shield > 0) return;
  if (g.type === 'gillnet') { const side = Math.sign(tmp.copy(p.pos).sub(g.c).dot(g.n)) || 1; p.pos.addScaledVector(g.n, side * 1.2); p.yaw += Math.PI; }
  else { p.pos.addScaledVector(g.dir, 3); p.pos.y += 1; }
  bump(g.type === 'gillnet' ? 'Careful, a net! Fish that swim into it get stuck by the gills.' : 'Whoa, a trawl net! Swim away from the bag.');
}
// combo: eat again within 3 seconds to build it up (x1 to x5)
function comboXP(n) {
  const d = G.dive; d.combo = G.t - d.lastBite < 3 ? Math.min(5, d.combo + 1) : 1; d.lastBite = G.t;
  if (d.combo > d.bestCombo) d.bestCombo = d.combo;
  return n * (1 + 0.25 * (d.combo - 1));
}
const comboTag = () => G.dive.combo > 1 ? ' x' + G.dive.combo : '';
function eatStuff(p, dir) {
  const M = MODES[G.mode], d = G.dive, mouth = tmp.copy(p.pos).addScaledVector(dir, p.len * 0.45), reach = p.len * 0.5 + 0.55 + M.reach;
  for (const f of G.food) {
    if (!p.g.eats.includes(f.kind)) continue;
    for (const it of f.items) {
      if (!it.alive) continue;
      if (it.p.distanceTo(mouth) < reach) {
        it.alive = false; it.back = G.t + rand(14, 24); d.food++; p.hunger = Math.min(100, p.hunger + 6 + 15 / p.tier);
        const x = comboXP(M.food); FX.burst(it.p, f.F.color, 8 + d.combo * 2, 1.4); FX.sfx.bite(d.combo); FX.punch(0.15 + d.combo * 0.05);
        gainXP(x, d.combo > 1 ? 'Combo' + comboTag() : '', it.p);
      }
    }
  }
  for (const gb of G.gold) {
    if (!gb.alive || gb.mesh.position.distanceTo(mouth) > reach + 0.3) continue;
    gb.alive = false; gb.mesh.visible = false; gb.back = G.t + rand(16, 26); d.gold++; p.hunger = Math.min(100, p.hunger + 20);
    FX.burst(gb.mesh.position, 0xffd23a, 36, 3); FX.sfx.gold(); FX.punch(0.6);
    gainXP(comboXP(M.food * 6), 'Golden bite!' + comboTag(), gb.mesh.position, 'gold');
  }
  for (const a of G.agents) {
    if (!a.alive || !p.g.eats.includes(a.key)) continue;
    if (a.holder.position.distanceTo(mouth) < p.len * 0.45 + a.len * 0.45 + M.reach) {
      const ambush = G.t < p.strikeUntil;
      const at = a.holder.position.clone();
      hideAgent(a, 'player'); d.fishEaten++; if (ambush) d.ambushes++;
      FX.burst(at, 0xffffff, 26, 2.6); FX.burst(at, 0xff8a5a, 12, 1.6); FX.sfx.gulp(); FX.punch(0.7);
      p.hunger = Math.min(100, p.hunger + 35);
      gainXP(comboXP((8 + 4 * a.tier) * M.fishXP * (ambush ? 1.5 : 1)), (ambush ? 'Ambush! ' : '') + spName(a.key) + comboTag(), at, 'big');
      if (a.school) a.school.flee = { from: p.pos.clone(), until: G.t + 2 };
    }
  }
}

// ---------------- agent AI
function updateAgents(dt) {
  const p = G.player, M = MODES[G.mode];
  const fishingBoost = G.phase === 'fishing' ? 1.3 : G.phase === 'recovery' ? 1.1 : 1;
  // schools
  for (const sc of G.schools) {
    if (sc.player && p.alive) { sc.center.lerp(p.pos, 1 - Math.exp(-dt * 1.5)); continue; }
    sc.timer -= dt; const len = sc.members[0] ? sc.members[0].len : 1;
    if (sc.timer <= 0 || sc.center.distanceTo(sc.goal) < 2) { sc.goal.copy(randPoint(ZONE.school, len + sc.spread, 0, G.R * 0.8)); sc.timer = rand(8, 16); }
    tmp.copy(sc.goal).sub(sc.center).normalize();
    if (sc.flee && G.t < sc.flee.until) tmp.copy(sc.center).sub(sc.flee.from).normalize().multiplyScalar(2.2);
    const spd = sc.members[0] ? sc.members[0].base * 0.7 : 1;
    sc.vel.lerp(tmp.multiplyScalar(spd), 1 - Math.exp(-dt * 1.2)); sc.center.addScaledVector(sc.vel, dt);
    const [lo, hi] = vRange(sc.center.x, sc.center.z, len + sc.spread * 0.5); sc.center.y = clamp(sc.center.y, lo, hi);
  }
  for (const a of G.agents) {
    if (!a.alive) { if (G.t > a.back) reviveAgent(a); continue; }
    const pos = a.holder.position; let desired = null, mult = 1;
    const threat = p.alive && canEat(a.key, p.key);
    const preyOfPlayer = p.alive && p.g.eats.includes(a.key);
    if (threat) {
      const dist = pos.distanceTo(p.pos);
      let sense = (2 + a.len * 2.5) * M.threatSense * fishingBoost;
      if (p.hidden) sense *= 0.3; if (p.speed > p.cruise * 1.5) sense *= 1.25; if (p.shield > 0) sense = 0;
      if (a.state === 'hunt' && a.target === 'player') {
        a.chase += dt;
        if (dist > sense * 1.7 || (p.hidden && dist > 3) || a.chase > 9) { a.state = 'wander'; a.target = null; a.lost = G.t + 6; if (a.chase > 2 && !G.dive.chasedBy.has(a)) { G.dive.chasedBy.add(a); G.dive.escapes++; FX.sfx.escape(); gainXP(M.escape, 'Escaped the ' + spName(a.key) + '!', p.pos); } a.chase = 0; }
        else { desired = tmp.copy(p.pos).sub(pos).normalize(); mult = (a.chase < 2.5 ? 1.5 : 1.0) * M.threatSpeed * (G.mode === 'young' ? 1 : fishingBoost > 1.2 ? 1.08 : 1); /* a burst, then they tire */ if (dist < a.len * 0.45 + p.len * 0.35) return playerCaught(a); }
      } else if (dist < sense && G.t > a.lost && a.state !== 'hunt') {
        // safety in numbers: a hunter attacking a school often locks on to one of your school-mates instead
        const sc = p.g.style === 'school' && G.schools.find(x => x.player);
        const mates = sc ? sc.members.filter(m => m.alive && m.holder.position.distanceTo(p.pos) < 4) : [];
        if (mates.length >= 3 && Math.random() < 0.7) { a.state = 'hunt'; a.target = pick(mates); a.chase = 0; sc.flee = { from: pos.clone(), until: G.t + 2 }; }
        else { a.state = 'hunt'; a.target = 'player'; a.chase = 0; G.dive.chasedBy.delete(a); }
      }
    }
    if (!desired && preyOfPlayer && !a.school) {
      const dist = pos.distanceTo(p.pos), seeR = (G.mode === 'young' ? 3 : 6) * (G.t < p.strikeUntil || p.speed < p.cruise * 0.3 ? 0.35 : 1);
      if (dist < seeR) { desired = tmp.copy(pos).sub(p.pos).normalize(); mult = G.mode === 'young' ? 1.1 : 1.6; }
    }
    if (!desired && preyOfPlayer && a.school && pos.distanceTo(p.pos) < (G.mode === 'young' ? 2.5 : 5) && G.t > (a.school.flee?.until || 0) - 0.1) a.school.flee = { from: p.pos.clone(), until: G.t + 1.5 };
    // hunters also eat other fish now and then (not in Young mode, to keep it calm)
    if (!desired) {
      a.hunger += dt * fishingBoost;
      if (a.state === 'hunt' && a.target && a.target !== 'player') {
        const tg = a.target; if (!tg.alive) { a.state = 'wander'; a.target = null; }
        else { desired = tmp.copy(tg.holder.position).sub(pos).normalize(); mult = 1.6; if (pos.distanceTo(tg.holder.position) < a.len * 0.4 + tg.len * 0.3) { hideAgent(tg, 'eaten'); a.state = 'wander'; a.target = null; a.hunger = 0; } a.chase += dt; if (a.chase > 8) { a.state = 'wander'; a.target = null; a.hunger = 10; } }
      } else if (G.mode !== 'young' && a.hunger > 60 && a.g.eats.some(k => k in G.biome.sp)) {
        let best = null, bd = 9; for (const o of G.agents) { if (!o.alive || o === a || !a.g.eats.includes(o.key)) continue; const dd = o.holder.position.distanceTo(pos); if (dd < bd) { bd = dd; best = o; } }
        if (best) { a.state = 'hunt'; a.target = best; a.chase = 0; if (best.school) best.school.flee = { from: pos.clone(), until: G.t + 2 }; }
      }
    }
    // wander / school
    if (!desired) {
      if (a.school && a.school.player && p.alive) { // school-mates keep formation around you, matching your speed
        const fw = playerDir(p, new THREE.Vector3()), rt = tmp2.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
        const tg = new THREE.Vector3().copy(p.pos).addScaledVector(rt, a.off.x).addScaledVector(fw, a.off.z); tg.y += a.off.y;
        desired = tmp.copy(tg).sub(pos); const dl = desired.length(); desired.normalize(); mult = clamp(p.speed / a.base + dl * 0.5, 0.2, 2.6);
      } else if (a.school) { desired = tmp.copy(a.school.center).add(a.off).sub(pos); const dl = desired.length(); desired.normalize(); mult = clamp(dl * 0.8, 0.3, 1.6); if (a.school.flee && G.t < a.school.flee.until) mult = 1.9; }
      else {
        a.timer -= dt;
        if (a.timer <= 0 || pos.distanceTo(a.goal) < 1) {
          a.goal.copy(a.g.style === 'ambush' || a.g.style === 'dart' ? (COVER.length ? (() => { const c = pick(COVER); const q = new THREE.Vector3(c.x + rand(-2, 2), 0, c.z + rand(-2, 2)); const [lo, hi] = vRange(q.x, q.z, a.len); q.y = lo + (hi - lo) * rand(0, 0.3); return q; })() : randPoint(ZONE[a.g.style], a.len)) : randPoint(ZONE[a.g.style], a.len));
          clampXZ(a.goal, 0.95);
          a.timer = a.g.style === 'ambush' ? rand(6, 12) : rand(4, 10);
        }
        desired = tmp.copy(a.goal).sub(pos); const dl = desired.length(); desired.normalize();
        mult = a.g.style === 'ambush' ? (dl < 1.5 ? 0.05 : 0.6) : a.g.style === 'bottom' ? 0.4 : a.g.style === 'patrol' ? 0.7 : 0.8;
      }
    }
    // steer
    tmp2.copy(desired).multiplyScalar(a.base * mult);
    a.vel.lerp(tmp2, 1 - Math.exp(-dt * (a.state === 'hunt' ? 2.4 : 1.6)));
    pos.addScaledVector(a.vel, dt);
    if (clampXZ(pos, 1.05)) a.goal.set(0, a.goal.y, 0);
    const [lo, hi] = vRange(pos.x, pos.z, a.len); const fl = a.g.style === 'bottom' ? env.heightAt(pos.x, pos.z) + 0.2 : lo; pos.y = clamp(pos.y, fl, hi);
    orient(a, dt);
    // gear catches fish too (bycatch counts in Biologist mode)
    if (G.gear.length) for (const g of G.gear) { if (g.type !== 'line' && g.hit(pos, a.len)) { hideAgent(a, 'fleet'); g.caught++; G.fleet.by[a.key] = (G.fleet.by[a.key] || 0) + 1; break; } }
  }
}
function orient(a, dt) {
  const sp = a.vel.length();
  if (sp > 0.03) {
    const h = Math.hypot(a.vel.x, a.vel.z); look.set(a.vel.x, a.flat ? 0 : clamp(a.vel.y * 0.6, -0.6 * h - 0.01, 0.6 * h + 0.01), a.vel.z);
    if (h > 0.01) {
      Q0.setFromRotationMatrix(M0.lookAt(ORIGIN, look.multiplyScalar(-1), UP)); a.holder.quaternion.slerp(Q0, 1 - Math.exp(-dt * 4));
      const yaw = Math.atan2(a.vel.x, a.vel.z); let dy = yaw - (a.yaw ?? yaw); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw = yaw;
      if (!a.flat) { a.roll = THREE.MathUtils.lerp(a.roll, clamp(-dy / Math.max(dt, 1e-3) * 0.3, -0.5, 0.5), 1 - Math.exp(-dt * 3)); a.bank.rotation.z = a.roll; }
    }
  }
  if (a.mixer) a.mixer.update(dt * clamp(0.6 + sp / Math.max(a.base, 0.05) * 0.8, 0.4, 2.8));
}
function playerCaught(a) {
  FX.sfx.hurt(); FX.burst(G.player.pos, 0xff4040, 30, 2.5);
  if (G.mode === 'young') { // no game over for little ones: flash, swim to safety, keep going
    G.dive.caughtSoft++; a.state = 'wander'; a.target = null; a.lost = G.t + 10;
    const p = G.player; p.pos.copy(randPoint(ZONE[p.g.style], p.len, 0, G.R * 0.5)); if (p.g.style === 'bottom') p.pos.y = env.heightAt(p.pos.x, p.pos.z) + 0.25;
    p.shield = 3; flash(); toast('The ' + spName(a.key) + ' got you! Hide in cover when a hunter is near.'); return;
  }
  endDive('eaten', a);
}

// ---------------- camera
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function updateCamera(dt, snap) {
  const p = G.player; if (!p) return;
  const dist = (p.len * 2.2 + 2.3) * (camera.aspect < 1 ? 1.3 : 1), dir = playerDir(p, new THREE.Vector3());
  const want = tmp.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)).multiplyScalar(dist).add(p.pos); want.y += p.len * 0.75 + 1.2 - dir.y * dist * 0.6;
  const fl = env.heightAt(want.x, want.z) + 0.3; want.y = clamp(want.y, fl, env.t.surfaceY + 0.2);
  if (snap) camPos.copy(want); else camPos.lerp(want, 1 - Math.exp(-dt * 4));
  const lk = tmp2.copy(p.pos).addScaledVector(dir, p.len * 0.8);
  if (snap) camLook.copy(lk); else camLook.lerp(lk, 1 - Math.exp(-dt * 6));
  camera.position.copy(camPos); camera.lookAt(camLook);
}

// ---------------- XP, dive flow
function gainXP(n, label, at, cls) {
  n = Math.round(n); if (n <= 0) return; const d = G.dive; d.xp += n;
  floatAt('+' + n + (label ? ' ' + label : ''), at, (cls || '') + (d.combo >= 3 ? ' c' + Math.min(5, d.combo) : ''));
  const bar = $('hProg'); if (bar) { bar.classList.remove('pulse'); void bar.offsetWidth; bar.classList.add('pulse'); }
  checkGoals();
  // reaching the next animal unlocks it right away (that XP is kept even if this dive goes wrong)
  const M = MODES[G.mode], prog = progOf(G.mode, G.biome.key), before = tierOf(G.mode, G.biome);
  if (before < G.biome.tiers.length && (G.mode !== 'bio' || prog.tasks[before]) && prog.xp + d.xp - d.banked >= M.tierXP * before) {
    prog.xp += d.xp - d.banked; d.banked = d.xp; store();
    const after = tierOf(G.mode, G.biome);
    if (after > before) { banner('New animal unlocked!', 'You can now play the ' + G.biome.tiers[after - 1].map(spName).join(' or ') + '. Keep going, or end the dive to try it.', 'ok'); flash(); FX.sfx.unlock(); confetti(); if (G.player) FX.burst(G.player.pos, 0xffe27a, 60, 3.5); }
  }
  hud();
}
// three small goals each dive, each worth bonus XP
function makeGoals(p) {
  const M = MODES[G.mode], hunts = G.agents.some(a => p.g.eats.includes(a.key)), young = G.mode === 'young';
  const g = [
    { text: 'Eat ' + (young ? 8 : 12) + ' bites', test: d => d.food >= (young ? 8 : 12), xp: 40 },
    hunts ? { text: 'Catch ' + (young ? 1 : 2) + ' animal' + (young ? '' : 's'), test: d => d.fishEaten >= (young ? 1 : 2), xp: 60 }
          : { text: 'Find 2 golden bites', test: d => d.gold >= 2, xp: 60 },
    { text: 'Get a x3 combo', test: d => d.bestCombo >= 3, xp: 50 },
  ];
  for (const x of g) x.xp = Math.round(x.xp * (M.food / 4 + 0.5)); return g;
}
function checkGoals() {
  const d = G.dive; if (!d.goals) return;
  for (const g of d.goals) if (!g.done && g.test(d)) { g.done = true; d.xp += g.xp; floatAt('Goal! +' + g.xp, null, 'goal'); toast('Goal done: ' + g.text + ' (+' + g.xp + ' XP)'); FX.sfx.goal(); if (G.player) FX.burst(G.player.pos, 0x7be08a, 30, 2.5); }
}
function startPhases() {
  const T = MODES[G.mode].diveTime, M = MODES[G.mode];
  G.phase = 'calm'; G.phaseAt = [];
  if (M.fishing === 'nets') { addGillnet(true); addGillnet(true); return; }
  const a = rand(0.18, 0.3) * T, b = a + rand(0.35, 0.45) * T; G.phaseAt = [[a, 'fishing'], [b, 'recovery']];
}
async function startDive(biome, key) {
  G.biome = biome; G.key = key; const M = MODES[G.mode];
  showScreen(null); loading('Building ' + biome.name + '…', 0.05);
  await new Promise(requestAnimationFrame);
  clearWorld();
  buildEnv(biome, SMALL ? 0.8 : 1.2);
  G.R = 27; G.river = !!env.t.river; COVER = covers().filter(c => G.river ? Math.abs(c.x) < RX + 1 && Math.abs(c.z) < G.R : Math.hypot(c.x, c.z) < G.R);
  // who lives here this dive
  const ptier = tierOfKey(biome, key), all = biome.tiers.flat();
  const keys = [...new Set(all)];
  let done = 0;
  const models = await Promise.all(keys.map(k => loadModel(SPECIES[k].file).then(m => { done++; loading('Loading fish… ' + done + '/' + keys.length, 0.1 + 0.8 * done / keys.length); return m; })));
  const MD = Object.fromEntries(keys.map((k, i) => [k, models[i]]));
  if (G.mode === 'bio') { G.pop = {}; const saved = progOf('bio', biome.key).pop || {}; for (const k of keys) G.pop[k] = saved[k] ?? 100; }
  G.fleet = { by: {} };
  G.player = makePlayer(key, MD[key]);
  // your own school, if you are a schooling fish
  if (G.player.g.style === 'school') { const n = G.mode === 'young' ? 6 : 8; const sc = makeSchool(key, n, G.player.pos, G.player.len, true); for (let i = 0; i < n; i++) spawnAgent(key, MD[key], G.player.pos.clone().add(tmp.randomDirection().multiplyScalar(2)), sc); }
  // threats are capped by mode; everything else by tier
  const threats = keys.filter(k => canEat(k, key)); let tBudget = M.threats;
  const popK = k => G.mode === 'bio' ? clamp((G.pop[k] ?? 100) / 100, 0.15, 1.5) : 1;
  for (const k of keys) {
    if (k === key) continue;
    const t = tierOfKey(biome, k), g = biome.sp[k], len = displayLength(SPECIES[k].lengthMeters || 0.3);
    let n = t === 1 ? Math.min(14, Math.round(20 / biome.tiers[0].length)) : t === 2 ? 4 : t === 3 ? 2 : 1;
    if (threats.includes(k)) { n = Math.min(n, Math.max(1, Math.ceil(tBudget / Math.max(1, threats.length - threats.indexOf(k)))), tBudget); tBudget -= n; if (n <= 0) continue; }
    n = Math.max(t === 1 ? 4 : 1, Math.round(n * popK(k)));
    if (g.style === 'school') {
      const per = 7; for (let s0 = 0; s0 < n; s0 += per) { const c = randPoint(ZONE.school, len, 6, G.R * 0.85); const m = Math.min(per, n - s0); const sc = makeSchool(k, m, c, len); for (let i = 0; i < m; i++) spawnAgent(k, MD[k], c.clone().add(tmp.randomDirection().multiplyScalar(sc.spread)), sc); }
    } else for (let i = 0; i < n; i++) { let pt = randPoint(ZONE[g.style], len, threats.includes(k) ? 14 : 3); for (let j = 0; j < 8 && threats.includes(k) && pt.distanceTo(G.player.pos) < 14; j++) pt = randPoint(ZONE[g.style], len, 14); if (g.style === 'bottom') pt.y = env.heightAt(pt.x, pt.z) + 0.2; spawnAgent(k, MD[k], pt); }
  }
  for (const a of G.agents) if (a.school) a.holder.position.copy(a.school.center).add(a.off);
  const kinds = new Set(); for (const k of keys) for (const e of biome.sp[k].eats) if (FOOD[e]) kinds.add(e);
  buildFood([...kinds]);
  G.dive = { xp: 0, banked: 0, food: 0, gold: 0, fishEaten: 0, escapes: 0, ambushes: 0, trawlDodges: 0, schoolTime: 0, caughtSoft: 0, combo: 0, bestCombo: 0, lastBite: -9, chasedBy: new Set(), start: performance.now() };
  G.dive.goals = makeGoals(G.player);
  buildGold();
  G.t = 0; startPhases();
  updateCamera(0, true); loading(null);
  G.running = true; G.paused = false;
  $('hud').hidden = false; $('controls').hidden = !TOUCH; hud();
  const g = G.player.g;
  banner(spName(key), (G.mode === 'young' ? g.fact : g.fact + ' ' + howTo(g)), 'info');
}
function howTo(g) {
  const air = g.air ? ' You breathe air: swim up to the surface before your air runs out.' : '';
  return (g.style === 'school' ? 'Stay with your school: hunters pick off fish that swim alone.'
    : g.style === 'ambush' ? 'Hold still near cover, then strike for an ambush bonus.'
    : g.style === 'bottom' ? 'Lie still on the bottom to blend in; hunters can hardly see you.'
    : g.style === 'dart' ? 'Dart between hiding places; cover keeps you safe.'
    : g.style === 'patrol' ? 'Cruise and look for weak or lone prey.' : 'Keep swimming: your speed is your weapon.') + air;
}
function clearWorld() {
  for (const a of G.agents) world.remove(a.holder);
  if (G.player) world.remove(G.player.holder);
  clearGear(); for (const f of G.food) world.remove(f.mesh); for (const g of G.gold || []) world.remove(g.mesh); G.gold = [];
  G.agents = []; G.schools = []; G.food = []; G.player = null; G.running = false;
}
function endDive(why, by) {
  if (!G.running) return; G.running = false; const M = MODES[G.mode], d = G.dive, biome = G.biome, p = progOf(G.mode, biome.key);
  const tierBefore = tierOf(G.mode, biome);
  const survived = why === 'time';
  let fresh = d.xp - d.banked;
  if (survived) fresh += M.survive;
  else { fresh = Math.round(fresh * (1 - M.loseXP)); if (G.mode === 'bio' && save.permadeath) { const need = M.tierXP; p.xp = Math.max(p.xp - (p.xp % need), 0); } }
  p.xp += fresh; p.dives++;
  const xp = d.banked + fresh;
  // skill task for your current tier (Biologist)
  let taskDone = null; const ti = tierOfKey(biome, G.key), tk = biome.tasks[ti - 1];
  if (G.mode === 'bio' && tk && !p.tasks[ti] && TASKS[tk].test(d)) { p.tasks[ti] = true; taskDone = TASKS[tk].text; }
  if (tierOfKey(biome, G.key) === biome.tiers.length && survived) p.apex = true;
  if (G.mode === 'bio') p.pop = Object.fromEntries(Object.entries(G.pop).map(([k, v]) => [k, Math.round(clamp(v + (100 - v) * 0.25, 0, 160))])); // a quarter of the way back to normal between dives
  store();
  const tierAfter = tierOf(G.mode, biome);
  $('hud').hidden = true; $('controls').hidden = true;
  const W = { time: ['You survived!', 'The dive is over and you made it.'], eaten: ['Eaten!', 'A ' + spName(by?.key) + ' caught you. ' + (canEat(by?.key, G.key) ? biome.sp[by.key].fact : '')],
    starved: ['Too hungry', 'You ran out of energy. Eat more often: bigger fish need more food.'],
    air: ['Out of air', 'Air-breathing animals have to come up to the surface. Keep an eye on your air bar.'],
    netted: ['Caught in a gillnet', GEAR.gillnet.what], trawled: ['Caught in a trawl', GEAR.trawl.what], hooked: ['Hooked!', GEAR.line.what], quit: ['Dive ended', ''] }[why] || ['Dive over', ''];
  const lost = !survived && why !== 'quit' && M.loseXP ? `<p class="mute">${why === 'starved' ? 'Running out of food' : why === 'air' ? 'Running out of air' : 'Getting caught'} cost you ${Math.round(M.loseXP * 100)}% of the XP you hadn't banked yet (unlocks are always kept).</p>` : '';
  let html = `<h2>${esc(W[0])}</h2><p>${esc(W[1])}</p>${lost}
    <div class="stats"><span><b>${xp}</b> XP</span><span><b>${d.food}</b> food bites</span><span><b>${d.fishEaten}</b> animals caught</span><span><b>${d.escapes}</b> escapes</span>${d.ambushes ? `<span><b>${d.ambushes}</b> ambushes</span>` : ''}</div>`;
  if (G.mode === 'bio') html += fleetReport();
  if (taskDone) html += `<p class="ok">Skill task done: ${esc(taskDone)}</p>`;
  html += progressBlock(biome);
  html += `<div class="row"><button class="primary" id="again">Dive again</button><button id="choose">Choose a fish</button><button id="biomes">Biomes</button></div>`;
  showScreen('end', html);
  $('again').onclick = () => startDive(biome, G.key); $('choose').onclick = () => speciesScreen(biome); $('biomes').onclick = biomeScreen;
  if (tierAfter > tierBefore) setTimeout(() => unlockScreen(biome, tierAfter), 400);
}
function fleetReport() {
  const by = G.fleet.by, keys = Object.keys(by); if (!keys.length) return '';
  const target = new Set(G.biome.tiers.flat().filter(k => SPECIES[k].roles?.includes('commercial catch')));
  let t = 0, b = 0; for (const k of keys) (target.has(k) ? (t += by[k]) : (b += by[k]));
  return `<p class="mute">The fishing fleet caught ${t} target fish and ${b} bycatch while you were down here: ${keys.map(k => by[k] + ' ' + esc(spName(k))).join(', ')}.</p>`;
}
function progressBlock(biome) {
  const M = MODES[G.mode], p = progOf(G.mode, biome.key), tier = tierOf(G.mode, biome), max = biome.tiers.length;
  if (tier >= max) return `<p class="ok">You've unlocked every fish here, up to the apex predator: ${esc(biome.tiers[max - 1].map(spName).join(', '))}.${p.apex ? ' You survived a dive as the apex!' : ''}</p>`;
  const need = M.tierXP * tier, have = Math.min(p.xp, need), frac = (have - M.tierXP * (tier - 1)) / M.tierXP;
  const tk = biome.tasks[tier - 1];
  const taskLine = G.mode === 'bio' && tk ? `<p class="mute">Skill task for tier ${tier}: ${esc(TASKS[tk].text)} ${p.tasks[tier] ? '<span class="ok">done</span>' : '<span class="warn">not yet</span>'}</p>` : '';
  return `<div class="prog"><div class="lbl">Next: ${esc(biome.tiers[tier].map(spName).join(' or '))}</div><div class="bar"><i style="width:${Math.round(clamp(frac, 0, 1) * 100)}%"></i></div><div class="lbl mute">${p.xp - M.tierXP * (tier - 1)} / ${M.tierXP} XP</div></div>${taskLine}`;
}
function unlockScreen(biome, tier) {
  const keys = biome.tiers[tier - 1], M = MODES[G.mode], p = progOf(G.mode, biome.key);
  let html = `<h2>New fish unlocked!</h2>`;
  for (const k of keys) { const g = biome.sp[k]; html += `<div class="unl"><h3>${esc(spName(k))}</h3><p>${esc(g.fact)}</p>${G.mode !== 'young' ? `<p class="mute">${esc(g.more)}</p>` : ''}</div>`; }
  if (G.mode !== 'young') { // a quick question; right answers give bonus XP
    const k = keys[0], s = SPECIES[k], good = pick(s.idFeatures || ['—']);
    const others = shuffle(Object.values(SPECIES).filter(o => o.key !== k && o.idFeatures && o.group === 'fish')).slice(0, 12).map(o => pick(o.idFeatures)).filter(f => !(s.idFeatures || []).includes(f)).slice(0, 2);
    const opts = shuffle([good, ...others]);
    html += `<div class="quiz"><p><b>Quick question:</b> which of these is a real feature of the ${esc(s.name)}?</p>${opts.map(o => `<button class="opt" data-ok="${o === good ? 1 : 0}">${esc(o)}</button>`).join('')}<p id="qres"></p></div>`;
  }
  html += `<div class="row"><button class="primary" id="playNew">Play as ${esc(spName(keys[0]))}</button><button id="later">Later</button></div>`;
  showScreen('unlock', html); showcase(keys[0]);
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const ok = b.dataset.ok === '1'; document.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (x.dataset.ok === '1') x.classList.add('right'); }); if (!ok) b.classList.add('wrong');
    $('qres').innerHTML = ok ? '<span class="ok">Correct! +25 XP</span>' : '<span class="warn">Not quite: the highlighted one is right.</span>';
    if (ok && !p.quiz[keys[0]]) { p.quiz[keys[0]] = 1; p.xp += 25; store(); }
  });
  $('playNew').onclick = () => startDive(biome, keys[0]); $('later').onclick = () => speciesScreen(biome);
}

// ---------------- menus
function showScreen(id, html) {
  const m = $('menu'); if (!id) { m.hidden = true; stopShowcase(); return; }
  m.hidden = false; m.className = 'menu ' + id; $('menuBody').innerHTML = html; m.scrollTop = 0;
}
function modeScreen() {
  G.running = false; $('hud').hidden = true; $('controls').hidden = true;
  let html = `<h1>Fish Life</h1><p class="sub">Live as a fish. Eat, hide, grow, and climb the food chain until you're the top predator.</p><h3>Who's playing?</h3><div class="cards">`;
  for (const M of Object.values(MODES)) html += `<button class="card mode${save.mode === M.key ? ' sel' : ''}" data-m="${M.key}"><b>${M.name}</b><span class="mute">${M.ages}</span><span>${M.blurb}</span></button>`;
  html += `</div><p class="mute small">You can switch any time. Each mode keeps its own progress.</p>`;
  showScreen('modes', html); idleView();
  document.querySelectorAll('.card.mode').forEach(b => b.onclick = () => { save.mode = G.mode = b.dataset.m; store(); const want = BIOMES.find(x => x.key === location.hash.slice(1)); if (want && !G.biome) speciesScreen(want); else biomeScreen(); });
}
let mapCont = 'all';
function biomeScreen() {
  G.running = false; $('hud').hidden = true; $('controls').hidden = true; G.mode = save.mode;
  const M = MODES[G.mode];
  let html = `<div class="top"><button id="modeBtn">${esc(M.name)} ▾</button></div><h2>Pick a place</h2><p class="sub">Every place in the aquarium and the worksheets is its own food chain. Start small and work your way up to the top predator.</p>`;
  html += `<div class="chips">${CONTINENTS.map(([k, n]) => `<button class="chip${mapCont === k ? ' on' : ''}" data-c="${k}">${n}</button>`).join('')}</div>`;
  const list = BIOMES.filter(b => mapCont === 'all' || b.cont === mapCont);
  html += `<div class="wmap"><img src="img/worldmap.png" alt="World map">${list.map(b => { const t = tierOf(G.mode, b), done = t >= b.tiers.length; const x = (b.lon + 180) / 360 * 100, y = (1 - (b.lat + 70) / 150) * 100; return `<button class="pin${done ? ' done' : t > 1 ? ' some' : ''}" style="left:${x}%;top:${y}%" data-b="${b.key}" title="${esc(b.name)}"></button>`; }).join('')}</div>`;
  html += `<div class="cards plist">`;
  for (const b of list) {
    const t = tierOf(G.mode, b), max = b.tiers.length;
    html += `<button class="card biome" data-b="${b.key}"><span class="mute">${esc(b.kind)}</span><b>${esc(b.name)}</b><span class="chain">${b.tiers.map((l, i) => `<i class="${i < t ? 'on' : ''}">${esc(l.map(spName).join(' / '))}</i>`).join('<em>→</em>')}</span><span class="mute">Tier ${t} of ${max}</span></button>`;
  }
  html += `</div>`;
  if (G.mode === 'bio') html += `<label class="small"><input type="checkbox" id="pd" ${save.permadeath ? 'checked' : ''}> Permadeath: getting caught wipes your XP toward the next tier</label>`;
  showScreen('biomes', html); idleView();
  $('modeBtn').onclick = modeScreen;
  if ($('pd')) $('pd').onchange = e => { save.permadeath = e.target.checked; store(); };
  document.querySelectorAll('.chip').forEach(c => c.onclick = () => { mapCont = c.dataset.c; biomeScreen(); });
  document.querySelectorAll('.card.biome, .pin').forEach(b => b.onclick = () => speciesScreen(BIOMES.find(x => x.key === b.dataset.b)));
}
function speciesScreen(biome) {
  G.running = false; G.biome = biome; $('hud').hidden = true; $('controls').hidden = true;
  const M = MODES[G.mode], t = tierOf(G.mode, biome);
  let html = `<div class="top"><button id="back">← All places</button><span class="mute">${esc(M.name)}</span></div><h2>${esc(biome.name)}</h2><p class="sub">${esc(biome.kind)}${biome.blurb ? ': ' + esc(biome.blurb) : ''}. Play any animal you've unlocked; every dive earns XP toward the next one.</p>
    <div class="links"><a href="${WORKSHEET(biome.key)}" target="_blank" rel="noopener">Fish ID worksheet for this place</a><a href="index.html#${biome.key}" target="_blank" rel="noopener">See it in the Virtual Aquarium</a></div>`;
  html += progressBlock(biome) + `<div class="tiers">`;
  biome.tiers.forEach((list, i) => {
    const open = i < t;
    html += `<div class="tier${open ? '' : ' locked'}"><span class="tn">${i === biome.tiers.length - 1 ? 'Apex' : 'Tier ' + (i + 1)}</span>`;
    for (const k of list) { const g = biome.sp[k]; html += `<button class="sp" data-k="${k}" ${open ? '' : 'disabled'}><b>${esc(spName(k))}</b><span class="mute">${open ? esc(eatsText(g)) : 'Locked: keep playing to unlock'}</span></button>`; }
    html += `</div>`;
  });
  html += `</div><div id="spInfo" class="mute small"></div>`;
  showScreen('species', html);
  $('back').onclick = biomeScreen;
  const first = biome.tiers[t - 1][0]; showcase(first); info(first);
  document.querySelectorAll('.sp:not([disabled])').forEach(b => { b.onmouseenter = () => { showcase(b.dataset.k); info(b.dataset.k); }; b.onclick = () => startDive(biome, b.dataset.k); });
  function info(k) { const g = biome.sp[k]; $('spInfo').innerHTML = `<b>${esc(spName(k))}</b>: ${esc(g.fact)} ${G.mode !== 'young' ? esc(howTo(g)) : ''}`; }
}
const eatsText = g => 'Eats ' + g.eats.map(e => FOOD[e] ? FOOD[e].name : spName(e)).join(', ');

// the menu background: the biome with a fish turning slowly in front of the camera
let show = null;
async function showcase(key) {
  const biome = G.biome || BIOMES.find(b => b.key === 'chesapeake');
  if (!env.t || env.region !== biome.region) { buildEnv(biome, SMALL ? 0.6 : 1); COVER = covers(); }
  const m = await loadModel(SPECIES[key].file); if (!m) return;
  stopShowcase(); if (G.running) return;
  const len = displayLength(SPECIES[key].lengthMeters || 0.3); const inst = instance(m, len, FLAT.test(SPECIES[key].name));
  world.add(inst.holder); show = { ...inst, len };
  const y = env.heightAt(0, -6) + 2.2; camera.position.set(0, y + 0.3, 0); camera.lookAt(0, y, -6);
  inst.holder.position.set(TOUCH && innerWidth < innerHeight ? 0 : 1.2, y, -2.2 - len * 1.4);
}
function stopShowcase() { if (show) { world.remove(show.holder); show = null; } }
function idleView() { stopShowcase(); if (!env.t) buildEnv(BIOMES.find(b => b.key === 'chesapeake') || BIOMES[0], SMALL ? 0.6 : 1); const y = env.heightAt(0, -6) + 2.2; camera.position.set(0, y, 0); camera.lookAt(0, y - 0.3, -6); }

// ---------------- HUD
function hud() {
  if (!G.running || !G.player) return;
  const M = MODES[G.mode], p = G.player, d = G.dive, prog = progOf(G.mode, G.biome.key), t = tierOf(G.mode, G.biome), max = G.biome.tiers.length;
  const left = Math.max(0, M.diveTime - G.t);
  $('hName').textContent = spName(p.key);
  $('hTime').textContent = Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0');
  $('hXP').textContent = d.xp + ' XP';
  const frac = t >= max ? 1 : clamp((prog.xp + d.xp - d.banked - M.tierXP * (t - 1)) / M.tierXP, 0, 1);
  let gl = $('goals'); if (!gl) { gl = document.createElement('div'); gl.id = 'goals'; gl.className = 'box'; $('hud').appendChild(gl); }
  gl.style.top = ($('hTop').offsetTop + $('hTop').offsetHeight + 8) + 'px';
  gl.innerHTML = (d.goals || []).map(g => `<div class="${g.done ? 'done' : ''}">${g.done ? '✓' : '○'} ${esc(g.text)} <i>+${g.xp}</i></div>`).join('') + (d.combo > 1 && G.t - d.lastBite < 3 ? `<div class="combo">Combo x${d.combo}</div>` : '');
  $('hProg').style.width = Math.round(frac * 100) + '%';
  $('hNext').textContent = t >= max ? 'Apex unlocked' : 'Next: ' + G.biome.tiers[t].map(spName).join(' / ');
  $('bars').hidden = !M.hunger; $('airRow').hidden = !p.g.air; if (p.g.air) { $('hAir').style.width = Math.round(p.air) + '%'; $('hAir').classList.toggle('low', p.air < 25); }
  if (M.hunger) { $('hHunger').style.width = Math.round(p.hunger) + '%'; $('hStam').style.width = Math.round(p.stamina) + '%'; $('hHunger').classList.toggle('low', p.hunger < 25); }
  $('hHide').hidden = !p.hidden;
  $('hPhase').textContent = G.phase === 'fishing' ? 'Fishing boats above' : G.phase === 'recovery' ? 'Recovering' : '';
  $('hPhase').className = 'phase ' + G.phase;
  if (G.mode === 'bio') {
    $('pops').hidden = false; $('pops').classList.toggle('min', popsMin);
    $('pops').innerHTML = `<b>Populations ${popsMin ? '▸' : '▾'}</b>` + G.biome.tiers.flat().map(k => `<div><span>${esc(spName(k))}</span><i><u style="width:${Math.round(clamp(G.pop[k] ?? 100, 0, 150) / 1.5)}%" class="${(G.pop[k] ?? 100) < 50 ? 'low' : ''}"></u></i></div>`).join('');
  } else $('pops').hidden = true;
}
let popsMin = SMALL;
$('pops').addEventListener('click', () => { popsMin = !popsMin; hud(); });
let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
let bannerT = 0;
function banner(title, text, kind) { const b = $('banner'); b.className = 'banner on ' + kind; b.innerHTML = `<b>${esc(title)}</b><span>${esc(text)}</span>`; clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), 6500); }
function confetti() {
  const box = $('floats'); const cols = ['#ffd23a', '#7be08a', '#5ad1ff', '#ff8a5a', '#ffffff'];
  for (let i = 0; i < 40; i++) { const e = document.createElement('i'); e.className = 'conf'; e.style.left = (Math.random() * 100) + 'vw'; e.style.background = cols[i % cols.length]; e.style.animationDelay = (Math.random() * 0.3) + 's'; e.style.transform = `rotate(${Math.random() * 360}deg)`; document.body.appendChild(e); setTimeout(() => e.remove(), 2200); }
}
function floatText(s) { const e = document.createElement('div'); e.className = 'float'; e.textContent = s; $('floats').appendChild(e); setTimeout(() => e.remove(), 1400); }
function flash() { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function loading(msg, frac) { const l = $('loading'); if (!msg) { l.hidden = true; return; } l.hidden = false; $('loadMsg').textContent = msg; $('loadBar').style.width = Math.round((frac || 0) * 100) + '%'; }
let dangerBeat = 0;
function threatUI() {
  const p = G.player, w = $('warn'); if (!p) return;
  let near = null, nd = 1e9; for (const a of G.agents) if (a.alive && a.state === 'hunt' && a.target === 'player') { const dd = a.holder.position.distanceTo(p.pos); if (dd < nd) { nd = dd; near = a; } }
  if (near && nd < 10 && G.t > dangerBeat) { FX.sfx.danger(); dangerBeat = G.t + clamp(nd / 8, 0.45, 1.2); }   // heartbeat speeds up as it closes in
  $('vignette').style.opacity = near ? clamp(1 - nd / 14, 0.15, 0.8) : 0;
  if (!near || !MODES[G.mode].warn) { w.hidden = true; return; }
  // arrow toward the hunter, at the screen edge
  tmp.copy(near.holder.position).project(camera); let x = tmp.x, y = tmp.y; if (tmp.z > 1) { x = -x; y = -y; }
  const k = Math.max(Math.abs(x), Math.abs(y)) / 0.8; if (k > 1) { x /= k; y /= k; }
  w.hidden = false; w.style.left = ((x + 1) / 2 * innerWidth) + 'px'; w.style.top = ((1 - y) / 2 * innerHeight) + 'px';
  w.textContent = '! ' + spName(near.key);
}

// ---------------- input: keyboard, stick, buttons
addEventListener('keydown', e => { const k = e.key.toLowerCase(); input.keys.add(k); if (G.running && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (k === 'escape' && G.running) togglePause(); });
addEventListener('keyup', e => input.keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => input.keys.clear());
(function stick() {
  const s = $('stick'), k = $('knob'); let id = null, cx = 0, cy = 0;
  const R = 60;
  const move = e => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } k.style.transform = `translate(${dx}px,${dy}px)`; input.x = dx / R; input.y = -dy / R; };
  s.addEventListener('pointerdown', e => { id = e.pointerId; input.held = true; const r = s.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; s.setPointerCapture(id); move(e); });
  s.addEventListener('pointermove', move);
  const up = e => { if (e.pointerId !== id) return; id = null; k.style.transform = ''; input.x = input.y = 0; input.held = false; };
  s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  const hold = (el, prop) => { el.addEventListener('pointerdown', e => { input[prop] = true; el.setPointerCapture(e.pointerId); el.classList.add('on'); }); const off = () => { input[prop] = false; el.classList.remove('on'); }; el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); };
  hold($('bSprint'), 'sprint'); hold($('bStill'), 'slow');
})();
// mouse steering on desktop: hold the left button and move to steer
(function mouse() {
  let on = false, sx = 0, sy = 0;
  canvas.addEventListener('pointerdown', e => { if (TOUCH || !G.running) return; on = true; sx = e.clientX; sy = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!on) return; input.x = clamp((e.clientX - sx) / 100, -1, 1); input.y = clamp(-(e.clientY - sy) / 100, -1, 1); });
  const up = () => { on = false; input.x = input.y = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
})();
function togglePause() {
  if (!G.player) return; G.paused = !G.paused;
  if (G.paused) showScreen('pause', `<h2>Paused</h2><p class="mute">${TOUCH ? 'Left stick: steer. Sprint: burst of speed. Still: hover and hide.' : 'Steer: W A S D or arrow keys (or hold the mouse and move). Sprint: Shift or Space. Hover and hide: X.'}</p><div class="row"><button class="primary" id="resume">Resume</button><button id="snd">Sound: ${FX.isMuted() ? 'off' : 'on'}</button><button id="quit">End dive</button></div>`);
  else showScreen(null);
  if ($('snd')) $('snd').onclick = () => { $('snd').textContent = 'Sound: ' + (FX.toggleMute() ? 'off' : 'on'); };
  if ($('resume')) { $('resume').onclick = togglePause; $('quit').onclick = () => { G.paused = false; endDive('quit'); }; }
}
$('bPause').onclick = togglePause;

// ---------------- main loop
const clock = new THREE.Clock();
// if frames are slow (older iPads have very large screens), draw fewer pixels
let pr = renderer.getPixelRatio(), slowT = 0;
function adapt(raw) {
  if (document.hidden || raw > 0.25) return;
  if (raw > 1 / 40) slowT += raw; else slowT = Math.max(0, slowT - raw * 0.5);
  if (slowT > 1.5 && pr > 1) { pr = Math.max(1, pr - 0.25); renderer.setPixelRatio(pr); resize(); slowT = 0; }
}
function frame() {
  const raw = clock.getDelta(); adapt(raw);
  const dt = Math.min(raw, 1 / 20);
  const tt = clock.elapsedTime;
  if (env.t) env.update(tt, dt);
  if (G.running && !G.paused) step(dt);
  FX.update(dt); FX.camFX(dt); if (!G.running) FX.hideRing();
  else if (show) { show.holder.rotation.y += dt * 0.5; if (show.mixer) show.mixer.update(dt); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function step(dt) {
  G.t += dt; const M = MODES[G.mode];
  for (const [at, ph] of G.phaseAt) if (G.t >= at && (G.phase === 'calm' && ph === 'fishing' || G.phase === 'fishing' && ph === 'recovery')) setPhase(ph);
  if (G.mode === 'bio' && G.phase === 'recovery') for (const k in G.pop) if (G.pop[k] < 100) G.pop[k] = Math.min(100, G.pop[k] + dt * 0.4);
  updatePlayer(dt); if (!G.running) return;
  updateAgents(dt); if (!G.running) return;
  updateFood(dt); updateGold(dt); updateGear(dt); updateCamera(dt);
  const pl = G.player; if (pl && pl.alive && pl.speed > pl.cruise * 1.5 && Math.random() < 0.6) FX.burst(tmp3.copy(pl.pos).addScaledVector(playerDir(pl, new THREE.Vector3()), -pl.len * 0.6), 0xcfefff, 2, 0.4, 0.8);
  FX.aimMarker(pl);
  threatUI();
  if (Math.floor(G.t * 4) !== Math.floor((G.t - dt) * 4)) hud();
  if (G.t >= M.diveTime) endDive('time');
}
function updateGear(dt) {
  for (const g of G.gear) {
    if (g.type !== 'trawl') continue;
    g.pos.addScaledVector(g.dir, g.speed * dt);
    const y = env.heightAt(g.pos.x, g.pos.z) + g.R0 + 0.2;
    g.obj.position.set(g.pos.x, y, g.pos.z); g.obj.lookAt(tmp.copy(g.obj.position).add(g.dir));
    g.mouth = g.obj.position;
    const boatP = tmp2.copy(g.pos).addScaledVector(g.dir, 10); boatP.y = env.t.surfaceY + 0.3; g.boat.position.copy(boatP); g.boat.lookAt(tmp.copy(boatP).add(g.dir));
    // tow rope from the net to the boat
    const from = g.obj.position, len = from.distanceTo(boatP); g.rope.scale.set(1, len, 1); g.rope.position.set(0, 0, 0);
    g.rope.quaternion.setFromUnitVectors(UP, tmp.copy(boatP).sub(from).normalize().applyQuaternion(g.obj.quaternion.clone().invert()));
    if (Math.hypot(g.pos.x, g.pos.z) > G.R * 1.2 && g.pos.dot(g.dir) > 0) { // pass done: turn and sweep again
      const a = rand(0, 6.28); g.dir.set(Math.cos(a), 0, Math.sin(a)); g.pos.copy(g.dir).multiplyScalar(-G.R * 1.1);
    }
  }
}

// ---------------- boot
(async function boot() {
  loading('Loading…', 0.05);
  try {
    const [list, places] = await Promise.all([fetch('data/species.json').then(r => r.json()), fetch('data/fishlife-places.json').then(r => r.json())]);
    SPECIES = Object.fromEntries(list.map(s => [s.key, s]));
    BIOMES = places.map(p => { const h = HAND.find(x => x.key === p.key); return h ? { ...p, ...h, blurb: h.blurb } : p; });
  }
  catch (e) { loading('Could not load the fish list. Check your connection and reload.', 0); return; }
  loading(null);
  requestAnimationFrame(frame);
  const hash = location.hash.slice(1);
  if (save.mode && MODES[save.mode]) { G.mode = save.mode; const b = BIOMES.find(x => x.key === hash); if (b) speciesScreen(b); else biomeScreen(); }
  else modeScreen();
  if (parent !== window) try { parent.postMessage({ efFishLife: 1 }, '*'); } catch (_) {}
})();

window.__fl = { G, input, MODES, startDive: (b, k) => startDive(BIOMES.find(x => x.key === b), k), step: (n, dt = 1 / 30) => { for (let i = 0; i < n && G.running; i++) step(dt); }, setMode: m => { save.mode = G.mode = m; store(); }, save, endDive, env, renderer, camera, scene, world };
