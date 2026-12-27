"""
Builds FishSpecies.json (for the aquarium) and region-fitted quiz questions (for the quiz bank)
from FishModels.json. Every species gets questions tagged with the regions where it lives.
"""
import json, random, sys

SCHOOLING = {"AtlanticMackerel", "EuropeanSardine", "EuropeanAnchovy", "Capelin", "AtlanticHerring", "PeruvianAnchoveta",
             "RoundSardinella", "IndianMackerel", "PacificSaury", "ChileanJackMackerel", "AntarcticSilverfish", "NeonTetra",
             "Salema", "YellowPerch", "PolarCod", "BaikalOmul", "LakeWhitefish", "JapaneseAmberjack", "Bluefish"}
HAB = {"marine": "salt water (the sea)", "freshwater": "fresh water (lakes and rivers)", "both": "both fresh and salt water"}

def build(models_json, bank_json, species_out):
    meta = json.load(open(models_json))
    for m in meta:
        m["schooling"] = m["file"] in SCHOOLING
    json.dump({"species": [{k: m[k] for k in ("name", "file", "latin", "lengthMeters", "regions", "habitat", "scales",
                                              "idFeatures", "body", "schooling")} for m in meta]},
              open(species_out, "w"), indent=1, ensure_ascii=False)

    bank = json.load(open(bank_json))
    Q = [q for q in bank["questions"] if not q["id"].startswith("sp-")]   # replace earlier generated ones
    ids = {q["id"] for q in Q}
    rng = random.Random(7)
    by_region = {}
    for m in meta:
        for r in m["regions"]: by_region.setdefault(r, []).append(m)

    def others(m, n, same_region=True):
        pool = []
        if same_region:
            for r in m["regions"]: pool += [x for x in by_region.get(r, []) if x["file"] != m["file"]]
        pool = list({x["file"]: x for x in pool}.values())
        if len(pool) < n: pool += [x for x in meta if x["file"] != m["file"] and x not in pool]
        rng.shuffle(pool)
        return pool[:n]

    def add(q):
        if q["id"] in ids: return
        ids.add(q["id"]); Q.append(q)

    for m in meta:
        f, name, regions = m["file"], m["name"], m["regions"]
        feats = m["idFeatures"]
        # 1) Identify the species from the 3D model
        opts = [name] + [x["name"] for x in others(m, 3)]
        add(dict(id=f"sp-id-{f}", type="MultipleChoice", species=name, modelKey=f, regions=regions, topics=["species"],
                 difficulty=1, prompt="Identify the species.", options=opts, correctIndex=0,
                 feedback=f"Clue: {feats[0]}."))
        # 2) Which fish has this feature? (no model, so it's a real clue question)
        opts = [name] + [x["name"] for x in others(m, 3)]
        add(dict(id=f"sp-clue-{f}", type="MultipleChoice", species=name, regions=regions, topics=["species", "bodies"],
                 difficulty=2, prompt=f"Which fish has this feature: {feats[0][0].lower() + feats[0][1:]}?",
                 options=opts, correctIndex=0, feedback=f"The {name} also: {feats[1][0].lower() + feats[1][1:]}."))
        # 3) Habitat: fresh, salt or both
        hopts = ["salt water (the sea)", "fresh water (lakes and rivers)", "both fresh and salt water"]
        add(dict(id=f"sp-hab-{f}", type="MultipleChoice", species=name, modelKey=f, regions=regions, topics=["habitat"],
                 difficulty=1 if m["habitat"] != "both" else 2, prompt=f"Where does the {name} live?",
                 options=hopts, correctIndex=hopts.index(HAB[m["habitat"]]),
                 feedback=f"The {name} lives in {HAB[m['habitat']]}."))
        # 4) True/false on a real feature or a feature borrowed from another fish
        if rng.random() < 0.5:
            add(dict(id=f"sp-tf-{f}", type="TrueFalse", species=name, modelKey=f, regions=regions, topics=["bodies"],
                     difficulty=2, prompt=f"True or false: the {name} has this feature: {feats[2][0].lower() + feats[2][1:]}.",
                     answerBool=True, feedback=f"True. {feats[2][0].upper() + feats[2][1:]}."))
        else:
            o = others(m, 1)[0]
            add(dict(id=f"sp-tf-{f}", type="TrueFalse", species=name, modelKey=f, regions=regions, topics=["bodies"],
                     difficulty=2, prompt=f"True or false: the {name} has this feature: {o['idFeatures'][0][0].lower() + o['idFeatures'][0][1:]}.",
                     answerBool=False, feedback=f"False: that's the {o['name']}. The {name}: {feats[0][0].lower() + feats[0][1:]}."))
        # 5) Scale type (marine biology)
        if m["scales"]:
            st = m["scales"].split(" (")[0]
            choices = ["placoid", "ctenoid", "cycloid", "ganoid"]
            if st in choices:
                add(dict(id=f"sp-scale-{f}", type="MultipleChoice", species=name, modelKey=f, regions=regions,
                         topics=["marinebio"], difficulty=3, prompt=f"What type of scales does the {name} have?",
                         options=choices, correctIndex=choices.index(st), feedback=f"{m['scales'][0].upper() + m['scales'][1:]}."))

    # 6) Per region: match fish to their identifying clue, and sort by habitat / body plan
    for r, ms in by_region.items():
        ms = sorted(ms, key=lambda x: x["file"])
        for k in range(0, len(ms) - 3, 4):
            grp = ms[k:k + 4]
            if len({g["idFeatures"][0] for g in grp}) < 4: continue
            add(dict(id=f"sp-match-{r}-{k}", type="Matching", species="", regions=[r], topics=["species"], difficulty=2,
                     prompt="Match each fish to the clue that identifies it.", left=[g["name"] for g in grp],
                     right=[g["idFeatures"][0] for g in grp], feedback="Fins, markings and body shape tell species apart."))
        fresh = [m for m in ms if m["habitat"] == "freshwater"][:3]
        salt = [m for m in ms if m["habitat"] == "marine"][:3]
        if len(fresh) >= 2 and len(salt) >= 2:
            items = fresh + salt
            add(dict(id=f"sp-sort-hab-{r}", type="Categorize", species="", regions=[r], topics=["habitat"], difficulty=1,
                     prompt="Sort these fish by where they live.", buckets=["Fresh water", "Salt water"],
                     items=[i["name"] for i in items], itemBucket=[0] * len(fresh) + [1] * len(salt),
                     feedback="Some fish, like salmon and eels, move between the two."))
        sharks = [m for m in ms if m["body"] in ("shark", "ray")][:3]
        bony = [m for m in ms if m["body"] not in ("shark", "ray")][:3]
        if sharks and len(bony) >= 2:
            items = sharks + bony
            add(dict(id=f"sp-sort-cart-{r}", type="Categorize", species="", regions=[r], topics=["marinebio"], difficulty=2,
                     prompt="Sort these fish by their skeleton.", buckets=["Cartilage (sharks and rays)", "Bone (bony fish)"],
                     items=[i["name"] for i in items], itemBucket=[0] * len(sharks) + [1] * len(bony),
                     feedback="Sharks and rays have skeletons of cartilage and gill slits instead of a gill cover."))
        big = sorted(ms, key=lambda x: x["lengthMeters"])
        if len(big) >= 4:
            pick = [big[0], big[len(big) // 3], big[2 * len(big) // 3], big[-1]]
            if len({p["lengthMeters"] for p in pick}) == 4:
                add(dict(id=f"sp-size-{r}", type="Ordering", species="", regions=[r], topics=["bodies"], difficulty=2,
                         prompt="Order these fish from smallest to largest (adults).", order=[p["name"] for p in pick],
                         feedback=", ".join(f"{p['name']}: up to about {p['lengthMeters']:g} m" for p in pick) + "."))

    bank["questions"] = Q
    json.dump(bank, open(bank_json, "w"), indent=2, ensure_ascii=False)
    gen = [q for q in Q if q["id"].startswith("sp-")]
    print("species:", len(meta), "generated questions:", len(gen), "bank total:", len(Q))
    from collections import Counter
    c = Counter(r for q in Q for r in (q.get("regions") or ["global"]))
    print(sorted(c.items(), key=lambda x: -x[1]))

if __name__ == "__main__":
    build(*sys.argv[1:4])
