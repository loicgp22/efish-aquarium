"""
Species table for the generic builder. Each entry keeps the features used to identify the real fish.
Fin tuples: dorsal/anal = (t_start, length, height, shape[, color]); caudal = (shape, size[, color]);
pectoral = (size, height_on_body[, shape[, color]]); pelvic = (t, size[, color]); eye = (t, height_on_body, radius).
Marks: ("bars", every_nth_ring, color, v0, v1, t0, t1), ("spots", chance, color, v0, v1, t0, t1),
("stripe", v_center, half_width, color, t0, t1), ("band", t0, t1, color, v0, v1), ("check", color, v0, v1, t0, t1).
v = 1 top of the back, 0 belly; t = 0 nose, 1 tail.
"""
INKC = "#16181C"
TABLE = []
def S(file, name, latin, length, regions, habitat, body, colors, features, scales, **kw):
    d = dict(file=file, name=name, latin=latin, length=length, regions=regions, habitat=habitat, body=body,
             colors=colors, features=features, scales=scales)
    d.update(kw); TABLE.append(d)

CYC, CTE, PLA, GAN, NONE = "cycloid (smooth-edged)", "ctenoid (rough-edged)", "placoid (tiny skin teeth)", "ganoid (hard, diamond-shaped)", "none (scaleless skin)"
SALMONID = dict(dorsal=[(0.4, 0.13, 0.09, "tri"), (0.73, 0.05, 0.035, "adipose")], anal=[(0.64, 0.1, 0.06, "tri")],
                caudal=("emarginate", 0.1), pectoral=(0.09, -0.5), pelvic=(0.48, 0.05), eye=(0.08, 0.3, 0.018))
PERCH = dict(dorsal=[(0.26, 0.2, 0.1, "spiny"), (0.5, 0.18, 0.08, "round")], anal=[(0.6, 0.12, 0.065, "round")],
             caudal=("forked", 0.1), pectoral=(0.09, -0.2), pelvic=(0.27, 0.06), eye=(0.08, 0.35, 0.02))
STURGEON = dict(depth=0.13, width=0.14, snout=("rostrum", 0.08), barbels=[("snout", 4, 0.035)],
                dorsal=[(0.72, 0.1, 0.06, "tri")], anal=[(0.74, 0.08, 0.05, "tri")], caudal=("heterocercal", 0.12),
                pectoral=(0.1, -0.6, "round"), pelvic=(0.6, 0.05), eye=(0.1, 0.3, 0.012))
EEL = dict(caudal=("pointed", 0.05), pectoral=(0.04, 0.0, "round"), eye=(0.03, 0.35, 0.01))
CATFISH = dict(eye=(0.06, 0.45, 0.012))
def mix(*ds, **kw):
    out = {}
    for d in ds: out.update(d)
    out.update(kw); return out

# ======================= ARCTIC OCEAN =======================
S("ArcticChar", "Arctic Char", "Salvelinus alpinus", 0.6, ["arctic", "european-rivers"], "both", "streamlined",
  ("#46645A", "#93A897", "#E0603A"), ["pale pink-cream spots on a dark back", "bright red-orange belly when spawning",
  "small adipose fin near the tail", "lives farther north than any other freshwater fish"], CYC,
  marks=[("spots", 0.25, "#F2CDC2", 0.4, 0.78, 0.15, 0.9)], **mix(SALMONID, pelvic=(0.48, 0.05, "#E0603A")))
S("GreenlandShark", "Greenland Shark", "Somniosus microcephalus", 4.5, ["arctic", "north-atlantic"], "marine", "shark",
  ("#4A4E52", "#575C61", "#6A6F74"), ["two small dorsal fins of similar size", "no anal fin", "short, rounded snout",
  "may live over 250 years: the longest-living vertebrate known"], PLA, depth=0.17,
  dorsal=[(0.45, 0.08, 0.05, "round"), (0.62, 0.07, 0.045, "round")], caudal=("heterocercal", 0.12),
  pectoral=(0.1, -0.4, "round"), pelvic=(0.6, 0.05), slits=5, shark_eye=True, gill="none", eye=(0.07, 0.35, 0.01))
S("PolarCod", "Polar Cod", "Boreogadus saida", 0.25, ["arctic"], "marine", "streamlined",
  ("#7A6E58", "#C7BCA6", "#ECE6D8"), ["3 dorsal fins and 2 anal fins, like its cousin the Atlantic cod",
  "deeply notched tail", "tiny chin barbel", "lives under the Arctic sea ice"], CYC,
  marks=[("spots", 0.18, "#5A5040", 0.5, 0.95, 0.1, 0.9)],
  dorsal=[(0.3, 0.1, 0.06, "round"), (0.45, 0.14, 0.05, "round"), (0.66, 0.13, 0.045, "round")],
  anal=[(0.42, 0.17, 0.045, "round"), (0.66, 0.13, 0.04, "round")], caudal=("forked", 0.08),
  barbels=[("chin", 1, 0.02)], pectoral=(0.08, -0.1), pelvic=(0.16, 0.04), eye=(0.08, 0.35, 0.024))
S("Capelin", "Capelin", "Mallotus villosus", 0.18, ["arctic", "north-atlantic"], "marine", "streamlined",
  ("#3D7A6E", "#CFE0D9", "#F4F7F6"), ["small, slim, olive-green and silver", "small adipose fin", "long anal fin",
  "a key food for whales, seabirds and cod"], CYC, depth=0.15,
  dorsal=[(0.45, 0.1, 0.07, "tri"), (0.75, 0.05, 0.03, "adipose")], anal=[(0.6, 0.2, 0.05, "low")],
  caudal=("forked", 0.1), pectoral=(0.09, -0.4), pelvic=(0.45, 0.05), eye=(0.07, 0.35, 0.018))
S("AtlanticWolffish", "Atlantic Wolffish", "Anarhichas lupus", 1.2, ["arctic", "north-atlantic"], "marine", "elongate",
  ("#5E6670", "#7F8892", "#A9B0B8"), ["big head with fang-like front teeth", "one long dorsal fin from head to tail",
  "dark vertical bars", "no pelvic fins"], CYC, depth=0.17, width=0.13,
  marks=[("bars", 3, "#2E343B", 0.35, 0.98, 0.15, 0.92)], dorsal=[(0.15, 0.78, 0.06, "long")],
  anal=[(0.5, 0.44, 0.05, "long")], caudal=("rounded", 0.07), pectoral=(0.12, -0.3, "round"), teeth=True, eye=(0.08, 0.5, 0.016))
S("GreenlandHalibut", "Greenland Halibut", "Reinhardtius hippoglossoides", 0.8, ["arctic", "north-atlantic"], "marine", "flatfish",
  ("#4B4E55", "#5F636A", "#6E727A"), ["flatfish with both eyes on the right side", "upper eye sits on the top edge of the head",
  "dark on both sides (most flatfish have a white underside)", "lives in deep, cold water"], CYC, depth=0.38,
  dorsal=[(0.12, 0.74, 0.07, "long")], anal=[(0.3, 0.58, 0.065, "long")], caudal=("emarginate", 0.1),
  pectoral=(0.09, -0.1), eyes_one_side=True, eye=(0.1, 0.6, 0.02))

# ======================= NORTH ATLANTIC =======================
S("Haddock", "Haddock", "Melanogrammus aeglefinus", 0.6, ["north-atlantic"], "marine", "streamlined",
  ("#5F6770", "#A9B1B8", "#EEF0F1"), ["black lateral line (cod's is pale)", "dark 'thumbprint' blotch above the pectoral fin",
  "3 dorsal fins, the first tall and pointed", "small chin barbel"], CYC, depth=0.22,
  marks=[("stripe", 0.6, 0.05, INKC, 0.17, 1.0), ("band", 0.2, 0.28, INKC, 0.55, 0.74)],
  dorsal=[(0.28, 0.12, 0.12, "tri"), (0.45, 0.2, 0.06, "round"), (0.7, 0.14, 0.05, "round")],
  anal=[(0.42, 0.2, 0.05, "round"), (0.68, 0.15, 0.045, "round")], caudal=("emarginate", 0.1),
  barbels=[("chin", 1, 0.02)], pectoral=(0.09, -0.1), pelvic=(0.16, 0.04), eye=(0.08, 0.35, 0.02))
S("AtlanticHerring", "Atlantic Herring", "Clupea harengus", 0.3, ["north-atlantic", "arctic"], "marine", "streamlined",
  ("#2F5E86", "#D4DEE6", "#F5F7F8"), ["single dorsal fin in the middle of the back", "blue-green back and bright silver sides",
  "forked tail", "lives in huge schools"], CYC, depth=0.2, width=0.09,
  dorsal=[(0.42, 0.12, 0.08, "tri")], anal=[(0.72, 0.1, 0.03, "low")], pelvic=(0.47, 0.04),
  caudal=("forked", 0.11), pectoral=(0.08, -0.5), eye=(0.07, 0.3, 0.022))
S("StripedBass", "Striped Bass", "Morone saxatilis", 1.0, ["north-atlantic"], "both", "fusiform",
  ("#5D6B5E", "#D5DAD3", "#F4F4EF"), ["7-8 dark stripes along silver sides", "2 separate dorsal fins, the first spiny",
  "swims up rivers from the sea to spawn", "Massachusetts' state saltwater fish"], CTE, width=0.15,
  marks=[("stripe", v, 0.03, "#2B3136", 0.12, 0.95) for v in (0.74, 0.62, 0.5, 0.38)],
  dorsal=[(0.3, 0.15, 0.1, "spiny"), (0.5, 0.16, 0.08, "tri")], anal=[(0.56, 0.12, 0.07, "tri")],
  caudal=("emarginate", 0.11), pectoral=(0.08, -0.2), pelvic=(0.3, 0.06), eye=(0.08, 0.35, 0.018))
S("Bluefish", "Bluefish", "Pomatomus saltatrix", 0.8, ["north-atlantic", "mediterranean", "south-atlantic"], "marine", "fusiform",
  ("#3F6E8C", "#A9C1CF", "#EEF3F6"), ["blue-green back, silver below", "black spot at the base of the pectoral fin",
  "sharp, triangular teeth", "forked tail"], CYC, width=0.14,
  marks=[("band", 0.18, 0.23, INKC, 0.38, 0.5)], dorsal=[(0.3, 0.12, 0.06, "spiny"), (0.45, 0.3, 0.07, "low")],
  anal=[(0.5, 0.28, 0.065, "low")], caudal=("forked", 0.12), pectoral=(0.08, -0.15), pelvic=(0.3, 0.05),
  teeth=True, eye=(0.08, 0.35, 0.018))
S("AtlanticSalmon", "Atlantic Salmon", "Salmo salar", 0.8, ["north-atlantic", "european-rivers", "arctic"], "both", "streamlined",
  ("#3E5A6E", "#C9D2D9", "#F2F4F5"), ["small black X-shaped spots, mostly above the lateral line", "small adipose fin",
  "slightly forked tail", "born in rivers, grows up at sea, returns to spawn"], CYC, depth=0.21,
  marks=[("spots", 0.2, "#151A20", 0.55, 0.92, 0.1, 0.7)], **SALMONID)
S("WinterFlounder", "Winter Flounder", "Pseudopleuronectes americanus", 0.4, ["north-atlantic"], "marine", "flatfish",
  ("#6A5A45", "#7D6C55", "#8E7E66"), ["right-eyed flatfish: both eyes on the right side", "small mouth",
  "white blind side, brown camouflaged top side", "lies flat on the sea floor"], CTE, blind_white=True,
  marks=[("spots", 0.3, "#4E4232", 0.2, 1.0, 0.1, 0.95)], dorsal=[(0.12, 0.74, 0.07, "long")],
  anal=[(0.3, 0.58, 0.065, "long")], caudal=("rounded", 0.1), pectoral=(0.07, 0.0), eyes_one_side=True, eye=(0.1, 0.55, 0.018))
S("SpinyDogfish", "Spiny Dogfish", "Squalus acanthias", 1.0, ["north-atlantic", "north-pacific", "mediterranean"], "marine", "shark",
  ("#5E676F", "#7C858D", "#E9ECEE"), ["a sharp spine in front of each of its 2 dorsal fins", "no anal fin",
  "small white spots on a grey back", "small shark that travels in large schools"], PLA, depth=0.14, width=0.13,
  marks=[("spots", 0.14, "#F2F3F3", 0.5, 0.92, 0.15, 0.75)], dorsal=[(0.34, 0.1, 0.07, "tri"), (0.64, 0.08, 0.055, "tri")],
  dorsal_spines=True, caudal=("heterocercal", 0.11), pectoral=(0.12, -0.3), pelvic=(0.55, 0.05), slits=5, shark_eye=True,
  gill="none", eye=(0.08, 0.4, 0.014))
S("Monkfish", "Monkfish (Goosefish)", "Lophius americanus", 1.2, ["north-atlantic"], "marine", "catfish",
  ("#6B5A44", "#7E6C55", "#D8CFC0"), ["huge, wide mouth full of needle-like teeth", "a fishing-lure spine on top of its head",
  "flat, broad body that lies on the sea floor", "ambushes prey with its lure"], NONE, depth=0.16, width=0.34,
  marks=[("spots", 0.3, "#4E4030", 0.4, 1.0, 0.05, 0.95)], dorsal=[(0.04, 0.05, 0.05, "filament"), (0.6, 0.14, 0.05, "round")],
  anal=[(0.62, 0.12, 0.04, "round")], caudal=("rounded", 0.09), pectoral=(0.14, -0.6, "round"), teeth=True, eye=(0.12, 0.85, 0.016))
S("AtlanticHalibut", "Atlantic Halibut", "Hippoglossus hippoglossus", 2.0, ["north-atlantic", "arctic"], "marine", "flatfish",
  ("#3D4A3D", "#4C594C", "#5B675B"), ["the biggest flatfish: can reach over 2 m", "right-eyed: both eyes on the right side",
  "dark green-brown on top, white underneath", "lateral line arches over the pectoral fin"], CYC, blind_white=True, depth=0.42,
  dorsal=[(0.12, 0.74, 0.07, "long")], anal=[(0.3, 0.58, 0.065, "long")], caudal=("emarginate", 0.11),
  pectoral=(0.08, 0.0), eyes_one_side=True, eye=(0.1, 0.55, 0.016))
S("BaskingShark", "Basking Shark", "Cetorhinus maximus", 8.0, ["north-atlantic", "mediterranean", "north-pacific"], "marine", "shark",
  ("#4F565D", "#636B72", "#8A9298"), ["second-largest fish in the world", "huge gill slits that nearly circle the head",
  "swims with its mouth wide open to filter plankton", "pointed snout and crescent tail"], PLA, depth=0.17,
  dorsal=[(0.38, 0.14, 0.14, "tri"), (0.7, 0.05, 0.03, "tri")], anal=[(0.72, 0.05, 0.03, "tri")],
  caudal=("lunate", 0.12), pectoral=(0.16, -0.4), pelvic=(0.6, 0.05), slits=5, slit_h=0.85, shark_eye=True, gill="none",
  eye=(0.06, 0.35, 0.008), keel=True)

# ======================= MEDITERRANEAN =======================
S("DuskyGrouper", "Dusky Grouper", "Epinephelus marginatus", 1.2, ["mediterranean", "south-atlantic"], "marine", "heavy",
  ("#5A3F2E", "#7A5A43", "#C9B28E"), ["big mouth with a jutting lower jaw", "dark brown with pale blotches",
  "rounded tail with a pale edge", "starts life female and can change to male"], CTE, snout_z=-0.2,
  marks=[("spots", 0.25, "#D9C9A8", 0.3, 0.85, 0.12, 0.9)], dorsal=[(0.25, 0.6, 0.08, "long")],
  anal=[(0.62, 0.14, 0.07, "round")], caudal=("rounded", 0.09), pectoral=(0.1, -0.2, "round"), pelvic=(0.25, 0.06),
  eye=(0.1, 0.5, 0.018))
S("Swordfish", "Swordfish", "Xiphias gladius", 3.0, ["mediterranean", "north-atlantic", "indian-ocean", "caribbean", "north-pacific"], "marine", "fusiform",
  ("#2F3A4F", "#5A667C", "#B9C0CA"), ["long, flat, sword-like bill", "tall, stiff first dorsal fin",
  "no pelvic fins and no scales as an adult", "crescent tail with a big keel"], NONE, depth=0.2, width=0.16,
  snout=("bill", 0.35), dorsal=[(0.2, 0.16, 0.18, "sickle"), (0.85, 0.03, 0.03, "tri")], anal=[(0.55, 0.12, 0.08, "sickle")],
  caudal=("lunate", 0.13), pectoral=(0.12, -0.5), keel=True, eye=(0.06, 0.25, 0.016))
S("JohnDory", "John Dory", "Zeus faber", 0.5, ["mediterranean", "north-atlantic", "south-atlantic"], "marine", "disc",
  ("#9C8E6B", "#B9AD8C", "#D8CFB4"), ["big black 'thumbprint' spot with a pale ring on each side", "very flat, deep body",
  "long spiny threads on the dorsal fin", "huge mouth that shoots forward"], CTE, depth=0.62,
  marks=[("band", 0.42, 0.52, INKC, 0.45, 0.62)], dorsal=[(0.2, 0.35, 0.14, "filament"), (0.56, 0.3, 0.07, "low")],
  anal=[(0.55, 0.3, 0.06, "low")], caudal=("rounded", 0.07), pectoral=(0.07, -0.1, "round"), pelvic=(0.25, 0.08),
  eye=(0.1, 0.45, 0.022))
S("MediterraneanMoray", "Mediterranean Moray", "Muraena helena", 1.3, ["mediterranean"], "marine", "eel",
  ("#3B2C24", "#4D3A2F", "#5A4636"), ["long, snake-like body with no pectoral fins", "dark brown with yellow-white spots",
  "sharp teeth in an open mouth", "hides in rocky crevices"], NONE, depth=0.08,
  marks=[("spots", 0.35, "#E8C86A", 0.1, 0.98, 0.05, 0.98)], dorsal=[(0.12, 0.86, 0.025, "long")],
  anal=[(0.5, 0.48, 0.02, "long")], caudal=("pointed", 0.05), teeth=True, eye=(0.03, 0.4, 0.01))
S("Salema", "Salema", "Sarpa salpa", 0.35, ["mediterranean", "south-atlantic"], "marine", "compressed",
  ("#8C98A0", "#B9C2C7", "#E2E6E8"), ["10-11 golden-yellow stripes along the sides", "grazes on seaweed", "forked tail",
  "swims in schools in shallow rocky water"], CTE, depth=0.32,
  marks=[("stripe", v, 0.03, "#E3BE3E", 0.1, 0.95) for v in (0.82, 0.7, 0.58, 0.46, 0.34)],
  dorsal=[(0.25, 0.5, 0.06, "long")], anal=[(0.65, 0.16, 0.05, "round")], caudal=("forked", 0.11),
  pectoral=(0.08, -0.2), pelvic=(0.3, 0.05), eye=(0.1, 0.4, 0.022))
S("OrnateWrasse", "Ornate Wrasse", "Thalassoma pavo", 0.2, ["mediterranean"], "marine", "streamlined",
  ("#2E9E8A", "#3EB59C", "#5CC4A8"), ["bright green with a red-and-blue band behind the head (males)", "blue lines on the head",
  "long dorsal fin", "one of the most colorful Mediterranean fish"], CYC, depth=0.24,
  marks=[("band", 0.33, 0.38, "#C8432E", 0.2, 0.95), ("stripe", 0.62, 0.05, "#3A6FD8", 0.02, 0.22)],
  dorsal=[(0.22, 0.62, 0.05, "long")], anal=[(0.55, 0.32, 0.045, "long")], caudal=("lyre", 0.09),
  pectoral=(0.08, 0.0), eye=(0.08, 0.4, 0.02))

# ======================= RED SEA =======================
S("RedLionfish", "Red Lionfish", "Pterois volitans", 0.35, ["red-sea", "coral-triangle", "caribbean"], "marine", "compressed",
  ("#B3452F", "#D9A592", "#F1E3D7"), ["red-and-white zebra stripes", "long, venomous dorsal spines",
  "huge fan-like pectoral fins", "invasive in the Caribbean and the Mediterranean"], CTE, depth=0.3,
  marks=[("bars", 2, "#8E2A1C", 0.05, 1.0, 0.05, 0.95)], dorsal=[(0.15, 0.5, 0.2, "spiny"), (0.62, 0.18, 0.08, "round")],
  anal=[(0.62, 0.16, 0.07, "round")], caudal=("rounded", 0.1), pectoral=(0.2, -0.2, "wing", "#D9A592"),
  pelvic=(0.3, 0.08), eye=(0.1, 0.45, 0.02))
S("HumpheadWrasse", "Humphead Wrasse", "Cheilinus undulatus", 2.0, ["red-sea", "coral-triangle", "indian-ocean"], "marine", "heavy",
  ("#2F7F6A", "#3E9A80", "#5EB79A"), ["big bump on the forehead", "thick lips", "green with wavy lines on the face",
  "one of the largest reef fish (up to 2 m), endangered"], CYC, hump=1.4,
  marks=[("check", "#2A6D5B", 0.25, 0.9, 0.15, 0.9), ("stripe", 0.55, 0.04, "#E0B24A", 0.0, 0.14)],
  dorsal=[(0.25, 0.55, 0.08, "long")], anal=[(0.62, 0.18, 0.07, "round")], caudal=("rounded", 0.1),
  pectoral=(0.1, -0.1, "round"), pelvic=(0.28, 0.06), eye=(0.09, 0.4, 0.016))
S("PicassoTriggerfish", "Picasso Triggerfish", "Rhinecanthus assasi", 0.3, ["red-sea"], "marine", "compressed",
  ("#B6A27A", "#E9E3D4", "#F7F4EC"), ["bold pattern of black, yellow and blue", "a locking first dorsal spine (the 'trigger')",
  "swims by waving its dorsal and anal fins", "strong teeth for crushing shells"], CTE, depth=0.38,
  marks=[("band", 0.55, 0.75, "#2B2A28", 0.25, 0.6), ("stripe", 0.58, 0.03, "#3C77C9", 0.02, 0.25),
         ("band", 0.0, 0.08, "#E8B53A", 0.4, 0.55)],
  dorsal=[(0.3, 0.08, 0.08, "tri"), (0.6, 0.22, 0.08, "round")], anal=[(0.62, 0.2, 0.075, "round")],
  caudal=("truncate", 0.09), pectoral=(0.06, -0.1, "round"), eye=(0.2, 0.55, 0.02))
S("MaskedButterflyfish", "Masked Butterflyfish", "Chaetodon semilarvatus", 0.23, ["red-sea"], "marine", "disc",
  ("#F2C430", "#F5CE40", "#F7D964"), ["bright golden yellow", "blue-grey 'mask' around the eye", "thin orange vertical lines",
  "deep, flat, disc-shaped body"], CTE, depth=0.7,
  marks=[("band", 0.08, 0.17, "#3D5A9C", 0.45, 0.75), ("bars", 2, "#E39A2A", 0.0, 1.0, 0.25, 0.9)],
  dorsal=[(0.2, 0.6, 0.1, "long")], anal=[(0.55, 0.3, 0.1, "round")], caudal=("rounded", 0.06),
  pectoral=(0.06, -0.1, "round"), pelvic=(0.3, 0.06), eye=(0.12, 0.3, 0.018))
S("BluespottedRibbontailRay", "Bluespotted Ribbontail Ray", "Taeniura lymma", 0.7, ["red-sea", "coral-triangle", "indian-ocean"], "marine", "ray",
  ("#C8A85A", "#C8A85A", "#F1EEE6"), ["oval disc with bright blue spots", "blue stripes along the tail", "venomous tail spine",
  "rests on sand near reefs"], PLA, width=0.45, lo=0.5, hi=0.5,
  marks=[("spots", 0.28, "#3A7FD5", 0.5, 1.0, 0.05, 0.62), ("band", 0.66, 1.0, "#3A7FD5", 0.5, 1.0)],
  stinger=True, eye=(0.12, 0.0, 0.016))

# ======================= CARIBBEAN & GULF OF MEXICO =======================
S("QueenAngelfish", "Queen Angelfish", "Holacanthus ciliaris", 0.4, ["caribbean"], "marine", "disc",
  ("#1F6FB0", "#E7C23A", "#F2D35A"), ["blue 'crown' spot on the forehead", "yellow-blue body edged in electric blue",
  "bright yellow tail", "long trailing tips on the dorsal and anal fins"], CTE, depth=0.62,
  marks=[("band", 0.1, 0.17, "#1E3D8C", 0.86, 1.0)], dorsal=[(0.25, 0.62, 0.12, "long", "#2D7FC8")],
  anal=[(0.5, 0.42, 0.12, "long", "#2D7FC8")], caudal=("truncate", 0.08, "#F2D35A"), pectoral=(0.07, -0.1, "round", "#F2D35A"),
  pelvic=(0.3, 0.07), eye=(0.12, 0.4, 0.018))
S("StoplightParrotfish", "Stoplight Parrotfish", "Sparisoma viride", 0.6, ["caribbean"], "marine", "heavy",
  ("#1F8F6E", "#2DA67F", "#9AD3B2"), ["beak of fused teeth for scraping algae off coral", "yellow spot at the top of the gill cover",
  "changes color and sex as it grows", "its droppings help make white sand"], CYC, depth=0.3,
  marks=[("band", 0.17, 0.22, "#F2C53A", 0.65, 0.8), ("band", 0.9, 1.0, "#F2C53A", 0.2, 0.8)],
  dorsal=[(0.25, 0.6, 0.05, "low")], anal=[(0.62, 0.22, 0.05, "low")], caudal=("emarginate", 0.1),
  pectoral=(0.08, 0.0), pelvic=(0.3, 0.05), beak=True, eye=(0.1, 0.5, 0.016))
S("NassauGrouper", "Nassau Grouper", "Epinephelus striatus", 0.9, ["caribbean"], "marine", "heavy",
  ("#8E7A62", "#B7A68D", "#E1D7C6"), ["5 dark brown vertical bars", "black saddle spot on top of the tail stalk",
  "dark 'tuning fork' line from snout to dorsal fin", "critically endangered from fishing at spawning gatherings"], CTE,
  marks=[("bars", 3, "#4A3B2E", 0.2, 0.96, 0.15, 0.85), ("band", 0.86, 0.94, INKC, 0.7, 1.0)],
  dorsal=[(0.25, 0.6, 0.08, "long")], anal=[(0.62, 0.14, 0.07, "round")], caudal=("rounded", 0.09),
  pectoral=(0.1, -0.2, "round"), pelvic=(0.25, 0.06), eye=(0.1, 0.5, 0.018))
S("RedSnapper", "Red Snapper", "Lutjanus campechanus", 0.8, ["caribbean"], "marine", "compressed",
  ("#C83A36", "#E05A50", "#F2B3A6"), ["pinkish-red all over", "pointed snout and triangular head", "red eye",
  "long, continuous dorsal fin"], CTE, depth=0.34,
  dorsal=[(0.28, 0.5, 0.09, "spiny")], anal=[(0.62, 0.12, 0.07, "round")], caudal=("emarginate", 0.1),
  pectoral=(0.12, -0.2), pelvic=(0.3, 0.06), eye=(0.1, 0.5, 0.02))
S("Tarpon", "Tarpon", "Megalops atlanticus", 2.0, ["caribbean", "south-atlantic"], "both", "streamlined",
  ("#4F6E7E", "#D9E2E7", "#F5F7F8"), ["huge, mirror-like silver scales", "last dorsal ray stretched into a long thread",
  "upturned mouth with a bony jaw", "can gulp air from the surface"], CYC, depth=0.24, snout_z=-0.3,
  marks=[("check", "#C4CED4", 0.2, 0.75, 0.15, 0.9)], dorsal=[(0.45, 0.12, 0.12, "filament")],
  anal=[(0.68, 0.14, 0.07, "tri")], caudal=("deepfork", 0.12), pectoral=(0.1, -0.5), pelvic=(0.42, 0.05),
  eye=(0.08, 0.3, 0.02))
S("WhaleShark", "Whale Shark", "Rhincodon typus", 12.0, ["caribbean", "indian-ocean", "coral-triangle"], "marine", "shark",
  ("#3E5163", "#4D6376", "#E4E8EB"), ["the largest fish in the world (12 m or more)", "white spots and pale stripes on a dark back",
  "very wide, flat mouth at the front of the head", "filters plankton, harmless to people"], PLA, width=0.22,
  marks=[("spots", 0.32, "#F1F4F6", 0.45, 1.0, 0.08, 0.9), ("bars", 3, "#9FB0BE", 0.55, 0.95, 0.15, 0.85)],
  dorsal=[(0.42, 0.14, 0.12, "tri"), (0.72, 0.05, 0.04, "tri")], caudal=("lunate", 0.13), pectoral=(0.18, -0.4),
  pelvic=(0.6, 0.05), slits=5, shark_eye=True, gill="none", keel=True, eye=(0.05, 0.1, 0.008))
S("SouthernStingray", "Southern Stingray", "Hypanus americanus", 1.5, ["caribbean"], "marine", "ray",
  ("#6B6253", "#6B6253", "#F2EFE8"), ["diamond-shaped disc", "sharp, venomous spine on a whip-like tail",
  "buries itself in sand with just its eyes showing", "grey-brown on top, white underneath"], PLA, lo=0.5, hi=0.5,
  stinger=True, eye=(0.12, 0.0, 0.012))

# ======================= INDO-PACIFIC REEFS =======================
S("MoorishIdol", "Moorish Idol", "Zanclus cornutus", 0.22, ["coral-triangle", "indian-ocean"], "marine", "disc",
  ("#F2E8D0", "#F6EEDA", "#F8F3E6"), ["very tall, flat body", "long white streamer from the dorsal fin",
  "bold black, white and yellow bands", "long, tube-like snout"], CTE, depth=0.7,
  marks=[("band", 0.12, 0.3, INKC, 0.0, 1.0), ("band", 0.62, 0.8, INKC, 0.0, 1.0), ("band", 0.3, 0.62, "#F2CB3A", 0.55, 1.0),
         ("band", 0.0, 0.07, "#E49A3A", 0.55, 0.75)],
  dorsal=[(0.25, 0.35, 0.12, "filament", "#F6EEDA")], anal=[(0.5, 0.3, 0.12, "long", INKC)], caudal=("truncate", 0.07, INKC),
  pectoral=(0.06, -0.1, "round"), eye=(0.12, 0.4, 0.016))
S("BlacktipReefShark", "Blacktip Reef Shark", "Carcharhinus melanopterus", 1.6, ["coral-triangle", "indian-ocean", "red-sea"], "marine", "shark",
  ("#8B8A80", "#A3A297", "#F1F0EA"), ["black tips on the fins, especially the first dorsal", "pale band along each side",
  "short, rounded snout", "patrols shallow reef flats"], PLA, depth=0.17, width=0.15,
  marks=[("stripe", 0.42, 0.04, "#E8E6DE", 0.3, 0.75)], dorsal=[(0.34, 0.14, 0.12, "tri"), (0.75, 0.05, 0.035, "tri")],
  tips=True, anal=[(0.74, 0.05, 0.03, "tri")], caudal=("heterocercal", 0.12), pectoral=(0.16, -0.4), pelvic=(0.6, 0.05),
  slits=5, shark_eye=True, gill="none", eye=(0.07, 0.4, 0.012))
S("GiantTrevally", "Giant Trevally", "Caranx ignobilis", 1.5, ["coral-triangle", "indian-ocean", "red-sea"], "marine", "fusiform",
  ("#5C6670", "#9AA3AB", "#D9DDE0"), ["steep forehead and deep body", "hard bony scutes along the tail stalk",
  "crescent tail", "silver-grey hunter that works in packs"], CYC, depth=0.32, width=0.14, hump=1.25,
  marks=[("stripe", 0.5, 0.05, "#3E464E", 0.72, 1.0)], dorsal=[(0.3, 0.1, 0.07, "spiny"), (0.45, 0.3, 0.1, "sickle")],
  anal=[(0.5, 0.25, 0.09, "sickle")], caudal=("lunate", 0.13), pectoral=(0.16, -0.1), pelvic=(0.3, 0.05),
  keel=True, eye=(0.09, 0.4, 0.018))
S("EmperorAngelfish", "Emperor Angelfish", "Pomacanthus imperator", 0.4, ["coral-triangle", "indian-ocean", "red-sea"], "marine", "disc",
  ("#1E4FA8", "#2558B5", "#2E62C0"), ["blue body with thin yellow horizontal stripes", "black 'mask' over the eyes",
  "yellow tail", "young ones look different: blue with white rings"], CTE, depth=0.62,
  marks=[("stripe", v, 0.035, "#F2C93A", 0.22, 0.95) for v in (0.2, 0.34, 0.48, 0.62, 0.76, 0.9)] +
        [("band", 0.08, 0.15, INKC, 0.5, 0.8), ("band", 0.18, 0.24, "#141A2C", 0.0, 0.62)],
  dorsal=[(0.25, 0.6, 0.1, "long")], anal=[(0.52, 0.4, 0.09, "long")], caudal=("rounded", 0.07, "#F2C93A"),
  pectoral=(0.06, -0.1, "round"), pelvic=(0.3, 0.07), eye=(0.12, 0.4, 0.018))
S("ReefMantaRay", "Reef Manta Ray", "Mobula alfredi", 4.0, ["coral-triangle", "indian-ocean"], "marine", "ray",
  ("#1B1F25", "#1B1F25", "#EEF0F1"), ["huge triangular 'wings' (pectoral fins)", "two head fins that unroll to funnel food",
  "black on top, white belly with dark spots", "filter feeds on plankton; no stinging spine"], PLA, width=0.9, depth=0.08,
  lo=0.5, hi=0.5, marks=[("spots", 0.2, "#3A3F46", 0.0, 0.5, 0.1, 0.6)], horns=True, eye=(0.12, 0.0, 0.01))
S("MandarinFish", "Mandarinfish", "Synchiropus splendidus", 0.06, ["coral-triangle"], "marine", "heavy",
  ("#2F6FCC", "#E2742E", "#2F9F6E"), ["swirling blue, orange and green pattern", "no scales: slimy skin",
  "large first dorsal fin in males", "tiny, shy reef fish"], NONE, depth=0.22, width=0.2,
  marks=[("check", "#2F6FCC", 0.2, 0.9, 0.08, 0.95), ("spots", 0.25, "#E2742E", 0.0, 1.0, 0.1, 0.9)],
  dorsal=[(0.3, 0.1, 0.12, "tri", "#E2742E"), (0.5, 0.3, 0.07, "round", "#2F6FCC")], anal=[(0.55, 0.3, 0.06, "round", "#2F6FCC")],
  caudal=("rounded", 0.1, "#E2742E"), pectoral=(0.1, -0.3, "round"), eye=(0.08, 0.7, 0.02))

# ======================= INDIAN OCEAN =======================
S("Coelacanth", "Coelacanth", "Latimeria chalumnae", 1.8, ["indian-ocean"], "marine", "heavy",
  ("#2C3E59", "#34486A", "#40557A"), ["fleshy, limb-like lobed fins", "3-lobed tail with a small middle tassel",
  "deep blue with white spots", "a 'living fossil' once thought extinct"], "cosmoid (thick, ancient scales)", depth=0.26,
  marks=[("spots", 0.12, "#E6EBF2", 0.15, 0.95, 0.1, 0.9)], dorsal=[(0.3, 0.1, 0.1, "tri"), (0.6, 0.1, 0.07, "round")],
  anal=[(0.62, 0.1, 0.07, "round")], caudal=("tri3", 0.12), pectoral=(0.12, -0.3, "round"), pelvic=(0.45, 0.08),
  eye=(0.1, 0.45, 0.022))
S("Sailfish", "Indo-Pacific Sailfish", "Istiophorus platypterus", 3.0, ["indian-ocean", "coral-triangle", "caribbean"], "marine", "streamlined",
  ("#24395E", "#6C83A6", "#E3E8EF"), ["huge sail-like dorsal fin", "long, round bill", "blue bars and spots on the sides",
  "one of the fastest fish in the ocean"], CYC, depth=0.16,
  marks=[("bars", 3, "#4F8FD8", 0.4, 0.75, 0.25, 0.9)], snout=("bill", 0.25), dorsal=[(0.12, 0.5, 0.28, "sail", "#2F5FA0")],
  anal=[(0.6, 0.1, 0.06, "sickle")], caudal=("lunate", 0.13), pectoral=(0.12, -0.5), pelvic=(0.3, 0.12), keel=True,
  eye=(0.06, 0.3, 0.014))
S("IndianMackerel", "Indian Mackerel", "Rastrelliger kanagurta", 0.3, ["indian-ocean", "coral-triangle", "red-sea"], "marine", "fusiform",
  ("#3E6C84", "#C9D2D6", "#F2F4F4"), ["5 finlets above and below the tail stalk", "a row of dark spots along the upper side",
  "a thin golden stripe along the side", "an important food fish in South and Southeast Asia"], CYC, width=0.13,
  marks=[("spots", 0.4, "#2A3A44", 0.62, 0.78, 0.12, 0.6), ("stripe", 0.55, 0.03, "#D9C06A", 0.15, 0.9)],
  dorsal=[(0.27, 0.12, 0.07, "tri"), (0.56, 0.07, 0.05, "tri")], anal=[(0.58, 0.07, 0.045, "tri")], finlets=(5, 5),
  finletc="#5C7280", caudal=("deepfork", 0.11), keel=True, pectoral=(0.08, 0.0), pelvic=(0.27, 0.04), eye=(0.08, 0.3, 0.02))
S("YellowfinTuna", "Yellowfin Tuna", "Thunnus albacares", 1.8, ["indian-ocean", "caribbean", "coral-triangle", "south-atlantic", "north-pacific"], "marine", "fusiform",
  ("#1E2D55", "#C9CFD6", "#EEF0F3"), ["very long yellow second dorsal and anal fins", "bright yellow finlets",
  "gold stripe along the side", "torpedo body and crescent tail"], CYC,
  marks=[("stripe", 0.58, 0.04, "#E8C230", 0.1, 0.95)], dorsal=[(0.3, 0.12, 0.08, "spiny", "#E8C230"), (0.46, 0.08, 0.2, "sickle", "#E8C230")],
  anal=[(0.5, 0.08, 0.2, "sickle", "#E8C230")], finlets=(9, 8), caudal=("lunate", 0.14), keel=True, pectoral=(0.14, 0.0),
  pelvic=(0.25, 0.05), eye=(0.08, 0.3, 0.016))

# ======================= NORTH PACIFIC (Alaska to California) =======================
S("ChinookSalmon", "Chinook Salmon", "Oncorhynchus tshawytscha", 1.0, ["north-pacific"], "both", "streamlined",
  ("#3F5E72", "#C7CFD4", "#F1F3F4"), ["black spots on the back and on both lobes of the tail", "black gums at the base of the teeth",
  "small adipose fin", "the largest Pacific salmon"], CYC,
  marks=[("spots", 0.25, "#151A20", 0.62, 0.95, 0.15, 1.0)], **SALMONID)
S("SockeyeSalmon", "Sockeye Salmon", "Oncorhynchus nerka", 0.7, ["north-pacific", "nw-pacific"], "both", "streamlined",
  ("#C8322C", "#D43A30", "#E8D3C8"), ["bright red body and green head when spawning", "males grow a hump and a hooked jaw",
  "small adipose fin", "blue-silver at sea before turning red in rivers"], CYC, hump=1.3, snout_z=0.25,
  marks=[("band", 0.0, 0.2, "#3F7A4A", 0.0, 1.0)], **SALMONID)
S("PacificHalibut", "Pacific Halibut", "Hippoglossus stenolepis", 2.0, ["north-pacific"], "marine", "flatfish",
  ("#4A4C3F", "#5B5D4E", "#6B6D5E"), ["giant right-eyed flatfish", "diamond-shaped body with a crescent-shaped tail",
  "dark mottled top, white underside", "high-arching lateral line"], CYC, blind_white=True, depth=0.42,
  marks=[("spots", 0.3, "#3A3C30", 0.2, 1.0, 0.1, 0.95)], dorsal=[(0.12, 0.74, 0.07, "long")],
  anal=[(0.3, 0.58, 0.065, "long")], caudal=("emarginate", 0.12), pectoral=(0.08, 0.0), eyes_one_side=True, eye=(0.1, 0.55, 0.016))
S("Garibaldi", "Garibaldi", "Hypsypops rubicundus", 0.3, ["north-pacific"], "marine", "compressed",
  ("#F07A1A", "#F2852A", "#F49A45"), ["bright solid orange", "California's state marine fish", "males guard a nest in the kelp",
  "young ones have bright blue spots"], CTE, depth=0.4,
  dorsal=[(0.25, 0.55, 0.09, "long")], anal=[(0.6, 0.22, 0.08, "round")], caudal=("emarginate", 0.1),
  pectoral=(0.08, -0.1, "round"), pelvic=(0.3, 0.06), eye=(0.1, 0.45, 0.02))
S("Lingcod", "Lingcod", "Ophiodon elongatus", 1.2, ["north-pacific"], "marine", "elongate",
  ("#6A6A50", "#8D8C6E", "#D6D3BF"), ["huge mouth with sharp teeth", "long dorsal fin with a deep notch in the middle",
  "mottled brown and green blotches", "some have blue-green flesh"], CYC, depth=0.18, width=0.14,
  marks=[("spots", 0.3, "#4A3F2C", 0.35, 0.95, 0.1, 0.95)], dorsal=[(0.2, 0.28, 0.08, "spiny"), (0.5, 0.4, 0.07, "long")],
  anal=[(0.5, 0.38, 0.06, "long")], caudal=("truncate", 0.09), pectoral=(0.12, -0.3, "round"), pelvic=(0.2, 0.05),
  teeth=True, eye=(0.08, 0.55, 0.016))
S("CopperRockfish", "Copper Rockfish", "Sebastes caurinus", 0.5, ["north-pacific"], "marine", "heavy",
  ("#9C5A2F", "#C07A48", "#E7C9A8"), ["copper-orange with pale blotches", "spiny head and dorsal fin",
  "pale stripe along the rear half of the lateral line", "can live 50 years"], CTE,
  marks=[("stripe", 0.5, 0.05, "#F1E3CF", 0.55, 0.95), ("spots", 0.2, "#7A4220", 0.5, 0.95, 0.15, 0.9)],
  dorsal=[(0.22, 0.42, 0.12, "spiny"), (0.64, 0.18, 0.07, "round")], anal=[(0.62, 0.14, 0.08, "round")],
  caudal=("truncate", 0.09), pectoral=(0.12, -0.2, "round"), pelvic=(0.28, 0.07), eye=(0.1, 0.55, 0.024))
S("LeopardShark", "Leopard Shark", "Triakis semifasciata", 1.5, ["north-pacific"], "marine", "shark",
  ("#9C9686", "#B4AE9E", "#EDEBE4"), ["dark saddles and spots like a leopard", "two dorsal fins of similar size",
  "lives in shallow bays and kelp forests", "harmless to people"], PLA, depth=0.14, width=0.13,
  marks=[("bars", 2, "#2E2A24", 0.62, 1.0, 0.12, 0.95), ("spots", 0.2, "#2E2A24", 0.4, 0.62, 0.1, 0.9)],
  dorsal=[(0.38, 0.1, 0.08, "tri"), (0.64, 0.09, 0.065, "tri")], anal=[(0.68, 0.06, 0.04, "tri")],
  caudal=("heterocercal", 0.11), pectoral=(0.12, -0.3), pelvic=(0.55, 0.05), slits=5, shark_eye=True, gill="none",
  eye=(0.07, 0.4, 0.012))

# ======================= NORTHWEST PACIFIC (Japan, Korea, China) =======================
S("PacificSaury", "Pacific Saury", "Cololabis saira", 0.35, ["nw-pacific", "north-pacific"], "marine", "elongate",
  ("#2E4F86", "#C6D1DC", "#F3F5F7"), ["long, slim body with a small pointed beak", "dorsal and anal fins far back, followed by finlets",
  "blue back, silver belly", "a favorite autumn fish in Japan (sanma)"], CYC, depth=0.1,
  snout=("rostrum", 0.04), dorsal=[(0.7, 0.08, 0.05, "tri")], anal=[(0.7, 0.08, 0.045, "tri")], finlets=(5, 6),
  finletc="#5A6F92", caudal=("forked", 0.1), pectoral=(0.07, 0.0), pelvic=(0.5, 0.03), eye=(0.08, 0.3, 0.016))
S("JapaneseAmberjack", "Japanese Amberjack", "Seriola quinqueradiata", 1.0, ["nw-pacific"], "marine", "fusiform",
  ("#3B6278", "#B9C8CF", "#EEF2F3"), ["yellow stripe from the eye to the tail", "streamlined torpedo body",
  "forked, yellow-tinted tail", "farmed in Japan as hamachi (buri when grown)"], CYC, width=0.15,
  marks=[("stripe", 0.58, 0.035, "#E5C437", 0.08, 1.0)], dorsal=[(0.3, 0.08, 0.05, "spiny"), (0.42, 0.35, 0.07, "low")],
  anal=[(0.6, 0.2, 0.06, "low")], caudal=("forked", 0.12, "#C9B04A"), pectoral=(0.08, -0.2), pelvic=(0.3, 0.05),
  eye=(0.08, 0.35, 0.016))
S("RedSeaBream", "Red Sea Bream (Madai)", "Pagrus major", 0.8, ["nw-pacific"], "marine", "compressed",
  ("#D2605E", "#E58579", "#F6D2C8"), ["pink-red body with tiny blue spots", "deep, oval body",
  "a symbol of good luck and celebration in Japan", "forked tail with a dark edge"], CTE, depth=0.38,
  marks=[("spots", 0.2, "#5DA3E0", 0.45, 0.9, 0.15, 0.8)], dorsal=[(0.25, 0.55, 0.09, "spiny")],
  anal=[(0.62, 0.18, 0.07, "round")], caudal=("forked", 0.12), pectoral=(0.12, -0.2), pelvic=(0.3, 0.06), eye=(0.1, 0.5, 0.02))
S("TigerPuffer", "Tiger Puffer (Fugu)", "Takifugu rubripes", 0.6, ["nw-pacific"], "marine", "puffer",
  ("#3A3A3A", "#6A6A66", "#F3F3F0"), ["can puff up into a ball", "big black spot ringed in white behind the pectoral fin",
  "beak of fused teeth", "contains a deadly toxin; only licensed chefs may prepare it"], NONE,
  marks=[("band", 0.3, 0.4, INKC, 0.45, 0.7), ("spots", 0.2, "#2A2A2A", 0.6, 1.0, 0.1, 0.9)],
  dorsal=[(0.7, 0.08, 0.06, "round")], anal=[(0.7, 0.08, 0.055, "round")], caudal=("truncate", 0.1),
  pectoral=(0.08, 0.0, "round"), beak=True, eye=(0.12, 0.5, 0.022))
S("JapaneseEel", "Japanese Eel", "Anguilla japonica", 0.8, ["nw-pacific"], "both", "eel",
  ("#3A4A35", "#5E6A52", "#E4E1CC"), ["snake-like body", "dorsal fin starts well behind the pectoral fins",
  "spawns far out in the Pacific, grows up in rivers", "endangered by overfishing of young 'glass eels'"], CYC,
  dorsal=[(0.35, 0.62, 0.025, "long")], anal=[(0.5, 0.48, 0.025, "long")], **EEL)
S("ChumSalmon", "Chum Salmon", "Oncorhynchus keta", 0.8, ["nw-pacific", "north-pacific"], "both", "streamlined",
  ("#3E5A4E", "#7E8F6E", "#D9DACB"), ["purple and green 'calico' bars when spawning", "big teeth in breeding males",
  "small adipose fin", "found on both sides of the North Pacific"], CYC,
  marks=[("bars", 3, "#7A3E6E", 0.2, 0.72, 0.2, 0.9)], **SALMONID)

# ======================= SOUTH PACIFIC / HUMBOLDT CURRENT =======================
S("PeruvianAnchoveta", "Peruvian Anchoveta", "Engraulis ringens", 0.2, ["humboldt"], "marine", "streamlined",
  ("#2F5E78", "#C8D6DD", "#F4F7F8"), ["the world's biggest single-species fishery", "silver stripe along the side",
  "overhanging snout and very long mouth", "feeds on plankton in the cold Humboldt Current"], CYC, depth=0.15, snout_z=0.4,
  marks=[("stripe", 0.5, 0.1, "#EEF3F6", 0.12, 1.0)], dorsal=[(0.42, 0.1, 0.06, "tri")], anal=[(0.68, 0.11, 0.03, "low")],
  caudal=("forked", 0.1), pectoral=(0.07, -0.5), pelvic=(0.4, 0.04), eye=(0.06, 0.35, 0.02))
S("ChileanJackMackerel", "Chilean Jack Mackerel", "Trachurus murphyi", 0.6, ["humboldt"], "marine", "fusiform",
  ("#3F5F78", "#B8C6CF", "#EEF2F4"), ["a row of bony scutes along the whole lateral line", "dark spot on the gill cover",
  "forked tail", "huge schools across the South Pacific"], CYC, width=0.14,
  marks=[("stripe", 0.52, 0.035, "#3A4B57", 0.2, 1.0), ("band", 0.15, 0.2, INKC, 0.62, 0.76)],
  dorsal=[(0.3, 0.12, 0.08, "spiny"), (0.46, 0.35, 0.06, "low")], anal=[(0.56, 0.28, 0.05, "low")],
  caudal=("forked", 0.12), pectoral=(0.14, -0.1), pelvic=(0.3, 0.05), eye=(0.08, 0.35, 0.022))
S("OrangeRoughy", "Orange Roughy", "Hoplostethus atlanticus", 0.5, ["humboldt", "south-atlantic"], "marine", "heavy",
  ("#D2552C", "#E06A3E", "#F2A26E"), ["brick-red to orange body", "big bony head with large eyes",
  "can live over 100 years in the deep sea", "slow growth makes it easy to overfish"], CTE, depth=0.36, width=0.15,
  dorsal=[(0.4, 0.25, 0.08, "spiny")], anal=[(0.62, 0.14, 0.06, "round")], caudal=("forked", 0.1),
  pectoral=(0.08, -0.1), pelvic=(0.3, 0.05), eye=(0.1, 0.4, 0.03))

# ======================= SOUTH ATLANTIC & WEST AFRICA =======================
S("Snoek", "Snoek", "Thyrsites atun", 1.0, ["south-atlantic", "humboldt"], "marine", "elongate",
  ("#3D4F63", "#A7B4C0", "#E6EBEF"), ["long, slender silver body", "long, low spiny dorsal fin",
  "small finlets near the tail", "sharp, fang-like teeth"], CYC,
  dorsal=[(0.15, 0.45, 0.05, "low"), (0.62, 0.08, 0.04, "tri")], anal=[(0.62, 0.08, 0.035, "tri")], finlets=(5, 5),
  finletc="#6A7B8C", caudal=("forked", 0.1), pectoral=(0.07, 0.0), teeth=True, eye=(0.07, 0.4, 0.016))
S("CapeHake", "Cape Hake", "Merluccius capensis", 0.8, ["south-atlantic"], "marine", "streamlined",
  ("#6E7682", "#B9C0C8", "#EEF0F2"), ["long, silvery grey body", "short first dorsal fin, long second dorsal and anal fins",
  "big mouth with sharp teeth", "South Africa's most valuable fishery"], CYC,
  dorsal=[(0.25, 0.1, 0.08, "tri"), (0.4, 0.5, 0.05, "long")], anal=[(0.42, 0.48, 0.045, "long")],
  caudal=("truncate", 0.08), pectoral=(0.1, 0.0), pelvic=(0.2, 0.04), teeth=True, eye=(0.08, 0.45, 0.02))
S("BlueShark", "Blue Shark", "Prionace glauca", 3.0, ["south-atlantic", "north-atlantic", "north-pacific", "indian-ocean", "mediterranean"], "marine", "shark",
  ("#2A55A8", "#3E6CC0", "#F0F2F5"), ["bright indigo-blue back and white belly", "very long, narrow pectoral fins",
  "slender body with a long, pointed snout", "crosses whole oceans"], PLA, depth=0.14, width=0.13,
  dorsal=[(0.38, 0.12, 0.1, "tri"), (0.75, 0.04, 0.03, "tri")], anal=[(0.75, 0.04, 0.03, "tri")],
  caudal=("heterocercal", 0.13), pectoral=(0.26, -0.3), pelvic=(0.6, 0.05), slits=5, shark_eye=True, gill="none",
  eye=(0.06, 0.4, 0.012))
S("SandTigerShark", "Sand Tiger Shark", "Carcharias taurus", 3.0, ["south-atlantic", "north-atlantic", "indian-ocean"], "marine", "shark",
  ("#8A7F68", "#A39880", "#E9E5DA"), ["ragged teeth that stick out even with the mouth closed", "two dorsal fins of nearly equal size",
  "brown spots on a sandy body", "gulps air to float still in the water"], PLA, depth=0.2,
  marks=[("spots", 0.2, "#6A5E48", 0.45, 0.95, 0.15, 0.9)], dorsal=[(0.45, 0.12, 0.09, "tri"), (0.66, 0.1, 0.08, "tri")],
  anal=[(0.68, 0.08, 0.06, "tri")], caudal=("heterocercal", 0.13), pectoral=(0.14, -0.4), pelvic=(0.58, 0.06),
  slits=5, shark_eye=True, gill="none", teeth=True, eye=(0.06, 0.4, 0.01))
S("RoundSardinella", "Round Sardinella", "Sardinella aurita", 0.25, ["south-atlantic", "mediterranean", "caribbean"], "marine", "streamlined",
  ("#2F6286", "#D4DEE6", "#F5F7F8"), ["the most important food fish for West African coastal communities",
  "thin golden line along the side", "single dorsal fin in the middle", "forked tail"], CYC, depth=0.2, width=0.09,
  marks=[("stripe", 0.62, 0.025, "#E1C04A", 0.12, 0.95)], dorsal=[(0.42, 0.12, 0.08, "tri")], anal=[(0.72, 0.1, 0.03, "low")],
  pelvic=(0.47, 0.04), caudal=("forked", 0.11), pectoral=(0.08, -0.5), eye=(0.07, 0.3, 0.022))

# ======================= SOUTHERN OCEAN =======================
S("AntarcticToothfish", "Antarctic Toothfish", "Dissostichus mawsoni", 1.8, ["southern-ocean"], "marine", "heavy",
  ("#4F565C", "#6E767C", "#B9BEC1"), ["antifreeze proteins in its blood", "two dorsal fins", "large mouth and big eyes",
  "top fish predator of the Ross Sea"], CTE, depth=0.22,
  dorsal=[(0.3, 0.15, 0.08, "spiny"), (0.5, 0.35, 0.06, "long")], anal=[(0.5, 0.35, 0.055, "long")],
  caudal=("truncate", 0.09), pectoral=(0.12, -0.1, "round"), pelvic=(0.28, 0.06), eye=(0.08, 0.5, 0.022))
S("PatagonianToothfish", "Patagonian Toothfish", "Dissostichus eleginoides", 1.8, ["southern-ocean", "humboldt"], "marine", "heavy",
  ("#5D5E61", "#77787B", "#BDBEC0"), ["sold in restaurants as 'Chilean sea bass'", "lives 1-3 km deep", "two dorsal fins",
  "can live about 50 years"], CTE, depth=0.22,
  dorsal=[(0.3, 0.15, 0.08, "spiny"), (0.5, 0.35, 0.06, "long")], anal=[(0.5, 0.35, 0.055, "long")],
  caudal=("truncate", 0.09), pectoral=(0.12, -0.1, "round"), pelvic=(0.28, 0.06), eye=(0.08, 0.5, 0.024))
S("MackerelIcefish", "Mackerel Icefish", "Champsocephalus gunnari", 0.5, ["southern-ocean"], "marine", "elongate",
  ("#B9C2B6", "#D9DED6", "#F2F4EF"), ["see-through blood with no red blood cells", "pale, almost translucent body",
  "long, duck-like snout", "lives in water below 0 °C"], NONE, depth=0.13,
  marks=[("bars", 3, "#9AA597", 0.55, 0.95, 0.2, 0.9)], snout=("rostrum", 0.06),
  dorsal=[(0.3, 0.12, 0.1, "tri"), (0.48, 0.35, 0.05, "long")], anal=[(0.5, 0.35, 0.05, "long")],
  caudal=("forked", 0.09), pectoral=(0.1, 0.0, "round"), pelvic=(0.2, 0.08), eye=(0.1, 0.55, 0.024))
S("AntarcticSilverfish", "Antarctic Silverfish", "Pleuragramma antarcticum", 0.25, ["southern-ocean"], "marine", "streamlined",
  ("#9FAAB4", "#D9E0E6", "#F4F6F8"), ["small silver fish, the 'sardine' of Antarctica", "eaten by penguins, seals and whales",
  "lays its eggs under the sea ice", "has no swim bladder: fat helps it float"], CYC, depth=0.16,
  dorsal=[(0.35, 0.1, 0.05, "tri"), (0.5, 0.25, 0.04, "low")], anal=[(0.52, 0.3, 0.04, "low")],
  caudal=("forked", 0.09), pectoral=(0.08, 0.0), pelvic=(0.3, 0.04), eye=(0.08, 0.4, 0.024))

# ======================= GREAT LAKES =======================
S("LakeTrout", "Lake Trout", "Salvelinus namaycush", 0.9, ["great-lakes"], "freshwater", "streamlined",
  ("#3F4D42", "#6F7D6E", "#E8E6DA"), ["light cream spots all over a dark body", "deeply forked tail (unlike other chars)",
  "small adipose fin", "lives in cold, deep lakes"], CYC,
  marks=[("spots", 0.35, "#E8E2C6", 0.3, 1.0, 0.1, 1.0)], **mix(SALMONID, caudal=("deepfork", 0.1)))
S("Walleye", "Walleye", "Sander vitreus", 0.7, ["great-lakes", "mississippi"], "freshwater", "streamlined",
  ("#7A7A3A", "#C2B66A", "#EDE8D2"), ["big, glassy eyes that see in dim water", "2 separate dorsal fins, the first spiny",
  "white tip on the lower lobe of the tail", "sharp teeth"], CTE,
  marks=[("bars", 3, "#4C4A22", 0.62, 1.0, 0.15, 0.85)], teeth=True, **mix(PERCH, eye=(0.08, 0.4, 0.026)))
S("YellowPerch", "Yellow Perch", "Perca flavescens", 0.3, ["great-lakes", "mississippi"], "freshwater", "streamlined",
  ("#5E6F2E", "#D9BE3A", "#F1ECD1"), ["6-8 dark vertical bars on a yellow body", "2 separate dorsal fins (spiny, then soft)",
  "orange-red lower fins at spawning time", "travels in schools"], CTE, depth=0.25,
  marks=[("bars", 2, "#3E4720", 0.35, 1.0, 0.15, 0.9)], **mix(PERCH, pelvic=(0.27, 0.06, "#E0742E")))
S("LakeSturgeon", "Lake Sturgeon", "Acipenser fulvescens", 1.8, ["great-lakes", "mississippi"], "freshwater", "elongate",
  ("#5E5A4E", "#7B7766", "#E3DED0"), ["5 rows of bony plates (scutes) instead of scales", "4 barbels under a pointed snout",
  "shark-like tail with a longer upper lobe", "can live over 150 years"], "scutes (bony plates)",
  marks=[("stripe", 0.96, 0.04, "#3A372E", 0.1, 0.9), ("stripe", 0.55, 0.04, "#3A372E", 0.15, 0.9)], **STURGEON)
S("SeaLamprey", "Sea Lamprey", "Petromyzon marinus", 0.8, ["great-lakes", "north-atlantic"], "both", "eel",
  ("#5F5A48", "#7B7458", "#C9C2A8"), ["round, sucking mouth full of teeth, but no jaws", "7 gill openings in a row",
  "no paired fins", "invasive in the Great Lakes, where it feeds on lake trout"], NONE,
  marks=[("spots", 0.25, "#3E3A2C", 0.4, 1.0, 0.1, 0.95)], dorsal=[(0.55, 0.15, 0.03, "round"), (0.72, 0.22, 0.04, "round")],
  caudal=("pointed", 0.05), gill="none", slits=7, slit_h=0.25, lamprey=True, eye=(0.05, 0.45, 0.01))
S("SmallmouthBass", "Smallmouth Bass", "Micropterus dolomieu", 0.5, ["great-lakes", "mississippi"], "freshwater", "fusiform",
  ("#6B5F35", "#9C8C55", "#E3DCC2"), ["bronze-brown with faint vertical bars", "mouth ends below the eye, not past it",
  "dorsal fin joined with a shallow notch", "red-orange eyes"], CTE, depth=0.27, width=0.15,
  marks=[("bars", 2, "#4E4426", 0.35, 0.96, 0.2, 0.9)], dorsal=[(0.3, 0.5, 0.09, "spiny")], anal=[(0.6, 0.14, 0.07, "round")],
  caudal=("emarginate", 0.1), pectoral=(0.09, -0.2), pelvic=(0.3, 0.06), eye=(0.08, 0.4, 0.02))
S("Muskellunge", "Muskellunge", "Esox masquinongy", 1.3, ["great-lakes", "mississippi"], "freshwater", "elongate",
  ("#6E7550", "#A7AD86", "#E6E6D6"), ["dorsal and anal fins far back near the tail", "duck-bill snout full of teeth",
  "dark bars or spots on a light body", "pointed tail lobes (a pike's are rounder)"], CYC,
  marks=[("bars", 2, "#4A4E33", 0.3, 0.96, 0.15, 0.95)], snout=("rostrum", 0.04), dorsal=[(0.72, 0.12, 0.08, "round")],
  anal=[(0.74, 0.11, 0.07, "round")], caudal=("forked", 0.1), pectoral=(0.08, -0.4), pelvic=(0.5, 0.05), teeth=True,
  eye=(0.1, 0.5, 0.016))
S("RoundGoby", "Round Goby", "Neogobius melanostomus", 0.15, ["great-lakes", "european-rivers"], "both", "heavy",
  ("#6E6550", "#8E8468", "#D8D2BE"), ["black spot on the first dorsal fin", "pelvic fins joined into a suction disc",
  "frog-like face with eyes on top", "invasive in the Great Lakes; native to the Black and Caspian seas"], CTE, depth=0.2, width=0.2,
  marks=[("spots", 0.3, "#4A4232", 0.3, 1.0, 0.1, 0.95)], dorsal=[(0.3, 0.14, 0.09, "round", INKC), (0.5, 0.35, 0.07, "long")],
  anal=[(0.55, 0.3, 0.06, "long")], caudal=("rounded", 0.1), pectoral=(0.12, -0.3, "round"), pelvic=(0.25, 0.08),
  eye=(0.08, 0.8, 0.02))
S("LakeWhitefish", "Lake Whitefish", "Coregonus clupeaformis", 0.5, ["great-lakes"], "freshwater", "streamlined",
  ("#7D8A93", "#CDD4D9", "#F2F4F5"), ["small head with an overhanging snout", "humped back in big adults",
  "small adipose fin", "important food fish of the Great Lakes"], CYC, hump=1.3, snout_z=0.3, **SALMONID)

# ======================= MISSISSIPPI RIVER =======================
S("Paddlefish", "American Paddlefish", "Polyodon spathula", 1.5, ["mississippi"], "freshwater", "elongate",
  ("#5A6A72", "#7D8C94", "#DDE2E5"), ["long, paddle-shaped snout covered in sensors", "huge mouth that filters plankton",
  "smooth skin with almost no scales", "shark-like tail"], NONE, depth=0.16, snout=("paddle", 0.35),
  dorsal=[(0.66, 0.1, 0.07, "tri")], anal=[(0.68, 0.1, 0.06, "tri")], caudal=("heterocercal", 0.12),
  pectoral=(0.1, -0.5), pelvic=(0.5, 0.05), gill_t=0.2, eye=(0.06, 0.2, 0.008))
S("ChannelCatfish", "Channel Catfish", "Ictalurus punctatus", 0.7, ["mississippi", "great-lakes"], "freshwater", "catfish",
  ("#6D7A86", "#A3AEB8", "#EEF0F2"), ["8 barbels ('whiskers') around the mouth", "deeply forked tail",
  "adipose fin and smooth skin with no scales", "scattered black spots on young fish"], NONE,
  marks=[("spots", 0.15, "#2A323A", 0.45, 0.9, 0.15, 0.85)], barbels=[("whisker", 8, 0.12)],
  dorsal=[(0.3, 0.08, 0.09, "tri"), (0.75, 0.06, 0.04, "adipose")], anal=[(0.6, 0.22, 0.05, "round")],
  caudal=("deepfork", 0.1), pectoral=(0.1, -0.5), pelvic=(0.45, 0.05), dorsal_spines=True, **CATFISH)
S("AlligatorGar", "Alligator Gar", "Atractosteus spatula", 2.5, ["mississippi"], "freshwater", "elongate",
  ("#5E6448", "#7B8160", "#D8D6C2"), ["broad, alligator-like snout with two rows of teeth", "armor of hard, diamond-shaped scales",
  "dorsal and anal fins far back near the tail", "can breathe air"], GAN,
  marks=[("check", "#4E5339", 0.3, 0.96, 0.1, 0.95)], snout=("rostrum", 0.12), dorsal=[(0.74, 0.1, 0.07, "round")],
  anal=[(0.74, 0.1, 0.06, "round")], caudal=("rounded", 0.09), pectoral=(0.08, -0.5), pelvic=(0.5, 0.05), teeth=True,
  eye=(0.12, 0.5, 0.012))
S("LargemouthBass", "Largemouth Bass", "Micropterus salmoides", 0.6, ["mississippi", "great-lakes"], "freshwater", "fusiform",
  ("#4E6A35", "#9AAE6E", "#E6E8D2"), ["upper jaw reaches past the back of the eye", "dark, blotchy stripe along the side",
  "deep notch between the spiny and soft dorsal fins", "the most popular sport fish in the US"], CTE, depth=0.27, width=0.15,
  snout_z=-0.1, marks=[("stripe", 0.5, 0.07, "#2E3E1E", 0.1, 0.95)],
  dorsal=[(0.28, 0.2, 0.09, "spiny"), (0.5, 0.2, 0.08, "round")], anal=[(0.6, 0.14, 0.07, "round")],
  caudal=("emarginate", 0.1), pectoral=(0.09, -0.2), pelvic=(0.3, 0.06), eye=(0.08, 0.45, 0.018))
S("Bluegill", "Bluegill", "Lepomis macrochirus", 0.2, ["mississippi", "great-lakes"], "freshwater", "disc",
  ("#3E5A6E", "#7E8E6A", "#E9C45A"), ["dark blue-black 'ear' flap on the gill cover", "round, flat body",
  "orange-yellow breast", "dark spot at the back of the dorsal fin"], CTE, depth=0.55,
  marks=[("band", 0.16, 0.21, "#141E2A", 0.55, 0.72), ("bars", 3, "#56664E", 0.4, 0.95, 0.25, 0.85)],
  dorsal=[(0.3, 0.5, 0.09, "spiny")], anal=[(0.6, 0.2, 0.08, "round")], caudal=("emarginate", 0.08),
  pectoral=(0.1, -0.1), pelvic=(0.3, 0.06), eye=(0.1, 0.45, 0.022))
S("SilverCarp", "Silver Carp", "Hypophthalmichthys molitrix", 0.9, ["mississippi"], "freshwater", "heavy",
  ("#7E8C94", "#D1D8DC", "#F3F5F6"), ["eyes set low on the head", "upturned mouth",
  "leaps out of the water when startled by boats", "invasive in the Mississippi; native to China"], CYC, depth=0.26, snout_z=-0.3,
  dorsal=[(0.45, 0.1, 0.08, "tri")], anal=[(0.66, 0.14, 0.06, "tri")], caudal=("forked", 0.11),
  pectoral=(0.1, -0.5), pelvic=(0.42, 0.05), eye=(0.08, -0.3, 0.016))

# ======================= AMAZON RIVER =======================
S("Arapaima", "Arapaima (Pirarucu)", "Arapaima gigas", 3.0, ["amazon"], "freshwater", "elongate",
  ("#4E5A48", "#6F7A62", "#B5BDA6"), ["one of the biggest freshwater fish (up to 3 m)", "red-edged scales toward the tail",
  "dorsal and anal fins far back near the tail", "comes up to breathe air every 10-20 minutes"], CYC, depth=0.16, width=0.15,
  marks=[("check", "#B8392E", 0.0, 0.75, 0.6, 1.0)], dorsal=[(0.62, 0.3, 0.06, "long")], anal=[(0.64, 0.28, 0.06, "long")],
  caudal=("rounded", 0.09, "#B8392E"), pectoral=(0.08, -0.4), pelvic=(0.45, 0.05), eye=(0.06, 0.4, 0.012))
S("RedBelliedPiranha", "Red-bellied Piranha", "Pygocentrus nattereri", 0.3, ["amazon"], "freshwater", "compressed",
  ("#7A8590", "#A9B3BB", "#D8402E"), ["red-orange belly", "jutting lower jaw with razor-sharp triangular teeth",
  "small adipose fin", "deep, flat body"], CYC, depth=0.5, snout_z=-0.4, lo=0.36,
  marks=[("spots", 0.25, "#D9E0E6", 0.45, 0.9, 0.2, 0.9)], dorsal=[(0.45, 0.14, 0.1, "tri"), (0.75, 0.05, 0.04, "adipose")],
  anal=[(0.55, 0.3, 0.07, "long")], caudal=("forked", 0.1, INKC), pectoral=(0.08, -0.4), pelvic=(0.35, 0.05),
  teeth=True, eye=(0.1, 0.4, 0.02))
S("Tambaqui", "Tambaqui", "Colossoma macropomum", 0.9, ["amazon"], "freshwater", "compressed",
  ("#4E5240", "#8C8A5E", "#2B2B2A"), ["eats fruits and seeds that fall into flooded forests", "dark belly and fins",
  "teeth like human molars", "a big cousin of the piranhas"], CYC, depth=0.48,
  dorsal=[(0.42, 0.14, 0.1, "tri"), (0.76, 0.05, 0.04, "adipose")], anal=[(0.6, 0.25, 0.07, "long")],
  caudal=("forked", 0.11, "#2B2B2A"), pectoral=(0.1, -0.4), pelvic=(0.35, 0.05), eye=(0.1, 0.4, 0.016))
S("ElectricEel", "Electric Eel", "Electrophorus electricus", 2.0, ["amazon"], "freshwater", "eel",
  ("#3E4038", "#4F5246", "#E0973A"), ["can give a shock of up to 860 volts", "no dorsal fin: a long anal fin ripples underneath",
  "actually a knifefish, not a true eel", "gulps air from the surface"], NONE, depth=0.09,
  anal=[(0.2, 0.78, 0.03, "long")], caudal=("none", 0.0), pectoral=(0.04, 0.0, "round"), eye=(0.03, 0.4, 0.008))
S("SilverArowana", "Silver Arowana", "Osteoglossum bicirrhosum", 0.9, ["amazon"], "freshwater", "elongate",
  ("#9EAAB2", "#D6DDE1", "#F2F4F5"), ["two barbels at the tip of the chin", "upturned mouth",
  "long dorsal and anal fins reaching the tail", "can leap 2 m out of the water to catch insects"], CYC, depth=0.2, width=0.08,
  snout_z=-0.5, marks=[("check", "#B9C3C9", 0.2, 0.85, 0.1, 0.9)], barbels=[("chin", 2, 0.03)],
  dorsal=[(0.5, 0.45, 0.04, "long")], anal=[(0.45, 0.5, 0.05, "long")], caudal=("pointed", 0.08),
  pectoral=(0.1, -0.5), pelvic=(0.3, 0.04), eye=(0.08, 0.4, 0.02))
S("NeonTetra", "Neon Tetra", "Paracheirodon innesi", 0.03, ["amazon"], "freshwater", "streamlined",
  ("#4C5A6A", "#5E6E80", "#D8312C"), ["glowing blue-green stripe along the side", "red stripe on the lower rear half",
  "tiny: about 3 cm long", "lives in dark blackwater streams"], CYC, depth=0.25,
  marks=[("stripe", 0.6, 0.08, "#3FC2F2", 0.08, 0.95), ("band", 0.45, 1.0, "#D8312C", 0.0, 0.44)],
  dorsal=[(0.45, 0.1, 0.08, "tri"), (0.74, 0.04, 0.03, "adipose")], anal=[(0.6, 0.2, 0.05, "low")],
  caudal=("forked", 0.1, "#C9D2DA"), pectoral=(0.08, -0.2), pelvic=(0.42, 0.04), eye=(0.08, 0.35, 0.03))
S("Discus", "Discus", "Symphysodon aequifasciatus", 0.15, ["amazon"], "freshwater", "disc",
  ("#8E5A3E", "#B07A4E", "#C08A5E"), ["round, flat, disc-shaped body", "wavy blue lines on brown-red",
  "parents feed their babies with slime from their skin", "9 dark vertical bars"], CTE, depth=0.85,
  marks=[("stripe", v, 0.03, "#4FA6C8", 0.1, 0.95) for v in (0.25, 0.45, 0.65, 0.85)] + [("bars", 4, "#5A3A2A", 0.0, 1.0, 0.15, 0.85)],
  dorsal=[(0.25, 0.6, 0.08, "long")], anal=[(0.4, 0.5, 0.08, "long")], caudal=("rounded", 0.06),
  pectoral=(0.06, -0.1, "round"), pelvic=(0.3, 0.06), eye=(0.1, 0.4, 0.02))
S("RedtailCatfish", "Redtail Catfish", "Phractocephalus hemioliopterus", 1.3, ["amazon"], "freshwater", "catfish",
  ("#3E3E3A", "#56544C", "#F0EEE6"), ["bright red-orange tail", "dark back with a white stripe along the belly",
  "long whiskers", "can grow to 1.3 m"], NONE, barbels=[("whisker", 6, 0.14)],
  dorsal=[(0.3, 0.1, 0.09, "tri"), (0.72, 0.08, 0.04, "adipose")], anal=[(0.62, 0.12, 0.05, "round")],
  caudal=("forked", 0.1, "#D8442E"), pectoral=(0.1, -0.5), pelvic=(0.45, 0.05), **CATFISH)
S("OcellateRiverStingray", "Ocellate River Stingray", "Potamotrygon motoro", 0.5, ["amazon"], "freshwater", "ray",
  ("#6B5A3E", "#6B5A3E", "#E8E2D6"), ["orange eye-spots ringed in black", "round disc", "venomous tail spine",
  "one of the few rays that live only in fresh water"], PLA, lo=0.5, hi=0.5,
  marks=[("spots", 0.25, "#E68A2E", 0.5, 1.0, 0.05, 0.6)], stinger=True, eye=(0.12, 0.0, 0.014))

# ======================= NILE & AFRICAN GREAT LAKES =======================
S("NilePerch", "Nile Perch", "Lates niloticus", 1.8, ["african-lakes"], "freshwater", "heavy",
  ("#7C8790", "#B8C0C6", "#EEF0F1"), ["giant predator, up to 2 m long", "humped back and dipped forehead",
  "spiny and soft dorsal fins almost separate", "brought into Lake Victoria, where it wiped out many native fish"], CTE, hump=1.3,
  dorsal=[(0.28, 0.18, 0.11, "spiny"), (0.48, 0.18, 0.08, "round")], anal=[(0.6, 0.14, 0.07, "round")],
  caudal=("rounded", 0.1), pectoral=(0.1, -0.2), pelvic=(0.28, 0.06), eye=(0.1, 0.5, 0.022))
S("NileTilapia", "Nile Tilapia", "Oreochromis niloticus", 0.5, ["african-lakes"], "freshwater", "compressed",
  ("#6F7E78", "#A7B2A8", "#E6E6DA"), ["dark vertical stripes on the tail fin", "one long dorsal fin, spiny in front",
  "mothers carry eggs and babies in their mouths", "one of the most farmed fish in the world"], CTE, depth=0.38,
  marks=[("bars", 2, "#55625C", 0.25, 0.96, 0.25, 0.85)], dorsal=[(0.25, 0.55, 0.09, "spiny")],
  anal=[(0.62, 0.18, 0.07, "round")], caudal=("truncate", 0.09, "#55625C"), pectoral=(0.1, -0.2), pelvic=(0.3, 0.06),
  eye=(0.1, 0.45, 0.02))
S("AfricanTigerfish", "African Tigerfish", "Hydrocynus vittatus", 0.8, ["african-lakes"], "freshwater", "streamlined",
  ("#5E6E7C", "#C6CED4", "#EEF1F3"), ["huge, dagger-like teeth", "black horizontal stripes on silver", "red-orange fins",
  "can catch birds in flight"], CYC,
  marks=[("stripe", v, 0.03, INKC, 0.15, 0.95) for v in (0.72, 0.6, 0.48)], teeth=True,
  dorsal=[(0.42, 0.12, 0.1, "tri", "#D8542E"), (0.74, 0.05, 0.035, "adipose", "#D8542E")], anal=[(0.62, 0.14, 0.06, "tri", "#D8542E")],
  caudal=("deepfork", 0.11, "#D8542E"), pectoral=(0.1, -0.4, "pointed", "#D8542E"), pelvic=(0.45, 0.05, "#D8542E"), eye=(0.08, 0.35, 0.018))
S("ElephantnoseFish", "Elephantnose Fish", "Gnathonemus petersii", 0.25, ["african-lakes"], "freshwater", "elongate",
  ("#3C3530", "#4A413A", "#5A5048"), ["long, trunk-like chin for probing the mud", "makes weak electric fields to find food and 'talk'",
  "dorsal and anal fins far back", "two pale bars between the dorsal and anal fins"], CYC, depth=0.22, width=0.08,
  marks=[("band", 0.54, 0.58, "#E6E0D6", 0.25, 1.0), ("band", 0.62, 0.66, "#E6E0D6", 0.0, 0.75)], trunk=True,
  dorsal=[(0.62, 0.2, 0.05, "long")], anal=[(0.6, 0.22, 0.05, "long")], caudal=("deepfork", 0.08),
  pectoral=(0.08, -0.2), pelvic=(0.42, 0.04), eye=(0.08, 0.45, 0.012))
S("ElectricYellowCichlid", "Electric Yellow Cichlid", "Labidochromis caeruleus", 0.1, ["african-lakes"], "freshwater", "streamlined",
  ("#F2D63A", "#F4DB45", "#F7E570"), ["bright lemon-yellow body", "black edge on the dorsal fin",
  "lives on the rocky shores of Lake Malawi", "one of hundreds of cichlids found only in Lake Malawi"], CTE, depth=0.28,
  dorsal=[(0.25, 0.6, 0.08, "long", INKC)], anal=[(0.6, 0.2, 0.07, "round", INKC)], caudal=("truncate", 0.09),
  pectoral=(0.08, -0.2), pelvic=(0.3, 0.06, INKC), eye=(0.08, 0.45, 0.024))
S("MarbledLungfish", "Marbled Lungfish", "Protopterus aethiopicus", 1.5, ["african-lakes"], "freshwater", "eel",
  ("#6E6A50", "#8A8566", "#D6D2BE"), ["thread-like paired fins", "breathes air with lungs",
  "survives droughts sealed in a mud cocoon", "long, eel-like body"], CYC, depth=0.1,
  marks=[("spots", 0.35, "#4A4636", 0.3, 1.0, 0.1, 0.95)], dorsal=[(0.5, 0.48, 0.03, "low")], anal=[(0.65, 0.33, 0.03, "low")],
  caudal=("pointed", 0.06), threadfins=True, eye=(0.04, 0.45, 0.008))
S("ElectricCatfish", "Electric Catfish", "Malapterurus electricus", 0.5, ["african-lakes"], "freshwater", "catfish",
  ("#8C7A62", "#A8977C", "#E9E2D4"), ["can give a shock of up to 350 volts", "no dorsal fin, just a small adipose fin",
  "6 barbels around the mouth", "sausage-shaped body"], NONE, depth=0.2, width=0.18,
  marks=[("spots", 0.3, "#4E4232", 0.35, 0.95, 0.1, 0.9), ("band", 0.88, 0.94, "#3A3226", 0.0, 1.0)],
  barbels=[("whisker", 6, 0.08)], dorsal=[(0.72, 0.1, 0.05, "adipose")], anal=[(0.66, 0.14, 0.05, "round")],
  caudal=("rounded", 0.09), pectoral=(0.08, -0.5, "round"), pelvic=(0.5, 0.04), eye=(0.06, 0.45, 0.01))

# ======================= MEKONG RIVER =======================
S("MekongGiantCatfish", "Mekong Giant Catfish", "Pangasianodon gigas", 2.7, ["mekong"], "freshwater", "heavy",
  ("#6E7882", "#A6AFB7", "#E7EAEC"), ["one of the biggest freshwater fish (up to 3 m)", "no barbels as an adult",
  "eyes set low on the head", "critically endangered"], NONE, depth=0.22,
  dorsal=[(0.3, 0.1, 0.12, "tri"), (0.72, 0.06, 0.04, "adipose")], anal=[(0.55, 0.3, 0.05, "long")],
  caudal=("deepfork", 0.11), pectoral=(0.1, -0.5), pelvic=(0.42, 0.05), eye=(0.06, -0.2, 0.01))
S("GiantBarb", "Giant Barb", "Catlocarpio siamensis", 1.5, ["mekong"], "freshwater", "heavy",
  ("#7B8288", "#B8BEC2", "#E7E9EA"), ["huge head and big scales", "the largest member of the carp family",
  "critically endangered", "national fish of Cambodia"], CYC, depth=0.3,
  marks=[("check", "#A3AAAE", 0.2, 0.9, 0.2, 0.95)], dorsal=[(0.42, 0.14, 0.12, "tri")], anal=[(0.66, 0.1, 0.07, "tri")],
  caudal=("forked", 0.11), pectoral=(0.1, -0.5), pelvic=(0.42, 0.06), eye=(0.1, 0.3, 0.016))
S("GiantFreshwaterStingray", "Giant Freshwater Stingray", "Urogymnus polylepis", 2.0, ["mekong"], "freshwater", "ray",
  ("#6E6650", "#6E6650", "#F0ECE4"), ["one of the biggest freshwater fish (disc up to 2 m wide)", "round disc with a pointed snout",
  "long, thin tail with a venomous spine", "lives on sandy river bottoms"], PLA, lo=0.5, hi=0.5, stinger=True,
  eye=(0.12, 0.0, 0.01))
S("SiameseFightingFish", "Siamese Fighting Fish (Betta)", "Betta splendens", 0.06, ["mekong"], "freshwater", "streamlined",
  ("#2E3FA8", "#C8303A", "#C8303A"), ["long, flowing fins (in pet varieties)", "males flare their gill covers to show off",
  "breathes air from the surface", "lives in rice paddies and slow streams"], CTE, depth=0.26,
  dorsal=[(0.4, 0.35, 0.18, "round", "#2E3FA8")], anal=[(0.3, 0.6, 0.22, "round", "#C8303A")], caudal=("rounded", 0.3, "#C8303A"),
  pectoral=(0.08, -0.2), pelvic=(0.25, 0.14, "#C8303A"), eye=(0.08, 0.35, 0.026))
S("StripedSnakehead", "Striped Snakehead", "Channa striata", 0.9, ["mekong"], "freshwater", "elongate",
  ("#4A4A3A", "#6E6B56", "#E1DFCF"), ["flat, snake-like head with big scales", "very long dorsal and anal fins",
  "breathes air and can survive in mud", "farmed and eaten across Southeast Asia"], CYC, depth=0.15,
  marks=[("bars", 2, "#2F2E24", 0.35, 1.0, 0.1, 0.95)], dorsal=[(0.22, 0.66, 0.05, "long")], anal=[(0.45, 0.45, 0.045, "long")],
  caudal=("rounded", 0.09), pectoral=(0.1, -0.3, "round"), pelvic=(0.25, 0.05), eye=(0.06, 0.5, 0.014))
S("ClownFeatherback", "Clown Featherback", "Chitala ornata", 0.8, ["mekong"], "freshwater", "compressed",
  ("#8C949A", "#B9C0C5", "#E5E8EA"), ["row of black, white-ringed eye-spots", "humped back with a tiny feather-like dorsal fin",
  "very long anal fin that ripples to swim", "knife-shaped body"], CYC, depth=0.3, hump=1.4,
  marks=[("spots", 0.3, INKC, 0.22, 0.45, 0.5, 0.95)], dorsal=[(0.45, 0.06, 0.06, "tri")], anal=[(0.35, 0.62, 0.07, "long")],
  caudal=("pointed", 0.06), pectoral=(0.08, -0.3), eye=(0.06, 0.4, 0.016))

# ======================= EUROPEAN RIVERS (Danube, Rhine, Volga...) =======================
S("BelugaSturgeon", "Beluga Sturgeon", "Huso huso", 4.0, ["european-rivers"], "both", "elongate",
  ("#5A6670", "#7E8A94", "#E6EAED"), ["the biggest sturgeon: can pass 6 m", "rows of bony scutes", "4 flattened barbels under the snout",
  "critically endangered, hunted for caviar"], "scutes (bony plates)",
  marks=[("stripe", 0.96, 0.04, "#3E4850", 0.1, 0.9), ("stripe", 0.55, 0.04, "#3E4850", 0.15, 0.9)],
  **mix(STURGEON, snout=("rostrum", 0.05)))
S("WelsCatfish", "Wels Catfish", "Silurus glanis", 2.5, ["european-rivers"], "freshwater", "catfish",
  ("#3E4A3A", "#5A6650", "#D8D6C6"), ["2 very long whiskers plus 4 short ones", "tiny dorsal fin and a very long anal fin",
  "huge mouth", "Europe's biggest freshwater fish (over 2.5 m)"], NONE,
  marks=[("spots", 0.3, "#2E3826", 0.3, 0.95, 0.1, 0.95)], barbels=[("whisker", 2, 0.3), ("chin", 4, 0.03)],
  dorsal=[(0.3, 0.04, 0.04, "tri")], anal=[(0.35, 0.6, 0.05, "long")], caudal=("rounded", 0.08),
  pectoral=(0.1, -0.5, "round"), pelvic=(0.4, 0.04), eye=(0.05, 0.4, 0.008))
S("NorthernPike", "Northern Pike", "Esox lucius", 1.0, ["european-rivers", "great-lakes"], "freshwater", "elongate",
  ("#4E5A36", "#7E8A5A", "#E3E0C8"), ["duck-bill snout with many sharp teeth", "pale, bean-shaped spots on a green body",
  "dorsal and anal fins far back near the tail", "ambush hunter that waits in the weeds"], CYC,
  marks=[("spots", 0.35, "#E1DDAA", 0.3, 0.96, 0.15, 0.95)], snout=("rostrum", 0.04), dorsal=[(0.72, 0.12, 0.08, "round")],
  anal=[(0.74, 0.11, 0.07, "round")], caudal=("forked", 0.1), pectoral=(0.08, -0.4), pelvic=(0.5, 0.05), teeth=True,
  eye=(0.1, 0.5, 0.016))
S("EuropeanPerch", "European Perch", "Perca fluviatilis", 0.35, ["european-rivers", "baikal"], "freshwater", "streamlined",
  ("#4E6A3A", "#9AA85A", "#ECE8D0"), ["5-8 dark vertical bars on a green-gold body", "black spot at the rear of the spiny first dorsal fin",
  "bright red-orange pelvic and anal fins", "2 separate dorsal fins"], CTE, depth=0.27,
  marks=[("bars", 2, "#2E3E22", 0.35, 1.0, 0.15, 0.9)],
  **mix(PERCH, anal=[(0.6, 0.12, 0.065, "round", "#D8542E")], pelvic=(0.27, 0.06, "#D8542E"), caudal=("forked", 0.1, "#C8642E")))
S("CommonCarp", "Common Carp", "Cyprinus carpio", 0.8, ["european-rivers", "mississippi", "mekong"], "freshwater", "heavy",
  ("#6E5A2E", "#B8984E", "#E8D8A6"), ["2 pairs of barbels at the corners of the mouth", "long dorsal fin with a toothed spine in front",
  "big golden-bronze scales", "farmed in Europe and Asia for thousands of years"], CYC,
  marks=[("check", "#9A7E3E", 0.25, 0.92, 0.15, 0.95)], barbels=[("whisker", 4, 0.03)], dorsal=[(0.38, 0.42, 0.08, "long")],
  dorsal_spines=True, anal=[(0.66, 0.1, 0.07, "tri")], caudal=("forked", 0.11), pectoral=(0.1, -0.5), pelvic=(0.4, 0.06),
  eye=(0.08, 0.4, 0.016))
S("BrownTrout", "Brown Trout", "Salmo trutta", 0.6, ["european-rivers"], "both", "streamlined",
  ("#6E5A35", "#B89A5A", "#E8DDB8"), ["black and red spots with pale halos", "red-orange tip on the adipose fin", "square-ish tail",
  "the sea-going form is called sea trout"], CYC,
  marks=[("spots", 0.22, INKC, 0.45, 0.92, 0.1, 0.85), ("spots", 0.14, "#C8402E", 0.38, 0.7, 0.15, 0.85)],
  **mix(SALMONID, dorsal=[(0.4, 0.13, 0.09, "tri"), (0.73, 0.05, 0.035, "adipose", "#D8542E")], caudal=("truncate", 0.09)))
S("EuropeanEel", "European Eel", "Anguilla anguilla", 0.8, ["european-rivers", "mediterranean", "north-atlantic"], "both", "eel",
  ("#3E4430", "#6A6E4E", "#E6E2C6"), ["snake-like body with tiny scales", "dorsal fin starts far behind the head",
  "born in the Sargasso Sea; migrates thousands of km", "critically endangered"], CYC,
  dorsal=[(0.35, 0.62, 0.025, "long")], anal=[(0.5, 0.48, 0.025, "long")], **EEL)
S("Zander", "Zander", "Sander lucioperca", 0.8, ["european-rivers"], "freshwater", "streamlined",
  ("#5E6A5A", "#A9B2A2", "#EDEEE6"), ["glassy eyes and sharp fangs", "dark saddles on a grey-green back",
  "2 separate dorsal fins with spotted membranes", "Europe's cousin of the walleye"], CTE,
  marks=[("bars", 3, "#3E4A3A", 0.6, 1.0, 0.15, 0.85)], teeth=True, **mix(PERCH, eye=(0.08, 0.4, 0.024)))
S("Grayling", "Grayling", "Thymallus thymallus", 0.4, ["european-rivers", "baikal"], "freshwater", "streamlined",
  ("#6E7A82", "#B9C0C4", "#EEF0F1"), ["huge sail-like dorsal fin, purple with red spots", "small black spots near the head",
  "small adipose fin", "needs clean, cold, flowing water"], CYC,
  marks=[("spots", 0.2, INKC, 0.45, 0.85, 0.1, 0.4)],
  **mix(SALMONID, dorsal=[(0.3, 0.3, 0.13, "sail", "#8E3A5A"), (0.74, 0.05, 0.03, "adipose")], caudal=("forked", 0.1)))

# ======================= LAKE BAIKAL =======================
S("BaikalOmul", "Baikal Omul", "Coregonus migratorius", 0.4, ["baikal"], "freshwater", "streamlined",
  ("#5E7480", "#C6D0D6", "#F2F4F5"), ["found only in Lake Baikal", "silver body with a small head",
  "small adipose fin", "the lake's most important food fish"], CYC, **SALMONID)
S("Golomyanka", "Golomyanka (Baikal Oilfish)", "Comephorus baicalensis", 0.2, ["baikal"], "freshwater", "elongate",
  ("#E7D2C6", "#F0DED4", "#F6EAE3"), ["see-through pinkish body, about 35% fat", "huge, wing-like pectoral fins",
  "no scales and no swim bladder", "found only in Lake Baikal; gives birth to live young"], NONE, depth=0.13,
  dorsal=[(0.35, 0.12, 0.05, "low"), (0.52, 0.3, 0.04, "low")], anal=[(0.5, 0.35, 0.04, "low")], caudal=("forked", 0.08),
  pectoral=(0.2, -0.2, "wing", "#F0DED4"), eye=(0.08, 0.4, 0.026))
S("SiberianSturgeon", "Siberian Sturgeon", "Acipenser baerii", 1.5, ["baikal"], "freshwater", "elongate",
  ("#6A6656", "#8A8672", "#E3DFCF"), ["rows of bony scutes", "4 barbels under the snout",
  "lives in Siberian rivers and Lake Baikal", "endangered in the wild"], "scutes (bony plates)",
  marks=[("stripe", 0.96, 0.04, "#45422F", 0.1, 0.9), ("stripe", 0.55, 0.04, "#45422F", 0.15, 0.9)], **STURGEON)

# ======================= AUSTRALIAN RIVERS (Murray-Darling) =======================
S("MurrayCod", "Murray Cod", "Maccullochella peelii", 1.0, ["murray-darling"], "freshwater", "heavy",
  ("#4E6A3E", "#7F9A62", "#E6E6CE"), ["green-yellow with dark mottling", "huge mouth",
  "rounded tail and fins edged in white", "Australia's largest freshwater fish"], CTE,
  marks=[("spots", 0.35, "#2F4426", 0.3, 0.96, 0.05, 0.95)], dorsal=[(0.25, 0.2, 0.09, "spiny"), (0.47, 0.25, 0.1, "round")],
  anal=[(0.6, 0.14, 0.08, "round")], caudal=("rounded", 0.1), pectoral=(0.1, -0.2, "round"), pelvic=(0.28, 0.07),
  eye=(0.08, 0.5, 0.016))
S("GoldenPerch", "Golden Perch", "Macquaria ambigua", 0.5, ["murray-darling"], "freshwater", "heavy",
  ("#7A6E3A", "#C9AE4E", "#EAD9A0"), ["golden-yellow body", "small head and deep, humped back", "rounded tail",
  "swims long distances upstream after floods"], CTE, hump=1.4,
  dorsal=[(0.3, 0.45, 0.09, "spiny")], anal=[(0.62, 0.14, 0.07, "round")], caudal=("rounded", 0.09),
  pectoral=(0.1, -0.2, "round"), pelvic=(0.3, 0.06), eye=(0.08, 0.4, 0.018))
S("AustralianLungfish", "Australian Lungfish", "Neoceratodus forsteri", 1.5, ["murray-darling"], "freshwater", "elongate",
  ("#5E5A40", "#7E7856", "#D9D2B8"), ["paddle-shaped, flipper-like fins", "big scales on a long body",
  "breathes air with a single lung", "one of the oldest living vertebrate species"], CYC, depth=0.16,
  marks=[("check", "#6A6448", 0.25, 0.95, 0.1, 0.95)], dorsal=[(0.45, 0.55, 0.06, "low")], anal=[(0.7, 0.3, 0.05, "low")],
  caudal=("pointed", 0.07), pectoral=(0.12, -0.4, "round"), pelvic=(0.5, 0.09), eye=(0.05, 0.4, 0.01))

# ======================= MAJOR COMMERCIAL CATCHES (added v0.8) =======================
GADOID3 = dict(dorsal=[(0.25, 0.1, 0.09, "round"), (0.42, 0.15, 0.08, "round"), (0.65, 0.13, 0.06, "round")],
               anal=[(0.4, 0.18, 0.06, "round"), (0.65, 0.13, 0.05, "round")], caudal=("truncate", 0.09),
               pectoral=(0.09, -0.1), pelvic=(0.16, 0.04), eye=(0.08, 0.38, 0.022))
TUNA = dict(finlets=(8, 7), caudal=("lunate", 0.14), keel=True, pectoral=(0.12, 0.0), pelvic=(0.25, 0.05), eye=(0.08, 0.3, 0.016))
CLUPEID = dict(depth=0.2, width=0.09, dorsal=[(0.42, 0.12, 0.08, "tri")], anal=[(0.72, 0.1, 0.03, "low")], pelvic=(0.47, 0.04),
               caudal=("forked", 0.11), pectoral=(0.08, -0.5), eye=(0.07, 0.3, 0.022))
HAKE = dict(dorsal=[(0.25, 0.1, 0.08, "tri"), (0.4, 0.5, 0.05, "long")], anal=[(0.42, 0.48, 0.045, "long")],
            caudal=("truncate", 0.08), pectoral=(0.1, 0.0), pelvic=(0.2, 0.04), teeth=True, eye=(0.08, 0.45, 0.02))

S("AlaskaPollock", "Alaska Pollock", "Gadus chalcogrammus", 0.9, ["north-pacific", "nw-pacific"], "marine", "streamlined",
  ("#6B6A4E", "#B8B49A", "#EEEDE6"), ["3 dorsal and 2 anal fins, like its cousin the cod", "lower jaw sticks out a little; tiny or no chin barbel",
  "olive-brown back with faint mottling", "the world's biggest whitefish catch: fish sticks and imitation crab"], CYC, depth=0.2,
  marks=[("spots", 0.25, "#55543C", 0.55, 1.0, 0.1, 0.9)], **GADOID3)
S("Saithe", "Saithe (Pollock)", "Pollachius virens", 1.1, ["north-atlantic", "arctic"], "marine", "streamlined",
  ("#2E3A32", "#7E8A82", "#DCE0DC"), ["dark green-black back", "pale, straight lateral line", "lower jaw sticks out; tiny chin barbel only on young fish",
  "3 dorsal fins and 2 anal fins"], CYC, depth=0.21, marks=[("stripe", 0.6, 0.02, "#C8CEC6", 0.15, 1.0)], **mix(GADOID3, caudal=("emarginate", 0.1)))
S("BlueWhiting", "Blue Whiting", "Micromesistius poutassou", 0.4, ["north-atlantic", "mediterranean"], "marine", "streamlined",
  ("#4E6A86", "#C3CED8", "#F1F3F5"), ["3 dorsal fins with wide gaps between them", "black spot at the base of the pectoral fin",
  "lower jaw sticks out", "caught in huge numbers, mostly for fishmeal and fish oil"], CYC, depth=0.17,
  marks=[("band", 0.2, 0.235, "#1A1E22", 0.42, 0.55)],
  **mix(GADOID3, dorsal=[(0.25, 0.08, 0.07, "tri"), (0.45, 0.1, 0.06, "tri"), (0.7, 0.1, 0.05, "tri")], caudal=("emarginate", 0.1)))
S("EuropeanHake", "European Hake", "Merluccius merluccius", 1.0, ["north-atlantic", "mediterranean"], "marine", "streamlined",
  ("#5E6670", "#B6BEC6", "#EEF0F2"), ["long, slim silvery-grey body", "short first dorsal fin, long second dorsal and anal fins",
  "black inside of the mouth", "Spain's favourite fish (merluza)"], CYC, **HAKE)
S("ArgentineHake", "Argentine Hake", "Merluccius hubbsi", 0.9, ["south-atlantic"], "marine", "streamlined",
  ("#6A727C", "#BCC3CA", "#EEF0F2"), ["long silvery body with a big head", "short first dorsal fin, long second dorsal and anal fins",
  "sharp teeth", "Argentina's biggest fishery"], CYC, **HAKE)
S("SkipjackTuna", "Skipjack Tuna", "Katsuwonus pelamis", 0.8, ["indian-ocean", "coral-triangle", "caribbean", "south-atlantic", "nw-pacific", "north-pacific"], "marine", "fusiform",
  ("#2A3A6E", "#C9CFD6", "#EEF0F3"), ["4-6 dark stripes along the lower sides and belly", "no stripes or spots on the back",
  "torpedo body with finlets", "the most-caught tuna: most canned 'light' tuna"], CYC, depth=0.27,
  marks=[("stripe", 0.36, 0.018, "#2E3448", 0.25, 0.95), ("stripe", 0.28, 0.018, "#2E3448", 0.25, 0.95), ("stripe", 0.2, 0.018, "#2E3448", 0.25, 0.95), ("stripe", 0.12, 0.016, "#2E3448", 0.3, 0.9)],
  dorsal=[(0.3, 0.14, 0.08, "spiny"), (0.48, 0.07, 0.07, "tri")], anal=[(0.52, 0.07, 0.065, "tri")], **TUNA)
S("Albacore", "Albacore Tuna", "Thunnus alalunga", 1.2, ["north-pacific", "nw-pacific", "mediterranean", "south-atlantic", "indian-ocean", "north-atlantic"], "marine", "fusiform",
  ("#1E2A4A", "#BCC4CE", "#EEF0F3"), ["extremely long pectoral fins that reach past the anal fin", "thin white edge on the tail",
  "dark blue back, silver belly", "sold as 'white' tuna"], CYC,
  dorsal=[(0.3, 0.12, 0.08, "spiny"), (0.46, 0.07, 0.08, "tri")], anal=[(0.5, 0.07, 0.07, "tri")],
  **mix(TUNA, pectoral=(0.3, 0.0, "pointed"), tailc="#E8ECEF"))
S("BigeyeTuna", "Bigeye Tuna", "Thunnus obesus", 2.0, ["indian-ocean", "coral-triangle", "caribbean", "south-atlantic"], "marine", "fusiform",
  ("#1C2648", "#B4BCC8", "#ECEEF1"), ["very big eyes", "plump, deep body", "yellow finlets edged in black",
  "lives deeper than other tunas; prized for sashimi"], CYC, depth=0.3,
  dorsal=[(0.3, 0.12, 0.08, "spiny", "#E8C230"), (0.46, 0.07, 0.09, "tri", "#E8C230")], anal=[(0.5, 0.07, 0.08, "tri", "#E8C230")],
  **mix(TUNA, eye=(0.08, 0.3, 0.026)))
S("ChubMackerel", "Chub Mackerel", "Scomber japonicus", 0.5, ["nw-pacific", "north-pacific", "humboldt"], "marine", "streamlined",
  ("#2E6A6A", "#C9D3D6", "#F2F4F2"), ["wavy dark lines on a green-blue back", "small dark spots on the silvery lower sides",
  "2 dorsal fins far apart, then 5 finlets", "one of the biggest catches in the North Pacific"], CYC, depth=0.18,
  marks=[("bars", 1, "#152025", 0.64, 1.0, 0.12, 0.95), ("spots", 0.3, "#5A6670", 0.2, 0.55, 0.25, 0.9)],
  dorsal=[(0.3, 0.1, 0.07, "spiny"), (0.56, 0.06, 0.05, "tri")], anal=[(0.58, 0.06, 0.045, "tri")], finlets=(5, 5),
  caudal=("forked", 0.11), pectoral=(0.08, 0.0), pelvic=(0.28, 0.04), eye=(0.07, 0.3, 0.02))
S("JapaneseAnchovy", "Japanese Anchovy", "Engraulis japonicus", 0.15, ["nw-pacific"], "marine", "streamlined",
  ("#3E6E8A", "#CFD9E0", "#F4F6F7"), ["snout overhangs a very long mouth", "silver stripe along the side",
  "single small dorsal fin", "dried as niboshi to make Japanese soup stock"], CYC, depth=0.16, width=0.08, snout_z=0.7,
  marks=[("stripe", 0.55, 0.035, "#E8EEF2", 0.12, 0.95)], dorsal=[(0.45, 0.1, 0.07, "tri")], anal=[(0.68, 0.12, 0.03, "low")],
  pelvic=(0.45, 0.04), caudal=("forked", 0.1), pectoral=(0.08, -0.5), eye=(0.06, 0.35, 0.022))
S("PacificSardine", "Pacific Sardine", "Sardinops sagax", 0.3, ["north-pacific", "humboldt", "south-atlantic"], "marine", "streamlined",
  ("#2F5E86", "#D4DEE6", "#F5F7F8"), ["a row of black spots along each side", "blue-green back, silver sides",
  "single dorsal fin in the middle", "its booms and crashes made and broke California's Cannery Row"], CYC,
  marks=[("dotrow", 0.6, 16, INKC, 0.18, 0.7)], **CLUPEID)
S("AtlanticMenhaden", "Atlantic Menhaden", "Brevoortia tyrannus", 0.38, ["north-atlantic"], "marine", "compressed",
  ("#4A6A70", "#C8CFC6", "#EEEEE6"), ["big head and a deep body", "one big dark spot behind the gill cover, smaller spots behind it",
  "filters plankton with comb-like gill rakers", "used for fish oil, fishmeal and bait; a key food for striped bass, ospreys and whales"], CYC,
  depth=0.33, marks=[("band", 0.22, 0.27, "#1A1E22", 0.55, 0.68), ("spots", 0.25, "#3A4044", 0.45, 0.7, 0.3, 0.6)],
  dorsal=[(0.42, 0.13, 0.08, "tri")], anal=[(0.7, 0.12, 0.035, "low")], pelvic=(0.45, 0.04), caudal=("deepfork", 0.11),
  pectoral=(0.09, -0.5), eye=(0.08, 0.35, 0.02))
S("LargeheadHairtail", "Largehead Hairtail", "Trichiurus lepturus", 1.2, ["nw-pacific", "coral-triangle", "indian-ocean", "caribbean", "south-atlantic"], "marine", "eel",
  ("#C9D2DA", "#DDE3E8", "#EEF2F4"), ["long, flat, ribbon-like silver body", "no tail fin: the body ends in a thin point",
  "long fang-like teeth", "one of the biggest catches in China and Korea"], CYC, depth=0.11, width=0.03,
  dorsal=[(0.1, 0.84, 0.055, "low", "#AEBCC8")], caudal=("pointed", 0.02), pectoral=(0.04, 0.0, "round"), teeth=True, eye=(0.04, 0.35, 0.012))
S("EuropeanPlaice", "European Plaice", "Pleuronectes platessa", 0.5, ["north-atlantic"], "marine", "flatfish",
  ("#6A5A3E", "#7A6A4C", "#857656"), ["bright orange spots on the brown top side", "right-eyed: both eyes on the right side",
  "bony bumps on the head between the eyes", "a classic North Sea catch"], CYC, blind_white=True,
  marks=[("spots", 0.35, "#E8702A", 0.2, 1.0, 0.12, 0.95)], dorsal=[(0.1, 0.76, 0.07, "long")],
  anal=[(0.3, 0.58, 0.065, "long")], caudal=("rounded", 0.1), pectoral=(0.07, 0.0), eyes_one_side=True, eye=(0.1, 0.55, 0.018))
S("CommonSole", "Common Sole", "Solea solea", 0.45, ["north-atlantic", "mediterranean"], "marine", "flatfish",
  ("#6A5A46", "#7A6A54", "#85765E"), ["oval body with a rounded snout", "small eyes on the right side",
  "black spot at the tip of the pectoral fin", "a prized dish: 'Dover sole'"], CTE, blind_white=True, depth=0.38,
  marks=[("spots", 0.2, "#4E4232", 0.2, 1.0, 0.1, 0.95)], dorsal=[(0.04, 0.86, 0.06, "long")], anal=[(0.2, 0.7, 0.055, "long")],
  caudal=("rounded", 0.08), pectoral=(0.06, 0.0, "round", INKC), eyes_one_side=True, eye=(0.07, 0.55, 0.012))
S("Turbot", "Turbot", "Scophthalmus maximus", 0.8, ["north-atlantic", "mediterranean"], "marine", "flatfish",
  ("#5E5446", "#6E6454", "#7A705E"), ["almost round body", "left-eyed: both eyes on the left side",
  "no scales: bony knobs on the top side instead", "one of the most valuable flatfish; also farmed"], NONE, blind_white=True, depth=0.7,
  marks=[("spots", 0.35, "#3E362A", 0.2, 1.0, 0.1, 0.95), ("spots", 0.15, "#C8BEA8", 0.4, 1.0, 0.1, 0.9)],
  dorsal=[(0.06, 0.82, 0.08, "long")], anal=[(0.25, 0.64, 0.075, "long")], caudal=("rounded", 0.1), pectoral=(0.07, 0.0),
  eyes_one_side=True, eye=(0.1, 0.55, 0.018))
S("EuropeanSeaBass", "European Sea Bass", "Dicentrarchus labrax", 0.9, ["mediterranean", "north-atlantic"], "marine", "fusiform",
  ("#5E6E78", "#C8D0D6", "#F1F3F4"), ["silver body, darker grey back", "2 separate dorsal fins, the first spiny",
  "dark spot on the gill cover", "widely farmed in the Mediterranean (branzino)"], CTE, depth=0.24,
  marks=[("band", 0.17, 0.2, "#2A3038", 0.55, 0.7)], **PERCH)
S("Sablefish", "Sablefish (black cod)", "Anoplopoma fimbria", 1.0, ["north-pacific"], "marine", "streamlined",
  ("#2E3234", "#5E6466", "#9AA0A2"), ["slate-black to dark grey body", "2 dorsal fins far apart", "not a real cod",
  "lives on deep muddy sea floors; very rich, buttery meat"], CYC, depth=0.2,
  dorsal=[(0.3, 0.14, 0.06, "round"), (0.58, 0.12, 0.06, "round")], anal=[(0.58, 0.13, 0.055, "round")],
  caudal=("emarginate", 0.1), pectoral=(0.1, -0.1, "round"), pelvic=(0.27, 0.04), eye=(0.08, 0.38, 0.018))
S("CohoSalmon", "Coho Salmon", "Oncorhynchus kisutch", 0.75, ["north-pacific", "nw-pacific"], "both", "streamlined",
  ("#2E4E6E", "#C8D2DA", "#F2F4F5"), ["small black spots on the back and upper tail lobe only", "white gums at the base of the teeth",
  "bright red sides when spawning", "also called silver salmon"], CYC, marks=[("spots", 0.28, INKC, 0.62, 1.0, 0.3, 1.0)], **SALMONID)
S("PinkSalmon", "Pink Salmon", "Oncorhynchus gorbuscha", 0.6, ["north-pacific", "nw-pacific", "arctic"], "both", "streamlined",
  ("#3E5E78", "#C8D2DA", "#F2F4F5"), ["big oval black spots on the back and the whole tail", "males grow a big hump when spawning",
  "the smallest and most numerous Pacific salmon", "lives just 2 years"], CYC,
  marks=[("spots", 0.45, INKC, 0.62, 1.0, 0.35, 1.0)], **mix(SALMONID, hump=1.25))
S("Pangasius", "Striped Catfish (pangasius)", "Pangasianodon hypophthalmus", 1.3, ["mekong"], "freshwater", "catfish",
  ("#5A6470", "#B6BEC6", "#EEF0F2"), ["shark-like shape with a tall dorsal fin", "2 pairs of short barbels",
  "dark stripe along the side when young", "farmed in huge numbers in Vietnam; sold as basa or swai"], NONE, depth=0.2,
  marks=[("stripe", 0.5, 0.03, "#4A525C", 0.2, 0.9)], dorsal=[(0.3, 0.08, 0.12, "sickle")], anal=[(0.52, 0.3, 0.05, "long")],
  caudal=("deepfork", 0.12), barbels=[("whisker", 2, 0.05), ("chin", 2, 0.03)], pectoral=(0.09, -0.4), pelvic=(0.42, 0.05), **CATFISH)
S("Milkfish", "Milkfish", "Chanos chanos", 1.0, ["coral-triangle", "indian-ocean"], "both", "streamlined",
  ("#4E7088", "#D4DDE4", "#F5F7F8"), ["shiny silver body", "big, deeply forked tail", "small toothless mouth: eats algae",
  "national fish of the Philippines; farmed in ponds for centuries"], CYC, depth=0.2,
  dorsal=[(0.42, 0.12, 0.1, "tri")], anal=[(0.75, 0.08, 0.04, "tri")], pelvic=(0.5, 0.04), caudal=("deepfork", 0.14),
  pectoral=(0.09, -0.5), eye=(0.06, 0.35, 0.02))
S("IndianOilSardine", "Indian Oil Sardine", "Sardinella longiceps", 0.2, ["indian-ocean"], "marine", "streamlined",
  ("#2F6286", "#D4DEE6", "#F5F7F8"), ["faint golden line along the side", "black spot at the back edge of the gill cover",
  "longer head than other sardines", "India's biggest single catch"], CYC,
  marks=[("stripe", 0.6, 0.02, "#E1C04A", 0.12, 0.95), ("band", 0.17, 0.19, INKC, 0.6, 0.72)], **CLUPEID)
S("Hilsa", "Hilsa", "Tenualosa ilisha", 0.5, ["indian-ocean"], "both", "compressed",
  ("#3E5E7E", "#D2DAE2", "#F4F6F7"), ["deep silver body with a sharp keeled belly", "dark blotch behind the gill cover",
  "swims up rivers like the Ganges to spawn", "national fish of Bangladesh"], CYC, depth=0.32,
  marks=[("band", 0.2, 0.25, "#2A3440", 0.6, 0.75)], dorsal=[(0.42, 0.12, 0.08, "tri")], anal=[(0.7, 0.12, 0.035, "low")],
  pelvic=(0.45, 0.04), caudal=("deepfork", 0.12), pectoral=(0.09, -0.5), eye=(0.07, 0.35, 0.02))
S("NarrowBarredSpanishMackerel", "Narrow-barred Spanish Mackerel", "Scomberomorus commerson", 1.5, ["red-sea", "indian-ocean", "coral-triangle"], "marine", "elongate",
  ("#2E4A6A", "#C6CED6", "#F0F2F4"), ["many thin, wavy dark bars down the sides", "long body with finlets",
  "sharp triangular teeth", "a top-value catch around the Indian Ocean and Red Sea (kingfish)"], CYC, depth=0.15,
  marks=[("bars", 1, "#3A4658", 0.3, 0.9, 0.2, 0.92)], dorsal=[(0.25, 0.25, 0.05, "low"), (0.55, 0.08, 0.06, "tri")],
  anal=[(0.58, 0.08, 0.055, "tri")], finlets=(9, 8), caudal=("lunate", 0.12), teeth=True, pectoral=(0.09, 0.0), pelvic=(0.3, 0.03), eye=(0.06, 0.3, 0.015))
S("GrassCarp", "Grass Carp", "Ctenopharyngodon idella", 1.2, ["mississippi", "european-rivers"], "freshwater", "elongate",
  ("#4E5A3E", "#A8A880", "#E6E2C8"), ["long olive body with big dark-edged scales (a net pattern)", "no barbels",
  "eats water plants", "the most farmed fish in the world; invasive in the Mississippi"], CYC,
  marks=[("check", "#6E7652", 0.3, 0.95, 0.15, 0.95)], dorsal=[(0.42, 0.12, 0.08, "tri")], anal=[(0.7, 0.1, 0.05, "tri")],
  caudal=("emarginate", 0.11), pectoral=(0.09, -0.5), pelvic=(0.45, 0.05), eye=(0.07, 0.3, 0.016))
S("Dagaa", "Dagaa (Lake Victoria sardine)", "Rastrineobola argentea", 0.09, ["african-lakes"], "freshwater", "streamlined",
  ("#9AA8B2", "#DCE2E6", "#F4F6F7"), ["tiny, slim, silvery fish", "single dorsal fin set far back",
  "caught at night with lamps", "Lake Victoria's biggest catch by weight; sun-dried on the beaches"], CYC, depth=0.16, width=0.07,
  marks=[("stripe", 0.55, 0.03, "#EEF2F5", 0.12, 0.95)], dorsal=[(0.55, 0.1, 0.07, "tri")], anal=[(0.7, 0.1, 0.04, "tri")],
  pelvic=(0.45, 0.03), caudal=("forked", 0.11), pectoral=(0.08, -0.5), eye=(0.07, 0.32, 0.026))
S("SiameseMudCarp", "Siamese Mud Carp (trey riel)", "Henicorhynchus siamensis", 0.2, ["mekong"], "freshwater", "streamlined",
  ("#6A7A82", "#C6CED2", "#EEF0F2"), ["small silvery carp", "dark spot at the base of the tail", "migrates in huge numbers out of Cambodia's Tonle Sap lake",
  "Cambodia's most important food fish; made into prahok fish paste"], CYC, depth=0.24,
  marks=[("band", 0.88, 0.93, INKC, 0.4, 0.6)], dorsal=[(0.4, 0.12, 0.09, "tri")], anal=[(0.7, 0.1, 0.05, "tri")],
  pelvic=(0.45, 0.04), caudal=("forked", 0.11), pectoral=(0.08, -0.5), eye=(0.07, 0.35, 0.022))
