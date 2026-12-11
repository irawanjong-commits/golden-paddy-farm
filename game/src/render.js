// Drawing only: the world's state and the current screen in, pixels out. The 960x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Golden-hour sky, terraced hills, soil plots with crops at every stage, a farmer
// with a hoe, fireflies, HUD and panels. Text that holds a number is rebuilt only when
// the number changes, so a frame allocates nothing.
import { CROPS, DAY_LENGTH, DAYS_TOTAL, FIELD, FONT, GRID, PALETTE, SEASONS, STAGE_EMPTY, STAGE_PLANTED, STAGE_TILLED } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 620, top: 150, line: 32, bottom: 72 };
const TILE = GRID.tile;

let muted = false;
export function setMuted(value) {
  muted = value;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('🪙 ');
  const dayLabel = cachedLabel('Hari ');
  const harvestLabel = cachedLabel('Panen ');
  const bestLabel = cachedLabel('Rekor ');
  const scoreLabel = cachedLabel('Skor ');
  const finalCoinsLabel = cachedLabel('Koin ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky(state) {
    const season = SEASONS[state.season];
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, season.skyTop);
    grad.addColorStop(0.55, season.skyBottom);
    grad.addColorStop(1, '#3a2a1c');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // The sun rides an arc across the sky as the day passes.
    const progress = state.dayTime / DAY_LENGTH;
    const sunX = 110 + progress * 740;
    const sunY = 168 - Math.sin(progress * Math.PI) * 78;
    const glow = context.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
    glow.addColorStop(0, season.sun);
    glow.addColorStop(0.4, 'rgba(255, 220, 130, 0.45)');
    glow.addColorStop(1, 'rgba(255, 220, 130, 0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 90, sunY - 90, 180, 180);
    context.fillStyle = season.sun;
    context.beginPath();
    context.arc(sunX, sunY, 26, 0, Math.PI * 2);
    context.fill();

    // Drifting clouds.
    context.fillStyle = 'rgba(255, 244, 214, 0.75)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((state.elapsed * (6 + i * 3) + i * 340) % 1100) - 70;
      const cy = 52 + i * 26;
      context.beginPath();
      context.ellipse(cx, cy, 52, 14, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34, cy + 5, 36, 11, 0, 0, Math.PI * 2);
      context.fill();
    }

    // Terraced hills behind the field.
    context.fillStyle = season.hillFar;
    context.beginPath();
    context.moveTo(0, 132);
    context.quadraticCurveTo(240, 78, 480, 122);
    context.quadraticCurveTo(720, 162, 960, 108);
    context.lineTo(960, 170);
    context.lineTo(0, 170);
    context.closePath();
    context.fill();
    context.fillStyle = season.hillNear;
    context.beginPath();
    context.moveTo(0, 168);
    context.quadraticCurveTo(300, 128, 620, 162);
    context.quadraticCurveTo(820, 186, 960, 156);
    context.lineTo(960, 210);
    context.lineTo(0, 210);
    context.closePath();
    context.fill();
  }

  function plotRect(col, row) {
    return { x: GRID.x + col * TILE, y: GRID.y + row * TILE, w: TILE - 6, h: TILE - 6 };
  }

  function drawPlant(x, y, crop, growth, mature, withered) {
    const c = CROPS[crop];
    const cx = x + TILE / 2;
    const base = y + TILE - 16;
    if (withered) {
      context.strokeStyle = '#8a7a5a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx - 12, base);
      context.quadraticCurveTo(cx - 16, base - 22, cx - 22, base - 26);
      context.moveTo(cx + 10, base);
      context.quadraticCurveTo(cx + 16, base - 18, cx + 24, base - 20);
      context.stroke();
      return;
    }
    if (growth < 1) {
      // Sprout: two small leaves.
      context.strokeStyle = c.sprout;
      context.lineWidth = 4;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx - 6, base);
      context.quadraticCurveTo(cx - 10, base - 14, cx - 16, base - 18);
      context.moveTo(cx + 6, base);
      context.quadraticCurveTo(cx + 10, base - 14, cx + 16, base - 18);
      context.stroke();
      return;
    }
    if (!mature) {
      // Growing: taller stalks and leaves.
      context.strokeStyle = c.leaf;
      context.lineWidth = 4;
      context.lineCap = 'round';
      for (const off of [-14, 0, 14]) {
        context.beginPath();
        context.moveTo(cx + off, base);
        context.quadraticCurveTo(cx + off + 4, base - 22, cx + off + 8, base - 34);
        context.stroke();
      }
      context.fillStyle = c.leaf;
      context.beginPath();
      context.ellipse(cx - 12, base - 26, 12, 5, -0.5, 0, Math.PI * 2);
      context.ellipse(cx + 12, base - 26, 12, 5, 0.5, 0, Math.PI * 2);
      context.fill();
      return;
    }
    // Mature: the ripe crop, glowing gold.
    if (crop === 0) {
      context.strokeStyle = '#d9a441';
      context.lineWidth = 4;
      context.lineCap = 'round';
      for (const off of [-18, -6, 6, 18]) {
        context.beginPath();
        context.moveTo(cx + off, base);
        context.quadraticCurveTo(cx + off + 3, base - 26, cx + off + 6, base - 42);
        context.stroke();
      }
      context.fillStyle = c.ripe;
      for (const off of [-12, 0, 12]) {
        context.beginPath();
        context.ellipse(cx + off, base - 46, 6, 10, 0.3, 0, Math.PI * 2);
        context.fill();
      }
    } else if (crop === 1) {
      context.strokeStyle = c.leaf;
      context.lineWidth = 5;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx, base);
      context.lineTo(cx, base - 48);
      context.stroke();
      context.fillStyle = c.leaf;
      context.beginPath();
      context.ellipse(cx - 14, base - 26, 14, 5, -0.6, 0, Math.PI * 2);
      context.ellipse(cx + 14, base - 30, 14, 5, 0.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.ripe;
      roundRect(cx - 16, base - 30, 11, 22, 5);
      context.fill();
      roundRect(cx + 5, base - 34, 11, 22, 5);
      context.fill();
    } else {
      context.fillStyle = c.leaf;
      context.beginPath();
      context.ellipse(cx - 16, base - 12, 18, 8, -0.4, 0, Math.PI * 2);
      context.ellipse(cx + 16, base - 12, 18, 8, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.ripe;
      context.beginPath();
      context.arc(cx - 14, base - 8, 13, 0, Math.PI * 2);
      context.arc(cx + 16, base - 6, 11, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c85a10';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 14, base - 20);
      context.lineTo(cx - 14, base + 4);
      context.moveTo(cx + 16, base - 16);
      context.lineTo(cx + 16, base + 4);
      context.stroke();
    }
  }

  function drawField(state) {
    // The terrace bed under the grid.
    context.fillStyle = 'rgba(58, 38, 20, 0.55)';
    roundRect(GRID.x - 14, GRID.y - 14, GRID.cols * TILE + 22, GRID.rows * TILE + 22, 18);
    context.fill();
    context.strokeStyle = 'rgba(255, 210, 110, 0.35)';
    context.lineWidth = 2;
    context.stroke();

    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const plot = state.plots[row * GRID.cols + col];
        const r = plotRect(col, row);
        if (plot.stage === STAGE_EMPTY) {
          context.fillStyle = SEASONS[state.season].grass;
          roundRect(r.x, r.y, r.w, r.h, 10);
          context.fill();
          context.strokeStyle = 'rgba(255,255,255,0.18)';
          context.lineWidth = 2;
          context.beginPath();
          context.moveTo(r.x + 18, r.y + r.h - 14);
          context.lineTo(r.x + 24, r.y + r.h - 26);
          context.moveTo(r.x + 34, r.y + r.h - 12);
          context.lineTo(r.x + 40, r.y + r.h - 24);
          context.moveTo(r.x + 62, r.y + r.h - 14);
          context.lineTo(r.x + 68, r.y + r.h - 26);
          context.stroke();
        } else {
          context.fillStyle = plot.watered ? PALETTE.soilDark : PALETTE.tilled;
          roundRect(r.x, r.y, r.w, r.h, 10);
          context.fill();
          context.strokeStyle = 'rgba(0,0,0,0.25)';
          context.lineWidth = 2;
          for (let f = 1; f < 4; f += 1) {
            context.beginPath();
            context.moveTo(r.x + 8, r.y + (r.h * f) / 4);
            context.lineTo(r.x + r.w - 8, r.y + (r.h * f) / 4);
            context.stroke();
          }
          if (plot.stage === STAGE_PLANTED) {
            const mature = plot.growth >= CROPS[plot.crop].need;
            drawPlant(r.x, r.y, plot.crop, plot.growth, mature, plot.withered);
            if (plot.watered && !mature) {
              context.fillStyle = 'rgba(79, 195, 247, 0.35)';
              roundRect(r.x, r.y, r.w, 12, 6);
              context.fill();
              context.fillStyle = '#bfe9ff';
              context.beginPath();
              context.arc(r.x + 18, r.y + 20, 3, 0, Math.PI * 2);
              context.arc(r.x + r.w - 20, r.y + 30, 3, 0, Math.PI * 2);
              context.fill();
            }
            if (mature && !plot.withered) {
              context.fillStyle = 'rgba(255, 210, 62, 0.9)';
              context.font = `bold 13px ${FONT}`;
              context.textAlign = 'center';
              context.fillText('SIAP PANEN', r.x + r.w / 2, r.y + 16);
            }
            if (plot.withered) {
              context.fillStyle = 'rgba(255, 120, 90, 0.95)';
              context.font = `bold 13px ${FONT}`;
              context.textAlign = 'center';
              context.fillText('LAYU — CANGKUL', r.x + r.w / 2, r.y + 16);
            }
          }
        }
      }
    }

    // The farmer, with a straw hat and a hoe that swings on use.
    const f = state.farmer;
    const bob = f.moving ? Math.abs(Math.sin(f.bob)) * 3 : Math.sin(f.bob) * 1.5;
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(f.x, f.y + 16, 16, 5, 0, 0, Math.PI * 2);
    context.fill();
    const swingAngle = f.swing > 0 ? (0.28 - f.swing) * 6 : 0;
    context.save();
    context.translate(f.x, f.y - bob);
    // Hoe, on the facing side.
    context.rotate(f.facing * swingAngle * 0.5);
    context.strokeStyle = '#8a5a2b';
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(f.facing * 10, -2);
    context.lineTo(f.facing * 26, 14);
    context.stroke();
    context.fillStyle = '#b8c0c8';
    context.fillRect(f.facing * 22, 12, 10, 6);
    context.restore();
    // Body and head.
    context.fillStyle = PALETTE.farmerShirt;
    roundRect(f.x - 11, f.y - 8 - bob, 22, 20, 7);
    context.fill();
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(f.x, f.y - 16 - bob, 10, 0, Math.PI * 2);
    context.fill();
    // Straw hat.
    context.fillStyle = PALETTE.hat;
    context.beginPath();
    context.moveTo(f.x - 15, f.y - 20 - bob);
    context.quadraticCurveTo(f.x, f.y - 34 - bob, f.x + 15, f.y - 20 - bob);
    context.closePath();
    context.fill();
    context.fillRect(f.x - 17, f.y - 22 - bob, 34, 3);

    // Fireflies drift over the evening field.
    for (const fly of state.fireflies) {
      const alpha = 0.35 + 0.35 * Math.sin(state.elapsed * fly.speed + fly.phase);
      if (alpha <= 0.05) continue;
      const fx = fly.x + Math.sin(state.elapsed * 0.25 + fly.phase) * 10;
      const fy = fly.y + Math.cos(state.elapsed * 0.3 + fly.phase) * 6;
      context.fillStyle = `rgba(255, 240, 150, ${alpha.toFixed(2)})`;
      context.beginPath();
      context.arc(fx, fy, 2.5, 0, Math.PI * 2);
      context.fill();
    }

    // Rain in the rainy season.
    if (state.season === 3) {
      context.strokeStyle = 'rgba(200, 220, 255, 0.4)';
      context.lineWidth = 1.5;
      context.beginPath();
      for (const drop of state.rain) {
        const dy = (drop.y + state.elapsed * drop.speed) % FIELD.height;
        context.moveTo(drop.x, dy);
        context.lineTo(drop.x - 4, dy + 12);
      }
      context.stroke();
    }
  }

  function drawHud(state, best) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 56);
    context.textBaseline = 'top';
    text(coinsLabel(state.coins), 20, 14, 26, PALETTE.gold, 'left');
    const season = SEASONS[state.season];
    const seasonText = `Hari ${Math.min(state.day, DAYS_TOTAL)}/${DAYS_TOTAL} · Musim ${season.name}${season.bonus > 1 ? ' ×1.5' : ''}`;
    text(seasonText, FIELD.width / 2, 14, 24, PALETTE.text, 'center');
    text(harvestLabel(state.harvests), FIELD.width - 170, 14, 24, PALETTE.text, 'right');
    text(bestLabel(best), FIELD.width - 20, 14, 24, PALETTE.muted, 'right');
    // Day progress bar under the HUD.
    const progress = state.dayTime / DAY_LENGTH;
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(20, 62, FIELD.width - 40, 5);
    context.fillStyle = PALETTE.gold;
    context.fillRect(20, 62, (FIELD.width - 40) * progress, 5);
  }

  /** Compact seed icon for the side panel: a small ripe plant in a 44x44 box. */
  function drawSeedIcon(x, y, crop) {
    const c = CROPS[crop];
    const cx = x + 22;
    const base = y + 40;
    if (crop === 0) {
      context.strokeStyle = '#d9a441';
      context.lineWidth = 3;
      context.lineCap = 'round';
      for (const off of [-10, 0, 10]) {
        context.beginPath();
        context.moveTo(cx + off, base);
        context.quadraticCurveTo(cx + off + 2, base - 14, cx + off + 4, base - 22);
        context.stroke();
      }
      context.fillStyle = c.ripe;
      for (const off of [-6, 6]) {
        context.beginPath();
        context.ellipse(cx + off, base - 25, 4, 6, 0.3, 0, Math.PI * 2);
        context.fill();
      }
    } else if (crop === 1) {
      context.strokeStyle = c.leaf;
      context.lineWidth = 3;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx, base);
      context.lineTo(cx, base - 26);
      context.stroke();
      context.fillStyle = c.ripe;
      roundRect(cx - 9, base - 18, 7, 13, 3);
      context.fill();
      roundRect(cx + 2, base - 20, 7, 13, 3);
      context.fill();
    } else {
      context.fillStyle = c.leaf;
      context.beginPath();
      context.ellipse(cx - 9, base - 8, 11, 5, -0.4, 0, Math.PI * 2);
      context.ellipse(cx + 9, base - 8, 11, 5, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.ripe;
      context.beginPath();
      context.arc(cx - 7, base - 5, 8, 0, Math.PI * 2);
      context.arc(cx + 9, base - 4, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawSidePanel(state) {
    const x = 648;
    const y = 84;
    const w = 264;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, 420, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'top';
    text('BENIH  (tekan 1 / 2 / 3)', x + 16, y + 14, 19, PALETTE.gold, 'left');
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const cy = y + 48 + i * 84;
      const selected = state.selectedSeed === i;
      context.fillStyle = selected ? 'rgba(255, 210, 62, 0.22)' : 'rgba(255,255,255,0.06)';
      roundRect(x + 12, cy, w - 24, 72, 10);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 2.5;
        context.stroke();
      }
      // Mini plant icon.
      drawSeedIcon(x + 22, cy + 14, i);
      text(crop.name, x + 76, cy + 8, 20, PALETTE.text, 'left');
      text(`Benih ${crop.seed} · Jual ${crop.sell}`, x + 76, cy + 34, 15, PALETTE.muted, 'left');
      text(`Matang ${crop.need} hari`, x + 76, cy + 53, 14, PALETTE.muted, 'left');
      text(`[${i + 1}]`, x + w - 24, cy + 10, 17, selected ? PALETTE.gold : PALETTE.muted, 'right');
    }
    const py = y + 48 + 3 * 84 + 6;
    text('PASAR', x + 16, py, 19, PALETTE.gold, 'left');
    const bonus = SEASONS[state.season].bonus > 1;
    text(bonus ? 'Musim Gugur: harga jual ×1.5!' : 'Musim Gugur: jual ×1.5', x + 16, py + 28, 16, bonus ? PALETTE.gold : PALETTE.muted, 'left');
    text('Siram tiap hari = cepat matang.', x + 16, py + 54, 14, PALETTE.muted, 'left');
    text('Matang 2 hari tak dipanen → layu.', x + 16, py + 76, 14, PALETTE.muted, 'left');
  }

  function drawBottomBar(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, FIELD.height - 52, FIELD.width, 52);
    context.textBaseline = 'middle';
    const tool = state.selectedSeed >= 0 ? CROPS[state.selectedSeed].name : '';
    text(`WASD / panah: gerak   ·   Spasi: bajak / tanam ${tool} / siram / panen   ·   Klik petak: jalan + pakai alat   ·   P: jeda   ·   M: ${muted ? 'nyalakan suara' : 'bisukan'}`, FIELD.width / 2, FIELD.height - 26, 16, PALETTE.muted, 'center');
    if (state.messageTime > 0 && state.message) {
      context.fillStyle = 'rgba(43, 29, 22, 0.92)';
      roundRect(FIELD.width / 2 - 220, 92, 440, 40, 10);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      context.stroke();
      text(state.message, FIELD.width / 2, 112, 18, PALETTE.gold, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.coin, 'center');
  }

  const TITLE_LINES = [
    'Sawah terasering di jam emas.',
    'Bajak, tanam, siram, panen — kumpulkan koin',
    'sebanyak-banyaknya dalam 20 hari, 4 musim.',
    'Panen di Musim Gugur dibayar ×1.5.',
    '',
  ];
  const PAUSED_LINES = ['Istirahat sejenak di pematang.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: sky, field, side panel and HUD, then a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawField(state);
    drawSidePanel(state);
    drawHud(state, best);
    drawBottomBar(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('Golden Paddy', TITLE_LINES, 'Tekan Spasi atau klik untuk mulai');
      return;
    }
    if (screen === SCREEN_PAUSED) drawPanel('Jeda', PAUSED_LINES, 'Tekan P untuk lanjut');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = scoreLabel(state.score);
      OVER_LINES[1] = `${finalCoinsLabel(state.coins)}  ·  ${harvestLabel(state.harvests)}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('Musim Panen Selesai!', OVER_LINES, 'Tekan Spasi atau klik untuk main lagi');
    }
  }

  /** Convert CSS pixels in the canvas to playfield coordinates, or null outside it. */
  function toField(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    const x = (cssX * ratio - view.x) / view.scale;
    const y = (cssY * ratio - view.y) / view.scale;
    if (x < 0 || x > FIELD.width || y < 0 || y > FIELD.height) return null;
    return { x, y };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
