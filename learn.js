// E-Fish In Sea · Learning hub: pick a place and an age group, get every activity for it in one place:
// lesson plan, animals, worksheets, Virtual Aquarium, a food web infographic and a quiz.

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const BASE = new URL('./', location.href).href;
const SITE = (() => { try { const r = document.referrer && new URL(document.referrer); if (r && /squarespace|fishfriendlyfood/.test(r.host)) return r.origin; } catch (e) { } return 'https://www.fishfriendlyfood.com'; })();
const CONT = { na: 'North America', sa: 'South America', eu: 'Europe', af: 'Africa', as: 'Asia', oc: 'Oceania', oceans: 'Open ocean & poles' };
const AGES = {
  young: { label: 'Ages 6–9', sub: 'Grades 1–3 · look, name, draw', q: 5, diff: 1 },
  mid: { label: 'Ages 10–13', sub: 'Grades 4–8 · identify, explain', q: 8, diff: 2 },
  old: { label: 'Ages 14+', sub: 'High school · analyze, investigate', q: 10, diff: 3 },
};
const TABS = [['plan', 'Lesson plan'], ['animals', 'Animals'], ['ws', 'Worksheets'], ['aq', 'Virtual Aquarium'], ['fw', 'Food web'], ['quiz', 'Quiz']];
const PRODUCERS = new Set(['phyto', 'kelp', 'seagrass', 'reefalgae', 'floodforest', 'waterweed', 'grass', 'mangrove']);
const ABSTRACT = new Set(['seaice', 'grass', 'decomp']);

let P, ECO, SPEC, ICONS, BANK, byKey, byName;
const S = { key: null, age: null, tab: 'plan', filt: 'all' };

async function load() {
  const j = u => fetch(u).then(r => r.json());
  [P, ECO, SPEC, ICONS] = await Promise.all([j('data/hub-places.json'), j('data/eco.json'), j('data/species.json'), j('data/icons.json')]);
  byKey = Object.fromEntries(ECO.species.map(s => [s.key, s]));
  for (const s of SPEC) if (!byKey[s.key]) byKey[s.key] = s;
  byName = Object.fromEntries(Object.values(byKey).map(s => [String(s.name).toLowerCase(), s]));
}
const nm = k => byKey[k]?.name || ({ seaice: 'Sea ice', grass: 'Riverbank grass', decomp: 'Decomposers' })[k] || k;
function icon(k, size) {
  const s = byKey[k], I = ICONS, i = s?.file != null ? I.index[s.file] : I.index[k];
  if (i == null) return `<span class="ic ab" style="width:${size}px;height:${size}px">•</span>`;
  const sc = size / I.cell;
  return `<span class="ic" style="width:${size}px;height:${size}px;background-size:${I.cols * I.cell * sc}px ${I.rows * I.cell * sc}px;background-position:-${(i % I.cols) * I.cell * sc}px -${Math.floor(i / I.cols) * I.cell * sc}px"></span>`;
}

// ------------------------------------------------------------------ routing
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (P.find(p => p.key === h.get('place'))) S.key = h.get('place');
  if (AGES[h.get('age')]) S.age = h.get('age');
  if (TABS.some(t => t[0] === h.get('tab'))) S.tab = h.get('tab');
}
function writeHash() {
  const parts = []; if (S.key) parts.push('place=' + S.key); if (S.age) parts.push('age=' + S.age); if (S.key && S.age) parts.push('tab=' + S.tab);
  history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname);
  try { parent.postMessage({ efHub: { place: S.key, age: S.age, tab: S.tab } }, '*'); } catch (e) { }
}
function postHeight() { try { const w = document.querySelector('.wrap'); parent.postMessage({ efHubH: Math.ceil(w.getBoundingClientRect().height) + 4 }, '*'); } catch (e) { } }

// ------------------------------------------------------------------ step 1: place
function drawMap() {
  const inner = $('mapIn');
  inner.querySelectorAll('.pin').forEach(p => p.remove());
  for (const p of P) {
    const b = document.createElement('button');
    b.className = 'pin ' + (p.type === 'fw' ? 'fw' : 'sea') + (p.key === S.key ? ' cur' : '');
    const off = S.filt !== 'all' && S.filt !== p.type;
    if (off) b.classList.add('off');
    b.style.left = ((p.lon + 180) / 360 * 100) + '%'; b.style.top = ((1 - (p.lat + 70) / 150) * 100) + '%';
    b.title = p.name; b.setAttribute('aria-label', p.name); b.innerHTML = `<i></i><span>${esc(p.name)}</span>`;
    b.onclick = () => pickPlace(p.key);
    inner.appendChild(b);
  }
  const sel = $('placeSel');
  if (!sel.options.length) {
    const groups = {};
    for (const p of P) (groups[p.cont] = groups[p.cont] || []).push(p);
    sel.innerHTML = '<option value="">Choose from the list…</option>' + Object.keys(CONT).filter(c => groups[c]).map(c => `<optgroup label="${CONT[c]}">${groups[c].sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${p.key}">${esc(p.name)}</option>`).join('')}</optgroup>`).join('');
    sel.onchange = () => sel.value && pickPlace(sel.value);
  }
  sel.value = S.key || '';
  document.querySelectorAll('#filt button').forEach(b => b.classList.toggle('on', b.dataset.f === S.filt));
}
function pickPlace(k) { S.key = k; render(true); }
function pickAge(a) { S.age = a; render(true); }

// ------------------------------------------------------------------ kit
function render(scroll) {
  writeHash(); drawMap();
  const p = P.find(x => x.key === S.key);
  $('placeCard').innerHTML = p ? `<div class="ty ${p.type}">${p.type === 'fw' ? 'River or lake' : 'Sea or ocean'} · ${esc(CONT[p.cont] || '')}</div><h3>${esc(p.name)}</h3><p>${esc(p.blurb)}</p>
    <p class="mute small">${p.web} species in the food web · ${p.fi.length} in the Fish Index · ${p.pages}-page worksheet</p>` : `<div class="ty">Step 1</div><h3>Choose a place</h3><p class="mute">Tap a pin on the map or pick from the list. Blue = sea or ocean, green = river or lake.</p>`;
  document.querySelectorAll('#ages button').forEach(b => b.classList.toggle('on', b.dataset.a === S.age));
  const ready = p && S.age;
  $('kit').hidden = !ready; $('kitHint').hidden = !!ready;
  if (!ready) { $('kitHint').textContent = !p && !S.age ? 'Choose a place and an age group to see every activity for it.' : !p ? 'Now choose a place.' : 'Now choose an age group.'; postHeight(); return; }
  $('kitTitle').innerHTML = `${esc(p.name)} <span>· ${AGES[S.age].label}</span>`;
  $('kitTabs').innerHTML = TABS.map(([k, l]) => `<button data-t="${k}" class="${k === S.tab ? 'on' : ''}">${l}</button>`).join('');
  $('kitTabs').querySelectorAll('button').forEach(b => b.onclick = () => { S.tab = b.dataset.t; render(); });
  const body = $('kitBody');
  body.innerHTML = ({ plan: planTab, animals: animalsTab, ws: wsTab, aq: aqTab, fw: fwTab, quiz: quizTab })[S.tab](p);
  wire(p);
  if (scroll) $('kit').scrollIntoView({ behavior: 'smooth', block: 'start' });
  postHeight();
}
function tabLink(t, label) { return `<a href="#" class="go" data-t="${t}">${label}</a>`; }
function wire(p) {
  document.querySelectorAll('#kitBody .go').forEach(a => a.onclick = e => { e.preventDefault(); S.tab = a.dataset.t; if (a.dataset.fw) S.fwTab = a.dataset.fw; render(); $('kit').scrollIntoView({ block: 'start' }); });
  if (S.tab === 'ws') wireWs(p);
  if (S.tab === 'aq') wireAq(p);
  if (S.tab === 'fw') wireFw(p);
  if (S.tab === 'quiz') startQuiz(p);
  if (S.tab === 'animals') document.querySelectorAll('#kitBody [data-more]').forEach(b => b.onclick = () => { b.parentElement.querySelectorAll('.hide').forEach(x => x.classList.remove('hide')); b.remove(); postHeight(); });
  const pr = $('printPlan'); if (pr) pr.onclick = () => window.print();
}

// food web helpers for a place
function web(p) {
  const e = ECO.places.find(x => x.key === p.key); if (!e) return null;
  const food = {}, eaters = {};
  for (const n of e.nodes) { food[n] = []; eaters[n] = []; }
  e.eatFood.forEach((f, i) => { const t = e.eatEater[i]; if (food[t] && !food[t].includes(f)) { food[t].push(f); eaters[f]?.push(t); } });
  const isProd = n => PRODUCERS.has(n) || (!food[n].length && n !== 'seaice');
  const memo = {}, busy = new Set();
  const best = n => {
    if (memo[n]) return memo[n]; if (busy.has(n)) return []; busy.add(n);
    const r = eaters[n].filter(x => x !== n && !ABSTRACT.has(x)).reduce((b, x) => { const c = best(x); return c.length && !c.includes(n) && c.length + 1 > b.length ? [n, ...c] : b; }, [n]);
    busy.delete(n); return (memo[n] = r);
  };
  let chain = [];
  for (const n of e.nodes) if (isProd(n) && !ABSTRACT.has(n)) { const c = best(n); if (c.length > chain.length) chain = c; }
  const lv = {}; for (const n of e.nodes) lv[n] = 1; for (let it = 0; it < 30; it++) for (const n of e.nodes) if (food[n].length && !isProd(n)) lv[n] = 1 + food[n].reduce((a, x) => a + lv[x], 0) / food[n].length;
  const top = e.nodes.filter(n => lv[n] >= 3.6 && !ABSTRACT.has(n));
  const prod = e.nodes.filter(n => isProd(n) && !ABSTRACT.has(n));
  const hub = e.nodes.filter(n => !ABSTRACT.has(n)).sort((a, b) => (food[b].length + eaters[b].length) - (food[a].length + eaters[a].length))[0];
  return { e, food, eaters, chain, top, prod, hub, isProd, lv };
}

// ------------------------------------------------------------------ tabs
function planTab(p) {
  const w = web(p), a = S.age, ch = w?.chain || [], chainTxt = ch.map(nm).join(' → ');
  const short3 = ch.length >= 3 ? [ch[0], ch[Math.floor(ch.length / 2)], ch[ch.length - 1]].map(nm).join(' → ') : chainTxt;
  const animals = (w ? w.e.nodes.filter(n => !ABSTRACT.has(n) && !w.isProd(n)) : []).slice(0, 40);
  const pick3 = shuffle(animals).slice(0, 3).map(nm);
  const fishery = w?.e.fishery ? nm(w.e.fishery) : null;
  const ev = w?.e.eventTitle ? `${w.e.eventTitle}: ${w.e.eventText}` : '';
  const L = (min, title, html) => `<li><div class="t"><b>${title}</b><span>${min} min</span></div>${html}</li>`;
  let head, lessons;
  if (a === 'young') {
    head = { time: 'One lesson, about 45 minutes', goals: [`Name three animals that live in ${p.name}.`, 'Say what one animal eats, and what eats it.', 'Know that plants and algae (producers) make food from sunlight.'] };
    lessons = [['Lesson · Who lives here?', [
      L(5, 'Warm-up', `<p>Show ${esc(p.name)} on the map. Read: “${esc(p.blurb)}” Ask: is the water salty or fresh? Warm or cold?</p>`),
      L(12, 'Meet the animals', `<p>On the board, open the ${tabLink('aq', 'Virtual Aquarium')} and swim together. Children call out when they spot an animal. Find ${esc(pick3.join(', '))}. (On phones or tablets, use the ${tabLink('animals', 'animal cards')}.)</p>`),
      L(10, 'Who eats whom', `<p>Show the ${tabLink('fw', 'food web picture')} on the board. Pick an animal the class liked. Arrows coming in are its food; arrows going out point to what eats it. Act it out: one child is the food, one the eater.</p>`),
      L(13, 'Draw a food chain', `<p>Each child draws a chain of three in boxes with arrows: <b>${esc(short3)}</b>. The arrow points to the one that eats. Colour the producer green. (Worksheet page “Draw the food web” works for stronger readers.)</p>`),
      L(5, 'Quick quiz', `<p>Do the 5-question ${tabLink('quiz', 'quiz')} together on the board. Thumbs up / thumbs down for true or false.</p>`)]]];
  } else if (a === 'mid') {
    head = { time: 'Two lessons, 45–50 minutes each', goals: [`Identify species from ${p.name} using body features.`, 'Build food chains and read a food web: arrows show the flow of energy.', 'Explain how a change in the water (temperature or pollution) moves through the web.'] };
    lessons = [
      ['Lesson 1 · Identify the species', [
        L(5, 'Hook', `<p>Show ${esc(p.name)} on the map. Read the place description. Ask what kinds of animals students expect to find there.</p>`),
        L(15, 'ID cards', `<p>Hand out the ${tabLink('ws', 'worksheet')} (first page checklist and the ID cards). In pairs, pick 3 fish and write two features that tell each one apart.</p>`),
        L(15, 'Aquarium hunt', `<p>Open the ${tabLink('aq', 'Virtual Aquarium')}, dive into ${esc(p.name)} and tick each species on the checklist when you find it. Tap animals for their ID cards.</p>`),
        L(10, 'Which fish am I?', `<p>Finish the “Which fish am I?” worksheet page. Check answers as a class.</p>`)]],
      ['Lesson 2 · Food webs', [
        L(10, 'Read the food web', `<p>Show the ${tabLink('fw', 'food web infographic')}. Find the producers, then trace the longest chain: <b>${esc(chainTxt)}</b>. Each student writes one food chain of 4+ links.</p>`),
        L(10, 'Who eats whom', `<p>Each pair takes one animal from the infographic and reports what it eats, what eats it, and whether it is a producer, grazer or predator.</p>`),
        L(15, 'What would happen if…?', `<p>Using the infographic, pairs predict and trace with their finger: (1) the water gets 3 °C warmer and ${esc(nm(w?.hub || ch[1] || ch[0]))} declines; (2) fertilizer pollution makes the algae bloom. Write which species would go up or down and why, then share.</p>`),
        L(5, 'Draw the food web', `<p>Start the worksheet page “Draw the food web” (finish for homework).</p>`),
        L(8, 'Quiz', `<p>8-question ${tabLink('quiz', 'quiz')}, individually or in teams.</p>`)]]];
  } else {
    head = { time: 'Three lessons, 50 minutes each', goals: [`Identify key species of ${p.name} and how they are fished.`, 'Analyze trophic levels and energy transfer in a real food web.', 'Predict how a change to one species or to the water spreads through the web, and argue from evidence.'] };
    lessons = [
      ['Lesson 1 · Species and fisheries', [
        L(10, 'Place and context', `<p>Read the place description${ev ? ` and this real event: <i>${esc(ev)}</i>` : ''}. What pressures does this ecosystem face?</p>`),
        L(20, 'Identify and research', `<p>Worksheet ID cards plus the ${tabLink('animals', 'Fish Index')} entries. Each student researches one species: diet, habitat, fishing gear, stock status${fishery ? ` (start with ${esc(fishery)}, the main fishery here)` : ''}.</p>`),
        L(20, 'Aquarium survey', `<p>In the ${tabLink('aq', 'Virtual Aquarium')}, find every species on the checklist and note where in the water each lives (bottom, mid-water, surface).</p>`)]],
      ['Lesson 2 · Structure of the food web', [
        L(15, 'Trophic levels', `<p>Use the ${tabLink('fw', 'food web infographic')} (each species shows its trophic level). The longest chain is ${ch.length} links: ${esc(chainTxt)}. Use the 10% rule and the species-per-level chart to explain why there are only ${w ? w.top.length : 'a few'} top predators.</p>`),
        L(15, 'Key connections', `<p>From the infographic: ${w ? `${esc(nm(w.hub))} has the most links (${w.food[w.hub].length} food${w.food[w.hub].length === 1 ? '' : 's'}, ${w.eaters[w.hub].length} predator${w.eaters[w.hub].length === 1 ? '' : 's'}).` : ''} Describe each relationship (predation, grazing, filter feeding, competition) and identify keystone or foundation species.</p>`),
        L(20, 'Draw the food web', `<p>Complete the worksheet food web from memory, then check it against the diagram. Mark producers, consumers and decomposers.</p>`)]],
      ['Lesson 3 · Food web case study', [
        L(10, 'The question', `<p>Teams pick one change: ${w?.e.eventTitle ? `the real story “${esc(w.e.eventTitle)}”, ` : ''}${w?.e.fishery ? `heavy fishing of ${esc(nm(w.e.fishery))}, ` : ''}warmer water, or nutrient pollution. Write a hypothesis about one species two links away.</p>`),
        L(20, 'Trace and research', `<p>On a printed ${tabLink('fw', 'infographic')}, mark the direct effects in one colour and the knock-on effects in another. Back each step with a fact from the ${tabLink('animals', 'species cards')} or the Fish Index.</p>`),
        L(15, 'Claim, evidence, reasoning', `<p>Write a claim, the evidence, and the food-web reasoning (a direct effect, or a chain through predators and prey). Teams compare their predictions.</p>`),
        L(5, 'Quiz', `<p>10-question ${tabLink('quiz', 'quiz')} as an exit check.</p>`)]]];
  }
  const ngss = a === 'mid' ? 'NGSS MS-LS2-1, MS-LS2-2, MS-LS2-3, MS-LS2-4' : a === 'old' ? 'NGSS HS-LS2-2, HS-LS2-4, HS-LS2-6, HS-LS2-7' : 'NGSS K-LS1-1, 2-LS4-1, 3-LS4-3';
  return `<div class="plan">
    <div class="planhead"><div><h3>${esc(p.name)} · ${AGES[a].label}</h3><p class="mute">${head.time} · ${ngss}</p></div><button class="btn ghost sm noprint" id="printPlan">Print plan</button></div>
    <div class="two"><div><h4>Students will</h4><ul>${head.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul></div>
    <div><h4>You need</h4><ul><li>${tabLink('ws', 'Worksheet')} (${p.pages} pages, print or PDF)</li><li>${tabLink('aq', 'Virtual Aquarium')} on a computer or projector</li><li>${tabLink('fw', 'Food web')} infographic (print or project)</li><li>${tabLink('quiz', 'Quiz')} (${AGES[a].q} questions)</li></ul></div></div>
    ${lessons.map(([t, steps]) => `<h4>${t}</h4><ol class="steps">${steps.join('')}</ol>`).join('')}
    <h4>Extend</h4><p>${a === 'young' ? `Make a class mural of ${esc(p.name)} with every animal you found, and string yarn from each food to the animal that eats it.` : a === 'mid' ? `Compare ${esc(p.name)} with another place: pick one from the map above and look for an animal that fills the same role in its food web.` : `Find a recent news story or report about ${esc(p.name)}. Which species in the food web does it affect, and what would you expect to change next? Trace your prediction on the food web infographic.`}</p>
  </div>`;
}

function animalsTab(p) {
  const w = web(p), nodes = w ? w.e.nodes.filter(n => !ABSTRACT.has(n)) : [];
  const extra = p.species.filter(k => !nodes.includes(k));
  const list = nodes.concat(extra);
  const limit = S.age === 'young' ? 12 : 24;
  const card = (k, i) => { const s = byKey[k] || {}; return `<div class="an${i >= limit ? ' hide' : ''}">${icon(k, 52)}<div><b>${esc(nm(k))}</b>${s.latin && S.age !== 'young' ? `<i>${esc(s.latin)}</i>` : ''}${s.fact ? `<p>${esc(S.age === 'young' ? s.fact.split('. ')[0] + '.' : s.fact)}</p>` : ''}</div></div>`; };
  const fi = p.fi.length ? `<h4>In the Fish Index</h4><p class="mute small">Seafood guide pages: how each is caught, if it is sustainable, and recipes.</p><div class="chips">${p.fi.map(([id, n, r]) => `<a target="_top" href="${SITE}/index#${id}" class="r-${r}">${esc(n)}</a>`).join('')}</div><p class="mute small">Dot colour: green = good choice, gold = think twice, red = avoid (Fish Index rating).</p>` : '';
  return `<p class="mute">${list.length} animals and plants live in ${esc(p.name)} in this program.</p><div class="ans">${list.map(card).join('')}${list.length > limit ? `<button class="btn ghost sm more" data-more>Show all ${list.length}</button>` : ''}</div>${fi}`;
}

function wsTab(p) {
  const pages = Array.from({ length: p.pages }, (_, i) => `${BASE}worksheets/pages/ws-${p.key}-${String(i + 1).padStart(2, '0')}.jpg`);
  const tip = { young: 'For ages 6–9: use the checklist on page 1 (read it together), the ID cards to colour or point at, and the “Draw the food web” page with three animals.', mid: 'For ages 10–13: the whole pack is written for grades 4–9. Page 1 has the checklist and six activities; the ID cards, “Which fish am I?” and “Draw the food web” follow.', old: 'For ages 14+: use the ID cards for reference and the food web page as a starting point, then go further with the food web infographic and the Fish Index research in the lesson plan.' }[S.age];
  return `<div class="wshead"><p>${tip}</p><a class="btn" target="_blank" rel="noopener" href="${BASE}worksheets/Fish-ID-${p.key}.pdf">⬇ Download PDF</a></div>
    <div class="wsview"><img id="wsBig" src="${pages[0]}" alt="${esc(p.name)} worksheet page 1"><div class="wsnav"><button class="btn ghost sm" id="wsPrev">←</button><span id="wsN">Page 1 of ${p.pages}</span><button class="btn ghost sm" id="wsNext">→</button></div></div>
    <div class="strip">${pages.map((u, i) => `<img src="${u}" loading="lazy" data-i="${i}" alt="Page ${i + 1}">`).join('')}</div>
    <p class="mute small">Teacher materials: <a target="_top" href="${SITE}/s/E-Fish-In-Sea-Teacher-Guide.pdf">Teacher guide</a> · <a target="_top" href="${SITE}/s/E-Fish-In-Sea-Worksheets-Grades-4-9.pdf">Full worksheet pack, grades 4–9</a></p>`;
}
function wireWs(p) {
  let i = 0; const n = p.pages;
  const show = k => { i = (k + n) % n; $('wsBig').src = `${BASE}worksheets/pages/ws-${p.key}-${String(i + 1).padStart(2, '0')}.jpg`; $('wsN').textContent = `Page ${i + 1} of ${n}`; document.querySelectorAll('.strip img').forEach(im => im.classList.toggle('on', +im.dataset.i === i)); };
  $('wsPrev').onclick = () => show(i - 1); $('wsNext').onclick = () => show(i + 1);
  document.querySelectorAll('.strip img').forEach(im => im.onclick = () => show(+im.dataset.i));
  show(0); $('wsBig').onload = postHeight;
}

function aqTab(p) {
  const w = web(p), hunt = w ? shuffle(w.e.nodes.filter(n => !ABSTRACT.has(n) && !w.isProd(n))).slice(0, S.age === 'young' ? 3 : S.age === 'mid' ? 6 : 10) : [];
  return `<div class="aqgrid"><div class="aqf" id="aqf"><div class="aqs"><b>Virtual Aquarium 2.0</b><button class="btn" id="aqGo">▶ Start the aquarium</button><span>Then pick <b>${esc(p.name)}</b> on its map${p.cont && CONT[p.cont] ? ` (${esc(CONT[p.cont])})` : ''}.</span></div></div>
    <div><h4>${S.age === 'young' ? 'Can you find…' : 'Hunt list'}</h4><div class="hunt">${hunt.map(k => `<label>${icon(k, 34)}<input type="checkbox"><span>${esc(nm(k))}</span></label>`).join('')}</div>
    <p class="mute small">${S.age === 'young' ? 'Tap an animal in the aquarium to see its card.' : 'Tap animals for their ID cards. The aquarium also has a quiz and the Food Web Lab inside.'}</p>
    <h4>How to play</h4><p class="small">Computer: drag to look, W A S D to swim, Q / E to go down and up. About 45 MB the first time.<br>Phone or tablet: use the <a target="_blank" rel="noopener" href="${BASE}#${p.key}">classic version</a>, which opens straight into ${esc(p.name)}.</p>
    <p class="small"><a target="_blank" rel="noopener" href="${BASE}unity/">Open full screen ↗</a></p></div></div>`;
}
function wireAq(p) {
  $('aqGo').onclick = () => {
    const f = $('aqf'); f.innerHTML = '';
    const i = document.createElement('iframe'); i.src = BASE + 'unity/?place=' + encodeURIComponent(p.key); i.title = 'E-Fish In Sea Virtual Aquarium';
    i.allow = 'fullscreen; autoplay'; i.allowFullscreen = true; f.appendChild(i); setTimeout(() => { try { i.focus(); } catch (e) { } }, 500);
  };
}

// ------------------------------------------------------------------ food web infographic (age appropriate, no simulation)
const BANDS_AGE = {
  young: ['Top hunters', 'Hunters', 'Hunters', 'Plant & plankton eaters', 'Plants & algae'],  // rows 1 and 2 are merged for this age
  mid: ['Top predators', 'Hunters', 'Small hunters', 'Grazers & filter feeders', 'Producers'],
  old: ['Top predators · level 3.6+', 'Upper consumers · level 3–3.5', 'Secondary consumers · level 2.3–2.9', 'Primary consumers · level 2', 'Producers · level 1'],
};
const BAND_COL = ['#f6dcd5', '#f7e6cf', '#f3ecd2', '#e2eedb', '#d7ebe6'];
const bandIx = (lv, n) => ABSTRACT.has(n) ? 4 : lv < 1.5 ? 4 : lv < 2.3 ? 3 : lv < 3 ? 2 : lv < 3.6 ? 1 : 0;
function svgIc(k, r) {
  const s = byKey[k], I = ICONS, i = s?.file != null ? I.index[s.file] : I.index[k];
  if (i == null) return `<text text-anchor="middle" dy=".35em" font-size="${r}">${{ seaice: '❄', decomp: '♻', grass: '🌾' }[k] || '•'}</text>`;
  return `<svg x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" viewBox="${(i % I.cols) * I.cell} ${Math.floor(i / I.cols) * I.cell} ${I.cell} ${I.cell}"><image href="img/icons.webp" width="${I.cols * I.cell}" height="${I.rows * I.cell}"/></svg>`;
}
const shortName = (s, n) => { s = String(s).replace(/\s*\(.*\)/, ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// Which species to show: everything for 10+, a simple picture web for 6–9.
function igNodes(w) {
  const real = w.e.nodes.filter(n => !ABSTRACT.has(n));
  if (S.age !== 'young') return w.e.nodes.slice();
  const keep = new Set(w.chain.filter(n => !ABSTRACT.has(n)));
  const deg = n => w.food[n].length + w.eaters[n].length;
  for (const n of real.slice().sort((a, b) => deg(b) - deg(a))) { if (keep.size >= 10) break; keep.add(n); }
  // every animal kept should have at least one of its foods kept
  for (const n of [...keep]) if (!w.isProd(n) && !w.food[n].some(f => keep.has(f))) { const f = w.food[n].find(x => !ABSTRACT.has(x)); if (f) keep.add(f); }
  return real.filter(n => keep.has(n));
}
function drawInfographic(p) {
  const box = $('igWeb'); if (!box) return;
  const w = web(p), nodes = igNodes(w), set = new Set(nodes), young = S.age === 'young';
  const W = Math.max(320, box.clientWidth), small = W < 640;
  const rows = [[], [], [], [], []];
  for (const n of nodes) { let b = bandIx(w.lv[n], n); if (young && b === 2) b = 1; rows[b].push(n); }
  const cap = young ? (small ? 3 : 5) : small ? 5 : Math.max(6, Math.min(10, Math.floor(W / 105)));
  const r = young ? (small ? 30 : 38) : Math.max(small ? 15 : 18, Math.min(28, Math.floor(W / cap / 2.8)));
  const lineH = r * 2 + (young ? 46 : small ? 34 : 40), labelW = small ? 0 : 0;
  const pos = {}, bands = []; let y = 0;
  rows.forEach((row, bi) => {
    if (!row.length) return;
    row.sort((a, b) => w.lv[a] - w.lv[b] || nm(a).localeCompare(nm(b)));
    const lines = Math.ceil(row.length / cap), per = Math.ceil(row.length / lines), top = y;
    for (let L = 0; L < lines; L++) {
      const part = row.slice(L * per, (L + 1) * per), gap = (W - labelW) / part.length;
      part.forEach((n, j) => pos[n] = [labelW + gap * (j + 0.5), y + 26 + r + L * lineH]);
    }
    y += 26 + lines * lineH + 6;
    bands.push([bi, top, y]);
  });
  const H = y + 4;
  const links = [];
  for (const e of nodes) for (const f of w.food[e]) {
    if (!set.has(f) || f === e) continue;
    const [x1, y1] = pos[f], [x2, y2] = pos[e];
    const same = Math.abs(y1 - y2) < 4, mx = (x1 + x2) / 2, my = same ? y1 - r * 1.8 : (y1 + y2) / 2;
    const sy = same ? y1 - r * 0.9 : y1 - r * 0.95 * Math.sign(y1 - y2), ey = same ? y2 - r * 0.9 : y2 + r * 1.05 * Math.sign(y1 - y2);
    links.push(`<path d="M${x1},${sy} Q${mx},${my} ${x2},${ey}" class="igl" marker-end="url(#igA)"/>`);
  }
  const names = BANDS_AGE[S.age];
  const bandSvg = bands.map(([bi, t, b]) => `<rect x="0" y="${t}" width="${W}" height="${b - t - 2}" rx="10" fill="${BAND_COL[bi]}"/><text x="10" y="${t + 17}" class="igb">${names[bi]}</text>`).join('');
  const nodeSvg = nodes.map(n => { const [x, yy] = pos[n]; return `<g transform="translate(${x},${yy})"><circle r="${r + 2}" fill="#fff" stroke="#cfc6b2" stroke-width="1.5"/>${svgIc(n, r * 0.92)}<text y="${r + (young ? 18 : 14)}" text-anchor="middle" class="ign${young ? ' big' : ''}">${esc(shortName(nm(n), young ? 16 : small ? 11 : 16))}</text>${S.age === 'old' && !ABSTRACT.has(n) ? `<text x="${r * 0.8}" y="${-r * 0.75}" class="iglv">${w.lv[n].toFixed(1)}</text>` : ''}</g>`; }).join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Food web of ${esc(p.name)}"><defs><marker id="igA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${young ? 8 : 6}" markerHeight="${young ? 8 : 6}" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#5c7a80"/></marker></defs>${bandSvg}<g>${links.join('')}</g><g>${nodeSvg}</g></svg>`;
}
// ------------------------------------------------------------------ trophic cascades (built from the place's own web)
function cascadeSpecies(w) {
  const real = n => !ABSTRACT.has(n);
  const vert = n => ['fish', 'mammal', 'bird', 'reptile'].includes(byKey[n]?.group);
  const hunter = n => vert(n) || /squid|octopus/i.test(n);
  let best = null, bs = -1;
  // famous real cascades first, when the place has all three species
  const CLASSIC = [['seaotter', ['purpleurchin', 'greenurchin', 'medurchin'], 'kelp'], ['DuskyGrouper', ['medurchin'], 'seagrass'], ['BlacktipReefShark', ['greenturtle', 'dugong'], 'seagrass'], ['NassauGrouper', ['StoplightParrotfish'], 'reefalgae'], ['GreatWhiteShark', ['greenturtle', 'dugong'], 'seagrass']];
  const has = n => w.e.nodes.includes(n);
  for (const [t, hs, p] of CLASSIC) for (const h of hs) if (has(t) && has(h) && has(p) && w.food[h].includes(p)) { best = { t, h, p }; break; }
  if (!best) for (const h of w.e.nodes) {
    if (!real(h) || w.isProd(h)) continue;
    const plants = w.food[h].filter(f => real(f) && w.isProd(f));
    if (!plants.length) continue;
    const preds = w.eaters[h].filter(x => real(x) && x !== h);
    if (!preds.length) continue;
    const t = preds.slice().sort((a, b) => (vert(b) - vert(a)) || (w.lv[b] - w.lv[a]))[0];
    const sc = preds.length + w.lv[t] * 1.5 + (/zooplankton|krill|copepod/i.test(nm(h)) ? -4 : 2) + (/phytoplankton/i.test(nm(plants[0])) ? -1 : 0) + (vert(t) ? 4 : 0);
    if (sc > bs) { bs = sc; best = { t, h, p: plants[0] }; }
  }
  let meso = null;
  for (const a of w.top.filter(vert)) for (const m of w.food[a]) {
    if (!real(m) || m === a || !hunter(m) || w.lv[m] < 2.6) continue;
    const prey = w.food[m].filter(x => real(x) && !w.isProd(x) && x !== m && x !== a);
    if (prey.length) { meso = { a, m, x: prey[0] }; break; }
  }
  return { ...best, meso };
}
function cascadeHtml(w) {
  const c = cascadeSpecies(w); if (!c.t) return '';
  const a = S.age;
  const step = (k, dir, txt, sz) => `<div class="cs"><span class="cb ${dir}">${dir === 'up' ? '▲' : '▼'}</span>${k ? icon(k, sz) : '<span class="ic ab big">🧪</span>'}<b>${txt}</b></div>`;
  const row = (title, sub, steps) => `<div class="csrow"><h5>${title}</h5>${sub ? `<p class="mute small">${sub}</p>` : ''}<div class="csline">${steps.join('<span class="csar">→</span>')}</div></div>`;
  const T = nm(c.t), H = nm(c.h), P = nm(c.p);
  if (a === 'young') {
    return `<div class="igcas"><h4>The domino effect</h4><p>Change one animal and the others change too, like dominoes falling.</p>
      ${row((byKey[c.t]?.group === 'fish' ? 'If people caught lots of ' : 'If there were fewer ') + T + '…', '', [step(c.t, 'down', 'Fewer ' + T, 54), step(c.h, 'up', 'More ' + H + ' (fewer hunters eat them)', 54), step(c.p, 'down', 'Less ' + P + ' (more is eaten)', 54)])}
      <p class="mute small">Talk about it: what would happen if there were MORE ${esc(T)}?</p></div>`;
  }
  const cause = byKey[c.t]?.group === 'fish' || /squid|octopus|crab|lobster|shrimp/i.test(c.t) ? 'are overfished' : 'are hunted or lose their habitat';
  const top = row('Top-down: starts at the top', `For example, ${esc(T)} ${cause}.`, [step(c.t, 'down', 'Fewer ' + T, 46), step(c.h, 'up', 'More ' + H + ': less is eaten', 46), step(c.p, 'down', 'Less ' + P + ': more is eaten', 46)]);
  const bottom = row('Bottom-up: starts at the bottom', 'For example, fertilizer washes into the water.', [step(null, 'up', 'More nutrients', 46), step(c.p, 'up', 'More ' + P, 46), step(c.h, 'up', 'More ' + H, 46), step(c.t, 'up', 'More ' + T, 46)]);
  if (a === 'mid') {
    return `<div class="igcas"><h4>Trophic cascades</h4><p>A <b>trophic cascade</b> is a chain reaction: a change at one level of the food web ripples through at least three levels.</p>${top}${bottom}
      <p class="mute small">Real example: sea otters eat sea urchins, and urchins eat kelp. Where otters disappeared, urchins boomed and stripped kelp forests bare.</p></div>`;
  }
  const meso = c.meso ? row('Mesopredator release', `The top predator ${esc(nm(c.meso.a))} is removed.`, [step(c.meso.a, 'down', 'Fewer ' + nm(c.meso.a), 46), step(c.meso.m, 'up', 'More ' + nm(c.meso.m) + ' (mid-level predator)', 46), step(c.meso.x, 'down', 'Fewer ' + nm(c.meso.x), 46)]) : '';
  return `<div class="igcas"><h4>Trophic cascades</h4><p>A trophic cascade is a chain reaction that spans at least three trophic levels. Predators drive it two ways: by <b>eating</b> prey (fewer grazers, so producers recover) and through <b>fear</b> (prey avoid risky places and spend less time feeding).</p>${top}${bottom}${meso}
    <div class="csx"><b>Classic examples.</b> Ecologist Robert Paine coined the term in 1980 after intertidal experiments. <i>Kelp forests:</i> sea otters keep urchins in check, so kelp survives. <i>North Atlantic:</i> after cod were overfished, small fish and shrimp boomed, which shifted zooplankton and phytoplankton. <i>Lakes:</i> adding predatory fish cuts the fish that eat zooplankton, so zooplankton eat more algae and the water clears. Plant defenses, omnivores and food from outside the system can make a cascade stronger or weaker.</div></div>`;
}

function fwTab(p) {
  const w = web(p), a = S.age; if (!w) return '<p class="mute">No food web for this place yet.</p>';
  const strip = (arr, size) => `<div class="igchain">${arr.map((n, i) => `${i ? '<span class="ar">→</span>' : ''}<span class="it">${icon(n, size)}<b>${esc(shortName(nm(n), 18))}</b></span>`).join('')}</div>`;
  const chain = w.chain.filter(n => !ABSTRACT.has(n));
  const yChain = chain.length > 4 ? [chain[0], chain[1], chain[Math.floor(chain.length * 0.66)], chain[chain.length - 1]].filter((x, i, s) => s.indexOf(x) === i) : chain;
  const facts = [];
  if (a === 'young') {
    facts.push(['☀ It starts with the sun', `<p>Plants and algae use sunlight to grow. Then animals eat them, and bigger animals eat those animals.</p>${strip(w.prod.slice(0, 3), 40).replace(/<span class="ar">→<\/span>/g, '')}`]);
    facts.push(['A food chain', `<p>Follow the arrows: each one points to the animal that eats.</p>${strip(yChain, 46)}`]);
    facts.push(['Top hunters', `<p>Nothing here eats them.</p>${strip(w.top.slice(0, 3), 40).replace(/<span class="ar">→<\/span>/g, '')}`]);
  } else {
    const levels = [0, 1, 2, 3, 4].map(b => w.e.nodes.filter(n => !ABSTRACT.has(n) && bandIx(w.lv[n], n) === b).length);
    const hub = w.hub, depend = w.eaters[hub].filter(x => !ABSTRACT.has(x));
    facts.push(['Where the energy starts', `<p>${a === 'mid' ? 'Producers make food from sunlight. Every other species here depends on them.' : 'Primary production by these producers powers the whole web; consumers get only the energy passed up to them.'}</p>${strip(w.prod, 34).replace(/<span class="ar">→<\/span>/g, '')}`]);
    facts.push([`Longest food chain · ${chain.length} links`, strip(chain, 34)]);
    facts.push(['Most connected', `<div class="igone">${icon(hub, 48)}<p><b>${esc(nm(hub))}</b> eats ${w.food[hub].length} kind${w.food[hub].length === 1 ? '' : 's'} of food and is eaten by ${depend.length}${depend.length ? ': ' + esc(depend.slice(0, 6).map(nm).join(', ')) + (depend.length > 6 ? '…' : '') : ''}. ${a === 'mid' ? 'If it disappeared, all of those would lose a food.' : 'A drop in this species would spread to more of the web than any other.'}</p></div>`]);
    facts.push([a === 'mid' ? 'Top predators' : `Top predators · ${w.top.length}`, `${strip(w.top.slice(0, 8), 34).replace(/<span class="ar">→<\/span>/g, '')}${a === 'old' ? '<p class="mute small">Only about 10% of the energy at each level reaches the next, so there is room for only a few top predators.</p>' : ''}`]);
    if (a === 'old') {
      const mx = Math.max(...levels), lab = BANDS_AGE.old;
      facts.push(['Number of species at each level', `<div class="igpyr">${[4, 3, 2, 1, 0].map(b => `<div><span>${lab[b].split(' · ')[0]}</span><i style="width:${Math.max(6, levels[b] / mx * 100)}%"></i><b>${levels[b]}</b></div>`).join('')}</div><p class="mute small">This counts kinds of species, not how much of each. By weight there is always far more at the bottom than the top.</p>`]);
      if (w.e.eventTitle) facts.push([`Real story · ${esc(w.e.eventTitle)}`, `<p>${esc(w.e.eventText || '')}</p>`]);
      if (w.e.fishery) facts.push(['Main fishery', `<div class="igone">${icon(w.e.fishery, 48)}<p><b>${esc(nm(w.e.fishery))}</b>${byKey[w.e.fishery]?.gear ? ' · caught with ' + esc(byKey[w.e.fishery].gear) : ''}. Follow its arrows: which species eat it, and which does it eat?</p></div>`]);
    } else if (w.e.eventTitle) facts.push([`Did you know? ${esc(w.e.eventTitle)}`, `<p>${esc(w.e.eventText || '')}</p>`]);
  }
  const intro = { young: 'Who eats whom here? The arrows point from the food to the animal that eats it.', mid: 'Arrows point from food to the animal that eats it: the way energy flows. Species are sorted by level, from producers at the bottom to top predators.', old: 'Arrows show energy flow (prey → predator). Numbers are each species’ trophic level; bands group them from producers to top predators.' }[a];
  const shown = a === 'young' ? ` Showing ${igNodes(w).length} of the ${w.e.nodes.filter(n => !ABSTRACT.has(n)).length} species, the simplest web for this age.` : '';
  return `<div class="ig"><div class="ighead"><div><div class="ey">Food web · ${AGES[a].label}</div><h3>${esc(p.name)}</h3><p class="mute">${intro}${shown}</p></div><button class="btn ghost sm noprint" id="igPrint">Print</button></div>
    <div id="igWeb"></div><div class="igfacts">${facts.map(([t, h]) => `<div class="igf"><h4>${t}</h4>${h}</div>`).join('')}</div>${cascadeHtml(w)}
    <p class="mute small noprint">Use it with the worksheet page “Draw the food web”.</p></div>`;
}
let igRT;
function wireFw(p) {
  drawInfographic(p);
  $('igPrint').onclick = () => window.print();
  window.onresize = () => { clearTimeout(igRT); igRT = setTimeout(() => { if (S.tab === 'fw') drawInfographic(p); postHeight(); }, 150); };
}

// ------------------------------------------------------------------ quiz
let Q = null;
function quizTab() { return '<p class="mute">Loading the quiz…</p>'; }
async function startQuiz(p) {
  if (!BANK) BANK = await fetch('data/bank.json').then(r => r.json());
  const age = AGES[S.age], w = web(p);
  const names = new Set([...(w ? w.e.nodes : []), ...p.species].map(k => String(nm(k)).toLowerCase()));
  const ok = q => (q.type === 'MultipleChoice' || q.type === 'TrueFalse') && q.difficulty <= age.diff && !(q.prompt === 'Identify the species.' && !byName[String(q.species || '').toLowerCase()]);
  let pool = BANK.filter(q => ok(q) && (q.regions || []).includes(p.key));
  const more = BANK.filter(q => ok(q) && !pool.includes(q) && q.species && names.has(String(q.species).toLowerCase()));
  pool = shuffle(pool).concat(shuffle(more));
  const gen = w ? webQuestions(p, w) : [];
  const n = age.q, nWeb = Math.min(gen.length, Math.round(n * 0.4));
  const qs = shuffle(shuffle(gen).slice(0, nWeb).concat(pool.slice(0, n - nWeb))).slice(0, n);
  Q = { qs, i: 0, score: 0, p };
  drawQ();
}
function webQuestions(p, w) {
  const out = [], all = w.e.nodes.filter(n => !ABSTRACT.has(n));
  for (const n of all) {
    if (!w.food[n].length || w.isProd(n)) continue;
    const right = w.food[n][Math.random() * w.food[n].length | 0];
    const wrong = shuffle(all.filter(x => x !== n && !w.food[n].includes(x) && !w.eaters[x].includes(n))).slice(0, 3);
    if (wrong.length < 2) continue;
    const opts = shuffle([right, ...wrong]);
    out.push({ type: 'MultipleChoice', species: nm(n), prompt: `In ${p.name}, what does the ${nm(n)} eat?`, options: opts.map(nm), correctIndex: opts.indexOf(right), feedback: `${nm(n)} eats ${w.food[n].map(nm).join(', ')}.`, icon: n });
  }
  for (const n of all) {
    if (!w.eaters[n].length) continue;
    const e = w.eaters[n][0];
    out.push({ type: 'TrueFalse', prompt: `True or false: ${nm(e)} eats ${nm(n)}.`, answerBool: true, feedback: `True: ${nm(e)} eats ${nm(n)}.`, icon: n });
  }
  if (w.prod.length) out.push({ type: 'MultipleChoice', prompt: `Which of these is a producer in ${p.name}? It makes food from sunlight.`, options: shuffle([w.prod[0], ...shuffle(all.filter(x => !w.isProd(x))).slice(0, 3)]).map(nm), get correctIndex() { return this.options.indexOf(nm(w.prod[0])); }, feedback: `${nm(w.prod[0])} is a producer: it makes food from sunlight, and everything else in the web depends on producers.` });
  return out.map(q => ({ ...q, correctIndex: q.correctIndex }));
}
function drawQ() {
  const el = $('kitBody'); if (!Q || S.tab !== 'quiz') return;
  if (Q.i >= Q.qs.length) {
    el.innerHTML = `<div class="qz done"><h3>${Q.score} / ${Q.qs.length}</h3><p>${Q.score === Q.qs.length ? 'Perfect score!' : Q.score >= Q.qs.length * 0.7 ? 'Great work.' : 'Good try: check the food web and animal cards, then try again.'}</p><button class="btn" id="qAgain">New quiz</button></div>`;
    $('qAgain').onclick = () => startQuiz(Q.p); postHeight(); return;
  }
  const q = Q.qs[Q.i];
  const sp = q.icon || (byName[String(q.species || '').toLowerCase()]?.key);
  const opts = q.type === 'TrueFalse' ? ['True', 'False'] : q.options;
  el.innerHTML = `<div class="qz"><div class="qn">Question ${Q.i + 1} of ${Q.qs.length} · Score ${Q.score}</div>
    <div class="qq">${sp && (q.prompt === 'Identify the species.' || S.age === 'young') ? icon(sp, 92) : ''}<h3>${esc(q.prompt)}</h3></div>
    <div class="qo">${opts.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="qf" id="qf"></div></div>`;
  el.querySelectorAll('.qo button').forEach(b => b.onclick = () => {
    const i = +b.dataset.i, right = q.type === 'TrueFalse' ? (q.answerBool ? 0 : 1) : q.correctIndex;
    el.querySelectorAll('.qo button').forEach((x, k) => { x.disabled = true; if (k === right) x.classList.add('ok'); else if (k === i) x.classList.add('no'); });
    if (i === right) Q.score++;
    $('qf').innerHTML = `<p><b>${i === right ? 'Correct!' : 'Not quite.'}</b> ${esc(q.feedback || '')}</p><button class="btn" id="qNext">${Q.i + 1 < Q.qs.length ? 'Next' : 'See score'}</button>`;
    $('qNext').onclick = () => { Q.i++; drawQ(); }; postHeight();
  });
  postHeight();
}

// ------------------------------------------------------------------ boot
async function main() {
  const ask = location.hash;   // before render() rewrites it
  await load(); readHash();
  document.querySelectorAll('#filt button').forEach(b => b.onclick = () => { S.filt = b.dataset.f; drawMap(); });
  $('ages').innerHTML = Object.entries(AGES).map(([k, v]) => `<button data-a="${k}"><b>${v.label}</b><span>${v.sub}</span></button>`).join('');
  $('ages').querySelectorAll('button').forEach(b => b.onclick = () => pickAge(b.dataset.a));
  $('change').onclick = () => $('pickers').scrollIntoView({ behavior: 'smooth' });
  render();
  if (window.ResizeObserver) new ResizeObserver(postHeight).observe(document.body);
  window.addEventListener('load', postHeight);
  document.body.classList.add('ready');
  // opened by a link that asks for one tab (#place=…&age=…&tab=ws): tell the page around the hub where that tab starts, so it can scroll there
  if (/[#&]tab=/.test(ask) && !$('kit').hidden && parent !== window) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => {
    postHeight(); try { parent.postMessage({ efHubGo: Math.round($('kit').getBoundingClientRect().top + scrollY) }, '*'); } catch (e) { }
  }, 200));
}
window.__hub = { S, render, pickPlace, pickAge };
main();
