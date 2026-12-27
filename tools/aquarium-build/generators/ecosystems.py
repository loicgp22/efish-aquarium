"""Keystone and other non-fish species, plus a food web for each of the 20 places.
Writes ecosystems.json (for Unity: the Food Web Lab, the aquarium and the quiz) and critters.json (for the model generator).

Food web lines read  "eater: food food food"  and  "species ~ home home"  (needs that habitat: kelp, coral, seagrass...).
Keys are fish file names (from FishModels.json) or critter keys below.
"""
import json, sys, os

# key: (name, latin, group, plan, move, length m, roles, habitat, features, fact)
C = {}
def c(key, name, latin, group, plan, move, length, roles, habitat, features, fact, **kw):
    C[key] = dict(key=key, name=name, latin=latin, group=group, plan=plan, move=move, lengthMeters=length,
                  roles=roles, habitat=habitat, idFeatures=features, fact=fact, **kw)

# ---- producers and habitat builders
c("phyto", "Phytoplankton", "diatoms and other microalgae", "plankton", "plankton", "drift", 0.0002, ["producer"], "both",
  ["tiny single-celled algae, shown magnified", "glass-like shells (diatoms)", "float in sunlit water"],
  "Phytoplankton make about half of the oxygen on Earth.")
c("zoo", "Zooplankton (copepods)", "Calanus and others", "invertebrate", "copepod", "drift", 0.003, ["grazer", "prey base"], "both",
  ["tiny shrimp-like animals, shown magnified", "long antennae", "one eye"],
  "Copepods may be the most numerous animals on Earth.")
c("krill", "Antarctic Krill", "Euphausia superba", "invertebrate", "shrimp", "swim", 0.06, ["keystone", "prey base"], "marine",
  ["see-through pink body", "big black eyes", "swims in huge swarms"],
  "All the Antarctic krill together may weigh more than all the people on Earth.", color="#F08A7A", school=True)
c("kelp", "Giant Kelp", "Macrocystis pyrifera", "algae", "kelp", "sway", 30, ["foundation", "habitat"], "marine",
  ["tall golden-brown stalks", "gas-filled floats on every blade", "root-like holdfast on the rock"],
  "Giant kelp can grow 60 cm in a single day.")
c("seagrass", "Seagrass Meadow", "Posidonia, Zostera and others", "plant", "seagrass", "sway", 1.0, ["foundation", "habitat", "producer"], "marine",
  ["long ribbon leaves", "grows in meadows on sandy bottoms", "a flowering plant, not a seaweed"],
  "Seagrass meadows store carbon up to 35 times faster than rainforests.")
c("waterweed", "Water Plants (tape grass)", "Vallisneria and others", "plant", "seagrass", "sway", 0.8, ["producer", "habitat"], "freshwater",
  ["long ribbon leaves", "rooted in the lake or river bed", "shelters young fish"],
  "Tape grass beds are a favorite food of migrating ducks.", color="#5E9E48")
c("mangrove", "Red Mangrove", "Rhizophora mangle", "plant", "mangrove", "sessile", 6, ["foundation", "habitat", "nursery"], "both",
  ["arching stilt roots in the water", "glossy green leaves", "pencil-shaped seedlings"],
  "Mangrove roots are nurseries for young reef fish, and they shield coasts from storms.")
c("coral", "Reef-building Coral", "Acropora and others", "coral", "coral", "sessile", 1.5, ["foundation", "habitat", "engineer"], "marine",
  ["branching stony skeleton", "tiny polyps on every branch", "colour comes from algae living inside it"],
  "Coral reefs cover under 1% of the sea floor but are home to about 25% of sea life.")
c("reefalgae", "Reef Algae (turf and seaweed)", "many species", "algae", "algae", "sway", 0.2, ["producer"], "marine",
  ["short fuzzy turf and leafy seaweed", "grows fast on bare rock and dead coral", "kept short by grazers"],
  "Without grazers like parrotfish and urchins, seaweed can smother a coral reef.")
c("floodforest", "Flooded-forest Trees", "várzea and igapó forest", "plant", "fruittree", "sessile", 8, ["producer", "habitat"], "freshwater",
  ["trees standing in flood water for months", "drop fruit and seeds into the river", "fish swim among the branches"],
  "Tambaqui eat fruit that falls into the water and plant the seeds in their poop.")
c("sponge", "Giant Barrel Sponge", "Xestospongia muta", "invertebrate", "sponge", "sessile", 1.2, ["filter feeder", "habitat"], "marine",
  ["huge brown-red barrel shape", "big opening on top", "filters tons of water a day"],
  "Some giant barrel sponges are thought to be more than 2,000 years old.")
c("baikalsponge", "Baikal Sponge", "Lubomirskia baicalensis", "invertebrate", "branchsponge", "sessile", 1.0, ["filter feeder", "habitat"], "freshwater",
  ["green finger-like branches", "green from algae living inside it", "only found in Lake Baikal"],
  "Baikal sponges help keep the world's deepest lake crystal clear.")
c("decomp", "Decomposers", "bacteria, fungi and worms", "microbe", None, "none", 0, ["decomposer", "recycler"], "both",
  ["break down dead plants and animals", "return nutrients to the water", "found everywhere"],
  "Without decomposers, nutrients would stay locked in dead things and plankton would starve.")
# ---- invertebrates
c("purpleurchin", "Purple Sea Urchin", "Strongylocentrotus purpuratus", "invertebrate", "urchin", "crawl", 0.1, ["grazer"], "marine",
  ["round purple body", "short thick spines", "chews kelp from below"], "An urchin 'barren' can stay bare of kelp for decades.", color="#6B3A8A")
c("greenurchin", "Green Sea Urchin", "Strongylocentrotus droebachiensis", "invertebrate", "urchin", "crawl", 0.08, ["grazer"], "marine",
  ["round green body", "short spines", "grazes kelp"], "When cod were overfished in the Gulf of Maine, green urchins boomed and ate the kelp.", color="#6E8A3A")
c("diadema", "Long-spined Sea Urchin", "Diadema antillarum", "invertebrate", "urchin", "crawl", 0.3, ["keystone", "grazer"], "marine",
  ["black body", "very long thin spines", "grazes algae off reefs at night"],
  "In 1983 a disease killed most Caribbean Diadema, and seaweed took over many reefs.", color="#1C1C24", spines="long")
c("medurchin", "Rock Sea Urchin", "Paracentrotus lividus", "invertebrate", "urchin", "crawl", 0.07, ["grazer"], "marine",
  ["dark purple-brown body", "short sharp spines", "grazes seaweed and seagrass"], "Too many urchins can strip Mediterranean rocks bare.", color="#4A2A44")
c("ochrestar", "Ochre Sea Star", "Pisaster ochraceus", "invertebrate", "seastar", "crawl", 0.3, ["keystone", "predator"], "marine",
  ["five thick arms", "purple or orange", "rough white bumps on top"],
  "Robert Paine invented the idea of a 'keystone species' after removing these sea stars: mussels took over everything.", color="#B4469A")
c("cots", "Crown-of-thorns Starfish", "Acanthaster planci", "invertebrate", "seastar", "crawl", 0.35, ["coral eater"], "marine",
  ["up to 21 arms", "covered in venomous spines", "eats coral polyps"],
  "Outbreaks of crown-of-thorns starfish can strip a reef of living coral.", color="#7A5A8E", arms=14, spiny=True)
c("oyster", "Eastern Oyster", "Crassostrea virginica", "invertebrate", "shell", "sessile", 0.12, ["filter feeder", "engineer", "habitat"], "marine",
  ["rough grey shell", "grows in reefs on top of each other", "filters water"],
  "One oyster can filter about 190 litres of water a day.", color="#9A9488")
c("fwmussel", "Freshwater Mussel (pocketbook)", "Lampsilis", "invertebrate", "shell", "sessile", 0.12, ["filter feeder"], "freshwater",
  ["smooth brown oval shell", "half buried in the river bed", "waves a fish-shaped lure"],
  "Its babies ride on the gills of bass to travel upstream.", color="#6A5A38")
c("zebramussel", "Zebra Mussel", "Dreissena polymorpha", "invertebrate", "shell", "sessile", 0.03, ["filter feeder", "invasive"], "freshwater",
  ["small D-shaped shell", "zigzag stripes", "carpets rocks and pipes"],
  "Zebra mussels arrived in the Great Lakes in ships' ballast water in the 1980s.", color="#C8B890", stripes=True)
c("giantclam", "Giant Clam", "Tridacna gigas", "invertebrate", "clam", "sessile", 1.2, ["filter feeder", "habitat"], "marine",
  ["huge wavy shell", "colourful mantle", "algae living in its mantle feed it"], "Giant clams can weigh over 200 kg.")
c("anemone", "Magnificent Sea Anemone", "Heteractis magnifica", "invertebrate", "anemone", "sway", 0.5, ["partner", "habitat"], "marine",
  ["many stinging tentacles", "colourful column", "home to clownfish"],
  "The clownfish's slime protects it from the anemone's stings, and the clownfish chases away anemone eaters.")
c("horseshoe", "Atlantic Horseshoe Crab", "Limulus polyphemus", "invertebrate", "horseshoe", "crawl", 0.6, ["prey base"], "marine",
  ["helmet-shaped shell", "long spiky tail", "older than the dinosaurs"],
  "Migrating red knot birds depend on horseshoe crab eggs to refuel.")
c("moonjelly", "Moon Jellyfish", "Aurelia aurita", "invertebrate", "jelly", "pulse", 0.3, ["grazer"], "marine",
  ["see-through bell", "four pink rings (gonads)", "short fringe of tentacles"],
  "When fish are overfished, jellyfish can take over their food and boom.")
c("squid", "Humboldt Squid", "Dosidicus gigas", "invertebrate", "squid", "swim", 1.5, ["predator", "prey"], "marine",
  ["red-and-white flashing skin", "eight arms and two long tentacles", "hunts in packs"],
  "Humboldt squid can flash from red to white many times a second.")
c("octopus", "Common Octopus", "Octopus vulgaris", "invertebrate", "octopus", "crawl", 1.0, ["predator"], "marine",
  ["eight arms with suckers", "changes colour and texture", "very smart"], "An octopus has three hearts and blue blood.")
c("crayfish", "Murray Crayfish", "Euastacus armatus", "invertebrate", "crayfish", "crawl", 0.3, ["scavenger"], "freshwater",
  ["big white-tipped claws", "spiny shell", "one of the largest freshwater crayfish"], "Murray crayfish can live for more than 25 years.", color="#3A4A5A")
# ---- mammals
c("seaotter", "Sea Otter", "Enhydra lutris", "mammal", "otter", "surface", 1.3, ["keystone", "predator"], "marine",
  ["floats on its back", "thick brown fur, pale face", "uses rocks to crack urchins"],
  "By eating urchins, sea otters save kelp forests. They are the classic keystone species.", color="#5A4030")
c("giantotter", "Giant Otter", "Pteronura brasiliensis", "mammal", "otter", "swim", 1.7, ["predator"], "freshwater",
  ["long dark-brown body", "creamy throat patch", "flat paddle tail"], "Giant otters live in noisy family groups.", color="#3E2C22")
c("beaver", "Beaver", "Castor canadensis / Castor fiber", "mammal", "beaver", "swim", 1.1, ["engineer", "keystone"], "freshwater",
  ["flat scaly tail", "big orange front teeth", "builds dams"],
  "Beaver dams make ponds and wetlands that slow floods and shelter young fish.")
c("platypus", "Platypus", "Ornithorhynchus anatinus", "mammal", "platypus", "swim", 0.5, ["predator"], "freshwater",
  ["duck-like bill", "webbed feet", "flat beaver-like tail"], "Platypuses find prey with electric sensors in their bill.")
c("orca", "Orca", "Orcinus orca", "mammal", "whale", "swim", 8, ["apex predator"], "marine",
  ["black and white", "tall dorsal fin", "white patch behind the eye"], "Orcas are the largest dolphins, and different groups hunt different prey.", kind="orca")
c("humpback", "Humpback Whale", "Megaptera novaeangliae", "mammal", "whale", "swim", 15, ["filter feeder", "nutrient pump"], "marine",
  ["very long white flippers", "knobs on the head", "small dorsal fin on a hump"],
  "Whale poop fertilises plankton: the 'whale pump'.", kind="humpback")
c("boto", "Amazon River Dolphin", "Inia geoffrensis", "mammal", "whale", "swim", 2.5, ["predator"], "freshwater",
  ["pink skin", "long thin beak", "no tall fin, just a ridge"], "Boto can bend their necks to hunt among flooded tree roots.", kind="boto")
c("irrawaddy", "Irrawaddy Dolphin", "Orcaella brevirostris", "mammal", "whale", "swim", 2.3, ["predator"], "both",
  ["round head, no beak", "grey skin", "small rounded fin"], "Only about 90 Irrawaddy dolphins are left in the Mekong.", kind="irrawaddy")
c("manatee", "West Indian Manatee", "Trichechus manatus", "mammal", "sirenian", "swim", 3.5, ["grazer"], "both",
  ["round paddle tail", "wrinkled grey skin", "whiskery snout"], "Manatees eat about a tenth of their body weight in plants every day.", tail="paddle")
c("dugong", "Dugong", "Dugong dugon", "mammal", "sirenian", "swim", 3, ["grazer"], "marine",
  ["whale-like fluked tail", "snout points down", "grazes seagrass"], "Dugong grazing keeps seagrass meadows young and healthy.", tail="fluke")
c("ringedseal", "Ringed Seal", "Pusa hispida", "mammal", "seal", "swim", 1.4, ["predator", "prey"], "marine",
  ["dark grey with pale rings", "small round head", "keeps breathing holes in the ice"], "Polar bears hunt ringed seals at their breathing holes.", color="#5A5E66")
c("leopardseal", "Leopard Seal", "Hydrurga leptonyx", "mammal", "seal", "swim", 3.2, ["predator"], "marine",
  ["spotted grey coat", "huge jaws", "long slim body"], "Leopard seals eat penguins, but krill are a big part of their diet too.", color="#7A8088")
c("monkseal", "Mediterranean Monk Seal", "Monachus monachus", "mammal", "seal", "swim", 2.4, ["predator"], "marine",
  ["dark brown with a pale belly patch", "hides in sea caves", "one of the rarest seals"], "Fewer than 1,000 Mediterranean monk seals are left.", color="#4A3E36")
c("nerpa", "Baikal Seal (nerpa)", "Pusa sibirica", "mammal", "seal", "swim", 1.3, ["apex predator"], "freshwater",
  ["silver-grey", "big dark eyes", "the only seal that lives only in fresh water"], "Nerpa mostly eat golomyanka, a see-through Baikal fish.", color="#8A8E96")
c("sealion", "South American Sea Lion", "Otaria flavescens", "mammal", "seal", "swim", 2.5, ["predator"], "marine",
  ["golden-brown", "males have a lion-like mane", "small ear flaps"], "In El Niño years, sea lion pups go hungry when anchoveta disappear.", color="#9A6A40", ears=True)
c("furseal", "Cape Fur Seal", "Arctocephalus pusillus", "mammal", "seal", "swim", 2.0, ["predator"], "marine",
  ["thick brown fur", "small ear flaps", "pointed snout"], "Cape fur seals gather in colonies of thousands.", color="#5A4636", ears=True)
c("polarbear", "Polar Bear", "Ursus maritimus", "mammal", "bear", "swim", 2.5, ["apex predator"], "marine",
  ["white fur over black skin", "long neck", "huge paddling paws"], "Polar bears need sea ice to hunt seals.", color="#F2EFE6")
c("brownbear", "Brown Bear (grizzly)", "Ursus arctos", "mammal", "bear", "crawl", 2.2, ["predator", "nutrient carrier"], "freshwater",
  ["brown fur", "shoulder hump", "fishes salmon in rivers"],
  "Bears drag salmon into the forest, and the leftovers feed the trees.", color="#6A4A2E")
c("hippo", "Hippopotamus", "Hippopotamus amphibius", "mammal", "hippo", "crawl", 4, ["nutrient carrier", "engineer"], "freshwater",
  ["huge barrel body", "eyes, ears and nostrils on top of the head", "pinkish skin"],
  "Hippos graze on land at night and poop in the water, feeding the river's food web.")
# ---- birds
c("puffin", "Atlantic Puffin", "Fratercula arctica", "bird", "bird", "surface", 0.3, ["predator"], "marine",
  ["colourful striped bill", "black back, white face", "carries many fish crosswise in its bill"], "Puffins can carry over 10 small fish at once.", kind="puffin")
c("adelie", "Adélie Penguin", "Pygoscelis adeliae", "bird", "bird", "swim", 0.7, ["predator"], "marine",
  ["black head and back", "white ring around the eye", "white belly"], "Adélie penguins eat mostly krill.", kind="penguin")
c("humboldtpenguin", "Humboldt Penguin", "Spheniscus humboldti", "bird", "bird", "swim", 0.65, ["predator"], "marine",
  ["black band across the chest", "pink patch at the bill", "white stripe on the head"], "Humboldt penguins nest in old guano.", kind="penguin", band=True)
c("africanpenguin", "African Penguin", "Spheniscus demersus", "bird", "bird", "swim", 0.65, ["predator"], "marine",
  ["black band across the chest", "pink patch above the eye", "black spots on the belly"], "African penguins are endangered, partly because sardine numbers have dropped.", kind="penguin", band=True)
c("guanay", "Guanay Cormorant", "Leucocarbo bougainvillii", "bird", "bird", "surface", 0.75, ["predator", "nutrient carrier"], "marine",
  ["glossy blue-black back", "white chest", "red eye ring"], "Guanay droppings (guano) were once one of Peru's most valuable exports.", kind="cormorant")
c("pelican", "Brown Pelican", "Pelecanus occidentalis", "bird", "bird", "surface", 1.3, ["predator"], "marine",
  ["huge throat pouch", "dives head-first", "grey-brown body"], "Brown pelicans nearly vanished because of the pesticide DDT, then recovered after it was banned.", kind="pelican")
c("auspelican", "Australian Pelican", "Pelecanus conspicillatus", "bird", "bird", "surface", 1.7, ["predator"], "freshwater",
  ["white with black wings", "pink pouch", "longest bill of any bird"], "Australian pelicans fly hundreds of kilometres to flooded inland lakes.", kind="pelican", white=True)
c("osprey", "Osprey", "Pandion haliaetus", "bird", "raptor", "fly", 0.6, ["predator"], "both",
  ["brown back, white belly", "dark stripe through the eye", "plunges feet-first for fish"], "Ospreys eat almost only fish.", kind="osprey")
c("baldeagle", "Bald Eagle", "Haliaeetus leucocephalus", "bird", "raptor", "fly", 0.9, ["predator"], "both",
  ["white head and tail", "dark brown body", "big yellow hooked bill"], "Bald eagles gather in hundreds where salmon spawn.", kind="baldeagle")
c("fisheagle", "African Fish Eagle", "Haliaeetus vocifer", "bird", "raptor", "fly", 0.7, ["predator"], "freshwater",
  ["white head and chest", "chestnut belly", "loud ringing call"], "Its call is called 'the voice of Africa'.", kind="fisheagle")
# ---- reptiles
c("greenturtle", "Green Sea Turtle", "Chelonia mydas", "reptile", "turtle", "swim", 1.1, ["grazer"], "marine",
  ["smooth oval shell", "small rounded head", "grazes seagrass"], "Green turtles are named for the green fat under their shell, from eating seagrass.", color="#6A6A3A")
c("hawksbill", "Hawksbill Turtle", "Eretmochelys imbricata", "reptile", "turtle", "swim", 0.9, ["sponge eater"], "marine",
  ["overlapping patterned shell plates", "pointed hawk-like beak", "eats sponges"], "By eating sponges, hawksbills leave room for corals to grow.", color="#7A4A26")
c("leatherback", "Leatherback Turtle", "Dermochelys coriacea", "reptile", "turtle", "swim", 1.8, ["jellyfish eater"], "marine",
  ["leathery shell with ridges", "the biggest turtle", "very long front flippers"], "Leatherbacks can eat their own weight in jellyfish every day, and plastic bags look like jellyfish to them.", color="#2E3236", ridged=True)
c("loggerhead", "Loggerhead Turtle", "Caretta caretta", "reptile", "turtle", "swim", 0.9, ["predator"], "marine",
  ["reddish-brown shell", "very big head", "crushes crabs and shellfish"], "Loggerheads nest on Mediterranean beaches in Greece and Turkey.", color="#8A4E2A")
c("alligator", "American Alligator", "Alligator mississippiensis", "reptile", "croc", "swim", 3.5, ["keystone", "apex predator", "engineer"], "freshwater",
  ["broad U-shaped snout", "dark armoured back", "teeth hidden when the mouth is closed"],
  "Alligator 'gator holes' keep water during droughts, saving fish and other animals.", kind="alligator")
c("caiman", "Black Caiman", "Melanosuchus niger", "reptile", "croc", "swim", 4.5, ["apex predator"], "freshwater",
  ["very dark scaly skin", "pale bands on the jaw", "big eyes"], "When caimans were over-hunted, piranha numbers grew.", kind="caiman")
c("nilecroc", "Nile Crocodile", "Crocodylus niloticus", "reptile", "croc", "swim", 4.5, ["apex predator"], "freshwater",
  ["olive-brown with dark bands", "narrow V-shaped snout", "lower teeth show when closed"], "Nile crocodiles eat many catfish, which keeps catfish from eating too many smaller fish.", kind="crocodile")
c("siamesecroc", "Siamese Crocodile", "Crocodylus siamensis", "reptile", "croc", "swim", 3, ["apex predator"], "freshwater",
  ["olive-green", "bony ridge behind the eyes", "broad snout"], "Siamese crocodiles are critically endangered in the wild.", kind="crocodile")


# ---- shellfish (v0.9): crustaceans and scallops, among the most valuable catches
c("WhitelegShrimp", "Whiteleg Shrimp", "Penaeus vannamei", "invertebrate", "shrimp", "crawl", 0.2, ["commercial catch", "prey base"], "marine",
  ["pale see-through body with white legs", "long antennae, longer than its body", "the most farmed shrimp in the world"],
  "Most shrimp sold in stores is farmed whiteleg shrimp; some farms were built by clearing mangroves.", color="#E8D8C8")
c("GiantTigerPrawn", "Giant Tiger Prawn", "Penaeus monodon", "invertebrate", "shrimp", "crawl", 0.3, ["commercial catch", "prey base"], "both",
  ["dark grey-blue and yellow bands across the body", "very large for a shrimp", "young live in mangroves"],
  "Young tiger prawns grow up in mangrove forests before moving out to sea.", color="#4A5260", bands=True)
c("NorthernShrimp", "Northern Shrimp", "Pandalus borealis", "invertebrate", "shrimp", "crawl", 0.15, ["commercial catch", "prey base"], "marine",
  ["pink-red even before cooking", "lives on cold muddy sea floors", "starts life male, then becomes female"],
  "Northern shrimp are born male and change to female after a few years.", color="#E8786A")
c("AmericanLobster", "American Lobster", "Homarus americanus", "invertebrate", "lobster", "crawl", 0.6, ["commercial catch", "predator"], "marine",
  ["two big claws: a heavy crusher and a sharp cutter", "dark green-brown shell that turns red when cooked", "long antennae"],
  "Lobsters can live over 100 years. Maine fishers notch the tails of egg-carrying females and throw them back.", color="#3E4A36")
c("CaribbeanSpinyLobster", "Caribbean Spiny Lobster", "Panulirus argus", "invertebrate", "spinylobster", "crawl", 0.45, ["commercial catch", "predator"], "marine",
  ["no big claws", "very long, thick, spiny antennae", "pale spots on the tail"],
  "Spiny lobsters march across the sea floor in long single-file lines when storms come.", color="#9A5A3A")
c("NorwayLobster", "Norway Lobster (langoustine)", "Nephrops norvegicus", "invertebrate", "lobster", "crawl", 0.2, ["commercial catch", "scavenger"], "marine",
  ["slim, pale orange-pink body", "long thin claws", "lives in burrows in mud"], "Sold as langoustine or scampi.", color="#E8A088", slim=True)
c("SnowCrab", "Snow Crab", "Chionoecetes opilio", "invertebrate", "crab", "crawl", 0.15, ["commercial catch", "scavenger"], "marine",
  ["round brownish-orange shell", "very long, thin legs", "lives in icy water"], "In 2021-22, billions of Bering Sea snow crabs vanished during a marine heatwave.", color="#C8783A", legs="long")
c("RedKingCrab", "Red King Crab", "Paralithodes camtschaticus", "invertebrate", "crab", "crawl", 0.28, ["commercial catch", "predator"], "marine",
  ["spiky red-purple shell", "huge legs up to 1.8 m across", "only 6 walking legs show (plus claws)"],
  "Brought to the Barents Sea by Soviet scientists in the 1960s, it is now an invasive species there.", color="#A8343A", legs="spiky")
c("DungenessCrab", "Dungeness Crab", "Metacarcinus magister", "invertebrate", "crab", "crawl", 0.2, ["commercial catch", "predator"], "marine",
  ["wide purple-brown shell", "white-tipped claws", "eats clams and small crabs"], "Only males above a set size can be kept; females are always thrown back.", color="#7A5A6A")
c("BlueCrab", "Blue Crab", "Callinectes sapidus", "invertebrate", "crab", "crawl", 0.2, ["commercial catch", "predator"], "both",
  ["bright blue claws (red-tipped on females)", "back legs shaped like paddles for swimming", "olive shell with spikes at the sides"],
  "Its Latin name means 'beautiful savory swimmer'.", color="#6A7A5A", paddles=True)
c("SeaScallop", "Atlantic Sea Scallop", "Placopecten magellanicus", "invertebrate", "scallop", "crawl", 0.2, ["commercial catch", "filter feeder"], "marine",
  ["fan-shaped shell with fine ridges", "a row of up to 200 tiny blue eyes", "swims by clapping its shell"],
  "Scallops swim away from sea stars by clapping their shells together.", color="#C8A07A")
c("GreatScallop", "Great Scallop", "Pecten maximus", "invertebrate", "scallop", "crawl", 0.15, ["commercial catch", "filter feeder"], "marine",
  ["fan shell with broad ribs", "one flat and one curved half", "tiny eyes along the edge"], "Scallop shells were the badge of medieval pilgrims to Santiago de Compostela.", color="#D8925A", ribs=True)
c("RedSwampCrayfish", "Red Swamp Crayfish", "Procambarus clarkii", "invertebrate", "crayfish", "crawl", 0.12, ["commercial catch", "scavenger"], "freshwater",
  ["dark red body with bumpy claws", "black stripe on top of the tail", "digs chimney burrows in mud"],
  "Louisiana farms grow crawfish in rice fields; elsewhere it's a harmful invader.", color="#8A2A22")
c("GiantFreshwaterPrawn", "Giant Freshwater Prawn", "Macrobrachium rosenbergii", "invertebrate", "crayfish", "crawl", 0.3, ["commercial catch", "scavenger"], "freshwater",
  ["very long blue claws on adult males", "blue-grey body", "young need salty water near the river mouth"], "Babies drift to the estuary, then the young walk back up the river.", color="#4E6A8A")

# ---- food webs.  "eater: food ..."  and  "species ~ habitat ..."
WEB = {
 "north-pacific": """
  zoo: phyto
  purpleurchin: kelp
  seaotter: purpleurchin
  ochrestar: purpleurchin
  SockeyeSalmon: zoo
  ChinookSalmon: PacificSaury SockeyeSalmon
  PacificSaury: zoo
  CopperRockfish: zoo PacificSaury
  Lingcod: CopperRockfish PacificSaury
  orca: ChinookSalmon seaotter
  humpback: zoo PacificSaury
  brownbear: SockeyeSalmon ChinookSalmon
  baldeagle: SockeyeSalmon
  GreatWhiteShark: Lingcod ChinookSalmon
  decomp: brownbear humpback
  kelp: decomp
  CopperRockfish ~ kelp
  Garibaldi ~ kelp
  Garibaldi: zoo
  Lingcod ~ kelp
  """,
 "north-atlantic": """
  zoo: phyto
  AtlanticHerring: zoo
  Capelin: zoo
  AtlanticMackerel: zoo AtlanticHerring
  AtlanticCod: Capelin AtlanticHerring greenurchin
  greenurchin: kelp
  puffin: AtlanticHerring Capelin
  humpback: zoo Capelin AtlanticHerring
  AtlanticBluefinTuna: AtlanticHerring AtlanticMackerel
  moonjelly: zoo
  leatherback: moonjelly
  BaskingShark: zoo
  GreatWhiteShark: AtlanticBluefinTuna
  oyster: phyto
  horseshoe: oyster
  StripedBass: AtlanticHerring horseshoe
  decomp: humpback
  phyto: decomp humpback
  AtlanticCod ~ kelp
  """,
 "arctic": """
  zoo: phyto
  PolarCod: zoo
  Capelin: zoo
  AtlanticHerring: zoo
  ArcticChar: zoo PolarCod
  ringedseal: PolarCod ArcticChar
  polarbear: ringedseal
  GreenlandShark: ringedseal GreenlandHalibut
  GreenlandHalibut: PolarCod Capelin
  puffin: Capelin
  orca: ringedseal
  decomp: polarbear
  phyto: decomp
  ringedseal ~ seaice
  polarbear ~ seaice
  PolarCod ~ seaice
  """,
 "mediterranean": """
  zoo: phyto
  medurchin: seagrass
  EuropeanSardine: zoo phyto
  EuropeanAnchovy: zoo
  Salema: seagrass
  RedMullet: zoo
  RedLionfish: RedMullet Salema
  GiltheadBream: medurchin
  octopus: RedMullet medurchin
  DuskyGrouper: octopus Salema
  moonjelly: zoo
  loggerhead: moonjelly octopus
  AtlanticBluefinTuna: EuropeanSardine EuropeanAnchovy
  Swordfish: octopus EuropeanSardine
  monkseal: octopus DuskyGrouper
  decomp: seagrass
  seagrass: decomp
  RedMullet ~ seagrass
  Salema ~ seagrass
  DuskyGrouper ~ seagrass
  """,
 "caribbean": """
  zoo: phyto
  diadema: reefalgae
  StoplightParrotfish: reefalgae
  QueenAngelfish: sponge
  hawksbill: sponge
  greenturtle: seagrass
  manatee: seagrass
  RoundSardinella: zoo
  NassauGrouper: StoplightParrotfish RoundSardinella
  RedSnapper: RoundSardinella
  GreatBarracuda: RedSnapper RoundSardinella
  Tarpon: RoundSardinella
  pelican: RoundSardinella
  WhaleShark: zoo
  sponge: phyto
  coral: phyto
  RedLionfish: StoplightParrotfish
  decomp: coral
  NassauGrouper ~ coral
  StoplightParrotfish ~ coral
  RedSnapper ~ mangrove
  Tarpon ~ mangrove
  """,
 "coral-triangle": """
  zoo: phyto
  coral: zoo
  BlueTang: reefalgae
  MandarinFish: zoo
  Clownfish: zoo
  cots: coral
  HumpheadWrasse: cots giantclam
  giantclam: phyto
  greenturtle: seagrass
  dugong: seagrass
  IndianMackerel: zoo
  GiantTrevally: IndianMackerel BlueTang
  BlacktipReefShark: GiantTrevally IndianMackerel
  ReefMantaRay: zoo
  WhaleShark: zoo
  decomp: coral
  Clownfish ~ anemone
  anemone ~ coral
  BlueTang ~ coral
  HumpheadWrasse ~ coral
  MandarinFish ~ coral
  """,
 "red-sea": """
  zoo: phyto
  coral: zoo
  MaskedButterflyfish: coral
  cots: coral
  HumpheadWrasse: cots
  PicassoTriggerfish: reefalgae
  EmperorAngelfish: sponge
  IndianMackerel: zoo
  RedLionfish: IndianMackerel
  BlacktipReefShark: IndianMackerel GiantTrevally
  GiantTrevally: IndianMackerel
  dugong: seagrass
  greenturtle: seagrass
  hawksbill: sponge
  sponge: phyto
  MaskedButterflyfish ~ coral
  EmperorAngelfish ~ coral
  RedLionfish ~ coral
  """,
 "indian-ocean": """
  zoo: phyto
  coral: zoo
  BlueTang: reefalgae
  MoorishIdol: sponge
  Clownfish: zoo
  cots: coral
  HumpheadWrasse: cots
  IndianMackerel: zoo
  YellowfinTuna: IndianMackerel
  Sailfish: IndianMackerel
  GiantTrevally: IndianMackerel
  ReefMantaRay: zoo
  WhaleShark: zoo
  greenturtle: seagrass
  dugong: seagrass
  GreatWhiteShark: YellowfinTuna
  sponge: phyto
  Clownfish ~ anemone
  BlueTang ~ coral
  MoorishIdol ~ coral
  """,
 "nw-pacific": """
  zoo: phyto
  PacificSaury: zoo
  moonjelly: zoo
  RedSeaBream: zoo
  JapaneseAmberjack: PacificSaury
  ChumSalmon: zoo moonjelly
  SockeyeSalmon: zoo
  TigerPuffer: RedSeaBream
  JapaneseEel: zoo
  orca: ChumSalmon
  humpback: PacificSaury zoo
  brownbear: ChumSalmon SockeyeSalmon
  decomp: brownbear
  """,
 "humboldt": """
  zoo: phyto
  PeruvianAnchoveta: phyto zoo
  ChileanJackMackerel: PeruvianAnchoveta zoo
  squid: PeruvianAnchoveta ChileanJackMackerel
  humboldtpenguin: PeruvianAnchoveta
  guanay: PeruvianAnchoveta
  sealion: PeruvianAnchoveta squid
  PatagonianToothfish: squid
  humpback: zoo
  orca: sealion
  decomp: guanay
  phyto: decomp
  """,
 "south-atlantic": """
  zoo: phyto
  kelp: decomp
  RoundSardinella: zoo phyto
  CapeHake: RoundSardinella
  Snoek: RoundSardinella
  africanpenguin: RoundSardinella
  furseal: RoundSardinella CapeHake
  GreatWhiteShark: furseal
  humpback: zoo
  YellowfinTuna: RoundSardinella
  leatherback: moonjelly
  moonjelly: zoo
  OrangeRoughy: zoo
  decomp: humpback
  phyto: decomp
  """,
 "southern-ocean": """
  krill: phyto
  AntarcticSilverfish: krill
  MackerelIcefish: krill
  adelie: krill AntarcticSilverfish
  leopardseal: adelie krill
  humpback: krill
  AntarcticToothfish: AntarcticSilverfish MackerelIcefish
  orca: leopardseal AntarcticToothfish
  decomp: humpback
  phyto: decomp humpback
  krill ~ seaice
  """,
 "great-lakes": """
  zoo: phyto
  zebramussel: phyto
  fwmussel: phyto
  RoundGoby: zebramussel
  YellowPerch: zoo
  LakeWhitefish: zoo
  Bluegill: zoo
  Walleye: YellowPerch RoundGoby
  SmallmouthBass: RoundGoby
  LargemouthBass: Bluegill YellowPerch
  NorthernPike: YellowPerch
  Muskellunge: YellowPerch
  LakeTrout: LakeWhitefish
  LakeSturgeon: RoundGoby fwmussel
  SeaLamprey: LakeTrout LakeWhitefish
  osprey: YellowPerch Walleye
  baldeagle: LakeWhitefish
  beaver: waterweed
  fwmussel ~ SmallmouthBass
  Bluegill ~ waterweed
  NorthernPike ~ waterweed
  """,
 "mississippi": """
  zoo: phyto
  fwmussel: phyto
  zebramussel: phyto
  SilverCarp: phyto zoo
  Paddlefish: zoo
  Bluegill: zoo
  ChannelCatfish: Bluegill fwmussel
  LargemouthBass: Bluegill
  AlligatorGar: ChannelCatfish SilverCarp
  alligator: AlligatorGar ChannelCatfish
  osprey: Bluegill
  beaver: waterweed
  Bluegill ~ waterweed
  fwmussel ~ LargemouthBass
  LargemouthBass ~ alligator
  """,
 "amazon": """
  zoo: phyto
  Tambaqui: floodforest zoo
  NeonTetra: zoo
  Discus: zoo
  RedBelliedPiranha: NeonTetra Tambaqui
  SilverArowana: NeonTetra
  Arapaima: Tambaqui RedBelliedPiranha
  RedtailCatfish: RedBelliedPiranha
  boto: RedBelliedPiranha Tambaqui
  giantotter: RedBelliedPiranha
  caiman: RedBelliedPiranha Arapaima
  decomp: floodforest
  phyto: decomp
  Tambaqui ~ floodforest
  NeonTetra ~ floodforest
  floodforest ~ Tambaqui
  """,
 "african-lakes": """
  zoo: phyto
  NileTilapia: phyto
  ElectricYellowCichlid: zoo
  ElephantnoseFish: zoo
  NilePerch: NileTilapia ElectricYellowCichlid
  AfricanTigerfish: NileTilapia
  ElectricCatfish: ElectricYellowCichlid
  MarbledLungfish: ElephantnoseFish
  nilecroc: NilePerch ElectricCatfish
  fisheagle: NileTilapia
  hippo: grass
  phyto: hippo
  """,
 "mekong": """
  zoo: phyto
  MekongGiantCatfish: phyto
  GiantBarb: phyto
  SiameseFightingFish: zoo
  CommonCarp: zoo
  ClownFeatherback: SiameseFightingFish CommonCarp
  StripedSnakehead: SiameseFightingFish CommonCarp
  GiantFreshwaterStingray: CommonCarp
  irrawaddy: CommonCarp GiantBarb
  siamesecroc: StripedSnakehead
  SiameseFightingFish ~ waterweed
  """,
 "european-rivers": """
  zoo: phyto
  CommonCarp: zoo
  RoundGoby: zoo
  Grayling: zoo
  BrownTrout: zoo Grayling
  EuropeanPerch: zoo RoundGoby
  Zander: EuropeanPerch RoundGoby
  NorthernPike: EuropeanPerch CommonCarp
  WelsCatfish: CommonCarp
  AtlanticSalmon: zoo
  EuropeanEel: zoo
  BelugaSturgeon: RoundGoby
  osprey: BrownTrout EuropeanPerch
  beaver: waterweed
  BrownTrout ~ beaver
  NorthernPike ~ waterweed
  """,
 "baikal": """
  zoo: phyto
  baikalsponge: phyto
  Golomyanka: zoo
  BaikalOmul: zoo
  Grayling: zoo
  EuropeanPerch: zoo
  SiberianSturgeon: zoo
  nerpa: Golomyanka BaikalOmul
  decomp: nerpa
  phyto: decomp
  """,
 "murray-darling": """
  zoo: phyto
  crayfish: waterweed
  GoldenPerch: zoo crayfish
  AustralianLungfish: crayfish
  MurrayCod: GoldenPerch crayfish
  platypus: zoo
  auspelican: GoldenPerch
  CommonCarp: waterweed
  GoldenPerch ~ waterweed
  """,
}

# ---- events: an invader (or a climate change) and a fishery, per place
EVENTS = {
 "north-pacific": dict(event=("climate", "Marine heatwave", "Warm water hits the kelp forest; sea stars die of a wasting disease, urchins boom.", {"kelp": -0.6, "ochrestar": -0.9}), fishery="SockeyeSalmon"),
 "north-atlantic": dict(event=("climate", "Warming Gulf of Maine", "One of the fastest-warming seas: cold-water plankton and cod move north.", {"zoo": -0.4, "AtlanticCod": -0.3}), fishery="AtlanticCod"),
 "arctic": dict(event=("climate", "Sea ice melts", "Less ice: less ice algae, fewer polar cod, and seals lose their pupping ice.", {"seaice": -0.8}), fishery="Capelin"),
 "mediterranean": dict(event=("invader", "RedLionfish", "Lionfish arrive through the Suez Canal and eat small reef fish.", {}), fishery="AtlanticBluefinTuna"),
 "caribbean": dict(event=("invader", "RedLionfish", "Pacific lionfish, probably released from aquariums, have no predators here.", {}), fishery="NassauGrouper"),
 "coral-triangle": dict(event=("climate", "Coral bleaching", "Hot water makes corals expel their algae and turn white.", {"coral": -0.7}), fishery="HumpheadWrasse"),
 "red-sea": dict(event=("climate", "Coral bleaching", "Red Sea corals are among the most heat-tolerant in the world, but not immune.", {"coral": -0.4}), fishery="GiantTrevally"),
 "indian-ocean": dict(event=("climate", "Coral bleaching", "In 1998 most corals in the Maldives and Seychelles bleached.", {"coral": -0.7}), fishery="YellowfinTuna"),
 "nw-pacific": dict(event=("climate", "Warming Kuroshio", "Saury move offshore as the sea warms.", {"PacificSaury": -0.5}), fishery="PacificSaury"),
 "humboldt": dict(event=("climate", "El Niño", "Warm water stops the upwelling that feeds plankton. Anchoveta crash.", {"phyto": -0.7}), fishery="PeruvianAnchoveta"),
 "south-atlantic": dict(event=("climate", "Sardines move east", "Sardines shift away from penguin colonies.", {"RoundSardinella": -0.4}), fishery="CapeHake"),
 "southern-ocean": dict(event=("climate", "Sea ice shrinks", "Young krill feed on algae under the sea ice.", {"seaice": -0.7}), fishery="krill"),
 "great-lakes": dict(event=("invader", "zebramussel", "Zebra mussels filter the plankton away from native fish and mussels.", {}), fishery="LakeWhitefish"),
 "mississippi": dict(event=("invader", "SilverCarp", "Asian carp eat the plankton that young native fish need.", {}), fishery="Paddlefish"),
 "amazon": dict(event=("climate", "Deforestation", "Cutting the flooded forest removes the fruit that fish eat.", {"floodforest": -0.7}), fishery="Arapaima"),
 "african-lakes": dict(event=("invader", "NilePerch", "Nile perch were released into Lake Victoria in the 1950s; hundreds of cichlid species vanished.", {}), fishery="NilePerch"),
 "mekong": dict(event=("climate", "Dams", "Dams block fish migrations and trap the mud that feeds the river.", {"MekongGiantCatfish": -0.6, "GiantBarb": -0.4}), fishery="GiantBarb"),
 "european-rivers": dict(event=("invader", "RoundGoby", "Round gobies came from the Black Sea and spread through European rivers.", {}), fishery="EuropeanEel"),
 "baikal": dict(event=("climate", "Warming lake", "Baikal is warming; its ice season is getting shorter.", {"zoo": -0.3}), fishery="BaikalOmul"),
 "murray-darling": dict(event=("invader", "CommonCarp", "European carp now make up most of the fish weight in many Murray-Darling rivers.", {}), fishery="MurrayCod"),
}

# ---- commercial catches added in v0.8 (who they eat and who eats them)
WEB_ADD = {
 "north-pacific": """
  AlaskaPollock: zoo
  PacificSardine: phyto zoo
  ChubMackerel: zoo PacificSardine
  PinkSalmon: zoo
  CohoSalmon: PacificSaury zoo
  Sablefish: AlaskaPollock
  Albacore: PacificSaury PacificSardine
  humpback: PacificSardine
  GreatWhiteShark: Albacore
  """,
 "nw-pacific": """
  AlaskaPollock: zoo
  JapaneseAnchovy: phyto zoo
  ChubMackerel: JapaneseAnchovy zoo
  LargeheadHairtail: JapaneseAnchovy
  SkipjackTuna: JapaneseAnchovy PacificSaury
  Albacore: PacificSaury JapaneseAnchovy
  PinkSalmon: zoo
  CohoSalmon: zoo JapaneseAnchovy
  JapaneseAmberjack: JapaneseAnchovy
  """,
 "north-atlantic": """
  AtlanticMenhaden: phyto zoo
  StripedBass: AtlanticMenhaden
  humpback: AtlanticMenhaden
  Saithe: AtlanticHerring Capelin
  BlueWhiting: zoo
  EuropeanHake: BlueWhiting AtlanticHerring
  EuropeanPlaice: zoo
  CommonSole: zoo
  Turbot: AtlanticHerring
  EuropeanSeaBass: AtlanticHerring
  Albacore: AtlanticMackerel
  """,
 "arctic": """
  Saithe: Capelin AtlanticHerring
  PinkSalmon: zoo
  """,
 "mediterranean": """
  EuropeanHake: EuropeanSardine EuropeanAnchovy
  BlueWhiting: zoo
  CommonSole: zoo
  Turbot: EuropeanSardine
  EuropeanSeaBass: EuropeanSardine
  Albacore: EuropeanAnchovy
  """,
 "caribbean": """
  SkipjackTuna: RoundSardinella
  BigeyeTuna: RoundSardinella
  LargeheadHairtail: RoundSardinella
  """,
 "coral-triangle": """
  SkipjackTuna: zoo IndianMackerel
  BigeyeTuna: IndianMackerel
  Milkfish: reefalgae phyto
  LargeheadHairtail: IndianMackerel
  NarrowBarredSpanishMackerel: IndianMackerel
  """,
 "indian-ocean": """
  IndianOilSardine: phyto
  Hilsa: phyto zoo
  SkipjackTuna: IndianOilSardine
  BigeyeTuna: IndianMackerel
  Albacore: IndianOilSardine
  Milkfish: phyto
  LargeheadHairtail: IndianOilSardine
  NarrowBarredSpanishMackerel: IndianOilSardine IndianMackerel
  YellowfinTuna: IndianOilSardine
  """,
 "red-sea": """
  NarrowBarredSpanishMackerel: IndianMackerel
  """,
 "south-atlantic": """
  ArgentineHake: RoundSardinella
  PacificSardine: phyto zoo
  africanpenguin: PacificSardine
  SkipjackTuna: RoundSardinella
  BigeyeTuna: RoundSardinella
  Albacore: PacificSardine
  LargeheadHairtail: RoundSardinella
  """,
 "humboldt": """
  ChubMackerel: PeruvianAnchoveta zoo
  PacificSardine: phyto zoo
  """,
 "mississippi": """
  GrassCarp: waterweed
  """,
 "european-rivers": """
  GrassCarp: waterweed
  """,
 "african-lakes": """
  Dagaa: zoo
  NilePerch: Dagaa
  """,
 "mekong": """
  Pangasius: zoo phyto
  SiameseMudCarp: phyto
  ClownFeatherback: SiameseMudCarp
  StripedSnakehead: SiameseMudCarp
  irrawaddy: SiameseMudCarp
  """,
}
for _r, _t in WEB_ADD.items(): WEB[_r] = WEB[_r] + _t
COMMERCIAL = {}
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "commercial.py")).read().replace("C = {", "COMMERCIAL = {", 1))

SHELL_ADD = {
 "north-atlantic": """
  NorthernShrimp: phyto zoo
  AtlanticCod: NorthernShrimp
  EuropeanHake: NorthernShrimp
  SeaScallop: phyto
  GreatScallop: phyto
  BlueCrab: oyster decomp
  StripedBass: BlueCrab
  AmericanLobster: greenurchin BlueCrab SeaScallop
  NorwayLobster: decomp zoo
  Monkfish: NorwayLobster
  """,
 "arctic": """
  NorthernShrimp: phyto zoo
  SnowCrab: decomp zoo
  GreenlandHalibut: NorthernShrimp
  ringedseal: NorthernShrimp
  AtlanticWolffish: SnowCrab
  """,
 "north-pacific": """
  DungenessCrab: decomp zoo
  RedKingCrab: purpleurchin decomp
  SnowCrab: decomp zoo
  seaotter: DungenessCrab RedKingCrab
  Lingcod: DungenessCrab
  PacificHalibut: AlaskaPollock RedKingCrab
  """,
 "nw-pacific": """
  SnowCrab: decomp zoo
  RedKingCrab: decomp zoo
  """,
 "mediterranean": """
  NorwayLobster: decomp zoo
  octopus: NorwayLobster
  EuropeanHake: NorwayLobster
  GreatScallop: phyto
  """,
 "caribbean": """
  CaribbeanSpinyLobster: diadema decomp
  NassauGrouper: CaribbeanSpinyLobster
  """,
 "humboldt": """
  WhitelegShrimp: phyto decomp
  ChileanJackMackerel: WhitelegShrimp
  """,
 "coral-triangle": """
  GiantTigerPrawn: phyto decomp
  GiantTrevally: GiantTigerPrawn
  GiantTigerPrawn ~ mangrove
  """,
 "indian-ocean": """
  GiantTigerPrawn: phyto decomp
  GiantTrevally: GiantTigerPrawn
  """,
 "mississippi": """
  RedSwampCrayfish: waterweed decomp
  LargemouthBass: RedSwampCrayfish
  ChannelCatfish: RedSwampCrayfish
  alligator: RedSwampCrayfish
  """,
 "mekong": """
  GiantFreshwaterPrawn: phyto zoo
  StripedSnakehead: GiantFreshwaterPrawn
  """,
}
for _r, _t in SHELL_ADD.items(): WEB[_r] = WEB[_r] + _t

ABSTRACT = {"seaice": "Sea ice", "grass": "Riverbank grass"}

def parse(text):
    eats, homes = [], []
    for line in text.strip().splitlines():
        line = line.strip()
        if ":" in line:
            a, b = line.split(":"); eats += [[f, a.strip()] for f in b.split()]
        elif "~" in line:
            a, b = line.split("~"); homes += [[a.strip(), h] for h in b.split()]
    return eats, homes

if __name__ == "__main__":
    fish = {m["file"]: m for m in json.load(open(sys.argv[1]))}
    out_dir = sys.argv[2]
    places = {}
    used = set()
    for r, text in WEB.items():
        eats, homes = parse(text)
        ev = EVENTS[r]
        kind, a, b, effects = ev["event"]
        nodes = sorted({x for e in eats + homes for x in e} | ({a} if kind == "invader" else set()) | set(effects))
        for n in nodes:
            assert n in fish or n in C or n in ABSTRACT, (r, n)
            if n in C: used.add(n)
        if kind == "invader" and a not in [e[1] for e in eats]:
            raise SystemExit(f"{r}: invader {a} needs a diet line")
        assert ev["fishery"] in nodes, (r, ev["fishery"])
        fisheries = [ev["fishery"]] + sorted(n for n in nodes if n in COMMERCIAL and n != ev["fishery"] and "banned" not in COMMERCIAL[n][0] and n != (a if kind == "invader" else None))
        places[r] = dict(nodes=nodes, eats=eats, homes=homes, fishery=ev["fishery"], fisheries=fisheries,
                         event=dict(kind=kind, target=a if kind == "invader" else "", title=b if kind == "climate" and False else (a if kind == "climate" else fish.get(a, C.get(a, {})).get("name", a)),
                                    text=b, effects=[[k, v] for k, v in effects.items()]))
    for k, v in C.items():
        v["regions"] = sorted(r for r, p in places.items() if k in p["nodes"])
    unused = set(C) - used
    assert not unused, unused
    json.dump(dict(places=places, critters=list(C.values()), abstract=ABSTRACT), open(f"{out_dir}/ecosystems.json", "w"), indent=1, ensure_ascii=False)
    print(len(C), "critters;", sum(len(p["nodes"]) for p in places.values()), "web members;", sum(len(p["eats"]) for p in places.values()), "feeding links")
