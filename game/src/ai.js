// The five rival drivers. Each one steers for a lookahead point on the racing
// line, brakes for the track's own speed-limit table (so the hairpin rewards
// braking for them too, only a little later than a good player), runs its own
// lane offset that swings to the inside of the next corner, and lifts or
// changes lane when it catches the car in front — that is what keeps the
// field bunched into close racing instead of a parade. A gentle rubber band
// (a few percent of top speed, either way) keeps the pack honest over 3 laps.

import { CAR } from './config.js';

const DRIVERS = [
  { skill: 0.962, nerve: 1.03, lane: -14, wobble: 0.6 },  // MAGMA: quick, brave
  { skill: 0.935, nerve: 0.96, lane: 12, wobble: 1.4 },   // TEAL: tidy midfield
  { skill: 0.92, nerve: 0.92, lane: -6, wobble: 2.0 },    // VIOLET: cautious
  { skill: 0.948, nerve: 0.98, lane: 16, wobble: 1.0 },   // PEARL: steady
  { skill: 0.905, nerve: 0.88, lane: 4, wobble: 2.6 },    // AZURE: erratic tail
];

export function createAi() {
  return DRIVERS.map((d, i) => ({ ...d, carIndex: i + 1, phase: i * 1.7 }));
}

function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * The control for one AI car this step.
 * `cars` is the whole field (for traffic), `playerProgress` feeds the rubber band.
 */
export function aiControl(driver, car, cars, track, time, playerProgress) {
  const p = track.points[car.sample];
  // Lookahead grows with speed so the car aims deep into fast corners.
  const lookDist = 52 + Math.abs(car.speed) * 0.34;
  const lookIdx = Math.floor(car.sample + lookDist / (track.totalLength / track.count)) % track.count;
  const ahead = track.points[lookIdx];

  // Racing line: swing toward the inside of the bend that is coming.
  const curveAhead = track.points[Math.floor(car.sample + 130 / (track.totalLength / track.count)) % track.count].curve;
  const inside = Math.max(-26, Math.min(26, -curveAhead * 26000));
  let lane = driver.lane * 0.35 + inside;
  lane += Math.sin(time * 0.7 + driver.phase) * driver.wobble;

  // Traffic: a car close ahead in a similar lane means lift and step aside.
  let blocked = false;
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 0 && gap < 52) {
      const side = track.lateralAt(car.sample, other.x, other.y);
      const mySide = track.lateralAt(car.sample, car.x, car.y);
      if (Math.abs(side - mySide) < 20) {
        blocked = true;
        lane += side > mySide ? -20 : 20;
      }
    }
  }

  const tx = ahead.x + ahead.nx * lane;
  const ty = ahead.y + ahead.ny * lane;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleWrap(want - car.heading);
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  // Target speed: the lowest limit in the braking window ahead, scaled by the
  // driver's nerve, plus the rubber band against the player's progress.
  let limit = 999;
  const stepIdx = Math.max(1, Math.floor(6 / (track.totalLength / track.count)));
  for (let d = 30; d < 300; d += 18) {
    const idx = Math.floor(car.sample + (d / (track.totalLength / track.count))) % track.count;
    const l = track.points[idx].limit;
    // Farther limits matter less until the car gets closer: blend by distance.
    const effective = l + Math.max(0, (d - 60)) * 0.55;
    if (effective < limit) limit = effective;
    void stepIdx;
  }
  let target = Math.min(CAR.maxSpeed * driver.skill, limit * driver.nerve + 26);
  const gapToPlayer = playerProgress - car.progress;
  if (gapToPlayer > 260) target *= 1.045;
  else if (gapToPlayer < -260) target *= 0.955;
  if (blocked) target = Math.min(target, Math.abs(car.speed) + 6);

  const vf = car.speed;
  let throttle = 0;
  let brake = false;
  let drift = false;
  if (vf < target - 8) throttle = 1;
  else if (vf > target + 26) brake = true;
  else throttle = 0.35;
  // A flick through the chicane: the bravest driver handbrakes the hairpin exit.
  if (driver.nerve > 1.03 && Math.abs(diff) > 0.55 && vf > 215) drift = true;
  return { steer, throttle, brake, drift };
}
