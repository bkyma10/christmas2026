// src/entities/star.js
// The immunity star: spawns every 16-24s off the right edge, in the upper or
// lower third of the flight band so reaching it is a detour, and never within
// 2s of an obstacle spawn. It scrolls left at world speed, spins by mirroring
// its scaleX, and on pickup grants 5s of immunity (a second pickup refreshes,
// never stacks).

import { CONFIG } from '../config.js';
import * as Assets from '../assets.js';
import { goldGlowSprite } from '../fx/effects.js';

const S = CONFIG.star;
const P = CONFIG.player;

const rand = (a, b) => a + Math.random() * (b - a);

export function Star() {
  let star = null; // { x, y, bobT }
  let timer = rand(S.intervalMin, S.intervalMax);
  let immunityLeft = 0;

  function spawn(v) {
    const band = P.yMax - P.yMin;
    const third = band / 3;
    const y = Math.random() < 0.5
      ? P.yMin + rand(0, third)
      : P.yMax - rand(0, third);
    star = { x: v.dx0 + v.dw + 100, y, bobT: 0 };
  }

  return {
    get star() { return star; },
    get immunityLeft() { return immunityLeft; },
    get immune() { return immunityLeft > 0; },
    get nextIn() { return timer; },

    // Returns the pickup position once, when the rig touches the star.
    // `spawner` is the obstacle spawner, for the never-within-2s-of-a-spawn rule.
    update(dt, ds, v, rigX, rigY, spawner) {
      immunityLeft = Math.max(0, immunityLeft - dt);
      if (star) {
        star.x -= ds;
        star.bobT += dt;
        if (star.x < v.dx0 - 100) star = null;
        else if (Math.hypot(star.x - rigX, star.y - rigY) < S.pickupR) {
          immunityLeft = S.immunity; // refresh, never stack
          const pos = { x: star.x, y: star.y };
          star = null;
          timer = rand(S.intervalMin, S.intervalMax);
          return pos;
        }
      } else {
        timer -= dt;
        if (timer <= 0) {
          // Never within 2s of an obstacle spawn (brief §4): hold and recheck.
          if (spawner && spawner.sinceSpawn < S.droneSpawnGap) timer = 0.4;
          else spawn(v);
        }
      }
      return null;
    },

    draw(ctx, t) {
      if (!star) return;
      const y = star.y + Math.sin(star.bobT * 2) * S.bob;
      const r = S.glowR;
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.2 * Math.sin(t * 3);
      ctx.drawImage(goldGlowSprite(), star.x - r, y - r, r * 2, r * 2);
      ctx.restore();
      const scaleX = Math.cos((t / S.spinPeriod) * Math.PI * 2);
      Assets.draw(ctx, 'pickups.star', t, star.x, y, S.scale, { scaleX });
    },

    reset() {
      star = null;
      immunityLeft = 0;
      timer = rand(S.intervalMin, S.intervalMax);
    },
  };
}
