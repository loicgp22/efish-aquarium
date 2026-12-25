// Fish Life: biomes, food chains and species facts.
// Tier 1 is where you start; the top tier is the biome's apex predator.
// eats: species keys this animal hunts, plus food kinds: 'plankton', 'algae', 'bottom' (worms, shrimp, crabs).
// style: school (stays in a school), dart (quick turns near cover), ambush (waits still, then lunges),
//        cruise (keeps swimming), bottom (lies on the floor), patrol (slow cruise, big turns).

export const MODES = {
  young: {
    key: 'young', name: 'Young Explorer', ages: 'about 6–9',
    blurb: 'Quick dives, easy controls, gentle danger. A dive or two unlocks the next animal.',
    tierXP: 400, diveTime: 75, threats: 2, threatSpeed: 0.55, threatSense: 0.6, warn: true, assist: 0.9, reach: 0.35,
    hunger: false, stamina: false, fishing: 'nets', loseXP: 0, food: 2.5, fishXP: 2, survive: 60, escape: 20,
  },
  diver: {
    key: 'diver', name: 'Diver', ages: 'about 10–13',
    blurb: 'Hunger and energy, smart predators, fishing boats that change the sea while you play.',
    tierXP: 600, diveTime: 120, threats: 4, threatSpeed: 0.85, threatSense: 1, warn: true, assist: 0.65, reach: 0.2,
    hunger: true, stamina: true, fishing: 'boats', loseXP: 0.25, food: 4, fishXP: 2, survive: 60, escape: 20,
  },
  bio: {
    key: 'bio', name: 'Biologist', ages: '14+ and adults',
    blurb: 'The full simulation: populations, fishing gear and bycatch, a skill task for every unlock.',
    tierXP: 1100, diveTime: 180, threats: 6, threatSpeed: 1, threatSense: 1.25, warn: false, assist: 0.4, reach: 0.1,
    hunger: true, stamina: true, fishing: 'fleet', loseXP: 0.5, food: 3, fishXP: 1.5, survive: 80, escape: 20,
  },
};

// Skill tasks (Biologist): finish the task for your tier, in any dive, to be allowed to move up.
export const TASKS = {
  escape3: { text: 'Escape 3 chases in one dive', test: d => d.escapes >= 3 },
  ambush4: { text: 'Catch 4 animals by ambush (still for 2 seconds, then strike) in one dive', test: d => d.ambushes >= 4 },
  eat8: { text: 'Catch 8 animals in one dive', test: d => d.fishEaten >= 8 },
  trawl: { text: 'Get close to a trawl net (within 5 m) and swim away free', test: d => d.trawlDodges >= 1 },
  school60: { text: 'Stay with your school for 60 seconds in one dive', test: d => d.schoolTime >= 60 },
};

// Hand-written chains (these replace the generated ones for the same place).
export const HAND = [
  {
    key: 'chesapeake', region: 'chesapeake', name: 'Chesapeake Bay', kind: 'Estuary', cont: 'na',
    blurb: 'The largest estuary in the US. Murky, grassy shallows where rivers meet the sea: a nursery for young fish.',
    fog: 20, gear: ['gillnet', 'trawl'],
    tiers: [['AtlanticMenhaden'], ['WinterFlounder', 'YellowPerch'], ['Bluefish', 'StripedBass'], ['SandTigerShark']],
    tasks: ['school60', 'ambush4', 'trawl'],
    sp: {
      AtlanticMenhaden: { eats: ['plankton'], style: 'school', speed: 1.0,
        fact: 'Menhaden swim with their mouths open to strain tiny plankton out of the water.',
        more: 'Almost every predator in the bay eats menhaden, and they keep the water cleaner by eating algae-rich plankton. They are caught in huge numbers for fishmeal and fish oil.' },
      WinterFlounder: { eats: ['bottom'], style: 'bottom', speed: 0.7,
        fact: 'A flounder has both eyes on one side of its head, so it can lie flat on the bottom and look up.',
        more: 'Winter flounder hide in the sand and change colour to match it, then snap up worms, clams and small shrimp. The southern New England stock is very low.' },
      YellowPerch: { eats: ['bottom', 'plankton'], style: 'dart', speed: 0.9,
        fact: 'Yellow perch live in the fresher water up the bay\'s rivers, where the water is less salty.',
        more: 'Perch eat insect larvae, small shrimp and little fish, and are food for striped bass. In spring they lay long ribbons of eggs on plants and branches.' },
      Bluefish: { eats: ['AtlanticMenhaden', 'WinterFlounder'], style: 'cruise', speed: 1.25,
        fact: 'Bluefish have razor-sharp teeth and hunt in packs, driving schools of menhaden to the surface.',
        more: 'A bluefish "blitz" can turn the water white with splashing bait. Young bluefish grow up in estuaries like the Chesapeake before heading out to sea.' },
      StripedBass: { eats: ['AtlanticMenhaden', 'WinterFlounder', 'YellowPerch'], style: 'cruise', speed: 1.1,
        fact: 'Most Atlantic striped bass are born in the rivers that flow into the Chesapeake Bay.',
        more: 'Stripers swim up rivers to spawn in spring. The stock collapsed in the 1980s, recovered under strict limits, and is now rebuilding again after more overfishing.' },
      SandTigerShark: { eats: ['Bluefish', 'StripedBass', 'AtlanticMenhaden', 'WinterFlounder'], style: 'patrol', speed: 0.9,
        fact: 'Sand tiger sharks gulp air at the surface and hold it in their stomach so they can float without sinking.',
        more: 'Despite their scary teeth, sand tigers are slow and calm. They have only 1–2 pups every two years, so they are very easy to overfish and are protected in US waters.' },
    },
  },
  {
    key: 'great-barrier-reef', region: 'great-barrier-reef', name: 'Great Barrier Reef', kind: 'Coral reef', cont: 'oc',
    blurb: 'Clear, warm water full of coral heads to hide in. Lots of food, lots of hunters.',
    gear: ['line', 'gillnet'],
    tiers: [['Clownfish', 'BlueTang'], ['RedLionfish', 'PicassoTriggerfish'], ['GreatBarracuda', 'GiantTrevally'], ['BlacktipReefShark']],
    tasks: ['escape3', 'ambush4', 'eat8'],
    sp: {
      Clownfish: { eats: ['plankton', 'algae'], style: 'dart', speed: 0.8, home: 'anemone',
        fact: 'Clownfish live inside stinging anemones. A slimy coat protects them from the stings.',
        more: 'The anemone protects the clownfish, and the clownfish cleans the anemone and chases off fish that eat it. All clownfish are born male; the biggest one in a group becomes female.' },
      BlueTang: { eats: ['algae', 'plankton'], style: 'dart', speed: 1.0,
        fact: 'Blue tangs graze on algae. That helps coral, because too much algae can smother it.',
        more: 'A blue tang has a sharp spine like a scalpel on each side of its tail. It flicks it out when threatened.' },
      RedLionfish: { eats: ['Clownfish', 'bottom'], style: 'ambush', speed: 0.65,
        fact: 'Lionfish spread their big fins to corner small fish, then swallow them whole.',
        more: 'Their spines are venomous, so very few animals hunt them. Here they are native, but in the Caribbean they are an invasive species that eats reef fish faster than they can be replaced.' },
      PicassoTriggerfish: { eats: ['bottom', 'algae'], style: 'dart', speed: 0.8,
        fact: 'Triggerfish have strong teeth that crush crabs, snails and sea urchins.',
        more: 'When scared, a triggerfish dives into a crack in the reef and locks its first back spine upright (the "trigger") so it can\'t be pulled out.' },
      GreatBarracuda: { eats: ['Clownfish', 'BlueTang', 'PicassoTriggerfish'], style: 'ambush', speed: 1.4,
        fact: 'Barracuda hang still in the water, then burst forward at high speed to grab prey.',
        more: 'Their long jaw is lined with fang-like teeth. Big barracuda can carry ciguatera, a toxin from reef algae that builds up through the food chain.' },
      GiantTrevally: { eats: ['Clownfish', 'BlueTang', 'PicassoTriggerfish'], style: 'cruise', speed: 1.35,
        fact: 'Giant trevally hunt in packs, and some even leap out of the water to catch seabirds.',
        more: 'GTs are top reef hunters that patrol drop-offs and channels. They are popular with sport fishers, who usually release them.' },
      BlacktipReefShark: { eats: ['Clownfish', 'BlueTang', 'PicassoTriggerfish'], style: 'patrol', speed: 1.1,
        fact: 'Blacktip reef sharks patrol shallow reef flats, sometimes in water so shallow their fin sticks out.',
        more: 'Reef sharks keep reef fish populations healthy by catching the slow and sick. Reefs with more sharks usually have more fish overall.' },
    },
  },
  {
    key: 'north-atlantic', region: 'north-atlantic', name: 'North Atlantic', kind: 'Open ocean', cont: 'oceans',
    blurb: 'Cold, deep open water. Huge schools, fast hunters, and nowhere much to hide.',
    gear: ['trawl', 'line', 'gillnet'],
    tiers: [['AtlanticHerring', 'Capelin'], ['AtlanticMackerel', 'AtlanticCod'], ['AtlanticBluefinTuna', 'Swordfish', 'BlueShark'], ['GreatWhiteShark']],
    tasks: ['school60', 'escape3', 'trawl'],
    sp: {
      AtlanticHerring: { eats: ['plankton'], style: 'school', speed: 1.0,
        fact: 'Herring live in schools that can hold millions of fish.',
        more: 'Herring eat tiny copepods and krill, and are eaten by cod, tuna, whales, seals and seabirds. Some stocks crashed from overfishing and recovered after fishing was stopped.' },
      Capelin: { eats: ['plankton'], style: 'school', speed: 0.95,
        fact: 'Capelin are small, but cod, whales and puffins all depend on them for food.',
        more: 'In early summer capelin come to beaches to spawn, sometimes washing right up on the sand. Fishing is closed in years when the stock is low.' },
      AtlanticMackerel: { eats: ['plankton', 'Capelin'], style: 'school', speed: 1.3,
        fact: 'Mackerel have no swim bladder, so they must keep swimming or they sink.',
        more: 'Mackerel school by the thousands and migrate north in summer. Catches in the Northeast Atlantic have been above scientific advice for years.' },
      AtlanticCod: { eats: ['Capelin', 'AtlanticHerring', 'bottom'], style: 'patrol', speed: 0.8,
        fact: 'Cod stay near the bottom and eat almost anything, from crabs to capelin.',
        more: 'The Grand Banks cod fishery off Canada collapsed in 1992 from overfishing and has still not fully recovered.' },
      AtlanticBluefinTuna: { eats: ['AtlanticHerring', 'AtlanticMackerel', 'Capelin'], style: 'cruise', speed: 1.6,
        fact: 'Bluefin tuna keep their muscles warmer than the water, so they can swim fast even in cold seas.',
        more: 'Bluefin cross the whole Atlantic. They were badly overfished, then recovered strongly after strict quotas from 2007: a real conservation success.' },
      Swordfish: { eats: ['AtlanticMackerel', 'AtlanticHerring'], style: 'cruise', speed: 1.5,
        fact: 'Swordfish heat their eyes and brain so they can see well in cold, deep water.',
        more: 'They slash at schools with their bill, then eat the stunned fish. The North Atlantic stock was rebuilt by 2009 after strict limits.' },
      BlueShark: { eats: ['AtlanticMackerel', 'AtlanticHerring'], style: 'patrol', speed: 1.2,
        fact: 'Blue sharks travel thousands of kilometres around the Atlantic, following the currents.',
        more: 'Blue sharks are one of the most common sharks caught as bycatch on tuna and swordfish longlines.' },
      GreatWhiteShark: { eats: ['AtlanticBluefinTuna', 'AtlanticCod', 'BlueShark', 'Swordfish'], style: 'patrol', speed: 1.15,
        fact: 'Great whites can sense the tiny electric signals of a heartbeat in the water.',
        more: 'Great whites are protected in US waters. Off Cape Cod they returned as the grey seal population recovered: a sign of a healthier food web.' },
    },
  },
];

export const FOOD = {
  plankton: { color: 0xcfe9a8, size: 0.07, name: 'plankton' },
  algae: { color: 0x5fae4a, size: 0.09, name: 'algae' },
  bottom: { color: 0xd8875a, size: 0.08, name: 'worms and shrimp' },
};

export const CONTINENTS = [['all', 'World'], ['na', 'North America'], ['sa', 'South America'], ['eu', 'Europe'], ['af', 'Africa'], ['as', 'Asia'], ['oc', 'Oceania'], ['oceans', 'Open oceans']];
export const WORKSHEET = k => `https://loicgp22.github.io/efish-aquarium/worksheets/Fish-ID-${k}.pdf`;

export const GEAR = {
  gillnet: { name: 'Gillnet', what: 'A wall of fine net that fish swim into and get stuck by the gills. Catches lots of bycatch: anything the right size.' },
  trawl: { name: 'Trawl', what: 'A big bag-shaped net dragged by a boat. Bottom trawls scrape the sea floor and catch everything in their path.' },
  line: { name: 'Hook and line', what: 'Baited hooks on lines. Fairly selective, but longlines with thousands of hooks also catch sharks, turtles and seabirds.' },
};
