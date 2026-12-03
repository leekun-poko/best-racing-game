// The staged scenes behind ?shot=cover|drift|start|finish. Each one puts the
// real cars on the real track at a real moment of a race — a start, a drift
// through the hairpin, a mid-race battle, a finish — with the HUD state a
// race would honestly have at that moment, then lets main.js paint it.
// Nothing here draws anything itself; it only arranges the game's own state.

function placeAt(car, track, dist, lane, speed, headingOffset = 0) {
  const L = track.totalLength;
  const wrapped = ((dist % L) + L) % L;
  const idx = Math.floor((wrapped / L) * track.count) % track.count;
  const p = track.points[idx];
  car.x = p.x + p.nx * lane;
  car.y = p.y + p.ny * lane;
  car.heading = Math.atan2(p.ty, p.tx) + headingOffset;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  car.vx = fx * speed;
  car.vy = fy * speed;
  car.speed = speed;
  car.sample = idx;
  car.prevAlong = p.dist;
  car.progress = dist;
  car.lap = Math.max(1, Math.floor(dist / L) + 1);
  car.steer = headingOffset * 1.4;
}

function trailSkids(car, track, effects, fromDist, toDist, lane) {
  const step = 4;
  for (let d = fromDist; d <= toDist; d += step) {
    placeAt(car, track, d, lane, 200, 0.34);
    effects.events.skid(car);
  }
}

export function stageShot(name, race) {
  race.reset();
  const { track, cars, effects } = race;
  const L = track.totalLength;
  const player = cars[0];
  effects.reset();

  if (name === 'start') {
    race.screen = 'countdown';
    race.countValue = 0.4; // lamps lit red, a breath before green
    race.raceTime = 0;
    // A launch puff of dust behind every car on the grid.
    for (const car of cars) for (let i = 0; i < 3; i += 1) effects.events.dust(car);
    effects.step(0.05);
    return;
  }

  if (name === 'drift') {
    race.screen = 'race';
    race.raceTime = 23.6;
    const hairpin = L * 0.685;
    // The player arrives at the hairpin already sliding: lay the skid trail
    // first, then leave the car mid-drift with smoke at its rear tyres.
    trailSkids(player, track, effects, hairpin - 120, hairpin - 8, -8);
    placeAt(player, track, hairpin, -6, 218, 0.38);
    player.drifting = true;
    for (let i = 0; i < 8; i += 1) { effects.events.smoke(player); effects.step(0.03); }
    effects.events.burst(player.x - 8, player.y, 'smoke');
    placeAt(cars[1], track, hairpin + 64, 10, 246);   // MAGMA escaping ahead
    placeAt(cars[2], track, hairpin - 58, 16, 232, 0.2); // TEAL on the player's tail
    placeAt(cars[3], track, hairpin - 210, 0, 300);
    placeAt(cars[4], track, hairpin + 320, -12, 330);
    placeAt(cars[5], track, hairpin - 420, 6, 310);
    player.lastLap = 0;
    player.bestLap = 0;
    race.message = 'CRATER HAIRPIN';
    race.messageUntil = 999;
    return;
  }

  if (name === 'finish') {
    race.screen = 'race';
    race.raceTime = 104.8;
    const line = L * 3;
    placeAt(player, track, line - 6, -8, 356);
    player.finished = true;
    player.finishTime = 104.8;
    player.lastLap = 34.1;
    player.bestLap = 33.6;
    placeAt(cars[1], track, line + 190, 14, 300);
    cars[1].finished = true; cars[1].finishTime = 102.9;
    placeAt(cars[2], track, line - 260, -16, 318);
    placeAt(cars[3], track, line - 700, 8, 300);
    placeAt(cars[4], track, line - 1250, -6, 285);
    placeAt(cars[5], track, line - 2100, 12, 270);
    for (let i = 0; i < 3; i += 1) effects.events.burst(player.x, player.y - 10, 'confetti');
    race.message = 'FINISH!  2nd PLACE';
    race.messageUntil = 999;
    return;
  }

  // cover (default): lap 2, the field compressed into a fight down the start
  // straight — three cars abreast, the volcano lake behind them, speed high.
  race.screen = 'race';
  race.raceTime = 71.3;
  const base = L + 210;
  placeAt(player, track, base, -14, 342);
  placeAt(cars[1], track, base + 52, 12, 350);
  placeAt(cars[2], track, base - 44, 18, 336);
  placeAt(cars[3], track, base + 190, -10, 322);
  placeAt(cars[4], track, base - 330, -4, 330);
  placeAt(cars[5], track, base - 620, 6, 315);
  player.lastLap = 34.8;
  player.bestLap = 34.8;
  race.message = '';
  race.messageUntil = 0;
}
