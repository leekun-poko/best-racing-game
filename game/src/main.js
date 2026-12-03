// Emberfall Volcano GP: boot, the race state machine and the one loop.
// Screens: title, countdown, race, paused, finished. The world advances in
// fixed 1/60 s steps; lap timing, places and the finish are judged here from
// the cars' unwrapped progress, while car.js owns physics and ai.js driving.
//
// ?seed=N is accepted for repeatable screenshot scenes; ?shot=cover|drift|
// start|finish stages one honest race moment instead of running the loop.

import { ENTRANTS, RACE, STEP } from './config.js';
import { createTrack } from './track.js';
import { createCar, stepCar, collideCars } from './car.js';
import { createAi, aiControl } from './ai.js';
import { createInput, ACTION_START, ACTION_PAUSE } from './input.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createHud } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const effects = createEffects();
const audio = createAudio();
const renderer = createRenderer(canvas, track);
const hud = createHud(canvas);
const drivers = createAi();

const race = {
  track, effects,
  cars: [],
  screen: 'title',
  time: 0,
  raceTime: 0,
  countValue: RACE.countdown,
  message: '',
  messageUntil: 0,
  sector: 'START / FINISH',
  finishDelay: -1,
  reset() {
    this.cars = ENTRANTS.map((entrant, i) => createCar(track, entrant, i));
    this.raceTime = 0;
    this.countValue = RACE.countdown;
    this.message = '';
    this.messageUntil = 0;
    this.finishDelay = -1;
    effects.reset();
  },
};
race.reset();
const player = () => race.cars[0];
// A read handle for automated playtests and curious players in the console.
window.__race = race;

function announce(text) { status.textContent = text; }

function updatePlaces() {
  const sorted = [...race.cars].sort((a, b) => b.progress - a.progress);
  sorted.forEach((car, i) => { car.place = i + 1; });
  const p = player();
  const frac = (((p.progress % track.totalLength) + track.totalLength) % track.totalLength) / track.totalLength;
  race.sector = track.sectorAt(frac);
}

function startCountdown() {
  race.reset();
  race.screen = 'countdown';
  race.countValue = RACE.countdown;
  audio.unlock();
  announce('Get ready. Three laps of the Emberfall Volcano Circuit.');
}

function stepRace(dt, input) {
  const p = player();
  if (race.screen === 'countdown') {
    race.countValue -= dt;
    const whole = Math.ceil(race.countValue);
    if (whole !== stepRace.lastWhole) {
      stepRace.lastWhole = whole;
      if (whole > 0) audio.countBeep(false);
    }
    if (race.countValue <= 0) {
      race.screen = 'race';
      audio.countBeep(true);
      race.message = 'GO!';
      race.messageUntil = race.time + 0.9;
      announce('Go!');
    }
    return;
  }
  if (race.screen !== 'race') return;

  race.raceTime += dt;
  const controls = new Map();
  controls.set(p, input.control());
  for (const driver of drivers) {
    const car = race.cars[driver.carIndex];
    controls.set(car, car.finished
      ? { steer: 0, throttle: 0.4, brake: false, drift: false }
      : aiControl(driver, car, race.cars, track, race.time, p.progress));
  }
  if (p.finished) {
    const c = controls.get(p);
    c.throttle = 0;
    c.brake = p.speed > 40;
  }
  for (const car of race.cars) stepCar(car, track, controls.get(car), dt, effects.events);
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      if (collideCars(race.cars[i], race.cars[j])) effects.events.wall(race.cars[i]);
    }
  }

  // Lap bookkeeping and the finish, from progress alone.
  for (const car of race.cars) {
    const lapBefore = car.judgedLap ?? 1;
    if (car.lap > lapBefore) {
      car.judgedLap = car.lap;
      const lapTime = race.raceTime - car.lapStart;
      car.lastLap = lapTime;
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = race.raceTime;
      if (car === p && !car.finished) {
        if (car.lap === RACE.laps) { race.message = 'FINAL LAP!'; race.messageUntil = race.time + 2.2; }
        else { race.message = `LAP ${car.lap}`; race.messageUntil = race.time + 1.6; }
        audio.lapJingle();
        announce(`Lap ${car.lap} of ${RACE.laps}. You are ${ordinal(p.place)}.`);
      }
    }
    if (!car.finished && car.progress >= RACE.laps * track.totalLength) {
      car.finished = true;
      car.finishTime = race.raceTime;
      if (car === p) {
        race.message = 'FINISH!';
        race.messageUntil = race.time + 2.4;
        race.finishDelay = 1.6;
        audio.finishJingle();
        effects.events.burst(car.x, car.y, 'confetti');
        announce(`Finished ${ordinal(p.place)}. Time ${race.raceTime.toFixed(1)} seconds.`);
      }
    }
  }
  if (race.finishDelay > 0) {
    race.finishDelay -= dt;
    if (race.finishDelay <= 0) race.screen = 'finished';
  }
  // The race also ends when every car is home.
  if (race.cars.every((c) => c.finished) && race.screen === 'race') race.screen = 'finished';
}

function ordinal(n) { return ['1st', '2nd', '3rd', '4th', '5th', '6th'][n - 1] || `${n}th`; }

function hudState() {
  return {
    screen: race.screen,
    cars: race.cars,
    player: player(),
    raceTime: race.raceTime,
    message: race.message,
    messageUntil: race.messageUntil,
    time: race.time,
    countValue: race.countValue,
    sector: race.sector,
  };
}

function runShot(name) {
  stageShot(name, race);
  updatePlaces();
  let painted = 0;
  function paint() {
    renderer.drawWorld(race.cars, effects, 1.2);
    hud.draw(hudState());
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    race.time += Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    if (actions & ACTION_START) {
      audio.unlock();
      if (race.screen === 'title' || race.screen === 'finished') startCountdown();
      else if (race.screen === 'paused') race.screen = 'race';
    }
    if ((actions & ACTION_PAUSE) && race.screen === 'race') race.screen = 'paused';
    else if ((actions & ACTION_PAUSE) && race.screen === 'paused') race.screen = 'race';

    if (race.screen === 'countdown' || race.screen === 'race') {
      while (accumulator >= STEP) {
        stepRace(STEP, input);
        effects.step(STEP);
        accumulator -= STEP;
        if (race.screen !== 'countdown' && race.screen !== 'race') { accumulator = 0; break; }
      }
    } else {
      accumulator = 0;
      if (race.screen === 'title') effects.step(STEP);
    }
    updatePlaces();
    const p = player();
    audio.update(Math.abs(p.speed) / 472, p.drifting, race.screen === 'race');
    renderer.drawWorld(race.cars, effects, race.time);
    hud.draw(hudState());
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && race.screen === 'race') race.screen = 'paused';
  });
  announce('Emberfall Volcano GP. Press Enter to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
