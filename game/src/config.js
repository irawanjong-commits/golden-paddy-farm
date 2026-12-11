// Every tuning number and colour in one place. The playfield is a fixed 960x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 960, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The farm grid: 6 columns x 4 rows of square plots. */
export const GRID = { cols: 6, rows: 4, tile: 96, x: 48, y: 120 };

export const FARMER = { speed: 235, radius: 15 };

/** Seconds of real play in one in-game day, and the whole season run. */
export const DAY_LENGTH = 18;
export const DAYS_TOTAL = 20;
export const DAYS_PER_SEASON = 5;

/** Four seasons; the third (Gugur, harvest season) pays 1.5x on every sale. */
export const SEASONS = [
  { name: 'Semi', bonus: 1, skyTop: '#ff9e57', skyBottom: '#ffe3a1', hillFar: '#7fae62', hillNear: '#5d8f4a', grass: '#69a854', sun: '#fff3b0' },
  { name: 'Panas', bonus: 1, skyTop: '#ff7e2e', skyBottom: '#ffc46b', hillFar: '#a8a05a', hillNear: '#8a7f42', grass: '#8fae4e', sun: '#fff0a0' },
  { name: 'Gugur', bonus: 1.5, skyTop: '#ff8c42', skyBottom: '#ffd166', hillFar: '#c98a4b', hillNear: '#a96f35', grass: '#b59a4e', sun: '#ffe9a8' },
  { name: 'Hujan', bonus: 1, skyTop: '#6f8fb5', skyBottom: '#c9d6e8', hillFar: '#5f7d5a', hillNear: '#47663f', grass: '#4f8a52', sun: '#e8eef5' },
];

/** The three seeds: price to plant, watered days to mature, coins when sold. */
export const CROPS = [
  { name: 'Padi', seed: 5, need: 2, sell: 12, sprout: '#7ed957', leaf: '#4da53a', ripe: '#f2c14e' },
  { name: 'Jagung', seed: 10, need: 3, sell: 25, sprout: '#8be06a', leaf: '#3f9e3d', ripe: '#ffd23e' },
  { name: 'Labu', seed: 20, need: 4, sell: 50, sprout: '#7ed957', leaf: '#2f8f3a', ripe: '#ff7b24' },
];

/** Plot stages. */
export const STAGE_EMPTY = 0;
export const STAGE_TILLED = 1;
export const STAGE_PLANTED = 2;

export const START_COINS = 30;
/** A mature crop left unharvested withers after this many day ticks. */
export const WITHER_DAYS = 2;
/** Points of score per harvested crop, on top of the coins earned. */
export const HARVEST_SCORE = 5;

export const PALETTE = {
  backdrop: '#2b1d16',
  panel: 'rgba(43, 29, 22, 0.88)',
  panelEdge: '#c98a3d',
  text: '#fff6e0',
  muted: '#d8c39a',
  gold: '#ffd23e',
  coin: '#ffd23e',
  soil: '#6b4226',
  soilDark: '#54331d',
  tilled: '#7d4f2c',
  water: '#4fc3f7',
  farmerShirt: '#2e8b8b',
  farmerSkin: '#f0c08a',
  hat: '#e8c85a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'golden-paddy.best';
