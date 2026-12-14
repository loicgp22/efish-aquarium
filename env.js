// The world around the aquarium for each place: seafloor (or river/lake bed) out to the horizon, habitat
// scenery, a moving water surface, light rays, marine snow, bubbles and distant schools.
// Ported from the Unity AquariumEnvironment. Logic runs in Unity's coordinates (z = forward) and is
// written out with z flipped for three.js (camera looks down -z). Everything is flat-shaded in code.
import * as THREE from 'three';

const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const lerpC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE = [1, 1, 1], BLACK = [0, 0, 0];
const clamp01 = x => Math.max(0, Math.min(1, x));
const ilerp = (a, b, v) => clamp01((v - a) / (b - a));

// --- Perlin noise, 0..1 like Unity's Mathf.PerlinNoise
const P = new Uint8Array(512); { const p = []; for (let i = 0; i < 256; i++) p[i] = i; let s = 1337; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
export function perlin(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
  const u = fade(x), v = fade(y), a = P[X] + Y, b = P[X + 1] + Y;
  const r = (1 - v) * ((1 - u) * grad(P[a], x, y) + u * grad(P[b], x - 1, y)) + v * ((1 - u) * grad(P[a + 1], x, y - 1) + u * grad(P[b + 1], x - 1, y - 1));
  return clamp01(r * 0.7 + 0.5);
}
export function hashStr(s) { let h = 23; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
function rng(seed) { let s = (Math.abs(seed) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

import { EXTRA_REGIONS } from './regions.js';
const EXTRA = Object.fromEntries(EXTRA_REGIONS.map(r => [r.key, r]));
export function themeFor(region) {
  if (EXTRA[region]) { // newer places: the parent's look with their own changes
    const x = EXTRA[region], t = themeFor(x.parent);
    for (const [k, v] of Object.entries(x.theme || {})) t[k] = typeof v === 'string' && v[0] === '#' ? hex(v) : v;
    if (x.fresh && !t.river && !t.lakeBed) t.river = 1;
    return t;
  }
  const t = { water: hex('#2E7FA6'), deep: hex('#0F3A55'), surface: hex('#BFE8F2'), sand: hex('#D8C79A'), sand2: hex('#C8B585'), rock: hex('#6E7276'), rock2: hex('#565A5E'), mud: hex('#7A6A4E'), visibility: 60, floorY: -3.2, surfaceY: 7 };
  const set = o => Object.assign(t, o);
  switch (region) {
    case 'coral-triangle': case 'indian-ocean': case 'red-sea': case 'caribbean':
      set({ water: hex(region === 'red-sea' ? '#2A9AC0' : '#2AA6B8'), deep: hex('#0E4E72'), surface: hex('#D8F6F8'), sand: hex('#EADFB8'), sand2: hex('#DCCB98'), reef: 1, seagrass: 1, clear: 1, warm: 1, visibility: 95, mangrove: region === 'caribbean' || region === 'coral-triangle' }); break;
    case 'mediterranean': set({ water: hex('#2A88C0'), deep: hex('#0E3A6A'), seagrass: 1, rocky: 1, clear: 1, visibility: 90, sand: hex('#E2D5AE') }); break;
    case 'north-pacific': set({ water: hex('#2E7A86'), deep: hex('#0E3442'), kelp: 1, rocky: 1, visibility: 50, sand: hex('#A89A7A') }); break;
    case 'north-atlantic': set({ water: hex('#3A7A80'), deep: hex('#103236'), kelp: 1, rocky: 1, shipwreck: 1, visibility: 45, sand: hex('#A89E80') }); break;
    case 'south-atlantic': set({ water: hex('#2E7486'), deep: hex('#0E3040'), kelp: 1, rocky: 1, visibility: 40 }); break;
    case 'nw-pacific': set({ water: hex('#2A6E96'), deep: hex('#0C2E4A'), rocky: 1, kelp: 1, seagrass: 1, visibility: 60 }); break;
    case 'humboldt': set({ water: hex('#3A7A6E'), deep: hex('#123A34'), rocky: 1, kelp: 1, visibility: 30, sand: hex('#8E8468') }); break;
    case 'arctic': set({ water: hex('#3A7A8E'), deep: hex('#0E2E3E'), surface: hex('#EEF6FA'), ice: 1, rocky: 1, kelp: 1, visibility: 60, sand: hex('#8A8A80'), surfaceY: 6.5 }); break;
    case 'southern-ocean': set({ water: hex('#2A6A9A'), deep: hex('#0A2240'), surface: hex('#F2F8FC'), ice: 1, rocky: 1, sponges: 1, visibility: 80, sand: hex('#7E8288'), surfaceY: 6.5 }); break;
    case 'great-lakes': set({ water: hex('#4E8A86'), deep: hex('#183A3A'), lakeBed: 1, shipwreck: 1, rocky: 1, visibility: 40, sand: hex('#B8A880'), sand2: hex('#9A8C6E') }); break;
    case 'baikal': set({ water: hex('#3A90B0'), deep: hex('#0E2E50'), lakeBed: 1, rocky: 1, sponges: 1, clear: 1, visibility: 120, sand: hex('#9A9A90') }); break;
    case 'african-lakes': set({ water: hex('#4E8E8A'), deep: hex('#1A4040'), lakeBed: 1, rocky: 1, warm: 1, visibility: 30, sand: hex('#C8B88A') }); break;
    case 'amazon': set({ water: hex('#7A6A3A'), deep: hex('#2E2812'), surface: hex('#C8B87A'), river: 1, floodedForest: 1, warm: 1, visibility: 16, sand: hex('#6A5636'), sand2: hex('#5A4A2E'), mud: hex('#4E3E26'), surfaceY: 6 }); break;
    case 'mekong': case 'mississippi': case 'murray-darling':
      set({ water: hex(region === 'mississippi' ? '#7A7A4E' : region === 'mekong' ? '#8A7A52' : '#7A7458'), deep: hex('#2E2C1C'), surface: hex('#C8C08E'), river: 1, warm: region !== 'mississippi', visibility: 13, sand: hex('#7A6A4A'), sand2: hex('#6A5A3E'), mud: hex('#5A4A32'), surfaceY: 5.5 }); break;
    case 'european-rivers': set({ water: hex('#5A7E5E'), deep: hex('#1E2E22'), surface: hex('#C8DCC0'), river: 1, visibility: 22, sand: hex('#8A8268'), sand2: hex('#76705A'), surfaceY: 5.5 }); break;
  }
  return t;
}

// --- triangle builder with the same three-tone cartoon shading as the Unity version
const LIGHT = (() => { const v = [0.3, 1, 0.2]; const l = Math.hypot(...v); return v.map(x => x / l); })();
class Builder {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col, shade = true) {
    if (shade) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const L = Math.hypot(...n) || 1; n = n.map(x => x / L);
      const l = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
      if (l > 0.75) col = lerpC(col, WHITE, 0.12); else if (l < 0.15) col = lerpC(col, BLACK, 0.28);
    }
    for (const q of [a, b, c]) { this.p.push(q[0], q[1], -q[2]); this.c.push(col[0], col[1], col[2]); }
  }
  mesh(transparent = false, opacity = 1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    const lc = new Float32Array(this.c.length); const tmp = new THREE.Color();
    for (let i = 0; i < this.c.length; i += 3) { tmp.setRGB(this.c[i], this.c[i + 1], this.c[i + 2], THREE.SRGBColorSpace); lc[i] = tmp.r; lc[i + 1] = tmp.g; lc[i + 2] = tmp.b; }
    g.setAttribute('color', new THREE.BufferAttribute(lc, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent, opacity }));
  }
}

// icospheres for rocks and brain corals
function makeIco(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm);
  let f = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let s = 0; s < sub; s++) {
    const mid = new Map(), nf = [];
    const M = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (mid.has(k)) return mid.get(k); v.push(nrm(v[a].map((x, i) => (x + v[b][i]) / 2))); mid.set(k, v.length - 1); return v.length - 1; };
    for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2], ab = M(a, b), bc = M(b, c), ca = M(c, a); nf.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
    f = nf;
  }
  for (let i = 0; i < f.length; i += 3) [f[i + 1], f[i + 2]] = [f[i + 2], f[i + 1]];
  return { v, f };
}
function nrm(a) { const l = Math.hypot(...a); return a.map(x => x / l); }
const ICO1 = makeIco(1), ICO2 = makeIco(2);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const rotY = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };

const CORAL = ['#E87A6A', '#9A5AB8', '#E8C04A', '#5AB88A', '#E89A3A', '#C84A7A', '#4A9AC8'].map(hex);

let DOT;
function dotTexture() {
  if (DOT) return DOT;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); DOT = new THREE.CanvasTexture(c); return DOT;
}

// Caustics: the moving net of light that the waves focus onto the seafloor. Added to the floor and scenery
// materials (shader patch), fading with depth; switched off at night.
const U = { uTime: { value: 0 }, uCaus: { value: 0.3 }, uSurf: { value: 7 }, uNight: { value: 0 } };
function caustic(mat) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime, uCaus, uSurf, uNight;\nvarying vec3 vWPos;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `
  {
    vec2 q = vWPos.xz * 0.42;
    float v = sin(q.x * 2.9 + uTime * 0.9) + sin(q.y * 2.6 - uTime * 1.1) + sin((q.x + q.y) * 2.1 + uTime * 0.7) + sin((q.x - q.y) * 1.7 - uTime * 0.5);
    float c = pow(1.0 - abs(sin(v * 1.3)), 7.0);
    float fade = clamp(1.0 - (uSurf - vWPos.y) / 16.0, 0.0, 1.0);
    gl_FragColor.rgb += uCaus * (1.0 - uNight) * c * fade * vec3(0.85, 1.0, 0.95);
  }
  #include <fog_fragment>`);
  };
  mat.customProgramCacheKey = () => 'caustic';
  return mat;
}

export class Environment {
  constructor(scene) { this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.t = null; this.anim = []; }

  height(x, z) { // Unity coords
    const t = this.t; if (!t) return -3.2;
    const r = Math.hypot(x, z), s = this.s;
    let h = t.floorY;
    h += 0.25 * Math.sin(x * 0.9 + z * 0.3) * Math.sin(z * 0.7 + 1.3);
    h += 0.8 * (perlin(x * 0.05 + s, z * 0.05 + s) - 0.5);
    if (t.river) {
      const bank = ilerp(9, 24, Math.abs(x));
      h += bank * bank * (t.surfaceY - t.floorY + 2) + 1.5 * (perlin(z * 0.08, x * 0.1) - 0.5) * bank;
      h -= 0.6 * ilerp(30, 80, Math.abs(z));
      return h;
    }
    h -= Math.max(0, Math.min(120, r - 14)) * 0.06;
    if (t.rocky || t.reef || t.lakeBed) { const ridge = 1 - Math.abs(perlin(x * 0.025 - s, z * 0.025 + s) * 2 - 1); h += ridge * ridge * 3.5 * ilerp(12, 40, r); }
    const far = ilerp(t.visibility * 0.45, t.visibility * 0.8, r);
    h += far * (6 + 6 * perlin(Math.atan2(z, x) * 3 + s, 0.5));
    return h;
  }
  /** height under a three.js point */
  heightAt(x, z3) { return this.height(x, -z3); }

  build(region, detail = 1, over = null) {
    this.clear();
    const t = this.t = Object.assign(themeFor(region), over || {}); this.region = region;
    this.s = Math.abs(hashStr(region)) % 1000; this.rand = rng(hashStr(region));
    const R = (a, b) => a + this.rand() * (b - a);
    const toLinear = c => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
    this.dayBg = toLinear(t.water); this.nightBg = toLinear(lerpC(t.deep, hex('#02060E'), 0.6));
    this.scene.background = this.dayBg.clone();
    this.scene.fog = new THREE.Fog(this.dayBg.clone(), (t.fogVis || t.visibility) * 0.12, t.fogVis || t.visibility);
    U.uSurf.value = t.surfaceY; U.uCaus.value = t.river ? 0.05 : t.clear ? 0.34 : t.visibility >= 40 ? 0.26 : 0.14;
    this.tinted = [];

    // floor
    const fl = new Builder(); const Rr = Math.max(40, t.visibility * 0.9), seg = Math.round(72 * detail);
    const radii = []; for (let r = 0; r < Rr; r += 0.6 + r * 0.08 / detail) radii.push(r); radii.push(Rr);
    const Pt = (r, a) => { const x = r * Math.cos(a), z = r * Math.sin(a); return [x, this.height(x, z), z]; };
    const ground = (a, b, c) => {
      const n = nrm(cross(sub3(b, a), sub3(c, a))); if (n[1] < 0) n[1] = -n[1];
      const mid = mul(add(add(a, b), c), 1 / 3); const noise = perlin(mid[0] * 0.3 + 7, mid[2] * 0.3 + 3);
      let col = noise > 0.55 ? t.sand2 : t.sand;
      if (t.river && Math.abs(mid[0]) > 9) col = lerpC(t.mud, t.sand2, noise);
      if (n[1] < 0.75) col = noise > 0.5 ? t.rock : t.rock2;
      if (t.ice && mid[1] > t.surfaceY - 1) col = WHITE;
      return col;
    };
    for (let i = 0; i < radii.length - 1; i++) for (let k = 0; k < seg; k++) {
      const a0 = 2 * Math.PI * k / seg, a1 = 2 * Math.PI * (k + 1) / seg;
      const p00 = Pt(radii[i], a0), p01 = Pt(radii[i], a1), p10 = Pt(radii[i + 1], a0), p11 = Pt(radii[i + 1], a1);
      fl.tri(p00, p11, p10, ground(p00, p11, p10)); fl.tri(p00, p01, p11, ground(p00, p01, p11));
    }
    const floor = fl.mesh(); caustic(floor.material); this.tinted.push(floor.material); this.add(floor);

    // haze dome
    const dm = new Builder(); { const Rd = t.visibility * 0.85, sg = 24, rings = 12;
      for (let i = 0; i < rings; i++) for (let k = 0; k < sg; k++) {
        const v0 = (-0.5 + i / rings) * Math.PI, v1 = (-0.5 + (i + 1) / rings) * Math.PI, a0 = 2 * Math.PI * k / sg, a1 = 2 * Math.PI * (k + 1) / sg;
        const Q = (v, a) => [Math.cos(v) * Math.cos(a) * Rd, Math.sin(v) * Rd, Math.cos(v) * Math.sin(a) * Rd];
        const h = (i + 0.5) / rings; const col = h < 0.5 ? lerpC(t.deep, t.water, h * 2) : lerpC(t.water, t.surface, (h - 0.5) * 1.4);
        dm.tri(Q(v0, a0), Q(v1, a1), Q(v1, a0), col, false); dm.tri(Q(v0, a0), Q(v0, a1), Q(v1, a1), col, false);
      } }
    const dome = dm.mesh(); this.tinted.push(dome.material); dome.material.fog = false; dome.renderOrder = -1; dome.material.depthWrite = false; this.add(dome);

    // scenery
    const m = new Builder(); this.scenery(m, R, detail); const sc = m.mesh(); caustic(sc.material); this.tinted.push(sc.material); this.add(sc);
    this.surface(R);
    if (t.clear || (!t.river && t.visibility >= 40)) this.rays(R);
    this.snow(R); this.bubbles(R);
    if (!t.river) this.schools(R);
  }

  add(o) { this.group.add(o); return o; }
  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); }
    this.anim = [];
  }

  spot(R, rMin, rMax, tall) {
    const t = this.t;
    for (let i = 0; i < 20; i++) {
      const r = Math.sqrt(R(rMin * rMin, rMax * rMax)), a = R(0, 2 * Math.PI), x = r * Math.cos(a), z = r * Math.sin(a);
      if (tall && z > 0 && z < 15 && Math.abs(x) < z * 0.75 + 2) continue;
      if (t.river && Math.abs(x) > 26) continue;
      return [x, this.height(x, z), z];
    }
    return [rMax, this.height(rMax, 0), 0];
  }

  scenery(m, R, detail) {
    const t = this.t, vis = t.visibility, n = k => Math.round(k * detail), rnd = this.rand;
    const tube = (a, b, ra, rb, seg, c) => {
      const d = nrm(sub3(b, a)); const r = nrm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); const u = cross(d, r);
      for (let k = 0; k < seg; k++) {
        const a0 = 2 * Math.PI * k / seg, a1 = 2 * Math.PI * (k + 1) / seg;
        const o0 = add(mul(r, Math.cos(a0)), mul(u, Math.sin(a0))), o1 = add(mul(r, Math.cos(a1)), mul(u, Math.sin(a1)));
        m.tri(add(a, mul(o0, ra)), add(b, mul(o1, rb)), add(b, mul(o0, rb)), c); m.tri(add(a, mul(o0, ra)), add(a, mul(o1, ra)), add(b, mul(o1, rb)), c);
      }
    };
    const rock = (p, s, c, algae) => {
      const sy = R(0.4, 0.8), rot = R(0, 6.28);
      const pts = ICO1.v.map(v => { const k = 1 + 0.25 * (perlin(v[0] * 2 + p[0], v[2] * 2 + p[2]) - 0.5); return add(add(p, rotY([v[0] * s * k, v[1] * s * sy * k, v[2] * s * k * R(0.8, 1.2)], rot)), [0, -s * 0.2, 0]); });
      for (let i = 0; i < ICO1.f.length; i += 3) { const a = pts[ICO1.f[i]], b = pts[ICO1.f[i + 1]], cc = pts[ICO1.f[i + 2]]; let col = c; if (algae && (a[1] + b[1] + cc[1]) / 3 > p[1] + s * sy * 0.35) col = lerpC(c, hex('#5E7A3A'), 0.6); m.tri(a, b, cc, col); }
    };
    const shell = (p, s) => { const c = rnd() > 0.5 ? hex('#F2E8D8') : hex('#E8C8B0'); for (let k = 0; k < 6; k++) { const a0 = Math.PI * k / 6, a1 = Math.PI * (k + 1) / 6; m.tri(add(p, [0, s * 0.4, 0]), add(p, [Math.cos(a1) * s, 0.02, Math.sin(a1) * s]), add(p, [Math.cos(a0) * s, 0.02, Math.sin(a0) * s]), k % 2 ? lerpC(c, BLACK, 0.15) : c); } };
    const star = (p, s, c) => { const top = add(p, [0, s * 0.25, 0]); for (let k = 0; k < 10; k++) { const a0 = 2 * Math.PI * k / 10, a1 = 2 * Math.PI * (k + 1) / 10, r0 = k % 2 === 0 ? s : s * 0.35, r1 = k % 2 === 0 ? s * 0.35 : s; m.tri(top, add(p, [Math.cos(a1) * r1, 0.03, Math.sin(a1) * r1]), add(p, [Math.cos(a0) * r0, 0.03, Math.sin(a0) * r0]), c); } };
    const coral = () => CORAL[Math.floor(rnd() * CORAL.length)];
    const brain = (p, s) => { const c = coral(), c2 = lerpC(c, WHITE, 0.35); const pts = ICO2.v.map(v => add(p, [v[0] * s, Math.max(-0.1, v[1]) * s * 0.75, v[2] * s])); for (let i = 0; i < ICO2.f.length; i += 3) { const a = pts[ICO2.f[i]], b = pts[ICO2.f[i + 1]], cc = pts[ICO2.f[i + 2]]; const mid = sub3(mul(add(add(a, b), cc), 1 / 3), p); m.tri(a, b, cc, Math.sin((mid[0] + mid[2] * 0.6) * 14 / s) > 0.3 ? c2 : c); } };
    const stag = (p, s) => { const c = coral(), tip = lerpC(c, WHITE, 0.5); const br = (a, dir, len, r, d) => { const b = add(a, mul(dir, len)); tube(a, b, r, r * 0.75, 5, d >= 2 ? tip : c); if (d >= 2) return; for (let i = 0; i < 2; i++) br(b, nrm(add(dir, [R(-0.7, 0.7), R(0.1, 0.5), R(-0.7, 0.7)])), len * 0.75, r * 0.75, d + 1); }; for (let i = 0; i < 3; i++) br(p, nrm([R(-0.4, 0.4), 1, R(-0.4, 0.4)]), 0.5 * s, 0.06 * s, 0); };
    const table = (p, s) => { const c = coral(); tube(p, add(p, [0, 0.5 * s, 0]), 0.08 * s, 0.06 * s, 6, lerpC(c, BLACK, 0.2)); const top = add(p, [0, 0.55 * s, 0]), sg = 12; for (let k = 0; k < sg; k++) { const a0 = 2 * Math.PI * k / sg, a1 = 2 * Math.PI * (k + 1) / sg, r0 = s * (1 + 0.15 * Math.sin(k * 2.3)), r1 = s * (1 + 0.15 * Math.sin((k + 1) * 2.3)); const e0 = add(top, [Math.cos(a0) * r0, 0.05 * s, Math.sin(a0) * r0]), e1 = add(top, [Math.cos(a1) * r1, 0.05 * s, Math.sin(a1) * r1]); m.tri(add(top, [0, 0.06 * s, 0]), e1, e0, k % 2 === 0 ? c : lerpC(c, WHITE, 0.2)); m.tri(top, e0, e1, lerpC(c, BLACK, 0.3)); } };
    const fan = (p, s) => { const c = rnd() > 0.5 ? hex('#9A4AB8') : hex('#E8604A'); const a = R(0, 3.14), right = [Math.cos(a), 0, Math.sin(a)], nn = 9; for (let k = 0; k < nn; k++) { const f0 = (k / nn - 0.5) * 1.6, f1 = ((k + 1) / nn - 0.5) * 1.6; const a0 = add(p, mul(add(mul(right, Math.sin(f0)), [0, Math.cos(f0), 0]), s)), a1 = add(p, mul(add(mul(right, Math.sin(f1)), [0, Math.cos(f1), 0]), s)); m.tri(p, a0, a1, k % 2 ? lerpC(c, WHITE, 0.25) : c); } };
    const sponge = (p, s, green) => { const c = green ? hex('#5E8A3A') : (rnd() > 0.5 ? hex('#B0583A') : hex('#E8B04A')); const tubes = 1 + Math.floor(rnd() * 4); for (let i = 0; i < tubes; i++) { const off = mul([R(-0.3, 0.3), 0, R(-0.3, 0.3)], s), h = R(0.5, 1.3) * s; tube(add(p, off), add(add(p, off), [0, h, 0]), 0.15 * s, (green ? 0.1 : 0.2) * s, 7, i % 2 ? lerpC(c, BLACK, 0.15) : c); } };
    const grass = (p, h, c, blades) => { for (let i = 0; i < blades; i++) { const b = add(p, [R(-0.3, 0.3), 0, R(-0.3, 0.3)]); const a = R(0, 6.28), lean = R(-0.25, 0.25), hh = h * R(0.6, 1.1); const side = [Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04]; const tip = add(b, [lean, hh, lean * 0.5]); m.tri(sub3(b, side), tip, add(b, side), i % 3 === 0 ? lerpC(c, WHITE, 0.2) : c, false); } };
    const kelp = p => { const top = t.surfaceY - R(0, 1.5), sg = 8, c = hex('#8A6A22'), blade = hex('#A88A2E'); let prev = p; const sway = R(0, 6); for (let i = 1; i <= sg; i++) { const f = i / sg; const cur = [p[0] + 0.4 * Math.sin(f * 3 + sway), p[1] + (top - p[1]) * f, p[2] + 0.3 * Math.cos(f * 2 + sway)]; tube(prev, cur, 0.05, 0.04, 4, c); const a = R(0, 6.28); const dir = nrm([Math.cos(a), 0.6, Math.sin(a)]); const side = mul(nrm(cross(dir, [0, 1, 0])), 0.12); m.tri(sub3(cur, side), add(cur, mul(dir, 0.9)), add(cur, side), blade, false); prev = cur; } };
    const mangrove = p => { const c = hex('#6A5038'), top = t.surfaceY + 1.5; tube([p[0], top - 1.5, p[2]], [p[0], top + 2, p[2]], 0.3, 0.25, 6, c); for (let i = 0; i < 10; i++) { const a = 2 * Math.PI * i / 10 + R(-0.2, 0.2), r = R(1.5, 3); const st = [p[0], top - 0.8, p[2]], mid = [p[0] + Math.cos(a) * r * 0.5, top - 0.6, p[2] + Math.sin(a) * r * 0.5]; const end = [p[0] + Math.cos(a) * r, 0, p[2] + Math.sin(a) * r]; end[1] = this.height(end[0], end[2]); tube(st, mid, 0.12, 0.1, 5, c); tube(mid, end, 0.1, 0.12, 5, c); } };
    const trunk = p => { const c = rnd() > 0.5 ? hex('#4E3E2A') : hex('#5E4A32'), r = R(0.25, 0.7); tube(add(p, [0, -0.3, 0]), [p[0], t.surfaceY + 3, p[2]], r, r * 0.8, 7, c); for (let i = 0; i < 5; i++) { const a = 2 * Math.PI * i / 5 + R(-0.3, 0.3); const end = add(p, mul([Math.cos(a), 0, Math.sin(a)], r * 3)); end[1] = this.height(end[0], end[2]); tube(add(p, [0, r * 2, 0]), end, r * 0.4, r * 0.15, 4, c); } if (rnd() < 0.5) { const a = R(0, 6.28), b = [p[0], R(p[1] + 2, t.surfaceY), p[2]]; tube(b, add(b, [Math.cos(a) * 2.5, 1.2, Math.sin(a) * 2.5]), r * 0.3, r * 0.12, 4, c); } };
    const log = (p, len) => { const a = R(0, 6.28), dir = [Math.cos(a), R(-0.1, 0.25), Math.sin(a)], c = hex('#4A3A28'), r = R(0.15, 0.35); tube(add(p, [0, r * 0.5, 0]), add(add(p, mul(dir, len)), [0, r, 0]), r, r * 0.8, 6, c); for (let i = 0; i < 3; i++) { const b = add(add(p, mul(dir, len * R(0.2, 0.9))), [0, r, 0]); tube(b, add(b, [R(-0.8, 0.8), R(0.3, 1.2), R(-0.8, 0.8)]), r * 0.35, r * 0.1, 4, c); } };
    const wreck = p => { const hull = hex('#5A4A3A'), dark = hex('#3A2E24'), L = 12, W = 3, H = 2.2; const yaw = R(0.4, 1.2), roll = R(8, 18) * Math.PI / 180, pitch = R(-6, 6) * Math.PI / 180; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')); const T = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyQuaternion(q); return [p[0] + v.x, p[1] + v.y, p[2] + v.z]; }; const nn = 10; for (let i = 0; i < nn; i++) { const z0 = -L / 2 + L * i / nn, z1 = -L / 2 + L * (i + 1) / nn; const w0 = W * Math.sqrt(1 - (z0 / (L / 2)) ** 4), w1 = W * Math.sqrt(1 - (z1 / (L / 2)) ** 4); if (i === 6) continue; for (let sd = -1; sd <= 1; sd += 2) { const hc = i % 2 === 0 ? hull : dark; m.tri(T(0, 0, z0), T(sd * w0 / 2, H, z0), T(sd * w1 / 2, H, z1), hc); m.tri(T(0, 0, z0), T(sd * w1 / 2, H, z1), T(0, 0, z1), hc); } if (i % 2 === 0) tube(T(-w0 / 2, H, z0), T(w0 / 2, H, z0), 0.08, 0.08, 4, dark); } tube(T(0, H, -1), T(0.5, H + 7, -2.5), 0.15, 0.1, 5, dark); };
    const coneDown = (top, w, depth, seg, c) => { const tip = add(top, [R(-0.3, 0.3) * w, -depth, R(-0.3, 0.3) * w]); for (let k = 0; k < seg; k++) { const a0 = 2 * Math.PI * k / seg, a1 = 2 * Math.PI * (k + 1) / seg, r0 = w * (0.7 + 0.3 * Math.sin(k * 1.7)), r1 = w * (0.7 + 0.3 * Math.sin((k + 1) * 1.7)); m.tri(add(top, [Math.cos(a0) * r0, 0, Math.sin(a0) * r0]), add(top, [Math.cos(a1) * r1, 0, Math.sin(a1) * r1]), tip, c); } };

    const S = (a, b, tall) => this.spot(R, a, b, tall);
    // places animals can call home (world coords: the builder flips z)
    const A = this.anchors = { reef: [], kelp: [], grass: [], rocks: [], trunks: [], ice: [] };
    const pin = (k, p) => { A[k].push(new THREE.Vector3(p[0], p[1], -p[2])); return p; };
    for (let i = 0; i < n(t.rocky ? 160 : 70); i++) { const p = S(3, vis * 0.75, false); let s = R(0.2, 1.2) * (1 + Math.hypot(...p) / 25); if (p[2] > 0 && p[2] < 15 && Math.abs(p[0]) < 8) s = Math.min(s, 0.45); rock(p, s, rnd() > 0.5 ? t.rock : t.rock2, t.kelp || t.reef); if (s > 0.6) pin('rocks', p); }
    for (let i = 0; i < n(90); i++) { const p = S(2, 22, false); if (t.river) rock(p, R(0.05, 0.15), lerpC(t.rock, t.sand2, 0.5), false); else if (rnd() < 0.25 && !t.lakeBed) star(p, R(0.12, 0.2), rnd() > 0.5 ? hex('#D8603A') : hex('#B4469A')); else shell(p, R(0.05, 0.12)); }
    if (t.reef) { for (let i = 0; i < n(110); i++) brain(pin('reef', S(4, vis * 0.6, false)), R(0.3, 1.2)); for (let i = 0; i < n(80); i++) stag(pin('reef', S(4, vis * 0.6, true)), R(0.5, 1.4)); for (let i = 0; i < n(40); i++) table(S(5, vis * 0.6, true), R(0.6, 1.8)); for (let i = 0; i < n(50); i++) fan(S(5, vis * 0.6, true), R(0.6, 1.5)); for (let i = 0; i < n(40); i++) sponge(S(5, vis * 0.6, true), R(0.4, 1.2)); }
    if (t.seagrass) for (let i = 0; i < n(t.reef ? 70 : 160); i++) grass(pin('grass', S(3, vis * 0.5, false)), R(0.6, 1.2), hex('#4E8A3A'), 9);
    if (t.kelp) for (let i = 0; i < n(130); i++) kelp(pin('kelp', S(6, vis * 0.7, true)));
    if (t.sponges) for (let i = 0; i < n(80); i++) sponge(pin('reef', S(4, vis * 0.6, true)), R(0.3, 1.0), this.region === 'baikal');
    if (t.mangrove) for (let i = 0; i < n(14); i++) mangrove(pin('trunks', S(14, vis * 0.5, true)));
    if (t.floodedForest) for (let i = 0; i < n(60); i++) trunk(pin('trunks', S(5, 30, true)));
    if (t.river) { for (let i = 0; i < n(30); i++) log(pin('trunks', S(4, 30, false)), R(1.5, 4)); for (let i = 0; i < n(120); i++) { const p = S(4, 30, false); if (Math.abs(p[0]) > 6) { pin('grass', p); grass(p, R(1.2, 2.5), this.region === 'amazon' ? hex('#5A6A2E') : hex('#6A8A3A'), 6); } } }
    if (t.lakeBed) for (let i = 0; i < n(60); i++) grass(pin('grass', S(3, 25, false)), R(0.4, 1.0), hex('#5E8A42'), 7);
    if (t.shipwreck) wreck(S(18, Math.min(35, vis * 0.5), true));
    if (t.ice) { const ice = hex('#DDEEF6'), ice2 = hex('#A8CCE0'); for (let i = 0; i < n(70); i++) { const r = R(6, vis * 0.7), a = R(0, 6.28); const d = R(0.5, 2.5) * (1 + r / 30), w = d * R(0.6, 1.4); coneDown([r * Math.cos(a), t.surfaceY, r * Math.sin(a)], w, d, 5, i % 2 === 0 ? ice : ice2); } for (let i = 0; i < 5; i++) { const r = R(vis * 0.35, vis * 0.7), a = R(0, 6.28); if (Math.sin(a) > 0.6 && r < 30) continue; coneDown([r * Math.cos(a), t.surfaceY + 1, r * Math.sin(a)], R(8, 18), R(14, 30), 7, ice2); } }
  }

  surface(R) {
    const t = this.t, N = 40, S = Math.max(60, t.visibility * 0.9);
    const g = new THREE.PlaneGeometry(2 * S, 2 * S, N, N); g.rotateX(Math.PI / 2); g.translate(0, t.surfaceY, 0);
    const cols = []; const pos = g.attributes.position; const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); let c = t.surface;
      if (t.ice) c = perlin(x * 0.08, z * 0.08) > 0.35 ? hex('#F2F8FC') : lerpC(t.water, t.surface, 0.5);
      else if ((Math.floor(x / 3) + Math.floor(z / 3)) % 2 === 0) c = lerpC(t.surface, t.water, 0.25);
      tmp.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace); cols.push(tmp.r, tmp.g, tmp.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.tinted.push(mesh.material); this.add(mesh);
    const base = Float32Array.from(pos.array);
    this.anim.push(time => { for (let i = 0; i < pos.count; i++) { const bx = base[i * 3], bz = base[i * 3 + 2]; pos.array[i * 3 + 1] = base[i * 3 + 1] + 0.18 * Math.sin(bx * 0.35 + time * 1.1) + 0.12 * Math.sin(-bz * 0.5 - time * 0.8); } pos.needsUpdate = true; });
  }

  rays(R) {
    const t = this.t; const grp = new THREE.Group(); this.add(grp); this.rayGroup = grp;
    for (let i = 0; i < 9; i++) {
      const x = R(-14, 14), z = R(4, 28), w = R(0.4, 1.3), h = t.surfaceY - t.floorY + 4;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, w * 1.8 + 2, -h, 0, -w * 1.8 + 2, -h, 0], 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const mt = new THREE.MeshBasicMaterial({ color: 0xfffbe6, vertexColors: true, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const ms = new THREE.Mesh(g, mt); ms.position.set(x, t.surfaceY, -z); ms.rotation.set(0, R(0, Math.PI), R(8, 18) * Math.PI / 180, 'YXZ');
      grp.add(ms);
    }
    this.anim.push(time => grp.children.forEach(r => r.scale.x = 1 + 0.25 * Math.sin(time * 0.4 + r.position.x)));
  }

  points(n, color, size, opacity) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    const mt = new THREE.PointsMaterial({ color, size, map: dotTexture(), transparent: true, opacity, depthWrite: false, sizeAttenuation: true });
    const p = new THREE.Points(g, mt); this.add(p); return p;
  }

  snow(R) {
    const t = this.t, n = t.river ? 900 : 500;
    const p = this.points(n, t.river ? 0xd9cc99 : 0xffffff, 0.08, 0.55); const a = p.geometry.attributes.position.array; this.snowPts = p; this.snowDay = p.material.color.clone();
    const sp = []; for (let i = 0; i < n; i++) { a[i * 3] = R(-20, 20); a[i * 3 + 1] = R(-6, 8); a[i * 3 + 2] = -R(-8, 32); sp.push(R(0.02, 0.08)); }
    this.anim.push((time, dt) => { for (let i = 0; i < n; i++) { a[i * 3 + 1] -= sp[i] * dt; a[i * 3] += Math.sin(time * 0.3 + i) * 0.003; if (a[i * 3 + 1] < -6) a[i * 3 + 1] = 8; } p.geometry.attributes.position.needsUpdate = true; });
  }

  bubbles(R) {
    const t = this.t;
    for (let k = 0; k < 3; k++) {
      const s = this.spot(R, 6, 20, false), n = 40; const p = this.points(n, 0xe6f7ff, 0.12, 0.8); const a = p.geometry.attributes.position.array;
      const top = t.surfaceY; for (let i = 0; i < n; i++) { a[i * 3] = s[0]; a[i * 3 + 1] = s[1] + (top - s[1]) * i / n; a[i * 3 + 2] = -s[2]; }
      this.anim.push((time, dt) => { for (let i = 0; i < n; i++) { a[i * 3 + 1] += 0.9 * dt; a[i * 3] = s[0] + Math.sin(time * 2 + i) * 0.08; if (a[i * 3 + 1] > top) a[i * 3 + 1] = s[1]; } p.geometry.attributes.position.needsUpdate = true; });
    }
  }

  schools(R) {
    const t = this.t; const c = new THREE.Color().setRGB(...lerpC(t.deep, BLACK, 0.3), THREE.SRGBColorSpace);
    for (let k = 0; k < 3; k++) {
      const r = R(t.visibility * 0.5, t.visibility * 0.75), a = R(0.4, Math.PI - 0.4), n = 180, rad = R(2.5, 5);
      const ctr = new THREE.Vector3(r * Math.cos(a), R(t.floorY + 3, t.surfaceY - 2), -r * Math.sin(a));
      const p = this.points(n, c, 0.3, 0.6); p.position.copy(ctr); p.scale.set(1.6, 0.5, 1); // soft round dots, not square sprites
      const arr = p.geometry.attributes.position.array; for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(rad * Math.cbrt(Math.random())); arr.set([v.x, v.y, v.z], i * 3); }
      const spd = R(0.15, 0.35); this.anim.push((time, dt) => { p.rotation.y += spd * dt; });
    }
  }

  /** 0 = day, 1 = night: darker water, closer fog, no caustics or light rays, glowing plankton. */
  setNight(n) {
    const t = this.t; if (!t) return; this.night = n; U.uNight.value = n;
    this.scene.background.copy(this.dayBg).lerp(this.nightBg, n);
    this.scene.fog.color.copy(this.scene.background);
    this.scene.fog.near = (t.fogVis || t.visibility) * (0.12 - 0.08 * n); this.scene.fog.far = (t.fogVis || t.visibility) * (1 - 0.55 * n);
    const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color(0.22, 0.28, 0.46), n);
    for (const m of this.tinted) m.color.copy(tint);
    if (this.rayGroup) this.rayGroup.visible = n < 0.5;
    if (this.snowPts) { const m = this.snowPts.material; m.color.copy(this.snowDay).lerp(new THREE.Color(0.45, 1, 0.9), n); m.size = 0.08 + 0.05 * n; m.blending = n > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending; m.opacity = 0.55 + 0.35 * n; }
  }
  update(time, dt) { U.uTime.value = time; for (const f of this.anim) f(time, dt); }
}
