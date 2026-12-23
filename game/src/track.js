// The circuit: a closed Catmull-Rom spline through the night fair, sampled once.
// Everything that needs "where am I on the lap" — AI racing lines, lap counting,
// positions, the minimap — reads these samples, so they can never disagree.
import { WORLD, makeRng, clamp } from './config.js';

export const TRACK_HALF_WIDTH = 118;

// Control points, clockwise from the start straight along the bottom of the fair.
// The wavy top edge (points 8-11) is the "Tenda Tikungan" tent hairpins; the dirt
// gang (alley) shortcut cuts straight across that wave if you dare the crates.
const CONTROL_POINTS = [
  [650, 1580], [1250, 1630], [1850, 1570], [2260, 1390],
  [2400, 1060], [2210, 770], [2360, 470], [2060, 300],
  [1610, 390], [1260, 265], [905, 425], [625, 305],
  [385, 525], [440, 855], [305, 1155], [425, 1430],
];

const SAMPLES_PER_SEGMENT = 42;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

/** Build the sampled centerline with tangents, normals and cumulative arc length. */
function buildCenterline() {
  const points = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j += 1) {
      points.push(catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
    }
  }
  let length = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    a.segLength = Math.hypot(b.x - a.x, b.y - a.y);
    a.arc = length;
    length += a.segLength;
  }
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[(i - 1 + points.length) % points.length];
    const next = points[(i + 1) % points.length];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    points[i].tx = dx / m; points[i].ty = dy / m;   // tangent (direction of travel)
    points[i].nx = -dy / m; points[i].ny = dx / m;  // normal (left of travel)
    points[i].angle = Math.atan2(dy, dx);
  }
  for (let i = 0; i < points.length; i += 1) {
    // Curvature ahead, so AI can brake for the tent hairpins instead of flying off.
    const ahead = points[(i + 26) % points.length];
    let diff = Math.abs(ahead.angle - points[i].angle) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    points[i].curve = diff;
  }
  return { points, length };
}

export const TRACK = buildCenterline();
export const START_INDEX = 0; // control point 0 sits on the start straight

/** Point on the centerline at a fractional sample index, offset sideways by `lateral`. */
export function trackPoint(indexFloat, lateral = 0) {
  const pts = TRACK.points;
  const n = pts.length;
  const i = ((Math.floor(indexFloat) % n) + n) % n;
  const f = indexFloat - Math.floor(indexFloat);
  const a = pts[i], b = pts[(i + 1) % n];
  const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
  const nx = a.nx + (b.nx - a.nx) * f, ny = a.ny + (b.ny - a.ny) * f;
  return { x: x + nx * lateral, y: y + ny * lateral, angle: a.angle, nx, ny, tx: a.tx, ty: a.ty, curve: a.curve };
}

/** Arc-length position (0..TRACK.length) of a fractional sample index. */
export function arcAt(indexFloat) {
  const pts = TRACK.points;
  const n = pts.length;
  const i = ((Math.floor(indexFloat) % n) + n) % n;
  return pts[i].arc + pts[i].segLength * (indexFloat - Math.floor(indexFloat));
}

/**
 * Nearest centerline sample to (x, y), searching a window around `hint` so a kart
 * can never teleport its lap progress by cutting across the infield.
 */
export function nearestOnTrack(x, y, hint) {
  const pts = TRACK.points;
  const n = pts.length;
  let best = hint, bestDist = Infinity;
  for (let offset = -70; offset <= 90; offset += 2) {
    const i = (((hint + offset) % n) + n) % n;
    const dx = x - pts[i].x, dy = y - pts[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  // Refine at single-sample resolution around the coarse winner.
  for (let offset = -2; offset <= 2; offset += 1) {
    const i = (((best + offset) % n) + n) % n;
    const dx = x - pts[i].x, dy = y - pts[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  const p = pts[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, lateral, distance: Math.sqrt(bestDist), arc: p.arc };
}

// The dirt alley ("gang") shortcut: a straight corridor across the tent-hairpin wave.
export const SHORTCUT = { ax: 1585, ay: 398, bx: 930, by: 432, halfWidth: 62 };

function distanceToSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}

/** True when (x,y) is on asphalt or in the shortcut alley (not slow fairground dirt). */
export function isOnRoad(x, y, nearest) {
  if (nearest.distance <= TRACK_HALF_WIDTH) return true;
  return distanceToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay, SHORTCUT.bx, SHORTCUT.by) <= SHORTCUT.halfWidth;
}

/** Eight grid slots behind the start line, staggered two-by-two. Player starts 6th. */
export function gridSlots() {
  const slots = [];
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const back = 46 + row * 86;
      const lateral = col === 0 ? -52 : 52;
      const index = START_INDEX - back / (TRACK.length / TRACK.points.length);
      const p = trackPoint(index, lateral);
      slots.push({ x: p.x, y: p.y, angle: p.angle, index: Math.round(index) });
    }
  }
  return slots;
}

/** Item-box rows: three "HADIAH" crate lines across the road, plus one in the alley. */
export function itemBoxSpots() {
  const spots = [];
  const rowsAt = [0.16, 0.47, 0.78];
  for (const fraction of rowsAt) {
    const index = fraction * TRACK.points.length;
    for (const lateral of [-68, 0, 68]) {
      const p = trackPoint(index, lateral);
      spots.push({ x: p.x, y: p.y });
    }
  }
  spots.push({ x: (SHORTCUT.ax + SHORTCUT.bx) / 2, y: (SHORTCUT.ay + SHORTCUT.by) / 2 });
  return spots;
}

/** Glowing chili-arrow boost pads on the two long straights. */
export function boostPadSpots() {
  const spots = [];
  for (const fraction of [0.055, 0.575]) {
    const index = fraction * TRACK.points.length;
    for (const lateral of [-46, 46]) {
      const p = trackPoint(index, lateral);
      spots.push({ x: p.x, y: p.y, angle: p.angle });
    }
  }
  return spots;
}

export const FERRIS = { x: 1390, y: 940, radius: 255 };

const TENT_COLORS = [
  ['#e63946', '#fff3d6'], ['#2a9d8f', '#ffe8b3'], ['#f4842c', '#fff3d6'],
  ['#7b4bb7', '#ffd166'], ['#3a86ff', '#dff3ff'], ['#ef6aa5', '#fff0f6'],
  ['#57a64b', '#ffe8b3'], ['#ffcf3f', '#e63946'],
];
const CART_SIGNS = ['BAKSO', 'SATE', 'MARTABAK', 'ES TEH', 'SOTO', 'RUJAK', 'KLEPON', 'KOPI', 'MIE AYAM', 'SIOMAY'];

/**
 * Fairground dressing placed deterministically beside the road: striped tents,
 * parked food carts with umbrellas, lantern poles, trees and crowd barriers.
 * Nothing is placed on the road, in the alley, or inside the ferris wheel.
 */
export function buildDecor(seed = 20261223) {
  const rng = makeRng(seed);
  const decor = [];
  const pts = TRACK.points;
  const clearOf = (x, y, margin) => {
    if (x < 90 || y < 90 || x > WORLD.width - 90 || y > WORLD.height - 90) return false;
    if (Math.hypot(x - FERRIS.x, y - FERRIS.y) < FERRIS.radius + 95) return false;
    if (distanceToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay, SHORTCUT.bx, SHORTCUT.by) < SHORTCUT.halfWidth + margin) return false;
    for (let i = 0; i < pts.length; i += 6) {
      if (Math.hypot(x - pts[i].x, y - pts[i].y) < TRACK_HALF_WIDTH + margin) return false;
    }
    return true;
  };
  let signIndex = 0;
  for (let i = 0; i < pts.length; i += 17) {
    const p = pts[i];
    for (const side of [-1, 1]) {
      const roll = rng();
      const offset = TRACK_HALF_WIDTH + 78 + rng() * 190;
      const x = p.x + p.nx * side * offset + (rng() - 0.5) * 70;
      const y = p.y + p.ny * side * offset + (rng() - 0.5) * 70;
      if (!clearOf(x, y, roll < 0.34 || roll >= 0.78 ? 82 : 52)) continue;
      // Keep stalls from stacking on top of each other.
      if (decor.some((d) => d.kind !== 'pole' && Math.hypot(d.x - x, d.y - y) < 138)) continue;
      const angle = Math.atan2(p.y - y, p.x - x); // face the road
      if (roll < 0.34) {
        decor.push({ kind: 'tent', x, y, angle, w: 128 + rng() * 56, h: 92 + rng() * 34, colors: TENT_COLORS[Math.floor(rng() * TENT_COLORS.length)], phase: rng() * 6.28 });
      } else if (roll < 0.58) {
        decor.push({ kind: 'cart', x, y, angle, colors: TENT_COLORS[Math.floor(rng() * TENT_COLORS.length)], sign: CART_SIGNS[signIndex++ % CART_SIGNS.length], phase: rng() * 6.28 });
      } else if (roll < 0.78) {
        decor.push({ kind: 'tree', x, y, angle, r: 44 + rng() * 30, phase: rng() * 6.28 });
      } else {
        decor.push({ kind: 'crowd', x, y, angle, w: 150 + rng() * 60, phase: rng() * 6.28, seed: Math.floor(rng() * 1e9) });
      }
    }
    // Lantern poles hug both kerbs; the renderer strings bulbs between neighbours.
    if (i % 34 === 0) {
      for (const side of [-1, 1]) {
        const x = p.x + p.nx * side * (TRACK_HALF_WIDTH + 26);
        const y = p.y + p.ny * side * (TRACK_HALF_WIDTH + 26);
        decor.push({ kind: 'pole', x, y, side, index: i, phase: rng() * 6.28 });
      }
    }
  }
  return decor;
}
