// src/main.js
// Boot: canvas, a cover-fit 1920x1080 design space that expands to show more
// world on wider or taller windows, the frame loop, pointer and keyboard
// routing, and the scene registry.

import { CONFIG } from './config.js';
import { CONTENT } from './content.js';
import * as Assets from './assets.js';
import * as Icons from './ui/icons.js';
import * as Audio from './systems/audio.js';
import * as Scores from './systems/scores.js';
import { roundRectPath } from './ui/kit.js';
import { TitleScene } from './scenes/title.js';
import { GameScene } from './scenes/game.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const P = CONFIG.palette;

// CSS-pixel viewport plus the design-space transform derived from it.
// scale covers the window, so the visible design rect (dx0, dy0, dw, dh)
// always contains the centred 1920x1080 core and grows past it instead of
// letterboxing; ox/oy map design space into CSS pixels.
const view = { w: 0, h: 0, dpr: 1, scale: 1, ox: 0, oy: 0, dx0: 0, dy0: 0, dw: CONFIG.design.w, dh: CONFIG.design.h };

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  view.scale = Math.max(view.w / CONFIG.design.w, view.h / CONFIG.design.h);
  view.dw = view.w / view.scale;
  view.dh = view.h / view.scale;
  view.dx0 = (CONFIG.design.w - view.dw) / 2;
  view.dy0 = (CONFIG.design.h - view.dh) / 2;
  view.ox = -view.dx0 * view.scale;
  view.oy = -view.dy0 * view.scale;
  if (scene && scene.onResize) scene.onResize();
}

function getSound() {
  try { return localStorage.getItem(CONFIG.storage.sound) !== '0'; } catch { return true; }
}
function setSound(on) {
  try { localStorage.setItem(CONFIG.storage.sound, on ? '1' : '0'); } catch { /* private mode */ }
  Audio.setMuted(!on); // one mute for music and SFX together
}
function getBest() {
  try { return parseInt(localStorage.getItem(CONFIG.storage.best), 10) || 0; } catch { return 0; }
}
function setBest(v) {
  try { localStorage.setItem(CONFIG.storage.best, String(v)); } catch { /* private mode */ }
}
function getInitials() {
  try { return localStorage.getItem(CONFIG.storage.initials) || ''; } catch { return ''; }
}
function setInitials(v) {
  try { localStorage.setItem(CONFIG.storage.initials, v); } catch { /* private mode */ }
}

// The shared top five (brief §6), held here so the title can pre-warm it and
// the results card just reads it. 'pending' until the first fetch answers,
// then 'online' (with rows) or 'offline'. A refresh in flight keeps showing
// the last good rows instead of falling back to dashes.
let sharedBoard = null;
let boardState = 'pending';

async function refreshSharedBoard() {
  const rows = await Scores.top5();
  sharedBoard = rows;
  boardState = rows ? 'online' : 'offline';
}

function getSharedBoard() {
  return { rows: sharedBoard, state: boardState };
}

// Fire and forget: one insert per run, and a successful insert triggers a
// refresh so the new row shows up on the card it was sent from.
function submitScore(initials, score) {
  Scores.submit(initials, score).then((ok) => { if (ok) refreshSharedBoard(); });
}

const scenes = { title: TitleScene, game: GameScene };
let scene = null;
let sceneName = '';

function switchScene(name) {
  if (scene && scene.exit) scene.exit();
  sceneName = name;
  scene = scenes[name](app);
  if (scene.enter) scene.enter();
}

const app = { canvas, ctx, view, switchScene, getSound, setSound, getBest, setBest, getInitials, setInitials, refreshSharedBoard, getSharedBoard, submitScore, debugOn: () => verbose };

window.addEventListener('resize', resize);
resize();

// Pointer: first touch wins, extra fingers are ignored. Coordinates arrive
// in design space so scenes never think about the window transform.
let activePointer = null;
function toDesign(e) {
  return { x: (e.clientX - view.ox) / view.scale, y: (e.clientY - view.oy) / view.scale, type: e.pointerType || 'mouse' };
}
canvas.addEventListener('pointerdown', (e) => {
  if (activePointer !== null) return;
  activePointer = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* older Safari */ }
  if (scene && scene.onPointerDown) scene.onPointerDown(toDesign(e));
});
canvas.addEventListener('pointermove', (e) => {
  if (activePointer !== null) {
    if (e.pointerId !== activePointer) return;
    if (scene && scene.onPointerMove) scene.onPointerMove(toDesign(e));
  } else if (scene && scene.onHover) {
    // No drag in flight: the move is a hover, for idle HUD controls.
    scene.onHover(toDesign(e));
  }
});
canvas.addEventListener('pointerleave', () => {
  if (scene && scene.onHover) scene.onHover(null);
});
function releasePointer(e) {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  if (scene && scene.onPointerUp) scene.onPointerUp(toDesign(e));
}
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

let verbose = false;
window.addEventListener('keydown', (e) => {
  // Scenes collecting initials (the results card) own letter keys then; the
  // debug toggle would otherwise swallow the D.
  const capturing = !!(scene && scene.textCapture && scene.textCapture());
  if ((e.key === 'd' || e.key === 'D') && !capturing) { verbose = !verbose; return; }
  // M mutes music and SFX together, everywhere except initials entry, where
  // the letter belongs to the name.
  if ((e.key === 'm' || e.key === 'M') && !capturing) { setSound(!getSound()); return; }
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
  if (capturing && (e.key === 'Backspace' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) e.preventDefault();
  if (scene && scene.onKey) scene.onKey(e);
});
window.addEventListener('keyup', (e) => {
  if (scene && scene.onKeyUp) scene.onKeyUp(e);
});

// Loading.
let loading = true;
let progress = 0;
let loadError = null;

function drawLoading() {
  ctx.fillStyle = P.paper;
  ctx.fillRect(0, 0, view.w, view.h);

  const cx = view.w / 2;
  const cy = view.h / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (loadError) {
    ctx.fillStyle = P.ink;
    ctx.font = `400 18px ${CONFIG.fonts.body}`;
    ctx.fillText(loadError, cx, cy);
    return;
  }

  ctx.fillStyle = P.ink;
  ctx.font = `400 20px ${CONFIG.fonts.body}`;
  ctx.fillText('Loading…', cx, cy - 28);

  const w = Math.min(320, view.w * 0.6);
  const h = 14;
  ctx.strokeStyle = P.copper;
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, cx - w / 2, cy, w, h, h / 2);
  ctx.stroke();
  if (progress > 0.01) {
    ctx.fillStyle = P.gold;
    roundRectPath(ctx, cx - w / 2 + 2, cy + 2, Math.max(h - 4, (w - 4) * progress), h - 4, (h - 4) / 2);
    ctx.fill();
  }
}

// Portrait blocker: the game is desktop-only. While the window is taller
// than wide, show a single notice over a paper fill and freeze the scene;
// everything resumes untouched when the window is landscape again.
function drawPortraitBlocker() {
  ctx.fillStyle = P.paper;
  ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  const cy = view.h / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = P.ink;
  ctx.font = `700 31px ${CONFIG.fonts.display}`;
  ctx.fillText(CONTENT.portrait, cx, cy);
}

// Frame loop.
let last = performance.now();
let fps = 60;
let lastDt = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  lastDt = dt;
  if (dt > 0) fps += (1 / dt - fps) * 0.05;

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  if (loading) {
    drawLoading();
  } else if (view.h > view.w) {
    drawPortraitBlocker();
  } else {
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    if (scene) {
      scene.update(dt);
      scene.draw(ctx);
    }
    ctx.restore();
  }

  // Debug readout in device pixels, always visible; d adds the detail.
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(34,48,63,0.55)';
  ctx.fillText(`${Math.round(fps)} fps`, 8, 6);
  if (verbose) {
    const lines = [
      `dt ${(lastDt * 1000).toFixed(1)} ms`,
      `scale ${view.scale.toFixed(3)}  ${view.w}x${view.h} @${view.dpr}x`,
      `scene ${sceneName || '(none)'}`,
      `missing ${Assets.missing.length ? Assets.missing.join(', ') : 'none'}`,
      ...(scene && scene.debug ? scene.debug() : []),
    ];
    lines.forEach((line, i) => ctx.fillText(line, 8, 22 + i * 15));
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Fonts are self-hosted in fonts/. Wait for the faces the canvas uses so
// title measurements and labels don't reflow after first paint; on slow or
// offline networks the timeout lets the serif/sans fallbacks take over.
function ensureFonts() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const wanted = [
    '400 1em "Fraunces"', 'italic 400 1em "Fraunces"', '700 1em "Fraunces"',
    '400 1em "Nunito"', '600 1em "Nunito"', '700 1em "Nunito"',
  ];
  return Promise.race([
    Promise.all(wanted.map((face) => document.fonts.load(face))),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]).catch(() => {});
}

(async () => {
  try {
    await Promise.all([Assets.load((p) => { progress = p; }), Icons.load(), ensureFonts(), Audio.preload()]);
    Audio.setMuted(!getSound()); // apply the stored choice before the first note
  } catch (err) {
    console.error('Asset load failed:', err);
    loadError = 'Could not load assets. This game needs a local server, for example: python3 -m http.server';
    return; // stay on the loading screen so the message is seen
  }
  loading = false;
  switchScene('title');
})();
