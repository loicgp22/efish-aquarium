// Field journal: missions for each place, passport stamps, badges and saved photos.
// Progress lives in this browser (localStorage); photos in IndexedDB. Nothing is sent anywhere.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEY = 'efishJournal';
const has = (s, ...roles) => (s.roles || []).some(r => roles.includes(r));

export const BADGES = [
  ['first-dive', 'First dive', 'Dive into any place.'],
  ['spotter', 'Sharp eyes', 'Identify 25 different animals.'],
  ['globetrotter', 'Globetrotter', 'Dive in 5 different places.'],
  ['fresh-salt', 'Fresh and salty', 'Dive in both a sea and a river or lake.'],
  ['stamp-5', 'Passport collector', 'Earn 5 passport stamps.'],
  ['world', 'World explorer', 'Earn a passport stamp in every place.'],
  ['hunt', 'Predator watcher', 'See 10 predators catch a meal.'],
  ['night', 'Night diver', 'Dive at night.'],
  ['photo', 'Photographer', 'Take 10 photos.'],
  ['tour', 'Guided diver', 'Finish a guided dive.'],
  ['lab', 'Food web scientist', 'Experiment in the Food Web Lab.'],
  ['quiz', 'Quiz whiz', 'Score 90% or more on a quiz of 10+ questions.'],
];

export class Journal {
  constructor({ regions, species, toast }) {
    this.regions = regions; this.species = species; this.toast = toast;
    this.s = { stamps: {}, badges: {}, found: {}, missions: {}, places: [], catches: 0, photos: 0, tours: 0 };
    try { Object.assign(this.s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) {}
    this.mem = []; this.dbp = null;
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (_) {} }

  // ---------------- missions
  /** Five missions for a place, built from the animals actually swimming there. */
  missionsFor(r, present, ctx) {
    const nm = s => s.name, pick = (f) => present.filter(f).sort((a, b) => a.name.localeCompare(b.name))[0];
    const out = [];
    const goal = Math.min(5, ctx.animals ?? present.length);
    out.push({ id: 'id5', text: `Identify ${goal} different animals (tap them for their ID card)`, check: () => (this.s.found[r.key] || []).length >= goal, prog: () => `${Math.min(goal, (this.s.found[r.key] || []).length)}/${goal}` });
    const pred = pick(s => has(s, 'apex predator')) || pick(s => has(s, 'predator'));
    if (pred) out.push({ id: 'pred', text: `Find the ${nm(pred)}, a hunter in this place`, key: pred.key, check: () => (this.s.found[r.key] || []).includes(pred.key) });
    const helper = pick(s => has(s, 'keystone', 'habitat', 'foundation', 'engineer'));
    if (helper) out.push({ id: 'helper', text: `Find the ${nm(helper)}: other animals depend on it`, key: helper.key, check: () => (this.s.found[r.key] || []).includes(helper.key) });
    if (ctx.canHunt) out.push({ id: 'hunt', text: 'Watch a predator hunt (stay and watch, or follow a hunter)', check: () => (this.s.missions[r.key] || {}).hunt });
    else { const graz = pick(s => has(s, 'grazer', 'filter feeder', 'scavenger')); if (graz) out.push({ id: 'graz', text: `Find the ${nm(graz)} and read how it feeds`, key: graz.key, check: () => (this.s.found[r.key] || []).includes(graz.key) }); }
    out.push({ id: 'photo', text: 'Take a photo with at least two kinds of animals in it', check: () => (this.s.missions[r.key] || {}).photo });
    out.push({ id: 'quiz', text: 'Score 3 or more out of 5 in this place\'s quick quiz', check: () => (this.s.missions[r.key] || {}).quiz, quiz: true });
    return out.slice(0, 6);
  }
  mark(regionKey, id) { const m = this.s.missions[regionKey] = this.s.missions[regionKey] || {}; if (!m[id]) { m[id] = Date.now(); this.save(); } }
  addFound(regionKey, key) { const f = this.s.found[regionKey] = this.s.found[regionKey] || []; if (!f.includes(key)) { f.push(key); this.save(); this.badgeCheck(); } }
  visit(r, night) {
    if (!this.s.places.includes(r.key)) { this.s.places.push(r.key); this.save(); }
    if (night) this.award('night');
    this.badgeCheck();
  }
  /** Re-check one place's missions; stamps the passport when all are done. */
  review(r, missions) {
    const done = missions.filter(m => m.check()).length;
    if (done === missions.length && !this.s.stamps[r.key]) {
      this.s.stamps[r.key] = new Date().toISOString().slice(0, 10); this.save();
      this.toast(`Passport stamp: ${r.name}!`, 'stamp');
      this.badgeCheck();
    }
    return done;
  }
  badgeCheck() {
    const s = this.s, allFound = new Set(Object.values(s.found).flat());
    if (s.places.length >= 1) this.award('first-dive');
    if (allFound.size >= 25) this.award('spotter');
    if (s.places.length >= 5) this.award('globetrotter');
    const fresh = new Set(this.regions.filter(r => r.fresh).map(r => r.key));
    if (s.places.some(k => fresh.has(k)) && s.places.some(k => !fresh.has(k))) this.award('fresh-salt');
    const stamps = Object.keys(s.stamps).length;
    if (stamps >= 5) this.award('stamp-5'); if (stamps >= this.regions.length) this.award('world');
    if (s.catches >= 10) this.award('hunt');
    if (s.photos >= 10) this.award('photo');
    if (s.tours >= 1) this.award('tour');
  }
  award(id) {
    if (this.s.badges[id]) return; this.s.badges[id] = new Date().toISOString().slice(0, 10); this.save();
    const b = BADGES.find(b => b[0] === id); if (b) this.toast(`Badge earned: ${b[1]}`, 'badge');
  }
  count(field) { this.s[field] = (this.s[field] || 0) + 1; this.save(); this.badgeCheck(); }

  // ---------------- photos (IndexedDB, falls back to memory)
  db() {
    if (!this.dbp) this.dbp = new Promise(res => {
      try { const rq = indexedDB.open('efish', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('photos', { keyPath: 'id' }); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); }
      catch (_) { res(null); }
    });
    return this.dbp;
  }
  async addPhoto(p) {
    p.id = Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const db = await this.db();
    if (db) await new Promise(res => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').put(p); tx.oncomplete = res; tx.onerror = res; });
    else this.mem.push(p);
    this.count('photos');
  }
  async photos() {
    const db = await this.db(); if (!db) return [...this.mem].reverse();
    return new Promise(res => { const out = []; const rq = db.transaction('photos').objectStore('photos').openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { out.push(c.value); c.continue(); } else res(out.reverse()); }; rq.onerror = () => res(out); });
  }
  async delPhoto(id) {
    const db = await this.db();
    if (db) await new Promise(res => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').delete(id); tx.oncomplete = res; tx.onerror = res; });
    else this.mem = this.mem.filter(p => p.id !== id);
  }

  // ---------------- the journal screen
  async render(el, tab = 'passport') {
    const s = this.s, regions = this.regions;
    const stampN = Object.keys(s.stamps).length, badgeN = Object.keys(s.badges).length;
    const photos = await this.photos();
    const tabs = [['passport', `Passport (${stampN}/${regions.length})`], ['badges', `Badges (${badgeN}/${BADGES.length})`], ['photos', `Photos (${photos.length})`]];
    let body = '';
    if (tab === 'passport') body = `<p class="mute">Finish all the missions in a place to earn its stamp.</p><div class="stamps">${regions.map(r => {
      const d = s.stamps[r.key], seen = s.places.includes(r.key), n = (s.found[r.key] || []).length;
      return `<div class="stamp ${d ? 'on' : ''} ${r.fresh ? 'fresh' : ''}"><div class="ring"><b>${esc(r.name)}</b>${d ? `<small>${esc(d)}</small>` : `<small>${seen ? n + ' animals found' : 'not visited'}</small>`}</div></div>`;
    }).join('')}</div>`;
    if (tab === 'badges') body = `<div class="badges">${BADGES.map(([id, name, how]) => `<div class="badge ${s.badges[id] ? 'on' : ''}"><div class="medal">${s.badges[id] ? '★' : '☆'}</div><b>${esc(name)}</b><small>${esc(how)}</small>${s.badges[id] ? `<small class="good">Earned ${esc(s.badges[id])}</small>` : ''}</div>`).join('')}</div>
      <p class="mute" style="font-size:13px">Totals: ${new Set(Object.values(s.found).flat()).size} animals identified · ${s.places.length} places visited · ${s.catches || 0} catches seen · ${s.photos || 0} photos</p>`;
    if (tab === 'photos') body = photos.length ? `<div class="photos">${photos.map(p => `<button class="ph" data-id="${esc(p.id)}"><img src="${p.img}" alt="${esc(p.tags.join(', '))}"><span>${esc(p.place)}</span></button>`).join('')}</div>` : '<p class="mute">No photos yet. In the aquarium, tap <b>Photo</b> and frame some animals.</p>';
    el.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><div class="step">Field journal</div><h2>Your dives</h2></div><button id="jClose">Close</button></div>
      <div class="tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>${body}<div id="jView"></div>`;
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => this.render(el, b.dataset.t));
    el.querySelectorAll('.ph').forEach(b => b.onclick = () => {
      const p = photos.find(x => x.id === b.dataset.id); const v = el.querySelector('#jView');
      v.innerHTML = `<div class="phview"><img src="${p.img}" alt=""><p><b>${esc(p.place)}</b> · ${esc(p.date)}<br>${p.tags.length ? 'In this photo: ' + esc(p.tags.join(', ')) : ''}</p>
        <div class="row"><a class="btnlike" href="${p.img}" download="efish-${esc(p.place.replace(/[^a-z0-9]+/gi, '-'))}.jpg">Save image</a><button id="jDel">Delete</button><button id="jBack">Close</button></div></div>`;
      v.scrollIntoView({ block: 'nearest' });
      v.querySelector('#jDel').onclick = async () => { await this.delPhoto(p.id); this.render(el, 'photos'); };
      v.querySelector('#jBack').onclick = () => v.innerHTML = '';
    });
    return el.querySelector('#jClose');
  }
}
