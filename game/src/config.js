// Payung Panas GP — every tuning number, racer and item in one place.
// A night-fair kart racer: eight umbrella food-carts ("gerobak") race three laps
// around a ferris wheel, through striped market tents and strings of warm bulbs.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2800, height: 2000 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;

export const KART = {
  length: 58,
  width: 38,
  radius: 24,
  playerTopSpeed: 438,
  boostTopSpeed: 575,
  reverseTopSpeed: 130,
  acceleration: 300,
  brakeDeceleration: 520,
  drag: 0.55,
  offroadTopSpeed: 205,
  turnRate: 2.55,
  driftTurnRate: 3.35,
  grip: 7.5,
  driftGrip: 2.1,
};

export const ITEMS = {
  chili:   { name: 'CHILI BOOST',   short: 'CHILI',   color: '#ff4b33', blurb: 'A mouthful of raw chili: instant fire.' },
  rocket:  { name: 'SAMBAL ROCKET', short: 'ROCKET',  color: '#ff8a2a', blurb: 'A homing bottle of sambal for the kart ahead.' },
  slick:   { name: 'SAMBAL SLICK',  short: 'SLICK',   color: '#c81e3a', blurb: 'Drop a glossy puddle. One spin, exactly once.' },
  shield:  { name: 'KERUPUK SHIELD',short: 'SHIELD',  color: '#ffd166', blurb: 'A giant cracker that eats one hit for you.' },
  petasan: { name: 'PETASAN BOMB',  short: 'PETASAN', color: '#b388ff', blurb: 'Lob a firecracker ahead. Everyone nearby spins.' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// name, body colour, umbrella stripes, driver skin/helmet, AI pace (px/s) and temperament.
export const RACERS = [
  { name: 'KAMU',     food: 'Your cart',   body: '#ffcf3f', umbrella: ['#ffcf3f', '#e63946'], helmet: '#e63946', pace: 438, aggression: 0.5 },
  { name: 'BAKSO',    food: 'Meatballs',   body: '#e63946', umbrella: ['#e63946', '#fff3d6'], helmet: '#fff3d6', pace: 414, aggression: 0.8 },
  { name: 'SATE',     food: 'Skewers',     body: '#2a9d8f', umbrella: ['#2a9d8f', '#ffe8b3'], helmet: '#123c3a', pace: 408, aggression: 0.6 },
  { name: 'MARTABAK', food: 'Pancake',     body: '#7b4bb7', umbrella: ['#7b4bb7', '#ffd166'], helmet: '#ffd166', pace: 404, aggression: 0.7 },
  { name: 'ES TEH',   food: 'Iced tea',    body: '#3a86ff', umbrella: ['#3a86ff', '#dff3ff'], helmet: '#dff3ff', pace: 400, aggression: 0.4 },
  { name: 'SOTO',     food: 'Soup',        body: '#f4842c', umbrella: ['#f4842c', '#fff3d6'], helmet: '#7a2d12', pace: 396, aggression: 0.65 },
  { name: 'RUJAK',    food: 'Fruit salad', body: '#57a64b', umbrella: ['#57a64b', '#ffe8b3'], helmet: '#274d20', pace: 392, aggression: 0.55 },
  { name: 'KLEPON',   food: 'Rice cakes',  body: '#ef6aa5', umbrella: ['#ef6aa5', '#eafff3'], helmet: '#5c2140', pace: 388, aggression: 0.45 },
];

export const PALETTE = {
  night: '#141233',
  nightDeep: '#0b0924',
  ground: '#26305e',
  groundPatch: '#2e3868',
  dirt: '#8a6242',
  asphalt: '#3b3f55',
  asphaltEdge: '#565b78',
  kerbRed: '#e63946',
  kerbWhite: '#f6ead2',
  bulb: '#ffd98a',
  bulbWarm: '#ffb45e',
  text: '#fff7e6',
  muted: '#c9c4e8',
  panel: 'rgba(16,12,44,0.82)',
  panelEdge: 'rgba(255,217,138,0.55)',
  gold: '#ffcf3f',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const TITLE_FONT = '"Arial Black", "Trebuchet MS", "Segoe UI", sans-serif';
export const BEST_KEY = 'payung-panas-gp.best-time';

/** Deterministic seeded random so decor and screenshot scenes are identical every load. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Smallest signed difference between two angles, in (-PI, PI]. */
export function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
