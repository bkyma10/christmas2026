// src/entities/house.js
// The gameplay house stream: env3 houses scroll in from the right, 700-900px
// apart, one shared scale. Each carries its manifest dropZone (the chimney
// band, in cell px) converted to screen space every frame, plus a lazily
// sampled roofline so a present that lands on the roof but misses the
// chimney can vanish silently instead of falling through the art.

import { CONFIG } from '../config.js';
import * as Assets from '../assets.js';
import { BASE_DROP } from '../scenes/world.js';

const W = CONFIG.world;
const KEYS = ['env3.env3_house_cottage', 'env3.env3_house_small', 'env3.env3_house_two'];

const rand = (a, b) => a + Math.random() * (b - a);

// Per-key roofline: ROOF_SAMPLES columns across the cell, each holding the
// first row whose alpha is visible, or fh where the column is empty sky.
const ROOF_SAMPLES = 26;
const roofCache = new Map();
function roofline(key) {
  if (roofCache.has(key)) return roofCache.get(key);
  let tops = null;
  const def = Assets.sprite(key);
  if (def) {
    try {
      const c = document.createElement('canvas');
      c.width = def.fw; c.height = def.fh;
      const cctx = c.getContext('2d', { willReadFrequently: true });
      cctx.drawImage(def.img, 0, 0);
      const data = cctx.getImageData(0, 0, def.fw, def.fh).data;
      tops = new Float32Array(ROOF_SAMPLES);
      for (let i = 0; i < ROOF_SAMPLES; i++) {
        const cx = Math.floor((i + 0.5) * def.fw / ROOF_SAMPLES);
        let top = def.fh;
        for (let y = 0; y < def.fh; y++) {
          if (data[(y * def.fw + cx) * 4 + 3] > 16) { top = y; break; }
        }
        tops[i] = top;
      }
    } catch (e) { tops = null; } // tainted canvas: roof misses fall to the ground line
  }
  roofCache.set(key, tops);
  return tops;
}

export function Houses() {
  let list = [];
  let acc = 0;
  let next = rand(W.houseSpacingMin, W.houseSpacingMax);

  function spawn(x) {
    const key = KEYS[Math.floor(Math.random() * KEYS.length)];
    const def = Assets.sprite(key);
    if (!def || !def.dropZone) return;
    const s = W.houseScale;
    list.push({
      key, x, s,
      fw: def.fw, fh: def.fh, dz: def.dropZone,
      pivotY: W.groundY + (BASE_DROP[key] || 0) * s,
      zone: { left: 0, right: 0, top: 0 },
      _tlX: 0, _tlY: 0,
      // A lift carries the house up and fades it out: started either by the
      // UFO's beam ('beam', eases in-out) or by its own balloons ('up',
      // accelerates like a lift-off). null liftT = grounded.
      liftT: null,
      liftK: 0,      // 0..1 progress
      liftDur: 1,    // s, fitted by whoever started the lift
      liftRise: 0,   // px total rise
      liftMode: 'beam',
      _liftY: 0,     // eased rise so far, applied in layout
      _beamTarget: false,  // a UFO has claimed this house for its beam
      _balloons: false,    // a balloon bunch is attached
      _balloonRolled: false, // the balloon chance is rolled once per house
    });
  }

  function layout(h) {
    const k = h.liftK;
    const e = h.liftMode === 'up' ? k * k
      : (k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) * (-2 * k + 2)) / 2);
    h._liftY = e * h.liftRise;
    h._tlX = h.x - 0.5 * h.fw * h.s;                 // pivot.x is 0.5 for all three
    h._tlY = h.pivotY - h._liftY - 0.85 * h.fh * h.s;   // pivot.y is 0.85
    const dz = h.dz;
    h.zone.left = h._tlX + dz[0] * h.s;
    h.zone.right = h._tlX + (dz[0] + dz[2]) * h.s;
    h.zone.top = h._tlY + dz[1] * h.s;
    if (h.liftK > 0) { // lifting away: no longer a drop target this pass
      h.zone.left = 1e9;
      h.zone.right = -1e9;
    }
  }

  return {
    get list() { return list; },

    update(ds, v, dt = 0) {
      acc += ds;
      if (acc >= next) {
        acc = 0;
        next = rand(W.houseSpacingMin, W.houseSpacingMax);
        spawn(v.dx0 + v.dw + 320);
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const h = list[i];
        h.x -= ds;
        if (h.liftT !== null) {
          h.liftT += dt;
          h.liftK = Math.min(1, h.liftT / h.liftDur);
        }
        layout(h);
        if (h.x < v.dx0 - 400) list.splice(i, 1);
      }
    },

    // Screen y of the painted roof surface at screen x, or null when the
    // column is empty (present falls past the house) or unsampled.
    roofYAt(h, sx) {
      if (h.liftK >= 1) return null; // lifted away: nothing left to catch on
      const tops = roofline(h.key);
      if (!tops) return null;
      const fx = (sx - h._tlX) / h.s / h.fw * ROOF_SAMPLES - 0.5;
      if (fx < 0 || fx >= ROOF_SAMPLES - 1) return null;
      const i = Math.floor(fx);
      const top = tops[i] + (tops[i + 1] - tops[i]) * (fx - i);
      if (top >= h.fh) return null;
      return h._tlY + top * h.s;
    },

    draw(ctx) {
      for (const h of list) {
        if (h.liftK > 0) {
          // Lifting: the house rises and fades. A balloon lift hangs on
          // longer (fade trails the slow start), a beam fades as it rises.
          const k = h.liftK;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - (h.liftMode === 'up' ? k * k : k));
          Assets.draw(ctx, h.key, 0, h.x, h.pivotY - h._liftY, h.s);
          ctx.restore();
        } else {
          Assets.draw(ctx, h.key, 0, h.x, h.pivotY, h.s);
        }
      }
    },

    // Fill the starting view so the first chimneys are already on screen.
    reset(v) {
      list = [];
      acc = 0;
      next = rand(W.houseSpacingMin, W.houseSpacingMax);
      for (let x = v.dx0 + v.dw * 0.62; x < v.dx0 + v.dw + 500; x += rand(W.houseSpacingMin, W.houseSpacingMax)) {
        spawn(x);
      }
      for (const h of list) layout(h);
    },
  };
}