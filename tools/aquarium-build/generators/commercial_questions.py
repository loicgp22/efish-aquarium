"""Commercial fishing questions (ids 'cf-'): how each catch is caught, what it's used for, and general fisheries ideas."""
import json, random, sys
fish = {m["file"]: m for m in json.load(open(sys.argv[1]))}
eco = json.load(open("ecosystems.json"))
for m in json.load(open("crit/CritterModels.json")):         # shellfish and krill too
    c = next((x for x in eco["critters"] if x["key"] == m.get("key")), None)
    if c: fish[c["key"]] = dict(name=c["name"], regions=c["regions"], file=m["file"])
bank_path = sys.argv[2]
bank = json.load(open(bank_path))
Q = [q for q in bank["questions"] if not q["id"].startswith("cf-")]
COMMERCIAL = {}
exec(open("commercial.py").read().replace("C = {", "COMMERCIAL = {", 1))
rng = random.Random(9)
GEAR = ["purse seines", "bottom trawls", "longlines", "gillnets", "pole-and-line", "farmed", "trolling", "harpoons", "traps", "dip nets with lights"]
def gear_key(g):
    g = g.lower()
    for k in ("farm", "purse seine", "pole-and-line", "longline", "midwater trawl", "pelagic trawl", "bottom trawl", "beam trawl", "trawl", "gillnet", "troll", "harpoon", "trap", "dip net", "dai", "seine", "hook", "rod", "spear"):
        if k in g: return k
    return g
n = 0
for k, (gear, uses, status) in COMMERCIAL.items():
    if k not in fish or "banned" in gear: continue
    m = fish[k]
    others = [v for kk, v in COMMERCIAL.items() if kk != k and gear_key(v[0]) != gear_key(gear) and "banned" not in v[0]]
    rng.shuffle(others)
    seen, opts = {gear_key(gear)}, [gear]
    for o in others:
        if gear_key(o[0]) not in seen: seen.add(gear_key(o[0])); opts.append(o[0])
        if len(opts) == 4: break
    Q.append(dict(id=f"cf-gear-{k}", type="MultipleChoice", species=m["name"], regions=m["regions"], topics=["sustainability"], modelKey=m.get("file", k), difficulty=2,
                  prompt=f"How is most {m['name']} caught or produced?", options=opts, correctIndex=0, feedback=f"{gear[0].upper() + gear[1:]}. {status}"))
    if uses:
        ou = sorted({v[1] for kk, v in COMMERCIAL.items() if kk != k and v[1] and v[1] != uses})
        rng.shuffle(ou)
        Q.append(dict(id=f"cf-use-{k}", type="MultipleChoice", species=m["name"], regions=m["regions"], topics=["sustainability"], modelKey=m.get("file", k), difficulty=1,
                      prompt=f"What is {m['name']} mostly used for?", options=[uses] + ou[:3], correctIndex=0, feedback=f"{uses[0].upper() + uses[1:]}. {status}"))
    n += 1
G = [
 ("cf-g-seine", "What is a purse seine?", ["A huge net drawn around a whole school of fish, then closed at the bottom like a drawstring purse", "A line with thousands of baited hooks", "A net dragged along the sea floor", "A fish farm pen"], "Purse seines catch schooling fish like anchovies, sardines, mackerel and tuna."),
 ("cf-g-trawl", "Which fishing gear can damage corals and sponges on the sea floor?", ["Bottom trawls", "Pole-and-line", "Rod and reel", "Purse seines"], "Bottom trawls are heavy nets dragged along the sea floor."),
 ("cf-g-bycatch", "What is bycatch?", ["Animals caught by accident, like turtles, sharks, seabirds or young fish", "The fish a boat is trying to catch", "Fish sold at the dock", "Fish that are farmed"], "Better gear, like circle hooks and turtle escape hatches, cuts bycatch."),
 ("cf-g-fishmeal", "About how much of the world's wild fish catch is ground up into fishmeal and fish oil, mostly to feed farmed fish and animals?", ["About one fifth", "Almost none", "About half", "Nearly all"], "Small fish like anchoveta, menhaden and blue whiting are the main fishmeal fish."),
 ("cf-g-farmed", "Today, where does about half of all the fish people eat come from?", ["Fish farms (aquaculture)", "Sport fishing", "Rivers only", "The deep sea"], "Aquaculture now supplies about half; carp, tilapia, salmon and pangasius are the biggest."),
 ("cf-g-msy", "A fishery is sustainable when...", ["it catches no more each year than the fish can replace by breeding and growing", "it catches every fish in one season", "it only uses big boats", "it only fishes at night"], "Scientists estimate how much can be caught each year without the stock shrinking."),
 ("cf-g-pole", "Why is pole-and-line tuna fishing considered gentle on the ocean?", ["Fish are caught one at a time, so there's very little bycatch", "It uses the biggest nets", "It catches only baby tuna", "It doesn't use boats"], "The trade-off is that it catches far less than a purse seine."),
]
for gid, prompt, opts, fb in G:
    Q.append(dict(id=gid, type="MultipleChoice", species="", regions=[], topics=["sustainability"], prompt=prompt, options=opts, correctIndex=0, feedback=fb, difficulty=2))
bank["questions"] = Q
json.dump(bank, open(bank_path, "w"), indent=2, ensure_ascii=False)
print("commercial species questioned:", n, "| bank total:", len(Q))
