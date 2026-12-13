// How each species lives: where in the water it stays, how fast it moves and in what style.
//   zone  : band of the water column, 0 = seafloor .. 1 = surface
//   speed : multiplier on the size-based cruising speed
//   style : cruise (never stops, long straight runs) | wander | hover (holds still near home, short moves)
//           | rest (lies on the bottom, short glides) | den (stays in a hole, peeks out) | graze (picks at the bottom/reef)
//   home  : reef | kelp | rocks | grass | anemone | trunks : stays near that kind of place (radius in units)
//   breathe: air-breather, rises to the surface every so often
//   night : active at night, rests by day ;  ambush: hunter that waits for prey to come close
const Z = { floor: [0, 0.04], bottom: [0.02, 0.22], low: [0.05, 0.45], mid: [0.2, 0.75], open: [0.25, 0.9], upper: [0.6, 0.92] };

const P = (zone, speed, style, extra = {}) => ({ zone: Z[zone] || zone, speed, style, ...extra });

// Species-level profiles (keys from FishSpecies.json)
const BY_KEY = {
  // ---- open-water cruisers
  AtlanticBluefinTuna: P('open', 1.6, 'cruise'), YellowfinTuna: P('open', 1.6, 'cruise'), BigeyeTuna: P('open', 1.4, 'cruise'), Albacore: P('open', 1.5, 'cruise'),
  SkipjackTuna: P('open', 1.5, 'cruise'), AtlanticMackerel: P('mid', 1.4, 'cruise'), ChubMackerel: P('mid', 1.3, 'cruise'), IndianMackerel: P('mid', 1.3, 'cruise'),
  ChileanJackMackerel: P('mid', 1.3, 'cruise'), JapaneseAmberjack: P('mid', 1.3, 'cruise'), NarrowBarredSpanishMackerel: P('mid', 1.4, 'cruise'),
  Swordfish: P('open', 1.5, 'cruise'), Sailfish: P('upper', 1.6, 'cruise'), MahiMahi: P('upper', 1.4, 'cruise'), GiantTrevally: P('mid', 1.4, 'cruise', { home: 'reef', r: 9 }),
  Bluefish: P('mid', 1.4, 'cruise'), Tarpon: P('upper', 1.0, 'wander'), Snoek: P('mid', 1.3, 'cruise'), Milkfish: P('upper', 1.1, 'cruise'),
  GreatWhiteShark: P('open', 0.9, 'cruise'), BlueShark: P('open', 1.0, 'cruise'), BlacktipReefShark: P('low', 1.1, 'cruise', { home: 'reef', r: 10 }),
  SandTigerShark: P('low', 0.6, 'cruise'), WhaleShark: P('upper', 0.45, 'cruise'), BaskingShark: P('upper', 0.45, 'cruise'), GreenlandShark: P('bottom', 0.35, 'cruise'),
  SpinyDogfish: P('bottom', 0.9, 'cruise'), LeopardShark: P('bottom', 0.8, 'cruise'),
  ReefMantaRay: P('upper', 0.6, 'cruise'),
  // ---- schooling forage fish: mid/upper water
  EuropeanSardine: P('upper', 1.1, 'wander'), EuropeanAnchovy: P('upper', 1.1, 'wander'), PeruvianAnchoveta: P('upper', 1.1, 'wander'), JapaneseAnchovy: P('upper', 1.1, 'wander'),
  PacificSardine: P('upper', 1.1, 'wander'), IndianOilSardine: P('upper', 1.1, 'wander'), RoundSardinella: P('upper', 1.1, 'wander'), AtlanticHerring: P('mid', 1.1, 'wander'),
  Capelin: P('mid', 1.1, 'wander'), PacificSaury: P('upper', 1.2, 'cruise'), AtlanticMenhaden: P('upper', 1.0, 'wander'), Hilsa: P('mid', 1.0, 'wander'),
  PolarCod: P('upper', 0.8, 'wander', { home: 'ice' }), AntarcticSilverfish: P('mid', 0.8, 'wander'), krill: P('upper', 0.6, 'wander'),
  // ---- bottom dwellers that lie still
  GreenlandHalibut: P('floor', 0.5, 'rest'), WinterFlounder: P('floor', 0.5, 'rest'), AtlanticHalibut: P('floor', 0.5, 'rest'), PacificHalibut: P('floor', 0.5, 'rest'),
  EuropeanPlaice: P('floor', 0.5, 'rest'), CommonSole: P('floor', 0.5, 'rest', { night: true }), Turbot: P('floor', 0.5, 'rest'),
  BluespottedRibbontailRay: P('floor', 0.6, 'rest', { home: 'reef', r: 8 }), SouthernStingray: P('floor', 0.6, 'rest'), OcellateRiverStingray: P('floor', 0.6, 'rest'),
  GiantFreshwaterStingray: P('floor', 0.5, 'rest'), Monkfish: P('floor', 0.2, 'rest', { ambush: true }), AtlanticWolffish: P('floor', 0.4, 'den', { home: 'rocks', r: 3 }),
  RoundGoby: P('floor', 0.5, 'rest'), MarbledLungfish: P('floor', 0.35, 'rest', { breathe: true }), AustralianLungfish: P('floor', 0.35, 'rest', { breathe: true }),
  MandarinFish: P('floor', 0.4, 'graze', { home: 'reef', r: 3 }),
  // ---- holes and dens
  MediterraneanMoray: P('floor', 0.3, 'den', { home: 'rocks', r: 2, night: true, ambush: true }), ElectricEel: P('bottom', 0.45, 'den', { home: 'trunks', r: 4, night: true, breathe: true }),
  JapaneseEel: P('floor', 0.5, 'den', { night: true }), EuropeanEel: P('floor', 0.5, 'den', { night: true }), SeaLamprey: P('bottom', 0.6, 'wander'),
  LargeheadHairtail: P('mid', 0.7, 'hover'),
  // ---- near the bottom, swimming
  AtlanticCod: P('bottom', 0.8, 'wander'), Haddock: P('bottom', 0.8, 'graze'), Saithe: P('low', 1.0, 'wander'), AlaskaPollock: P('low', 1.0, 'wander'),
  EuropeanHake: P('bottom', 0.9, 'wander', { night: true }), CapeHake: P('bottom', 0.9, 'wander'), ArgentineHake: P('bottom', 0.9, 'wander'), BlueWhiting: P('mid', 1.0, 'wander'),
  Lingcod: P('bottom', 0.6, 'hover', { home: 'rocks', r: 5, ambush: true }), Sablefish: P('bottom', 0.8, 'wander'), OrangeRoughy: P('bottom', 0.4, 'wander'),
  AntarcticToothfish: P('bottom', 0.5, 'wander'), PatagonianToothfish: P('bottom', 0.5, 'wander'), MackerelIcefish: P('bottom', 0.6, 'wander'), Coelacanth: P('bottom', 0.3, 'hover', { home: 'rocks', r: 5, night: true }),
  RedMullet: P('floor', 0.7, 'graze'), GiltheadBream: P('low', 0.8, 'graze'), EuropeanSeaBass: P('low', 1.0, 'wander'), StripedBass: P('low', 1.0, 'wander'),
  LakeSturgeon: P('floor', 0.45, 'graze'), BelugaSturgeon: P('floor', 0.4, 'graze'), SiberianSturgeon: P('floor', 0.45, 'graze'), Paddlefish: P('mid', 0.6, 'cruise'),
  ChannelCatfish: P('floor', 0.5, 'graze', { night: true }), RedtailCatfish: P('floor', 0.45, 'hover', { night: true, ambush: true }), WelsCatfish: P('floor', 0.4, 'hover', { night: true, ambush: true }),
  ElectricCatfish: P('floor', 0.4, 'den', { night: true, home: 'rocks', r: 3 }), Pangasius: P('bottom', 0.8, 'wander'), MekongGiantCatfish: P('bottom', 0.5, 'graze'),
  CommonCarp: P('bottom', 0.6, 'graze'), GrassCarp: P('low', 0.7, 'graze', { home: 'grass', r: 6 }), SilverCarp: P('upper', 0.8, 'wander'), GiantBarb: P('bottom', 0.6, 'graze'),
  SiameseMudCarp: P('mid', 1.0, 'wander'), NileTilapia: P('low', 0.7, 'graze', { home: 'grass', r: 5 }), Tambaqui: P('upper', 0.6, 'wander', { home: 'trunks', r: 8 }),
  MurrayCod: P('bottom', 0.45, 'hover', { home: 'trunks', r: 4, ambush: true }), GoldenPerch: P('low', 0.7, 'wander'), NilePerch: P('bottom', 0.6, 'hover', { ambush: true }),
  ElephantnoseFish: P('floor', 0.5, 'graze', { night: true }), Grayling: P('low', 0.9, 'wander'), LakeWhitefish: P('bottom', 0.8, 'wander'), BaikalOmul: P('mid', 0.9, 'wander'),
  Golomyanka: P('mid', 0.4, 'hover', { night: true }),
  // ---- lurking hunters that hang still then dart
  NorthernPike: P('low', 0.4, 'hover', { home: 'grass', r: 4, ambush: true }), Muskellunge: P('low', 0.4, 'hover', { home: 'grass', r: 4, ambush: true }),
  AlligatorGar: P('upper', 0.35, 'hover', { ambush: true }), SilverArowana: P('upper', 0.6, 'hover', { home: 'trunks', r: 8 }), StripedSnakehead: P('upper', 0.4, 'hover', { home: 'grass', r: 4, ambush: true, breathe: true }),
  GreatBarracuda: P('mid', 0.4, 'hover', { ambush: true }), Walleye: P('bottom', 0.6, 'hover', { night: true, ambush: true }), Zander: P('bottom', 0.6, 'hover', { night: true, ambush: true }),
  LargemouthBass: P('low', 0.5, 'hover', { home: 'grass', r: 5, ambush: true }), SmallmouthBass: P('low', 0.6, 'hover', { home: 'rocks', r: 5, ambush: true }),
  Arapaima: P('upper', 0.45, 'hover', { breathe: true, ambush: true }), AfricanTigerfish: P('mid', 1.2, 'cruise'), RedLionfish: P('low', 0.25, 'hover', { home: 'reef', r: 3, ambush: true, night: true }),
  // ---- reef residents: stay near coral / rocks / kelp
  Clownfish: P('low', 0.6, 'hover', { home: 'anemone', r: 1.2 }), BlueTang: P('low', 0.9, 'graze', { home: 'reef', r: 6 }), MoorishIdol: P('low', 0.8, 'graze', { home: 'reef', r: 5 }),
  MaskedButterflyfish: P('low', 0.7, 'graze', { home: 'reef', r: 4 }), QueenAngelfish: P('low', 0.6, 'graze', { home: 'reef', r: 4 }), EmperorAngelfish: P('low', 0.6, 'graze', { home: 'reef', r: 4 }),
  StoplightParrotfish: P('low', 0.8, 'graze', { home: 'reef', r: 6 }), OrnateWrasse: P('low', 1.0, 'graze', { home: 'reef', r: 5 }), HumpheadWrasse: P('low', 0.5, 'wander', { home: 'reef', r: 9 }),
  PicassoTriggerfish: P('low', 0.7, 'graze', { home: 'reef', r: 4 }), NassauGrouper: P('bottom', 0.4, 'hover', { home: 'reef', r: 4, ambush: true }), DuskyGrouper: P('bottom', 0.4, 'hover', { home: 'rocks', r: 4, ambush: true }),
  RedSnapper: P('low', 0.8, 'wander', { home: 'reef', r: 8 }), RedSeaBream: P('low', 0.8, 'wander'), Salema: P('low', 0.8, 'graze', { home: 'grass', r: 8 }), Garibaldi: P('low', 0.6, 'hover', { home: 'kelp', r: 3 }),
  CopperRockfish: P('bottom', 0.4, 'hover', { home: 'rocks', r: 3 }), JohnDory: P('mid', 0.35, 'hover', { ambush: true }), TigerPuffer: P('low', 0.45, 'wander'),
  // ---- freshwater small fish
  NeonTetra: P('mid', 0.8, 'wander', { home: 'trunks', r: 6 }), Discus: P('low', 0.5, 'hover', { home: 'trunks', r: 3 }), RedBelliedPiranha: P('mid', 0.9, 'wander'),
  ClownFeatherback: P('mid', 0.5, 'hover', { night: true }), SiameseFightingFish: P('upper', 0.5, 'hover', { home: 'grass', r: 2, breathe: true }), ElectricYellowCichlid: P('low', 0.8, 'graze', { home: 'rocks', r: 3 }),
  Dagaa: P('upper', 1.1, 'wander', { night: true }), YellowPerch: P('low', 0.8, 'wander'), EuropeanPerch: P('low', 0.8, 'wander', { home: 'grass', r: 6 }), Bluegill: P('low', 0.7, 'hover', { home: 'grass', r: 4 }),
  BrownTrout: P('low', 0.9, 'hover', { home: 'rocks', r: 4 }), ArcticChar: P('mid', 0.9, 'wander'), LakeTrout: P('bottom', 0.9, 'wander'),
  AtlanticSalmon: P('mid', 1.2, 'cruise'), ChinookSalmon: P('mid', 1.2, 'cruise'), SockeyeSalmon: P('mid', 1.2, 'cruise'), CohoSalmon: P('mid', 1.2, 'cruise'), ChumSalmon: P('mid', 1.2, 'cruise'), PinkSalmon: P('mid', 1.2, 'cruise'),
  // ---- invertebrates that swim
  squid: P('mid', 1.0, 'hover', { night: true }), moonjelly: P('upper', 0.4, 'wander'),
  // ---- air-breathers
  orca: P('open', 1.3, 'cruise', { breathe: true }), humpback: P('open', 0.5, 'cruise', { breathe: true }), boto: P('low', 0.8, 'wander', { breathe: true, home: 'trunks', r: 12 }),
  irrawaddy: P('mid', 0.8, 'wander', { breathe: true }), manatee: P('bottom', 0.3, 'graze', { breathe: true, home: 'grass', r: 10 }), dugong: P('floor', 0.3, 'graze', { breathe: true, home: 'grass', r: 10 }),
  ringedseal: P('mid', 1.2, 'wander', { breathe: true }), leopardseal: P('mid', 1.3, 'cruise', { breathe: true }), monkseal: P('low', 1.0, 'wander', { breathe: true }),
  nerpa: P('mid', 1.1, 'wander', { breathe: true }), sealion: P('mid', 1.4, 'wander', { breathe: true }), furseal: P('mid', 1.4, 'wander', { breathe: true }),
  polarbear: P('upper', 0.6, 'wander', { breathe: true }), adelie: P('mid', 1.6, 'cruise', { breathe: true }), humboldtpenguin: P('mid', 1.5, 'cruise', { breathe: true }),
  africanpenguin: P('mid', 1.5, 'cruise', { breathe: true }), giantotter: P('upper', 1.0, 'wander', { breathe: true }), beaver: P('upper', 0.7, 'wander', { breathe: true }),
  platypus: P('floor', 0.8, 'graze', { breathe: true, night: true }),
  greenturtle: P('bottom', 0.5, 'graze', { breathe: true, home: 'grass', r: 10 }), hawksbill: P('low', 0.5, 'graze', { breathe: true, home: 'reef', r: 8 }),
  leatherback: P('mid', 0.6, 'cruise', { breathe: true }), loggerhead: P('low', 0.5, 'wander', { breathe: true }),
  alligator: P('upper', 0.3, 'hover', { breathe: true, ambush: true }), caiman: P('upper', 0.3, 'hover', { breathe: true, ambush: true, night: true }),
  nilecroc: P('upper', 0.3, 'hover', { breathe: true, ambush: true }), siamesecroc: P('upper', 0.3, 'hover', { breathe: true, ambush: true }),
};

// Fallbacks by body plan / group
const BY_BODY = {
  shark: P('mid', 1.0, 'cruise'), ray: P('floor', 0.6, 'rest'), flatfish: P('floor', 0.5, 'rest'), eel: P('floor', 0.5, 'den'), catfish: P('floor', 0.5, 'graze', { night: true }),
  disc: P('low', 0.6, 'hover', { home: 'reef', r: 5 }), heavy: P('bottom', 0.6, 'wander'), compressed: P('low', 0.8, 'wander'), elongate: P('low', 0.7, 'wander'),
  streamlined: P('mid', 1.0, 'wander'), fusiform: P('mid', 1.1, 'wander'), puffer: P('low', 0.45, 'wander'),
};

export function profileFor(sp) {
  return BY_KEY[sp.key] || BY_BODY[sp.body] || (sp.group === 'mammal' || sp.group === 'reptile' || sp.group === 'bird' ? P('mid', 0.9, 'wander', { breathe: true }) : P('mid', 1, 'wander'));
}
