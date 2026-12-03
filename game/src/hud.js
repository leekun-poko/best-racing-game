// The heads-up display: everything that is not the world. A live race tower
// down the left edge, lap and time across the top, a big position readout,
// a speedometer in the bottom-right that a screenshot can read at a glance,
// and the centre messages (countdown lights, LAP 2, FINAL LAP, the finish
// standings). Panels are dark and compact so they never pave over the road.

import { FIELD, FONT, FONT_BODY, PALETTE, RACE, SPEEDO_SCALE } from './config.js';

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

export function formatTime(sec) {
  if (!sec || sec <= 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function panel(x, y, w, h, r = 10) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function text(value, x, y, size, color, align = 'left', font = FONT, baseline = 'alphabetic') {
    ctx.font = `${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(value, x, y);
  }

  function draw(state) {
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const { screen, cars, player, raceTime, message, sector } = state;

    if (screen === 'title') { drawTitle(); return; }

    // Race tower, left edge.
    const sorted = [...cars].sort((a, b) => b.progress - a.progress);
    panel(14, 14, 168, 30 + sorted.length * 27);
    text('POS', 28, 36, 13, PALETTE.muted);
    text('DRIVER', 68, 36, 13, PALETTE.muted);
    text('GAP', 172, 36, 13, PALETTE.muted, 'right');
    sorted.forEach((car, i) => {
      const y = 62 + i * 27;
      if (car.isPlayer) {
        ctx.fillStyle = 'rgba(255,210,31,0.16)';
        ctx.fillRect(18, y - 17, 160, 24);
      }
      text(String(i + 1), 28, y, 17, PALETTE.text);
      ctx.fillStyle = car.entrant.color;
      ctx.fillRect(46, y - 13, 12, 12);
      text(car.entrant.name, 64, y, 16, car.isPlayer ? PALETTE.player : PALETTE.text);
      const gap = i === 0 ? 'LAP ' + Math.min(car.lap, RACE.laps) : '-' + ((sorted[0].progress - car.progress) / 46).toFixed(1);
      text(car.finished ? 'FIN' : gap, 172, y, 14, PALETTE.muted, 'right', FONT_BODY);
    });

    // Top centre: lap counter and race clock.
    panel(505, 14, 270, 56);
    text(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 572, 52, 30, PALETTE.text, 'center');
    text(formatTime(raceTime), 706, 50, 22, PALETTE.muted, 'center', FONT_BODY);

    // Top right: the player's place, big.
    panel(1062, 14, 204, 56);
    text(ORDINAL[player.place - 1] || `${player.place}th`, 1114, 53, 32, PALETTE.player, 'center');
    text(`/ ${cars.length}`, 1180, 53, 20, PALETTE.muted, 'center', FONT_BODY);
    text(sector, 1164, 88, 14, PALETTE.muted, 'center', FONT_BODY);

    // Bottom left: lap times.
    panel(14, 618, 252, 62);
    text(`LAST  ${formatTime(player.lastLap)}`, 28, 644, 17, PALETTE.text, 'left', FONT_BODY);
    text(`BEST  ${formatTime(player.bestLap)}`, 28, 668, 17, PALETTE.gold, 'left', FONT_BODY);

    // Bottom right: speedometer.
    drawSpeedo(player);

    // Centre messages and overlays. Race callouts ride in a banner low over
    // the infield, clear of the cars fighting at the top of the circuit.
    if (screen === 'countdown') drawCountdown(state.countValue);
    if (message && state.time < state.messageUntil) {
      ctx.font = `40px ${FONT}`;
      const w = Math.min(560, ctx.measureText(message).width + 56);
      panel(FIELD.width / 2 - w / 2, 128, w, 58);
      text(message, FIELD.width / 2, 170, 40, PALETTE.player, 'center');
    }
    if (screen === 'paused') drawCentredPanel('PAUSED', ['Press P to keep racing']);
    if (screen === 'finished') drawResults(state);
  }

  function drawSpeedo(player) {
    const cx = 1176;
    const cy = 640;
    const kmh = Math.round(Math.abs(player.speed) * SPEEDO_SCALE);
    panel(1058, 566, 208, 128);
    // Arc gauge from -210 degrees to 30 degrees.
    const ratio = Math.min(1, Math.abs(player.speed) / 472);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(cx, cy, 52, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    ctx.strokeStyle = ratio > 0.86 ? '#ff5030' : PALETTE.gold;
    ctx.beginPath(); ctx.arc(cx, cy, 52, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * ratio)); ctx.stroke();
    text(String(kmh), cx, cy + 8, 40, PALETTE.text, 'center');
    text('km/h', cx, cy + 32, 15, PALETTE.muted, 'center', FONT_BODY);
    if (player.drifting) text('DRIFT!', cx, 588, 18, '#7ae0ff', 'center');
    else if (player.braking) text('BRAKE', cx, 588, 18, '#ff7a5c', 'center');
  }

  function drawCountdown(value) {
    // Start lights: three lamps fill, then all green.
    panel(540, 96, 200, 74);
    for (let i = 0; i < 3; i += 1) {
      const lit = value <= 3 - i;
      ctx.fillStyle = value <= 0 ? '#3aff70' : lit ? '#ff4030' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(580 + i * 60, 133, 19, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    }
    if (value > 0) text(String(Math.ceil(value)), FIELD.width / 2, 250, 64, PALETTE.text, 'center');
    else text('GO!', FIELD.width / 2, 250, 72, '#3aff70', 'center');
  }

  function drawCentredPanel(title, lines) {
    panel(390, 250, 500, 190);
    text(title, FIELD.width / 2, 330, 46, PALETTE.text, 'center');
    lines.forEach((line, i) => text(line, FIELD.width / 2, 380 + i * 30, 19, PALETTE.muted, 'center', FONT_BODY));
  }

  function drawTitle() {
    panel(330, 120, 620, 300);
    text('EMBERFALL', FIELD.width / 2, 208, 62, PALETTE.lavaHot, 'center');
    text('VOLCANO GP', FIELD.width / 2, 268, 62, PALETTE.text, 'center');
    text('Three laps around a live volcano. Six cars. One hairpin', FIELD.width / 2, 312, 19, PALETTE.muted, 'center', FONT_BODY);
    text('that pays you back for braking early.', FIELD.width / 2, 336, 19, PALETTE.muted, 'center', FONT_BODY);
    text('Drive: Arrows or WASD   •   Drift: Space   •   Pause: P', FIELD.width / 2, 372, 18, PALETTE.text, 'center', FONT_BODY);
    text('PRESS ENTER TO RACE', FIELD.width / 2, 404, 24, PALETTE.player, 'center');
  }

  function drawResults(state) {
    const sorted = [...state.cars].sort((a, b) => b.progress - a.progress);
    panel(390, 128, 500, 92 + sorted.length * 36);
    text(state.player.finished ? 'FINISH!' : 'RACE OVER', FIELD.width / 2, 182, 42, PALETTE.player, 'center');
    sorted.forEach((car, i) => {
      const y = 226 + i * 36;
      if (car.isPlayer) { ctx.fillStyle = 'rgba(255,210,31,0.16)'; ctx.fillRect(404, y - 22, 472, 30); }
      text(`${i + 1}`, 430, y, 20, PALETTE.text);
      ctx.fillStyle = car.entrant.color;
      ctx.fillRect(458, y - 15, 14, 14);
      text(car.entrant.name, 484, y, 19, car.isPlayer ? PALETTE.player : PALETTE.text);
      text(car.finished ? formatTime(car.finishTime) : 'DNF', 856, y, 18, PALETTE.muted, 'right', FONT_BODY);
    });
    text('Press ENTER to race again', FIELD.width / 2, 240 + sorted.length * 36, 18, PALETTE.muted, 'center', FONT_BODY);
  }

  return { draw };
}
