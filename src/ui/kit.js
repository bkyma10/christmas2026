// src/ui/kit.js
// The UI v3 "felt and paper" drawing helpers: cream card, red felt button,
// dashed stitch inset, solid offset shadow plus a soft one.

import { CONFIG } from '../config.js';
import * as Icons from './icons.js';

const P = CONFIG.palette;

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function stitch(ctx, x, y, w, h, r, inset, color = P.goldStitch, lineWidth = 2.5) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash([7, 6]);
  roundRectPath(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(2, r - inset));
  ctx.stroke();
  ctx.restore();
}

// Cream paper card: offset solid shadow (10px), soft shadow, stitch inset.
export function paperCard(ctx, x, y, w, h, r = 28, opts = {}) {
  const offset = opts.offset ?? 10;
  ctx.save();
  ctx.shadowColor = 'rgba(34,48,63,0.22)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(34,48,63,0.28)';
  roundRectPath(ctx, x, y + offset, w, h, r);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = P.paper;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  stitch(ctx, x, y, w, h, r, opts.stitchInset ?? 14, opts.stitchColor ?? P.copper, 2);
}

// Red felt primary button. press: 0 rest .. 1 fully pressed.
export function feltButton(ctx, cx, cy, w, h, label, press = 0, fontSize = 32) {
  const down = 4 * press;
  const x = cx - w / 2;
  const y = cy - h / 2 + down;
  const offset = 6 * (1 - press) + 2;

  ctx.save();
  ctx.shadowColor = 'rgba(34,48,63,0.28)';
  ctx.shadowBlur = 16 * (1 - press) + 4;
  ctx.shadowOffsetY = offset;
  ctx.fillStyle = P.redDark;
  roundRectPath(ctx, x, y + offset, w, h, h / 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = P.red;
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fill();

  stitch(ctx, x, y, w, h, h / 2, 10, P.goldStitch, 2.5);

  ctx.save();
  ctx.fillStyle = P.paper;
  ctx.font = `600 ${fontSize}px ${CONFIG.fonts.body}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + down + 1);
  ctx.restore();
}

// Pill width without drawing, so callers can lay pills out side by side.
export function pillWidth(ctx, label, fontSize = 23, iconName = null) {
  ctx.save();
  ctx.font = `600 ${fontSize}px ${CONFIG.fonts.body}`;
  const w = Math.ceil(ctx.measureText(label).width) + 50 + (iconName ? 36 : 0);
  ctx.restore();
  return w;
}

// Small cream pill (How it works, pause card secondaries). iconName is one
// of Avery's ui icons (sound, mute, ...) drawn in ink left of the label.
// Returns its rect for hit testing.
export function pill(ctx, rightX, centerY, label, fontSize = 23, iconName = null) {
  const iconW = iconName ? 36 : 0; // 27px icon + 9px gap
  const w = pillWidth(ctx, label, fontSize, iconName);
  const h = CONFIG.title.pill.h;
  const x = rightX - w;
  const y = centerY - h / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(34,48,63,0.20)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = P.paper;
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = P.copper;
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  stitch(ctx, x, y, w, h, h / 2, 8, P.copper, 2);

  if (iconName) Icons.draw(ctx, iconName, P.ink, x + 25, centerY, 27);

  ctx.save();
  ctx.fillStyle = P.ink;
  ctx.font = `600 ${fontSize}px ${CONFIG.fonts.body}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + iconW + (w - iconW) / 2, centerY + 1);
  ctx.restore();

  return { x, y, w, h };
}

// Round icon control (sound, pause, close, help): the cream stitched plate
// plus Avery's glyph in ink at half the plate size, the same inset the
// Figma component uses. press 0..1 eases to the spec's 0.94 pressed scale.
export function iconButton(ctx, cx, cy, name, opts = {}) {
  const size = opts.size || CONFIG.ui.iconSize;
  const k = 1 - (1 - CONFIG.ui.pressScale) * (opts.press || 0);
  const r = size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;

  ctx.save();
  ctx.shadowColor = 'rgba(34,48,63,0.20)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = P.paper;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = P.copper;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = P.copper;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, r - 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  Icons.draw(ctx, name, P.ink, 0, 0, size * 0.5);
  ctx.restore();

  return { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
}

// Control diameter in design px: base on desktop, but never below
// CONFIG.ui.iconFloorCss on screen, whatever the window scale.
export function controlSize(view, base = CONFIG.ui.iconSize) {
  return Math.max(base, CONFIG.ui.iconFloorCss / view.scale);
}

export function pointIn(rect, p) {
  return rect && p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}
