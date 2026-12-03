// Keyboard and touch input for the player car. Held keys give the pedals and
// steering; one-shot presses (start, restart, pause) are queued as flags and
// taken once by the loop, so a press between frames is never lost or doubled.
// Arrows and WASD both drive; Space is the handbrake that starts a drift.

export const ACTION_START = 1;
export const ACTION_PAUSE = 2;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const DRIFT = new Set(['Space', 'ShiftLeft', 'ShiftRight']);
const START = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false, drift: false };
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    let known = true;
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (DRIFT.has(event.code)) held.drift = true;
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (START.has(event.code)) { /* handled below */ }
    else known = false;
    if (START.has(event.code) && !event.repeat) actions |= ACTION_START;
    if (known) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (DRIFT.has(event.code)) held.drift = false;
  });
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.drift = false;
  });
  target.addEventListener('pointerdown', () => { actions |= ACTION_START; });

  // Touch: left/right halves steer, top accelerates, bottom brakes.
  let touchSteer = 0;
  let touchUp = false;
  let touchDown = false;
  target.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const w = window.innerWidth;
    const h = window.innerHeight;
    touchSteer = t.clientX < w / 2 ? -1 : 1;
    touchUp = t.clientY < h / 2;
    touchDown = !touchUp;
    actions |= ACTION_START;
    e.preventDefault();
  }, { passive: false });
  target.addEventListener('touchend', () => { touchSteer = 0; touchUp = false; touchDown = false; });

  return {
    /** The player's control for this step, in the shape car.js consumes. */
    control() {
      const steer = (held.right ? 1 : 0) - (held.left ? 1 : 0) + touchSteer;
      return {
        steer: Math.max(-1, Math.min(1, steer)),
        throttle: held.up || touchUp ? 1 : 0,
        brake: held.down || touchDown,
        drift: held.drift,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
