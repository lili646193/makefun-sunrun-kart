// SUNRUN KART GRAND PRIX v3 — global constants, drivers, circuits, items.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 60;
export const LAPS = 3;
export const KART_COUNT = 10;
export const DRIFT_FULL = 1.45;
export const DRIFT_MARKS = [0.38, 0.90];
export const PLAYER_NAME = 'YOU · SUNRUN';
export const PLAYER_COLOR = '#ffd24a';
export const PLAYER_ACCENT = '#fff6cf';

// 9 rivals: ACE / PRO / ROOKIE, each with CHASE / BLOCK / ITM role.
export const RIVALS = [
  { name: 'VEGA SOL',    color: '#ff4d6d', accent: '#ffd9e0', tier: 'ACE',    role: 'BLOCK', tag: 'BLK', pace: 0.985, line: -7,  agg: 0.85 },
  { name: 'NOVA KESTREL',color: '#8a63ff', accent: '#e2d6ff', tier: 'ACE',    role: 'ITEM',  tag: 'ITM', pace: 0.965, line: 8,   agg: 0.75 },
  { name: 'RIO MAGNET',  color: '#00d2b8', accent: '#c9fff5', tier: 'ACE',    role: 'CHASE', tag: 'CHS', pace: 0.950, line: -3,  agg: 0.90 },
  { name: 'CINDER PIP',  color: '#ff9e2c', accent: '#ffe5bd', tier: 'PRO',    role: 'CHASE', tag: 'CHS', pace: 0.880, line: 9,   agg: 0.65 },
  { name: 'MIRA GLASS',  color: '#49b8ff', accent: '#d8f2ff', tier: 'PRO',    role: 'ITEM',  tag: 'ITM', pace: 0.860, line: -10, agg: 0.55 },
  { name: 'TALA BRINE',  color: '#b9e645', accent: '#f0ffc2', tier: 'PRO',    role: 'BLOCK', tag: 'BLK', pace: 0.845, line: 2,   agg: 0.70 },
  { name: 'DOT COMET',   color: '#ff89c7', accent: '#ffe0f1', tier: 'ROOKIE', role: 'CHASE', tag: 'CHS', pace: 0.770, line: -12, agg: 0.40 },
  { name: 'ORIN SAND',   color: '#c99563', accent: '#f5dfc4', tier: 'ROOKIE', role: 'BLOCK', tag: 'BLK', pace: 0.750, line: 12,  agg: 0.35 },
  { name: 'BOLT FINCH',  color: '#93a9c8', accent: '#e6eef8', tier: 'ROOKIE', role: 'ITEM',  tag: 'ITM', pace: 0.730, line: -4,  agg: 0.50 },
];

// Slot 6 is the player (P7); every other slot holds RIVALS[value].
export const GRID_ORDER = [0, 1, 2, 3, 4, 5, null, 6, 7, 8];

export const ITEMS = {
  TURBO:  { label: 'TURBO',     color: '#ffd24a', glyph: '>>',  desc: 'instant boost' },
  SHIELD: { label: 'SHIELD',    color: '#5de6ff', glyph: '◇', desc: 'block the next hit' },
  OIL:    { label: 'SLOW TRAP', color: '#ff8a3d', glyph: '▼', desc: 'drop a slowdown slick' },
  SPARK:  { label: 'SPARK',     color: '#ff5d7a', glyph: '⚡', desc: 'spin out the kart ahead' },
};

// 6-row cycle, 3 lateral lanes each (-17, 0, 17).
export const TILE_PATTERNS = [
  ['TURBO', 'SHIELD', 'OIL'],
  ['SPARK', 'TURBO', 'OIL'],
  ['SHIELD', 'OIL', 'TURBO'],
  ['OIL', 'TURBO', 'SHIELD'],
  ['TURBO', 'OIL', 'SPARK'],
  ['SHIELD', 'TURBO', 'OIL'],
];
export const TILE_LATS = [-17, 0, 17];
export const TILE_RESPAWN = 4.5;

export const TRACKS = {
  cinder: {
    id: 'cinder',
    name: 'CINDER COAST',
    subtitle: 'Sunset cliffs · dune shortcut',
    width: 58,
    startFrac: 0.055,
    points: [[210,178],[395,128],[665,124],[925,152],[1096,236],[1122,372],[1000,488],[820,522],[665,470],[556,386],[420,430],[248,498],[136,440],[130,296]],
    shortcut: { name: 'DUNE CUT', from: 0.870, to: 0.045, via: [[198,372],[188,266]], width: 34 },
    boostPads: [
      { frac: 0.205, line: 0 }, { frac: 0.405, line: -12 }, { frac: 0.615, line: 10 },
      { frac: 0.780, line: 0 }, { frac: 0.960, line: 0, shortcut: true },
    ],
    itemRows: [0.145, 0.340, 0.535, 0.735, 0.925],
    palette: {
      ground: '#c87349', ground2: '#dd935d', sand: '#f0bb7c', water: '#1e5f7a', waterLight: '#3c8fa8',
      road: '#3b3545', roadEdge: '#f9efe0', kerbA: '#e8533c', kerbB: '#fff1dc', dash: '#ffd24a',
      bgTop: '#2b1b3a', bgBottom: '#e89a54', scenery: '#8f4838', accent: '#ffd24a',
    },
  },
  tidal: {
    id: 'tidal',
    name: 'TIDAL GARDENS',
    subtitle: 'Lantern lagoon · causeway shortcut',
    width: 54,
    startFrac: 0.030,
    points: [[248,152],[470,118],[720,158],[936,118],[1112,190],[1136,320],[1002,372],[1082,498],[928,586],[700,566],[518,598],[318,558],[150,476],[172,338],[282,286],[180,202]],
    shortcut: { name: 'CAUSEWAY', from: 0.720, to: 0.880, via: [[300,458]], width: 32 },
    boostPads: [
      { frac: 0.125, line: 8 }, { frac: 0.285, line: -10 }, { frac: 0.470, line: 0 },
      { frac: 0.655, line: 12 }, { frac: 0.825, line: 0, shortcut: true },
    ],
    itemRows: [0.090, 0.245, 0.420, 0.600, 0.790, 0.930],
    palette: {
      ground: '#24605b', ground2: '#2f7a6e', sand: '#8fd6be', water: '#103a54', waterLight: '#20627d',
      road: '#2f3b4b', roadEdge: '#e7fff8', kerbA: '#4bd6c0', kerbB: '#f4fff9', dash: '#7be3e0',
      bgTop: '#0d253b', bgBottom: '#2d7f7b', scenery: '#16474d', accent: '#7be3e0',
    },
  },
  aurora: {
    id: 'aurora',
    name: 'AURORA RIDGE',
    subtitle: 'Violet highlands · prism cut shortcut',
    width: 54,
    startFrac: 0.045,
    points: [[186,232],[300,126],[540,110],[790,128],[1044,142],[1138,258],[1084,400],[900,466],[760,360],[620,470],[600,580],[460,606],[250,578],[128,468],[138,330]],
    shortcut: { name: 'PRISM CUT', from: 0.500, to: 0.700, via: [[880,540],[740,530]], width: 34 },
    boostPads: [
      { frac: 0.175, line: 0 }, { frac: 0.345, line: -10 }, { frac: 0.505, line: 10 },
      { frac: 0.680, line: -8 }, { frac: 0.855, line: 0 },
    ],
    itemRows: [0.100, 0.255, 0.410, 0.565, 0.725, 0.890],
    palette: {
      ground: '#3b3261', ground2: '#4a3f78', sand: '#8d7fc4', water: '#1b1c46', waterLight: '#4b58b5',
      road: '#23243c', roadEdge: '#ece7ff', kerbA: '#c565ff', kerbB: '#f6eeff', dash: '#ffd24a',
      bgTop: '#110e2d', bgBottom: '#6b4096', scenery: '#2b2550', accent: '#c98cff',
    },
  },
};

export const TRACK_IDS = ['cinder', 'tidal', 'aurora'];

export const DRIFT_BOOSTS = [
  { tier: 0, boost: 0,    mult: 1,    label: '' },
  { tier: 1, boost: 0.55, mult: 1.32, label: 'MINI' },
  { tier: 2, boost: 1.00, mult: 1.45, label: 'SUPER' },
  { tier: 3, boost: 1.55, mult: 1.62, label: 'ULTRA' },
];

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const wrap01 = (f) => ((f % 1) + 1) % 1;
export const lerp = (a, b, t) => a + (b - a) * t;
