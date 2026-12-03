// Drawing the world: the circuit, the volcano infield and the cars.
// The whole static scene (ash ground, lava, road, kerbs, start line, stands)
// is painted once onto an offscreen canvas at boot; each frame then only
// lays down skid marks, that cached scene is skipped over them in the right
// order — skids sit on the asphalt, so the order per frame is: ground cache,
// skid marks, particles under the cars, the cars, then smoke over them.
// Cars are drawn from their entrant's shape cues (wing / fin / nose) so the
// six silhouettes read apart even shrunk to a contact sheet.

import { FIELD, PALETTE } from './config.js';

export function createRenderer(canvas, track) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const ground = document.createElement('canvas');
  ground.width = FIELD.width;
  ground.height = FIELD.height;
  paintGround(ground.getContext('2d'), track);

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawWorld(cars, effects, time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    ctx.drawImage(ground, 0, 0);

    // Animated lava shimmer on the infield lake: two soft pulses.
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.7);
    ctx.save();
    ctx.globalAlpha = 0.16 + pulse * 0.12;
    ctx.fillStyle = PALETTE.lavaHot;
    ctx.beginPath();
    ctx.ellipse(648, 356, 92 + pulse * 10, 52 + pulse * 6, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Skid marks: dark dashes that fade over about 14 seconds.
    ctx.fillStyle = 'rgba(12,10,10,0.55)';
    for (const s of effects.skids) {
      if (!s.active) continue;
      const a = Math.max(0, 1 - s.age / 14);
      ctx.globalAlpha = a * 0.8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Dust under the cars, smoke and sparks over them: two particle passes.
    drawParticles(effects, 'dust');
    const sorted = [...cars].sort((a, b) => a.y - b.y);
    for (const car of sorted) drawCar(car);
    drawParticles(effects, 'smoke');
    drawParticles(effects, 'spark');
    drawParticles(effects, 'confetti');
  }

  function drawParticles(effects, kind) {
    for (const p of effects.particles) {
      if (!p.active || p.kind !== kind) continue;
      const t = p.life / p.maxLife;
      if (kind === 'smoke') {
        ctx.fillStyle = `rgba(226,222,216,${0.34 * t})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'dust') {
        ctx.fillStyle = `rgba(146,118,90,${0.4 * t})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'spark') {
        ctx.fillStyle = `rgba(255,176,58,${t})`;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.fillStyle = `hsla(${(p.x * 7) % 360}, 90%, 62%, ${t})`;
        ctx.fillRect(p.x - 3, p.y - 2, 6, 4);
      }
    }
  }

  function drawCar(car) {
    const e = car.entrant;
    ctx.save();
    ctx.translate(car.x, car.y);
    // Soft shadow, offset down-light.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 20, 11, car.heading, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.heading);

    // Wheels: front pair turns with the steering.
    ctx.fillStyle = '#101013';
    const wy = 9.5;
    for (const [wx, front] of [[10, 1], [-11, 0]]) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(wx, side * wy);
        if (front) ctx.rotate(car.steer * 0.42);
        ctx.fillRect(-4.5, -2.6, 9, 5.2);
        ctx.restore();
      }
    }

    // Body: a tapered nose, wide hips, and the style cue that names the car.
    ctx.fillStyle = e.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(10, -7.5);
    ctx.lineTo(-6, -8.6);
    ctx.lineTo(-16, -7.6);
    ctx.lineTo(-17.5, 0);
    ctx.lineTo(-16, 7.6);
    ctx.lineTo(-6, 8.6);
    ctx.lineTo(10, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Paint shading: a lit spine down the nose and a shaded tail, so the body
    // reads as a rounded solid instead of a flat cutout.
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(9, -5.4);
    ctx.lineTo(-8, -6.2);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-8, 6.2);
    ctx.lineTo(-15.6, 5.4);
    ctx.lineTo(-16.8, 0);
    ctx.closePath();
    ctx.fill();

    if (e.style === 'wing') {
      ctx.fillStyle = e.accent;
      ctx.fillRect(-19.5, -11, 4.6, 22);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-19.5, -11, 4.6, 3);
    } else if (e.style === 'fin') {
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.moveTo(-17, 0); ctx.lineTo(-8, -2.6); ctx.lineTo(-8, 2.6); ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.moveTo(19, 0); ctx.lineTo(9, -3.4); ctx.lineTo(9, 3.4); ctx.closePath();
      ctx.fill();
    }

    // Racing stripe and cockpit.
    ctx.fillStyle = e.stripe;
    ctx.fillRect(-7, -2.2, 17, 4.4);
    ctx.fillStyle = '#17181f';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 6.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-0.6, 0, 3.4, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brake lights flare under braking; the player's car wears a gold halo ring.
    if (car.braking) {
      ctx.fillStyle = 'rgba(255,60,40,0.95)';
      ctx.fillRect(-18.6, -6.4, 2.6, 4);
      ctx.fillRect(-18.6, 2.4, 2.6, 4);
    }
    if (car.isPlayer) {
      ctx.strokeStyle = 'rgba(255,210,31,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      // A small chevron above the player so the eye finds YOU at a glance.
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(-7, -35);
      ctx.lineTo(7, -35);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return { drawWorld };
}

/** The one-time static painting. Everything here is code-drawn, no images. */
function paintGround(g, track) {
  const W = FIELD.width;
  const H = FIELD.height;
  // Ash ground with mottled patches.
  g.fillStyle = PALETTE.ash;
  g.fillRect(0, 0, W, H);
  const patches = [
    [140, 120, 190, '#443629'], [1020, 620, 220, '#443629'], [1180, 120, 150, PALETTE.ashDark],
    [90, 640, 260, PALETTE.ashDark], [700, 660, 300, '#413325'], [430, 330, 150, PALETTE.ashDark],
  ];
  for (const [x, y, r, c] of patches) {
    g.fillStyle = c;
    g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0.4, 0, Math.PI * 2); g.fill();
  }
  // Speckle: ash grain and scrub tufts, deterministic pattern.
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,240,210,0.06)';
    g.fillRect(rnd() * W, rnd() * H, 2.4, 2.4);
  }
  for (let i = 0; i < 130; i += 1) {
    g.strokeStyle = 'rgba(96,84,66,0.8)';
    g.lineWidth = 1.4;
    const x = rnd() * W;
    const y = rnd() * H;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 5); g.moveTo(x + 4, y); g.lineTo(x + 7, y - 4); g.stroke();
  }

  // Glowing lava cracks running off the infield lake toward the hairpin.
  g.strokeStyle = PALETTE.lava;
  g.lineCap = 'round';
  const cracks = [
    [[648, 330], [600, 268], [540, 224], [470, 190], [410, 160]],
    [[700, 392], [790, 430], [880, 452], [972, 470]],
    [[590, 398], [520, 452], [452, 500], [392, 548]],
    [[742, 330], [830, 300], [918, 282]],
  ];
  for (const line of cracks) {
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(255,90,31,0.35)';
    g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.lineWidth = 2.2;
    g.strokeStyle = PALETTE.lava;
    g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }

  // Basalt boulders scattered over the ash field. They are painted before
  // the road, so the road and kerbs always win any overlap and no rock can
  // ever sit on the racing surface.
  for (let i = 0; i < 30; i += 1) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = 5 + rnd() * 13;
    const n = 6;
    g.beginPath();
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI * 2;
      const rr = r * (0.7 + rnd() * 0.5);
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr * 0.78;
      if (k) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
    g.fillStyle = '#2c2620';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 1.2;
    g.stroke();
    // Lit top edge, so each boulder reads as a solid lump, not a stain.
    g.beginPath();
    g.moveTo(x - r * 0.55, y - r * 0.18);
    g.lineTo(x - r * 0.1, y - r * 0.52);
    g.lineTo(x + r * 0.5, y - r * 0.3);
    g.strokeStyle = 'rgba(255,225,180,0.28)';
    g.lineWidth = 1.6;
    g.stroke();
    if (rnd() > 0.62) {
      // A few boulders still hold a little heat.
      g.fillStyle = 'rgba(255,110,40,0.75)';
      g.beginPath(); g.arc(x + r * 0.2, y + r * 0.1, 1.8, 0, Math.PI * 2); g.fill();
    }
  }

  // The road: border, kerbs, asphalt, in that order, as one stroked spline.
  const path = () => {
    g.beginPath();
    track.points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
  };
  g.lineJoin = 'round';
  path();
  g.strokeStyle = '#1d1a17';
  g.lineWidth = track.halfWidth * 2 + 22;
  g.stroke();
  // Kerbs: alternate red and white in short runs all the way round.
  const runLen = 16;
  for (let i = 0; i < track.count; i += 3) {
    const p = track.points[i];
    const q = track.points[(i + 3) % track.count];
    g.strokeStyle = Math.floor(i / runLen) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    g.lineWidth = track.halfWidth * 2 + 12;
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
  }
  // Pale edge lines are not offset paths (those fold on the tight corner):
  // a full-width pale stroke goes down first and the asphalt is laid over it
  // a touch narrower, leaving a clean pale ring on both sides.
  path();
  g.strokeStyle = 'rgba(240,238,230,0.85)';
  g.lineWidth = track.halfWidth * 2;
  g.stroke();
  path();
  g.strokeStyle = PALETTE.road;
  g.lineWidth = track.halfWidth * 2 - 10;
  g.stroke();
  // Asphalt shading: a darker racing groove down the middle.
  path();
  g.strokeStyle = 'rgba(0,0,0,0.16)';
  g.lineWidth = track.halfWidth * 1.15;
  g.stroke();
  // Centre dashes.
  g.strokeStyle = 'rgba(240,238,230,0.5)';
  g.lineWidth = 3;
  g.setLineDash([26, 34]);
  path();
  g.stroke();
  g.setLineDash([]);

  // Start / finish: a chequered band across the road at sample 0, plus a gantry.
  const s0 = track.points[0];
  const sq = 9.6;
  for (let r = 0; r < 10; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      g.fillStyle = (r + c) % 2 === 0 ? '#f5f2ea' : '#17171c';
      const along = (c - 1) * sq;
      const across = -track.halfWidth + r * sq;
      const cx = s0.x + s0.tx * along + s0.nx * across;
      const cy = s0.y + s0.ty * along + s0.ny * across;
      g.save();
      g.translate(cx, cy);
      g.rotate(Math.atan2(s0.ty, s0.tx));
      g.fillRect(-sq / 2, -sq / 2, sq, sq);
      g.restore();
    }
  }
  g.fillStyle = '#22242c';
  g.fillRect(s0.x + s0.nx * (track.halfWidth + 16) - 5, s0.y + s0.ny * (track.halfWidth + 16) - 5, 10, 10);
  g.fillRect(s0.x - s0.nx * (track.halfWidth + 16) - 5, s0.y - s0.ny * (track.halfWidth + 16) - 5, 10, 10);

  // Infield: the crater. A rocky ring, a lava lake, and the circuit's name
  // painted large on the ash so the place is named inside the picture.
  g.fillStyle = '#241c16';
  g.beginPath(); g.ellipse(648, 356, 148, 92, -0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#31261c';
  g.beginPath(); g.ellipse(648, 356, 128, 78, -0.2, 0, Math.PI * 2); g.fill();
  const lakeGrad = g.createRadialGradient(648, 356, 8, 648, 356, 110);
  lakeGrad.addColorStop(0, '#ffe066');
  lakeGrad.addColorStop(0.4, PALETTE.lavaHot);
  lakeGrad.addColorStop(0.8, '#f06414');
  lakeGrad.addColorStop(1, '#c22e08');
  g.fillStyle = lakeGrad;
  // An irregular blob, not an ellipse: the lake's edge wobbles like real lava.
  g.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    const wobble = 1 + 0.10 * Math.sin(a * 3 + 1.2) + 0.06 * Math.sin(a * 7);
    const x = 648 + Math.cos(a) * 102 * wobble;
    const y = 356 + Math.sin(a) * 58 * wobble;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.closePath(); g.fill();
  // Cooling crust plates: dark, thin-edged, only a few.
  g.fillStyle = 'rgba(70,24,8,0.5)';
  for (const [x, y, r] of [[606, 338, 13], [694, 372, 15], [652, 330, 8]]) {
    g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0.5, 0, Math.PI * 2); g.fill();
  }
  // Rocky teeth around the crater rim, kept low so they read as rocks.
  g.fillStyle = '#171310';
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2;
    const x = 648 + Math.cos(a) * 138;
    const y = 356 + Math.sin(a) * 84;
    g.beginPath();
    g.moveTo(x - 7, y + 4); g.lineTo(x, y - 7); g.lineTo(x + 7, y + 4); g.closePath(); g.fill();
  }
  g.save();
  g.translate(648, 512);
  g.rotate(-0.02);
  g.font = '900 34px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,220,170,0.30)';
  g.fillText('EMBERFALL', 0, 0);
  g.font = '700 15px Arial, sans-serif';
  g.fillStyle = 'rgba(255,220,170,0.22)';
  g.fillText('V O L C A N O   C I R C U I T', 0, 24);
  g.restore();

  // Grandstand along the start straight, with a dotted crowd.
  g.fillStyle = '#26221f';
  g.fillRect(330, 662, 300, 50);
  g.fillStyle = '#4a4038';
  g.fillRect(330, 654, 300, 9);
  const crowd = ['#ffd21f', '#e83a24', '#12b5a5', '#7a4fd0', '#e8e6df', '#2470e8', '#ff9d5c'];
  for (let i = 0; i < 120; i += 1) {
    g.fillStyle = crowd[i % crowd.length];
    g.beginPath();
    g.arc(342 + (i * 41) % 276, 676 + ((i * 29) % 3) * 12, 3.6, 0, Math.PI * 2);
    g.fill();
  }

  // Tyre stacks guarding the hairpin and the chicane: dark rings with a
  // pale core, banded red on the outside stacks.
  for (const [cx, cy, band] of [[268, 118, 1], [228, 158, 0], [352, 88, 1], [1128, 300, 0], [1140, 470, 1], [140, 462, 0], [120, 600, 1]]) {
    for (let i = 0; i < 5; i += 1) {
      const x = cx + (i % 3) * 15;
      const y = cy + Math.floor(i / 3) * 13;
      g.fillStyle = band && i === 2 ? '#a33327' : '#232326';
      g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0e0e10';
      g.beginPath(); g.arc(x, y, 3.6, 0, Math.PI * 2); g.fill();
    }
  }
}
