// Keyboard and pointer input. Held keys give a 2D movement vector; one-shot presses
// (start, pause, mute, seed choice, use tool) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice. A click
// (or tap) on the field is reported as a target point the farmer walks to.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_USE = 8;
export const ACTION_SEED0 = 16;
export const ACTION_SEED1 = 32;
export const ACTION_SEED2 = 64;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const SEED0 = new Set(['Digit1', 'Numpad1']);
const SEED1 = new Set(['Digit2', 'Numpad2']);
const SEED2 = new Set(['Digit3', 'Numpad3']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let spaceHeld = false;
  let actions = 0;
  let clickTarget = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      spaceHeld = true;
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_USE;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (SEED0.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SEED0;
    } else if (SEED1.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SEED1;
    } else if (SEED2.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SEED2;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (CONFIRM.has(event.code)) spaceHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    spaceHeld = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clickTarget = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Movement vector, each component in -1..1. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    spaceHeld() {
      return spaceHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click point (CSS pixels in the canvas), once, or null. */
    takeClick() {
      const taken = clickTarget;
      clickTarget = null;
      return taken;
    },
  };
}
