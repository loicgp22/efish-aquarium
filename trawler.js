// Trawler: a short top-down fishing game about bycatch, from Loic's NetChase / Bycatch Simulator design.
// Fish with a trawl, gillnets or trolling lines. Bring back mackerel and mahi mahi; sharks and angelfish are bycatch.
// The trawl tears up seaweed; every 6 days fish repopulate and seaweed grows back.
// Score = environment health × (target catch kg − bycatch kg).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = a => a[Math.floor(Math.random() * a.length)];
const TOUCH = matchMedia('(pointer: coarse)').matches;

// ---------------- rules (from the design doc)
const SPECIES = {
  mackerel: { name: 'Atlantic mackerel', file: 'AtlanticMackerel', kg: [0.3, 0.9], target: true, len: 1.0, speed: 2.6, depth: [-1.6, -0.8], color: '#7be0a0' },
  mahi: { name: 'Mahi mahi', file: 'MahiMahi', kg: [7, 15], target: true, len: 1.9, speed: 3.2, depth: [-0.9, -0.5], color: '#7be0a0' },
  shark: { name: 'Great white shark', file: 'GreatWhiteShark', kg: [1500, 2400], target: false, len: 4.2, speed: 2.0, depth: [-2.6, -1.4], color: '#ff7a6b' },
  angel: { name: 'Emperor angelfish', file: 'EmperorAngelfish', kg: [0.45, 1.36], target: false, len: 0.9, speed: 1.4, depth: [-2.8, -2.0], color: '#ff7a6b' },
};
const START = { mackerel: 56, mahi: 12, shark: 3, angel: 30 };
const CAP = { mackerel: 70, mahi: 16, shark: 4, angel: 36 };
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
  const a = rand(0, 6.28), d = Math.sqrt(Math.random()) * r.r * 0.9, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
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
  if (m) {
    const inner = SkeletonUtils.clone(m.scene), k = sp.len / (Math.max(m.size.x, m.size.y, m.size.z) || 1);
    inner.scale.setScalar(k); inner.position.copy(m.center).multiplyScalar(-k); holder.add(inner);
    if (m.clips.length) { holder.userData.mixer = new THREE.AnimationMixer(inner); const a = holder.userData.mixer.clipAction(m.clips[0]); a.time = Math.random(); a.play(); }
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
const kgFmt = k => k >= 1000 ? (k / 1000).toFixed(1) + ' t' : Math.round(k) + ' kg';
function totals() { let t = 0, b = 0; for (const [k, v] of Object.entries(S.totals)) (SPECIES[k].target ? (t += v.kg) : (b += v.kg)); return { t, b }; }
function score() { const { t, b } = totals(); return Math.round(envHealth() * (t - b)); }

function addCatch(f, gear) {
  if (f.caught) return; removeFish(f);
  S.hold.push({ kind: f.kind, kg: f.kg, gear });
  S.holdKg += f.kg;
  const g = stats(gear); if (f.sp.target) g.target += f.kg; else g.bycatch += f.kg;
  feed((f.sp.target ? '+ ' : 'Bycatch: ') + f.sp.name + ' ' + kgFmt(f.kg), f.sp.target ? 'ok' : 'bad');
  if (S.holdKg > S.holdCap) { toast('The hold is full! Go back to the dock to unload.'); }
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
  const drag = S.active && S.gear === 'trawl' ? 0.5 : 1, max = 7 * drag * (S.holdKg > S.holdCap ? 0.5 : 1);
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
function updateGear(dt, fw) {
  if (!S.active) return;
  if (S.gear === 'trawl') {
    const c = trawlNet.position, right = new THREE.Vector3(fw.z, 0, -fw.x);
    for (const f of FISH) { if (f.caught) continue; const d = f.holder.position.clone().sub(c); if (Math.abs(d.dot(fw)) < 3.5 && Math.abs(d.dot(right)) < 3.2) { addCatch(f, 'trawl'); S.trawlKg += f.kg; } }
    if (Math.abs(B.speed) > 0.5) for (const w of WEEDS) { if (w.s < 0.15) continue; const d = new THREE.Vector3(w.x - c.x, 0, w.z - c.z); if (Math.abs(d.dot(fw)) < 3.5 && Math.abs(d.dot(right)) < 3.2 && c.y < w.y + 1.2) { const before = w.s; w.s = Math.max(0, w.s - dt * 2.2); stats('trawl').weedLost += before - w.s; if (w.s < 0.15 && before >= 0.15) S.damage++; } }
  } else if (S.gear === 'troll' && Math.abs(B.speed) > 2.5) {
    for (const s of [-1, 1]) {
      const lure = B.pos.clone().addScaledVector(fw, -9).add(new THREE.Vector3(fw.z, 0, -fw.x).multiplyScalar(s * 3));
      for (const f of FISH) { if (f.caught) continue; const d = Math.hypot(f.holder.position.x - lure.x, f.holder.position.z - lure.z); if (d < 4) {
        const p = { mahi: 0.9, mackerel: 0.25, shark: 0.05, angel: 0 }[f.kind] * dt; if (Math.random() < p) addCatch(f, 'troll');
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
    sc.vel.lerp(dir.multiplyScalar(flee ? 3.2 : 1.8), 1 - Math.exp(-dt)); sc.c.addScaledVector(sc.vel, dt);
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
      desired = f.goal.clone().sub(p).normalize().multiplyScalar(f.sp.speed * (f.kind === 'angel' ? 0.5 : 0.8));
      // sharks hunt mackerel now and then (they are part of the food web, not just bycatch)
      if (f.kind === 'shark') { const prey = FISH.find(o => !o.caught && o.kind === 'mackerel' && !o.inNet && o.holder.position.distanceTo(p) < 3); if (prey && Math.random() < dt * 0.15) removeFish(prey); }
    }
    f.vel.lerp(desired, 1 - Math.exp(-dt * 1.5)); p.addScaledVector(f.vel, dt);
    p.x = clamp(p.x, -W + 14, W); p.z = clamp(p.z, -H, H); p.y = clamp(p.y, Math.max(depthAt(p.x, p.z) + 0.3, -4), -0.35);
    const h = Math.hypot(f.vel.x, f.vel.z); if (h > 0.05) f.holder.rotation.y = THREE.MathUtils.lerp(f.holder.rotation.y, f.holder.rotation.y + Math.atan2(Math.sin(Math.atan2(f.vel.x, f.vel.z) - f.holder.rotation.y), Math.cos(Math.atan2(f.vel.x, f.vel.z) - f.holder.rotation.y)), 1 - Math.exp(-dt * 4));
    if (f.holder.userData.mixer) f.holder.userData.mixer.update(dt);
    // sonar: highlight fish near the boat
    const near = Math.hypot(p.x - B.pos.x, p.z - B.pos.z) < 12; f.ring.visible = near; if (near) f.ring.position.set(p.x, 0.05, p.z);
  }
  for (const m of MATS) { m.mesh.position.x += m.vel.x * dt; m.mesh.position.z += m.vel.y * dt; if (Math.abs(m.mesh.position.x) > W - 6) m.vel.x *= -1; if (Math.abs(m.mesh.position.z) > H - 6) m.vel.y *= -1; if (m.mesh.position.x < -10) m.vel.x = Math.abs(m.vel.x); }
}

// every 6 days: fish repopulate (more where there is seaweed habitat) and small seaweed grows back
function newDay() {
  S.day++;
  for (const w of WEEDS) w.s = Math.min(w.max, w.s + (w.s >= 0.15 ? 0.05 : 0));
  if ((S.day - 1) % 6 === 0) regrow();
  if (S.day > S.len) return endSeason();
  feed('Day ' + S.day + ' of ' + S.len, 'info');
}
function regrow() {
  for (const w of WEEDS) if (w.s < 0.15 && Math.random() < 0.6) w.s = 0.2;
  const hab = envHealth();
  for (const kind of Object.keys(START)) {
    const n = count(kind), K = CAP[kind];
    const r = { mackerel: 0.6, mahi: 0.5, shark: 0.08, angel: 0.4 }[kind] * (kind === 'angel' ? hab : kind === 'mackerel' ? 0.5 + hab * 0.5 : 1);
    let add = Math.round(r * n * (1 - n / K)); if (n === 0) add = 0; // gone is gone
    if (kind === 'mackerel') { while (add > 0) { const m = Math.min(7, add); spawnSchool(m); add -= m; } }
    else for (let i = 0; i < add; i++) spawnFish(kind, FISH.find(f => f.kind === kind && !f.caught)?.holder.position);
  }
  banner('Six days have passed', 'Fish have bred and small seaweed has started growing back. Habitat matters: angelfish recover only where there is seaweed.');
}

// ---------------- dock
function atDock() { return B.pos.distanceTo(DOCK) < 9; }
function unload() {
  if (!S.hold.length) return toast('Nothing to unload.');
  for (const c of S.hold) { const t = S.totals[c.kind] || (S.totals[c.kind] = { n: 0, kg: 0 }); t.n++; t.kg += c.kg; }
  const kg = S.holdKg; S.hold = []; S.holdKg = 0; S.trawlKg = 0;
  toast('Unloaded ' + kgFmt(kg) + '.');
}
function switchGear(g) {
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
  $('pops').innerHTML = $('pops2').innerHTML = Object.keys(SPECIES).map(k => `<div><span class="dot" style="background:${SPECIES[k].color}"></span>${SPECIES[k].name}<b>${count(k)}</b></div>`).join('');
  renderPanel();
}
let toastT; function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); }
let banT; function banner(h, m) { const b = $('banner'); b.innerHTML = `<b>${h}</b><span>${m}</span>`; b.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('on'), 7000); }
function feed(m, cls) { const f = $('feed'); const d = document.createElement('div'); d.className = cls; d.textContent = m; f.prepend(d); while (f.children.length > 6) f.lastChild.remove(); setTimeout(() => d.classList.add('old'), 4000); }
function togglePause() { S.paused = !S.paused; $('pause').hidden = !S.paused; }

function endSeason() {
  S.running = false; if (S.hold.length) unload();
  const { t, b } = totals(), eh = envHealth(), sc = score();
  const rows = Object.entries(S.byGear).filter(([, v]) => v.target + v.bycatch > 0 || v.sets).map(([g, v]) => {
    const tot = v.target + v.bycatch; return `<tr><td>${GEAR[g].name}</td><td>${kgFmt(v.target)}</td><td>${kgFmt(v.bycatch)}</td><td>${tot ? Math.round(v.bycatch / tot * 100) : 0}%</td><td>${g === 'trawl' ? Math.round(v.weedLost / WEEDS.length * 100) + '%' : '0%'}</td></tr>`; }).join('');
  const sp = Object.entries(S.totals).map(([k, v]) => `${v.n} ${SPECIES[k].name.toLowerCase()} (${kgFmt(v.kg)})`).join(', ') || 'nothing';
  const lesson = t + b === 0 ? 'You didn\'t land any fish this season. Try lowering the trawl through a school, setting a gillnet across their path, or trolling past a weed mat.' : b > t ? 'You brought in more bycatch than target fish. A few sharks outweigh a whole hold of mackerel, and every one counts against you.'
    : eh < 0.5 ? 'You caught plenty, but the trawl stripped the seaweed. With less habitat, fish come back more slowly and your score is multiplied down.'
    : 'Nice balance: good catch, little bycatch and a healthy sea floor. That is what selective gear and leaving habitat alone looks like.';
  $('endBody').innerHTML = `<h2>Season over</h2><p class="big">Score <b>${sc.toLocaleString()}</b></p>
    <p class="mute">Environment health ${Math.round(eh * 100)}% × (target ${kgFmt(t)} − bycatch ${kgFmt(b)})</p>
    <p>You landed ${sp}.</p>
    <table><tr><th>Gear</th><th>Target</th><th>Bycatch</th><th>Bycatch share</th><th>Seaweed lost</th></tr>${rows || '<tr><td colspan="5">No fishing this season.</td></tr>'}</table>
    <p>${lesson}</p>
    <p class="mute small">Real-world numbers: bottom trawls often have the highest bycatch of any gear, and trolling and pole-and-line among the lowest. Many fisheries now use bycatch reduction devices, closed areas and gear limits to protect habitat.</p>
    <div class="row"><button class="primary" id="again">Play another season</button></div>`;
  $('end').hidden = false; $('hud').hidden = true; $('again').onclick = () => location.reload();
}

// ---------------- start
function startSeason(len) {
  S.len = len; S.running = true; $('start').hidden = true; $('hud').hidden = false;
  banner('Welcome, captain', 'Bring back mackerel and mahi mahi. Sharks and angelfish are bycatch and count against you. Keep the seaweed healthy: your score is multiplied by it.');
  hud();
}
const clock = new THREE.Clock(); let hudT = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), now = clock.elapsedTime;
  if (S.running && !S.paused) {
    const sdt = dt * S.speedUp;
    const fw = updateBoat(sdt); updateGear(sdt, fw); updateGillnets(sdt); updateFish(sdt);
    S.t += sdt; if (S.t >= DAY) { S.t -= DAY; newDay(); }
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
document.querySelectorAll('[data-len]').forEach(b => b.onclick = () => startSeason(SEASONS[b.dataset.len]));

(async function boot() {
  for (const k of Object.keys(SPECIES)) MODELS[k] = await loadModel(SPECIES[k].file).catch(() => null);
  for (let i = 0; i < START.mackerel / 7; i++) spawnSchool(7);
  for (const k of ['mahi', 'shark', 'angel']) for (let i = 0; i < START[k]; i++) spawnFish(k);
  $('loading').hidden = true; $('start').hidden = false;
  requestAnimationFrame(frame);
})();
window.__tr = { keys, step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { const fw = updateBoat(dt); updateGear(dt, fw); updateGillnets(dt); updateFish(dt); } }, S, B, FISH, WEEDS, envHealth, score, startSeason, mainAction, setGillnet, haulNearest, unload, newDay, regrow, endSeason, switchGear };
