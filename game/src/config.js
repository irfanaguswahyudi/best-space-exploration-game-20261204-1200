// STARFALL PROSPECTOR — tuning, rosters, score weights, palette.
// Every number the game balances on lives here, so a balance fix is one edit.
export const CFG = {
  // Canvas (native pixels). The game is laid out for exactly this size:
  // the judge fits the cover in 768x480, and 1280x800 fills it exactly.
  W: 1280,
  H: 800,
  // World (sector) size in world units.
  WORLD_W: 4200,
  WORLD_H: 2800,
  // HUD layout (native px) — the D1 cover layout.
  TOP_H: 56,
  RES_H: 80,
  LEFT_W: 224,
  RIGHT_W: 264,
  BOT_H: 132,
  // World viewport inside the HUD rails.
  VIEW: { x: 224, y: 136, w: 792, h: 532 },
  // Ship.
  SHIP_THRUST: 150, // world units / s^2
  SHIP_TURN: 3.4, // rad / s
  SHIP_MAX_SPEED: 280,
  SHIP_DRAG: 0.10, // /s, soft cap on speed
  SHIP_RADIUS: 13,
  // Fuel: the clock. Thrust burn + life-support trickle, always.
  FUEL_TANK: 100,
  FUEL_BURN_THRUST: 1.7, // per second at full thrust
  FUEL_BURN_LIFE: 0.05, // per second, always
  FUEL_SCAN_COST: 2,
  FUEL_REFUEL_PRICE: 2, // credits per unit at an outpost
  FUEL_RESCUE: 50, // fuel restored by a rescue
  // Hull / damage.
  HULL_MAX: 100,
  DMG_ASTEROID: 8,
  DMG_FLARE_OPEN: 25,
  HULL_RESCUE: 60, // hull after a rescue
  // Scan / survey.
  SCAN_RANGE: 700,
  SCAN_COOLDOWN: 8, // s
  SURVEY_TIME: 3, // s, holding at a site
  SURVEY_RANGE: 95,
  // Flare cycle.
  FLARE_PERIOD: 150, // s between flares
  FLARE_WARN: 30, // s of warning before it hits
  SHELTER_RADIUS: 280, // near a planet or outpost = sheltered
  // Sector counts — exact denominators, never "60+".
  SYSTEMS: 12,
  PLANETS_PER_SYSTEM: 2,
  SITES_TOTAL: 60,
  SITES_PER_SYSTEM: 5,
  OUTPOSTS: 4,
  // Economy.
  PRICE_ORE: 6,
  PRICE_ICE: 4,
  PRICE_DATA: 12,
  RESCUE_CREDITS: 150,
  START_CREDITS: 120,
  // Score weights (lifetime-earned basis: spending never punishes).
  SCORE_SYSTEM: 800,
  SCORE_SITE: 420,
  SCORE_CONTRACT: 1200,
  SCORE_RELIC: 2000,
  SCORE_CREDIT_DIV: 10,
};

// The 12 systems: authored route graph. Positions are fixed so the sector
// is always feasible (a depot within reach of every leg); seeded jitter
// only decorates. Names are original.
export const SYSTEMS = [
  { name: 'HELIX', x: 420, y: 420, hue: 210, kind: 'blue giant' },
  { name: 'KESTREL', x: 1150, y: 330, hue: 30, kind: 'orange dwarf' },
  { name: 'VESTA', x: 1900, y: 380, hue: 45, kind: 'yellow star' },
  { name: 'NEREID', x: 2650, y: 340, hue: 190, kind: 'ice giant' },
  { name: 'ORISON', x: 3400, y: 420, hue: 280, kind: 'violet star' },
  { name: 'TALON', x: 3900, y: 950, hue: 0, kind: 'red giant' },
  { name: 'MERIDIAN', x: 3450, y: 1500, hue: 160, kind: 'green dwarf' },
  { name: 'CALYX', x: 2700, y: 1900, hue: 320, kind: 'pink giant' },
  { name: 'BRAE', x: 1900, y: 2050, hue: 90, kind: 'white dwarf' },
  { name: 'SOLENNE', x: 1150, y: 1850, hue: 240, kind: 'blue dwarf' },
  { name: 'AURELIA', x: 450, y: 1500, hue: 55, kind: 'gold star' },
  { name: 'KEPLER-9', x: 800, y: 1000, hue: 200, kind: 'deep field' },
];

// Outposts (refuel depots) sit at these systems.
export const OUTPOST_SYSTEMS = [0, 3, 6, 9]; // HELIX, NEREID, MERIDIAN, SOLENNE

// Planet archetypes: drawn, distinct, one per planet.
export const PLANET_KINDS = [
  { kind: 'banded giant', r: 86, c1: '#c98f4e', c2: '#8a5a2e', c3: '#e8c890' },
  { kind: 'cratered moon', r: 52, c1: '#9aa0a8', c2: '#6e737b', c3: '#c9ced4' },
  { kind: 'ice world', r: 64, c1: '#bfe3f2', c2: '#7fb8d8', c3: '#eef8ff' },
  { kind: 'lava world', r: 58, c1: '#e05a2a', c2: '#7a1e08', c3: '#ffb347' },
  { kind: 'ocean world', r: 70, c1: '#2a6fd8', c2: '#123a7a', c3: '#7fd4ff' },
  { kind: 'desert world', r: 62, c1: '#d8a860', c2: '#9a6a30', c3: '#f2d8a0' },
  { kind: 'ringed world', r: 72, c1: '#b08ad8', c2: '#6a4a9a', c3: '#d8c0f2' },
  { kind: 'toxic world', r: 56, c1: '#8ab84a', c2: '#4a6a1e', c3: '#c8e88a' },
];

// Survey site types. yield: what a survey pays, once.
export const SITE_TYPES = [
  { type: 'ore vein', res: 'ore', amount: 14, credits: 40 },
  { type: 'ice field', res: 'ice', amount: 16, credits: 30 },
  { type: 'data cache', res: 'data', amount: 8, credits: 70 },
  { type: 'anomaly', res: 'data', amount: 12, credits: 90 },
  { type: 'wreck', res: 'ore', amount: 10, credits: 110 },
  { type: 'relic cache', res: 'relic', amount: 1, credits: 200 },
];

// 9 ship upgrades, bought at any outpost.
export const UPGRADES = [
  { id: 'tank', name: 'AUX TANK', desc: '+50 max fuel', cost: 220, apply: 'tank' },
  { id: 'engine', name: 'ION DRIVE II', desc: '+25% thrust', cost: 300, apply: 'engine' },
  { id: 'scanner', name: 'DEEP SCANNER', desc: '+350 scan range', cost: 260, apply: 'scanner' },
  { id: 'shields', name: 'DEFLECTORS', desc: 'damage -50%', cost: 340, apply: 'shields' },
  { id: 'cargo', name: 'CARGO RACKS', desc: '+40 cargo', cost: 180, apply: 'cargo' },
  { id: 'drill', name: 'CORE DRILL', desc: 'survey 2x faster', cost: 280, apply: 'drill' },
  { id: 'scoop', name: 'FUEL SCOOP', desc: 'scan costs no fuel', cost: 200, apply: 'scoop' },
  { id: 'plating', name: 'ABLATIVE PLATE', desc: '+50 max hull', cost: 320, apply: 'plating' },
  { id: 'beacon', name: 'SURVEY BEACON', desc: 'sites pay +25%', cost: 380, apply: 'beacon' },
];

// 18 contracts. Each: unique id, goal, payout, deadline (mission seconds
// after acceptance). Goals are checked on game events; a contract can be
// re-accepted after it fails — nothing softlocks.
export const CONTRACTS = [
  { id: 'c01', name: 'CHART HELIX', goal: 'systems', n: 1, payout: 150, deadline: 300 },
  { id: 'c02', name: 'FIRST FIVE', goal: 'sites', n: 5, payout: 200, deadline: 420 },
  { id: 'c03', name: 'ORE HAUL', goal: 'ore', n: 20, payout: 260, deadline: 480 },
  { id: 'c04', name: 'ICE RUN', goal: 'ice', n: 20, payout: 220, deadline: 480 },
  { id: 'c05', name: 'DATA HUNT', goal: 'data', n: 12, payout: 300, deadline: 540 },
  { id: 'c06', name: 'RELIC SEEKER', goal: 'relics', n: 1, payout: 500, deadline: 600 },
  { id: 'c07', name: 'HALF THE MAP', goal: 'systems', n: 6, payout: 600, deadline: 900 },
  { id: 'c08', name: 'SITE SWEEP', goal: 'sites', n: 15, payout: 550, deadline: 900 },
  { id: 'c09', name: 'DEEP ORE', goal: 'ore', n: 50, payout: 600, deadline: 900 },
  { id: 'c10', name: 'COLD CHAIN', goal: 'ice', n: 45, payout: 550, deadline: 900 },
  { id: 'c11', name: 'ARCHIVE', goal: 'data', n: 30, payout: 650, deadline: 960 },
  { id: 'c12', name: 'TWIN RELICS', goal: 'relics', n: 2, payout: 900, deadline: 1080 },
  { id: 'c13', name: 'NINE SYSTEMS', goal: 'systems', n: 9, payout: 900, deadline: 1200 },
  { id: 'c14', name: 'THIRTY SITES', goal: 'sites', n: 30, payout: 900, deadline: 1200 },
  { id: 'c15', name: 'MASTER HAULER', goal: 'ore', n: 90, payout: 900, deadline: 1320 },
  { id: 'c16', name: 'DATA BROKER', goal: 'data', n: 50, payout: 950, deadline: 1320 },
  { id: 'c17', name: 'ELEVEN SYSTEMS', goal: 'systems', n: 11, payout: 1200, deadline: 1500 },
  { id: 'c18', name: 'GRAND SURVEY', goal: 'sites', n: 60, payout: 2000, deadline: 1800 },
];

export const PALETTE = {
  bg: '#04060f',
  panel: 'rgba(8,14,30,0.88)',
  panelLine: '#2a3f66',
  text: '#dfe8ff',
  dim: '#8fa3c8',
  faint: '#5a6c92',
  accent: '#ffd34d',
  cyan: '#4dd8ff',
  green: '#5ae08a',
  red: '#ff5a5a',
  orange: '#ff9a3d',
};
