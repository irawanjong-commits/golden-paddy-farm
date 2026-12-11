// The game's rules and state, with no drawing and no browser in it: the farmer, the grid
// of plots, growth, watering, harvest, coins, days and seasons. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. useTool() acts on the plot under the farmer's feet.
// Nothing here allocates after createWorld returns.
import {
  CROPS, DAY_LENGTH, DAYS_PER_SEASON, DAYS_TOTAL, FARMER, GRID, HARVEST_SCORE,
  SEASONS, STAGE_EMPTY, STAGE_PLANTED, STAGE_TILLED, START_COINS, WITHER_DAYS,
} from './config.js';

export const EVENT_TILL = 1;
export const EVENT_PLANT = 2;
export const EVENT_WATER = 4;
export const EVENT_HARVEST = 8;
export const EVENT_DAY = 16;
export const EVENT_SEASON = 32;
export const EVENT_OVER = 64;
export const EVENT_FAIL = 128;

const PLOT_COUNT = GRID.cols * GRID.rows;

function plotIndex(col, row) {
  return row * GRID.cols + col;
}

export function tileCenter(col, row) {
  return { x: GRID.x + col * GRID.tile + GRID.tile / 2, y: GRID.y + row * GRID.tile + GRID.tile / 2 };
}

export function tileAt(x, y) {
  const col = Math.floor((x - GRID.x) / GRID.tile);
  const row = Math.floor((y - GRID.y) / GRID.tile);
  if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
  return { col, row, index: plotIndex(col, row) };
}

export function createWorld(random) {
  const farmer = { x: 0, y: 0, facing: 1, moving: false, swing: 0, bob: 0 };
  const plots = [];
  for (let index = 0; index < PLOT_COUNT; index += 1) {
    plots.push({ stage: STAGE_EMPTY, crop: -1, growth: 0, watered: false, matureAge: 0, withered: false });
  }
  const fireflies = [];
  for (let index = 0; index < 26; index += 1) {
    fireflies.push({ x: random() * 960, y: 60 + random() * 620, phase: random() * Math.PI * 2, speed: 0.4 + random() * 0.9 });
  }
  const rain = [];
  for (let index = 0; index < 60; index += 1) {
    rain.push({ x: random() * 960, y: random() * 720, speed: 420 + random() * 220 });
  }
  const state = {
    farmer, plots, fireflies, rain,
    coins: START_COINS, harvests: 0, score: START_COINS,
    day: 1, dayTime: 0, season: 0, selectedSeed: 0,
    elapsed: 0, over: false,
    message: '', messageTime: 0,
  };

  function reset() {
    farmer.x = GRID.x + (GRID.cols * GRID.tile) / 2;
    farmer.y = GRID.y + (GRID.rows * GRID.tile) / 2;
    farmer.facing = 1;
    farmer.moving = false;
    farmer.swing = 0;
    for (const plot of plots) {
      plot.stage = STAGE_EMPTY;
      plot.crop = -1;
      plot.growth = 0;
      plot.watered = false;
      plot.matureAge = 0;
      plot.withered = false;
    }
    state.coins = START_COINS;
    state.harvests = 0;
    state.score = START_COINS;
    state.day = 1;
    state.dayTime = 0;
    state.season = 0;
    state.selectedSeed = 0;
    state.elapsed = 0;
    state.over = false;
    state.message = '';
    state.messageTime = 0;
  }

  function seasonOf(day) {
    return Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  }

  function isMature(plot) {
    return plot.stage === STAGE_PLANTED && !plot.withered && plot.growth >= CROPS[plot.crop].need;
  }

  function sellPrice(plot) {
    const base = CROPS[plot.crop].sell;
    return Math.round(base * SEASONS[state.season].bonus);
  }

  function say(text) {
    state.message = text;
    state.messageTime = 2.2;
  }

  /**
   * Use the hoe / seed / can / basket on the plot under the farmer's feet. One call is one
   * action: till empty soil, plant the selected seed on tilled soil, water a thirsty crop,
   * harvest a mature one, or clear a withered one.
   */
  function useTool() {
    const tile = tileAt(farmer.x, farmer.y);
    if (tile === null) return 0;
    const plot = plots[tile.index];
    farmer.swing = 0.28;
    if (plot.withered) {
      plot.stage = STAGE_EMPTY;
      plot.crop = -1;
      plot.growth = 0;
      plot.watered = false;
      plot.withered = false;
      plot.matureAge = 0;
      return EVENT_TILL;
    }
    if (plot.stage === STAGE_EMPTY) {
      plot.stage = STAGE_TILLED;
      return EVENT_TILL;
    }
    if (plot.stage === STAGE_TILLED) {
      const crop = CROPS[state.selectedSeed];
      if (state.coins < crop.seed) {
        say(`Koin tidak cukup untuk benih ${crop.name} (${crop.seed})!`);
        return EVENT_FAIL;
      }
      state.coins -= crop.seed;
      state.score = state.coins + state.harvests * HARVEST_SCORE;
      plot.stage = STAGE_PLANTED;
      plot.crop = state.selectedSeed;
      plot.growth = 0;
      plot.watered = false;
      plot.matureAge = 0;
      return EVENT_PLANT;
    }
    if (plot.stage === STAGE_PLANTED) {
      if (isMature(plot)) {
        const price = sellPrice(plot);
        state.coins += price;
        state.harvests += 1;
        state.score = state.coins + state.harvests * HARVEST_SCORE;
        plot.stage = STAGE_EMPTY;
        plot.crop = -1;
        plot.growth = 0;
        plot.watered = false;
        plot.matureAge = 0;
        return EVENT_HARVEST;
      }
      if (!plot.watered) {
        plot.watered = true;
        return EVENT_WATER;
      }
      say('Sudah disiram — tunggu besok.');
      return EVENT_FAIL;
    }
    return 0;
  }

  /** Fill the field with a spread of crops at every stage: the title screen's backdrop. */
  function demo() {
    reset();
    state.coins = 124;
    state.harvests = 14;
    state.score = state.coins + state.harvests * HARVEST_SCORE;
    state.day = 12;
    state.season = seasonOf(12);
    state.dayTime = DAY_LENGTH * 0.7;
    const plan = [
      [0, 0, 2], [0, 1, 2], [0, 2, 1], [0, 0, 0], [0, 1, 1], [0, 2, 2],
      [1, 2, 2], [1, 0, 1], [1, 1, 0], [1, 2, 0], [1, 0, 2], [1, 1, 2],
      [2, 1, 1], [2, 2, 2], [2, 0, 0], [2, 2, 1], [2, 1, 0], [2, 0, 1],
      [0, 0, 2], [0, 1, 2], [0, 2, 2], [0, 0, 1], [0, 1, 0], [0, 2, 0],
    ];
    for (let index = 0; index < PLOT_COUNT; index += 1) {
      const [crop, growth, watered] = plan[index];
      const plot = plots[index];
      plot.stage = STAGE_PLANTED;
      plot.crop = crop;
      plot.growth = growth;
      plot.watered = watered === 1;
    }
    // A couple of tilled and empty plots so the stages read clearly.
    plots[3].stage = STAGE_TILLED;
    plots[3].crop = -1;
    plots[22].stage = STAGE_EMPTY;
    plots[22].crop = -1;
  }

  function growOneDay() {
    for (const plot of plots) {
      if (plot.stage !== STAGE_PLANTED || plot.withered) continue;
      if (isMature(plot)) {
        plot.matureAge += 1;
        if (plot.matureAge >= WITHER_DAYS) {
          plot.withered = true;
          plot.watered = false;
        }
        continue;
      }
      plot.growth += plot.watered ? 1 : 0.5;
      plot.watered = false;
      if (plot.growth >= CROPS[plot.crop].need) {
        plot.growth = CROPS[plot.crop].need;
        plot.matureAge = 0;
      }
    }
  }

  /**
   * One fixed step. `move` is {x, y} in -1..1. With `harmless` set (the title screen's
   * backdrop) the farmer idles, the day never advances and nothing grows.
   */
  function step(dt, move, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.messageTime > 0) state.messageTime = Math.max(0, state.messageTime - dt);
    if (farmer.swing > 0) farmer.swing = Math.max(0, farmer.swing - dt);
    if (harmless) {
      farmer.bob += dt;
      return events;
    }
    if (state.over) return events;

    const len = Math.hypot(move.x, move.y);
    if (len > 0.01) {
      const nx = move.x / len;
      const ny = move.y / len;
      farmer.x = Math.min(GRID.x + GRID.cols * GRID.tile - 4, Math.max(GRID.x + 4, farmer.x + nx * FARMER.speed * dt));
      farmer.y = Math.min(GRID.y + GRID.rows * GRID.tile - 4, Math.max(GRID.y + 4, farmer.y + ny * FARMER.speed * dt));
      farmer.facing = nx < -0.1 ? -1 : nx > 0.1 ? 1 : farmer.facing;
      farmer.moving = true;
      farmer.bob += dt * 10;
    } else {
      farmer.moving = false;
    }

    state.dayTime += dt;
    if (state.dayTime >= DAY_LENGTH) {
      state.dayTime -= DAY_LENGTH;
      state.day += 1;
      growOneDay();
      events |= EVENT_DAY;
      const nextSeason = seasonOf(state.day);
      if (nextSeason !== state.season) {
        state.season = nextSeason;
        events |= EVENT_SEASON;
      }
      if (state.day > DAYS_TOTAL) {
        state.over = true;
        events |= EVENT_OVER;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, useTool, demo, isMature, sellPrice, seasonOf };
}
