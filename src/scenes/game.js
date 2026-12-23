// src/scenes/game.js
// The toy, the danger and the ending. Houses stream in carrying their
// manifest dropZones; a tap (or Space) drops a present that falls straight
// down, and crossing a live dropZone's top inside its width is a delivery:
// chimney burst, +1. The star grants 5s of immunity with the gold ring,
// warm glow, draining arc and snow swirling off the rig. Obstacles join on
// the §4 ramp — drone, nemo, duo, eve, carpet, kiki, nimbus, ariel, buzz,
// catbus; one touch ends the run (a star's immunity shoves them aside
// instead). The harmless UFO is scenery: it crosses from the top and from
// 60s beams a house away. A hit starts a half-second tumble, a hard cut to
// the crash still, then the folded results card with the shared top five.
// The HUD stays at two numbers: presents delivered and best.

import { CONFIG } from '../config.js';
import { CONTENT } from '../content.js';
import * as Assets from '../assets.js';
import * as kit from '../ui/kit.js';
import * as Audio from '../systems/audio.js';
import { drawBackdrop } from './world.js';
import { Player } from '../entities/player.js';
import { Presents } from '../entities/present.js';
import { Houses } from '../entities/house.js';
import { Star } from '../entities/star.js';
import { Obstacles, speedAt, phaseLabel } from '../entities/obstacles.js';
import { Snow } from '../fx/snow.js';
import { Effects, goldGlowSprite } from '../fx/effects.js';
import { ResultsCard } from '../ui/results.js';

const P = CONFIG.palette;

// Offscreen canvas for the frosted world under the results card and the
// pause overlay: the world renders here, then comes back blurred.
let blurCanvas = null;

function chip(ctx, x, y, w, h) {
  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = P.paper;
  kit.roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.restore();
  kit.stitch(ctx, x, y, w, h, h / 2, 7, P.copper, 1.5);
}

// The v3 HUD chip: the content group — optional pickup icon, big number,
// small label — centred in the chip both ways.
function chipContent(ctx, x, y, w, h, iconKey, caption, value) {
  const H = CONFIG.hud;
  const cy = y + h / 2;
  ctx.textBaseline = 'middle';

  ctx.font = `700 ${H.valueSize}px ${CONFIG.fonts.display}`;
  const valueW = ctx.measureText(value).width;
  ctx.font = `600 ${H.labelSize}px ${CONFIG.fonts.body}`;
  const labelW = ctx.measureText(caption.toUpperCase()).width;
  const iconW = iconKey ? H.iconPx + H.textGap : 0;
  let tx = x + (w - iconW - valueW - H.labelGap - labelW) / 2;

  if (iconKey) {
    const spr = Assets.sprite(iconKey);
    const scale = H.iconPx / (spr ? spr.fh : 150);
    const pivotY = spr ? spr.pivot[1] : 0.85;
    Assets.draw(ctx, iconKey, 0, tx + H.iconPx / 2, cy + (pivotY - 0.5) * H.iconPx, scale);
    tx += H.iconPx + H.textGap;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = P.ink;
  ctx.font = `700 ${H.valueSize}px ${CONFIG.fonts.display}`;
  ctx.fillText(value, tx, cy + H.valueDy);
  tx += valueW + H.labelGap;
  ctx.fillStyle = P.slateMid;
  ctx.font = `600 ${H.labelSize}px ${CONFIG.fonts.body}`;
  ctx.fillText(caption.toUpperCase(), tx, cy + H.labelDy);
}

export function GameScene(app) {
  let t = 0;
  let clock = 0;
  let scroll = 0;
  let scrollSpeed = speedAt(0);
  let delivered = 0;
  let best = 0;
  let tumbling = false; // the run-ending tumble; nothing spawns or collides after it starts
  let landed = false;   // the rig touched down: puff and cut to the crash still
  let crashT = 0;       // time on the crash still, before the card rises
  let newBest = false;
  let card = null;      // the results card, once it has risen
  let paused = false;   // Esc/P pause: world frozen, pause card up
  const pauseRects = {}; // filled by drawPause, read by onPointerUp
  let pressingCtl = null; // 'sound' | 'pause' while a HUD control is held
  let hudRects = null;    // filled by hudLayout, read by draw and pointer handlers
  // Idle HUD controls sit at 30% opacity until first use; a hover peeks at
  // full. The latch survives a restart inside the same visit.
  const ctl = { sound: { used: false, hover: false }, pause: { used: false, hover: false } };
  const player = Player();
  const presents = Presents();
  const houses = Houses();
  const star = Star();
  const obstacles = Obstacles();
  const effects = Effects();
  const snow = Snow();
  const swirl = []; // immunity snow specks spiralling off the rig
  const keys = { up: false, down: false };
  let pointer = null; // {startY, lastY, moved, offset, type}

  // The reference point near the rig's visual centre: star pickups, the
  // immunity glow and the arc all measure from here.
  function rigRef() {
    return { x: CONFIG.player.x + CONFIG.star.rigRef.x, y: player.y + CONFIG.star.rigRef.y };
  }

  function dropPresent() {
    if (tumbling) return;
    const off = CONFIG.present.releaseOffset;
    // The drop pose's empty hand is on the same strip cycle, so the pose swap
    // and the release happen together.
    if (presents.tryDrop(CONFIG.player.x + off.x, player.y + off.y)) {
      player.drop();
      Audio.sfx.whoosh();
    }
  }

  function collide() {
    const groundY = CONFIG.world.groundY;
    const list = presents.list;
    outer:
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      for (const h of houses.list) {
        const z = h.zone;
        // Delivered: the present's y crossed the top of the zone with its x
        // inside the width (brief/03-assets-readme.md).
        if (p.x >= z.left && p.x <= z.right && p.prevY < z.top && p.y >= z.top) {
          delivered += CONFIG.scoring.perPresent;
          effects.delivery(p.x, z.top);
          Audio.sfx.bell();
          presents.removeAt(i);
          continue outer;
        }
        const roofY = houses.roofYAt(h, p.x);
        if (roofY !== null && p.prevY < roofY && p.y >= roofY) {
          presents.removeAt(i); // rooftop miss is silence
          continue outer;
        }
      }
      if (p.y > groundY) presents.removeAt(i); // ground miss is silence
    }
  }

  // One touch: immunity shoves the obstacle aside with a squash; otherwise
  // the red ring and the run ends, exactly once, in the tumble. Collision is
  // the rig's reference circle against each sprite's own hitbox rect.
  function collideObstacles() {
    if (tumbling) return;
    const ref = rigRef();
    for (const o of obstacles.list) {
      if (CONFIG.difficulty.types[o.type].harmless) continue; // the UFO is scenery
      const r = obstacles.rect(o);
      const nx = Math.max(r.x, Math.min(ref.x, r.x + r.w));
      const ny = Math.max(r.y, Math.min(ref.y, r.y + r.h));
      if (Math.hypot(nx - ref.x, ny - ref.y) < CONFIG.difficulty.hitR) {
        if (star.immune) {
          obstacles.shove(o, ref.y);
        } else {
          effects.ring(r.x + r.w / 2, r.y + r.h / 2, P.red);
          tumbling = true;
          player.tumble(t);
          return;
        }
      }
    }
  }

  // Immunity snow swirl: specks spiralling out and up off the rig while the
  // star burns, draining away when it ends. Visible from across a room.
  function updateSwirl(dt) {
    const S = CONFIG.star.swirl;
    if (star.immune) {
      while (swirl.length < S.count) {
        swirl.push({
          ang: Math.random() * Math.PI * 2,
          r: S.r0 + Math.random() * (S.r1 - S.r0) * 0.5,
          size: S.size[0] + Math.random() * (S.size[1] - S.size[0]),
          spin: S.spin * (0.7 + Math.random() * 0.6),
          grow: S.grow * (0.7 + Math.random() * 0.6),
        });
      }
    }
    for (let i = swirl.length - 1; i >= 0; i--) {
      const p = swirl[i];
      p.ang += p.spin * dt;
      p.r += p.grow * dt;
      if (p.r >= S.r1) {
        if (star.immune) { p.r = S.r0; p.ang = Math.random() * Math.PI * 2; }
        else swirl.splice(i, 1);
      }
    }
  }

  function drawSwirl(ctx) {
    if (!swirl.length) return;
    const S = CONFIG.star.swirl;
    const ref = rigRef();
    ctx.save();
    ctx.fillStyle = P.paper;
    for (const p of swirl) {
      const k = (p.r - S.r0) / (S.r1 - S.r0);
      ctx.globalAlpha = 0.85 * (1 - k);
      ctx.beginPath();
      ctx.arc(ref.x + Math.cos(p.ang) * p.r, ref.y + Math.sin(p.ang) * p.r - k * S.rise, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // The live dropZone under the guide x, if its top is below the release
  // point (a straight-down drop can still reach it).
  function guideTarget() {
    const gx = CONFIG.player.x + CONFIG.present.releaseOffset.x;
    const gy = player.y + CONFIG.present.releaseOffset.y;
    for (const h of houses.list) {
      const z = h.zone;
      if (gx >= z.left && gx <= z.right && z.top > gy) return z;
    }
    return null;
  }

  function drawGuide(ctx) {
    const gx = CONFIG.player.x + CONFIG.present.releaseOffset.x;
    const gy = player.y + CONFIG.present.releaseOffset.y;
    const target = guideTarget();
    const lineY = target ? target.top : CONFIG.world.groundY - 6;
    const G = CONFIG.guide;
    ctx.save();
    ctx.strokeStyle = target ? P.gold : P.paper;
    ctx.globalAlpha = target ? 0.85 : G.alpha;
    ctx.lineWidth = G.width;
    ctx.setLineDash(G.dash);
    ctx.beginPath();
    ctx.moveTo(gx, gy + 20);
    ctx.lineTo(gx, lineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.ellipse(gx, lineY, G.reticleRx, G.reticleRy, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Immunity ring per the UI spec: pale track, gold arc draining clockwise
  // from 12 o'clock, and the "Safe Ns" tag at the top of the ring.
  function drawImmunity(ctx) {
    const ref = rigRef();
    const R = CONFIG.star.arcR;
    const frac = star.immunityLeft / CONFIG.star.immunity;
    ctx.save();
    ctx.strokeStyle = P.paper;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(ref.x, ref.y, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = P.gold;
    ctx.beginPath();
    ctx.arc(ref.x, ref.y, R, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();

    const tag = `${CONTENT.hud.shield} ${Math.ceil(star.immunityLeft)}s`;
    ctx.font = `600 22px ${CONFIG.fonts.body}`;
    const tw = Math.ceil(ctx.measureText(tag).width) + 40;
    const tx = ref.x - tw / 2;
    const ty = ref.y - R - 50;
    ctx.fillStyle = P.paper;
    kit.roundRectPath(ctx, tx, ty, tw, 38, 19);
    ctx.fill();
    kit.stitch(ctx, tx, ty, tw, 38, 19, 5, P.copper, 1.5);
    ctx.fillStyle = P.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, ref.x, ty + 20);
    ctx.restore();
  }

  // The pause card: paper card, heading, the breather line, a felt Resume
  // button, and Restart / Sound pills in a row. Rects kept for hit testing.
  function drawPause(ctx) {
    const w = 648, h = 576;
    const x = 960 - w / 2, y = 252;
    kit.paperCard(ctx, x, y, w, h, 28);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.ink;
    ctx.font = `700 49px ${CONFIG.fonts.display}`;
    ctx.fillText(CONTENT.pause.heading, 960, y + 126);
    ctx.fillStyle = P.slate;
    ctx.font = `400 25px ${CONFIG.fonts.body}`;
    ctx.fillText(CONTENT.pause.line, 960, y + 184);
    ctx.restore();

    kit.feltButton(ctx, 960, y + 316, 324, 80, CONTENT.pause.resume, 0, 29);
    pauseRects.resume = { x: 960 - 162, y: y + 316 - 40, w: 324, h: 80 };

    const soundLabel = app.getSound() ? CONTENT.pause.sound : CONTENT.pause.soundOff;
    const soundIcon = app.getSound() ? 'sound' : 'mute';
    const rw = kit.pillWidth(ctx, CONTENT.pause.restart, 23);
    const sw = kit.pillWidth(ctx, soundLabel, 23, soundIcon);
    const total = rw + 20 + sw;
    pauseRects.restart = kit.pill(ctx, 960 - total / 2 + rw, y + 461, CONTENT.pause.restart, 23);
    pauseRects.sound = kit.pill(ctx, 960 + total / 2, y + 461, soundLabel, 23, soundIcon);
  }

  // Bottom-right icon controls: sound reports the audio state, pause opens
  // the pause card. Sizes honour the 44px on-screen floor at small windows.
  function hudLayout() {
    const v = app.view;
    const px = kit.controlSize(v);
    const r = px / 2;
    const cy = v.dy0 + v.dh - CONFIG.hud.margin - r;
    const pauseCx = v.dx0 + v.dw - CONFIG.hud.margin - r;
    const soundCx = pauseCx - px - CONFIG.hud.ctlGap;
    hudRects = {
      px,
      sound: { x: soundCx - r, y: cy - r, w: px, h: px, cx: soundCx, cy },
      pause: { x: pauseCx - r, y: cy - r, w: px, h: px, cx: pauseCx, cy },
    };
  }

  function ctlAlpha(name) {
    return ctl[name].used || ctl[name].hover ? 1 : CONFIG.ui.idleAlpha;
  }

  function resetRun() {
    if (card) { card.dispose(); card = null; }
    t = 0; clock = 0; scroll = 0;
    scrollSpeed = speedAt(0);
    delivered = 0;
    best = app.getBest();
    tumbling = false;
    landed = false;
    crashT = 0;
    newBest = false;
    paused = false;
    swirl.length = 0;
    player.reset();
    presents.reset();
    houses.reset(app.view);
    star.reset();
    obstacles.reset();
    keys.up = keys.down = false;
    pointer = null;
    Audio.setQuiet(false);
    Audio.setPaused(false);
  }

  return {
    enter() {
      resetRun();
      pressingCtl = null;
      ctl.sound.hover = ctl.pause.hover = false;
      hudLayout();
    },
    exit() {
      if (delivered > best) app.setBest(delivered);
      if (card) { card.dispose(); card = null; }
    },

    update(dt) {
      if (paused) return; // the pause card freezes the run wholesale
      t += dt;
      if (!tumbling) {
        clock += dt;
        scrollSpeed = speedAt(clock); // the §4 ramp: only rises, per phase
        const ds = scrollSpeed * dt;
        scroll += ds;

        if (keys.up && !keys.down) player.steerBy(-CONFIG.player.maxClimb * dt);
        else if (keys.down && !keys.up) player.steerBy(CONFIG.player.maxClimb * dt);

        player.update(dt);
        houses.update(ds, app.view, dt);
        presents.update(dt);
        collide();

        const ref = rigRef();
        obstacles.update(dt, clock, app.view, houses.list, scrollSpeed, ref.x, ref.y);
        collideObstacles();

        const pickup = star.update(dt, ds, app.view, ref.x, ref.y, obstacles);
        if (pickup) { effects.ring(pickup.x, pickup.y, P.gold); Audio.sfx.chime(); }
      } else {
        // The world eases to a stop while the rig tumbles into the snow;
        // obstacles freeze mid-air, the run clock stops, input is dead.
        scrollSpeed = Math.max(0, scrollSpeed - 700 * dt);
        scroll += scrollSpeed * dt;
        player.update(dt);
        houses.update(scrollSpeed * dt, app.view, dt);
        presents.update(dt);
        if (!landed && player.tumbleK >= 1) {
          // The landing frame: the snow puff and the hard cut to the crash
          // still land together, so the swap reads as the impact.
          landed = true;
          crashT = 0;
          player.crash();
          Audio.sfx.thud();
          Audio.setQuiet(true); // the bed stays on under the wreck, just quieter
          effects.puff(CONFIG.player.x + CONFIG.player.tumble.slide + 20, CONFIG.world.groundY - 6);
          if (delivered > best) {
            best = delivered;
            app.setBest(best);
            newBest = delivered > 0;
          }
        }
        if (landed) {
          // Hold on the crash still for a beat, then rise the card over it;
          // the wreck stays put behind the card and through the restart.
          crashT += dt;
          if (!card && crashT >= CONFIG.player.crash.cardDelay) {
            card = ResultsCard(app);
            card.start(delivered, newBest);
          }
          if (card) {
            card.update(dt);
            if (card.wantsRestart) { resetRun(); return; }
          }
        }
      }

      updateSwirl(dt);
      effects.update(dt);
      snow.update(dt, app.view, scrollSpeed);
    },

    draw(ctx) {
      const v = app.view;
      const overlayOn = !!(card || paused);

      // With an overlay up, the world renders offscreen first so it can come
      // back frosted: a blurred copy plus a paper veil (the veil also carries
      // the effect alone on canvases without ctx.filter).
      let target = ctx;
      if (overlayOn) {
        if (!blurCanvas) blurCanvas = document.createElement('canvas');
        if (blurCanvas.width !== ctx.canvas.width || blurCanvas.height !== ctx.canvas.height) {
          blurCanvas.width = ctx.canvas.width;
          blurCanvas.height = ctx.canvas.height;
        }
        target = blurCanvas.getContext('2d');
        target.setTransform(1, 0, 0, 1, 0, 0);
        target.clearRect(0, 0, blurCanvas.width, blurCanvas.height);
        target.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      }

      drawBackdrop(target, scroll, t, { fog: true, view: v });
      snow.drawFar(target);
      houses.draw(target);
      obstacles.draw(target, t);

      // Once the crash still is up, the run props (guide, star, immunity
      // dressing) are gone: the scene is the world, the wreck, the snow.
      if (!landed) {
        drawGuide(target);
        star.draw(target, t);
        if (star.immune) {
          const ref = rigRef();
          const r = CONFIG.star.glowR;
          target.save();
          target.globalAlpha = 0.5 + 0.15 * Math.sin(t * 6);
          target.drawImage(goldGlowSprite(), ref.x - r, ref.y - r, r * 2, r * 2);
          target.restore();
        }
      }
      presents.draw(target, t);
      player.draw(target, t);
      if (!landed) {
        drawSwirl(target);
        if (star.immune) drawImmunity(target);
      }
      effects.draw(target, t);

      snow.drawNear(target);

      if (overlayOn) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (typeof ctx.filter === 'string') {
          ctx.filter = `blur(${Math.round(CONFIG.results.backdropBlur * v.dpr)}px)`;
        }
        ctx.drawImage(blurCanvas, 0, 0);
        ctx.restore();

        ctx.fillStyle = `rgba(253, 248, 240, ${CONFIG.results.backdropVeil})`;
        ctx.fillRect(v.dx0, v.dy0, v.dw, v.dh);

        if (card) card.draw(ctx, t);
        else drawPause(ctx);
      } else {
        const H = CONFIG.hud;
        chip(ctx, v.dx0 + H.margin, v.dy0 + H.margin, H.presentsW, H.chipH);
        chipContent(ctx, v.dx0 + H.margin, v.dy0 + H.margin, H.presentsW, H.chipH, 'pickups.present', CONTENT.hud.presents, String(delivered));
        chip(ctx, v.dx0 + v.dw - H.margin - H.bestW, v.dy0 + H.margin, H.bestW, H.chipH);
        chipContent(ctx, v.dx0 + v.dw - H.margin - H.bestW, v.dy0 + H.margin, H.bestW, H.chipH, null, CONTENT.hud.best, String(Math.max(best, delivered)));

        hudLayout();
        kit.iconButton(ctx, hudRects.sound.cx, hudRects.sound.cy, app.getSound() ? 'sound' : 'mute',
          { size: hudRects.px, press: pressingCtl === 'sound' ? 1 : 0, alpha: ctlAlpha('sound') });
        kit.iconButton(ctx, hudRects.pause.cx, hudRects.pause.cy, 'pause',
          { size: hudRects.px, press: pressingCtl === 'pause' ? 1 : 0, alpha: ctlAlpha('pause') });
      }

      snow.drawFront(ctx);
    },

    onPointerDown(p) {
      if (paused) return;
      if (card) { card.pointerDown(p); return; }
      if (hudRects && kit.pointIn(hudRects.sound, p)) { pressingCtl = 'sound'; return; }
      if (hudRects && kit.pointIn(hudRects.pause, p)) { pressingCtl = 'pause'; return; }
      pointer = { startY: p.y, lastY: p.y, moved: false, offset: player.y - p.y, type: p.type };
    },
    onPointerMove(p) {
      if (paused || card || !pointer || tumbling) return;
      if (!pointer.moved && Math.abs(p.y - pointer.startY) > CONFIG.player.dragThreshold) {
        pointer.moved = true;
      }
      if (pointer.moved) {
        // Mouse keeps the grab offset so the rig does not jump on press;
        // touch steers by finger delta, matching the brief's mobile rule.
        if (pointer.type === 'touch') player.steerBy(p.y - pointer.lastY);
        else player.steerTo(p.y + pointer.offset);
      }
      pointer.lastY = p.y;
    },
    onPointerUp(p) {
      if (pressingCtl) {
        const name = pressingCtl;
        pressingCtl = null;
        if (hudRects && kit.pointIn(hudRects[name], p)) {
          ctl[name].used = true;
          if (name === 'sound') app.setSound(!app.getSound());
          else { paused = true; Audio.setPaused(true); }
        }
        return;
      }
      if (paused) {
        if (kit.pointIn(pauseRects.resume, p)) { paused = false; Audio.setPaused(false); }
        else if (kit.pointIn(pauseRects.restart, p)) resetRun();
        else if (kit.pointIn(pauseRects.sound, p)) app.setSound(!app.getSound());
        return;
      }
      if (card) {
        card.pointerUp();
        card.tap(p);
        return;
      }
      if (pointer && !pointer.moved) dropPresent();
      pointer = null;
    },

    // Idle controls wake to full opacity under the cursor; p is null when the
    // pointer leaves the canvas.
    onHover(p) {
      if (paused || card || !hudRects || !p) {
        ctl.sound.hover = ctl.pause.hover = false;
        return;
      }
      ctl.sound.hover = kit.pointIn(hudRects.sound, p);
      ctl.pause.hover = kit.pointIn(hudRects.pause, p);
    },

    onKey(e) {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        // The results card keeps Escape as its way home; elsewhere Esc/P
        // toggles the pause card instead of quitting the run.
        if (card) {
          if (e.key === 'Escape') { card.flush(); card.dispose(); app.switchScene('title'); }
          return;
        }
        paused = !paused;
        Audio.setPaused(paused);
        return;
      }
      if (card) { card.key(e.key); return; }
      if (paused) return;
      // Phase jump keys (debug overlay on): 1..9,0 set the run clock to the
      // start of that spawn phase (0 = phase 10) and reseed the spawner, so
      // any point on the §4 ramp is one keypress away.
      if (!card && app.debugOn && app.debugOn() && /^[0-9]$/.test(e.key)) {
        const idx = e.key === '0' ? 10 : +e.key;
        clock = CONFIG.difficulty.phases[idx - 1].at;
        obstacles.jumpTo(idx, clock);
        return;
      }
      if (e.key === ' ') dropPresent();
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
    },
    onKeyUp(e) {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
    },

    // The results card types initials; main.js mutes the debug toggle then.
    textCapture() {
      return !!card;
    },

    debug() {
      return [
        `player y ${Math.round(player.y)}  vy ${Math.round(player.vy)}  target ${Math.round(player.targetY)}`,
        `clock ${clock.toFixed(1)}s`,
        `scroll ${Math.round(scrollSpeed)} px/s`,
        `phase ${phaseLabel(clock)}  seed ${obstacles.seed}`,
        `houses ${houses.list.length}`,
        `presents ${presents.list.length}`,
        `obstacles ${obstacles.list.length}  next ${obstacles.nextIn.toFixed(1)}s  last ${obstacles.sinceSpawn.toFixed(1)}s ago`,
        `star ${star.star ? 'on screen' : `in ${star.nextIn.toFixed(1)}s`}  immunity ${star.immunityLeft.toFixed(1)}s`,
        `phase ${paused ? 'paused' : card ? 'results' : landed ? 'crashed' : tumbling ? 'tumbling' : 'flying'}`,
        `delivered ${delivered}  best ${Math.max(best, delivered)}`,
        `music ${Audio.state().playing ? `on (${Audio.state().live} live)` : 'off'}  ctx ${Audio.state().ctxState}`,
      ];
    },
  };
}
