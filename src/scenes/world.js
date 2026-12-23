// src/scenes/world.js
// The village backdrop shared by the title and game scenes: code sky gradient,
// parallax hills / village / back tree line / tree-and-clutter ground row /
// front trees / snowbank, and the baked-look cream fog wash. The gameplay
// houses used to sit in the ground row; they now live in entities/house.js so
// their dropZones can be tested. Pines and shrub come from the env set,
// wildlife and ground clutter from env4 (the sets in play per
// brief/03-assets-readme.md). Every layer tiles across the visible design
// rect (opts.view), which can exceed the 1920x1080 core on wider or taller
// windows, so the world never runs out.

import { CONFIG } from '../config.js';
import * as Assets from '../assets.js';

const P = CONFIG.palette;
const W = CONFIG.design.w;
const H = CONFIG.design.h;
const ROW_SCALE = CONFIG.world.treeScale;

// The scrolling ground row: pines, birches, deer and clutter. Deer never sit
// wider than ~110px (brief/03-assets-readme.md). gap is clear space after the
// item, in design px.
const ROW = [
  { key: 'env.env_pine_med', gap: 50 },
  { key: 'env4.env_birches', gap: 50 },
  { key: 'env4.env_deer', gap: 90, scale: 0.42 },
  { key: 'env.env_pine_tall', gap: 50 },
  { key: 'env4.env_doe_fawn', gap: 80, scale: 0.42 },
  { key: 'env.env_pine_med', gap: 50 },
  { key: 'env4.env_log', gap: 90 },
  { key: 'env.env_pine_med', gap: 50 },
  { key: 'env4.env_rocks', gap: 60 },
  { key: 'env.env_shrub', gap: 70 },
  { key: 'env.env_pine_tall', gap: 60 },
  { key: 'env4.env_birches', gap: 70 },
];

// The tree line behind the houses: smaller and a touch higher, so it reads
// as further away.
const BACK_ROW = [
  { key: 'env.env_pine_tall', gap: 40 },
  { key: 'env4.env_birches', gap: 50 },
  { key: 'env.env_pine_med', gap: 40 },
  { key: 'env.env_pine_tall', gap: 60 },
  { key: 'env.env_shrub', gap: 50 },
  { key: 'env.env_pine_med', gap: 45 },
  { key: 'env4.env_birches', gap: 55 },
  { key: 'env.env_pine_tall', gap: 60 },
];

// Sparse trees in front of the village, anchored below the frame so only
// their tops break into view; they sweep past faster than the houses. The
// negative start offset keeps the title screen's central band clear.
const FRONT_ROW = [
  { key: 'env.env_pine_tall', gap: 1300, scale: 0.9 },
  { key: 'env4.env_birches', gap: 1400, scale: 0.9 },
  { key: 'env.env_shrub', gap: 1200, scale: 0.9 },
];

// Measured from each sprite's alpha bounds (scripts or PIL): how far the
// painted base extends below the cell's pivot line, in cell px. The rows
// anchor every item by its visible base instead of its pivot, so houses,
// pines, deer and clutter share one ground line instead of each sitting at
// the height its padding happened to give it. Exported for entities/house.js,
// which grounds the gameplay houses the same way.
export const BASE_DROP = {
  'env3.env3_house_cottage': 12,
  'env3.env3_house_small': -49,
  'env3.env3_house_two': -62,
  'env.env_pine_tall': -38,
  'env.env_pine_med': -41,
  'env.env_shrub': -22,
  'env4.env_birches': -3,
  'env4.env_deer': -26,
  'env4.env_doe_fawn': -24,
  'env4.env_log': -4,
  'env4.env_rocks': -14,
};
let rows = null;
function buildRow(list, scale, startCursor = 0) {
  const items = [];
  let cursor = startCursor;
  for (const item of list) {
    const def = Assets.sprite(item.key);
    const s = item.scale || scale;
    const w = (def ? def.fw : 300) * s;
    items.push({ key: item.key, cx: cursor + w / 2, scale: s, dy: (BASE_DROP[item.key] || 0) * s });
    cursor += w + item.gap;
  }
  return { items, period: cursor };
}
function ensureRows() {
  if (rows) return;
  rows = {
    back: buildRow(BACK_ROW, 0.38),
    main: buildRow(ROW, ROW_SCALE),
    front: buildRow(FRONT_ROW, 0.9, -420),
  };
}

function drawRow(ctx, row, parallax, scroll, anchorY, v) {
  const off = ((scroll * parallax) % row.period + row.period) % row.period;
  const k0 = Math.floor((v.dx0 - 400 + off) / row.period) - 1;
  const k1 = Math.ceil((v.dx0 + v.dw + 400 + off) / row.period);
  for (let k = k0; k <= k1; k++) {
    for (const item of row.items) {
      const x = item.cx + k * row.period - off;
      if (x > v.dx0 - 400 && x < v.dx0 + v.dw + 400) {
        Assets.draw(ctx, item.key, 0, x, anchorY + item.dy, item.scale);
      }
    }
  }
}

function tileLayer(ctx, key, parallax, scroll, anchorY, step, scale, v) {
  const s = scroll * parallax;
  const off = ((s % step) + step) % step;
  for (let x = v.dx0 - off - step; x < v.dx0 + v.dw + step; x += step) {
    Assets.draw(ctx, key, 0, x + step / 2, anchorY, scale);
  }
}

export function drawBackdrop(ctx, scroll, t, opts = {}) {
  ensureRows();
  const v = opts.view || { dx0: 0, dy0: 0, dw: W, dh: H };

  // Sky: code gradient, pale blue to warm cream at the horizon; the stops
  // clamp past the core, so taller windows just get more sky and snow.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(0.35, P.skyMid);
  sky.addColorStop(0.7, P.skyLow);
  sky.addColorStop(1, P.creamWash);
  ctx.fillStyle = sky;
  ctx.fillRect(v.dx0, v.dy0, v.dw, v.dh);

  // Clouds: slow drift, wrapped across the visible width.
  const cloudW = 700 * 0.5;
  const drift = t * 8 + scroll * CONFIG.world.parallax.clouds;
  const span = v.dw + cloudW * 2;
  const clouds = [[240, 130, 1], [980, 210, 0.7], [1560, 90, 0.85]];
  for (const [baseX, y, sc] of clouds) {
    const x = v.dx0 - cloudW + (((baseX + drift) % span) + span) % span;
    Assets.draw(ctx, 'background.cloud', 0, x, y, 0.5 * sc);
  }

  const par = CONFIG.world.parallax;
  // hills_far's ridge art is 759px of content inside a 1600px cell; step by
  // the content width (with a small overlap) so the peaks form one range.
  tileLayer(ctx, 'background.hills_far', par.hills, scroll, 860, 620, 0.85, v);
  tileLayer(ctx, 'background.village_far_tiled', par.village, scroll, 890, 1600 * 0.5, 0.5, v);

  // Tree line behind the village, then the ground row, then the sparse front
  // trees: three depths of vegetation. The back line stands a little higher
  // on the ground line so it reads as further away.
  drawRow(ctx, rows.back, par.backTrees, scroll, CONFIG.world.groundY - 35, v);
  drawRow(ctx, rows.main, par.houses, scroll, CONFIG.world.groundY, v);
  drawRow(ctx, rows.front, par.frontTrees, scroll, H + 60, v);

  // Foreground snowbank sells the speed. Its painted content is 1144px of
  // the 1200px cell; step a little under that so tiles overlap, never gap.
  tileLayer(ctx, 'props.snowbank', par.snowbank, scroll, H + 10, 560, 0.5, v);

  // Cream fog wash, heavier low, keeps UI off the tree texture.
  if (opts.fog) {
    const fog = ctx.createLinearGradient(0, 700, 0, 1060);
    fog.addColorStop(0, 'rgba(253,250,244,0)');
    fog.addColorStop(1, 'rgba(253,250,244,0.96)');
    ctx.fillStyle = fog;
    ctx.fillRect(v.dx0, 700, v.dw, v.dy0 + v.dh - 700);
  }
}
