// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over. Holding
// Space repeats the tool every quarter second; clicking a plot walks the farmer there and
// uses the tool on arrival.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, SEASONS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_DAY, EVENT_FAIL, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT,
  EVENT_SEASON, EVENT_TILL, EVENT_WATER, tileAt,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SEED0, ACTION_SEED1,
  ACTION_SEED2, ACTION_USE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, setMuted } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds between repeated tool uses while Space is held. */
const USE_REPEAT = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let useCooldown = 0;
  let clickTarget = null;

  // The title screen shows the demo farm: a field already growing at golden hour.
  world.demo();

  // Screen readers (and anyone watching the page's text) hear the screen changes and events.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    useCooldown = 0;
    clickTarget = null;
    screen = SCREEN_PLAY;
    sound.start();
    announce('Playing. Plow, plant, water and harvest for 20 days.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Harvest season over. Score ${world.state.score}. Best ${best}.`);
  }

  function playEventSound(events) {
    if (events & EVENT_HARVEST) sound.harvest();
    else if (events & EVENT_PLANT) sound.plant();
    else if (events & EVENT_WATER) sound.water();
    else if (events & EVENT_TILL) sound.till();
    else if (events & EVENT_FAIL) sound.fail();
    if (events & EVENT_SEASON) sound.season();
    else if (events & EVENT_DAY) sound.day();
  }

  function useToolOnce() {
    const events = world.useTool();
    playEventSound(events);
    if (events & EVENT_HARVEST) {
      announce(`Harvested! Coins ${world.state.coins}.`);
    }
    return events;
  }

  function handleActions(dt) {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click !== null) {
      const field = renderer.toField(click.x, click.y);
      if (field !== null && screen === SCREEN_PLAY) {
        const tile = tileAt(field.x, field.y);
        if (tile !== null) clickTarget = { x: field.x, y: field.y };
      }
    }
    if (actions & ACTION_MUTE) {
      sound.setMuted(!sound.isMuted());
      setMuted(sound.isMuted());
      announce(sound.isMuted() ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SEED0) world.state.selectedSeed = 0;
    else if (actions & ACTION_SEED1) world.state.selectedSeed = 1;
    else if (actions & ACTION_SEED2) world.state.selectedSeed = 2;
    // A fresh Space press uses the tool at once; holding it repeats on a cooldown.
    if (actions & ACTION_USE) {
      useToolOnce();
      useCooldown = USE_REPEAT;
    } else if (input.spaceHeld()) {
      useCooldown -= dt;
      if (useCooldown <= 0) {
        useToolOnce();
        useCooldown = USE_REPEAT;
      }
    } else {
      useCooldown = 0;
    }
  }

  function step(dt) {
    let move = { x: 0, y: 0 };
    if (screen === SCREEN_TITLE) {
      world.step(STEP, move, true);
      return;
    }
    if (clickTarget !== null) {
      const dx = clickTarget.x - world.state.farmer.x;
      const dy = clickTarget.y - world.state.farmer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 14) {
        clickTarget = null;
        useToolOnce();
      } else {
        move = { x: dx / dist, y: dy / dist };
      }
    } else {
      move = input.move();
    }
    const events = world.step(STEP, move, false);
    playEventSound(events);
    if (events & EVENT_SEASON) {
      announce(`New season: ${SEASONS[world.state.season].name}.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(dt);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting days pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Debug hook for the headless play-test: live state without touching the DOM.
  window.__goldenPaddy = {
    world,
    get screen() {
      return screen;
    },
    get best() {
      return best;
    },
  };

  announce('Golden Paddy. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
