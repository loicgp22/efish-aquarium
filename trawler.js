// Trawler: a short top-down classroom fishing game about bycatch and a living sea, from Loic's NetChase / Bycatch Simulator design.
// v2 (classroom): the sea runs a small food web every day (plankton → sardinella → mahi and sharks; seaweed → reef angelfish;
// jellyfish), the water temperature changes it (sardinella move away when warm, warm water holds less oxygen, jellyfish bloom),
// and a teacher can set the class code, temperature, warming, gear, quota, closed reefs and a heat wave.
// Fish with a trawl, gillnets or trolling lines. Bring back sardinella and mahi mahi; sharks and angelfish are bycatch.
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
  len: [12, 24].includes(+Q.get('len')) ? +Q.get('len') : 12, enf: Q.has('enf') ? clampN(+Q.get('enf'), 0, 3) : 2, ind: Q.has('ind') ? Q.get('ind') === '1' : true, preset: Q.get('preset') || '', go: Q.get('go') === '1',
};
if (!CFG.gear.length) CFG.gear = ['trawl', 'gillnet', 'troll'];
function clampN(x, a, b) { return isNaN(x) ? a : Math.max(a, Math.min(b, x)); }
seedFrom(CFG.code);
const rand = (a, b) => a + rnd() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = a => a[Math.floor(rnd() * a.length)];
const TOUCH = matchMedia('(pointer: coarse)').matches;
// ---------------- players: solo, several boats on one screen, or a whole class over the network
const MODE = ['shared', 'host', 'join'].includes(Q.get('mode')) ? Q.get('mode') : 'solo';
const MULTI = MODE === 'shared' || MODE === 'host';       // one big screen shows the whole sea and every boat
const NPLAY = clampN(+(Q.get('players') || 2), 2, 4);
const SEAT = ['face', 'side'].includes(Q.get('seat')) ? Q.get('seat') : (matchMedia('(pointer: coarse)').matches && Math.max(screen.width, screen.height) < 1600 ? 'face' : 'side');   // face: players sit across a tablet lying flat
const NET = Q.get('net') === 'bc' ? 'bc' : 'peer';        // bc = BroadcastChannel (same browser, for testing)
const MYNAME = (Q.get('name') || '').replace(/[<>&"]/g, '').slice(0, 16).trim();
const COLORS = ['#e8403a', '#ffd866', '#4fc3f7', '#c98bff', '#7be0a0', '#ff9f43', '#f78fb3', '#a3e635', '#38bdf8', '#fb7185', '#facc15', '#34d399'];
const colorFor = i => i < COLORS.length ? COLORS[i] : `hsl(${(i * 47) % 360} 80% 62%)`;

// ---------------- rules (from the design doc)
const SPECIES = {
  mackerel: { name: 'Round sardinella', file: 'RoundSardinella', kg: [0.2, 0.5], target: true, len: 1.0, speed: 2.6, depth: [-1.6, -0.8], color: '#7be0a0' },
  mahi: { name: 'Mahi mahi', file: 'MahiMahi', kg: [7, 15], target: true, len: 1.9, speed: 3.2, depth: [-0.9, -0.5], color: '#7be0a0' },
  shark: { name: 'Blue shark', file: 'BlueShark', kg: [40, 180], target: false, len: 4.2, speed: 2.0, depth: [-2.6, -1.4], color: '#ff7a6b' },
  angel: { name: 'Guinean angelfish', file: 'QueenAngelfish', kg: [0.45, 1.36], target: false, len: 0.9, speed: 1.4, depth: [-2.8, -2.0], color: '#ff7a6b' },
  jelly: { name: 'Moon jellyfish', file: null, kg: [0.5, 2], target: false, len: 0.8, speed: 0.35, depth: [-1.3, -0.4], color: '#ff7a6b' },
};
const START = { mackerel: 56, mahi: 12, shark: 3, angel: 30, jelly: 2 };
const CAP = { mackerel: 90, mahi: 18, shark: 5, angel: 38, jelly: 45 };
const GRAPH = [ // live graph lines: % of the starting number
  { k: 'here', label: 'Sardinella here', col: '#7be0a0' }, { k: 'mackerel', label: 'Sardinella (all, incl. moved away)', col: '#7be0a0', dash: [6, 4], thin: true }, { k: 'mahi', label: 'Mahi mahi', col: '#ffd866' },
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
const matBladder = new THREE.SphereGeometry(0.22, 7, 5), matLeaf = new THREE.PlaneGeometry(0.9, 0.32), matStrand = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4).rotateZ(Math.PI / 2);
const matCols = ['#c9a23a', '#a8862a', '#d9b84c', '#8c7a24'].map(c => new THREE.MeshLambertMaterial({ color: c }));
for (let i = 0; i < 4; i++) {
  // a floating sargassum mat: a dark slick underneath, then tangled strands, leaves and air bladders on top
  const m = new THREE.Group(), R = rand(2.2, 3.2);
  let sd = 9301 + i * 4973; const lr = () => (sd = (sd * 16807) % 2147483647) / 2147483647, lrand = (a, b) => a + (b - a) * lr();   // own random numbers, so the sea's layout stays the same
  const slick = new THREE.Mesh(new THREE.CircleGeometry(R * 1.1, 14), new THREE.MeshBasicMaterial({ color: '#5a4a14', transparent: true, opacity: 0.35, depthWrite: false })); slick.rotation.x = -Math.PI / 2; slick.position.y = 0.02; m.add(slick);
  for (let k = 0; k < 46; k++) {
    const a = lrand(0, Math.PI * 2), d = Math.sqrt(lr()) * R, x = Math.cos(a) * d, z = Math.sin(a) * d, t = lr();
    const mesh = t < 0.45 ? new THREE.Mesh(matBladder, matCols[k % 4]) : t < 0.8 ? new THREE.Mesh(matLeaf, matCols[(k + 1) % 4]) : new THREE.Mesh(matStrand, matCols[3]);
    mesh.position.set(x, 0.12 + lrand(0, 0.12), z);
    if (t >= 0.45 && t < 0.8) { mesh.rotation.set(-Math.PI / 2 + lrand(-0.3, 0.3), 0, lrand(0, Math.PI)); mesh.material = matCols[(k + 1) % 4].clone(); mesh.material.side = THREE.DoubleSide; }
    else mesh.rotation.y = lrand(0, Math.PI);
    mesh.scale.setScalar(lrand(0.7, 1.3)); m.add(mesh);
  }
  m.position.set(rand(-10, W - 10), 0.03, rand(-H + 8, H - 8)); m.renderOrder = 6; scene.add(m);
  const tag = document.createElement('div'); tag.className = 'tag weed'; tag.innerHTML = '<i style="background:#c9a23a"></i>Weed mat'; document.getElementById('labels').appendChild(tag); m.userData.tag = tag;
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
function makeBoat(color) {
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 5), new THREE.MeshLambertMaterial({ color })); hull.position.y = 0.2; boat.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.8, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), hull.material); bow.scale.set(1, 0.55, 1); bow.position.set(0, 0.2, 3.3); boat.add(bow);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 4.8), new THREE.MeshLambertMaterial({ color: '#d9c9a3' })); deck.position.y = 0.72; boat.add(deck);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 1.6), new THREE.MeshLambertMaterial({ color: '#f2f0e8' })); cab.position.set(0, 1.4, 0.9); boat.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.15, 1.8), new THREE.MeshLambertMaterial({ color: '#c75b3a' })); roof.position.set(0, 2.1, 0.9); boat.add(roof);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 6, 12, Math.PI), new THREE.MeshLambertMaterial({ color: '#e0a030' })); frame.position.set(0, 0.8, -2.3); boat.add(frame);
  scene.add(boat); return boat;
}
let boat, B;


// gear visuals
function netTex(rep) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.strokeStyle = 'rgba(240,240,230,.85)'; x.lineWidth = 2; for (let i = 0; i <= 32; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 32); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(32, i); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); return t; }
const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
// An otter trawl you can read from above: two warps run from the stern to the otter boards (doors),
// which hold the mouth open; floats lift the headline, bobbins roll the footrope along the seabed,
// and the net funnels back to the cod-end, which swells as the hold fills. The group's position stays
// the centre of the catch area on the seabed, so the fishing rules are unchanged.
function makeTrawl() {
  const g = new THREE.Group(), pivot = new THREE.Group(), sink = new THREE.Group();
  g.add(pivot); pivot.position.set(0, 0, 4.6); pivot.add(sink); sink.position.set(0, 0, -4.6);
  const N = 12, M = 18, pos = [], uv = [], idx = [];
  for (let i = 0; i < N; i++) { const t = i / (N - 1), k = Math.pow(t, 0.8), a = 2.7 + (0.42 - 2.7) * k, b = 0.8 + (0.42 - 0.8) * k, z = 2.2 - 5.6 * t;
    for (let j = 0; j <= M; j++) { const th = j / M * Math.PI * 2; pos.push(Math.cos(th) * a, b + Math.sin(th) * b, z); uv.push(j / M * 9, t * 11); } }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < M; j++) { const p = i * (M + 1) + j, q = p + M + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(idx);
  const body = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: netTex([1, 1]), color: '#fff6d8', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); body.renderOrder = 8; sink.add(body);
  const cod = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ map: netTex([5, 4]), color: '#ff9a3c', transparent: true, opacity: 0.95, depthWrite: false })); cod.position.set(0, 0.45, -3.75); cod.scale.set(1, 0.9, 1.5); cod.renderOrder = 9; sink.add(cod);
  const fMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' }), bMat = new THREE.MeshBasicMaterial({ color: '#2a2f33' }), floats = [];
  for (let j = 0; j < 7; j++) { const th = (20 + j * 140 / 6) * Math.PI / 180;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), fMat); f.position.set(Math.cos(th) * 2.7, 0.8 + Math.sin(th) * 0.8, 2.2); f.userData.x = f.position.x; sink.add(f); floats.push(f);
    const r = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), bMat); r.position.set(Math.cos(th) * 2.7, 0.8 - Math.sin(th) * 0.8, 2.25); r.userData.x = r.position.x; sink.add(r); floats.push(r); }
  const dMat = new THREE.MeshLambertMaterial({ color: '#e2622c' }), doors = [], bridles = [], rope = new THREE.LineBasicMaterial({ color: 0xf2ead2, transparent: true, opacity: 0.95 }), warps = [];
  for (const sd of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 1.3), dMat); d.position.set(sd * 3.5, 0.5, 3.3); d.rotation.y = -sd * 0.42; sink.add(d); doors.push(d);
    const br = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sd * 3.5, 0.85, 3.3), new THREE.Vector3(sd * 2.6, 1.25, 2.2), new THREE.Vector3(sd * 3.5, 0.15, 3.3), new THREE.Vector3(sd * 2.6, 0.2, 2.2)]);
    const bl = new THREE.LineSegments(br, rope); sink.add(bl); bridles.push(bl);
    const w = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), rope); w.frustumCulled = false; pivot.add(w); warps.push(w);
  }
  const puffs = [];
  for (let i = 0; i < 10; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.7, 12), new THREE.MeshBasicMaterial({ color: '#cdb98c', transparent: true, opacity: 0, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.visible = false; p.renderOrder = 7; scene.add(p); puffs.push({ m: p, t: 9 }); }
  g.userData = { pivot, sink, body, cod, floats, doors, bridles, warps, puffs, k: 0, h: null, last: performance.now(), puffT: 0 };
  g.visible = false; scene.add(g); return g;
}
function trawlVisual(net, fw, on) {
  const u = net.userData, now = performance.now(), dt = Math.min(0.1, Math.max(0.001, (now - u.last) / 1000)); u.last = now;
  u.k += ((on ? 1 : 0) - u.k) * (1 - Math.exp(-dt * (on ? 2.4 : 3.2))); if (!on && u.k < 0.03) u.k = 0;
  net.visible = u.k > 0;
  for (const p of u.puffs) { if (!p.m.visible) continue; p.t += dt; const a = p.t / 2.4; if (a >= 1) { p.m.visible = false; continue; } p.m.scale.setScalar(1 + a * 2.2); p.m.material.opacity = 0.34 * (1 - a); }
  if (!net.visible) { u.h = null; return; }
  net.position.copy(B.pos).addScaledVector(fw, -7); net.position.y = Math.max(depthAt(net.position.x, net.position.z) + 0.15, -3.9); net.rotation.y = B.heading;
  // the net trails: on a turn it swings wide, then follows the boat round
  if (u.h === null) u.h = B.heading; let dh = B.heading - u.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); u.h += dh * (1 - Math.exp(-dt * 1.5));
  let lag = u.h - B.heading; lag = clamp(Math.atan2(Math.sin(lag), Math.cos(lag)), -0.7, 0.7); u.pivot.rotation.y = lag;
  // shooting and hauling: the net sinks from the surface to the seabed and comes back up
  const e = u.k * u.k * (3 - 2 * u.k), top = -0.25 - net.position.y; u.sink.position.y = (1 - e) * top;
  const sp = clamp(Math.abs(B.speed) / 4, 0, 1), tt = now / 1000;
  u.body.scale.set(0.55 + 0.45 * e, 1, 0.82 + 0.22 * sp); u.sink.rotation.y = Math.sin(tt * 1.3) * 0.05 * sp;
  for (const d of u.doors) d.position.x = Math.sign(d.position.x) * (1.9 + 1.6 * e);
  const mw = 0.55 + 0.45 * e; u.floats.forEach(f => { f.position.x = f.userData.x * mw; });
  for (const bl of u.bridles) bl.scale.x = (1.9 + 1.6 * e) / 3.5;
  const full = clamp(S.holdKg / (S.holdCap || 900), 0, 1); u.cod.scale.set(1 + 1.1 * full, 0.9 + 0.7 * full, 1.5 + 0.9 * full);
  const sy = 0.95 - net.position.y;   // the stern gallows, seen from the seabed
  u.warps.forEach((w, i) => { const sd = i ? 1 : -1, d = u.doors[i], a = w.geometry.attributes.position; a.setXYZ(0, sd * 0.75, sy, 0.1); a.setXYZ(1, d.position.x, d.position.y + 0.45 + u.sink.position.y, d.position.z - 4.6); a.needsUpdate = true; });
  // on the bottom and moving: the doors and footrope kick up sediment
  u.puffT -= dt;
  if (on && e > 0.9 && sp > 0.15 && u.puffT <= 0) { u.puffT = 0.22; const p = u.puffs.find(q => !q.m.visible);
    if (p) { const s = Math.random() < 0.5 ? -1 : 1, c = Math.cos(B.heading + lag), sn = Math.sin(B.heading + lag), lx = s * (1.5 + Math.random() * 2), lz = 2.6 - 4.6;
      const px = B.pos.x - fw.x * 2.4, pz = B.pos.z - fw.z * 2.4; p.m.position.set(px + lx * c + lz * sn, net.position.y + 0.12, pz - lx * sn + lz * c); p.t = 0; p.m.visible = true; p.m.scale.setScalar(1); } }
}
function makeGearVis() {
  const trawlNet = makeTrawl();
  const trollLines = new THREE.Group(); scene.add(trollLines); trollLines.visible = false;
for (const s of [-1, 1]) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(s * 1, 0.5, -1), new THREE.Vector3(s * 3, 0, -9)]); trollLines.add(new THREE.Line(g, lineMat)); const lure = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5fa0' })); lure.position.set(s * 3, -0.1, -9); trollLines.add(lure); }
  return { trawlNet, trollLines };
}
let trawlNet, trollLines, GILLNETS = [];

function gillnetMesh(len) {
  const g = new THREE.Group(); const net = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), new THREE.MeshBasicMaterial({ map: netTex([10, 3]), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  net.position.y = -1.3; g.add(net);
  for (let i = 0; i <= 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshLambertMaterial({ color: '#ff8a2e' })); f.position.set(-len / 2 + len * i / 6, 0.05, 0); g.add(f); }
  scene.add(g); return g;
}
let NETID = 1;
function setGillnet() {
  if (GILLNETS.filter(g => !g.hauled).length >= 2) return toast('You can only have 2 gillnets in the water. Haul one first.');
  if (inClosed(B.pos.x, B.pos.z)) { if (!CFG.enf) return toast('Closed area: you can\'t set a net over the reefs.'); toast('This is a closed area. Setting a net here is against the rules: if the patrol sees it, you\'ll be in trouble.'); }
  const len = 10, dir = new THREE.Vector3(Math.cos(B.heading), 0, -Math.sin(B.heading)); // across the boat's path
  const g = gillnetMesh(len);
  g.position.copy(B.pos).addScaledVector(new THREE.Vector3(Math.sin(B.heading), 0, Math.cos(B.heading)), -4); g.position.y = 0;
  g.rotation.y = B.heading;
  GILLNETS.push({ g, dir, len, catch: [], hauled: false, set: S.day, id: NETID++ });
  stats('gillnet').sets++; toast('Gillnet set. Come back later and haul it.');
}

// ---------------- fish populations
const FISH = []; let FISHID = 1;
function spawnFish(kind, near) {
  const sp = SPECIES[kind], f = makeFish(kind);
  let p;
  if (near) p = near.clone().add(new THREE.Vector3(rand(-3, 3), 0, rand(-3, 3)));
  else if (kind === 'angel') { const r = pick(REEFS); p = new THREE.Vector3(r.x + rand(-r.r, r.r) * 0.7, 0, r.z + rand(-r.r, r.r) * 0.7); }
  else if (kind === 'mahi') { const m = pick(MATS).mesh.position; p = new THREE.Vector3(m.x + rand(-4, 4), 0, m.z + rand(-4, 4)); }
  else p = new THREE.Vector3(rand(-W + 20, W - 4), 0, rand(-H + 4, H - 4));
  p.y = rand(sp.depth[0], sp.depth[1]);
  f.holder.position.copy(p);
  const a = { id: FISHID++, kind, sp, ...f, vel: new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(sp.speed * 0.5), goal: p.clone(), t: rand(0, 4), school: null, home: null, kg: rand(sp.kg[0], sp.kg[1]), caught: false };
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
// fishing state that belongs to each boat; S.gear, S.hold … read and write the current boat (CUR)
const PKEYS = ['gear', 'active', 'hold', 'holdKg', 'trawlKg', 'totals', 'byGear', 'damage', 'clog', 'quotaHit', 'offences', 'fines', 'seized', 'rep', 'roleActs', 'banUntil', 'fed', 'overKg'];
const newSt = () => ({ gear: 'trawl', active: false, hold: [], holdKg: 0, trawlKg: 0, totals: {}, byGear: {}, damage: 0, clog: 0, quotaHit: false, offences: 0, fines: 0, seized: 0, rep: 1, roleActs: 0, banUntil: 0, fed: 0, overKg: 0 });
const PLAYERS = []; let CUR = null, ACTOR = null;
for (const k of PKEYS) { delete S[k]; Object.defineProperty(S, k, { get() { return CUR.st[k]; }, set(v) { CUR.st[k] = v; }, enumerable: true }); }
function use(p) { CUR = p; B = p.B; boat = p.boat; trawlNet = p.trawlNet; trollLines = p.trollLines; GILLNETS = p.GILLNETS; }
function addPlayer(name, color, opt = {}) {
  const i = opt.ghost ? -1 : PLAYERS.length, g = makeGearVis(), bt = makeBoat(color);
  const pos = new THREE.Vector3(DOCK.x + 6 + Math.floor(Math.max(0, i) / 6) * 4, 0, ((Math.max(0, i) % 6) - 2.5) * 3.2 * (i < 0 ? 0 : 1));
  const p = { i, name, color, boat: bt, trawlNet: g.trawlNet, trollLines: g.trollLines, GILLNETS: [], B: { pos, heading: Math.PI / 2, speed: 0, target: null }, st: newSt(), ctl: { turn: 0, thr: 0, joy: null }, conn: opt.conn || null, ghost: !!opt.ghost };
  bt.position.copy(pos); bt.rotation.y = Math.PI / 2;
  if (opt.ghost) { bt.visible = false; return p; }
  p.baseColor = color; PLAYERS.push(p); if (MULTI || MODE === 'join') addLabel(p); return p;
}
function setRole(p, role) {
  role = ['fisher', 'patrol', 'ngo', 'sci'].includes(role) ? role : 'fisher'; p.role = role; const col = role === 'fisher' ? p.baseColor || p.color : ROLES[role].col; p.color = col;
  const hull = p.boat.children[0]; if (hull) hull.material.color.set(col);
  if (p.label) { p.label.style.borderColor = col; p.label.innerHTML = `<i style="background:${col}"></i>${role === 'fisher' ? '' : (role === 'patrol' ? 'Patrol' : role === 'ngo' ? 'Guardians' : 'Science') + ' · '}${p.name}`; }
}
function stats(g) { return S.byGear[g] || (S.byGear[g] = { target: 0, bycatch: 0, sets: 0, weedLost: 0 }); }
const kgFmt = k => k >= 1000 ? (k / 1000).toFixed(1) + ' t' : k < 10 && k > 0 ? k.toFixed(1) + ' kg' : Math.round(k) + ' kg';
function totals() { let t = 0, b = 0; for (const [k, v] of Object.entries(S.totals)) (SPECIES[k].target ? (t += v.kg) : (b += v.kg)); return { t, b }; }
function score() { const { t, b } = totals(); return Math.round(envHealth() * (t - b) * (S.rep || 1) - (S.fines || 0)); }

function quotaLeft() { if (!CFG.quota) return Infinity; let t = 0; for (const c of S.hold) if (SPECIES[c.kind].target) t += c.kg; for (const [k, v] of Object.entries(S.totals)) if (SPECIES[k].target) t += v.kg; return CFG.quota - t; }
function addCatch(f, gear) {
  if (f.caught) return; removeFish(f);
  if (f.kind === 'jelly') { S.clog = (S.clog || 0) + 1; if (S.clog % 4 === 1) toast('Jellyfish in the net! They clog it and slow you down.'); }
  S.hold.push({ kind: f.kind, kg: f.kg, gear });
  S.holdKg += f.kg;
  const g = stats(gear); if (f.sp.target) g.target += f.kg; else g.bycatch += f.kg;
  feed((f.sp.target ? '+ ' : 'Bycatch: ') + f.sp.name + ' ' + kgFmt(f.kg), f.sp.target ? 'ok' : 'bad');
  if (S.holdKg > S.holdCap) { toast('The hold is full! Go back to the dock to unload.'); }
  if (f.sp.target && quotaLeft() < 0 && S.quotaHit) S.overKg += f.kg;
  if (f.sp.target && quotaLeft() <= 0 && !S.quotaHit) { S.quotaHit = true; if (!CFG.enf) { S.active = false; renderPanel(); banner('Quota reached', 'You have caught your ' + kgFmt(CFG.quota) + ' of target fish. Fishing is over for this season: head back and unload.'); } else banner('Quota reached', 'You have caught your ' + kgFmt(CFG.quota) + ' of target fish. Any more is over the quota and against the rules. The patrol can inspect your hold.'); }
}

// ---------------- update
function updateBoat(dt) {
  let { turn, thr } = ctlInput(CUR);
  if (S.banUntil && dayF() < S.banUntil) { turn = 0; thr = 0; B.target = null; S.active = false; }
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
  gearVisual(fw);
  return fw;
}
function gearVisual(fw) {
  // gear follows the boat
  trawlVisual(trawlNet, fw, S.active && S.gear === 'trawl');
  trollLines.visible = S.active && S.gear === 'troll'; trollLines.position.copy(B.pos); trollLines.rotation.y = B.heading;
}
const KEYMAP = [['w', 'a', 's', 'd', 'e'], ['arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'enter'], ['i', 'j', 'k', 'l', 'o'], ['t', 'f', 'g', 'h', 'y']];
function ctlInput(p) {
  let turn = 0, thr = 0; const K = keys;
  if (MODE === 'solo' || MODE === 'join') {
    if (K.has('a') || K.has('arrowleft')) turn += 1; if (K.has('d') || K.has('arrowright')) turn -= 1;
    if (K.has('w') || K.has('arrowup')) thr += 1; if (K.has('s') || K.has('arrowdown')) thr -= 0.5;
    return { turn, thr };
  }
  if (MODE === 'shared') {
    const m = KEYMAP[p.i];
    if (m) { if (K.has(m[1])) turn += 1; if (K.has(m[3])) turn -= 1; if (K.has(m[0])) thr += 1; if (K.has(m[2])) thr -= 0.5; }
    const j = p.ctl.joy;   // on-screen stick: push it the way you want the boat to go (north is up)
    if (j && Math.hypot(j.x, j.y) > 0.15) { let dy = Math.atan2(j.x, j.y) - p.B.heading; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); turn = clamp(dy * 2, -1, 1); thr = Math.min(1, Math.hypot(j.x, j.y)) * (Math.cos(dy) > -0.2 ? 1 : 0.35); }
    return { turn, thr };
  }
  return { turn: p.ctl.turn || 0, thr: p.ctl.thr || 0 };   // host: what the student's device sent
}
const inClosed = (x, z) => CFG.closed && REEFS.some(r => Math.hypot(x - r.x, z - r.z) < r.r + 1.5);
function updateGear(dt, fw) {
  if (CUR.role && CUR.role !== 'fisher') { S.active = false; return; }
  if (!S.active) return;
  if (S.gear === 'trawl' && inClosed(trawlNet.position.x, trawlNet.position.z)) { if (!CFG.enf) { S.active = false; renderPanel(); toast('Closed area: no fishing over the reefs. The trawl is up.'); return; } if (!CUR.warnedClosed || performance.now() - CUR.warnedClosed > 20000) { CUR.warnedClosed = performance.now(); toast('You are trawling in a closed area. That breaks the rules: watch out for the patrol.'); } }
  if (S.gear === 'trawl') {
    const c = trawlNet.position, right = new THREE.Vector3(fw.z, 0, -fw.x);
    for (const f of FISH) { if (f.caught) continue; const d = f.holder.position.clone().sub(c); if (Math.abs(d.dot(fw)) < 3.5 && Math.abs(d.dot(right)) < 3.2) { addCatch(f, 'trawl'); S.trawlKg += f.kg; } }
    if (Math.abs(B.speed) > 0.5) for (const w of WEEDS) { if (w.s < 0.15) continue; const d = new THREE.Vector3(w.x - c.x, 0, w.z - c.z); if (Math.abs(d.dot(fw)) < 3.5 && Math.abs(d.dot(right)) < 3.2 && c.y < w.y + 1.2) { const before = w.s; w.s = Math.max(0, w.s - dt * 2.2); stats('trawl').weedLost += before - w.s; if (w.s < 0.15 && before >= 0.15) S.damage++; } }
  } else if (S.gear === 'troll' && Math.abs(B.speed) > 2.5) {
    for (const s of [-1, 1]) {
      const lure = B.pos.clone().addScaledVector(fw, -9).add(new THREE.Vector3(fw.z, 0, -fw.x).multiplyScalar(s * 3));
      if (inClosed(lure.x, lure.z) && !CFG.enf) continue;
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
    let away = null, flee = false; for (const q of PLAYERS) { const d = sc.c.clone().sub(q.B.pos); d.y = 0; if (d.length() < 5 && Math.abs(q.B.speed) > 4.5) { away = d; flee = true; break; } }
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
      // sharks hunt sardinella now and then (they are part of the food web, not just bycatch)
      if (f.kind === 'shark') { const prey = FISH.find(o => !o.caught && o.kind === 'mackerel' && !o.inNet && o.holder.position.distanceTo(p) < 3); if (prey && rnd() < dt * 0.15) removeFish(prey); }
    }
    f.vel.lerp(desired, 1 - Math.exp(-dt * 1.5)); p.addScaledVector(f.vel, dt);
    p.x = clamp(p.x, -W + 14, W); p.z = clamp(p.z, -H, H); p.y = clamp(p.y, Math.max(depthAt(p.x, p.z) + 0.3, -4), -0.35);
    const h = Math.hypot(f.vel.x, f.vel.z); if (h > 0.05) f.holder.rotation.y = THREE.MathUtils.lerp(f.holder.rotation.y, f.holder.rotation.y + Math.atan2(Math.sin(Math.atan2(f.vel.x, f.vel.z) - f.holder.rotation.y), Math.cos(Math.atan2(f.vel.x, f.vel.z) - f.holder.rotation.y)), 1 - Math.exp(-dt * 4));
    if (f.holder.userData.mixer) f.holder.userData.mixer.update(dt);
    if (f.holder.userData.bell) { const k = 1 + 0.12 * Math.sin(performance.now() / 400 + f.kg * 9); f.holder.userData.bell.scale.set(k, 2 - k, k); }
    // sonar: highlight fish near the boat
    const near = PLAYERS.some(q => Math.hypot(p.x - q.B.pos.x, p.z - q.B.pos.z) < 12); f.ring.visible = near; if (near) f.ring.position.set(p.x, 0.05, p.z);
  }
  for (const m of MATS) { m.mesh.position.y = 0.03 + Math.sin(performance.now() / 900 + m.vel.x * 9) * 0.05; m.mesh.rotation.y += m.vel.y * dt * 0.05; m.mesh.position.x += m.vel.x * dt; m.mesh.position.z += m.vel.y * dt; if (Math.abs(m.mesh.position.x) > W - 6) m.vel.x *= -1; if (Math.abs(m.mesh.position.z) > H - 6) m.vel.y *= -1; if (m.mesh.position.x < -10) m.vel.x = Math.abs(m.vel.x); }
}

// each new day the sea takes one step
function newDay() {
  if (E.shiftDays > 0 && --E.shiftDays === 0) { E.shift = 0; banner('Back to normal', 'The water temperature is settling back.'); }
  if (CFG.heat && !E.heatDone && S.day + 1 === Math.ceil(S.len / 2)) heatWave();
  S.day++;
  ecoDay(); villageDay(); npcDay(); record();
  if (S.day > S.len) return endSeason();
  feed('Day ' + S.day + ' of ' + S.len + ' · ' + temp().toFixed(1) + ' °C', 'info');
}
function heatWave() { E.heatDone = true; E.shift = 3; E.shiftDays = 3; event('heat', 'Heat wave!', 'The sea is 3 °C warmer for the next 3 days. Watch the oxygen, the sardinella and the jellyfish.', 1); }
function coldSnap() { E.shift = -3; E.shiftDays = 3; event('cold', 'Cold snap', 'The sea is 3 °C cooler for the next 3 days.', 1); }

// ---------------- the living sea: food web + temperature (one step per in-game day)
const E = { plankton: 0.85, away: 0, O: 1, shift: 0, shiftDays: 0, hist: [], events: [], cool: {}, s0: null, peakJ: 0, prev: [], fishKill: 0, heatDone: false, maxT: 0, minT: 99 };
const dayF = () => S.day - 1 + S.t / DAY;
function temp() { return CFG.temp + CFG.warm * dayF() / Math.max(1, S.len - 1) + E.shift; }
const oxygen = T => clamp(1 - 0.055 * (T - 20), 0.45, 1);        // warm water holds less oxygen
const presence = T => clamp(1 - (T - 21) / 4, 0.12, 1);         // sardinella are a cool-water fish: they leave as it warms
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
  // plankton: grows, is eaten by sardinella and jellyfish; very warm water slows it down
  E.plankton = clamp(E.plankton + 0.55 * E.plankton * (1 - E.plankton) * (T > 25 ? 0.6 : 1) - 0.0022 * M * E.plankton - 0.007 * nJ * E.plankton, 0.05, 1);
  // mackerel: born from plankton, eaten by mahi and sharks
  const mBirth = Math.max(0, Math.round(0.5 * O * E.plankton * M * (1 - M / CAP.mackerel)));
  const eatMahi = Math.round(nMa * 0.36 * nM / (nM + 25)), eatShark = Math.round(nS * 0.8 * nM / (nM + 25));
  // mahi need about 3 sardinella each; sharks eat sardinella and mahi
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
  // range shift: move sardinella away to cooler/deeper water (or back) to match the temperature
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
  if (T > 21 && now.here < now.mackerel * 0.85) event('shift', 'Sardinella are moving away', 'The water is ' + T.toFixed(1) + ' °C. Round sardinella like cooler water, so ' + E.away + ' have moved north and deeper. Fewer here for you, the mahi and the sharks.', 4);
  if (O < 0.85) event('oxy', 'Warm water, less oxygen', 'Oxygen is down to ' + Math.round(O * 100) + '%. Fish swim slower and spread out; they are harder to find and grow more slowly.', 4);
  if (dM <= -30) event('mackDown', 'Sardinella down ' + (-dM) + '%', 'Less food for mahi and sharks: they will go hungry or leave. Plankton has fewer grazers, which helps jellyfish.', 3);
  if (dM >= 20 && (now.mahi + now.shark) < (E.s0.mahi + E.s0.shark) * 0.7) event('mackUp', 'Sardinella up ' + dM + '%', 'With fewer mahi and sharks eating them, more young sardinella survive.', 3);
  if (now.mahi && now.mackerel / now.mahi < 1.5) event('mahiHungry', 'Mahi are going hungry', 'There are not enough sardinella for the mahi mahi to eat. Expect their numbers to drop.', 4);
  if (dMa <= -30) event('mahiDown', 'Mahi down ' + (-dMa) + '%', 'Mahi eat sardinella. Fewer mahi means more sardinella survive, for now.', 4);
  if (now.jelly >= 15) event('bloom', 'Jellyfish bloom!', 'Warm water and fewer fish eating plankton let jellyfish take over. They clog nets and eat fish eggs and larvae.', 5);
  if (now.weed < 0.5) event('weed', 'Seaweed below half', 'The reefs are losing their seaweed. Angelfish lose their homes and will not breed.', 4);
  if (dA <= -25) event('angelDown', 'Angelfish down ' + (-dA) + '%', 'Reef fish depend on healthy seaweed. Trawling the reefs and heat both hurt them.', 4);
}

// ---------------- dock
function atDock() { return B.pos.distanceTo(DOCK) < 9; }
function unload() {
  if (!S.hold.length) return toast('Nothing to unload.');
  for (const c of S.hold) { const t = S.totals[c.kind] || (S.totals[c.kind] = { n: 0, kg: 0 }); t.n++; t.kg += c.kg; }
  let tk = 0, bk = 0; for (const c of S.hold) (SPECIES[c.kind].target ? (tk += c.kg) : (bk += c.kg));
  const kg = S.holdKg; S.hold = []; S.holdKg = 0; S.trawlKg = 0; S.clog = 0;
  VIL.landed += tk; S.fed += tk;
  if (tk > 20 && bk / (tk + bk) < 0.1 && (S.rep || 1) < 1.3) { S.rep = Math.min(1.3, (S.rep || 1) + 0.05); toast('Unloaded ' + kgFmt(kg) + '. Low bycatch: the market buys it with an eco-label, and your reputation goes up.'); }
  else toast('Unloaded ' + kgFmt(kg) + ' (' + kgFmt(tk) + ' for the village).');
}
function switchGear(g) {
  if (!CFG.gear.includes(g)) return toast('Your teacher has not allowed that gear this season.');
  if (!atDock()) return toast('You switch gear at the dock.');
  if (S.hold.length) unload();
  S.gear = g; S.active = false; renderPanel(); toast(GEAR[g].name + ': ' + GEAR[g].how);
}

// ---------------- UI
const keys = new Set();
addEventListener('keydown', e => { const k = e.key.toLowerCase(); keys.add(k); if (S.running && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); if (k === ' ' && S.running && !MULTI) act('main'); if (MODE === 'shared' && S.running) { const pi = KEYMAP.findIndex(m => m[4] === k); if (pi >= 0 && PLAYERS[pi]) { e.preventDefault(); doAct(PLAYERS[pi], 'main'); } } if (k === 'escape' && S.running) togglePause(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
canvas.addEventListener('pointerdown', e => {
  if (!S.running || S.paused || MULTI) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const p = new THREE.Vector3(); if (ray.ray.intersectPlane(plane, p)) steerTo(p);
});
function steerTo(p) { p.x = clamp(p.x, -W, W); p.z = clamp(p.z, -H, H); B.target = p; marker.position.set(p.x, 0.06, p.z); marker.visible = true; if (MODE === 'join') netSend(JOIN.conn, { t: 'tgt', x: +p.x.toFixed(2), z: +p.z.toFixed(2) }); }

// ---------------- mini map: the whole fishing ground, north up; fish only within sonar range
const MINI = { pad: 3 };
function miniXY(x, z, cw, ch) { return [(x + W + MINI.pad) / (2 * (W + MINI.pad)) * cw, (z + H + MINI.pad) / (2 * (H + MINI.pad)) * ch]; }
function drawMini() {
  const cv = $('miniMap'); if (!cv || MULTI || $('hud').hidden) return;
  const cx = cv.getContext('2d'), cw = cv.width, ch = cv.height, sc = cw / (2 * (W + MINI.pad));
  const P = (x, z) => miniXY(x, z, cw, ch);
  cx.clearRect(0, 0, cw, ch);
  cx.fillStyle = '#0e3a4d'; cx.fillRect(0, 0, cw, ch);
  // reefs and closed areas
  for (const r of REEFS) {
    const [x, y] = P(r.x, r.z);
    cx.fillStyle = 'rgba(110,170,100,.42)'; cx.beginPath(); cx.arc(x, y, r.r * sc, 0, 7); cx.fill();
    if (CFG.closed) { cx.fillStyle = 'rgba(255,80,80,.13)'; cx.beginPath(); cx.arc(x, y, (r.r + 1.5) * sc, 0, 7); cx.fill(); cx.setLineDash([5, 4]); cx.strokeStyle = '#ff6b6b'; cx.lineWidth = 2; cx.stroke(); cx.setLineDash([]); }
  }
  // weed mats (mahi hang around them)
  cx.fillStyle = '#c9a24a';
  for (const m of MATS) { const [x, y] = P(m.mesh.position.x, m.mesh.position.z); cx.fillRect(x - 4, y - 4, 8, 8); }
  // island, dock and village
  { const [x, y] = P(DOCK.x - 6, 0); cx.fillStyle = '#5f9e4a'; cx.beginPath(); cx.arc(x, y, 9 * sc, 0, 7); cx.fill(); cx.fillStyle = '#c75b3a'; cx.fillRect(x - 5, y - 5, 10, 10); }
  { const [x, y] = P(DOCK.x - 1, 0); cx.fillStyle = '#8a6a45'; cx.fillRect(x - 3.5 * sc, y - 3, 7 * sc, 6); }
  // gillnets
  cx.strokeStyle = '#ffb347'; cx.lineWidth = 3;
  const nets = MODE === 'join' ? [...JOIN.nets.values()].map(g => g.position) : PLAYERS.flatMap(q => q.GILLNETS.filter(n => !n.hauled).map(n => n.g.position));
  for (const g of nets) { const [x, y] = P(g.x, g.z); cx.beginPath(); cx.moveTo(x - 6, y); cx.lineTo(x + 6, y); cx.stroke(); }
  // fish inside sonar range
  if (CUR) {
    const [bx, by] = P(CUR.B.pos.x, CUR.B.pos.z);
    cx.strokeStyle = 'rgba(127,208,255,.45)'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(bx, by, 12 * sc, 0, 7); cx.stroke();
    for (const f of FISH) {
      if (f.caught || !f.holder) continue; const fp = f.holder.position;
      if (Math.hypot(fp.x - CUR.B.pos.x, fp.z - CUR.B.pos.z) > 12) continue;
      const [x, y] = P(fp.x, fp.z); cx.fillStyle = f.sp.target ? '#7be0a0' : '#ff7a6b'; cx.beginPath(); cx.arc(x, y, f.kind === 'shark' ? 4 : 2.6, 0, 7); cx.fill();
    }
  }
  // other boats: computer boats and classmates
  const tri = (x, y, h, s, col, edge) => { const dx = Math.sin(h), dy = Math.cos(h); cx.fillStyle = col; cx.beginPath(); cx.moveTo(x + dx * s, y + dy * s); cx.lineTo(x - dx * s * 0.7 + dy * s * 0.6, y - dy * s * 0.7 - dx * s * 0.6); cx.lineTo(x - dx * s * 0.7 - dy * s * 0.6, y - dy * s * 0.7 + dx * s * 0.6); cx.closePath(); cx.fill(); if (edge) { cx.strokeStyle = edge; cx.lineWidth = 1.5; cx.stroke(); } };
  for (const n of NPCS) {
    if (!n.mesh.visible || n.hidden) continue; const [x, y] = P(n.pos.x, n.pos.z);
    if (n.type === 'factory') tri(x, y, n.heading, 11, '#2b2f33', '#ffffff');
    else tri(x, y, n.heading, 7, ROLES[n.type].col, '#ffffff');
  }
  for (const q of PLAYERS) { if (q === CUR || q.ghost) continue; const [x, y] = P(q.B.pos.x, q.B.pos.z); tri(x, y, q.B.heading, 7, q.color, '#0b1f2a'); }
  // you
  if (CUR) {
    const [x, y] = P(CUR.B.pos.x, CUR.B.pos.z);
    if (B.target) { const [tx, ty] = P(B.target.x, B.target.z); cx.strokeStyle = '#ffd866'; cx.lineWidth = 2; cx.setLineDash([3, 4]); cx.beginPath(); cx.moveTo(x, y); cx.lineTo(tx, ty); cx.stroke(); cx.setLineDash([]); cx.beginPath(); cx.arc(tx, ty, 5, 0, 7); cx.stroke(); }
    tri(x, y, CUR.B.heading, 10, '#ffd866', '#0b1f2a');
  }
  cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 2; cx.strokeRect(1, 1, cw - 2, ch - 2);
}
$('miniMap').addEventListener('pointerdown', e => {
  e.stopPropagation(); if (!S.running || S.paused || MULTI || !CUR) return;
  const r = e.currentTarget.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
  steerTo(new THREE.Vector3(u * 2 * (W + MINI.pad) - W - MINI.pad, 0, v * 2 * (H + MINI.pad) - H - MINI.pad));
});
function miniToggle() { $('mini').classList.toggle('big'); }
$('miniBig').addEventListener('click', miniToggle);
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'm' && MODE !== 'shared' && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) miniToggle(); });
const marker = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 24), new THREE.MeshBasicMaterial({ color: '#ffd866', depthTest: false })); marker.rotation.x = -Math.PI / 2; marker.renderOrder = 11; marker.visible = false; scene.add(marker);

function mainAction() {
  if (CUR.role && CUR.role !== 'fisher') return roleAction(CUR);
  if (S.banUntil && dayF() < S.banUntil) return toast('You are banned from fishing until tomorrow.');
  if (S.quotaHit && !CFG.enf) return toast('Quota reached: no more fishing this season.');
  if (S.gear === 'gillnet') return setGillnet();
  S.active = !S.active;
  if (S.active) stats(S.gear).sets++;
  if (!S.active && S.gear === 'trawl') { feed('Trawl hauled: ' + kgFmt(S.trawlKg), 'info'); S.trawlKg = 0; }
  renderPanel();
}
function renderPanel() {
  if (MULTI) return;
  const g = S.gear, dock = atDock();
  if (CUR.role && CUR.role !== 'fisher') { $('gearName').textContent = ROLES[CUR.role].name; $('bMain').textContent = ROLES[CUR.role].act; $('bHaul').hidden = true; $('dock').hidden = true; return; }
  $('gearName').textContent = GEAR[g].name;
  $('bMain').textContent = g === 'trawl' ? (S.active ? 'Haul up trawl' : 'Lower trawl') : g === 'troll' ? (S.active ? 'Reel in lines' : 'Lines out') : 'Set gillnet';
  $('bHaul').hidden = g !== 'gillnet';
  $('dock').hidden = !dock;
  document.querySelectorAll('[data-gear]').forEach(b => b.classList.toggle('on', b.dataset.gear === g));
}
function hud() {
  if (MULTI) return classHud();
  const { t, b } = totals(), eh = envHealth();
  $('hDay').textContent = 'Day ' + S.day + ' / ' + S.len;
  $('hDayBar').style.width = Math.round(S.t / DAY * 100) + '%';
  $('hEnv').textContent = Math.round(eh * 100) + '%'; $('hEnvBar').style.width = Math.round(eh * 100) + '%'; $('hEnvBar').className = eh < 0.5 ? 'low' : '';
  $('hHold').textContent = kgFmt(S.holdKg) + ' / ' + kgFmt(S.holdCap); $('hHoldBar').style.width = Math.min(100, S.holdKg / S.holdCap * 100) + '%';
  $('hScore').textContent = score().toLocaleString(); $('hVil').textContent = vilText(); if (CUR.role && CUR.role !== 'fisher') $('hScore').textContent = CUR.st.roleActs + (CUR.role === 'patrol' ? ' caught' : CUR.role === 'ngo' ? ' reports' : ' surveys');
  $('hCatch').textContent = kgFmt(t); $('hBy').textContent = kgFmt(b);
  const pl = Object.keys(SPECIES).map(k => `<div><span class="dot" style="background:${SPECIES[k].color}"></span>${SPECIES[k].name}<b>${count(k)}${k === 'mackerel' && E.away ? ' <span class="mute">(+' + E.away + ' moved away)</span>' : ''}</b></div>`).join('');
  $('pops').innerHTML = pl; $('pops2').innerHTML = pl;
  const T = temp(), O = oxygen(T); E.O = O;
  $('hT').textContent = T.toFixed(1) + ' °C'; $('hTBar').style.width = clamp((T - 12) / 18 * 100, 4, 100) + '%';
  $('hO').textContent = Math.round(O * 100) + '%'; $('hOBar').style.width = Math.round(O * 100) + '%'; $('hOBar').style.background = O < 0.75 ? 'var(--bad)' : O < 0.9 ? 'var(--acc)' : '#7fd0ff';
  drawGraph($('graph'), false);
  renderPanel();
}
let toastT; function toast(m) { if (ACTOR && ACTOR.conn) return netSend(ACTOR.conn, { t: 'toast', m }); if (MULTI && ACTOR) m = ACTOR.name + ': ' + m; const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); }
let banT; function banner(h, m) { if (ACTOR && ACTOR.conn) return netSend(ACTOR.conn, { t: 'banner', h, m }); if (MODE === 'host' && !ACTOR) netAll({ t: 'banner', h, m }); if (MULTI && ACTOR) h = ACTOR.name + ': ' + h; const b = $('banner'); b.innerHTML = `<b>${h}</b><span>${m}</span>`; b.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('on'), 7000); }
function feed(m, cls) { if (ACTOR && ACTOR.conn) return netSend(ACTOR.conn, { t: 'feed', m, c: cls }); if (MULTI && ACTOR) m = ACTOR.name + ' · ' + m; const f = $('feed'); const d = document.createElement('div'); d.className = cls; d.textContent = m; f.prepend(d); while (f.children.length > 6) f.lastChild.remove(); setTimeout(() => d.classList.add('old'), 4000); }
function togglePause() { if (MODE === 'join') return; S.paused = !S.paused; $('pause').hidden = !S.paused; if (MODE === 'host') netAll({ t: 'pause', v: S.paused }); }

function endSeason() {
  if (MULTI) return endClass();
  return endSeasonSolo();
}
function endSeasonSolo() {
  S.running = false; if (MODE !== 'join' && !MULTI) { if (S.hold.length) unload(); record(); }
  const { t, b } = totals(), eh = envHealth(), sc = score(), s0 = E.s0, end = E.hist[E.hist.length - 1];
  const rows = Object.entries(S.byGear).filter(([, v]) => v.target + v.bycatch > 0 || v.sets).map(([g, v]) => {
    const tot = v.target + v.bycatch; return `<tr><td>${GEAR[g].name}</td><td>${kgFmt(v.target)}</td><td>${kgFmt(v.bycatch)}</td><td>${tot ? Math.round(v.bycatch / tot * 100) : 0}%</td><td>${g === 'trawl' ? Math.round(v.weedLost / WEEDS.length * 100) + '%' : '0%'}</td></tr>`; }).join('');
  const sp = Object.entries(S.totals).map(([k, v]) => `${v.n} ${SPECIES[k].name} (${kgFmt(v.kg)})`).join(', ') || 'nothing';
  const keys = [['mackerel', 'Round sardinella (all)'], ['here', 'Sardinella in your area'], ['mahi', 'Mahi mahi'], ['shark', 'Sharks'], ['angel', 'Guinean angelfish'], ['jelly', 'Moon jellyfish'], ['weed', 'Seaweed health'], ['plankton', 'Plankton'], ['T', 'Water °C'], ['O', 'Oxygen']];
  const fmt = (k, v) => k === 'weed' || k === 'plankton' || k === 'O' ? Math.round(v * 100) + '%' : k === 'T' ? v.toFixed(1) : v;
  const popRows = keys.map(([k, n]) => { const vals = E.hist.map(h => h[k]); return `<tr><td>${n}</td><td>${fmt(k, s0[k])}</td><td>${fmt(k, Math.min(...vals))}</td><td>${fmt(k, Math.max(...vals))}</td><td>${fmt(k, end[k])}</td></tr>`; }).join('');
  const evs = E.events.map(e => `<li><b>Day ${e.day}: ${e.title}.</b> ${e.text}</li>`).join('') || '<li>A calm season: no big changes.</li>';
  const lesson = t + b === 0 ? 'You didn\'t land any fish this season. Try lowering the trawl through a school, setting a gillnet across their path, or trolling past a weed mat.' : b > t ? 'You brought in more bycatch than target fish. A few sharks outweigh a whole hold of sardinella.'
    : eh < 0.5 ? 'You caught plenty, but the trawl stripped the seaweed. With less habitat, angelfish and the reef food web recover slowly.'
    : 'Good balance: a decent catch, little bycatch and a healthy sea floor.';
  $('endBody').innerHTML = `<h2>Season report · class ${CFG.code}</h2><p class="mute small">${settingsText()}</p>
    <canvas id="bigGraph" width="1640" height="520"></canvas><div id="legend2" class="small" style="display:flex;flex-wrap:wrap;gap:4px 12px">${legendHTML().replace(/<span>/g, '<span class="mute">')}</div>
    <h3>What changed in the sea</h3><table><tr><th></th><th>Start</th><th>Lowest</th><th>Highest</th><th>End</th></tr>${popRows}</table>
    <h3>What happened</h3><ul class="ev">${evs}</ul>
    ${predHTML()}
    ${villageHTML()}
    <h3>Your fishing</h3>${enfHTML()}<p>You landed ${sp}. Score <b>${sc.toLocaleString()}</b> <span class="mute small">(seaweed ${Math.round(eh * 100)}% × (target ${kgFmt(t)} − bycatch ${kgFmt(b)}))</span></p>
    <table><tr><th>Gear</th><th>Target</th><th>Bycatch</th><th>Bycatch share</th><th>Seaweed lost</th></tr>${rows || '<tr><td colspan="5">No fishing this season.</td></tr>'}</table>
    <p>${lesson}</p>
    <h3 class="noprint">Quick quiz</h3><div class="qz noprint" id="qz"></div>
    <p class="mute small">Real world: bottom trawls often have the highest bycatch of any gear; trolling and pole-and-line among the lowest. Off West Africa, round sardinella (Senegal\'s most eaten fish) are moving north to cooler water as the sea warms, and fishers say industrial trawlers have taken many of the rest. Warm water also holds less oxygen.</p>
    <div class="row noprint"><button class="primary" id="again">Play another season</button><button id="bPrint">Print / save as PDF</button><button id="bCsv">Download the data (CSV)</button><a href="trawler-lab.html" target="_blank" style="color:inherit;text-decoration:none"><button>Worksheets</button></a></div>`;
  $('end').hidden = false; $('hud').hidden = true; $('toast').classList.remove('on'); $('banner').classList.remove('on'); $('evMenu').hidden = true;
  drawGraph($('bigGraph'), true); showQuiz($('qz'), buildQuiz());
  $('again').onclick = () => { location.href = classLink(); }; if (MODE === 'join') { $('again').textContent = 'Wait for the next season'; $('again').onclick = () => { $('end').hidden = true; $('joinScr').hidden = false; $('joinMsg').textContent = 'Waiting for your teacher to start the next season…'; }; if (JOIN.classRows) $('endBody').insertAdjacentHTML('beforeend', JOIN.classRows); } $('bPrint').onclick = () => print(); $('bCsv').onclick = csv;
}

// ---------------- graphs
function drawGraph(cv, big) {
  if (!E.s0 || !E.hist.length) return;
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
  const fish = ['here', 'mahi', 'shark', 'angel'], names = { here: 'Round sardinella (in your area)', mahi: 'Mahi mahi', shark: 'Sharks', angel: 'Guinean angelfish' };
  const worst = fish.slice().sort((a, c) => ch(a) - ch(c))[0];
  qs.push({ q: 'Look at your graph. Which population fell the most (as a share of where it started)?', opts: fish.map(k => names[k]), a: fish.indexOf(worst), why: names[worst] + ' changed by ' + Math.round(ch(worst) * 100) + '% this season.' });
  const share = t + b ? Math.round(b / (t + b) * 100) : 0, bands = ['Under 10%', '10–30%', '30–60%', 'Over 60%'], bi = share < 10 ? 0 : share < 30 ? 1 : share < 60 ? 2 : 3;
  qs.push({ q: 'About how much of everything you caught (by weight) was bycatch?', opts: bands, a: bi, why: 'Your bycatch was ' + share + '% of your catch (' + kgFmt(b) + ' of ' + kgFmt(t + b) + ').' });
  qs.push({ q: 'In this sea, what do mahi mahi eat?', opts: ['Round sardinella', 'Seaweed', 'Jellyfish', 'Sharks'], a: 0, why: 'Mahi hunt sardinella, so when sardinella are fished out, mahi go hungry.' });
  const warm = E.maxT > 21.5;
  qs.push(warm ? { q: 'The water went above 21 °C. What did the sardinella do?', opts: ['Moved away to cooler, deeper water', 'Grew faster', 'Nothing changed', 'Turned into jellyfish food only'], a: 0, why: 'Round sardinella move to cooler water when the sea gets too warm. ' + Math.max(0, ...E.hist.map(h => h.mackerel - h.here)) + ' left the area at the warmest point.' }
    : { q: 'If the sea warmed by 4 °C, what would most likely happen?', opts: ['Sardinella move away, oxygen drops and jellyfish bloom', 'More oxygen and more mackerel', 'Nothing: fish do not notice temperature', 'Seaweed grows twice as fast'], a: 0, why: 'Warm water holds less oxygen, cool-water fish like sardinella move north and deeper, and jellyfish do well.' });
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
function settingsText() { return `enforcement: ${ENFS[CFG.enf]}, industrial trawler: ${CFG.ind ? 'yes' : 'no'}, start ${CFG.temp} °C, warming +${CFG.warm} °C, ${CFG.heat ? 'heat wave, ' : ''}gear: ${CFG.gear.map(g => GEAR[g].name).join(' / ')}, quota: ${CFG.quota ? kgFmt(CFG.quota) : 'none'}, ${CFG.closed ? 'reefs closed' : 'no closed areas'}, ${CFG.len} days`; }

// ---------------- closed reefs: one clear no-fishing zone per reef group (hatched water, dashed red-and-white line, flag buoys)
const closedMarks = new THREE.Group(); scene.add(closedMarks); closedMarks.visible = false;
{
  const ZR = r => r.r + 1.5;   // same edge the rules use (inClosed)
  const insideOther = (x, z, self) => REEFS.some(o => o !== self && Math.hypot(x - o.x, z - o.z) < ZR(o) - 0.02);
  // 1) tinted, hatched water over the union of the zones (drawn on one canvas so overlapping reefs don't double up)
  const PW = W * 2 + 40, PH = H * 2 + 40, K = 12, cv = document.createElement('canvas'); cv.width = PW * K; cv.height = PH * K;
  const c = cv.getContext('2d'), X = x => (x + PW / 2) * K, Z = z => (z + PH / 2) * K;
  c.beginPath(); for (const r of REEFS) { c.moveTo(X(r.x) + ZR(r) * K, Z(r.z)); c.arc(X(r.x), Z(r.z), ZR(r) * K, 0, 6.2832); }
  c.save(); c.clip('nonzero'); c.fillStyle = 'rgba(255,96,72,0.18)'; c.fillRect(0, 0, cv.width, cv.height);
  c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 3; c.beginPath(); for (let i = -cv.height; i < cv.width; i += 26) { c.moveTo(i, 0); c.lineTo(i + cv.height, cv.height); } c.stroke(); c.restore();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.04; fill.renderOrder = 6; closedMarks.add(fill);
  // 2) dashed red-and-white boundary and 3) flag buoys, only on the outer edge of each group of reefs
  const dashes = [], buoys = [];
  for (const r of REEFS) {
    const R = ZR(r), n = Math.max(12, Math.round(6.2832 * R / 1.3)), nb = Math.max(5, Math.round(6.2832 * R / 5.5));
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = r.x + Math.cos(a) * R, z = r.z + Math.sin(a) * R; const h = 3.1416 / n; if (!insideOther(x, z, r) && !insideOther(r.x + Math.cos(a - h) * R, r.z + Math.sin(a - h) * R, r) && !insideOther(r.x + Math.cos(a + h) * R, r.z + Math.sin(a + h) * R, r)) dashes.push({ x, z, a, red: i % 2 === 0, len: 6.2832 * R / n }); }
    for (let i = 0; i < nb; i++) { const a = (i + 0.5) / nb * 6.2832, x = r.x + Math.cos(a) * R, z = r.z + Math.sin(a) * R; if (!insideOther(x, z, r) && !buoys.some(q => Math.hypot(q.x - x, q.z - z) < 2.6)) buoys.push({ x, z }); }
  }
  const dm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.3), new THREE.MeshBasicMaterial({ depthWrite: false, transparent: true, opacity: 0.95 }), dashes.length), o = new THREE.Object3D(), col = new THREE.Color();
  dashes.forEach((d, i) => { o.position.set(d.x, 0.06, d.z); o.rotation.set(-Math.PI / 2, 0, 0); o.rotation.z = Math.PI / 2 - d.a; o.scale.set(d.len * 1.02, 1, 1); o.updateMatrix(); dm.setMatrixAt(i, o.matrix); dm.setColorAt(i, col.set(d.red ? '#e8403a' : '#ffffff')); });
  dm.renderOrder = 7; dm.frustumCulled = false; closedMarks.add(dm);
  const red = new THREE.MeshLambertMaterial({ color: '#e8403a' }), white = new THREE.MeshLambertMaterial({ color: '#ffffff' }), pole = new THREE.MeshLambertMaterial({ color: '#2b2b2b' });
  for (const q of buoys) {
    const g = new THREE.Group(); g.position.set(q.x, 0, q.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.34, 10), red); base.position.y = 0.17; g.add(base);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.16, 10), white); band.position.y = 0.42; g.add(band);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 5), pole); mast.position.y = 1.0; g.add(mast);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.03), red); flag.position.set(0.27, 1.42, 0); g.add(flag);
    g.rotation.y = Math.atan2(q.x, q.z); closedMarks.add(g);
  }
}

// ---------------- setup screen
function classLink() { const u = new URL(location.href.split('?')[0]); const p = u.searchParams; p.set('code', CFG.code); p.set('temp', CFG.temp); p.set('warm', CFG.warm); p.set('gear', CFG.gear.join(',')); if (CFG.quota) p.set('quota', CFG.quota); if (CFG.closed) p.set('closed', 1); if (CFG.heat) p.set('heat', 1); p.set('len', CFG.len); if (CFG.preset) p.set('preset', CFG.preset); p.set('enf', CFG.enf); p.set('ind', CFG.ind ? 1 : 0); if (MODE !== 'solo') p.set('mode', MODE); if (MODE === 'shared') { p.set('players', NPLAY); p.set('seat', SEAT); } if (NET === 'bc') p.set('net', 'bc'); return u.toString(); }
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
    opt('sEnf', v => +v === CFG.enf, v => CFG.enf = +v),
    opt('sInd', v => (v === '1') === CFG.ind, v => CFG.ind = v === '1'),
  ];
  const T = $('sT'); T.value = CFG.temp; $('sTv').textContent = CFG.temp; T.oninput = () => { CFG.temp = +T.value; $('sTv').textContent = CFG.temp; };
  const P = { gear: { temp: 19, warm: 0, heat: false, gear: ['trawl', 'gillnet', 'troll'], quota: 0, closed: false, ind: false }, web: { temp: 19, warm: 0, heat: false, gear: ['trawl'], quota: 0, closed: false, ind: false },
    warm: { temp: 20, warm: 4, heat: true, gear: ['trawl', 'gillnet', 'troll'], quota: 0, closed: false, ind: false }, rules: { temp: 19, warm: 0, heat: false, gear: ['trawl', 'gillnet', 'troll'], quota: 600, closed: true, ind: true } };
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { Object.assign(CFG, JSON.parse(JSON.stringify(P[b.dataset.p]))); CFG.preset = b.dataset.p; predMount($('sPredBox')); T.value = CFG.temp; $('sTv').textContent = CFG.temp; syncs.forEach(f => f()); document.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x === b)); });
  if (CFG.preset) document.querySelector(`[data-p="${CFG.preset}"]`)?.classList.add('on');
  if (Q.has('temp') || Q.has('gear') || CFG.preset) $('teacher').open = true;
  $('bLink').onclick = () => { CFG.code = $('sCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || CFG.code; const l = classLink(); navigator.clipboard?.writeText(l).then(() => $('linkMsg').textContent = 'Copied! Share it with the class.', () => $('linkMsg').textContent = l); };
  // who's playing
  const SEL = { mode: MODE, players: NPLAY, seat: SEAT };
  const lab = { solo: 'Start the season', shared: 'Start: boats on this screen', host: 'Open the class', join: 'Join the class' };
  const modeSync = opt('sMode', v => v === SEL.mode, v => { SEL.mode = v; $('sPlayersRow').hidden = v !== 'shared'; $('sNameRow').hidden = v !== 'join'; $('bStart').textContent = lab[v]; $('sLen').closest && ($('sLen').previousElementSibling.hidden = $('sLen').hidden = $('teacher').hidden = v === 'join'); });
  opt('sPlayers', v => +v === SEL.players, v => SEL.players = +v);
  opt('sSeat', v => v === SEL.seat, v => SEL.seat = v);
  $('sPlayersRow').hidden = SEL.mode !== 'shared'; $('sNameRow').hidden = SEL.mode !== 'join'; $('bStart').textContent = lab[SEL.mode];
  $('sName').value = MYNAME; predMount($('sPredBox'));
  $('bStart').onclick = () => {
    const code = $('sCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || CFG.code;
    if (SEL.mode === 'join') { if (!$('sName').value.trim()) { $('sName').focus(); $('sName').placeholder = 'Type your name'; return; } const u = new URL(location.href.split('?')[0]); u.searchParams.set('mode', 'join'); u.searchParams.set('code', code); u.searchParams.set('name', $('sName').value.trim()); if (NET === 'bc') u.searchParams.set('net', 'bc'); location.href = u.toString(); return; }
    if (SEL.mode !== MODE || (SEL.mode === 'shared' && (SEL.players !== NPLAY || SEL.seat !== SEAT)) || code !== CFG.code || MODE === 'host') {
      CFG.code = code; const u = new URL(classLink()); u.searchParams.set('mode', SEL.mode); if (SEL.mode === 'shared') { u.searchParams.set('players', SEL.players); u.searchParams.set('seat', SEL.seat); } else { u.searchParams.delete('players'); u.searchParams.delete('seat'); }
      if (SEL.mode === 'solo') u.searchParams.delete('mode'); if (SEL.mode !== 'host') u.searchParams.set('go', '1'); location.href = u.toString(); return;   // a new code builds a new sea
    }
    startSeason(CFG.len);
  };
}

// ---------------- start
function startSeason(len) {
  if (MODE === 'join') return joinStart(len);
  if (MODE === 'host') { $('lobby').hidden = true; netAll({ t: 'start', len, cfg: CFG }); netH = 99; netW = 99; }
  S.len = len; S.running = true; $('start').hidden = true; $('hud').hidden = false;
  spawnNpcs();
  for (const p of PLAYERS) if (!CFG.gear.includes(p.st.gear)) p.st.gear = CFG.gear[0];
  if (!CFG.gear.includes(S.gear)) S.gear = CFG.gear[0];
  closedMarks.visible = CFG.closed;
  document.querySelectorAll('[data-gear]').forEach(b => b.hidden = !CFG.gear.includes(b.dataset.gear));
  E.O = oxygen(temp()); const sn = snapshot(); E.s0 = { ...sn }; E.hist = [sn]; E.prev = [sn]; E.maxT = E.minT = sn.T;
  $('legend').innerHTML = legendHTML();
  banner('Welcome, captain', 'You fish from a village on the coast of Senegal, where wooden pirogues share the sea with big industrial trawlers. The village needs your fish, and a healthy sea for its future. Bring back sardinella and mahi mahi. Sharks, angelfish and jellyfish are bycatch. Each day the sea answers what you do: watch the graph.' + (CFG.quota ? ' Quota: ' + kgFmt(CFG.quota) + '.' : '') + (CFG.closed ? ' The reefs (red and white buoys) are closed.' : ''));
  hud();
}
const clock = new THREE.Clock(); let hudT = 0;
const CAMF = new THREE.Vector3(); let CAMF0 = false;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), now = clock.elapsedTime;
  if (MODE === 'join') clientFrame(dt);
  else if (S.running && !S.paused) {
    const sdt = dt * S.speedUp;
    const me = CUR; for (const p of PLAYERS) { use(p); ACTOR = p; const fw = updateBoat(sdt); updateGear(sdt, fw); updateGillnets(sdt); ACTOR = null; } use(me); npcUpdate(sdt); updateFish(sdt);
    S.t += sdt; if (S.t >= DAY) { S.t -= DAY; newDay(); }
    S.sampleT = (S.sampleT || 0) + sdt; if (S.sampleT > 3 && S.running) { S.sampleT = 0; record(); }
    hudT += dt; if (hudT > 0.25) { hudT = 0; hud(); }
    if (marker.visible && !B.target) marker.visible = false;
  } else if (!S.running && !MULTI) { B.heading += dt * 0.1; }
  if (MODE === 'host') netTick(dt);
  if (MULTI) padHud(); placeLabels();
  drawWeeds(now);
  if (!MULTI) { MINI.t = (MINI.t || 0) + dt; if (MINI.t > 0.1) { MINI.t = 0; drawMini(); } }
  if (MULTI) {   // the whole sea from above, for a big shared screen
    const a = camera.aspect, dd = Math.max(118 / 0.83, 176 / (0.83 * a)) * (MODE === 'shared' ? (SEAT === 'face' ? 1.3 : 1.08) : 1);
    camera.position.lerp(new THREE.Vector3(0, dd * 0.94, dd * 0.34), 1 - Math.exp(-dt * 2)); camera.lookAt(0, -1, MODE === 'shared' ? (SEAT === 'face' ? 3 : 9) : 3);
    renderer.render(scene, camera); requestAnimationFrame(frame); return;
  }
  // camera follows the boat from above and behind
  const back = new THREE.Vector3(Math.sin(B.heading), 0, Math.cos(B.heading)).multiplyScalar(-10);
  const zoomOut = camera.aspect < 1 ? 1.7 : 1;
  // with the trawl out, frame the whole rig (boat, warps, doors, net and cod-end), not just the boat
  const tk = (trawlNet && trawlNet.userData && trawlNet.userData.k) || 0, foc = B.pos.clone().addScaledVector(back, 0.55 * tk);
  if (!CAMF0 || CAMF.distanceTo(foc) > 30) { CAMF.copy(foc); CAMF0 = true; }
  CAMF.lerp(foc, 1 - Math.exp(-dt * 3));
  const want = CAMF.clone().add(back.multiplyScalar((S.running ? 1 : 2) * zoomOut)).add(new THREE.Vector3(0, ((S.running ? 22 : 24) + 5 * tk) * zoomOut, 0));
  camera.position.lerp(want, 1 - Math.exp(-dt * 2)); camera.lookAt(CAMF.x, -1, CAMF.z);
  renderer.render(scene, camera); requestAnimationFrame(frame);
}



// ---------------- "Before you sail": a prediction tied to the experiment, checked in the report (LM-GM: hypothesis → reflect)
const PQ = {
  gear: { q: 'Which gear will have the biggest share of bycatch?', o: [['trawl', 'The trawl'], ['gillnet', 'The gillnet'], ['troll', 'Trolling lines']] },
  web: { q: 'If lots of sardinella are fished out, what will happen to the mahi mahi?', o: [['down', 'They go down'], ['up', 'They go up'], ['same', 'They stay about the same']] },
  warm: { q: 'As the water warms by 4 °C, what will the sardinella in our area do?', o: [['away', 'Move away to cooler water'], ['more', 'Grow in number'], ['stay', 'Stay the same']] },
  rules: { q: 'With a quota and closed reefs, will the seaweed stay above 80%?', o: [['yes', 'Yes, it stays healthy'], ['no', 'No, it still gets torn up']] },
};
const predKey = () => CFG.preset && PQ[CFG.preset] ? CFG.preset : 'gear';
const PRED = { v: null };
const predStore = () => 'trawlerPred-' + CFG.code + '-' + predKey();
function predLoad() { try { PRED.v = localStorage.getItem(predStore()); } catch (e) { } }
function predMount(el) {
  if (!el) return; predLoad(); const P = PQ[predKey()];
  el.innerHTML = `<label>Before you sail: predict <span class="hint">You'll check it in your season report.</span></label><p style="margin:2px 0 6px">${P.q}</p><div class="opts">${P.o.map(([v, t]) => `<button type="button" data-pv="${v}" class="${PRED.v === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  el.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => { PRED.v = b.dataset.pv; try { localStorage.setItem(predStore(), PRED.v); } catch (e) { } el.querySelectorAll('[data-pv]').forEach(x => x.classList.toggle('on', x === b)); });
}
function predOutcome() {
  const k = predKey(), P = PQ[k], s0 = E.s0, end = E.hist[E.hist.length - 1]; if (!s0 || !end) return null;
  let got = null, why = '';
  if (k === 'gear') {
    const used = Object.entries(S.byGear).filter(([, v]) => v.target + v.bycatch > 0);
    if (used.length < 2) { why = used.length ? `You only fished with the ${GEAR[used[0][0]].name.toLowerCase()} this season, so you can't compare yet. Play again with another gear (same class code) to test your prediction.` : 'You didn\'t land any fish, so there is nothing to compare yet.'; }
    else { const w = used.map(([g, v]) => [g, v.bycatch / (v.target + v.bycatch)]).sort((a, b) => b[1] - a[1])[0]; got = w[0]; why = `${GEAR[got].name} had the biggest bycatch share: ${Math.round(w[1] * 100)}% of what it caught.`; }
  } else if (k === 'web') { const r = end.mahi / Math.max(1, s0.mahi); got = r < 0.9 ? 'down' : r > 1.1 ? 'up' : 'same'; why = `Mahi mahi went from ${s0.mahi} to ${end.mahi}${end.here < s0.here ? `, while sardinella here went from ${s0.here} to ${end.here}` : ''}.`; }
  else if (k === 'warm') { const left = end.mackerel - end.here; got = (left >= 5 || end.here < s0.here * 0.7) ? 'away' : end.mackerel > s0.mackerel * 1.1 ? 'more' : 'stay'; why = `The water reached ${E.maxT.toFixed(1)} °C. Sardinella in our area: ${s0.here} → ${end.here}; sardinella in total (including those that moved away): ${s0.mackerel} → ${end.mackerel}.`; }
  else if (k === 'rules') { got = end.weed >= 0.8 ? 'yes' : 'no'; why = `Seaweed ended at ${Math.round(end.weed * 100)}%.`; }
  const lab = v => (P.o.find(o => o[0] === v) || [, '—'])[1];
  return { q: P.q, mine: PRED.v ? lab(PRED.v) : null, real: got ? lab(got) : null, right: !!(PRED.v && got && PRED.v === got), why };
}
function predHTML() {
  const o = predOutcome(); if (!o) return '';
  const verdict = !o.mine ? '<b>You didn\'t make a prediction this time.</b>' : !o.real ? '' : o.right ? '<b style="color:var(--ok)">Your prediction was right.</b>' : '<b style="color:var(--bad)">The sea did something different from your prediction.</b>';
  return `<h3>Your prediction</h3><div style="border:1px solid var(--line);border-radius:10px;padding:10px 12px"><p style="margin:0 0 4px"><b>${o.q}</b></p><p style="margin:0">You predicted: <b>${o.mine || '—'}</b>${o.real ? ` · What happened: <b>${o.real}</b>` : ''}</p><p style="margin:4px 0 0">${verdict} ${o.why}</p><p class="mute small" style="margin:6px 0 0">Explain why, using one number from the graph or the tables. If you were wrong, what did the model do that you didn't expect?</p></div>`;
}

// ======================================================================
// The fishing village, the patrol, the conservation group and the scientists
// ======================================================================
const ROLES = { fisher: { name: 'Fisher', act: '' }, patrol: { name: 'Fisheries patrol', act: 'Inspect the nearest boat', col: '#1d4e89' }, ngo: { name: 'Ocean Guardians (conservation)', act: 'Film & report', col: '#2f8a55' }, sci: { name: 'Marine scientist', act: 'Run a survey', col: '#ff9f43' } };
const ENF = ['No enforcement (rules can\'t be broken)', 'Light: warnings only', 'Medium: a warning, then fines', 'Strict: fines, catch taken, then a day at the dock'];
const ENFS = ['None', 'Light', 'Medium', 'Strict'];
// --- the village: it needs fish to eat and sell, and a healthy sea to have a future
const VIL = { fam: 12, start: 12, landed: 0, food: 1, sea: 1, log: [], houses: [] };
{
  const hm = new THREE.MeshLambertMaterial({ color: '#f3eee2' }), rm = new THREE.MeshLambertMaterial({ color: '#c75b3a' }), cx = DOCK.x - 6;
  for (let i = 0; i < 30; i++) {
    const a = Math.PI * 0.42 + (i / 30) * Math.PI * 1.16 * 1.0 + (i % 2) * 0.05, r = 3 + (i % 3) * 1.25, y = 2.35 - 0.389 * r;
    const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), hm); h.position.y = 0.35; g.add(h);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.5, 4), rm); roof.position.y = 0.95; roof.rotation.y = Math.PI / 4; g.add(roof);
    g.position.set(cx + Math.cos(a) * r, y - 0.05, Math.sin(a) * r); g.rotation.y = -a; g.visible = i < VIL.fam; scene.add(g); VIL.houses.push(g);
  }
}
function villageShow() { VIL.houses.forEach((h, i) => h.visible = i < VIL.fam); }
const fishers = () => Math.max(1, PLAYERS.filter(p => !p.role || p.role === 'fisher').length);
function seaScore() { const h = snapshot(), s0 = E.s0 || h; return (h.weed + Math.min(1, h.mahi / Math.max(1, s0.mahi)) + Math.min(1, h.mackerel / Math.max(1, s0.mackerel))) / 3; }
function villageDay() {
  if ((S.day - 1) % 2) return;                         // the village takes stock every two days
  // kg of target fish the village needs every two days
  const need = 2 * (8 + 6 * (fishers() - 1)); VIL.food = Math.min(1, VIL.landed / need); VIL.sea = seaScore(); VIL.landed = 0;
  let m = '';
  if (VIL.food >= 0.8 && VIL.sea >= 0.75 && VIL.fam < 30) { VIL.fam++; m = 'A new family has moved to the village: there is food, work and a healthy sea.'; }
  else if (VIL.food < 0.35) { VIL.fam = Math.max(2, VIL.fam - 1); m = 'Not enough fish reached the village. A family has left to find work somewhere else.'; }
  else if (VIL.sea < 0.55) { VIL.fam = Math.max(2, VIL.fam - 1); m = 'The sea is getting poorer. A family has given up fishing and left the village.'; }
  VIL.log.push({ d: S.day, fam: VIL.fam, food: VIL.food, sea: VIL.sea }); villageShow();
  if (m) { const a = ACTOR; ACTOR = null; banner('The village', m); ACTOR = a; }
}
const vilText = () => `${VIL.fam} families · fed ${Math.round(VIL.food * 100)}% · sea ${Math.round(VIL.sea * 100)}%`;

// --- rule-breaking and enforcement (scaled: each offence costs more, up to the level the class chose)
function violation(p) {
  if (!CFG.enf || (p.role && p.role !== 'fisher')) return null;
  const prev = CUR; use(p); let v = null;
  if (S.active && S.gear === 'trawl' && inClosed(trawlNet.position.x, trawlNet.position.z)) v = 'trawling in a closed area';
  else if (S.active && S.gear === 'troll' && inClosed(B.pos.x, B.pos.z)) v = 'fishing in a closed area';
  else if (p.GILLNETS.some(n => !n.hauled && inClosed(n.g.position.x, n.g.position.z))) v = 'a gillnet in a closed area';
  else if (S.overKg > 0 && S.hold.length) v = 'fish over the quota in the hold';
  use(prev); return v;
}
function punish(p, why, by) {
  const prev = CUR; use(p); ACTOR = p; S.offences++; const o = S.offences, L = CFG.enf; let what = '', fine = 0;
  if (L === 1 || (L === 2 && o === 1)) what = 'Warning. Next time there will be consequences.';
  else if (L === 2) { fine = 150 * (o - 1); what = 'Fine: ' + fine + ' points off your score.'; }
  else if (o === 1) { fine = 200; what = 'Fine: 200 points off your score.'; }
  else if (o === 2) { S.seized += S.holdKg; what = 'Your catch (' + kgFmt(S.holdKg) + ') has been taken.'; S.hold = []; S.holdKg = 0; S.trawlKg = 0; }
  else { fine = 300; S.banUntil = dayF() + 1; what = 'Fine: 300 points, and your boat is sent to the dock for a day.'; B.pos.set(DOCK.x + 6, 0, ((Math.max(0, p.i) % 6) - 2.5) * 3.2); }
  S.fines += fine; S.active = false; S.overKg = 0;
  for (const n of p.GILLNETS) if (!n.hauled && inClosed(n.g.position.x, n.g.position.z)) { n.hauled = true; scene.remove(n.g); for (const f of n.catch) removeFish(f); }
  banner((by ? by + ' (fisheries patrol)' : 'Fisheries patrol') + ' stopped you', 'Reason: ' + why + '. ' + what);
  ACTOR = null; feed('Patrol stopped ' + p.name + ': ' + why, 'bad'); use(prev);
}
const reefUnder = (x, z) => REEFS.some(r => Math.hypot(x - r.x, z - r.z) < r.r);
function ngoReason(p) {
  if (p.role && p.role !== 'fisher') return null;
  const prev = CUR; use(p); let v = null; const { t, b } = totals(); const hb = S.hold.reduce((a, c) => a + (SPECIES[c.kind].target ? 0 : c.kg), 0), ht = S.holdKg - hb;
  if (S.active && S.gear === 'trawl' && reefUnder(trawlNet.position.x, trawlNet.position.z)) v = 'dragging a trawl over the reef';
  else if ((b + hb) > 150 && (b + hb) / (t + b + S.holdKg) > 0.35) v = 'catching a lot of bycatch';
  use(prev); return v;
}
function protest(p, why, by) {
  const prev = CUR; use(p); ACTOR = p; S.rep = Math.max(0.6, (S.rep || 1) - 0.1);
  banner((by || 'Ocean Guardians') + ' filmed your boat', 'They are telling buyers you were ' + why + '. Your reputation drops to ' + Math.round(S.rep * 100) + '%, so your fish are worth less.');
  ACTOR = null; feed('Conservationists report ' + p.name + ': ' + why, 'bad'); use(prev);
}
function survey(by) {
  const h = snapshot(), s0 = E.s0 || h, pc = k => Math.round(h[k] / Math.max(1, s0[k]) * 100), adv = [];
  if (pc('here') < 60) adv.push('sardinella are low here: catch less, or switch to trolling for mahi');
  if (h.weed < 0.6) adv.push('the reefs are damaged: closing them would help them grow back');
  if (pc('mahi') < 70) adv.push('mahi mahi are down: leave the weed mats alone for a while');
  if (h.jelly >= 12) adv.push('a jellyfish bloom is building: it usually follows warm water and too few mackerel');
  if (h.O < 0.8) adv.push('oxygen is low in the warm water: fish are slower and more spread out');
  const a = ACTOR; ACTOR = null;
  banner((by ? by + ' (scientist)' : 'Marine scientists') + ': survey results', `Sardinella ${pc('mackerel')}%, mahi ${pc('mahi')}%, sharks ${pc('shark')}%, angelfish ${pc('angel')}% of the start; seaweed ${Math.round(h.weed * 100)}%. ` + (adv.length ? 'Advice: ' + adv.join('; ') + '.' : 'The sea is in good shape. Keep it that way.'));
  ACTOR = a;
}
function roleAction(p) {
  const r = p.role, others = PLAYERS.filter(q => q !== p && (!q.role || q.role === 'fisher'));
  const near = d => others.map(q => [q, q.B.pos.distanceTo(p.B.pos)]).filter(x => x[1] < d).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const fac = NPCS.find(x => x.type === 'factory' && !x.hidden && x.mesh.visible && x.pos.distanceTo(p.B.pos) < 12);
  if (r === 'patrol' && fac) { const v = factoryIllegal(fac); if (v) { factoryAway(fac, 2, 'Patrol ' + p.name + ' caught it ' + v + ' and ordered it out for two days.'); p.st.roleActs++; return; } if (!near(8).length) return toast('The industrial trawler has a licence and is outside the closed areas, so it is fishing legally. Closing more of the sea would change that.'); }
  if (r === 'ngo' && fac && reefUnder(factNet(fac).x, factNet(fac).z) && !(fac.lastProtest != null && dayF() - fac.lastProtest < 2)) { fac.lastProtest = dayF(); factoryAway(fac, 1, p.name + ' (Ocean Guardians) filmed it dragging its huge net over the reef. The video spread, and the company pulled it out for a day.'); p.st.roleActs++; return; }
  if (r === 'patrol') {
    const q = near(8)[0]; if (!q) return toast('Get closer to a fishing boat to inspect it.');
    const v = violation(q); if (v) { punish(q, v, p.name); p.st.roleActs++; toast('Caught ' + q.name + ': ' + v + '.'); }
    else { const a = ACTOR; ACTOR = q; toast('Patrol ' + p.name + ' inspected your boat: everything is legal.'); ACTOR = a; toast(q.name + ' is fishing legally.'); }
  } else if (r === 'ngo') {
    const q = near(9).find(x => ngoReason(x)); if (!q) return toast('No boat nearby is doing harm right now. Look for trawlers over the reefs or boats with lots of bycatch.');
    if (q.lastProtest != null && dayF() - q.lastProtest < 1) return toast('You already reported ' + q.name + ' today.');
    q.lastProtest = dayF(); protest(q, ngoReason(q), p.name); p.st.roleActs++;
  } else if (r === 'sci') {
    if (p.lastSurvey != null && dayF() - p.lastSurvey < 1) return toast('Your next survey is ready tomorrow.');
    p.lastSurvey = dayF(); survey(p.name); p.st.roleActs++;
  }
}

// --- computer-run boats (when no student plays that role)
const NPCS = [], NTYPES = ['patrol', 'ngo', 'sci', 'factory'];
const FACT = { kg: 0 };
function npcMesh(type) {
  if (type === 'factory') {
    const b = makeBoat('#3a3f44'); b.scale.set(1.8, 1.6, 2.1);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 5), new THREE.MeshBasicMaterial({ map: netTex([9, 10]), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })); net.rotation.x = -Math.PI / 2; net.position.set(0, -0.9, -6.4); b.add(net);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.2), new THREE.MeshLambertMaterial({ color: '#b33' })); stack.position.set(0, 2.6, 0.4); b.add(stack); return b;
  }
  const b = makeBoat(ROLES[type].col), flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 1), new THREE.MeshLambertMaterial({ color: type === 'patrol' ? '#ffffff' : type === 'ngo' ? '#7be0a0' : '#ffffff' }));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2), new THREE.MeshLambertMaterial({ color: '#dddddd' })); mast.position.set(0, 2.6, -0.6); flag.position.set(0, 3.3, -1.1); b.add(mast); b.add(flag);
  if (type === 'patrol') { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#4fc3f7' })); l.position.set(0, 2.35, 0.9); b.add(l); b.userData.light = l; }
  return b;
}
function addNpc(type) {
  const n = { type, mesh: npcMesh(type), pos: new THREE.Vector3(rand(-20, 30), 0, rand(-H + 8, H - 8)), heading: rand(0, 6.28), goal: null, t: 0, cd: new Map() };
  n.mesh.position.copy(n.pos); const d = document.createElement('div'); d.className = 'tag npc'; const col = type === 'factory' ? '#3a3f44' : ROLES[type].col; d.style.borderColor = col; d.innerHTML = `<i style="background:${col}"></i>${type === 'patrol' ? 'Patrol' : type === 'ngo' ? 'Ocean Guardians' : type === 'sci' ? 'Research boat' : 'Industrial trawler (foreign-owned)'}`; $('labels').appendChild(d); n.label = d;
  NPCS.push(n); return n;
}
function spawnNpcs() {
  for (const n of NPCS) { scene.remove(n.mesh); n.label.remove(); } NPCS.length = 0;
  for (const t of NTYPES) { if (t === 'patrol' && !CFG.enf) continue; if (t === 'factory' && !CFG.ind) continue; if (PLAYERS.some(p => p.role === t)) continue; addNpc(t); }
  FACT.kg = 0;
}
const factNet = n => n.pos.clone().add(new THREE.Vector3(Math.sin(n.heading), 0, Math.cos(n.heading)).multiplyScalar(-13));
function factoryIllegal(n) { if (!n || n.hidden) return null; const c = factNet(n); return CFG.closed && (inClosed(c.x, c.z) || inClosed(n.pos.x, n.pos.z)) ? 'trawling inside the closed reefs' : null; }
function factoryAway(n, days, why) {
  n.hidden = true; n.back = dayF() + days; n.mesh.visible = false; n.label.style.visibility = 'hidden';
  const a = ACTOR; ACTOR = null; banner('The industrial trawler has left', why); ACTOR = a;
}
function npcUpdate(dt) {
  for (const n of NPCS) {
    let goal = null, spd = 4;
    if (n.type === 'factory') {
      if (n.hidden) { if (dayF() >= n.back) { n.hidden = false; n.mesh.visible = true; n.label.style.visibility = ''; n.pos.set(W - 4, 0, rand(-H + 6, H - 6)); const a = ACTOR; ACTOR = null; feed('The industrial trawler is back', 'bad'); ACTOR = a; } else continue; }
      if (S.day < 3 || (S.day % 4 === 0)) { n.mesh.visible = false; n.label.style.visibility = 'hidden'; continue; } n.mesh.visible = true; n.label.style.visibility = '';   // it arrives on day 3 and goes to port to unload every fourth day
      // it hunts the biggest school, closed reefs or not, and the catch never reaches the village
      if (!n.goal || n.t <= 0) { const sc = SCHOOLS.slice().sort((a, b) => FISH.filter(f => f.school === b && !f.caught).length - FISH.filter(f => f.school === a && !f.caught).length)[0]; n.goal = sc ? sc.c.clone() : new THREE.Vector3(rand(-10, W - 8), 0, rand(-H + 6, H - 6)); n.t = 6; }
      n.t -= dt; goal = n.goal; spd = 3.4;
      const c = factNet(n);
      for (const f of FISH) { if (f.caught || f.inNet) continue; if (Math.hypot(f.holder.position.x - c.x, f.holder.position.z - c.z) < 3.6 && rnd() < dt * 0.55) { FACT.kg += f.kg; removeFish(f); } }
      for (const w of WEEDS) { if (w.s < 0.15) continue; if (Math.hypot(w.x - c.x, w.z - c.z) < 3.6) w.s = Math.max(0, w.s - dt * 0.45); }
    } else if (n.type === 'patrol') {
      const fv = NPCS.find(x => x.type === 'factory' && factoryIllegal(x));
      if (fv && fv.pos.distanceTo(n.pos) < 30) { goal = fv.pos; spd = 7.5; if (fv.pos.distanceTo(n.pos) < 9) factoryAway(fv, 2, 'The patrol caught it trawling inside the closed reefs and ordered it out for two days.'); }
      let v = null;
      if (!goal) { v = PLAYERS.map(p => [p, violation(p), p.B.pos.distanceTo(n.pos)]).filter(x => x[1] && x[2] < 24).sort((a, b) => a[2] - b[2])[0];
        if (v) { goal = v[0].B.pos; spd = 7.5; if (v[2] < 5.5 && !(n.cd.get(v[0]) > performance.now())) { n.cd.set(v[0], performance.now() + 15000 / S.speedUp); punish(v[0], v[1]); } } }
      if (n.mesh.userData.light) n.mesh.userData.light.material.color.set((v || fv) && Math.floor(performance.now() / 250) % 2 ? '#ff5f5f' : '#4fc3f7');
    } else if (n.type === 'ngo') {
      const fv = NPCS.find(x => x.type === 'factory' && !x.hidden && x.mesh.visible && reefUnder(factNet(x).x, factNet(x).z));
      if (fv && fv.pos.distanceTo(n.pos) < 30 && !(fv.lastProtest != null && dayF() - fv.lastProtest < 2)) { goal = fv.pos; spd = 6; if (fv.pos.distanceTo(n.pos) < 10) { fv.lastProtest = dayF(); factoryAway(fv, 1, 'Ocean Guardians filmed it dragging its huge net over the reef. The video spread, and the company pulled it out for a day.'); } }
      else { const v = PLAYERS.map(p => [p, ngoReason(p), p.B.pos.distanceTo(n.pos)]).filter(x => x[1] && x[2] < 30 && !(x[0].lastProtest != null && dayF() - x[0].lastProtest < 1)).sort((a, b) => a[2] - b[2])[0];
        if (v) { goal = v[0].B.pos; spd = 6; if (v[2] < 7) { v[0].lastProtest = dayF(); protest(v[0], v[1]); } } }
    } else if (n.type === 'sci') spd = 2.5;
    if (!goal) { n.t -= dt; if (!n.goal || n.t <= 0 || n.pos.distanceTo(n.goal) < 3) { const r = pick(REEFS); n.goal = new THREE.Vector3(clamp(r.x + rand(-14, 14), -W + 16, W - 4), 0, clamp(r.z + rand(-14, 14), -H + 4, H - 4)); n.t = rand(8, 16); } goal = n.goal; }
    let dy = Math.atan2(goal.x - n.pos.x, goal.z - n.pos.z) - n.heading; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.heading += clamp(dy, -1, 1) * dt * 1.6;
    n.pos.x = clamp(n.pos.x + Math.sin(n.heading) * spd * dt, -W + 12, W); n.pos.z = clamp(n.pos.z + Math.cos(n.heading) * spd * dt, -H, H);
    n.mesh.position.set(n.pos.x, Math.sin(performance.now() / 650 + n.pos.x) * 0.06, n.pos.z); n.mesh.rotation.set(0, n.heading, 0);
  }
}
function npcDay() { if (NPCS.some(n => n.type === 'sci') && S.day > 1 && (S.day - 1) % 3 === 0) survey(); }

// --- report pieces
function villageHTML() {
  const f0 = VIL.start, f1 = VIL.fam, good = f1 > f0 && VIL.sea >= 0.75, ok = f1 >= f0 - 1;
  return `<h3>The fishing village</h3><p><b style="color:${good ? 'var(--ok)' : ok ? 'var(--acc)' : 'var(--bad)'}">${good ? 'The village is thriving.' : ok ? 'The village is holding on.' : 'The village is shrinking.'}</b> ${f0} families at the start, ${f1} at the end. The village needs fish landed at the dock to eat and earn, and a healthy sea to have a future: catching more than it needs doesn't help it, but emptying the sea hurts it.</p>${FACT.kg > 1 ? `<p>The foreign-owned industrial trawler took <b>${kgFmt(FACT.kg)}</b> of fish this season. None of it reached the village: it was shipped abroad.</p>` : ''}`;
}
function enfHTML() {
  const bits = [];
  if (S.offences) bits.push(`The patrol stopped you ${S.offences} time${S.offences > 1 ? 's' : ''}${S.fines ? `, with ${S.fines} points of fines` : ''}${S.seized ? ` and ${kgFmt(S.seized)} of catch taken` : ''}.`);
  else if (CFG.enf) bits.push('The patrol never caught you breaking a rule.');
  if ((S.rep || 1) !== 1) bits.push(`Your reputation ended at ${Math.round(S.rep * 100)}%${S.rep > 1 ? ' thanks to low-bycatch, eco-labelled fish' : ' after conservationists reported your boat'}.`);
  if (S.fed) bits.push(`You landed ${kgFmt(S.fed)} of fish for the village.`);
  return bits.length ? `<p>${bits.join(' ')}</p>` : '';
}
function awardsHTML() {
  const f = PLAYERS.filter(p => !p.role || p.role === 'fisher'); if (f.length < 2) return '';
  const prev = CUR, info = f.map(p => { use(p); const { t, b } = totals(); return { p, fed: p.st.fed, share: t + b > 0 ? b / (t + b) : 1, t, off: p.st.offences }; }); use(prev);
  const most = info.slice().sort((a, b) => b.fed - a.fed)[0], clean = info.filter(x => x.t > 100).sort((a, b) => a.share - b.share)[0], legal = info.filter(x => !x.off && x.fed > 0);
  const roles = PLAYERS.filter(p => p.role && p.role !== 'fisher').map(p => `<li>${ROLES[p.role].name} <b>${p.name}</b>: ${p.st.roleActs} ${p.role === 'patrol' ? 'rule-breakers caught' : p.role === 'ngo' ? 'reports filed' : 'surveys run'}</li>`).join('');
  return `<h3>Awards</h3><ul class="ev">${most && most.fed ? `<li>🐟 <b>Fed the village most:</b> ${most.p.name} (${kgFmt(most.fed)})</li>` : ''}${clean ? `<li>🌿 <b>Cleanest fishing:</b> ${clean.p.name} (${Math.round(clean.share * 100)}% bycatch)</li>` : ''}${CFG.enf && legal.length ? `<li>⚓ <b>Kept every rule:</b> ${legal.map(x => x.p.name).join(', ')}</li>` : ''}${roles}</ul>`;
}
// ======================================================================
// Players, shared-screen pads, class view and the class network
// ======================================================================
function act(a, g) { if (MODE === 'join') return netSend(JOIN.conn, { t: 'act', a, g }); doAct(CUR, a, g); }
function doAct(p, a, g) {
  if (!p || !S.running) return; const prev = CUR; use(p); ACTOR = (MULTI || p.conn) ? p : null;
  try {
    if (a === 'main') mainAction(); else if (a === 'haul') haulNearest(); else if (a === 'unload') unload();
    else if (a === 'gear') switchGear(g);
    else if (a === 'cycle') { const i = CFG.gear.indexOf(S.gear); switchGear(CFG.gear[(i + 1) % CFG.gear.length]); }
    else if (a === 'rest' && MODE === 'solo') { if (!atDock()) toast('You can only rest at the dock.'); else { S.t = DAY; toast('You rest at the dock for the night.'); } }
  } finally { ACTOR = null; use(prev); }
}

// name tags over the boats
function addLabel(p) { const d = document.createElement('div'); d.className = 'tag'; d.style.borderColor = p.color; d.innerHTML = `<i style="background:${p.color}"></i>${p.name}`; $('labels').appendChild(d); p.label = d; }
const _v = new THREE.Vector3();
function placeLabels() {
  for (const m of MATS) { const tg = m.mesh.userData.tag; if (!tg) continue; _v.copy(m.mesh.position); _v.y = 1.2; _v.project(camera); const on = S.running && _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05; tg.style.display = on ? '' : 'none'; if (on) tg.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%)`; }
  for (const n of NPCS) { _v.copy(n.pos); _v.y = 3.6; _v.project(camera); const on = S.running && n.mesh.visible && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1; n.label.style.display = on ? '' : 'none'; if (on) n.label.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%)`; }
  for (const p of PLAYERS) { if (!p.label) continue; _v.copy(p.B.pos); _v.y = 2.8; _v.project(camera);
    const on = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1; p.label.style.display = on && (S.running || MULTI) ? '' : 'none';
    if (on) p.label.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%)`; }
}

// shared screen: one pad per boat along the bottom (works with several fingers at once)
function buildPads() {
  const wrap = $('pads'); wrap.hidden = false; const face = SEAT === 'face';
  wrap.classList.toggle('face', face); $('hud').classList.toggle('face', face);
  const rows = face ? [document.createElement('div'), document.createElement('div')] : null;
  if (face) { rows[0].className = 'prow ptop'; rows[1].className = 'prow pbot'; wrap.append(rows[0], rows[1]); }
  for (const p of PLAYERS) {
    const flip = face && p.i % 2 === 1;   // boats 2 and 4 sit across the table
    const el = document.createElement('div'); el.className = 'pad'; el.style.borderColor = p.color;
    el.innerHTML = `<div class="ph"><i style="background:${p.color}"></i><b>${p.name}</b><span class="pg"></span></div>
      <div class="pbody"><div class="joy"><div class="knob" style="background:${p.color}"></div></div>
      <div class="pbtns"><button class="primary pmain">Lower trawl</button><button class="phaul" hidden>Haul gillnet</button>
      <div class="pdock" hidden><button class="pun">Unload</button><button class="pcy">Change gear</button></div></div></div>
      <div class="pst"><span class="phold"></span><span class="pc"></span></div><div class="bar"><i class="phb" style="width:0;background:${p.color}"></i></div>`;
    (face ? rows[flip ? 0 : 1] : wrap).appendChild(el); p.pad = el; if (flip) el.classList.add('flip');
    el.querySelector('.pmain').onclick = () => doAct(p, 'main'); el.querySelector('.phaul').onclick = () => doAct(p, 'haul');
    el.querySelector('.pun').onclick = () => doAct(p, 'unload'); el.querySelector('.pcy').onclick = () => doAct(p, 'cycle');
    const joy = el.querySelector('.joy'), knob = el.querySelector('.knob'); let pid = null;
    const move = e => { const r = joy.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } p.ctl.joy = { x, y }; knob.style.transform = `translate(${(flip ? -x : x) * R * 0.62}px,${(flip ? -y : y) * R * 0.62}px)`; };
    joy.addEventListener('pointerdown', e => { pid = e.pointerId; joy.setPointerCapture(pid); move(e); e.preventDefault(); });
    joy.addEventListener('pointermove', e => { if (e.pointerId === pid) move(e); });
    const up = e => { if (e.pointerId !== pid) return; pid = null; p.ctl.joy = null; knob.style.transform = ''; };
    joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up);
  }
}
function padHud() {
  if (MODE !== 'shared' || !S.running) return;
  const prev = CUR;
  for (const p of PLAYERS) {
    if (!p.pad) continue; use(p); const g = S.gear, el = p.pad, { t, b } = totals();
    el.querySelector('.pg').textContent = GEAR[g].name;
    el.querySelector('.pmain').textContent = S.quotaHit ? 'Quota reached' : g === 'trawl' ? (S.active ? 'Haul up trawl' : 'Lower trawl') : g === 'troll' ? (S.active ? 'Reel in lines' : 'Lines out') : 'Set gillnet';
    el.querySelector('.phaul').hidden = g !== 'gillnet'; el.querySelector('.pdock').hidden = !atDock();
    el.querySelector('.phold').textContent = 'Hold ' + kgFmt(S.holdKg); el.querySelector('.pc').innerHTML = `<span style="color:var(--ok)">${kgFmt(t)}</span> · <span style="color:var(--bad)">${kgFmt(b)}</span>`;
    el.querySelector('.phb').style.width = Math.min(100, S.holdKg / S.holdCap * 100) + '%';
  }
  use(prev);
}

// class panel (shared screen and teacher screen)
function classHud() {
  const eh = envHealth(), T = temp(), O = oxygen(T); E.O = O;
  const prev = CUR, rows = PLAYERS.map(p => { use(p); const { t, b } = totals(); return { p, t, b, sc: score(), hold: S.holdKg }; }); use(prev);
  rows.sort((x, y) => y.sc - x.sc);
  const ct = rows.reduce((a, r) => a + r.t, 0), cb = rows.reduce((a, r) => a + r.b, 0);
  $('cDay').textContent = 'Day ' + S.day + ' / ' + S.len; $('cDayBar').style.width = Math.round(S.t / DAY * 100) + '%';
  $('cEnv').textContent = Math.round(eh * 100) + '%'; $('cEnvBar').style.width = Math.round(eh * 100) + '%'; $('cEnvBar').className = eh < 0.5 ? 'low' : '';
  $('cT').textContent = T.toFixed(1) + ' °C'; $('cO').textContent = Math.round(O * 100) + '%'; $('cOBar').style.width = Math.round(O * 100) + '%';
  $('cCatch').textContent = kgFmt(ct); $('cBy').textContent = kgFmt(cb); $('cVil').textContent = vilText();
  $('cBoats').innerHTML = rows.length ? rows.map(r => `<div><i style="background:${r.p.color}"></i>${r.p.name}<span style="color:var(--ok)">${kgFmt(r.t)}</span><span style="color:var(--bad)">${kgFmt(r.b)}</span><b>${r.sc.toLocaleString()}</b></div>`).join('') : '<div class="mute">No boats yet</div>';
  const pl = Object.keys(SPECIES).map(k => `<div><span class="dot" style="background:${SPECIES[k].color}"></span>${SPECIES[k].name}<b>${count(k)}${k === 'mackerel' && E.away ? ' <span class="mute">(+' + E.away + ' moved away)</span>' : ''}</b></div>`).join('');
  $('pops').innerHTML = pl;
  drawGraph($('graph'), false);
}

// end of season for the whole class: one report with every boat
function endClass() {
  S.running = false; for (const p of PLAYERS) { use(p); if (S.hold.length) unload(); } record();
  const AGG = { i: -1, name: 'Class', st: newSt(), ghost: true }, rows = [];
  for (const p of PLAYERS) {
    use(p); const { t, b } = totals(), weed = (p.st.byGear.trawl || {}).weedLost || 0; rows.push({ p, t, b, sc: score(), weed });
    for (const [k, v] of Object.entries(p.st.totals)) { const a = AGG.st.totals[k] || (AGG.st.totals[k] = { n: 0, kg: 0 }); a.n += v.n; a.kg += v.kg; }
    for (const [g, v] of Object.entries(p.st.byGear)) { const a = AGG.st.byGear[g] || (AGG.st.byGear[g] = { target: 0, bycatch: 0, sets: 0, weedLost: 0 }); for (const k in v) a[k] += v[k]; }
  }
  rows.sort((x, y) => y.sc - x.sc);
  const s0 = E.s0, en = E.hist[E.hist.length - 1];
  const checks = s0 && en ? [[en.weed >= 0.7, 'Seaweed stayed above 70%', Math.round(en.weed * 100) + '%'], [en.mahi >= s0.mahi * 0.7, 'Mahi mahi kept at least 70% of their start', s0.mahi + ' → ' + en.mahi], [en.mackerel >= s0.mackerel * 0.6, 'Sardinella (in total) kept at least 60%', s0.mackerel + ' → ' + en.mackerel], [en.angel >= s0.angel * 0.7, 'Angelfish kept at least 70%', s0.angel + ' → ' + en.angel]] : [];
  const ok = checks.filter(c => c[0]).length;
  const goal = checks.length ? `<h3>Did the class keep the sea healthy?</h3><p><b style="color:${ok === checks.length ? 'var(--ok)' : 'var(--bad)'}">${ok === checks.length ? 'Yes: the whole class kept the sea healthy.' : ok + ' of ' + checks.length + ' checks passed.'}</b> Every boat shares one sea, so the class passes or fails together.</p><ul class="ev">${checks.map(c => `<li>${c[0] ? '✔' : '✘'} ${c[1]} <span class="mute">(${c[2]})</span></li>`).join('')}</ul><p class="mute small">Next season, hold a fishing council: agree on rules (a quota, closed reefs, only some gear) and see if they help.</p>` : '';
  const boats = goal + awardsHTML() + `<h3>Every boat</h3><table><tr><th>Boat</th><th>Target</th><th>Bycatch</th><th>Bycatch share</th><th>Seaweed torn up</th><th>Fed the village</th><th>Rule breaks</th><th>Score</th></tr>${rows.map(r => `<tr><td><span class="dot" style="background:${r.p.color}"></span> ${r.p.name}</td><td>${kgFmt(r.t)}</td><td>${kgFmt(r.b)}</td><td>${r.t + r.b ? Math.round(r.b / (r.t + r.b) * 100) : 0}%</td><td>${Math.round(r.weed / WEEDS.length * 100)}%</td><td>${kgFmt(r.p.st.fed || 0)}</td><td>${r.p.st.offences || 0}</td><td>${r.sc.toLocaleString()}</td></tr>`).join('') || '<tr><td colspan="8">No boats this season.</td></tr>'}</table>
    <p class="mute small">Everyone fished the same sea, so every boat's catch changed it for the others. Who caught the most with the least bycatch? Did anyone strip the reefs for everyone?</p>`;
  use(AGG); ACTOR = null;
  const realMulti = true;
  // reuse the single-boat report with the class's combined catch
  const keep = endSeasonSolo; keep();
  $('endBody').querySelector('h2').textContent = 'Class season report · ' + CFG.code;
  const yf = [...$('endBody').querySelectorAll('h3')].find(h => h.textContent === 'Your fishing'); if (yf) { yf.textContent = 'The class\'s fishing (all boats together)'; yf.insertAdjacentHTML('beforebegin', boats); }
  if (MODE === 'host') { $('again').textContent = 'Next season (same class)'; $('again').onclick = () => { location.href = classLink(); }; }
  if (MODE === 'host') for (const p of PLAYERS) if (p.conn) { const st = { ...p.st, hold: [] }; netSend(p.conn, { t: 'end', st, hist: E.hist, ev: E.events, s0: E.s0, maxT: E.maxT, minT: E.minT, weeds: weedStr(), classRows: boats }); }
  return realMulti;
}

// ---------------- class network (teacher screen = the sea; each student device = one boat)
const JOIN = { role: (Q.get('role') || 'fisher'), vote: null, conn: null, idx: -1, fish: new Map(), nets: new Map(), sendT: 0, last: '' };
let PEER = null, BC = null; const CONNS = new Set();
function netSend(c, m) { try { if (c) c.send(m); } catch (e) { } }
function netAll(m) { for (const c of CONNS) netSend(c, m); }
function loadPeer() { return window.Peer ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('Could not load the connection library. Check the internet connection.')); document.head.appendChild(sc); }); }
const hostId = () => 'copo-trawler-' + CFG.code.toLowerCase();
// BroadcastChannel stand-in for PeerJS (same browser): lets the class mode be tested on one computer
function bcConn(peerId, myId) { return { peer: peerId, send: m => BC.postMessage({ to: peerId, from: myId, m }), handlers: {}, on(ev, f) { this.handlers[ev] = f; } }; }

async function hostLobby() {
  $('lobby').hidden = false; $('lCode').textContent = CFG.code;
  const link = new URL(location.href.split('?')[0]); link.searchParams.set('mode', 'join'); link.searchParams.set('code', CFG.code); if (NET === 'bc') link.searchParams.set('net', 'bc');
  $('lLink').textContent = link.toString().replace(/^https?:\/\//, ''); $('lLink').href = link.toString();
  $('lSettings').textContent = settingsText(); predMount($('lPred'));
  document.querySelectorAll('#lEnf button').forEach(b => b.onclick = () => { if (b.dataset.v === 'vote') useVote = true; else { useVote = false; CFG.enf = +b.dataset.v; } lobbyVotes(); });
  lobbyVotes();
  $('lStart').onclick = () => { if (!PLAYERS.length && !confirmNoBoats()) return; const r = voteResult(); if (useVote && r) CFG.enf = r.best; startSeason(CFG.len); const a = ACTOR; ACTOR = null; banner('Enforcement: ' + ENFS[CFG.enf], ENF[CFG.enf] + (useVote && r ? ' (chosen by the class vote).' : '.') + ' The goal: a thriving village and a healthy sea, together.'); ACTOR = a; };
  const onConn = c => {
    c.on('data', d => hostData(c, d));
    c.on('close', () => { CONNS.delete(c); const p = PLAYERS.find(q => q.conn === c); if (p) { p.gone = true; p.conn = null; if (p.label) p.label.classList.add('gone'); lobbyList(); } });
  };
  if (NET === 'bc') {
    BC = new BroadcastChannel('trawler-' + CFG.code); const conns = new Map();
    BC.onmessage = e => { const { to, from, m } = e.data; if (to !== 'host') return; let c = conns.get(from); if (!c) { c = bcConn(from, 'host'); conns.set(from, c); onConn(c); } c.handlers.data && c.handlers.data(m); };
    $('lStatus').textContent = 'Ready (test mode): students can join.'; return;
  }
  try {
    $('lStatus').textContent = 'Opening the class…'; await loadPeer();
    PEER = new Peer(hostId());
    PEER.on('open', () => $('lStatus').textContent = 'Ready: students can join now.');
    PEER.on('connection', c => { onConn(c); });
    PEER.on('error', e => { $('lStatus').textContent = e.type === 'unavailable-id' ? 'That class code is already in use by another class. Pick a different code on the start screen.' : 'Connection problem: ' + (e.type || e.message) + '. Check the internet connection, then reload.'; });
    PEER.on('disconnected', () => { try { PEER.reconnect(); } catch (e) { } });
  } catch (e) { $('lStatus').textContent = e.message; }
}
const VOTES = new Map(); let useVote = true;
const confirmNoBoats = () => confirm('No students have joined yet. Start the season anyway?');
function lobbyList() { lobbyVotes(); $('lList').innerHTML = PLAYERS.map(p => `<span class="chip${p.gone ? ' gone' : ''}"><i style="background:${p.color}"></i>${p.name}${p.role && p.role !== 'fisher' ? ` <span class="mute">· ${p.role === 'patrol' ? 'patrol' : p.role === 'ngo' ? 'conservation' : 'scientist'}</span>` : ''}</span>`).join('') || '<span class="mute">Nobody yet. Students open the link above, or the Trawler page, and choose “Join a class”.</span>'; $('lCount').textContent = PLAYERS.filter(p => !p.gone).length; }
function voteResult() { const n = [0, 0, 0, 0]; for (const v of VOTES.values()) n[v]++; const tot = n.reduce((a, b) => a + b, 0); if (!tot) return null; let best = 0; n.forEach((x, i) => { if (x > n[best]) best = i; }); return { n, tot, best }; }
function lobbyVotes() {
  const r = voteResult(), el = $('lVotes'); if (!el) return;
  el.innerHTML = r ? ENFS.map((t, i) => `<div class="vrow"><span>${t}</span><i style="width:${Math.round(r.n[i] / r.tot * 100)}%"></i><b>${r.n[i]}</b></div>`).join('') + `<p class="small mute" style="margin:4px 0 0">${r.tot} vote${r.tot > 1 ? 's' : ''}. Most votes: <b>${ENFS[r.best]}</b>.</p>` : '<p class="small mute" style="margin:0">No votes yet: students vote on their screen while they wait.</p>';
  document.querySelectorAll('#lEnf button').forEach(b => b.classList.toggle('on', useVote ? b.dataset.v === 'vote' : +b.dataset.v === CFG.enf && b.dataset.v !== 'vote'));
}
function hostData(c, d) {
  if (!d || typeof d !== 'object') return;
  let p = PLAYERS.find(q => q.conn === c);
  if (d.t === 'hello') {
    CONNS.add(c);
    if (!p) { const back = d.key && PLAYERS.find(q => q.key === d.key); if (back) { p = back; p.conn = c; p.gone = false; p.label && p.label.classList.remove('gone'); } }
    if (!p) { let nm = String(d.name || '').replace(/[<>&"]/g, '').slice(0, 16).trim() || 'Boat ' + (PLAYERS.length + 1); if (PLAYERS.some(q => q.name === nm)) nm += ' ' + (PLAYERS.length + 1); p = addPlayer(nm, colorFor(PLAYERS.length), { conn: c }); p.key = d.key; setRole(p, String(d.role || 'fisher')); if (!CFG.gear.includes(p.st.gear)) p.st.gear = CFG.gear[0]; }
    netSend(c, { t: 'cfg', cfg: CFG, role: p.role, idx: p.i, running: S.running, len: S.len, roster: roster(), weeds: weedStr(), hist: E.hist, ev: E.events, s0: E.s0 });
    if (d.vote != null) VOTES.set(p, clamp(+d.vote, 0, 3));
    lobbyList(); if (S.running) toastLocal(p.name + ' joined the class.'); return;
  }
  if (!p) return;
  if (d.t === 'role' && !S.running) { setRole(p, String(d.r)); lobbyList(); return; }
  if (d.t === 'vote') { VOTES.set(p, clamp(+d.v, 0, 3)); lobbyList(); return; }
  if (d.t === 'in') { p.ctl.turn = clamp(+d.turn || 0, -1, 1); p.ctl.thr = clamp(+d.thr || 0, -0.5, 1); if (d.turn || d.thr) p.B.target = null; }
  else if (d.t === 'tgt') { p.B.target = new THREE.Vector3(clamp(+d.x, -W, W), 0, clamp(+d.z, -H, H)); }
  else if (d.t === 'act') doAct(p, String(d.a), String(d.g || ''));
}
function toastLocal(m) { const a = ACTOR; ACTOR = null; toast(m); ACTOR = a; }
const roster = () => PLAYERS.map(p => [p.name, p.baseColor || p.color, p.role || 'fisher']);
const weedStr = () => WEEDS.map(w => w.s < 0.15 ? 0 : Math.max(1, Math.min(9, Math.round(w.s / w.max * 9)))).join('');
const GCODE = { trawl: 0, gillnet: 1, troll: 2 }, GNAME = ['trawl', 'gillnet', 'troll'], KINDS = Object.keys(SPECIES);
let netT = 0, netW = 0, netH = 0, lastRoster = '';
function netTick(dt) {
  if (!CONNS.size) return;
  netT += dt; netW += dt; netH += dt; if (netT < 0.1) return; netT = 0;
  const r2 = JSON.stringify(roster()); if (r2 !== lastRoster) { lastRoster = r2; netAll({ t: 'roster', roster: roster() }); }
  const r = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;   // fish to 0.1: students' screens smooth them anyway
  const base = { t: 'snap', day: S.day, tt: r(S.t), len: S.len, shift: E.shift, away: E.away, O: r(E.O), run: S.running,
    b: PLAYERS.map(p => [r(p.B.pos.x), r(p.B.pos.z), r(p.B.heading), r(p.B.speed), GCODE[p.st.gear], p.st.active ? 1 : 0]),
    f: FISH.filter(f => !f.caught).map(f => [f.id, KINDS.indexOf(f.kind), r1(f.holder.position.x), r1(f.holder.position.y), r1(f.holder.position.z), r1(f.holder.rotation.y), f.inNet ? 1 : 0]),   // each student only gets the fish near their own boat (see below)
    g: PLAYERS.flatMap(p => p.GILLNETS.filter(n => !n.hauled).map(n => [n.id, r(n.g.position.x), r(n.g.position.z), r(n.g.rotation.y), n.len])),
    m: MATS.map(m => [r(m.mesh.position.x), r(m.mesh.position.z)]), v: [VIL.fam, r(VIL.food), r(VIL.sea)], n: NPCS.map(n => [NTYPES.indexOf(n.type), r(n.pos.x), r(n.pos.z), r(n.heading), n.mesh.visible && !n.hidden ? 1 : 0]), fk: Math.round(FACT.kg) };
  if (netW > 2) { netW = 0; base.weeds = weedStr(); }
  if (netH > 3) { netH = 0; base.hist = E.hist; base.ev = E.events; base.s0 = E.s0; base.maxT = E.maxT; base.minT = E.minT; }
  const NEAR = 60;   // a student's screen and sonar never show fish further than this: sending only these keeps a 30-student class light on the school network
  for (const p of PLAYERS) if (p.conn) { const x = p.B.pos.x, z = p.B.pos.z; netSend(p.conn, { ...base, f: base.f.filter(q => Math.abs(q[2] - x) < NEAR && Math.abs(q[4] - z) < NEAR), me: { ...p.st, hold: [], holdN: p.st.hold.length } }); }
  for (const c of CONNS) if (!PLAYERS.some(p => p.conn === c)) netSend(c, base);
}

// ---------------- student device
async function joinConnect() {
  $('joinScr').hidden = false; $('jCode').textContent = CFG.code;
  const key = (() => { try { let k = sessionStorage.getItem('trawlerKey'); if (!k) { k = Math.random().toString(36).slice(2); sessionStorage.setItem('trawlerKey', k); } return k; } catch (e) { return Math.random().toString(36).slice(2); } })();
  const hello = () => netSend(JOIN.conn, { t: 'hello', name: MYNAME, key, role: JOIN.role || 'fisher', vote: JOIN.vote });
  if (NET === 'bc') {
    BC = new BroadcastChannel('trawler-' + CFG.code); const me = 'c' + key;
    JOIN.conn = bcConn('host', me); BC.onmessage = e => { const { to, m } = e.data; if (to === me) joinData(m); };
    hello(); setTimeout(() => { if (JOIN.idx < 0) $('joinMsg').textContent = 'No class found with code ' + CFG.code + '. Check the code, and that your teacher\'s screen is open.'; }, 4000); return;
  }
  try {
    $('joinMsg').textContent = 'Connecting to class ' + CFG.code + '…'; await loadPeer();
    PEER = new Peer();
    PEER.on('open', () => { const c = PEER.connect(hostId(), { reliable: true }); JOIN.conn = c; c.on('open', hello); c.on('data', joinData); c.on('close', () => { $('joinScr').hidden = false; $('joinMsg').textContent = 'Lost the connection to your teacher\'s screen. Reload to join again: your boat will be waiting.'; }); });
    PEER.on('error', e => { $('joinMsg').textContent = e.type === 'peer-unavailable' ? 'No class found with code ' + CFG.code + '. Check the code, and that your teacher\'s screen is open.' : 'Connection problem: ' + (e.type || e.message) + '. Check the internet connection, then reload.'; });
  } catch (e) { $('joinMsg').textContent = e.message; }
}
function syncRoster(ro) { ro.forEach(([n, col, role], i) => { if (!PLAYERS[i]) addPlayer(n, col); if (PLAYERS[i].role !== role) setRole(PLAYERS[i], role); }); }
function applyMirror(d) {
  if (d.weeds) for (let i = 0; i < WEEDS.length && i < d.weeds.length; i++) { const v = +d.weeds[i]; WEEDS[i].s = v === 0 ? 0 : WEEDS[i].max * v / 9; }
  if (d.hist) { E.hist = d.hist; E.events = d.ev || E.events; if (d.s0) E.s0 = d.s0; if (d.maxT != null) { E.maxT = d.maxT; E.minT = d.minT; } }
}
function joinData(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'cfg') {
    Object.assign(CFG, d.cfg); JOIN.idx = d.idx; syncRoster(d.roster); use(PLAYERS[JOIN.idx]); if (d.role) { JOIN.role = d.role; setRole(CUR, d.role); } applyMirror(d);
    closedMarks.visible = CFG.closed; document.querySelectorAll('[data-gear]').forEach(b => b.hidden = !CFG.gear.includes(b.dataset.gear));
    for (const id of ['bEvents', 'bSpeed', 'bPause', 'bWait']) $(id).hidden = true;
    predMount($('jPred')); joinPickers();
    if (d.running) joinStart(d.len); else $('joinMsg').innerHTML = `You're in as <b style="color:${CUR.color}">${CUR.name}</b>. Waiting for your teacher to start the season…`;
  } else if (d.t === 'roster') syncRoster(d.roster);
  else if (d.t === 'start') { if (d.cfg) Object.assign(CFG, d.cfg); closedMarks.visible = CFG.closed; joinStart(d.len); }
  else if (d.t === 'snap') { JOIN.snap = d; JOIN.snapT = performance.now(); applyMirror(d); }
  else if (d.t === 'toast') toast(d.m); else if (d.t === 'feed') feed(d.m, d.c); else if (d.t === 'banner') banner(d.h, d.m);
  else if (d.t === 'pause') { S.paused = d.v; $('pause').hidden = !d.v; $('pause').querySelector('h2').textContent = 'Your teacher paused the game'; $('bResume').hidden = true; }
  else if (d.t === 'end') { if (CUR) Object.assign(CUR.st, d.st); applyMirror(d); predLoad(); JOIN.classRows = d.classRows; S.running = false; endSeason(); }
}
function joinPickers() {
  const el = $('jRole'); if (!el) return;
  el.innerHTML = `<label>Your role</label><div class="opts">${['fisher', 'patrol', 'ngo', 'sci'].map(r => `<button type="button" data-r="${r}" class="${(JOIN.role || 'fisher') === r ? 'on' : ''}">${r === 'fisher' ? 'Fisher' : r === 'patrol' ? 'Fisheries patrol' : r === 'ngo' ? 'Conservation group' : 'Scientist'}</button>`).join('')}</div>
    <p class="hint small" style="margin:4px 0 8px">Most of the class fish. The patrol checks the rules, the conservation group reports damage, the scientist surveys the fish. Everyone works for the same village.</p>
    <label>Vote: how strict should the patrol be?</label><div class="opts">${ENFS.map((t, i) => `<button type="button" data-v="${i}" class="${JOIN.vote === i ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { JOIN.role = b.dataset.r; netSend(JOIN.conn, { t: 'role', r: JOIN.role }); el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); });
  el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { JOIN.vote = +b.dataset.v; netSend(JOIN.conn, { t: 'vote', v: JOIN.vote }); el.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); });
}
function joinStart(len) {
  if (JOIN.idx < 0) return;
  if (CUR.role && CUR.role !== 'fisher') document.querySelectorAll('[data-gear]').forEach(b => b.hidden = true);
  S.len = len; S.running = true; $('joinScr').hidden = true; $('end').hidden = true; $('start').hidden = true; $('hud').hidden = false;
  $('legend').innerHTML = legendHTML();
  banner(CUR.role && CUR.role !== 'fisher' ? ROLES[CUR.role].name + ' ' + CUR.name : 'Welcome, captain ' + CUR.name, CUR.role === 'patrol' ? 'Sail up to fishing boats and inspect them. Catch anyone fishing in a closed area or over the quota.' : CUR.role === 'ngo' ? 'Find boats doing harm (trawling over the reefs, lots of bycatch), film them and report them.' : CUR.role === 'sci' ? 'Sail the sea and run a survey once a day. Your results and advice go to the whole class.' : 'Bring back sardinella and mahi mahi for the village on the coast of Senegal; sharks, angelfish and jellyfish are bycatch. The whole class shares this sea and this village, and so does a foreign-owned industrial trawler.');
  hud();
}
function clientFrame(dt) {
  // the teacher's screen runs the sea: if its updates stop (screen closed, asleep, or in a background tab), say so instead of freezing silently
  if (S.running && JOIN.snapT) {
    const gap = performance.now() - JOIN.snapT;
    if (gap > 4000 && !JOIN.lost) {
      JOIN.lost = true; $('joinScr').hidden = false; $('jRole').hidden = true; $('jPred').hidden = true;
      $('joinMsg').innerHTML = 'Lost touch with your teacher\'s screen. It has to stay open and in front for the sea to move.<br><span class="mute small">This clears by itself when the screen is back.</span><br><button type="button" id="jRetry" style="margin-top:8px">Reconnect</button>';
      $('jRetry').onclick = () => location.reload();
    } else if (gap < 1000 && JOIN.lost) { JOIN.lost = false; $('joinScr').hidden = true; $('jRole').hidden = false; $('jPred').hidden = false; }
  }
  const d = JOIN.snap; if (!d || JOIN.idx < 0) return;
  S.day = d.day; S.t = d.tt; S.len = d.len; E.shift = d.shift; E.away = d.away;
  if (d.me && CUR) { for (const k of PKEYS) if (k in d.me) CUR.st[k] = d.me[k]; }
  const k = 1 - Math.exp(-dt * 10), prev = CUR;
  d.b.forEach((bb, i) => { const p = PLAYERS[i]; if (!p) return; use(p);
    B.pos.x += (bb[0] - B.pos.x) * k; B.pos.z += (bb[1] - B.pos.z) * k; let dh = bb[2] - B.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); B.heading += dh * k; B.speed = bb[3];
    p.st.gear = GNAME[bb[4]]; p.st.active = !!bb[5];
    boat.position.copy(B.pos); boat.position.y = Math.sin(performance.now() / 600) * 0.06; boat.rotation.set(0, B.heading, 0);
    gearVisual(new THREE.Vector3(Math.sin(B.heading), 0, Math.cos(B.heading))); });
  use(prev);
  // fish
  const seen = new Set();
  for (const f of d.f) {
    seen.add(f[0]); let o = JOIN.fish.get(f[0]);
    if (!o) { const kind = KINDS[f[1]]; o = { kind, sp: SPECIES[kind], ...makeFish(kind) }; o.holder.position.set(f[2], f[3], f[4]); o.holder.rotation.y = f[5]; JOIN.fish.set(f[0], o); FISH.push(o); }
    const h = o.holder; h.position.x += (f[2] - h.position.x) * k; h.position.y += (f[3] - h.position.y) * k; h.position.z += (f[4] - h.position.z) * k;
    let dr = f[5] - h.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); h.rotation.y += dr * k;
    if (h.userData.mixer) h.userData.mixer.update(dt);
    if (h.userData.bell) { const s2 = 1 + 0.12 * Math.sin(performance.now() / 400 + f[0]); h.userData.bell.scale.set(s2, 2 - s2, s2); }
    const near = CUR && Math.hypot(h.position.x - CUR.B.pos.x, h.position.z - CUR.B.pos.z) < 12; o.ring.visible = near; if (near) o.ring.position.set(h.position.x, 0.05, h.position.z);
  }
  for (const [id, o] of JOIN.fish) if (!seen.has(id)) { removeFish(o); JOIN.fish.delete(id); const i = FISH.indexOf(o); if (i >= 0) FISH.splice(i, 1); }
  // nets and weed mats
  const nseen = new Set();
  for (const n of d.g) { nseen.add(n[0]); let g = JOIN.nets.get(n[0]); if (!g) { g = gillnetMesh(n[4]); JOIN.nets.set(n[0], g); } g.position.set(n[1], 0, n[2]); g.rotation.y = n[3]; }
  for (const [id, g] of JOIN.nets) if (!nseen.has(id)) { scene.remove(g); JOIN.nets.delete(id); }
  d.m.forEach((m, i) => { if (MATS[i]) { MATS[i].mesh.position.x = m[0]; MATS[i].mesh.position.z = m[1]; } });
  if (d.fk != null) FACT.kg = d.fk;
  if (d.v) { if (VIL.fam !== d.v[0]) { VIL.fam = d.v[0]; villageShow(); } VIL.food = d.v[1]; VIL.sea = d.v[2]; }
  if (d.n) { d.n.forEach((q, i) => { let n = NPCS[i]; if (!n || n.type !== NTYPES[q[0]]) { if (n) { scene.remove(n.mesh); n.label.remove(); } n = addNpc(NTYPES[q[0]]); NPCS.pop(); NPCS[i] = n; n.pos.set(q[1], 0, q[2]); }
    n.pos.x += (q[1] - n.pos.x) * k; n.pos.z += (q[2] - n.pos.z) * k; let dh = q[3] - n.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); n.heading += dh * k; n.mesh.position.set(n.pos.x, 0, n.pos.z); n.mesh.rotation.set(0, n.heading, 0); n.mesh.visible = q[4] !== 0; n.label.style.visibility = q[4] !== 0 ? '' : 'hidden'; });
    while (NPCS.length > d.n.length) { const n = NPCS.pop(); scene.remove(n.mesh); n.label.remove(); } }
  // steering: send the keys when they change
  JOIN.sendT += dt; const { turn, thr } = ctlInput(CUR), sig = turn + ',' + thr;
  if (S.running && (sig !== JOIN.last || JOIN.sendT > 1)) { JOIN.last = sig; JOIN.sendT = 0; netSend(JOIN.conn, { t: 'in', turn, thr }); if (turn || thr) marker.visible = false; }
  hudT += dt; if (hudT > 0.25 && S.running) { hudT = 0; hud(); }
}

// ---------------- create the boats for this mode
if (MODE === 'solo') use(addPlayer('You', '#2f5f8a'));
else if (MODE === 'shared') { for (let i = 0; i < NPLAY; i++) addPlayer('Boat ' + (i + 1), COLORS[i]); use(PLAYERS[0]); }
else use(addPlayer('Teacher', '#2f5f8a', { ghost: true }));   // host and join: a placeholder until the class connects
if (MULTI) {
  $('tl').hidden = true; $('ctl').hidden = true; $('info').hidden = true; $('cls').hidden = false; $('hud').classList.add('multi');
  if (MODE === 'shared') { buildPads(); $('hud').classList.add('shared'); }
  $('cSpeed').onclick = () => { S.speedUp = S.speedUp === 1 ? 2 : S.speedUp === 2 ? 4 : 1; $('cSpeed').textContent = '×' + S.speedUp; };
  $('cEvents').onclick = () => $('evMenu').hidden = !$('evMenu').hidden; $('cPause').onclick = togglePause;
}

$('bMain').onclick = () => act('main'); $('bHaul').onclick = () => act('haul'); $('bUnload').onclick = () => act('unload'); $('bPause').onclick = togglePause; $('bResume').onclick = togglePause;
document.querySelectorAll('[data-gear]').forEach(b => b.onclick = () => act('gear', b.dataset.gear));
$('bWait').onclick = () => act('rest');
$('bInfo').onclick = () => $('info').classList.toggle('open');
$('bSpeed').onclick = () => { S.speedUp = S.speedUp === 1 ? 2 : S.speedUp === 2 ? 4 : 1; $('bSpeed').textContent = '×' + S.speedUp; };
$('bEvents').onclick = () => $('evMenu').hidden = !$('evMenu').hidden; $('bEvClose').onclick = () => $('evMenu').hidden = true;
$('bHeat').onclick = () => { heatWave(); $('evMenu').hidden = true; }; $('bCold').onclick = () => { coldSnap(); $('evMenu').hidden = true; };
setupUI();

(async function boot() {
  for (const k of Object.keys(SPECIES)) MODELS[k] = SPECIES[k].file ? await loadModel(SPECIES[k].file).catch(() => null) : null;
  if (MODE !== 'join') {
    for (let i = 0; i < START.mackerel / 7; i++) spawnSchool(7);
    for (const k of ['mahi', 'shark', 'angel', 'jelly']) for (let i = 0; i < START[k]; i++) spawnFish(k);
  }
  $('loading').hidden = true;
  if (MODE === 'host') hostLobby();
  else if (MODE === 'join') joinConnect();
  else if (CFG.go) startSeason(CFG.len); else $('start').hidden = false;
  requestAnimationFrame(frame);
})();
window.__tr = { NPCS, VIL, REEFS, npcUpdate, violation, villageDay, punish, PLAYERS, use, doAct, MODE, JOIN: () => JOIN, E, CFG, ecoDay, temp, snapshot, record, buildQuiz, heatWave, count, keys, step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { const fw = updateBoat(dt); updateGear(dt, fw); updateGillnets(dt); updateFish(dt); } }, S, B, FISH, WEEDS, MATS, envHealth, score, startSeason, mainAction, setGillnet, haulNearest, unload, newDay, endSeason, switchGear };
