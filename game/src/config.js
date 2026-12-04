// STARFALL PROSPECTOR — tuning, rosters, palettes, score weights.
// Top-down 2D space exploration: fly, scan, survey, spend, survive the flare.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const SEED = 20261204;
export const WORLD_W = 1600;
export const WORLD_H = 1200;

// Ship tuning
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const CARGO_MAX = 100;
export const THRUST = 260; // px/s^2 at full thrust
export const BURN_THRUST = 1.75; // fuel/s at full thrust
export const BURN_LIFE = 0.05; // fuel/s life-support trickle
export const DRAG = 0.12; // velocity damping /s
export const SHIP_RADIUS = 14;
export const SCAN_RANGE = 260; // base scanner range (px)
export const SURVEY_RANGE = 70; // must be this close to survey
export const SURVEY_TIME = 2.0; // seconds to survey a site
export const DOCK_RANGE = 90; // distance to dock at an outpost

// Score weights (SURVEY SCORE = systems*800 + sites*420 + contracts*1200
// + relics*2000 + creditsEarned/10). Lifetime earned, never current bank.
export const SCORE = { system: 800, site: 420, contract: 1200, relic: 2000 };

// Flare cycle: warning starts 30 s before the hit, then a hit every 120 s.
export const FLARE_PERIOD = 120;
export const FLARE_WARN = 30;
export const FLARE_DAMAGE = 22; // hull lost if caught in the open

export const SYSTEMS = [
  { id: 'SOLENNE', name: 'Solenne', x: 100, y: 350, depot: true, palette: ['#f7c948', '#e8833a', '#7ec8e3'] },
  { id: 'BRAE', name: 'Brae', x: 240, y: 220, depot: false, palette: ['#c96f4a', '#8a5a3b', '#d9a05b'] },
  { id: 'VESTA', name: 'Vesta', x: 260, y: 480, depot: true, palette: ['#9fd8e8', '#5b8fb9', '#e8f4f8'] },
  { id: 'TALON', name: 'Talon', x: 420, y: 140, depot: false, palette: ['#e85d3d', '#f7b731', '#7a2e1d'] },
  { id: 'NEREID', name: 'Nereid', x: 430, y: 420, depot: false, palette: ['#7fb3d5', '#2e86ab', '#a8dadc'] },
  { id: 'KESTREL', name: 'Kestrel', x: 560, y: 260, depot: false, palette: ['#b388eb', '#7b2fbe', '#e0aaff'] },
  { id: 'ORPHEUS', name: 'Orpheus', x: 580, y: 520, depot: false, palette: ['#ff9f43', '#c44569', '#f8c471'] },
  { id: 'LYRA', name: 'Lyra', x: 700, y: 150, depot: false, palette: ['#a3e635', '#3f6212', '#d9f99d'] },
  { id: 'MERIDIAN', name: 'Meridian', x: 720, y: 400, depot: true, palette: ['#f472b6', '#9d174d', '#fbcfe8'] },
  { id: 'HALCYON', name: 'Halcyon', x: 850, y: 280, depot: true, palette: ['#38bdf8', '#0369a1', '#bae6fd'] },
  { id: 'ZEPHYR', name: 'Zephyr', x: 870, y: 540, depot: false, palette: ['#facc15', '#a16207', '#fef08a'] },
  { id: 'CALDER', name: 'Calder', x: 960, y: 420, depot: false, palette: ['#ef4444', '#7f1d1d', '#fca5a5'] },
];

// Authored route graph: every system reachable, no dead ends, a few cross-links.
export const EDGES = [
  ['SOLENNE', 'BRAE'], ['SOLENNE', 'VESTA'], ['BRAE', 'TALON'], ['BRAE', 'NEREID'],
  ['VESTA', 'NEREID'], ['TALON', 'KESTREL'], ['NEREID', 'KESTREL'], ['NEREID', 'ORPHEUS'],
  ['KESTREL', 'LYRA'], ['KESTREL', 'MERIDIAN'], ['ORPHEUS', 'MERIDIAN'], ['LYRA', 'HALCYON'],
  ['MERIDIAN', 'HALCYON'], ['MERIDIAN', 'ZEPHYR'], ['HALCYON', 'CALDER'], ['ZEPHYR', 'CALDER'],
  ['VESTA', 'ORPHEUS'], ['TALON', 'LYRA'],
];

export const PLANET_TYPES = [
  { type: 'gas giant', color: '#d9a05b', ring: true },
  { type: 'ice world', color: '#bfe8f5', ring: false },
  { type: 'lava world', color: '#e85d3d', ring: false },
  { type: 'desert', color: '#c96f4a', ring: false },
  { type: 'ocean', color: '#3d7ea6', ring: false },
  { type: 'cratered moon', color: '#9a9a9a', ring: false },
  { type: 'ringed', color: '#e8c97a', ring: true },
  { type: 'jungle', color: '#6a994e', ring: false },
  { type: 'barren', color: '#8a7a66', ring: false },
  { type: 'storm', color: '#b388eb', ring: false },
];

export const SITE_TYPES = {
  anomaly: { label: 'ANOMALY', color: '#c084fc', base: 220 },
  wreck: { label: 'WRECK', color: '#f59e0b', base: 180 },
  outpost: { label: 'OUTPOST', color: '#38bdf8', base: 120 },
  'ice field': { label: 'ICE FIELD', color: '#7dd3fc', base: 150 },
  relic: { label: 'RELIC', color: '#facc15', base: 400 },
  cache: { label: 'CACHE', color: '#a3e635', base: 160 },
  'asteroid field': { label: 'ASTEROIDS', color: '#a8a29e', base: 140 },
  comet: { label: 'COMET', color: '#e0f2fe', base: 170 },
  station: { label: 'STATION', color: '#f472b6', base: 200 },
  beacon: { label: 'BEACON', color: '#fda4af', base: 130 },
};
export const SITE_TYPE_ORDER = ['anomaly', 'wreck', 'outpost', 'ice field', 'relic',
  'cache', 'asteroid field', 'comet', 'station', 'beacon'];

export const SITE_NAMES = [
  'Whisper', 'Lantern', 'Hollow', 'Ember', 'Pale', 'Drift', 'Cinder', 'Halo',
  'Sable', 'Vigil', 'Tide', 'Ashen', 'Gilt', 'Frost', 'Rook', 'Sable-2',
];

// Contracts: id, name, kind, target, deadline (mission seconds), reward credits.
export const CONTRACTS = [
  { id: 'c01', name: 'NINE SYSTEMS', kind: 'chart', target: 9, deadline: 1500, reward: 900 },
  { id: 'c02', name: 'RELIC SEEKER', kind: 'relic', target: 1, deadline: 900, reward: 600 },
  { id: 'c03', name: 'TWIN RELICS', kind: 'relic', target: 2, deadline: 1500, reward: 1200 },
  { id: 'c04', name: 'GRAND SURVEY', kind: 'survey', target: 60, deadline: 1800, reward: 2000 },
  { id: 'c05', name: 'FIRST LIGHT', kind: 'survey', target: 1, deadline: 300, reward: 150 },
  { id: 'c06', name: 'ICE HARVEST', kind: 'ice', target: 40, deadline: 900, reward: 500 },
  { id: 'c07', name: 'ORE RUN', kind: 'ore', target: 60, deadline: 900, reward: 550 },
  { id: 'c08', name: 'DATA CACHE', kind: 'data', target: 30, deadline: 900, reward: 500 },
  { id: 'c09', name: 'CHART BRAE', kind: 'chartSystem', target: 'BRAE', deadline: 600, reward: 300 },
  { id: 'c10', name: 'CHART VESTA', kind: 'chartSystem', target: 'VESTA', deadline: 600, reward: 300 },
  { id: 'c11', name: 'CHART TALON', kind: 'chartSystem', target: 'TALON', deadline: 900, reward: 350 },
  { id: 'c12', name: 'FAR REACH', kind: 'reach', target: 'CALDER', deadline: 1200, reward: 800 },
  { id: 'c13', name: 'STARFALL PROSPECT', kind: 'starfall', target: 1, deadline: 1200, reward: 700 },
  { id: 'c14', name: 'DEEP SURVEY', kind: 'survey', target: 30, deadline: 1200, reward: 1000 },
  { id: 'c15', name: 'SYSTEM MASTER', kind: 'chart', target: 12, deadline: 1800, reward: 1500 },
  { id: 'c16', name: 'SALVAGE CREW', kind: 'wreck', target: 3, deadline: 1200, reward: 650 },
  { id: 'c17', name: 'ANOMALY HUNTER', kind: 'anomaly', target: 5, deadline: 1200, reward: 700 },
  { id: 'c18', name: 'VETERAN SURVEYOR', kind: 'survey', target: 45, deadline: 1800, reward: 1400 },
];

// Upgrades: id, name, cost credits, effect text.
export const UPGRADES = [
  { id: 'u1', name: 'FUEL TANK +50', cost: 180, desc: 'Max fuel 100 → 150' },
  { id: 'u2', name: 'ION ENGINE +25%', cost: 220, desc: 'Thrust +25%, same burn' },
  { id: 'u3', name: 'LONG-RANGE SCANNER', cost: 200, desc: 'Scan range +60%' },
  { id: 'u4', name: 'SHIELD PLATING +40', cost: 240, desc: 'Max hull 100 → 140' },
  { id: 'u5', name: 'CARGO RACKS +40', cost: 180, desc: 'Cargo 100 → 140' },
  { id: 'u6', name: 'MINING DRILL +50%', cost: 260, desc: 'Survey yield +50%' },
  { id: 'u7', name: 'LIFE SUPPORT', cost: 200, desc: 'Life-support burn halved' },
  { id: 'u8', name: 'AUTOPILOT BRAKE', cost: 150, desc: 'Braking assist near targets' },
  { id: 'u9', name: 'SURVEY SUITE', cost: 210, desc: 'Survey time 2.0s → 1.5s' },
];

export const RESCUE_COST_CREDITS = 250;
export const RESCUE_FUEL = 50; // percent restored after a rescue
export const REFUEL_PRICE = 4; // credits per unit of fuel at a depot
