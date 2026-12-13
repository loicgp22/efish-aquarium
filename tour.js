// Guided dive: a short spoken tour of one place. The camera turns to each stop, a ring marks the
// animal, and a caption shows the words (spoken aloud with the browser's voice when sound is on).
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const has = (s, ...r) => (s.roles || []).some(x => r.includes(x));
const lc = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;

function roleLine(s) {
  if (has(s, 'apex predator')) return 'It is a top predator: almost nothing here hunts it, and it keeps the animals below it in balance.';
  if (has(s, 'keystone')) return 'It is a keystone species. If it disappeared, this whole place would change.';
  if (has(s, 'habitat', 'foundation', 'engineer')) return 'It builds the habitat itself: many other animals shelter, feed or raise their young here because of it.';
  if (has(s, 'producer')) return 'It is a producer: it makes food from sunlight, and the whole food web starts with it.';
  if (has(s, 'predator')) return 'It is a hunter. Watch how it chases smaller fish.';
  if (has(s, 'grazer')) return 'It is a grazer that keeps algae from taking over.';
  if (has(s, 'filter feeder')) return 'It is a filter feeder: it strains tiny food out of the water.';
  if (has(s, 'scavenger', 'recycler', 'decomposer')) return 'It is a clean-up crew member: it eats leftovers and recycles them.';
  if (has(s, 'prey base', 'prey')) return 'Lots of other animals eat it, so it carries energy up the food web.';
  return '';
}
function settingLine(t) {
  if (t.reef) return 'The water is warm and clear, over a coral reef.';
  if (t.kelp && t.ice) return 'The water here is icy cold, under floating sea ice.';
  if (t.ice) return 'The water here is icy cold, under floating sea ice.';
  if (t.kelp) return 'We are in cool water, near a forest of kelp.';
  if (t.floodedForest) return 'We are in a flooded rainforest, where the river rises up between the trees.';
  if (t.river) return 'We are in a river. The water is cloudy with mud washed down from the land.';
  if (t.lakeBed) return 'We are on the bottom of a big lake.';
  return 'Let\'s look around.';
}

/** Up to five stops, chosen so the tour covers different roles. */
export function buildTour(region, targets, envTheme) {
  const live = targets.filter(t => t.members.some(m => m.holder.visible));
  const take = [], used = new Set();
  const add = f => { const t = live.find(t => !used.has(t.sp.key) && f(t.sp)); if (t) { used.add(t.sp.key); take.push(t); } };
  add(s => has(s, 'keystone', 'habitat', 'foundation', 'engineer', 'producer'));
  add(s => has(s, 'apex predator'));
  add(s => has(s, 'predator'));
  add(s => s.schooling);
  add(s => has(s, 'grazer', 'filter feeder', 'scavenger'));
  add(s => has(s, 'commercial catch') && s.status);
  while (take.length < 5) { const t = live.find(t => !used.has(t.sp.key) && t.members[0].kind !== 'scenery'); if (!t) break; used.add(t.sp.key); take.push(t); }
  const stops = [{ text: `Welcome to the ${region.name}: ${lc(region.desc)}. ${settingLine(envTheme)} Let's meet some of the animals that live here.` }];
  for (const t of take.slice(0, 5)) {
    const s = t.sp, look = (s.idFeatures || [])[0];
    const fishing = has(s, 'commercial catch') && s.status ? ` People fish for it. ${s.status}` : '';
    stops.push({ target: t, text: `This is the ${s.name}.${look ? ' Look for ' + lc(look).replace(/\.$/, '') + '.' : ''} ${roleLine(s)} ${s.fact || ''}${fishing}`.replace(/\s+/g, ' ').trim() });
  }
  stops.push({ text: 'That\'s the end of our dive. Can you find these animals again on your own? Open Missions to keep exploring, or take the quick quiz.' });
  return stops;
}

export class Tour {
  constructor({ el, focus, onEnd, onStop }) { this.el = el; this.focus = focus; this.onEnd = onEnd; this.onStop = onStop; this.sound = true; try { this.sound = localStorage.getItem('efishTourSound') !== '0'; } catch (_) {} }
  get active() { return !!this.stops; }
  start(stops) { this.stops = stops; this.i = 0; this.paused = false; this.el.classList.remove('hide'); this.show(); }
  stop(done) {
    clearTimeout(this.timer); try { speechSynthesis.cancel(); } catch (_) {}
    this.stops = null; this.el.classList.add('hide'); this.focus(null);
    if (done) this.onEnd && this.onEnd(); else this.onStop && this.onStop();
  }
  go(d) { const n = this.i + d; if (n < 0) return; if (n >= this.stops.length) return this.stop(true); this.i = n; this.show(); }
  show() {
    const st = this.stops[this.i]; clearTimeout(this.timer); try { speechSynthesis.cancel(); } catch (_) {}
    this.focus(st.target || null);
    this.el.innerHTML = `<div class="tcap">${esc(st.text)}</div>
      <div class="trow"><span class="mute">${this.i + 1} / ${this.stops.length}</span>
      <button data-a="prev" aria-label="Back" ${this.i ? '' : 'disabled'}>◀</button>
      <button data-a="pause">${this.paused ? 'Play' : 'Pause'}</button>
      <button data-a="next" class="primary">${this.i === this.stops.length - 1 ? 'Finish' : 'Next ▶'}</button>
      <button data-a="sound" aria-label="Sound">${this.sound ? 'Sound on' : 'Sound off'}</button>
      <button data-a="x" aria-label="End tour">✕</button></div>`;
    this.el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'prev') this.go(-1); if (a === 'next') this.go(1); if (a === 'x') this.stop(false);
      if (a === 'pause') { this.paused = !this.paused; if (this.paused) { clearTimeout(this.timer); try { speechSynthesis.cancel(); } catch (_) {} this.show(); } else this.go(1); }
      if (a === 'sound') { this.sound = !this.sound; try { localStorage.setItem('efishTourSound', this.sound ? '1' : '0'); } catch (_) {} this.show(); }
    });
    if (this.paused) return;
    const words = st.text.split(/\s+/).length, wait = Math.max(5000, words * 380 + 1500);
    let spoke = false;
    if (this.sound && 'speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(st.text); u.rate = 0.95; u.lang = 'en-US';
        const v = speechSynthesis.getVoices().find(v => /en[-_]/i.test(v.lang) && /natural|google|samantha|daniel/i.test(v.name)) || speechSynthesis.getVoices().find(v => /^en/i.test(v.lang));
        if (v) u.voice = v;
        u.onend = () => { if (this.stops && this.stops[this.i] === st && !this.paused) this.timer = setTimeout(() => this.go(1), 1400); };
        speechSynthesis.speak(u); spoke = true;
        this.timer = setTimeout(() => this.go(1), wait + 6000); // safety net if the voice never ends
      } catch (_) {}
    }
    if (!spoke) this.timer = setTimeout(() => this.go(1), wait);
  }
}
