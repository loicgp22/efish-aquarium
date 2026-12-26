// E-Fish In Sea · Food Web activities for one place and age group.
//   1. The whole food web    see every species, who eats whom, by level.
//   2. Who eats whom         pick one animal: what it eats, what eats it.
//   3. Ecology lab           choose which species live here, change the water (temperature, pollution, fishing)
//                            and run the years to see the outcome. (Inspired by Ginger Booth's Ecology Lab.)
// Teaching model: the directions of change are right, the numbers are not predictions.

const $ = id => document.getElementById(id);
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const PRODUCERS = new Set(['phyto', 'kelp', 'seagrass', 'reefalgae', 'floodforest', 'waterweed', 'grass', 'mangrove']);
const COLD = new Set(['polarbear', 'ringedseal', 'PolarCod', 'krill', 'adelie', 'ArcticChar', 'AntarcticSilverfish', 'MackerelIcefish', 'kelp', 'AtlanticCod']);
const NO_O2 = new Set(['seaotter', 'orca', 'humpback', 'polarbear', 'brownbear']);
const ABSTRACT = { seaice: 'Sea ice', grass: 'Riverbank grass', decomp: 'Decomposers' };
const BANDS = [
  { name: 'Top predators', max: 99 }, { name: 'Hunters', max: 3.6 }, { name: 'Small hunters', max: 3 },
  { name: 'Grazers & filter feeders', max: 2.3 }, { name: 'Producers', max: 1.5 }];
const bandOfLv = lv => lv < 1.5 ? 4 : lv < 2.3 ? 3 : lv < 3 ? 2 : lv < 3.6 ? 1 : 0;
const bandOf = (lv, n) => n && ABSTRACT[n] ? 4 : bandOfLv(lv);
const AGES = { young: 'Ages 6–9', mid: 'Ages 10–13', old: 'Ages 14+' };

// ------------------------------------------------------------------ model (from the Food Web Lab's EcoSim)
class Eco {
  constructor(place, data) {
    this.place = place; this.data = data; this.nodes = place.nodes.slice();
    this.fishery = place.fishery;
    this.food = {}; this.eaters = {}; this.homes = {}; this.level = {}; this.group = {};
    for (const n of this.nodes) { this.food[n] = []; this.eaters[n] = []; this.homes[n] = []; this.group[n] = data.get(n)?.group || 'fish'; this.level[n] = 1; }
    place.eatFood.forEach((f, i) => { const e = place.eatEater[i]; if (this.food[e] && !this.food[e].includes(f)) { this.food[e].push(f); this.eaters[f]?.push(e); } });
    (place.homeSpecies || []).forEach((s, i) => this.homes[s]?.push(place.homeHabitat[i]));
    for (let it = 0; it < 30; it++) for (const n of this.nodes) if (this.food[n].length && !this.isProducer(n)) this.level[n] = 1 + avg(this.food[n].map(x => this.level[x]));
    const inv = this.place.eventKind === 'invader' ? this.place.eventTarget : null;
    if (inv) { this.nodes = this.nodes.filter(n => n !== inv); for (const n of this.nodes) { this.food[n] = this.food[n].filter(x => x !== inv); this.eaters[n] = this.eaters[n].filter(x => x !== inv); } }
    this.on = Object.fromEntries(this.nodes.map(n => [n, true]));
    this.reset();
  }
  isProducer(n) { return PRODUCERS.has(n) || ((this.food[n] || []).length === 0 && n !== 'seaice'); }
  isAbstract(n) { return n in ABSTRACT; }
  live() { return this.nodes.filter(n => this.on[n]); }
  reset() { this.B = Object.fromEntries(this.nodes.map(n => [n, this.on[n] ? 1 : 0])); this.t = 0; }
  tolerance(n) { return n === 'coral' ? 1 : COLD.has(n) ? 1.2 : 2.4; }
  step(env, dt = 0.05) {
    const B = this.B, nb = { ...B }, T = env.temp, nut = env.nutrients, tox = env.toxins;
    const phyto = this.on.phyto ? (B.phyto ?? 1) : 1, oxygenDebt = nut > 0 ? Math.max(0, phyto - 1.6) * 0.9 : 0;
    for (const n of this.nodes) {
      if (!this.on[n]) { nb[n] = 0; continue; }
      if (n === 'seaice') { nb[n] = Math.max(0, B[n] + (Math.max(0, 1 - T / 4) - B[n]) * dt * 2); continue; }
      if (n === 'decomp') { const fd = this.food[n].filter(x => this.on[x]); const dead = fd.length ? avg(fd.map(x => B[x])) : 1; nb[n] += (dead - B[n]) * dt * 2; continue; }
      const prod = this.isProducer(n); let F;
      if (prod) {
        F = 1 + 0.8 * nut * (n === 'phyto' || n === 'reefalgae' || n === 'waterweed' ? 1 : -0.5);
        const fd = this.food[n].filter(x => this.on[x]); if (fd.length) F += 0.4 * (avg(fd.map(x => B[x])) - 1);
      } else {
        const fd = this.food[n].filter(x => this.on[x]);
        F = fd.length ? avg(fd.map(x => B[x])) : (this.food[n].length ? 0 : 1);   // all food switched off = starving
      }
      const be = this.eaters[n].filter(x => this.on[x]);
      const P = be.length ? be.reduce((s, x) => s + B[x], 0) / be.length : (this.eaters[n].length ? 0.6 : 1);   // predators removed: fewer losses
      const hm = this.homes[n].filter(x => this.on[x]);
      const H = this.homes[n].length ? (hm.length ? avg(hm.map(x => B[x])) : 0.3) : 1;
      let g = (F - 1) - 1.3 * (P - 1) + 0.8 * (H - 1) - 0.45 * (B[n] - 1);
      g -= 0.45 * Math.max(0, T - this.tolerance(n));
      if (n === 'coral' && T > 1) g -= 0.8 * (T - 1);
      g -= tox * 0.14 * Math.pow(Math.max(0, this.level[n] - 1.5), 1.5);
      if (!prod && !NO_O2.has(n) && this.group[n] !== 'bird' && this.group[n] !== 'mammal') g -= oxygenDebt;
      if (n === env.target) g -= 1.4 * env.fishing;
      const r = prod ? 1.2 : Math.max(0.35, 1.2 - 0.25 * (this.level[n] - 2));
      const v = B[n] + dt * r * Math.max(B[n], 0.02) * g;
      nb[n] = B[n] <= 0 ? 0 : clamp(v, 0, 4);
      if (nb[n] < 0.01) nb[n] = 0;
    }
    this.B = nb; this.t++;
  }
  health() { const real = this.live().filter(n => !this.isAbstract(n)); return real.length ? avg(real.map(n => { const b = this.B[n]; return b <= 1 ? b : Math.max(0, 1 - (b - 1) * 0.4); })) : 0; }  // drops and booms both count
  why(n, before, env) {
    const B = this.B, now = B[n], up = now > before, T = env.temp, nm = k => this.data.name(k);
    if (n === env.target && env.fishing > 0.3 && !up) return 'too many are being caught';
    if (!up && n === 'coral' && T > 1) return 'hot water makes coral bleach';
    if (!up && T > this.tolerance(n) + 0.3) return 'the water is too warm for them';
    if (!up && tox(env) && this.level[n] > 3) return 'toxins build up as they pass up the food chain';
    if (!up && env.nutrients > 0.4 && (B.phyto ?? 0) > 1.6 && !this.isProducer(n)) return 'an algae bloom used up the oxygen (a dead zone)';
    const fd = this.food[n].filter(x => this.on[x]);
    if (!up && this.food[n].length && !fd.length && !this.isProducer(n)) return 'none of its food lives here';
    let best = null, score = 0.08, kind = '';
    for (const f of fd) { const d = B[f] - 1, s = up ? d : -d; if (s > score) { best = f; score = s; kind = up ? 'more food: ' : 'less food: '; } }
    for (const e of this.eaters[n]) { if (!this.on[e]) continue; const d = 1 - B[e], s = up ? d : -d; if (s > score) { best = e; score = s; kind = up ? 'fewer predators: ' : 'more predators: '; } }
    if (up && !this.eaters[n].some(e => this.on[e]) && this.eaters[n].length) return 'nothing here eats it';
    return best == null ? (up ? 'it is growing' : 'it is struggling') : kind + nm(best);
  }
}
const tox = env => env.toxins > 0.3;

// ------------------------------------------------------------------ data
let DATA, ICONS, PLACES;
async function load() {
  const [eco, icons, places] = await Promise.all(['data/eco.json', 'data/icons.json', 'data/hub-places.json'].map(u => fetch(u).then(r => r.json())));
  const byKey = Object.fromEntries(eco.species.map(s => [s.key, s]));
  DATA = { places: eco.places, get: k => byKey[k], name: k => byKey[k]?.name || ABSTRACT[k] || k };
  ICONS = icons; PLACES = places;
}
function icon(n, size) {
  const sp = DATA.get(n), I = ICONS, i = sp?.file != null ? I.index[sp.file] : undefined;
  if (i == null) {
    const g = { seaice: '❄', decomp: '♻', grass: '🌾' }[n] || '•';
    return `<span class="ic ab" style="width:${size}px;height:${size}px;font-size:${size * 0.55}px">${g}</span>`;
  }
  const sc = size / I.cell;
  return `<span class="ic" style="width:${size}px;height:${size}px;background-size:${I.cols * I.cell * sc}px ${I.rows * I.cell * sc}px;background-position:-${(i % I.cols) * I.cell * sc}px -${Math.floor(i / I.cols) * I.cell * sc}px"></span>`;
}
function svgIcon(n, r) {
  const sp = DATA.get(n), I = ICONS, i = sp?.file != null ? I.index[sp.file] : undefined;
  if (i == null) return `<text text-anchor="middle" dy=".35em" font-size="${r}">${{ seaice: '❄', decomp: '♻', grass: '🌾' }[n] || '•'}</text>`;
  return `<svg x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" viewBox="${(i % I.cols) * I.cell} ${Math.floor(i / I.cols) * I.cell} ${I.cell} ${I.cell}"><image href="img/icons.webp" width="${I.cols * I.cell}" height="${I.rows * I.cell}"/></svg>`;
}

// ------------------------------------------------------------------ state + routing
const S = { key: 'chesapeake', age: 'mid', tab: 'web', sel: null };
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('place')) S.key = h.get('place');
  if (AGES[h.get('age')]) S.age = h.get('age');
  if (['web', 'who', 'lab'].includes(h.get('tab'))) S.tab = h.get('tab');
}
function writeHash() { history.replaceState(null, '', '#place=' + S.key + '&age=' + S.age + '&tab=' + S.tab); }

let eco, place;
function setPlace(k) {
  place = DATA.places.find(p => p.key === k) || DATA.places.find(p => p.key === 'chesapeake');
  S.key = place.key; S.sel = null;
  eco = new Eco(place, DATA);
  const meta = PLACES.find(p => p.key === place.key);
  $('ttl').textContent = meta ? meta.name : place.key;
  $('placeSel').value = place.key;
  lab.reset(true);
  render();
}

// ------------------------------------------------------------------ 1. whole food web
function layout(w) {
  const rows = BANDS.map(() => []);
  for (const n of eco.nodes) rows[bandOf(eco.level[n], n)].push(n);
  const small = w < 640, cap = small ? 5 : clamp(Math.floor(w / 105), 6, 10);
  const r = clamp(Math.floor(w / cap / 2.7), small ? 15 : 18, 30), lineH = r * 2 + (small ? 44 : 50), bandGap = 18;   // room for two-line names
  const pos = {}, bands = []; let y = 26;
  rows.forEach((row, bi) => {
    if (!row.length) return;
    row.sort((a, b) => eco.level[a] - eco.level[b] || DATA.name(a).localeCompare(DATA.name(b)));
    const lines = Math.ceil(row.length / cap), per = Math.ceil(row.length / lines);
    bands.push([bi, y]);
    for (let L = 0; L < lines; L++) {
      const part = row.slice(L * per, (L + 1) * per), gap = w / part.length;
      part.forEach((n, j) => { pos[n] = [gap * (j + 0.5), y + 14 + r + L * lineH]; });
    }
    y += lines * lineH + bandGap;
  });
  return { pos, r, h: y, bands };
}
function drawWeb() {
  const box = $('webBox'), w = Math.max(320, box.clientWidth);
  const L = layout(w), { pos, r } = L;
  const focus = S.sel, linked = new Set();
  if (focus) { linked.add(focus); eco.food[focus].forEach(x => linked.add(x)); eco.eaters[focus].forEach(x => linked.add(x)); }
  const links = [];
  for (const e of eco.nodes) for (const f of eco.food[e]) {
    if (!pos[f] || !pos[e]) continue;
    const [x1, y1] = pos[f], [x2, y2] = pos[e];
    const hot = focus && (e === focus || f === focus);
    const cls = !focus ? 'ln' : hot ? (e === focus ? 'ln eat' : 'ln eaten') : 'ln dim';
    const mx = (x1 + x2) / 2 + (y1 === y2 ? 0 : (x2 - x1) * 0.15), my = (y1 + y2) / 2 + (y1 === y2 ? -r * 1.6 : 0);
    links.push(`<path class="${cls}" d="M${x1},${y1 - r * 0.9} Q${mx},${my} ${x2},${y2 + r * 0.9}" marker-end="url(#ah${hot ? (e === focus ? 'g' : 'o') : ''})"/>`);
  }
  const bands = L.bands.map(([bi, y]) => `<line class="bline" x1="0" x2="${w}" y1="${y - 4}" y2="${y - 4}"/><text class="bl" x="8" y="${y + 8}">${BANDS[bi].name}</text>`).join('');
  const nodes = eco.nodes.map(n => {
    const [x, y] = pos[n], dim = focus && !linked.has(n);
    return `<g class="nd${n === focus ? ' sel' : ''}${dim ? ' dim' : ''}" data-k="${esc(n)}" transform="translate(${x},${y})" tabindex="0" role="button" aria-label="${esc(DATA.name(n))}">
      <circle r="${r + 2}" class="bg"/>${svgIcon(n, r * 0.92)}${nodeLabel(DATA.name(n), w < 640 ? 11 : 16, r)}</g>`;
  }).join('');
  box.innerHTML = `<svg width="${w}" height="${L.h}" viewBox="0 0 ${w} ${L.h}">
    <defs>${['', 'g', 'o'].map(k => `<marker id="ah${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" class="ah${k}"/></marker>`).join('')}</defs>
    ${bands}<g>${links.join('')}</g><g>${nodes}</g></svg>`;
  box.querySelectorAll('.nd').forEach(g => {
    const go = () => { S.sel = S.sel === g.dataset.k ? null : g.dataset.k; drawWeb(); webSide(); };
    g.onclick = go; g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
  });
}
// a long name goes on two lines (split at the space nearest the middle) instead of being cut off
function nodeLabel(name, max, r) {
  const s = String(name).replace(/\s*\(.*\)/, ''), words = s.split(' ');
  if (s.length <= max || words.length < 2) return `<text class="nl" y="${r + 14}" text-anchor="middle">${esc(short(s, max + 3))}</text>`;
  let a = s, b = '', m = 1e9;
  for (let i = 1; i < words.length; i++) { const x = words.slice(0, i).join(' '), y = words.slice(i).join(' '), k = Math.max(x.length, y.length); if (k < m) { m = k; a = x; b = y; } }
  return `<text class="nl" y="${r + 14}" text-anchor="middle"><tspan x="0">${esc(short(a, max + 3))}</tspan><tspan x="0" dy="11.5">${esc(short(b, max + 3))}</tspan></text>`;
}
function short(s, n) { s = String(s).replace(/\s*\(.*\)/, ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function chains(limit = 3) {
  // longest food chains, producer -> top
  const memo = {}, busy = new Set();
  const best = n => {
    if (memo[n]) return memo[n];
    if (busy.has(n)) return [];
    busy.add(n);
    const ups = eco.eaters[n].filter(e => e !== n && !eco.isAbstract(e));
    let b = [n];
    for (const e of ups) { const c = best(e); if (c.length && !c.includes(n) && c.length + 1 > b.length) b = [n, ...c]; }
    busy.delete(n);
    return (memo[n] = b);
  };
  const out = [];
  for (const p of eco.nodes.filter(n => eco.isProducer(n) && !eco.isAbstract(n))) { const c = best(p); if (c.length >= 3) out.push(c); }
  out.sort((a, b) => b.length - a.length);
  const seen = new Set(), res = [];
  for (const c of out) { const k = c.join(); if (!seen.has(k)) { seen.add(k); res.push(c); } if (res.length >= limit) break; }
  return res;
}
function webSide() {
  const el = $('webSide'), f = S.sel;
  const top = eco.nodes.filter(n => bandOf(eco.level[n]) === 0 && !eco.isAbstract(n));
  const prod = eco.nodes.filter(n => eco.isProducer(n) && !eco.isAbstract(n));
  const most = eco.nodes.slice().sort((a, b) => (eco.food[b].length + eco.eaters[b].length) - (eco.food[a].length + eco.eaters[a].length))[0];
  const ch = chains(2);
  const tasks = {
    young: [`Find the <b>producers</b> at the bottom. They make food from sunlight.`, `Tap ${esc(DATA.name(ch[0]?.[1] || prod[0]))}. Which arrows point to it? That is its food.`, `Follow the arrows up from ${esc(DATA.name(ch[0]?.[0] || prod[0]))} to the top. Say each animal out loud.`],
    mid: [`Arrows show where the energy goes: from the food to the animal that eats it.`, `Write down one food chain with at least 4 links, starting with a producer.`, `Which animal has the most arrows? Tap it to check. Why might so many animals depend on it?`, `Find an animal at the top that nothing here eats. What does it eat?`],
    old: [`Count the trophic levels. How many links is the longest chain here?`, `${esc(DATA.name(most))} has the most connections (${plural(eco.food[most].length, 'food')}, ${plural(eco.eaters[most].length, 'predator')}). Explain why a species like this matters to the whole web.`, `Pick two animals that share a food. Describe how they compete.`, `Only about 10% of the energy passes up each link. Use that to explain why there are only ${top.length} top predator${top.length === 1 ? '' : 's'} here.`],
  }[S.age];
  let html = '';
  if (f) {
    const sp = DATA.get(f);
    html += `<div class="focus">${icon(f, 54)}<div><h3>${esc(DATA.name(f))}</h3>${sp?.latin ? `<i>${esc(sp.latin)}</i>` : ''}</div></div>
      <p><b class="g">Eats:</b> ${eco.food[f].length ? eco.food[f].map(x => esc(DATA.name(x))).join(', ') : eco.isProducer(f) ? 'makes its own food from sunlight' : '—'}</p>
      <p><b class="o">Eaten by:</b> ${eco.eaters[f].length ? eco.eaters[f].map(x => esc(DATA.name(x))).join(', ') : 'nothing in this place'}</p>
      ${sp?.fact ? `<p class="mute">${esc(sp.fact)}</p>` : ''}
      <button class="btn sm" data-go="who">More in “Who eats whom” →</button><hr>`;
  } else html += `<p class="mute">Tap any species to light up its links: <span class="key g">green</span> = its food, <span class="key o">orange</span> = what eats it.</p>`;
  html += `<h4>${S.age === 'young' ? 'Things to find' : 'Questions'}</h4><ol>${tasks.map(t => `<li>${t}</li>`).join('')}</ol>`;
  if (ch[0] && S.age !== 'young') html += `<h4>One long chain</h4><p class="chain">${ch[0].map(n => esc(DATA.name(n))).join(' <span>→</span> ')}</p>`;
  el.innerHTML = html;
  el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
}

// ------------------------------------------------------------------ 2. who eats whom
function drawWho() {
  const list = eco.nodes.filter(n => !eco.isAbstract(n)).sort((a, b) => eco.level[b] - eco.level[a]);
  if (!S.sel || !list.includes(S.sel)) S.sel = list.find(n => DATA.get(n)?.group === 'fish' && eco.food[n].length && eco.eaters[n].length) || list[0];
  const f = S.sel, sp = DATA.get(f) || {};
  $('whoList').innerHTML = list.map(n => `<button class="chip${n === f ? ' on' : ''}" data-k="${esc(n)}">${icon(n, 26)}<span>${esc(short(DATA.name(n), 22))}</span></button>`).join('');
  $('whoList').querySelectorAll('.chip').forEach(b => b.onclick = () => { S.sel = b.dataset.k; drawWho(); });
  const col = (arr, empty) => arr.length ? arr.map(n => `<button class="mini" data-k="${esc(n)}">${icon(n, 40)}<span>${esc(DATA.name(n))}</span></button>`).join('') : `<p class="mute">${empty}</p>`;
  const kind = eco.isProducer(f) ? 'producer' : bandOf(eco.level[f]) === 0 ? 'top predator' : bandOf(eco.level[f]) === 3 ? 'grazer or filter feeder' : 'predator';
  const roles = (sp.roles || []).filter(r => r !== 'commercial catch');
  const q = {
    young: [`Name two things ${esc(sp.name || DATA.name(f))} eats.`, `What animal would ${esc(sp.name || DATA.name(f))} need to hide from?`, `Draw ${esc(sp.name || DATA.name(f))} with one of its foods.`],
    mid: [`Is ${esc(DATA.name(f))} a producer, a grazer, or a predator? How do you know?`, `If ${esc(DATA.name(f))} had no food here, which animals would go hungry next?`, `Pick one predator of ${esc(DATA.name(f))}. Tap it and keep following the chain up.`],
    old: [`Describe each link: predator and prey, grazing, or filter feeding.`, `${esc(DATA.name(f))} has ${eco.food[f].length} food source(s). Does eating many kinds of food make a species safer or more at risk? Argue with evidence.`, sp.gear ? `It is caught with ${esc(sp.gear)}. How could fishing it affect the species it eats and the ones that eat it?` : `How would a change in ${esc(DATA.name(f))} reach species it never touches directly?`],
  }[S.age];
  $('whoMain').innerHTML = `
    <div class="trio">
      <div class="col"><h4 class="g">${eco.isProducer(f) ? 'Gets energy from' : 'It eats'}</h4>${eco.isProducer(f) ? `<div class="mini sun"><span class="ic ab" style="width:40px;height:40px;font-size:24px">☀</span><span>Sunlight</span></div>` : col(eco.food[f], 'No food listed')}</div>
      <div class="mid"><div class="arrow">→</div>${icon(f, 96)}<h3>${esc(DATA.name(f))}</h3>${sp.latin ? `<i>${esc(sp.latin)}</i>` : ''}<div class="tag">${kind}${roles.length ? ' · ' + esc(roles.join(', ')) : ''}</div><div class="arrow">→</div></div>
      <div class="col"><h4 class="o">It is eaten by</h4>${col(eco.eaters[f], 'Nothing here eats it. It is at the top of this web.')}</div>
    </div>
    <div class="facts">${sp.fact ? `<p>${esc(sp.fact)}</p>` : ''}${S.age !== 'young' && sp.status ? `<p class="mute"><b>Status:</b> ${esc(sp.status)}</p>` : ''}${S.age === 'old' && sp.gear ? `<p class="mute"><b>Fishing:</b> ${esc(sp.gear)}${sp.uses ? ' · used for ' + esc(sp.uses) : ''}</p>` : ''}</div>
    <h4>${S.age === 'young' ? 'Talk about it' : 'Questions'}</h4><ol>${q.map(t => `<li>${t}</li>`).join('')}</ol>`;
  $('whoMain').querySelectorAll('.mini[data-k]').forEach(b => b.onclick = () => { S.sel = b.dataset.k; drawWho(); $('whoMain').scrollIntoView({ block: 'nearest' }); });
}

// ------------------------------------------------------------------ 3. ecology lab
const COLORS = ['#1f5f6b', '#d1495b', '#e0a43a', '#3f8a4b', '#6a4c93', '#00798c', '#b5651d', '#8a8a8a'];
const lab = {
  env: { temp: 0, nutrients: 0, toxins: 0, fishing: 0, target: null },
  running: false, hist: [], tracked: [], year: 0, notes: [], raf: 0, startB: null,
  reset(newPlace) {
    this.running = false; cancelAnimationFrame(this.raf);
    if (newPlace) { this.env = { temp: 0, nutrients: 0, toxins: 0, fishing: 0, target: eco?.fishery || null }; }
    if (!eco) return;
    eco.reset(); this.hist = [this.snap()]; this.notes = []; this.year = 0; this.finished = false; this.startB = { ...eco.B };
    this.pickTracked();
  },
  snap() { return Object.fromEntries(eco.nodes.map(n => [n, eco.B[n]])); },
  pickTracked() {
    const live = eco.live().filter(n => !eco.isAbstract(n));
    const byBand = [0, 1, 2, 3, 4].map(b => live.filter(n => bandOf(eco.level[n]) === b));
    const t = [];
    for (let k = 0; t.length < 6 && k < 6; k++) for (const b of byBand) if (b[k] && t.length < 6) t.push(b[k]);
    this.tracked = t;
  },
  tick() {
    const STEPS_PER_MONTH = 3;
    for (let i = 0; i < STEPS_PER_MONTH; i++) eco.step(this.env);
    this.hist.push(this.snap());
    if ((this.hist.length - 1) % 12 === 0) this.endYear();
  },
  endYear() {
    this.year++;
    const prev = this.hist[this.hist.length - 13], now = eco.B, out = [];
    for (const n of eco.live()) {
      if (eco.isAbstract(n)) continue;
      const a = prev[n], b = now[n];
      if (a > 0 && b <= 0) out.push({ n, d: -9, t: `<b>${esc(DATA.name(n))}</b> <span class="gone">died out here</span>: ${esc(eco.why(n, a, this.env))}.` });
      else if (Math.abs(b - a) > 0.15) out.push({ n, d: b - a, t: `<b>${esc(DATA.name(n))}</b> ${b > a ? '<span class="up">up</span>' : '<span class="dn">down</span>'} to ${Math.round(b * 100)}%: ${esc(eco.why(n, a, this.env))}.` });
    }
    out.sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
    const lim = S.age === 'young' ? 2 : S.age === 'mid' ? 3 : 5;
    this.notes.unshift({ year: this.year, items: out.slice(0, lim), calm: !out.length });
    const maxYears = 10;
    if (this.year >= maxYears) { this.running = false; this.finished = true; }
    drawLabNotes();
  },
  run() {
    if (this.running) return; this.running = true; this.finished = false;
    let last = performance.now(), acc = 0;
    const loop = t => {
      if (!this.running) return;
      acc += (t - last) / 1000; last = t;
      const monthsPerSec = 6;
      while (acc > 1 / monthsPerSec && this.running) { acc -= 1 / monthsPerSec; this.tick(); }
      drawChart(); drawLabStatus();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop); drawLabStatus();
  },
  pause() { this.running = false; cancelAnimationFrame(this.raf); drawLabStatus(); },
  stepYear() { this.pause(); for (let i = 0; i < 12; i++) this.tick(); drawChart(); drawLabStatus(); },
};
let pendingOff = null;
function drawLab() {
  const live = new Set(eco.live());
  const groups = [0, 1, 2, 3, 4].map(b => eco.nodes.filter(n => !eco.isAbstract(n) && bandOf(eco.level[n]) === b)).map((g, b) => [g, b]).filter(([g]) => g.length);
  $('labSpecies').innerHTML = groups.map(([g, b]) => `<div class="grp"><h5>${BANDS[b].name}</h5><div class="tog">${g.map(n => `<button class="sp${live.has(n) ? ' on' : ''}" data-k="${esc(n)}" aria-pressed="${live.has(n)}">${icon(n, 26)}<span>${esc(short(DATA.name(n), 18))}</span></button>`).join('')}</div></div>`).join('');
  $('labSpecies').querySelectorAll('.sp').forEach(b => b.onclick = () => toggleSpecies(b.dataset.k));
  const fish = eco.nodes.filter(n => !eco.isAbstract(n) && (DATA.get(n)?.roles || []).includes('commercial catch') && eco.on[n]);
  if (!fish.includes(lab.env.target)) lab.env.target = fish.includes(eco.fishery) ? eco.fishery : fish[0] || null;
  const sl = (id, label, val, min, max, step, fmt) => `<label class="sl"><span>${label} <b id="${id}V">${fmt(val)}</b></span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const e = lab.env;
  const pct = v => Math.round(v * 100) + '%';
  let ctl = sl('eT', 'Water temperature', e.temp, 0, 4, 0.5, v => (+v ? '+' + (+v).toFixed(1) : '±0') + ' °C');
  if (S.age === 'young') ctl += sl('eP', 'Pollution', Math.max(e.nutrients, e.toxins), 0, 1, 0.1, pct);
  else ctl += sl('eN', 'Nutrient pollution <small>(farm fertilizer, sewage)</small>', e.nutrients, 0, 1, 0.1, pct) + sl('eX', 'Toxic pollution <small>(mercury, chemicals)</small>', e.toxins, 0, 1, 0.1, pct);
  if (S.age !== 'young' && fish.length) ctl += `<label class="sl"><span>Fishing for <select id="eF">${fish.map(n => `<option value="${esc(n)}"${n === e.target ? ' selected' : ''}>${esc(DATA.name(n))}</option>`).join('')}</select> <b id="eFiV">${pct(e.fishing)}</b></span><input id="eFi" type="range" min="0" max="1" step="0.1" value="${e.fishing}"></label>`;
  $('labCtl').innerHTML = ctl;
  const bind = (id, f) => { const el = $(id); if (el) el.oninput = () => { f(+el.value); const v = $(id + 'V'); if (v) v.textContent = id === 'eT' ? ((+el.value) ? '+' + (+el.value).toFixed(1) : '±0') + ' °C' : pct(+el.value); }; };
  bind('eT', v => e.temp = v); bind('eP', v => { e.nutrients = v; e.toxins = v * 0.7; }); bind('eN', v => e.nutrients = v); bind('eX', v => e.toxins = v); bind('eFi', v => e.fishing = v);
  if ($('eF')) $('eF').onchange = () => { e.target = $('eF').value; };
  lab.pickTracked(); drawChart(); drawLabStatus(); drawLabNotes();
}
function toggleSpecies(n) {
  if (eco.on[n]) {
    const users = eco.eaters[n].filter(x => eco.on[x]);
    if (users.length && pendingOff !== n) {
      pendingOff = n;
      $('labWarn').innerHTML = `<b>${esc(DATA.name(n))}</b> is food for ${users.map(x => esc(DATA.name(x))).join(', ')}. Remove it anyway? <button class="btn sm" id="wYes">Yes, remove</button> <button class="btn sm ghost" id="wNo">Keep it</button>`;
      $('labWarn').hidden = false;
      $('wYes').onclick = () => { $('labWarn').hidden = true; toggleSpecies(n); };
      $('wNo').onclick = () => { $('labWarn').hidden = true; pendingOff = null; };
      return;
    }
    pendingOff = null; eco.on[n] = false;
  } else eco.on[n] = true;
  $('labWarn').hidden = true;
  lab.reset(); drawLab();
}
function preset(kind) {
  const all = eco.nodes;
  if (kind === 'all') all.forEach(n => eco.on[n] = true);
  if (kind === 'chain') { const c = chains(1)[0] || []; all.forEach(n => eco.on[n] = c.includes(n) || eco.isAbstract(n)); }
  if (kind === 'notop') all.forEach(n => eco.on[n] = eco.isAbstract(n) || bandOf(eco.level[n]) > 0);
  if (kind === 'base') all.forEach(n => eco.on[n] = eco.isAbstract(n) || bandOf(eco.level[n]) >= 3);
  $('labWarn').hidden = true; lab.reset(); drawLab();
}
function drawLabStatus() {
  const h = eco.health(), m = lab.hist.length - 1, yr = Math.floor(m / 12), mo = m % 12;
  const col = h > 0.85 ? '#3f8a4b' : h > 0.65 ? '#e0a43a' : '#d1495b';
  const word = h > 0.85 ? 'Healthy' : h > 0.65 ? 'Under stress' : h > 0.45 ? 'Struggling' : 'Collapsing';
  $('labStat').innerHTML = `<div class="clock">Year <b>${yr}</b>${S.age !== 'young' ? ` <span>month ${mo + 1}</span>` : ''}</div>
    <div class="hl"><span>Ecosystem health</span><div class="bar"><i style="width:${Math.round(h * 100)}%;background:${col}"></i></div><b style="color:${col}">${S.age === 'young' ? word : Math.round(h * 100) + '% · ' + word}</b></div>`;
  $('bRun').textContent = lab.running ? 'Pause' : lab.finished ? 'Run again' : 'Run';
}
function drawLabNotes() {
  const el = $('labNotes');
  if (!lab.notes.length) { el.innerHTML = `<p class="mute">${S.age === 'young' ? 'Pick who lives here, change the water, then press Run.' : 'Choose the species, set the water conditions, then press Run. Each year, the biggest changes and their causes show up here.'}</p>`; return; }
  let html = '';
  if (lab.finished) html += `<div class="sum">${summary()}</div>`;
  html += lab.notes.map(y => `<div class="yr"><b>Year ${y.year}</b>${y.calm ? '<p class="mute">Not much changed.</p>' : y.items.map(i => `<p>${i.t}</p>`).join('')}</div>`).join('');
  el.innerHTML = html;
}
function summary() {
  const live = eco.live().filter(n => !eco.isAbstract(n));
  const gone = live.filter(n => eco.B[n] <= 0), up = live.filter(n => eco.B[n] > 1.4), down = live.filter(n => eco.B[n] > 0 && eco.B[n] < 0.6);
  const e = lab.env, cond = [];
  if (e.temp) cond.push(`water ${e.temp.toFixed(1)} °C warmer`); if (e.nutrients) cond.push(`${Math.round(e.nutrients * 100)}% nutrient pollution`);
  if (e.toxins && S.age !== 'young') cond.push(`${Math.round(e.toxins * 100)}% toxic pollution`); if (e.fishing && e.target) cond.push(`${Math.round(e.fishing * 100)}% fishing on ${DATA.name(e.target)}`);
  const offs = eco.nodes.filter(n => !eco.on[n] && !eco.isAbstract(n));
  return `<h4>After 10 years</h4><p>${cond.length ? 'With ' + esc(cond.join(', ')) : 'With normal conditions'}${offs.length ? ` and ${offs.length} species left out` : ''}: ecosystem health is <b>${Math.round(eco.health() * 100)}%</b>.</p>
    ${gone.length ? `<p><span class="gone">Died out:</span> ${gone.map(n => esc(DATA.name(n))).join(', ')}</p>` : ''}
    ${up.length ? `<p><span class="up">Boomed:</span> ${up.map(n => esc(DATA.name(n))).join(', ')}</p>` : ''}
    ${down.length ? `<p><span class="dn">Shrank:</span> ${down.map(n => esc(DATA.name(n))).join(', ')}</p>` : ''}
    ${!gone.length && !up.length && !down.length ? '<p>The web stayed fairly balanced.</p>' : ''}
    <p class="mute">${S.age === 'old' ? 'Record your settings and results, then change one thing at a time and compare.' : 'Try again and change just one thing. What is different?'}</p>`;
}
function drawChart() {
  const c = $('labChart'), dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const L = 34, R = 8, T = 10, B = 24, cw = w - L - R, chh = h - T - B, months = 120, maxV = 2.5;
  g.strokeStyle = '#e2d9c8'; g.fillStyle = '#5d6a6e'; g.font = '11px Inter,system-ui,sans-serif'; g.lineWidth = 1;
  for (const v of [0, 1, 2]) { const y = T + chh * (1 - v / maxV); g.beginPath(); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke(); g.fillText(v === 1 ? 'start' : v === 0 ? '0' : '×2', 2, y + 4); }
  for (let yr = 0; yr <= 10; yr += 2) { const x = L + cw * yr * 12 / months; g.fillText(yr, x - 3, h - 6); }
  g.fillText('years', w - R - 32, h - 6);
  const H = lab.hist;
  lab.tracked.forEach((n, k) => {
    g.strokeStyle = COLORS[k % COLORS.length]; g.lineWidth = 2.2; g.beginPath();
    H.forEach((s, i) => { const x = L + cw * i / months, y = T + chh * (1 - Math.min(maxV, s[n]) / maxV); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  });
  $('labLegend').innerHTML = lab.tracked.map((n, k) => `<button data-k="${esc(n)}" title="Swap for another species"><i style="background:${COLORS[k % COLORS.length]}"></i>${esc(short(DATA.name(n), 18))} <b>${Math.round(eco.B[n] * 100)}%</b></button>`).join('') +
    (S.age === 'old' ? ` <button id="csv" class="dl">Download data (CSV)</button>` : '');
  $('labLegend').querySelectorAll('button[data-k]').forEach((b, k) => b.onclick = () => {
    const live = eco.live().filter(n => !eco.isAbstract(n) && !lab.tracked.includes(n));
    if (live.length) { lab.tracked[k] = live[(live.indexOf(lab.tracked[k]) + 1 + Math.floor(Math.random() * live.length)) % live.length]; drawChart(); }
  });
  if ($('csv')) $('csv').onclick = () => {
    const cols = eco.live(); const rows = ['month,' + cols.map(n => '"' + DATA.name(n) + '"').join(',')];
    lab.hist.forEach((s, i) => rows.push(i + ',' + cols.map(n => (s[n] * 100).toFixed(1)).join(',')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    a.download = 'ecology-lab-' + S.key + '.csv'; a.click();
  };
}

// ------------------------------------------------------------------ page
function go(tab) { S.tab = tab; render(); }
function render() {
  writeHash();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab));
  document.querySelectorAll('.pane').forEach(p => p.hidden = p.id !== 'p-' + S.tab);
  document.querySelectorAll('#ages button').forEach(b => b.classList.toggle('on', b.dataset.a === S.age));
  if (S.tab !== 'lab') lab.pause();
  if (S.tab === 'web') { drawWeb(); webSide(); }
  if (S.tab === 'who') drawWho();
  if (S.tab === 'lab') drawLab();
  postHeight();
}
function postHeight() { try { const w = document.querySelector('.wrap'); parent.postMessage({ efFoodwebH: Math.ceil(w.getBoundingClientRect().height) + 8 }, '*'); } catch (e) { } }

async function main() {
  if (new URLSearchParams(location.search).get('embed')) document.body.classList.add('embed');
  await load(); readHash();
  const sel = $('placeSel');
  sel.innerHTML = PLACES.slice().sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${p.key}">${esc(p.name)}</option>`).join('');
  sel.onchange = () => setPlace(sel.value);
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.t));
  document.querySelectorAll('#ages button').forEach(b => b.onclick = () => { S.age = b.dataset.a; lab.reset(true); render(); });
  $('bRun').onclick = () => lab.running ? lab.pause() : (lab.finished && lab.reset(), lab.run());
  $('bStep').onclick = () => { if (lab.year < 10) lab.stepYear(); };
  $('bReset').onclick = () => { lab.reset(); drawLab(); };
  document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => preset(b.dataset.preset));
  window.addEventListener('hashchange', () => { const k = S.key, a = S.age; readHash(); if (S.key !== k) setPlace(S.key); else { if (S.age !== a) lab.reset(true); render(); } });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.tab === 'web') drawWeb(); if (S.tab === 'lab') drawChart(); postHeight(); }, 120); });
  if (window.ResizeObserver) new ResizeObserver(postHeight).observe(document.body);
  setPlace(S.key);
  document.body.classList.add('ready');
}
window.__fw = { S, lab, get eco() { return eco; }, go, setPlace, preset };
main();
