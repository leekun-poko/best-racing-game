// The Emberfall circuit itself: a closed Catmull-Rom spline through hand-placed
// control points, sampled once into a table the rest of the game reads.
// The shape is the signature: a long start straight along the bottom, a fast
// banked sweep up the right side, a tight hairpin at the crater ridge that
// pays back early braking, then a falling S-chicane back to the straight.
// The table also carries a per-sample speed limit (from curvature) that the
// AI brakes for, and named sectors so the HUD can call each corner by name.

import { TRACK } from './config.js';

/** Control points, clockwise from the start straight. Hand-tuned on the 1280x720 field. */
const CONTROL = [
  [178, 588], [470, 614], [782, 600], [998, 548], [1114, 402], [1082, 238],
  [908, 148], [762, 214], [642, 118], [468, 94], [282, 128], [238, 286],
  [336, 470], [196, 536],
];

/** Named sectors by fraction of lap distance: what the corner is called as you reach it. */
export const SECTORS = [
  { at: 0.0, name: 'START / FINISH' },
  { at: 0.12, name: 'LAVA BEND' },
  { at: 0.24, name: 'EMBER CLIMB' },
  { at: 0.35, name: 'CRATER KINK' },
  { at: 0.47, name: 'ASH DROP' },
  { at: 0.58, name: 'CRATER RIDGE' },
  { at: 0.68, name: 'CRATER HAIRPIN' },
  { at: 0.8, name: 'SMOKE CHICANE' },
  { at: 0.9, name: 'LAST EMBER' },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function createTrack() {
  const n = CONTROL.length;
  const raw = [];
  const perSegment = Math.ceil(TRACK.samples / n);
  for (let s = 0; s < n; s += 1) {
    const p0 = CONTROL[(s + n - 1) % n];
    const p1 = CONTROL[s];
    const p2 = CONTROL[(s + 1) % n];
    const p3 = CONTROL[(s + 2) % n];
    for (let i = 0; i < perSegment; i += 1) {
      const t = i / perSegment;
      raw.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) });
    }
  }
  // Rotate the table so sample 0 — the start / finish line and the back of
  // the grid — sits mid-way down the start straight, not in a corner.
  let zeroAt = 0;
  let zeroD = Infinity;
  for (let i = 0; i < raw.length; i += 1) {
    const d = (raw[i].x - 520) ** 2 + (raw[i].y - 612) ** 2;
    if (d < zeroD) { zeroD = d; zeroAt = i; }
  }
  const rotated = raw.slice(zeroAt).concat(raw.slice(0, zeroAt));
  for (let i = 0; i < raw.length; i += 1) raw[i] = rotated[i];
  const count = raw.length;
  // Tangents, normals and cumulative distance along the lap.
  const points = new Array(count);
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const prev = raw[(i + count - 1) % count];
    const next = raw[(i + 1) % count];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    if (i > 0) total += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    points[i] = { x: raw[i].x, y: raw[i].y, tx, ty, nx: -ty, ny: tx, dist: total, curve: 0, limit: 999 };
  }
  const totalLength = total + Math.hypot(raw[0].x - raw[count - 1].x, raw[0].y - raw[count - 1].y);

  // Curvature from the heading change over a short window, then a speed limit
  // per sample: v = sqrt(lateral grip / curvature), clamped to sane bounds and
  // smoothed so braking zones rise and fall gradually instead of spiking.
  const WIN = 10;
  for (let i = 0; i < count; i += 1) {
    const a = points[(i + count - WIN) % count];
    const b = points[(i + WIN) % count];
    const cross = a.tx * b.ty - a.ty * b.tx;
    const dot = a.tx * b.tx + a.ty * b.ty;
    const angle = Math.atan2(cross, dot);
    const span = (totalLength / count) * WIN * 2;
    points[i].curve = angle / span;
  }
  const LAT = 330; // lateral acceleration budget, px/s^2: v = sqrt(LAT / k)
  for (let i = 0; i < count; i += 1) {
    const k = Math.abs(points[i].curve);
    points[i].limit = k < 0.0004 ? 472 : Math.min(472, Math.max(138, Math.sqrt(LAT / k)));
  }
  for (let pass = 0; pass < 3; pass += 1) {
    const src = points.map((p) => p.limit);
    for (let i = 0; i < count; i += 1) {
      let sum = 0;
      for (let o = -14; o <= 14; o += 1) sum += src[(i + count + o) % count];
      points[i].limit = sum / 29;
    }
  }

  /** Index of the sample nearest (x, y), searching a window around `hint`. */
  function nearestIndex(x, y, hint) {
    if (hint === undefined || hint === null) {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < count; i += 4) {
        const d = (points[i].x - x) ** 2 + (points[i].y - y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
      hint = best;
    }
    let best = hint;
    let bestD = Infinity;
    for (let o = -160; o <= 160; o += 1) {
      const i = (hint + o + count * 2) % count;
      const d = (points[i].x - x) ** 2 + (points[i].y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  /** Signed sideways offset from the centreline at sample i: + is left of travel. */
  function lateralAt(i, x, y) {
    const p = points[i];
    return (x - p.x) * p.nx + (y - p.y) * p.ny;
  }

  /** The sector name at a lap fraction, for the HUD corner callout. */
  function sectorAt(fraction) {
    let name = SECTORS[0].name;
    for (const s of SECTORS) if (fraction >= s.at) name = s.name;
    return name;
  }

  return { points, count, totalLength, halfWidth: TRACK.halfWidth, nearestIndex, lateralAt, sectorAt };
}
