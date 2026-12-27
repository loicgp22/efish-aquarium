"""Adds the new places from regions_new.py to the web app data:
data/species.json (regions), data/eco.json (food webs), regions.js (map pins, themes, parents),
and an ecosystems-format JSON for the worksheet generator."""
import json, sys, copy
sys.path.insert(0, '/home/claude/webaq')
from regions_new import NEW, REMOVE
SITE = '/home/claude/webaq/site'
S = json.load(open(f'{SITE}/data/species.json'))
E = json.load(open(f'{SITE}/data/eco.json'))
BY = {s['key']: s for s in S}
ECOSP = {s['key']: s for s in E['species']}
PROD = {'phyto', 'kelp', 'seagrass', 'reefalgae', 'floodforest', 'waterweed', 'mangrove', 'grass', 'seaice'}
ABSTRACT = {'phyto', 'zoo', 'decomp', 'grass', 'seaice'}

# remove the out-of-range species from existing places
for rk, keys in REMOVE.items():
    for k in keys:
        if rk in BY[k]['regions']: BY[k]['regions'].remove(rk)
    p = next(p for p in E['places'] if p['key'] == rk)
    for k in keys:
        if k in p['nodes']: p['nodes'].remove(k)
        keep = [(f, e) for f, e in zip(p['eatFood'], p['eatEater']) if f != k and e != k]
        p['eatFood'], p['eatEater'] = [f for f, e in keep], [e for f, e in keep]
        hs = [(a, b) for a, b in zip(p['homeSpecies'], p['homeHabitat']) if a != k and b != k]
        p['homeSpecies'], p['homeHabitat'] = [a for a, b in hs], [b for a, b in hs]
        p['fisheries'] = [f for f in p['fisheries'] if f != k]

# remove any earlier run of the new places (so this script can be re-run)
newkeys = {r['key'] for r in NEW}
E['places'] = [p for p in E['places'] if p['key'] not in newkeys]
for s in S: s['regions'] = [r for r in s['regions'] if r not in newkeys]

# global diet: every food->eater link used in any existing place
DIET = {}
for p in E['places']:
    for f, e in zip(p['eatFood'], p['eatEater']): DIET.setdefault(e, set()).add(f)

HOME = {'Clownfish': 'anemone', 'BlueTang': 'coral', 'MoorishIdol': 'coral', 'EmperorAngelfish': 'coral', 'QueenAngelfish': 'coral',
        'StoplightParrotfish': 'coral', 'NassauGrouper': 'coral', 'HumpheadWrasse': 'coral', 'MandarinFish': 'coral', 'PicassoTriggerfish': 'coral',
        'Garibaldi': 'kelp', 'CopperRockfish': 'kelp', 'AtlanticCod': 'kelp', 'AtlanticWolffish': 'kelp', 'Tambaqui': 'floodforest',
        'RedtailCatfish': 'floodforest', 'GiantTigerPrawn': 'mangrove', 'Tarpon': 'mangrove', 'Hilsa': 'mangrove', 'NileTilapia': 'waterweed',
        'NorthernPike': 'waterweed', 'EuropeanPerch': 'waterweed', 'BlueCrab': 'seagrass', 'Salema': 'seagrass', 'RedMullet': 'seagrass',
        'manatee': 'seagrass', 'dugong': 'seagrass', 'greenturtle': 'seagrass', 'CaribbeanSpinyLobster': 'coral', 'Coelacanth': 'coral'}

# ---- rule-based diets, used together with the links from the hand-made webs
CRUST = {'krill', 'WhitelegShrimp', 'GiantTigerPrawn', 'NorthernShrimp', 'AmericanLobster', 'CaribbeanSpinyLobster', 'NorwayLobster', 'SnowCrab', 'RedKingCrab',
         'DungenessCrab', 'BlueCrab', 'RedSwampCrayfish', 'GiantFreshwaterPrawn', 'crayfish', 'horseshoe'}
MOLL = {'oyster', 'fwmussel', 'zebramussel', 'giantclam', 'SeaScallop', 'GreatScallop'}
URCH = {'purpleurchin', 'greenurchin', 'diadema', 'medurchin'}
SEAL = {'ringedseal', 'leopardseal', 'monkseal', 'nerpa', 'sealion', 'furseal'}
def L(k): return BY.get(k, {}).get('lengthMeters') or 0.3
def isfish(k): return BY.get(k, {}).get('group') == 'fish'
def forage(k): return isfish(k) and L(k) <= 0.5 and bool(BY.get(k, {}).get('schooling'))
SMALLCRUST = {'krill', 'NorthernShrimp', 'WhitelegShrimp', 'GiantTigerPrawn', 'GiantFreshwaterPrawn', 'NorwayLobster', 'RedSwampCrayfish', 'crayfish', 'BlueCrab', 'SnowCrab', 'DungenessCrab'}
PELAGIC = {'AtlanticBluefinTuna', 'YellowfinTuna', 'BigeyeTuna', 'Albacore', 'SkipjackTuna', 'Swordfish', 'Sailfish', 'MahiMahi', 'BlueShark', 'AtlanticMackerel',
           'ChubMackerel', 'IndianMackerel', 'NarrowBarredSpanishMackerel', 'Bluefish', 'Snoek', 'ChileanJackMackerel', 'LargeheadHairtail'}
BIGCRUST_EATERS = {'AtlanticCod', 'AtlanticWolffish', 'octopus', 'seaotter', 'loggerhead', 'PicassoTriggerfish', 'NassauGrouper', 'DuskyGrouper', 'Monkfish', 'AtlanticHalibut'}
RULE = {
 'zoo': ['phyto'], 'krill': ['phyto'], 'coral': ['zoo', 'phyto'], 'anemone': ['zoo'], 'sponge': ['phyto', 'zoo'], 'baikalsponge': ['phyto'],
 'oyster': ['phyto'], 'fwmussel': ['phyto'], 'zebramussel': ['phyto'], 'giantclam': ['phyto'], 'SeaScallop': ['phyto'], 'GreatScallop': ['phyto'],
 'moonjelly': ['zoo'], 'cots': ['coral'], 'diadema': ['reefalgae', 'seagrass'], 'purpleurchin': ['kelp'], 'greenurchin': ['kelp', 'seagrass'], 'medurchin': ['seagrass', 'reefalgae'],
 'greenturtle': ['seagrass', 'reefalgae'], 'hawksbill': ['sponge', 'coral'], 'leatherback': ['moonjelly'], 'loggerhead': ['@crust', '@moll', '@urch', 'moonjelly'],
 'dugong': ['seagrass'], 'manatee': ['seagrass', 'waterweed'], 'hippo': ['grass'], 'beaver': ['waterweed'],
 'WhaleShark': ['zoo', 'krill'], 'BaskingShark': ['zoo'], 'ReefMantaRay': ['zoo', 'krill'], 'humpback': ['krill', 'zoo', '@forage'],
 'squid': ['@forage', 'zoo', '@crust'], 'octopus': ['@crust', '@moll', '@smallfish'], 'seaotter': ['@urch', '@crust', '@moll'],
 'orca': ['@seal', '@bigfish', 'squid'], 'StoplightParrotfish': ['reefalgae', 'coral'], 'BlueTang': ['reefalgae'], 'MoorishIdol': ['sponge', 'reefalgae'],
 'QueenAngelfish': ['sponge', 'reefalgae'], 'EmperorAngelfish': ['sponge', 'reefalgae'], 'MaskedButterflyfish': ['coral'], 'PicassoTriggerfish': ['@urch', '@crust', '@moll', 'reefalgae'],
 'Clownfish': ['zoo', 'reefalgae'], 'MandarinFish': ['zoo'], 'Garibaldi': ['sponge', 'zoo'], 'Salema': ['seagrass', 'reefalgae'],
 'SouthernStingray': ['@crust', '@moll'], 'BluespottedRibbontailRay': ['@crust', '@moll'], 'OcellateRiverStingray': ['@crust', '@smallfish'],
 'GiantFreshwaterStingray': ['@crust', '@smallfish'], 'Tambaqui': ['floodforest', 'zoo'], 'GrassCarp': ['waterweed'], 'SilverCarp': ['phyto'],
 'CommonCarp': ['zoo', 'decomp', '@moll', 'waterweed'], 'NileTilapia': ['phyto', 'waterweed'], 'Milkfish': ['phyto', 'reefalgae'], 'Dagaa': ['zoo'],
 'ElephantnoseFish': ['zoo'], 'NeonTetra': ['zoo'], 'Paddlefish': ['zoo'], 'AtlanticMenhaden': ['phyto', 'zoo'],
 'AmericanLobster': ['@moll', '@urch', '@crust'], 'CaribbeanSpinyLobster': ['@moll', '@urch'], 'NorwayLobster': ['decomp', 'zoo'], 'BlueCrab': ['@moll', 'decomp', 'seagrass'],
 'RedKingCrab': ['@moll', '@urch'], 'SnowCrab': ['@moll', 'decomp'], 'DungenessCrab': ['@moll', 'decomp'], 'NorthernShrimp': ['zoo', 'decomp'],
 'WhitelegShrimp': ['zoo', 'decomp'], 'GiantTigerPrawn': ['zoo', 'decomp'], 'GiantFreshwaterPrawn': ['decomp', 'zoo'], 'RedSwampCrayfish': ['decomp', 'waterweed'],
 'horseshoe': ['@moll', 'decomp'], 'Haddock': ['@crust', '@moll', '@urch', 'zoo'], 'WinterFlounder': ['@crust', 'zoo'], 'EuropeanPlaice': ['@moll', '@crust'],
 'CommonSole': ['@crust', 'zoo'], 'RedMullet': ['@crust', 'zoo'], 'AtlanticWolffish': ['@urch', '@crust', '@moll'], 'LakeSturgeon': ['@crust', '@moll', 'zoo'],
 'BelugaSturgeon': ['@smallfish', '@crust'], 'ChannelCatfish': ['@crust', '@smallfish', 'decomp'], 'ElectricCatfish': ['@smallfish'], 'MarbledLungfish': ['@moll', '@crust', '@smallfish'],
 'RoundGoby': ['@moll', 'zoo'], 'GiltheadBream': ['@moll', '@crust'], 'JohnDory': ['@smallfish'], 'OrnateWrasse': ['@crust', 'zoo'], 'Haddock2': [],
 'hawksbill2': [],
}
def rule_diet(e, keys):
    if e in RULE: toks = RULE[e]
    elif BY.get(e, {}).get('group') in ('bird',) or e in SEAL or e in ('giantotter', 'boto', 'irrawaddy', 'alligator', 'caiman', 'nilecroc', 'siamesecroc', 'polarbear', 'brownbear', 'platypus'):
        toks = ['@forage', '@smallfish', '@midfish'] + (['@seal'] if e == 'polarbear' else [])
    elif isfish(e) and e in PELAGIC: toks = ['@forage', 'squid', '@smallpelagic', 'zoo'] if L(e) >= 0.5 else ['zoo', 'krill']
    elif isfish(e): toks = ['@forage', '@smallfish', 'squid', '@crust'] if L(e) >= 0.5 else ['zoo', 'krill']
    else: toks = ['zoo']
    out = []
    for t in toks:
        if t[0] != '@':
            if t in keys: out.append(t)
            continue
        cand = {'@crust': CRUST if e in BIGCRUST_EATERS else SMALLCRUST, '@moll': MOLL, '@urch': URCH, '@seal': SEAL}.get(t)
        if cand is not None: out += [k for k in keys if k in cand and k != e]
        elif t == '@smallpelagic': out += [k for k in keys if k in PELAGIC and k != e and L(k) <= 0.5 * L(e)]
        elif t == '@forage': out += [k for k in keys if forage(k) and k != e and L(k) < 0.6 * L(e)]
        elif t == '@smallfish': out += [k for k in keys if isfish(k) and k != e and L(k) <= 0.6 * L(e) and L(k) <= 0.6]
        elif t == '@midfish': out += [k for k in keys if isfish(k) and k != e and L(k) <= 0.5 * L(e)]
        elif t == '@bigfish': out += [k for k in keys if isfish(k) and 0.5 <= L(k) <= 3 and k not in ('WhaleShark', 'BaskingShark')]
    seen = []
    for k in out:
        if k not in seen: seen.append(k)
    return seen

problems = []
for r in NEW:
    keys = r['sp'].split() + (['grass'] if 'hippo' in r['sp'].split() else [])
    miss = [k for k in keys if k not in BY and k not in ABSTRACT]
    if miss: raise SystemExit(f"{r['key']}: unknown species {miss}")
    if len(set(keys)) != len(keys): problems.append(f"{r['key']}: duplicate species")
    fresh = bool(r.get('fresh'))
    for k in keys:
        if k not in BY: continue
        s = BY[k]
        hab = s.get('habitat', 'both')
        if fresh and hab == 'marine': problems.append(f"{r['key']}: marine species {k} in a freshwater place")
        if not fresh and hab == 'freshwater' and k not in ('waterweed',): problems.append(f"{r['key']}: freshwater species {k} in a sea (ok if brackish)")
        s['regions'].append(r['key'])
    members = set(keys)
    eats = []
    for e in keys:
        if e in PROD or e in ('decomp',): continue
        if e in r.get('eats', {}): food = [f for f in r['eats'][e] if f in members]
        else:
            known = [f for f in sorted(DIET.get(e, ())) if f in members and f != e]
            food = known + [f for f in rule_diet(e, keys) if f not in known]
            if len(food) > 1 and 'zoo' in food and any(BY.get(f, {}).get('group') == 'fish' for f in food) and L(e) >= 1: food.remove('zoo')
            food = food[:5]
        if not food: problems.append(f"{r['key']}: {e} has nothing to eat here")
        eats += [(f, e) for f in food]
    # decomposers feed on everything's waste in the lab via abstract rules; keep links like existing places
    used = {f for f, e in eats} | {e for f, e in eats}
    nodes = sorted(k for k in keys if k in used or k in PROD or k in ABSTRACT)
    homes = [(k, h) for k, h in HOME.items() if k in members and h in members][:6]
    comm = [k for k in keys if 'commercial catch' in (BY.get(k, {}).get('roles') or [])]
    fishery = r['fishery'] if r['fishery'] in members else (comm[0] if comm else keys[0])
    kind, target, title, text, eff = r['event']
    if kind == 'invader' and target not in members: raise SystemExit(f"{r['key']}: invader {target} not in place")
    eff = [(k, v) for k, v in eff if k in members]
    E['places'].append(dict(key=r['key'], nodes=nodes, eatFood=[f for f, e in eats], eatEater=[e for f, e in eats],
        homeSpecies=[a for a, b in homes], homeHabitat=[b for a, b in homes], fishery=fishery,
        fisheries=[fishery] + [c for c in comm if c != fishery][:13], eventKind=kind, eventTarget=target, eventTitle=title, eventText=text,
        effectKeys=[k for k, v in eff], effectValues=[v for k, v in eff]))

json.dump(S, open(f'{SITE}/data/species.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(E, open(f'{SITE}/data/eco.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# regions.js: extra map pins + look + parent (for quiz questions and the base scene)
js = [{k: r[k] for k in ('key', 'name', 'desc', 'lon', 'lat', 'parent')} | {'fresh': bool(r.get('fresh')), 'theme': r['theme']} for r in NEW]
open(f'{SITE}/regions.js', 'w').write('// Places added in Dec 2026 (generated by build_regions.py). parent = the older place whose look and quiz questions it builds on.\n'
    'export const EXTRA_REGIONS = ' + json.dumps(js, ensure_ascii=False, indent=0) + ';\n')

# ecosystems-format for the worksheet generator
W = {'places': {}, 'abstract': {}}
for p in E['places']:
    W['places'][p['key']] = {'nodes': p['nodes'], 'eats': [[f, e] for f, e in zip(p['eatFood'], p['eatEater'])], 'homes': [[a, b] for a, b in zip(p['homeSpecies'], p['homeHabitat'])],
        'fishery': p['fishery'], 'fisheries': p['fisheries'], 'event': {'kind': p['eventKind'], 'target': p['eventTarget'], 'title': p['eventTitle'], 'text': p['eventText'],
        'effects': [[k, v] for k, v in zip(p['effectKeys'], p['effectValues'])]}}
for s in E['species']:
    if s.get('group') == 'abstract': W['abstract'][s['key']] = s['name']
json.dump(W, open('/home/claude/webaq/eco_ws.json', 'w'), ensure_ascii=False)
print('\n'.join(problems))
print('places', len(E['places']))
