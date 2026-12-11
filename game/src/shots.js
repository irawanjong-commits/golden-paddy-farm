// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (harvest what's ripe, water
// what's thirsty, plant on tilled soil, till what's empty), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { CROPS, GRID, STEP } from './config.js';
import { EVENT_OVER, tileAt, tileCenter } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 620;

/** Pick the plot the autopilot should work on next: ripe first, then thirsty, then tilled, then empty. */
function pickTarget(state) {
  let best = null;
  let bestRank = -1;
  let bestDist = Infinity;
  const f = state.farmer;
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    let rank = -1;
    if (plot.withered) rank = 3;
    else if (plot.stage === 2 && plot.growth >= CROPS[plot.crop].need) rank = 4;
    else if (plot.stage === 2 && !plot.watered) rank = 3;
    else if (plot.stage === 1 && state.coins >= CROPS[0].seed) rank = 2;
    else if (plot.stage === 0) rank = 1;
    if (rank < 0) continue;
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    const c = tileCenter(col, row);
    const dist = Math.abs(c.x - f.x) + Math.abs(c.y - f.y);
    if (rank > bestRank || (rank === bestRank && dist < bestDist)) {
      bestRank = rank;
      bestDist = dist;
      best = { col, row, index };
    }
  }
  return best;
}

/** Steer toward the target plot; use the tool once standing on it. */
function autopilot(world) {
  const state = world.state;
  const target = pickTarget(state);
  if (target === null) return { x: 0, y: 0, use: false };
  // Plant the dearest seed the coins comfortably allow: cheap rice while the purse is
  // light, so the field fills up; corn and pumpkin once the harvests pay for them.
  if (state.plots[target.index].stage === 1) {
    state.selectedSeed = state.coins >= 50 ? 2 : state.coins >= 25 ? 1 : 0;
  }
  const c = tileCenter(target.col, target.row);
  const dx = c.x - state.farmer.x;
  const dy = c.y - state.farmer.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 18) return { x: 0, y: 0, use: true };
  return { x: dx / dist, y: dy / dist, use: false };
}

function runAutopilot(world, seconds) {
  let over = false;
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const move = autopilot(world);
    const events = world.step(STEP, { x: move.x, y: move.y }, false);
    if (move.use) world.useTool();
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
  }
  return over;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    world.demo();
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, true);
    return { screen: SCREEN_TITLE, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const over = runAutopilot(world, limit);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
