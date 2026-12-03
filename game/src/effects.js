// Short-lived dressing: tyre smoke, dirt dust, wall sparks and the skid marks
// that stay on the asphalt and tell the story of a drift after it happens.
// Everything is pooled and allocation-free after creation; render.js draws
// what this module keeps. This is what makes speed and sliding readable in a
// still screenshot, not just in motion.

const MAX_PARTICLES = 420;
const MAX_SKIDS = 900;

export function createEffects() {
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, kind: 'smoke' });
  }
  const skids = [];
  for (let i = 0; i < MAX_SKIDS; i += 1) skids.push({ active: false, x: 0, y: 0, age: 0 });
  let skidCursor = 0;
  let spawnClock = 0;

  function spawn(x, y, vx, vy, life, size, kind) {
    for (const p of particles) {
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.size = size; p.kind = kind;
      return;
    }
  }

  function rearTyre(car, side) {
    const fx = Math.cos(car.heading);
    const fy = Math.sin(car.heading);
    const rx = -fy;
    const ry = fx;
    return { x: car.x - fx * 13 + rx * side * 7, y: car.y - fy * 13 + ry * side * 7 };
  }

  const events = {
    smoke(car) {
      if (spawnClock % 2 !== 0) return;
      for (const side of [-1, 1]) {
        const t = rearTyre(car, side);
        spawn(t.x, t.y, -car.vx * 0.08 + (Math.random() - 0.5) * 14, -car.vy * 0.08 - 6 - Math.random() * 10, 0.55 + Math.random() * 0.4, 5 + Math.random() * 6, 'smoke');
      }
    },
    dust(car) {
      if (spawnClock % 3 !== 0) return;
      for (const side of [-1, 1]) {
        const t = rearTyre(car, side);
        spawn(t.x, t.y, (Math.random() - 0.5) * 26, (Math.random() - 0.5) * 26, 0.4 + Math.random() * 0.3, 4 + Math.random() * 5, 'dust');
      }
    },
    skid(car) {
      for (const side of [-1, 1]) {
        const t = rearTyre(car, side);
        const s = skids[skidCursor];
        skidCursor = (skidCursor + 1) % MAX_SKIDS;
        s.active = true;
        s.x = t.x; s.y = t.y; s.age = 0;
      }
    },
    wall(car) {
      for (let i = 0; i < 3; i += 1) {
        spawn(car.x, car.y, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, 0.22, 2.4, 'spark');
      }
    },
    burst(x, y, kind) {
      for (let i = 0; i < 26; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 150;
        spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 30, 0.7 + Math.random() * 0.6, 3 + Math.random() * 3, kind);
      }
    },
  };

  function step(dt) {
    spawnClock += 1;
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') { p.vx *= 0.96; p.vy *= 0.96; p.size += 16 * dt; }
    }
    for (const s of skids) if (s.active) s.age += dt;
  }

  function reset() {
    for (const p of particles) p.active = false;
    for (const s of skids) s.active = false;
  }

  return { particles, skids, events, step, reset };
}
