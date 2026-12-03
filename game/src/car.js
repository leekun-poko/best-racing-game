// One car: its body state and the physics step shared by the player and the
// AI. Velocity is kept as a vector and split into forward and sideways parts
// each step, so grip, drift and dirt all come from how fast the sideways part
// is killed off. Progress is an unwrapped distance (lap * lapLength + along)
// so positions and lap counting never depend on spotting a line crossing.

import { CAR } from './config.js';

let nextId = 0;

export function createCar(track, entrant, gridSlot) {
  const car = {
    id: nextId, entrant, isPlayer: gridSlot === 0,
    x: 0, y: 0, heading: 0, vx: 0, vy: 0,
    steer: 0, throttle: 0, braking: false, drifting: false, offTrack: false,
    sample: 0, lap: 1, progress: 0, lastProgress: 0, raceTime: 0,
    lapStart: 0, lastLap: 0, bestLap: 0, finished: false, finishTime: 0,
    speed: 0, slip: 0, place: gridSlot + 1,
  };
  nextId += 1;
  placeOnGrid(car, track, gridSlot);
  return car;
}

/** Grid: two columns behind the finish line, player on the second row. */
export function placeOnGrid(car, track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const back = 74 + row * 46;
  const startDist = track.totalLength - back;
  const idx = Math.floor((startDist / track.totalLength) * track.count) % track.count;
  const p = track.points[idx];
  const lane = col === 0 ? -22 : 22;
  car.x = p.x + p.nx * lane;
  car.y = p.y + p.ny * lane;
  car.heading = Math.atan2(p.ty, p.tx);
  car.vx = 0; car.vy = 0;
  car.sample = track.nearestIndex(car.x, car.y, idx);
  car.lap = 1;
  car.progress = -back;
  car.prevAlong = track.points[car.sample].dist;
  car.finished = false;
}

/**
 * Advance one fixed step. `control` is {steer -1..1, throttle 0..1, brake bool, drift bool}.
 * `events` collects effect callbacks (smoke, dust, skid) without car.js knowing how they draw.
 */
export function stepCar(car, track, control, dt, events) {
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const rx = -fy;
  const ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vr = car.vx * rx + car.vy * ry;

  car.sample = track.nearestIndex(car.x, car.y, car.sample);
  const lateral = track.lateralAt(car.sample, car.x, car.y);
  car.offTrack = Math.abs(lateral) > track.halfWidth - 4;

  // Steering bites harder as speed builds, and reverses when rolling backwards.
  const speedFactor = Math.min(1, Math.abs(vf) / 150);
  const steerTarget = control.steer;
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
  if (Math.abs(vf) > 4) {
    car.heading += car.steer * CAR.steerRate * speedFactor * dt * (vf >= 0 ? 1 : -1);
  }

  // Engine, brake and reverse share the throttle input the way arcade pedals do.
  car.braking = false;
  if (control.brake) {
    if (vf > 12) { vf -= CAR.brake * dt; car.braking = true; }
    else vf = Math.max(-CAR.maxReverse, vf - CAR.engine * 0.62 * dt);
  } else if (control.throttle > 0) {
    vf += CAR.engine * control.throttle * dt * (1 - Math.max(0, vf) / (CAR.maxSpeed * 1.22));
  }
  car.throttle = control.throttle;

  // Grip: the sideways velocity dies at the grip rate; a drift (handbrake or a
  // hard flick at speed) lowers it, so the tail steps out and stays out.
  const wantDrift = control.drift && Math.abs(vf) > 150;
  const grip = car.offTrack ? CAR.gripDirt : (wantDrift || car.drifting && Math.abs(vr) > 30 ? CAR.gripDrift : CAR.gripRoad);
  car.drifting = Math.abs(vr) > CAR.driftSlip && Math.abs(vf) > 130;
  vr *= Math.exp(-grip * dt);

  // Drag and the dirt ceiling.
  vf *= Math.exp(-(car.offTrack ? 0.62 : 0.16) * dt);
  if (car.offTrack && vf > CAR.dirtSpeed) vf = Math.max(CAR.dirtSpeed, vf - 320 * dt);
  if (vf > CAR.maxSpeed) vf = CAR.maxSpeed;

  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  car.vx = nfx * vf + (-nfy) * vr;
  car.vy = nfy * vf + nfx * vr;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = vf;
  car.slip = vr;

  // Tyre-wall edge: far past the kerb the car is pushed back and scrubbed.
  const lat2 = track.lateralAt(car.sample, car.x, car.y);
  const limit = track.halfWidth + 30;
  if (Math.abs(lat2) > limit) {
    const p = track.points[car.sample];
    const push = Math.abs(lat2) - limit;
    const dir = lat2 > 0 ? 1 : -1;
    car.x -= p.nx * dir * push;
    car.y -= p.ny * dir * push;
    car.vx *= 0.72; car.vy *= 0.72;
    if (events) events.wall(car);
  }

  // Progress: fold the along-track delta into (-L/2, L/2] and accumulate it,
  // so the total is continuous across the start line and the grid run-up
  // simply starts a little below zero. Lap falls straight out of the total.
  const along = track.points[car.sample].dist;
  let delta = along - car.prevAlong;
  if (delta < -track.totalLength / 2) delta += track.totalLength;
  else if (delta > track.totalLength / 2) delta -= track.totalLength;
  car.prevAlong = along;
  car.progress += delta;
  car.lap = Math.max(1, Math.floor(car.progress / track.totalLength) + 1);

  if (events) {
    if (car.drifting) events.smoke(car);
    if (car.offTrack && Math.abs(vf) > 60) events.dust(car);
    if (car.drifting || (car.braking && Math.abs(vf) > 240)) events.skid(car);
  }
  return car;
}

/** Simple circle collision between two cars: push apart, trade a little speed. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const min = CAR.collisionRadius * 2;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const push = (min - d) / 2;
  const ux = dx / d;
  const uy = dy / d;
  a.x -= ux * push; a.y -= uy * push;
  b.x += ux * push; b.y += uy * push;
  const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  if (rel < 0) {
    const impulse = -rel * 0.42;
    a.vx -= ux * impulse; a.vy -= uy * impulse;
    b.vx += ux * impulse; b.vy += uy * impulse;
  }
  return true;
}
