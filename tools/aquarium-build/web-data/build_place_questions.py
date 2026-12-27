"""Adds local quiz questions for the 28 new places to data/bank.json (re-runnable: removes its own earlier output)."""
import json, random, sys
sys.path.insert(0, '/home/claude/webaq')
from place_facts import Q
from regions_new import NEW
SITE = '/home/claude/webaq/site'
B = json.load(open(f'{SITE}/data/bank.json'))
S = json.load(open(f'{SITE}/data/species.json'))
E = json.load(open(f'{SITE}/data/eco.json'))
BY = {s['key']: s for s in S}
PLACES = {p['key']: p for p in E['places']}
ABSTRACT = {'phyto', 'zoo', 'decomp', 'grass', 'seaice'}
PROD = {'phyto', 'kelp', 'seagrass', 'reefalgae', 'floodforest', 'waterweed', 'mangrove', 'grass'}
B = [q for q in B if not q.get('gen') == 'places2']
ids = {q['id'] for q in B}
out = []
def add(q):
    q['gen'] = 'places2'; assert q['id'] not in ids, q['id']; ids.add(q['id']); out.append(q)
def nm(k): return BY[k]['name'] if k in BY else {'phyto': 'Phytoplankton', 'zoo': 'Zooplankton', 'decomp': 'Decomposers', 'grass': 'Riverbank grass'}.get(k, k)

for r in NEW:
    k, name = r['key'], r['name']
    rnd = random.Random(k)
    members = [m for m in r['sp'].split() if m in BY]
    animals = [m for m in members if BY[m].get('group') not in ('plant', 'algae', 'plankton', 'coral', 'microbe') and m not in ABSTRACT]
    fresh = bool(r.get('fresh'))
    # animals that clearly do NOT live here: opposite water type, and not in this place
    place = name if name.startswith(('Chesapeake', 'Florida', 'Ningaloo', 'Fiji', 'Tasmania', 'Madagascar')) else 'the ' + name
    others = [s['key'] for s in S if s['key'] not in members and s.get('group') == 'fish'
              and (s.get('habitat') == ('marine' if fresh else 'freshwater'))]
    # 1. hand-written facts
    for i, (t, prompt, ans, fb, topic) in enumerate(Q[k]):
        base = dict(id=f'pl-{k}-{i}', prompt=prompt, feedback=fb, difficulty=1 if i < 3 else 2, topics=[topic], regions=[k])
        if t == 'T': add(dict(base, type='TrueFalse', answerBool=ans))
        else:
            opts = ans[:]; rnd.shuffle(opts); add(dict(base, type='MultipleChoice', options=opts, correctIndex=opts.index(ans[0])))
    # 2. who lives here (categorize)
    here = rnd.sample(animals, min(4, len(animals))); away = rnd.sample(others, 2)
    items = [nm(x) for x in here + away]; bucket = [0] * len(here) + [1, 1]
    z = list(zip(items, bucket)); rnd.shuffle(z)
    add(dict(id=f'pl-{k}-ca', type='Categorize', prompt=f'Which of these animals live in {place}?',
             buckets=[name, 'Somewhere else'], items=[a for a, b in z], itemBucket=[b for a, b in z],
             feedback=' and '.join(nm(x) for x in away) + (' live in salt water, not rivers and lakes.' if fresh else ' live in fresh water, not the sea.'),
             regions=[k], topics=['habitat'], difficulty=1))
    # 3. which one lives here (multiple choice) x2
    for j in range(2):
        right = rnd.choice(animals); wrong = rnd.sample(others, 3); opts = [nm(right)] + [nm(w) for w in wrong]; rnd.shuffle(opts)
        add(dict(id=f'pl-{k}-mc{j}', type='MultipleChoice', prompt=f'Which of these animals lives in {place}?',
                 options=opts, correctIndex=opts.index(nm(right)), feedback=f'{nm(right)} lives here. The others live in {"the sea" if fresh else "fresh water"}.',
                 regions=[k], topics=['habitat'], difficulty=1))
    # 4. match fish to ID clues (1 or 2 sets)
    fish = [m for m in members if BY[m].get('group') == 'fish' and BY[m].get('idFeatures')]
    rnd.shuffle(fish)
    for j in range(min(2, len(fish) // 4)):
        grp = fish[j * 4:j * 4 + 4]; clues = [BY[g]['idFeatures'][0] for g in grp]
        if len(set(clues)) < 4: continue
        add(dict(id=f'pl-{k}-ma{j}', type='Matching', prompt='Match each fish to the clue that identifies it.', left=[nm(g) for g in grp], right=clues,
                 feedback='Fins, markings and body shape tell species apart.', regions=[k], topics=['species'], difficulty=2))
    # 5. food: what does X eat here? and a food chain to put in order
    p = PLACES[k]; eats = {}
    for f, e in zip(p['eatFood'], p['eatEater']): eats.setdefault(e, []).append(f)
    eaters = [e for e in eats if e in BY and e not in ABSTRACT and any(f not in ABSTRACT for f in eats[e])]
    rnd.shuffle(eaters); made = 0
    for e in eaters:
        if made == 2: break
        food = [f for f in eats[e] if f not in ABSTRACT and f != e]
        notfood = [x for x in members if x not in eats[e] and x != e and x not in ABSTRACT and x not in PROD | {'coral', 'sponge'}
                   and BY.get(x, {}).get('lengthMeters', 0) > 2 * BY[e].get('lengthMeters', 1)]  # too big to be eaten
        if not food or len(notfood) < 3: continue
        right = rnd.choice(food); opts = [nm(right)] + [nm(x) for x in rnd.sample(notfood, 3)]; rnd.shuffle(opts)
        add(dict(id=f'pl-{k}-eat{made}', type='MultipleChoice', prompt=f'In the food web here, what does the {nm(e)} eat?', options=opts, correctIndex=opts.index(nm(right)),
                 feedback=f'The {nm(e)} eats {", ".join(nm(f) for f in food[:3])}. The others are much bigger than it.', regions=[k], topics=['foodweb'], difficulty=2))
        made += 1
    # food chain: producer -> a -> b (-> c)
    best = None
    for prod in [x for x in members if x in PROD or x == 'phyto']:
        for a in [e for e, fs in eats.items() if prod in fs and e in BY and e not in ABSTRACT]:
            for b in [e for e, fs in eats.items() if a in fs and e in BY and e != a]:
                chain = [prod, a, b]
                for c in [e for e, fs in eats.items() if b in fs and e in BY and e not in chain]:
                    chain = [prod, a, b, c]; break
                if not best or len(chain) > len(best): best = chain
    if best:
        add(dict(id=f'pl-{k}-or', type='Ordering', prompt=f'Put this food chain from {place} in order, starting with the producer.', order=[nm(x) for x in best],
                 feedback=' → '.join(nm(x) for x in best) + '. Energy moves from the producer up to the top predator.', regions=[k], topics=['foodweb'], difficulty=2))

B += out
json.dump(B, open(f'{SITE}/data/bank.json', 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
c = Counter(q['regions'][0] for q in out)
print(len(out), 'questions;', min(c.values()), '-', max(c.values()), 'per place')
for q in out:
    if q['regions'][0] in ('columbia', 'great-barrier-reef') and q['type'] in ('Ordering', 'MultipleChoice', 'Categorize') and q['id'].split('-')[-1][:2] in ('or', 'ea', 'ca', 'mc'):
        print(q['id'], q['prompt'], q.get('options') or q.get('order') or q.get('items'), q.get('correctIndex', ''))
