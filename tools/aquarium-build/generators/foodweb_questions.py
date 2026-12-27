"""Adds food-web, keystone-species and sustainability questions to the quiz bank (ids start with 'fw-')."""
import json, random, re, sys
sys.argv += []
from ecosim import Sim
import ecosim

eco = json.load(open(sys.argv[1]))
fish = {m["file"]: m for m in json.load(open(sys.argv[2]))}
crit_models = {c["key"]: c for c in json.load(open(sys.argv[3]))}
bank_path = sys.argv[4]
bank = json.load(open(bank_path))
Q = [q for q in bank["questions"] if not q["id"].startswith("fw-")]
ids = {q["id"] for q in Q}
crit = {c["key"]: c for c in eco["critters"]}
ecosim.GROUPS = {k: c["group"] for k, c in crit.items()}
rng = random.Random(42)

def name(k):
    if k in fish: return fish[k]["name"]
    if k in crit: return crit[k]["name"]
    return eco["abstract"].get(k, k)
def model(k):
    if k in fish: return k
    if k in crit_models: return crit_models[k]["file"]
    return ""
def add(q):
    if q["id"] in ids: return
    q.setdefault("species", ""); q.setdefault("difficulty", 2)
    ids.add(q["id"]); Q.append(q)

PRODUCERS = {"phyto", "kelp", "seagrass", "reefalgae", "floodforest", "waterweed", "grass", "mangrove"}
for r, p in eco["places"].items():
    inv = p["event"]["target"] if p["event"]["kind"] == "invader" else None
    eats = [(f, e) for f, e in p["eats"] if e != inv and f != inv and f != "decomp" and e != "decomp"]
    nodes = [n for n in p["nodes"] if n not in ("decomp", "seaice", "grass") and n != inv]
    food = {}; eaters = {}
    for f, e in eats: food.setdefault(e, []).append(f); eaters.setdefault(f, []).append(e)
    # 1) what does X eat / who eats X
    for e in sorted(food):
        if e in PRODUCERS: continue
        correct = rng.choice(food[e])
        wrong = [n for n in nodes if n not in food[e] and n != e and e not in food.get(n, [])]
        rng.shuffle(wrong)
        if len(wrong) < 3: continue
        add(dict(id=f"fw-eats-{r}-{e}", type="MultipleChoice", regions=[r], topics=["foodweb"], modelKey=model(e), difficulty=1,
                 prompt=f"In this place, what does the {name(e)} eat?", options=[name(correct)] + [name(w) for w in wrong[:3]], correctIndex=0,
                 feedback=f"The {name(e)} eats " + ", ".join(name(x) for x in food[e]) + "."))
    for f in sorted(eaters):
        correct = rng.choice(eaters[f])
        wrong = [n for n in nodes if n not in eaters[f] and n != f and n not in PRODUCERS and f not in eaters.get(n, [])]
        rng.shuffle(wrong)
        if len(wrong) < 3: continue
        add(dict(id=f"fw-eaten-{r}-{f}", type="MultipleChoice", regions=[r], topics=["foodweb"], modelKey=model(f), difficulty=2,
                 prompt=f"Which of these eats the {name(f)}?", options=[name(correct)] + [name(w) for w in wrong[:3]], correctIndex=0,
                 feedback=f"The {name(f)} is eaten by " + ", ".join(name(x) for x in eaters[f]) + "."))
    # 2) food chain ordering
    chains = []
    def walk(chain):
        last = chain[-1]
        nxt = [e for e in eaters.get(last, []) if e not in chain]
        if len(chain) >= 4 or not nxt:
            if len(chain) >= 3: chains.append(chain)
            return
        for e in nxt[:3]: walk(chain + [e])
    for prod in [n for n in nodes if n in PRODUCERS]: walk([prod])
    rng.shuffle(chains)
    for j, ch in enumerate(chains[:2]):
        add(dict(id=f"fw-chain-{r}-{j}", type="Ordering", regions=[r], topics=["foodweb"], difficulty=2,
                 prompt="Put this food chain in order, starting with the producer.", order=[name(x) for x in ch],
                 feedback=" → ".join(name(x) for x in ch) + ". Energy flows from the producer up to the top predator."))
    # 3) producers vs consumers
    prods = [n for n in nodes if n in PRODUCERS]
    cons = [n for n in nodes if n not in PRODUCERS]
    if len(prods) >= 2:
        rng.shuffle(cons)
        items = prods[:3] + cons[:3]
        add(dict(id=f"fw-sort-{r}", type="Categorize", regions=[r], topics=["foodweb", "marinebio"], difficulty=1,
                 prompt="Sort these into producers and consumers.", buckets=["Producers (make food from sunlight)", "Consumers (eat other living things)"],
                 items=[name(i) for i in items], itemBucket=[0] * len(prods[:3]) + [1] * 3,
                 feedback="Producers like plankton, kelp and seagrass use sunlight to make food; every animal is a consumer."))
    # 4) habitat builders
    for s, h in p["homes"]:
        if s == inv or h in ("seaice",) or s in ("anemone",): continue
        wrong = [n for n in nodes if n != h and n != s and n not in [hh for ss, hh in p["homes"] if ss == s]]
        rng.shuffle(wrong)
        if len(wrong) < 3: continue
        add(dict(id=f"fw-home-{r}-{s}", type="MultipleChoice", regions=[r], topics=["habitat", "foodweb"], modelKey=model(s), difficulty=2,
                 prompt=f"The {name(s)} depends on another species for shelter or to raise its young. Which one?", options=[name(h)] + [name(w) for w in wrong[:3]], correctIndex=0,
                 feedback=f"The {name(s)} needs the {name(h)}. Lose the habitat and you lose the species that live in it."))
    # 5) trophic cascades, worked out by the simulation
    cands = [n for n in nodes if n not in PRODUCERS and (crit.get(n, {}).get("roles") and any(x in crit[n]["roles"] for x in ("keystone", "apex predator", "predator", "grazer")) or len(food.get(n, [])) + len(eaters.get(n, [])) >= 3)]
    rng.shuffle(cands)
    made = 0
    for rem in cands:
        if made >= 3: break
        s = Sim(p, crit, fish, r); s.locked[rem] = 0.0; s.B[rem] = 0.0; s.run(500)
        ch = [(n, b) for n, b in s.B.items() if n != rem and n in nodes and abs(b - 1) > 0.25]
        if not ch: continue
        # prefer an indirect effect (not something it eats or that eats it) for the interesting ones
        indirect = [x for x in ch if x[0] not in food.get(rem, []) and x[0] not in eaters.get(rem, [])]
        tgt, b = max(indirect or ch, key=lambda x: abs(x[1] - 1))
        up = b > 1
        why = s_why = None
        opts = ["It would increase", "It would decrease", "It would stay about the same"]
        add(dict(id=f"fw-cascade-{r}-{rem}-{tgt}", type="MultipleChoice", regions=[r], topics=["foodweb", "sustainability"], modelKey=model(rem), difficulty=3,
                 prompt=f"If all the {name(rem)} disappeared from this place, what would most likely happen to the {name(tgt)}?",
                 options=opts, correctIndex=0 if up else 1,
                 feedback=f"In the Food Web Lab model, the {name(tgt)} {'goes up' if up else 'goes down'} by about {abs(b - 1) * 100:.0f}%. "
                          f"Changes ripple through the web: that's called a trophic cascade."))
        made += 1
    # 6) the place's invader or climate story
    ev = p["event"]
    if ev["kind"] == "invader":
        add(dict(id=f"fw-invader-{r}", type="TrueFalse", regions=[r], topics=["sustainability", "foodweb"], modelKey=model(inv), difficulty=2,
                 prompt=f"True or false: the {name(inv)} is an invasive species in this place.", answerBool=True, feedback=ev["text"]))
    else:
        add(dict(id=f"fw-climate-{r}", type="TrueFalse", regions=[r], topics=["sustainability", "oceanography"], difficulty=2,
                 prompt=f"True or false: {ev['title']} can change the whole food web here.", answerBool=True, feedback=ev["text"]))
    # 7) fishery
    fsh = p["fishery"]
    add(dict(id=f"fw-fishery-{r}", type="MultipleChoice", regions=[r], topics=["sustainability"], modelKey=model(fsh), difficulty=2,
             prompt=f"What is the best way to keep the {name(fsh)} fishery going for the long term?",
             options=["Catch less than the fish can replace each year", "Catch as many as possible while they're plentiful", "Remove their predators", "Only fish in the deepest water"],
             correctIndex=0, feedback="Sustainable catch limits leave enough adults to breed, and leave food for everything else in the web."))

# keystone species: identify the model, and match the fact
for k, c in crit.items():
    if not c.get("plan") or not c["regions"]: continue
    others = [x for x in crit.values() if x["key"] != k and x.get("plan") and set(x["regions"]) & set(c["regions"])]
    if len(others) < 3: others = [x for x in crit.values() if x["key"] != k and x.get("plan")]
    rng.shuffle(others)
    add(dict(id=f"fw-id-{k}", type="MultipleChoice", regions=c["regions"], topics=["species", "foodweb"], modelKey=model(k), species=c["name"], difficulty=1,
             prompt="What is this?", options=[c["name"]] + [o["name"] for o in others[:3]], correctIndex=0, feedback=f"Clue: {c['idFeatures'][0]}."))
    fact = c["fact"]
    words = [w for w in re.split(r"[\s\-]+", c["name"].split("(")[0]) if len(w) > 3]
    masked = fact
    for w in words + [w.rstrip("s") + "s" for w in words]:
        masked = re.sub(r"\b" + re.escape(w) + r"\b", "___", masked, flags=re.I)
    add(dict(id=f"fw-fact-{k}", type="MultipleChoice", regions=c["regions"], topics=["foodweb", "marinebio"], species=c["name"], difficulty=2,
             prompt=f"Which species is this about?\n\"{masked}\"", options=[c["name"]] + [o["name"] for o in others[:3]], correctIndex=0, feedback=fact))

# big ideas (everywhere)
G = [
 ("fw-g-10pct", "MultipleChoice", "About how much of the energy at one level of a food web is passed up to the animals that eat it?", ["About 10%", "About 50%", "About 90%", "All of it"], 0,
  "Most energy is used to live, move and keep warm, so only about 10% passes up. That's why there are far fewer big predators than small fish.", ["foodweb"]),
 ("fw-g-mercury", "MultipleChoice", "Which of these fish usually has the most mercury in its body?", ["Swordfish", "Sardine", "Anchovy", "Herring"], 0,
  "Mercury builds up as it passes up the food chain (bioaccumulation), so big, long-lived predators carry the most.", ["foodweb", "sustainability"]),
 ("fw-g-keystone", "MultipleChoice", "What is a keystone species?", ["A species with a much bigger effect on its ecosystem than its numbers suggest", "The most common species in a place", "The biggest animal in a place", "A species that lives on rocks"], 0,
  "Like the keystone at the top of an arch: take it away and the whole structure changes. Sea otters, sea stars and beavers are classic keystones.", ["foodweb"]),
 ("fw-g-cascade", "MultipleChoice", "Sea otters eat sea urchins, and sea urchins eat kelp. If the otters disappear, what happens to the kelp forest?", ["It shrinks, because urchins increase and eat it", "It grows, because otters eat kelp", "Nothing changes", "It turns into seagrass"], 0,
  "This chain reaction is called a trophic cascade.", ["foodweb", "sustainability"]),
 ("fw-g-deadzone", "MultipleChoice", "Fertilizer washing into the sea can cause a 'dead zone'. Why?", ["It feeds an algae bloom; when the algae die and rot, the rotting uses up the oxygen", "Fertilizer is poisonous to fish", "It makes the water too salty", "It makes the water too cold"], 0,
  "Nutrient pollution → algae bloom → decomposers use up oxygen → fish and crabs suffocate. The Gulf of Mexico gets one every summer.", ["sustainability", "oceanography"]),
 ("fw-g-bleach", "MultipleChoice", "Why does coral turn white ('bleach') when the water gets too hot?", ["It pushes out the algae that live inside it and give it food and colour", "The sun burns it", "Fish eat the coloured parts", "Salt builds up on it"], 0,
  "Coral and its algae are partners. Without them the coral starves unless the water cools in time.", ["marinebio", "sustainability"]),
 ("fw-g-decomp", "TrueFalse", "True or false: decomposers like bacteria are part of the food web.", True, None,
  "They break down dead things and return nutrients that plankton and plants need, closing the loop.", ["foodweb"]),
 ("fw-g-whalepump", "TrueFalse", "True or false: whale poop helps feed phytoplankton.", True, None,
  "Whales feed deep and poop near the surface, bringing up iron and nitrogen: the 'whale pump'.", ["foodweb", "oceanography"]),
 ("fw-g-clown", "MultipleChoice", "Clownfish and sea anemones help each other. What is this kind of relationship called?", ["Mutualism", "Predation", "Parasitism", "Competition"], 0,
  "In mutualism both partners benefit: the anemone protects the clownfish, and the clownfish chases away anemone eaters.", ["marinebio", "foodweb"]),
 ("fw-g-invasive", "MultipleChoice", "Why do invasive species often cause big problems?", ["They often have no natural predators or diseases in their new home", "They are always poisonous", "They are always bigger than native species", "They only eat plants"], 0,
  "Without the checks they had at home, invaders can boom and push out native species.", ["sustainability"]),
 ("fw-g-cod", "MultipleChoice", "What happened to the Grand Banks cod fishery off Canada in 1992?", ["It collapsed from overfishing and had to be closed", "It doubled in size", "It moved to the Pacific", "It was replaced by a tuna fishery"], 0,
  "About 30,000 people lost their jobs, and the cod still have not fully recovered.", ["sustainability"]),
 ("fw-g-mpa", "TrueFalse", "True or false: protected 'no-take' areas can help fish numbers grow outside the area too.", True, None,
  "Fish grow bigger and breed more inside, and their young spread out to nearby fishing grounds (the spillover effect).", ["sustainability"]),
 ("fw-g-plastic", "MultipleChoice", "Why are plastic bags especially dangerous for leatherback turtles?", ["They look like jellyfish, the turtles' main food", "Turtles use them to build nests", "They make the water too warm", "Turtles are allergic to them"], 0,
  "Leatherbacks eat jellyfish, and a floating bag looks just like one.", ["sustainability", "foodweb"]),
]
for gid, typ, prompt, opts, ci, fb, topics in G:
    q = dict(id=gid, type=typ, regions=[], topics=topics, prompt=prompt, feedback=fb, difficulty=2)
    if typ == "TrueFalse": q["answerBool"] = opts
    else: q["options"] = opts; q["correctIndex"] = ci
    add(q)

bank["questions"] = Q
json.dump(bank, open(bank_path, "w"), indent=2, ensure_ascii=False)
fw = [q for q in Q if q["id"].startswith("fw-")]
from collections import Counter
print("food-web questions:", len(fw), "bank total:", len(Q), Counter(q["type"] for q in fw))
