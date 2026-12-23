// src/entities/player.js
// The rig: sled and dog on their baked run loop, steered vertically by a
// spring toward the input target. Owns the motion tilt, the idle bob and
// the soft shadow on the snow below. On a drone hit the sprite tumbles
// (frame frozen, tipping forward) and at the landing frame cuts to the
// crash still: the tipped sled with everyone laughing in the snow.

import { CONFIG } from '../config.js';
import * as Assets from '../assets.js';

const C = CONFIG.player;

export function Player() {
  let y = C.startY;
  let vy = 0;
  let targetY = C.startY;
  let dropTimer = 0;
  let tumbling = false;
  let tumbleT = 0;
  let tumbleFromY = C.startY;
  let frozenT = 0; // run-strip time frozen at the hit, so the dog stops mid-stride
  let crashed = false;
  let crashY = 0;  // the line the tumble landed on; the crash still sits there

  return {
    get y() { return y; },
    get vy() { return vy; },
    get targetY() { return targetY; },
    get tumbling() { return tumbling; },
    get crashed() { return crashed; },
    // Fall progress 0..1; at 1 the scene cuts to the crash still.
    get tumbleK() { return Math.min(1, tumbleT / C.tumble.fallTime); },

    steerTo(yy) { targetY = Math.min(C.yMax, Math.max(C.yMin, yy)); },
    steerBy(dy) { targetY = Math.min(C.yMax, Math.max(C.yMin, targetY + dy)); },
    drop() { dropTimer = 0.3; },

    tumble(t) {
      tumbling = true;
      tumbleT = 0;
      tumbleFromY = y;
      frozenT = t;
      vy = 0;
    },

    // Called at the landing frame: freeze everything and switch the draw to
    // the crash still, anchored where the tumble ended so nothing jumps.
    crash() {
      crashed = true;
      tumbling = false;
      crashY = y;
    },

    reset() {
      y = C.startY; vy = 0; targetY = C.startY; dropTimer = 0;
      tumbling = false; tumbleT = 0; tumbleFromY = C.startY;
      crashed = false; crashY = 0;
    },

    update(dt) {
      dropTimer = Math.max(0, dropTimer - dt);
      if (crashed) return; // the still never moves; only snow and camera may
      if (tumbling) {
        // Ease-in fall from the flight band to just above the ground line.
        tumbleT += dt;
        const k = Math.min(1, tumbleT / C.tumble.fallTime);
        y = tumbleFromY + (C.tumble.landY - tumbleFromY) * k * k;
        return;
      }
      // Spring: desired velocity is clamped by maxClimb, velocity changes by
      // accel, and the position by the flight band, so the sled can never
      // leave bounds no matter how wild the input.
      const want = Math.max(-C.maxClimb, Math.min(C.maxClimb, (targetY - y) * C.lerp * 60));
      const dv = Math.max(-C.accel * dt, Math.min(C.accel * dt, want - vy));
      vy += dv;
      y += vy * dt;
      if (y < C.yMin) { y = C.yMin; vy = Math.max(0, vy); }
      if (y > C.yMax) { y = C.yMax; vy = Math.min(0, vy); }
    },

    draw(ctx, t) {
      // The crash still: tipped sled, the crew flat in the snow. Pivot at the
      // group's bottom centre, on the same line the tumble landed on — a
      // centred draw or a fresh y would make the characters jump at the cut.
      if (crashed) {
        const sh = CONFIG.shadow;
        ctx.save();
        ctx.globalAlpha = 0.26;
        ctx.fillStyle = '#2A3A4A';
        ctx.beginPath();
        ctx.ellipse(C.x + C.tumble.slide + sh.xOff, sh.y, sh.rx * 2.2, sh.ry * 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        Assets.draw(ctx, 'cast.sled_dog_crash', 0, C.x + C.tumble.slide, crashY, C.scale);
        return;
      }

      const bob = tumbling ? 0 : Math.sin(t * 2.1) * 6;
      const k = this.tumbleK;
      const tilt = tumbling
        ? (1 - Math.pow(1 - k, 2)) * C.tumble.rotMax // ease-out tip forward
        : Math.max(-1, Math.min(1, vy / C.maxClimb)) * C.tiltMaxDeg * Math.PI / 180
          + Math.sin(t * 1.7) * 2 * Math.PI / 180;
      const slide = tumbling ? (1 - Math.pow(1 - k, 3)) * C.tumble.slide : 0;

      // Soft elliptical shadow on the snow: smaller and fainter with height,
      // growing back as the tumble brings the rig down.
      const alt = (C.yMax - y) / (C.yMax - C.yMin); // 1 high, 0 low
      const sh = CONFIG.shadow;
      const scale = 1.12 - 0.42 * alt;
      ctx.save();
      ctx.globalAlpha = 0.26 - 0.14 * alt;
      ctx.fillStyle = '#2A3A4A';
      ctx.beginPath();
      ctx.ellipse(C.x + slide + sh.xOff, sh.y, sh.rx * scale, sh.ry * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // One sprite, pivot-anchored at the runners; the drop strip shares the
      // same 5-frame cycle, so the same t keeps the dog's phase. The tumble
      // freezes the frame at the hit and rotates the whole rig.
      const key = dropTimer > 0 && !tumbling ? 'cast.sled_dog_run_drop' : 'cast.sled_dog_run';
      Assets.draw(ctx, key, tumbling ? frozenT : t, C.x + slide, y + bob, C.scale, { rot: tilt });
    },
  };
}
