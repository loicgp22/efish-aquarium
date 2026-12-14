// Food Web Lab: the food web of one place, with three ways to play (ported from the Unity FoodWebLab + EcoSim).
//   Sandbox       change temperature, nutrient and toxic pollution, fishing, release an invader or a climate event,
//                 or tap a species to remove / halve / double it, and watch the effects ripple through the web.
//   Build the web tap a food, then the animal that eats it, to draw the web yourself; then check it.
//   Fishing boss  run the place's fishery for 20 years without crashing it.
// It is a teaching model: directions are right, numbers are not predictions.

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const PRODUCERS = new Set(['phyto', 'kelp', 'seagrass', 'reefalgae', 'floodforest', 'waterweed', 'grass', 'mangrove']);
const COLD = new Set(['polarbear', 'ringedseal', 'PolarCod', 'krill', 'adelie', 'ArcticChar', 'AntarcticSilverfish', 'MackerelIcefish', 'kelp', 'AtlanticCod']);
const NO_O2 = new Set(['seaotter', 'orca', 'humpback', 'polarbear', 'brownbear']);
const ABSTRACT = { seaice: 'Sea ice', grass: 'Riverbank grass', decomp: 'Decomposers' };

class EcoSim {
  constructor(place, data) {
    this.place = place; this.data = data; this.fishery = place.fishery; this.nodes = [...place.nodes];
    this.food = {}; this.eaters = {}; this.homes = {}; this.level = {}; this.group = {};
    for (const n of this.nodes) { this.food[n] = []; this.eaters[n] = []; this.homes[n] = []; this.group[n] = data.get(n)?.group || 'fish'; this.level[n] = 1; }
    place.eatFood.forEach((f, i) => { const e = place.eatEater[i]; this.food[e]?.push(f); this.eaters[f]?.push(e); });
    (place.homeSpecies || []).forEach((s, i) => this.homes[s]?.push(place.homeHabitat[i]));
    for (let it = 0; it < 30; it++) for (const n of this.nodes) if (this.food[n].length && !this.isProducer(n)) this.level[n] = 1 + avg(this.food[n].map(x => this.level[x]));
    this.reset();
  }
  get invader() { return this.place.eventKind === 'invader' ? this.place.eventTarget : null; }
  reset() {
    this.B = Object.fromEntries(this.nodes.map(n => [n, 1]));
    if (this.invader) this.B[this.invader] = 0;
    this.locked = {}; this.temperature = this.nutrients = this.toxins = this.fishing = 0; this.invaded = this.climateEvent = false;
  }
  isProducer(n) { return PRODUCERS.has(n) || (this.food[n].length === 0 && n !== 'seaice'); }
  isAbstract(n) { return n in ABSTRACT; }
  tolerance(n) { return n === 'coral' ? 1 : COLD.has(n) ? 1.5 : 3; }
  climateEffect(n) {
    const p = this.place; if (!this.climateEvent || p.eventKind !== 'climate' || !p.effectKeys) return 0;
    const i = p.effectKeys.indexOf(n); return i < 0 ? 0 : p.effectValues[i] * (n === 'seaice' ? 1 : 0.6);
  }
  step(dt = 0.05) {
    const B = this.B, nb = { ...B }, T = this.temperature, inv = this.invader;
    const phyto = B.phyto ?? 1, oxygenDebt = this.nutrients > 0 ? Math.max(0, phyto - 1.6) * 0.9 : 0;
    for (const n of this.nodes) {
      if (n in this.locked) { nb[n] = this.locked[n]; continue; }
      const effect = this.climateEffect(n);
      if (n === 'seaice') { nb[n] = Math.max(0, nb[n] + (Math.max(0, 1 - T / 4) + effect - B[n]) * dt * 2); continue; }
      if (n === inv && !this.invaded) { nb[n] = 0; continue; }
      if (n === 'decomp') { const dead = this.food[n].length ? avg(this.food[n].map(x => B[x])) : 1; nb[n] += (dead - B[n]) * dt * 2; continue; }
      const prod = this.isProducer(n); let F;
      if (prod) {
        F = 1 + 0.8 * this.nutrients * (n === 'phyto' || n === 'reefalgae' || n === 'waterweed' ? 1 : -0.5);
        if (this.food[n].length) F += 0.4 * (avg(this.food[n].map(x => B[x])) - 1);
      } else { const fd = this.food[n].filter(x => x !== inv || this.invaded); F = fd.length ? avg(fd.map(x => B[x])) : 1; }
      const be = this.eaters[n].filter(x => x !== inv);
      let P = be.length ? be.reduce((s, x) => s + B[x], 0) / be.length : 1;
      if (inv && this.invaded && this.eaters[n].includes(inv)) P += B[inv] * 0.8;
      const H = this.homes[n].length ? avg(this.homes[n].map(x => B[x])) : 1;
      let g = (F - 1) - 1.3 * (P - 1) + 0.8 * (H - 1) - 0.45 * (B[n] - 1);
      g -= 0.45 * Math.max(0, T - this.tolerance(n));
      if (n === 'coral' && T > 1) g -= 0.8 * (T - 1);
      g -= this.toxins * 0.14 * Math.pow(Math.max(0, this.level[n] - 1.5), 1.5);
      if (!prod && !NO_O2.has(n) && this.group[n] !== 'bird' && this.group[n] !== 'mammal') g -= oxygenDebt;
      if (n === this.fishery) g -= 1.4 * this.fishing;
      if (n === inv && this.invaded) g += 0.5 * (1.2 - B[n]);
      g += effect;
      const r = prod ? 1.2 : Math.max(0.35, 1.2 - 0.25 * (this.level[n] - 2));
      const v = B[n] + dt * r * Math.max(B[n], 0.02) * g;
      nb[n] = B[n] <= 0 && n !== inv ? 0 : clamp(v, 0, 4);
      if (nb[n] < 0.01 && n !== inv) nb[n] = 0;
    }
    this.B = nb;
  }
  release() { if (this.invader) { this.invaded = true; this.B[this.invader] = Math.max(this.B[this.invader], 0.3); } }
  health() { const real = this.nodes.filter(n => !this.isAbstract(n) && n !== this.invader); return real.length ? avg(real.map(n => Math.min(1, this.B[n]))) : 1; }
  why(n, before) {
    const B = this.B, now = B[n], up = now > before, T = this.temperature, nm = k => this.data.name(k);
    if (n === this.fishery && this.fishing > 0.3 && !up) return 'too many are being caught';
    if (!up && T > this.tolerance(n) + 0.3) return 'the water is too warm for them';
    if (n === 'coral' && T > 1 && !up) return 'hot water makes coral bleach';
    if (!up && this.toxins > 0.3 && this.level[n] > 3) return 'toxins build up as they pass up the food chain';
    if (!up && this.nutrients > 0.4 && (B.phyto ?? 0) > 1.6 && !this.isProducer(n)) return 'an algae bloom used up the oxygen (a dead zone)';
    let best = null, score = 0.08, kind = '';
    for (const f of this.food[n]) { const d = B[f] - 1, s = up ? d : -d; if (s > score) { best = f; score = s; kind = up ? 'more food: ' : 'less food: '; } }
    for (const e of this.eaters[n]) { let d = 1 - B[e]; if (e === this.invader && this.invaded) d = -B[e]; const s = up ? d : -d; if (s > score) { best = e; score = s; kind = up ? 'fewer predators: ' : 'more predators: '; } }
    for (const h of this.homes[n]) { const d = B[h] - 1; if (!up && -d > score) { best = h; score = -d; kind = 'losing its home: '; } }
    return best == null ? (up ? 'it is recovering' : 'it is struggling') : kind + nm(best);
  }
}

// ------------------------------------------------------------------ UI
const CSS = `
#lab{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;color:#e6f7ff;background:radial-gradient(120% 80% at 50% 0%,#0d4a66 0%,#062538 45%,#020d17 100%);font-family:"Exo 2",system-ui,sans-serif}
#lab:after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(255,255,255,.018) 0 1px,transparent 1px 3px);z-index:5}
#lab .top{display:flex;gap:8px;align-items:center;padding:10px 14px;flex-wrap:wrap;border-bottom:1px solid rgba(79,227,255,.22);background:linear-gradient(180deg,rgba(3,20,32,.9),rgba(3,20,32,.55));position:relative;z-index:6}
#lab .top h2{margin:0 auto 0 0;font-size:17px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;display:flex;align-items:center;gap:10px}
#lab .top h2:before{content:"";width:22px;height:22px;flex:none;border-radius:50%;border:2px solid #4fe3ff;box-shadow:0 0 10px #4fe3ff;background:conic-gradient(from 0deg,rgba(79,227,255,.75),transparent 35%);animation:lspin 2.4s linear infinite}
#lab .top h2 em{font-style:normal;color:#4fe3ff;font-weight:600}
@keyframes lspin{to{transform:rotate(360deg)}}
#lab .seg{display:flex;background:rgba(0,0,0,.35);border:1px solid rgba(79,227,255,.3);border-radius:8px;padding:3px;gap:2px}
#lab .seg button{border:0;background:transparent;border-radius:6px;padding:7px 13px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;font-weight:600;color:#9fd6ea}
#lab .seg button:hover{background:rgba(79,227,255,.12);color:#fff}
#lab .seg button.on{background:linear-gradient(180deg,#5ff0ff,#1fb6d8);color:#03202d;box-shadow:0 0 14px rgba(79,227,255,.55)}
#lab .top>button{padding:7px 12px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;font-weight:600;background:rgba(79,227,255,.08);border:1px solid rgba(79,227,255,.3);border-radius:8px}
#lab .top .sm{display:none}
#lab .main{flex:1;display:grid;grid-template-columns:minmax(0,1.9fr) minmax(310px,1fr);min-height:0;position:relative}
#lab .webwrap{position:relative;overflow:auto;-webkit-overflow-scrolling:touch;background:linear-gradient(180deg,rgba(110,220,255,.10) 0%,rgba(20,90,130,.05) 45%,rgba(0,0,0,.25) 100%)}
#lab svg{display:block;touch-action:manipulation}
#lab .band{fill:rgba(79,227,255,.035)}#lab .band.alt{fill:rgba(0,0,0,.08)}
#lab .bandl{font-size:10px;letter-spacing:.2em;text-transform:uppercase;fill:#4fe3ff;opacity:.55;font-weight:700}
#lab .flow{animation:lflow 1.1s linear infinite}
@keyframes lflow{to{stroke-dashoffset:-14}}
#lab .side{overflow:auto;padding:16px 16px 20px;background:linear-gradient(180deg,rgba(3,22,36,.92),rgba(2,14,24,.95));border-left:1px solid rgba(79,227,255,.22)}
#lab .side p{margin:0 0 10px;font-size:14px;color:#cfe8f2}
#lab .side h3{font-size:13px;margin:0 0 8px;letter-spacing:.2em;text-transform:uppercase;color:#4fe3ff}
#lab .srow{margin:12px 0;padding:10px 12px;border-radius:8px;background:rgba(79,227,255,.05);border:1px solid rgba(79,227,255,.14)}
#lab .srow label{display:flex;justify-content:space-between;font-size:13px;gap:8px;margin-bottom:6px;color:#cfe8f2}
#lab .srow label b{color:#4fe3ff;font-variant-numeric:tabular-nums}
#lab input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:6px;background:linear-gradient(90deg,#1fb6d8,#5cf2b0 50%,#ffc857 75%,#ff6b7a);outline:none;opacity:.85}
#lab input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;border-radius:50%;background:#e9fbff;border:3px solid #4fe3ff;box-shadow:0 0 12px #4fe3ff;cursor:pointer}
#lab input[type=range]::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#e9fbff;border:3px solid #4fe3ff;box-shadow:0 0 12px #4fe3ff;cursor:pointer}
#lab .btns{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
#lab .btns button,#lab .scard .row button,#lab .fishbtn{flex:1 1 auto;min-height:44px;border:0;border-radius:0;background:rgba(79,227,255,.1);color:#e6f7ff;font-weight:600;letter-spacing:.04em;clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);box-shadow:inset 0 0 0 1px rgba(79,227,255,.35)}
#lab .btns button:hover,#lab .scard .row button:hover,#lab .fishbtn:hover{background:rgba(79,227,255,.22)}
#lab .btns button.primary{background:linear-gradient(180deg,#5ff0ff,#1fb6d8);color:#03202d;box-shadow:0 0 16px rgba(79,227,255,.45)}
#lab .gauge{display:flex;align-items:center;gap:14px;margin:12px 0 8px;padding:10px 12px;border-radius:10px;background:rgba(0,0,0,.25);border:1px solid rgba(79,227,255,.18)}
#lab .gauge svg{flex:none}
#lab .gauge .gt{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#8fc9dc}
#lab .gauge .gv{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums}
#lab .gauge .gs{font-size:12.5px;color:#cfe8f2}
#lab .feed{font-size:13px;line-height:1.45;margin-top:6px}
#lab .feed div{padding:7px 10px;margin:5px 0;border-left:2px solid rgba(79,227,255,.5);background:rgba(79,227,255,.05);border-radius:0 6px 6px 0;animation:lin .35s ease}
@keyframes lin{from{opacity:0;transform:translateX(8px)}to{opacity:1;transform:none}}
#lab .up{color:#5cf2b0}#lab .dn{color:#ffc857}#lab .gone{color:#ff6b7a}#lab .ev{color:#ff9e5a}
#lab .fishbtn{width:100%;text-align:left;margin-bottom:6px;padding:10px 14px}
#lab .fishinfo{font-size:12.5px;color:#9cc8e0;margin:2px 0 8px}
#lab .fishinfo i{color:#ffc857;font-style:normal;display:block}
#lab .node text{pointer-events:none}
#lab .node .lbl{font-size:11px;fill:#d8f3ff;paint-order:stroke;stroke:#03141f;stroke-width:3.5px;letter-spacing:.02em}
#lab .node .pct{font-weight:700;font-size:11px;paint-order:stroke;stroke:#03141f;stroke-width:3px}
#lab .node{cursor:pointer}
#lab .node:hover .halo{opacity:.9}
#lab .node svg,#lab .node image{pointer-events:none}
#lab .scard{position:absolute;left:12px;top:12px;width:min(380px,calc(100% - 24px));padding:14px 16px;font-size:13.5px;z-index:3;background:rgba(3,22,36,.88);border:1px solid rgba(79,227,255,.35);border-radius:10px;box-shadow:0 0 30px rgba(0,0,0,.45),inset 0 0 30px rgba(79,227,255,.06);backdrop-filter:blur(10px)}
#lab .scard b.t{font-size:17px;letter-spacing:.04em}
#lab .scard>div{margin:3px 0}
#lab .scard .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#lab .scard .row button{flex:1;padding:8px 6px;font-size:12.5px;min-height:40px}
#lab .scard .row button[data-a=rm]{box-shadow:inset 0 0 0 1px rgba(255,107,122,.6);color:#ffb3bb}
#lab .scard #scX{border:0;background:rgba(255,255,255,.08);border-radius:6px}
#lab .spark{display:flex;align-items:flex-end;gap:3px;height:60px;margin:10px 0;padding:6px;border-radius:8px;background:rgba(0,0,0,.25);border:1px solid rgba(79,227,255,.15)}
#lab .spark i{flex:1;background:linear-gradient(180deg,#5cf2b0,#1fb6d8);border-radius:2px 2px 0 0;min-height:2px;box-shadow:0 0 6px rgba(92,242,176,.5)}
#lab .spark i.low{background:linear-gradient(180deg,#ff6b7a,#a8323e);box-shadow:0 0 6px rgba(255,107,122,.5)}
#lab .legend2{position:sticky;left:8px;bottom:6px;font-size:11px;letter-spacing:.06em;color:#9fd6ea;padding:5px 10px;display:inline-flex;gap:12px;background:rgba(3,20,32,.85);border:1px solid rgba(79,227,255,.2);border-radius:8px;margin:0 0 8px 8px}
#lab .legend2 i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:4px;vertical-align:-1px}
#lab .side .mute{color:#8fb8c8}
@media (max-width:760px){
  #lab .main{grid-template-columns:1fr;grid-template-rows:minmax(0,58%) minmax(0,42%)}
  #lab .side{border-left:0;border-top:1px solid rgba(79,227,255,.22);padding:10px 12px}
  #lab .top{padding:8px 10px;gap:6px}
  #lab .top h2{width:100%;margin:0 0 2px;font-size:14px}
  #lab .seg{flex:1}#lab .seg button{flex:1;padding:7px 4px;font-size:11.5px}
  #lab .top>button{padding:7px 9px;font-size:11.5px}
  #lab .top .sm{display:inline}#lab .top .lg{display:none}
  #lab .legend2{display:none}
}`;

export class FoodWebLab {
  constructor({ regions, openMap, onClose }) {
    this.regions = regions; this.openMap = openMap; this.onClose = onClose;
    this.mode = 'sandbox'; this.story = []; this.links = new Set(); this.ready = this.load();
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  }
  async load() {
    const [eco, icons] = await Promise.all([fetch('data/eco.json').then(r => r.json()), fetch('data/icons.json').then(r => r.json())]);
    const byKey = Object.fromEntries(eco.species.map(s => [s.key, s]));
    this.data = { places: eco.places, get: k => byKey[k], name: k => byKey[k]?.name || ABSTRACT[k] || k };
    this.icons = icons;
  }
  async open(regionKey) {
    await this.ready;
    const p = this.data.places.find(x => x.key === regionKey) || this.data.places[0];
    this.region = this.regions.find(r => r.key === p.key);
    this.sim = new EcoSim(p, this.data);
    if (!this.el) this.build();
    this.el.classList.remove('hide');
    this.el.querySelector('h2').innerHTML = 'Food Web Lab <em>// ' + esc(this.region ? this.region.name : p.key) + '</em>';
    this.layout(); this.setMode(this.mode);
    if (!this.raf) { let last = performance.now(), acc = 0; const loop = t => { this.raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000); last = t; if (this.el.classList.contains('hide')) return; if (this.mode === 'sandbox') { acc += dt * 60; let n = Math.min(10, acc | 0); acc -= n; while (n--) this.sim.step(); this.report(); } this.paint(); }; this.raf = requestAnimationFrame(loop); }
  }
  close() { this.el.classList.add('hide'); this.onClose && this.onClose(); }
  /** What the player changed (Sandbox or Fishing boss), so the aquarium can show it. null = leave as is. */
  snapshot() {
    const s = this.sim; if (!s || this.mode === 'build') return null;
    const changed = {};
    for (const n of s.nodes) { if (s.isAbstract(n) || n === s.invader) continue; const b = s.B[n]; if (Math.abs(b - 1) > 0.15) changed[n] = +b.toFixed(2); }
    return { key: s.place.key, changed };
  }
  build() {
    const el = this.el = document.createElement('div'); el.id = 'lab';
    el.innerHTML = `<div class="top"><h2></h2>
      <div class="seg"><button data-m="sandbox">Sandbox</button><button data-m="build"><span class="lg">Build the web</span><span class="sm">Build</span></button><button data-m="fishing"><span class="lg">Fishing boss</span><span class="sm">Fishing</span></button></div>
      <button id="lPlace">Place</button><button id="lClose" aria-label="Close"><span class="lg">Close</span><span class="sm">✕</span></button></div>
      <div class="main"><div class="webwrap"><svg></svg><div class="legend2"><span>Energy flows food → eater</span><span><i style="background:#5cf2b0"></i>growing</span><span><i style="background:#ffc857"></i>shrinking</span><span><i style="background:#ff6b7a"></i>in danger</span><span>Bigger = more of them</span></div></div><div class="side"></div></div>`;
    document.body.appendChild(el);
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => this.setMode(b.dataset.m));
    el.querySelector('#lClose').onclick = () => this.close();
    el.querySelector('#lPlace').onclick = () => this.openMap();
    this.svg = el.querySelector('svg'); this.wrap = el.querySelector('.webwrap'); this.side = el.querySelector('.side');
    new ResizeObserver(() => { if (!el.classList.contains('hide')) this.layout(); }).observe(this.wrap);
  }
  // rows by trophic level (producers at the bottom), order within a row by where their food sits
  layout() {
    const s = this.sim, rows = [];
    for (const n of s.nodes) { const r = Math.min(5, Math.round(s.level[n])); (rows[r] = rows[r] || []).push(n); }
    const R = rows.filter(Boolean), x = {};
    for (let pass = 0; pass < 3; pass++) for (const row of R) {
      const key = n => { const f = s.food[n].filter(f => f in x); return f.length ? avg(f.map(f => x[f])) : (x[n] ?? 0.5); };
      row.sort((a, b) => key(a) - key(b)).forEach((n, i) => x[n] = (i + 0.5) / row.length);
    }
    const maxRow = Math.max(...R.map(r => r.length));
    const small = innerWidth < 760, W = Math.max(this.wrap.clientWidth, maxRow * (small ? 56 : 66) + 20), H = Math.max(this.wrap.clientHeight - 4, R.length * (small ? 78 : 96) + 30);
    this.W = W; this.H = H; this.nodeR = clamp(Math.min(W / maxRow, H / R.length) * 0.3, small ? 17 : 18, 34);
    this.pos = {}; this.bands = [];
    R.forEach((row, r) => { const ny = 0.1 + 0.8 * (R.length === 1 ? 0.5 : r / (R.length - 1)); this.bands.push({ y: H - (ny * (H - 40) + 10), lvl: avg(row.map(n => s.level[n])), prod: row.some(n => s.isProducer(n)) }); });
    R.forEach((row, r) => row.forEach((n, i) => {
      const stagger = row.length > 6 && i % 2 ? 0.045 : 0;
      const ny = 0.1 + 0.8 * (R.length === 1 ? 0.5 : r / (R.length - 1)) + stagger;
      this.pos[n] = [20 + (W - 40) * x[n], H - (ny * (H - 40) + 10)];
    }));
    this.draw();
  }
  icon(n) {
    const sp = this.data.get(n), I = this.icons, i = sp?.file != null ? I.index[sp.file] : undefined;
    if (i === undefined) return '';
    const r = this.nodeR * 0.8, sc = (2 * r) / I.cell;
    return `<svg x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" viewBox="${(i % I.cols) * I.cell} ${Math.floor(i / I.cols) * I.cell} ${I.cell} ${I.cell}"><image href="img/icons.webp" width="${I.cols * I.cell}" height="${I.rows * I.cell}"/></svg>`;
  }
  draw() {
    const s = this.sim, r = this.nodeR;
    this.svg.setAttribute('width', this.W); this.svg.setAttribute('height', this.H);
    const bandName = b => b.prod && b.lvl < 1.5 ? 'Producers' : b.lvl < 2.5 ? 'Grazers & filter feeders' : b.lvl < 3.3 ? 'Small hunters' : b.lvl < 4 ? 'Hunters' : 'Top predators';
    const bh = this.bands.length > 1 ? Math.abs(this.bands[0].y - this.bands[1].y) : this.H;
    const bands = this.bands.map((b, i) => `<rect class="band${i % 2 ? ' alt' : ''}" x="0" y="${b.y - bh / 2}" width="${this.W}" height="${bh}"/><text class="bandl" x="10" y="${b.y - bh / 2 + 14}">${bandName(b)}</text>`).join('');
    this.svg.innerHTML = `<defs>${['w', 'g', 'o', 'b', 'r'].map((k, i) => `<marker id="ah${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${['#9fe9ff', '#5cf2b0', '#ffc857', '#80c8ff', '#ff6b7a'][i]}"/></marker>`).join('')}
      <radialGradient id="lglass" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#2b6f8c"/><stop offset=".7" stop-color="#0b3247"/><stop offset="1" stop-color="#061e2d"/></radialGradient>
      <filter id="lglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5"/></filter></defs>
      <g class="bands">${bands}</g><g class="links"></g><g class="nodes">${s.nodes.map(n => `<g class="node" data-k="${esc(n)}" transform="translate(${this.pos[n][0]},${this.pos[n][1]})">
        <circle class="halo" r="${r + 3}" fill="none" stroke="#4fe3ff" stroke-width="5" opacity=".35" filter="url(#lglow)"/>
        <circle r="${r}" fill="url(#lglass)"/>
        <circle class="ring" r="${r}" fill="none" stroke="#4fe3ff" stroke-width="2"/>
        <circle class="arc" r="${r + 5}" fill="none" stroke="#4fe3ff" stroke-width="2.5" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="0 999" opacity=".9"/>
        ${this.icon(n) || `<text text-anchor="middle" dy="3" style="fill:#bfefff;font-size:${Math.min(10, (2 * r - 10) / ((ABSTRACT[n] || n).length * 0.58)).toFixed(1)}px;font-weight:700;letter-spacing:.04em">${esc(ABSTRACT[n] || n)}</text>`}
        <text class="lbl" text-anchor="middle" y="${r + 17}">${esc(short(this.data.name(n)))}</text><text class="pct" text-anchor="middle" y="${-r - 9}"></text></g>`).join('')}</g>`;
    this.svg.querySelectorAll('.node').forEach(g => g.addEventListener('click', e => { e.stopPropagation(); this.tap(g.dataset.k); }));
    this.svg.onclick = () => { if (this.mode !== 'build' && this.selected) { this.selected = null; this.card(); this.drawLinks(); } };
    this.gNodes = Object.fromEntries([...this.svg.querySelectorAll('.node')].map(g => [g.dataset.k, { g, ring: g.querySelector('.ring'), halo: g.querySelector('.halo'), arc: g.querySelector('.arc'), pct: g.querySelector('.pct'), sc: 1 }]));
    this.drawLinks();
  }
  realLink(f, e) { const p = this.sim.place; return p.eatFood.some((x, i) => x === f && p.eatEater[i] === e); }
  drawLinks() {
    const s = this.sim, p = s.place, r = this.nodeR, out = [];
    const add = (f, e, col, w, flow) => {
      const a = this.pos[f], b = this.pos[e]; if (!a || !b) return;
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1) return;
      const ux = dx / L, uy = dy / L, bend = Math.min(40, L * 0.18) * ((a[0] < b[0]) ? 1 : -1);
      const x1 = a[0] + ux * (r + 3), y1 = a[1] + uy * (r + 3), x2 = b[0] - ux * (r + 8), y2 = b[1] - uy * (r + 8);
      const cx = (x1 + x2) / 2 - uy * bend, cy = (y1 + y2) / 2 + ux * bend, d = `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      out.push(`<path d="${d}" fill="none" stroke="${col[0]}" stroke-opacity="${col[1] * 0.55}" stroke-width="${w}" marker-end="url(#ah${col[2]})"/>`);
      if (flow) out.push(`<path class="flow" d="${d}" fill="none" stroke="${col[0]}" stroke-opacity="${Math.min(1, col[1] * 1.3)}" stroke-width="${w + 1.2}" stroke-linecap="round" stroke-dasharray="1.5 12.5"/>`);
    };
    if (this.mode === 'build') for (const l of this.links) { const [f, e] = l.split('>'); add(f, e, !this.checked ? ['#9fe9ff', 0.95, 'w'] : this.realLink(f, e) ? ['#5cf2b0', 1, 'g'] : ['#ff6b7a', 1, 'r'], 2.5, true); }
    else {
      p.eatFood.forEach((f, i) => {
        const e = p.eatEater[i]; if (e === s.invader && !s.invaded) return;
        let c = ['#9fe9ff', 0.45, 'w'], w = 1.3, fl = !this.selected;
        if (this.selected) { if (e === this.selected) { c = ['#5cf2b0', 1, 'g']; w = 2.6; fl = true; } else if (f === this.selected) { c = ['#ffc857', 1, 'o']; w = 2.6; fl = true; } else c = ['#9fe9ff', 0.1, 'w']; }
        add(f, e, c, w, fl);
      });
      (p.homeSpecies || []).forEach((sp, i) => { if (this.selected && (sp === this.selected || p.homeHabitat[i] === this.selected)) add(p.homeHabitat[i], sp, ['#80c8ff', 0.9, 'b'], 2.6, true); });
    }
    this.svg.querySelector('.links').innerHTML = out.join('');
  }
  paint() {
    const s = this.sim;
    for (const [n, v] of Object.entries(this.gNodes)) {
      const hidden = n === s.invader && (this.mode === 'build' || !s.invaded);
      v.g.style.display = hidden ? 'none' : ''; if (hidden) continue;
      const b = s.B[n], target = this.mode === 'build' ? 1 : 0.6 + 0.4 * Math.sqrt(Math.min(b, 3));
      v.sc += (target - v.sc) * 0.2;
      const [x, y] = this.pos[n]; v.g.setAttribute('transform', `translate(${x},${y}) scale(${v.sc.toFixed(3)})`);
      let c = '#4fe3ff', t = '';
      if (this.mode !== 'build') {
        if (b <= 0) c = '#55606a'; else if (b < 0.5) c = '#ff6b7a'; else if (b < 0.85) c = mix('#ffc857', '#4fe3ff', (b - 0.5) / 0.35); else if (b > 1.15) c = mix('#4fe3ff', '#5cf2b0', (b - 1.15) / 0.5);
        t = b <= 0 ? 'GONE' : Math.abs(b - 1) < 0.05 ? '' : (b > 1 ? '+' : '') + Math.round((b - 1) * 100) + '%';
      }
      if (n === this.selected || n === this.buildFrom) c = '#ffffff';
      v.ring.setAttribute('stroke', c); v.halo.setAttribute('stroke', c); v.halo.setAttribute('opacity', n === this.selected || n === this.buildFrom ? 0.9 : b <= 0 ? 0 : 0.35);
      const circ = 2 * Math.PI * (this.nodeR + 5), frac = this.mode === 'build' ? 0 : Math.min(1, Math.max(0, b) / 2);
      v.arc.setAttribute('stroke', c); v.arc.setAttribute('stroke-dasharray', `${(circ * frac).toFixed(1)} ${circ.toFixed(1)}`);
      v.g.style.opacity = b <= 0 && this.mode !== 'build' ? 0.45 : 1;
      if (v.pct.textContent !== t) { v.pct.textContent = t; v.pct.style.fill = b <= 0 ? '#ff6b7a' : b > 1 ? '#5cf2b0' : '#ffc857'; }
    }
    const h = this.side.querySelector('.health');
    if (h) {
      const hv = s.health(), col = hv > 0.8 ? '#5cf2b0' : hv > 0.55 ? '#ffc857' : '#ff6b7a', C = 2 * Math.PI * 26;
      const sub = this.mode === 'sandbox' ? (hv > 0.9 ? 'Balanced and thriving' : hv > 0.7 ? 'Under some stress' : hv > 0.5 ? 'Struggling' : 'Collapsing')
        : this.mode === 'fishing' ? `Year ${this.year} of 20 · Catch ${Math.round(this.catchTotal)} t`
        : `Links drawn: ${this.links.size}${this.buildFrom ? ` · now tap what eats the ${esc(this.data.name(this.buildFrom))}` : ''}`;
      if (this.mode === 'build') h.innerHTML = `<div class="gauge"><div><div class="gt">Build the web</div><div class="gs">${sub}</div></div></div>`;
      else h.innerHTML = `<div class="gauge"><svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="6"/><circle cx="32" cy="32" r="26" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C * hv).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)" style="filter:drop-shadow(0 0 4px ${col})"/></svg><div><div class="gt">Ecosystem health</div><div class="gv" style="color:${col}">${Math.round(hv * 100)}%</div><div class="gs">${sub}</div></div></div>`;
    }
  }
  say(html) { this.story.unshift(html); this.story.length = Math.min(this.story.length, 8); const f = this.side.querySelector('.feed'); if (f) f.innerHTML = this.story.map(x => `<div>${x}</div>`).join(''); }
  report() {
    const s = this.sim;
    for (const n of s.nodes) {
      if (s.isAbstract(n) || (n === s.invader && !s.invaded)) continue;
      const before = this.lastRep[n] ?? 1, now = s.B[n];
      if (Math.abs(now - before) < 0.3 && !(now <= 0 && before > 0)) continue;
      this.lastRep[n] = now; if (n in s.locked) continue;
      const dir = now <= 0 ? '<span class="gone">disappeared</span>' : now > before ? `<span class="up">up to ${Math.round(now * 100)}%</span>` : `<span class="dn">down to ${Math.round(now * 100)}%</span>`;
      this.say(`<b>${esc(this.data.name(n))}</b> ${dir}: ${esc(s.why(n, before))}.`);
    }
  }
  setMode(m) {
    this.mode = m; this.selected = this.buildFrom = null; this.checked = false; if (m !== 'build') this.links.clear();
    const f = this.sim.fishery; this.sim.reset(); this.sim.fishery = f; this.story = []; this.lastRep = { ...this.sim.B };
    this.year = 0; this.catchTotal = 0; this.history = []; this.catchLevel = 0.3;
    this.el.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    this.card(); this.panel(); this.drawLinks();
  }
  fisheryPicker() {
    const s = this.sim, list = s.place.fisheries?.length ? s.place.fisheries : [s.place.fishery];
    const sp = this.data.get(s.fishery);
    return (list.length > 1 ? `<button class="fishbtn" id="lFish">Fishing for: <b>${esc(this.data.name(s.fishery))}</b> (tap to change)</button>` : '')
      + (sp?.gear ? `<div class="fishinfo">Caught with ${esc(sp.gear)}. Used for ${esc(sp.uses)}.<i>${esc(sp.status || '')}</i></div>` : '');
  }
  slider(id, label, fmt, val = 0) { return `<div class="srow"><label for="${id}"><span>${label}</span><b id="${id}v">${fmt(val)}</b></label><input type="range" id="${id}" min="0" max="1" step="0.01" value="${val}"></div>`; }
  panel() {
    const s = this.sim, p = s.place, side = this.side, nm = k => esc(this.data.name(k)), fishery = nm(s.fishery);
    const pctf = v => Math.round(v * 100) + '%';
    if (this.mode === 'sandbox') {
      side.innerHTML = `<h3>Sandbox</h3><p>Change the world and watch the web respond. Tap a species to see what it eats and what eats it, or to remove it.</p><p class="mute" style="font-size:13px">When you close the lab, your changes show up in this place's aquarium dive.</p>${this.fisheryPicker()}
        ${this.slider('lT', 'Water warmer by', v => '+' + (v * 6).toFixed(1) + ' °C')}
        ${this.slider('lN', 'Nutrient pollution (farm and sewage runoff)', pctf)}
        ${this.slider('lX', 'Toxic pollution (mercury, pesticides)', pctf)}
        ${this.slider('lF', 'Fishing for ' + fishery, pctf)}
        <div class="btns"><button id="lEv">${p.eventKind === 'invader' ? 'Release invader: ' + nm(s.invader) : esc(p.eventTitle)}</button><button id="lReset">Reset</button></div>
        <div class="health"></div><div class="feed"></div>`;
      const bind = (id, fn, fmt) => { const i = side.querySelector('#' + id); i.oninput = () => { fn(+i.value); side.querySelector('#' + id + 'v').textContent = fmt(+i.value); }; };
      bind('lT', v => s.temperature = v * 6, v => '+' + (v * 6).toFixed(1) + ' °C'); bind('lN', v => s.nutrients = v, pctf); bind('lX', v => s.toxins = v, pctf); bind('lF', v => s.fishing = v, pctf);
      side.querySelector('#lEv').onclick = () => {
        if (p.eventKind === 'invader') { s.release(); this.say(`<span class="ev">${nm(s.invader)} released.</span> ${esc(p.eventText)}`); this.drawLinks(); }
        else { s.climateEvent = !s.climateEvent; this.say(`<span class="ev">${esc(p.eventTitle)}${s.climateEvent ? '' : ' over'}:</span> ${s.climateEvent ? esc(p.eventText) : 'conditions return to normal.'}`); }
      };
      side.querySelector('#lReset').onclick = () => this.setMode('sandbox');
    } else if (this.mode === 'build') {
      side.innerHTML = `<h3>Build the web</h3><p>Tap a food, then tap the animal that eats it. Arrows show which way the energy flows. Tap the same pair again to remove a link.</p><p class="mute">Start at the bottom with the producers (plants, algae, plankton).</p>
        <div class="health"></div><div class="btns"><button class="primary" id="lCheck">Check</button><button id="lHint">Hint</button><button id="lClear">Clear</button></div>
        <div class="btns"><button id="lAns">Show the answer</button></div><div class="feed"></div>`;
      side.querySelector('#lCheck').onclick = () => this.check();
      side.querySelector('#lHint').onclick = () => this.hint();
      side.querySelector('#lClear').onclick = () => { this.links.clear(); this.checked = false; this.drawLinks(); };
      side.querySelector('#lAns').onclick = () => { this.links.clear(); p.eatFood.forEach((f, i) => { if (p.eatEater[i] !== s.invader) this.links.add(f + '>' + p.eatEater[i]); }); this.checked = true; this.drawLinks(); };
    } else {
      side.innerHTML = `${this.fisheryPicker()}<h3>Fishing boss</h3><p>You run the ${fishery} fishery for 20 years. Catch too little and fishing families go without; catch too much and the ${fishery}, and everything that depends on it, can crash.</p>
        ${this.slider('lC', "This year's catch", v => Math.round(v * 100) + '% of the stock', 0.3)}
        <div class="btns"><button class="primary" id="lYear">Fish one year</button><button id="lAgain">Start over</button></div>
        <div class="health"></div><div class="spark"></div><div class="feed"></div>`;
      const c = side.querySelector('#lC'); c.oninput = () => { this.catchLevel = +c.value; side.querySelector('#lCv').textContent = Math.round(c.value * 100) + '% of the stock'; };
      side.querySelector('#lYear').onclick = () => this.fishYear();
      side.querySelector('#lAgain').onclick = () => this.setMode('fishing');
    }
    const fb = side.querySelector('#lFish');
    if (fb) fb.onclick = () => { const list = s.place.fisheries; s.fishery = list[(list.indexOf(s.fishery) + 1) % list.length]; this.setMode(this.mode); };
    this.say = this.say.bind(this); const f = side.querySelector('.feed'); if (f) f.innerHTML = this.story.map(x => `<div>${x}</div>`).join('');
  }
  tap(n) {
    if (this.mode === 'build') {
      if (!this.buildFrom) this.buildFrom = n;
      else { if (this.buildFrom !== n) { const l = this.buildFrom + '>' + n; this.links.has(l) ? this.links.delete(l) : this.links.add(l); this.checked = false; } this.buildFrom = null; }
      this.drawLinks(); return;
    }
    this.selected = this.selected === n ? null : n; this.drawLinks();
    if (this.mode === 'sandbox') this.card();
  }
  card() {
    this.wrap.querySelector('.scard')?.remove();
    const n = this.selected; if (!n || this.mode !== 'sandbox') return;
    const s = this.sim, sp = this.data.get(n), names = ks => { const a = ks.filter(k => k !== s.invader || s.invaded).map(k => esc(this.data.name(k))); return a.length ? a.join(', ') : 'nothing here'; };
    const d = document.createElement('div'); d.className = 'scard panel';
    d.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px"><div><b class="t">${esc(this.data.name(n))}</b> ${sp?.latin ? `<i class="mute">${esc(sp.latin)}</i>` : ''}</div><button id="scX" style="padding:2px 9px">✕</button></div>
      ${sp?.roles?.length ? `<div style="color:var(--acc)">Role: ${esc(sp.roles.join(', '))}</div>` : ''}
      <div><span class="up">Eats:</span> ${s.isProducer(n) ? 'makes its own food from sunlight' : names(s.food[n])}</div>
      <div><span class="dn">Eaten by:</span> ${names(s.eaters[n])}</div>
      ${s.homes[n].length ? `<div><span style="color:#80c8ff">Needs:</span> ${names(s.homes[n])}</div>` : ''}
      ${sp?.fact ? `<div class="mute" style="margin-top:4px">${esc(sp.fact)}</div>` : ''}
      <div class="row"><button data-a="rm">Remove</button><button data-a="half">Halve</button><button data-a="dbl">Double</button><button data-a="go">Let go</button></div>`;
    d.addEventListener('click', e => e.stopPropagation());
    d.querySelector('#scX').onclick = () => { this.selected = null; this.card(); this.drawLinks(); };
    d.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'rm') { s.locked[n] = 0; s.B[n] = 0; this.say(`<span class="gone">${esc(this.data.name(n))} removed.</span> Watch what happens to the species connected to it.`); }
      if (a === 'half') { delete s.locked[n]; s.B[n] *= 0.5; }
      if (a === 'dbl') { delete s.locked[n]; s.B[n] = Math.max(0.2, s.B[n] * 2); }
      if (a === 'go') { delete s.locked[n]; if (s.B[n] <= 0) s.B[n] = 0.15; }
    });
    this.wrap.appendChild(d);
  }
  check() {
    const s = this.sim, p = s.place; this.checked = true;
    const real = p.eatEater.filter(e => e !== s.invader).length; let right = 0, wrong = 0;
    for (const l of this.links) { const [f, e] = l.split('>'); this.realLink(f, e) ? right++ : wrong++; }
    const score = real ? Math.max(0, right - wrong * 0.5) / real : 0, stars = score >= 0.9 ? 3 : score >= 0.6 ? 2 : score >= 0.3 ? 1 : 0;
    this.say(`<b>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</b> ${right} of ${real} links right${wrong ? `, ${wrong} not in this web (red).` : '.'}`);
    this.drawLinks();
  }
  hint() {
    const s = this.sim, p = s.place;
    for (let i = 0; i < p.eatFood.length; i++) {
      const f = p.eatFood[i], e = p.eatEater[i]; if (e === s.invader || this.links.has(f + '>' + e)) continue;
      this.say(`Hint: what does the <b>${esc(this.data.name(e))}</b> eat?`); this.buildFrom = null; this.selected = e;
      const v = this.gNodes[e]; v && v.g.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      setTimeout(() => { if (this.selected === e) this.selected = null; }, 2500); return;
    }
    this.say('You have found every link!');
  }
  fishYear() {
    const s = this.sim; if (this.year >= 20) return;
    const t = s.fishery, nm = esc(this.data.name(t)); s.fishing = this.catchLevel * 0.9; let caught = 0;
    for (let i = 0; i < 40; i++) { caught += s.B[t] * s.fishing * 0.025; s.step(); }
    this.year++; this.catchTotal += caught * 1000; this.history.push(s.B[t]);
    this.side.querySelector('.spark').innerHTML = this.history.map(v => `<i class="${v < 0.5 ? 'low' : ''}" style="height:${Math.min(100, v * 70)}%" title="${Math.round(v * 100)}%"></i>`).join('');
    if (s.B[t] < 0.15) this.say(`Year ${this.year}: the ${nm} has collapsed. (In 1992 Canada had to close its cod fishery, and the cod still haven't fully recovered.)`);
    else this.say(`Year ${this.year}: caught ${Math.round(caught * 1000)} tonnes. ${nm} at ${Math.round(s.B[t] * 100)}% of normal.`);
    if (this.year === 20) {
      const h = s.health(), score = Math.round(this.catchTotal / 100 * h);
      const verdict = s.B[t] < 0.3 ? 'The fishery crashed. Try smaller catches.' : h > 0.85 && this.catchTotal > 3000 ? "Excellent! Good catches and a healthy ecosystem: that's sustainable fishing." : 'You kept the fishery going. Could you catch a bit more without harming the web?';
      this.say(`<b>20 years done.</b> Total catch ${Math.round(this.catchTotal)} tonnes, ecosystem health ${Math.round(h * 100)}%. Score ${score}. ${verdict}`);
    }
  }
}

function short(name) { return name.length > 16 ? name.replace(/\s*\(.*\)/, '').slice(0, 16).trim() + (name.replace(/\s*\(.*\)/, '').length > 16 ? '…' : '') : name; }
function mix(a, b, t) { t = clamp(t, 0, 1); const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }
