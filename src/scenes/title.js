// src/scenes/title.js
// UI v3 title screen: title, italic line, the rig, Start, all centred.
// How it works and sound live top right; the rules open as an overlay.

import { CONFIG } from '../config.js';
import { CONTENT } from '../content.js';
import * as Assets from '../assets.js';
import * as Icons from '../ui/icons.js';
import * as Audio from '../systems/audio.js';
import * as kit from '../ui/kit.js';
import { drawBackdrop } from './world.js';
import { Snow } from '../fx/snow.js';

const T = CONFIG.title;
const P = CONFIG.palette;
const W = CONFIG.design.w;
const H = CONFIG.design.h;

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// The four rule tiles: the first is Avery's drag pictogram (ui/icons.js),
// the other three are sprite-pack art, per assets/icons/README.md.
const TILE_SPRITES = [null, 'pickups.present', 'pickups.star', 'obstacles.drone'];

export function TitleScene(app) {
  let t = 0;
  let pressAnim = 0;
  let pressing = null;
  let overlay = false;
  let overlayFade = 0;
  let L = null;
  const snow = Snow();

  function layout() {
    const ctx = app.ctx;
    const right = app.view.dx0 + app.view.dw; // visible right edge
    ctx.font = `700 104px ${CONFIG.fonts.display}`;
    const tw = ctx.measureText(CONTENT.title).width || T.textWidth;
    const titleSize = Math.round(104 * Math.min(1.15, T.textWidth / tw));

    const U = CONFIG.ui;
    const iconPx = kit.controlSize(app.view);
    const iconR = iconPx / 2;
    const soundCx = right - T.pill.rightMargin - iconR;
    const cy = app.view.dy0 + T.pill.centerY; // anchored to the visible top edge, not the design top

    // How it works: words on desktop, the help icon where there is no room
    // for them (assets/icons/README.md).
    let pill = null;
    let help = null;
    if (app.view.w < U.mobileCssWidth) {
      const helpPx = kit.controlSize(app.view, U.helpSize);
      const helpCx = soundCx - iconR - T.iconGap - helpPx / 2;
      help = { cx: helpCx, cy, px: helpPx, x: helpCx - helpPx / 2, y: cy - helpPx / 2, w: helpPx, h: helpPx };
    } else {
      const pillW = kit.pillWidth(ctx, CONTENT.howTo.title, 23, 'help');
      pill = { x: soundCx - iconR - T.iconGap - pillW, y: cy - T.pill.h / 2, w: pillW, h: T.pill.h };
    }

    const closePx = kit.controlSize(app.view);
    const closeCx = (W + 1152) / 2 - 58; // same centre the close button always had
    const closeCy = (H - 720) / 2 + 54;

    L = {
      titleSize,
      iconPx,
      sound: { x: soundCx - iconR, y: cy - iconR, w: iconPx, h: iconPx, cx: soundCx, cy },
      pill,
      help,
      start: { x: T.button.cx - T.button.w / 2, y: T.button.cy - T.button.h / 2, w: T.button.w, h: T.button.h },
      card: { x: (W - 1152) / 2, y: (H - 720) / 2, w: 1152, h: 720 },
      close: { x: closeCx - closePx / 2, y: closeCy - closePx / 2, w: closePx, h: closePx, cx: closeCx, cy: closeCy },
      closePx,
      overlayStart: { x: W / 2 - 162, y: (H + 720) / 2 - 126, w: 324, h: 80 },
      tiles: [
        { x: (W - 1152) / 2 + 63, y: (H - 720) / 2 + 153, w: 504, h: 198 },
        { x: (W + 1152) / 2 - 567, y: (H - 720) / 2 + 153, w: 504, h: 198 },
        { x: (W - 1152) / 2 + 63, y: (H - 720) / 2 + 387, w: 504, h: 198 },
        { x: (W + 1152) / 2 - 567, y: (H - 720) / 2 + 387, w: 504, h: 198 },
      ],
    };
  }

  return {
    enter() {
      t = 0;
      if (!L) layout();
      // Coming back from a run: lift the crash-scene hush, unpause the bed.
      Audio.setQuiet(false);
      Audio.setPaused(false);
      // Pre-warm the shared top five so the next results card opens with it.
      app.refreshSharedBoard();
    },
    exit() {},
    onResize() { layout(); },

    update(dt) {
      t += dt;
      pressAnim = pressing === 'start' || pressing === 'overlayStart'
        ? Math.min(1, pressAnim + dt / 0.05)
        : Math.max(0, pressAnim - dt / 0.12);
      overlayFade += ((overlay ? 1 : 0) - overlayFade) * Math.min(1, dt / 0.15);
      snow.update(dt, app.view, 0); // the title world stands still; wind and sway carry the snow
    },

    draw(ctx) {
      drawBackdrop(ctx, 0, t, { fog: true, view: app.view });
      snow.drawFar(ctx);

      // Title and italic line.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.font = `700 ${L.titleSize}px ${CONFIG.fonts.display}`;
      ctx.fillText(CONTENT.title, W / 2, T.textBandY);
      ctx.fillStyle = P.slate;
      ctx.font = `italic 400 34px ${CONFIG.fonts.display}`;
      ctx.fillText(CONTENT.subtitle, W / 2, T.textBandY + 103);

      // The rig: the run strip plays its baked 5-frame loop (the couple is
      // still, only the dog gallops), bobbed and tilted in code.
      const r = T.rig;
      const bobY = Math.sin(t * r.bobSpeed) * r.bobAmp;
      const tilt = Math.sin(t * 1.7) * r.tiltDeg * Math.PI / 180;
      Assets.draw(ctx, 'cast.sled_dog_run', t, r.x, r.y + bobY, r.scale, { rot: tilt });

      // Start.
      kit.feltButton(ctx, T.button.cx, T.button.cy, T.button.w, T.button.h, CONTENT.startButton, pressAnim);

      // Top right: How it works + sound. The icon reports the audio state,
      // so the crossed speaker shows while muted.
      if (L.help) {
        kit.iconButton(ctx, L.help.cx, L.help.cy, 'help', { size: L.help.px, press: pressing === 'help' ? 1 : 0 });
      } else {
        kit.pill(ctx, L.pill.x + L.pill.w, L.sound.cy, CONTENT.howTo.title, 23, 'help');
      }
      kit.iconButton(ctx, L.sound.cx, L.sound.cy, app.getSound() ? 'sound' : 'mute', { size: L.iconPx, press: pressing === 'sound' ? 1 : 0 });

      snow.drawNear(ctx);

      if (overlayFade > 0.01) this.drawOverlay(ctx);
    },

    drawOverlay(ctx) {
      ctx.save();
      ctx.globalAlpha = overlayFade;
      ctx.fillStyle = 'rgba(34,48,63,0.55)';
      ctx.fillRect(app.view.dx0, app.view.dy0, app.view.dw, app.view.dh);

      const rise = (1 - overlayFade) * 24;
      ctx.translate(0, rise);

      const c = L.card;
      kit.paperCard(ctx, c.x, c.y, c.w, c.h, 28);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.font = `700 49px ${CONFIG.fonts.display}`;
      ctx.fillText(CONTENT.howTo.title, W / 2, c.y + 90);

      ctx.font = `400 25px ${CONFIG.fonts.body}`;
      CONTENT.howTo.rules.forEach((rule, i) => {
        const tile = L.tiles[i];
        ctx.save();
        ctx.fillStyle = P.sand;
        kit.roundRectPath(ctx, tile.x, tile.y, tile.w, tile.h, 20);
        ctx.fill();
        kit.stitch(ctx, tile.x, tile.y, tile.w, tile.h, 20, 8, P.copper, 2);
        ctx.restore();

        ctx.save();
        ctx.translate(tile.x + 56, tile.y + tile.h / 2);
        if (i === 0) {
          Icons.draw(ctx, 'drag', P.ink, 0, 0, 50);
        } else {
          // Sprite art centres in the tile whatever its manifest pivot.
          const key = TILE_SPRITES[i];
          const spr = Assets.sprite(key);
          const sc = spr ? 50 / spr.fh : 0.4;
          const ox = spr ? (spr.pivot[0] - 0.5) * spr.fw * sc : 0;
          const oy = spr ? (spr.pivot[1] - 0.5) * spr.fh * sc : 0;
          Assets.draw(ctx, key, 0, ox, oy, sc);
        }
        ctx.restore();

        ctx.fillStyle = P.ink;
        ctx.textAlign = 'left';
        const lines = wrapText(ctx, rule, tile.w - 140);
        lines.forEach((line, li) => {
          ctx.fillText(line, tile.x + 112, tile.y + tile.h / 2 + (li - (lines.length - 1) / 2) * 32);
        });
        ctx.textAlign = 'center';
      });

      kit.feltButton(ctx, W / 2, L.overlayStart.y + L.overlayStart.h / 2, L.overlayStart.w, L.overlayStart.h, CONTENT.startButton, pressing === 'overlayStart' ? pressAnim : 0, 27);

      kit.iconButton(ctx, L.close.cx, L.close.cy, 'close', { size: L.closePx, press: pressing === 'close' ? 1 : 0 });

      ctx.restore();
    },

    onPointerDown(p) {
      if (overlay) {
        if (kit.pointIn(L.close, p)) pressing = 'close';
        else if (kit.pointIn(L.overlayStart, p)) pressing = 'overlayStart';
        return;
      }
      if (kit.pointIn(L.start, p)) pressing = 'start';
      else if (L.pill && kit.pointIn(L.pill, p)) pressing = 'pill';
      else if (L.help && kit.pointIn(L.help, p)) pressing = 'help';
      else if (kit.pointIn(L.sound, p)) pressing = 'sound';
    },

    onPointerMove() {},

    onPointerUp(p) {
      const what = pressing;
      pressing = null;
      if (!what) {
        if (overlay && !kit.pointIn(L.card, p)) overlay = false;
        return;
      }
      if (what === 'start' && kit.pointIn(L.start, p)) { Audio.startMusic(); app.switchScene('game'); }
      else if (what === 'pill' && L.pill && kit.pointIn(L.pill, p)) overlay = true;
      else if (what === 'help' && L.help && kit.pointIn(L.help, p)) overlay = true;
      else if (what === 'sound' && kit.pointIn(L.sound, p)) app.setSound(!app.getSound());
      else if (what === 'close' && kit.pointIn(L.close, p)) overlay = false;
      else if (what === 'overlayStart' && kit.pointIn(L.overlayStart, p)) { Audio.startMusic(); app.switchScene('game'); }
    },

    onKey(e) {
      if (e.key === 'Escape') { overlay = false; return; }
      if (e.key === 'Enter' || e.key === ' ') {
        if (overlay) overlay = false;
        else { Audio.startMusic(); app.switchScene('game'); }
      }
    },
  };
}
