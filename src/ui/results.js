// src/ui/results.js
// The folded holiday-card results screen, drawn over the crash scene. Left
// page: the couple waving (an animated WebP, alive as a DOM <img> because
// canvas drawImage only ever shows its first frame), the greeting, the note,
// the signature. Right page: the score counting up, the initials slots and
// the shared top five. Geometry is measured from ui/desktop/04_results.png,
// CONFIG.results.

import { CONFIG } from '../config.js';
import { CONTENT } from '../content.js';
import * as Assets from '../assets.js';
import { roundRectPath, stitch, paperCard, feltButton } from './kit.js';

const easeOut = (k) => 1 - Math.pow(1 - k, 3);

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// "Merry Christmas and Happy New Year!" splits into two deliberate lines at
// the "and"; anything else stays on one.
function greetingLines(text) {
  const m = text.match(/^(.+?)\s+(and\s.+)$/);
  return m ? [m[1], m[2]] : [text];
}

export function ResultsCard(app) {
  const P = CONFIG.palette;
  const F = CONFIG.fonts;
  const R = CONFIG.results;
  const C = CONTENT.results;
  const L = CONTENT.leaderboard;

  let fade = 0;      // card entrance 0..1
  let count = 0;     // score count-up 0..1, starts when the card lands
  let delivered = 0;
  let newBest = false;
  const slots = ['', '', ''];
  let focus = 0;
  let pressing = false;
  let press = 0;     // felt-button press animation
  let wantsRestart = false;
  let submitted = false; // the run's one insert has gone out (brief §6)
  let submitTimer = 0;   // debounce: the letters settle before the insert

  // The waving couple: an animated WebP lives as a DOM <img> layered over
  // the canvas (canvas drawImage would freeze it on frame one). It rides the
  // card's rise-and-fade so it lands with the paper.
  let waveEl = null;

  function ensureWave() {
    if (waveEl) return;
    const def = Assets.sprite('cast.couple_wave');
    if (!def) return;
    waveEl = document.createElement('img');
    waveEl.src = def.img.src; // same URL as the loaded asset, so it is cached
    waveEl.alt = '';
    waveEl.style.cssText = 'position:fixed;pointer-events:none;z-index:3;opacity:0;';
    document.body.appendChild(waveEl);
  }

  // Place the element over the wave's design-space anchor, in CSS pixels.
  function layoutWave(k) {
    if (!waveEl) return;
    const def = Assets.sprite('cast.couple_wave');
    if (!def) { waveEl.style.display = 'none'; return; }
    const v = app.view;
    const w = def.fw * R.wave.scale;
    const h = def.fh * R.wave.scale;
    waveEl.style.display = '';
    waveEl.style.width = `${w * v.scale}px`;
    waveEl.style.height = `${h * v.scale}px`;
    waveEl.style.left = `${v.ox + (R.wave.x - def.pivot[0] * w) * v.scale}px`;
    waveEl.style.top = `${v.oy + (R.wave.y - def.pivot[1] * h + (1 - k) * R.risePx) * v.scale}px`;
    waveEl.style.opacity = String(k);
  }

  // Idempotent: restart, Escape-home and scene exit all funnel through here.
  function dispose() {
    if (!waveEl) return;
    waveEl.remove();
    waveEl = null;
  }

  // The initials name the run's board row. The insert goes out once they
  // stop changing, so editing all three letters still costs one insert.
  function commitRow() {
    app.setInitials(slots.join(''));
    submitTimer = 2.5;
  }

  // Send the insert now if the row is complete and has not gone yet. Called
  // by the debounce and by every exit path, so a fast restart cannot lose it.
  function flush() {
    if (submitted || !slots.every((s) => s)) return;
    submitted = true;
    submitTimer = 0;
    app.submitScore(slots.join(''), delivered);
  }

  function drawLeft(ctx, t) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = P.ink;
    ctx.font = `600 ${R.greeting.font}px ${F.display}`;
    const lines = greetingLines(C.closing);
    ctx.fillText(lines[0], R.left.cx, R.greeting.y1);
    if (lines[1]) ctx.fillText(lines[1], R.left.cx, R.greeting.y2);

    ctx.font = `400 ${R.body.font}px ${F.body}`;
    ctx.fillStyle = P.slate;
    wrapText(ctx, C.body, R.body.wrapW).forEach((ln, i) => {
      ctx.fillText(ln, R.left.cx, R.body.y1 + i * R.body.lineH);
    });

    ctx.font = `italic 600 ${R.signature.font}px ${F.display}`;
    ctx.fillStyle = P.red;
    ctx.fillText(C.signature, R.left.cx, R.signature.y);
  }

  function drawRight(ctx, t) {
    const cx = R.right.cx;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tracked = 'letterSpacing' in ctx;

    if (newBest) {
      ctx.font = `italic 600 ${R.newBest.font}px ${F.display}`;
      ctx.fillStyle = P.gold;
      ctx.fillText(C.newBest, cx, R.newBest.y);
    }

    // The number counts up first; the caret waits for it to finish.
    ctx.font = `600 ${R.score.font}px ${F.display}`;
    ctx.fillStyle = P.copper;
    ctx.fillText(String(Math.round(delivered * easeOut(count))), cx, R.score.y);

    ctx.font = `700 ${R.caption.font}px ${F.body}`;
    ctx.fillStyle = P.slateMid;
    if (tracked) ctx.letterSpacing = '2.5px';
    ctx.fillText(C.presentsLabel.toUpperCase(), cx, R.caption.y);
    if (tracked) ctx.letterSpacing = '0px';

    ctx.strokeStyle = 'rgba(43,58,74,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - R.dividerW / 2, R.dividerY);
    ctx.lineTo(cx + R.dividerW / 2, R.dividerY);
    ctx.stroke();

    ctx.font = `600 ${R.prompt.font}px ${F.body}`;
    ctx.fillStyle = P.ink;
    ctx.fillText(C.initialsPrompt, cx, R.prompt.y);
    ctx.font = `400 ${R.hint.font}px ${F.body}`;
    ctx.fillStyle = P.slateMid;
    ctx.fillText(C.initialsHint, cx, R.hint.y);

    // Three sand slots with copper stitch; the focused one wears the caret.
    const S = R.slots;
    for (let i = 0; i < 3; i++) {
      const sx = S.x + i * S.pitch;
      ctx.fillStyle = P.sand;
      roundRectPath(ctx, sx, S.y, S.w, S.h, 12);
      ctx.fill();
      stitch(ctx, sx, S.y, S.w, S.h, 12, 6, P.copper, 2);
      if (i === focus) {
        ctx.strokeStyle = P.copper;
        ctx.lineWidth = 2;
        roundRectPath(ctx, sx + 1, S.y + 1, S.w - 2, S.h - 2, 11);
        ctx.stroke();
      }
      if (slots[i]) {
        ctx.font = `600 ${S.font}px ${F.display}`;
        ctx.fillStyle = P.ink;
        ctx.fillText(slots[i], sx + S.w / 2, S.y + S.h / 2 + 3);
      } else if (i === focus && count >= 1 && Math.floor(t / R.caretBlink) % 2 === 0) {
        ctx.fillStyle = P.copper;
        ctx.fillRect(sx + S.w / 2 - 1.5, S.y + 28, 3, S.h - 56);
      }
    }

    // The shared top five (brief §6): live rows when the service answered,
    // the offline line when it did not, dashes while the first fetch is out.
    // The current run's row sits on a gold tile once its insert has landed.
    ctx.font = `700 ${R.caption.font}px ${F.body}`;
    ctx.fillStyle = P.slateMid;
    if (tracked) ctx.letterSpacing = '2.5px';
    ctx.fillText(L.heading.toUpperCase(), cx, R.board.headingY);
    if (tracked) ctx.letterSpacing = '0px';

    const shared = app.getSharedBoard();
    if (shared.state === 'offline') {
      ctx.font = `400 ${R.hint.font}px ${F.body}`;
      ctx.fillStyle = P.slateMid;
      ctx.fillText(C.offline, cx, R.board.firstY + R.board.pitch * 2);
    } else {
      const rows = shared.rows || [];
      const mine = slots.every((s) => s) ? slots.join('') : null;
      const myIdx = mine ? rows.findIndex((r) => r.n === mine && r.s === delivered) : -1;
      ctx.font = `600 ${R.board.font}px ${F.body}`;
      for (let i = 0; i < 5; i++) {
        const y = R.board.firstY + i * R.board.pitch;
        const row = rows[i];
        const isMine = i === myIdx;
        if (isMine) {
          ctx.fillStyle = '#F8E9C6'; // pale gold tile behind the current run
          roundRectPath(ctx, R.board.tileX, y - R.board.tileH / 2, R.board.tileW, R.board.tileH, 8);
          ctx.fill();
        }
        ctx.textAlign = 'left';
        ctx.fillStyle = isMine ? P.copper : P.slateMid;
        ctx.fillText(String(i + 1), R.board.rankX, y);
        ctx.fillStyle = isMine ? P.copper : P.ink;
        ctx.fillText(row ? row.n : L.empty, R.board.leftX, y);
        ctx.textAlign = 'right';
        ctx.fillText(row ? String(row.s) : '', R.board.rightX, y);
        ctx.textAlign = 'center';
      }
    }
  }

  return {
    get wantsRestart() { return wantsRestart; },
    flush,
    dispose,

    start(d, isNewBest) {
      delivered = d;
      newBest = isNewBest;
      submitted = false;
      submitTimer = 0;
      ensureWave();
      const saved = app.getInitials().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
      for (let i = 0; i < saved.length; i++) slots[i] = saved[i];
      focus = Math.min(saved.length, 2);
      if (saved.length === 3) commitRow();
      // The card always opens on the freshest shared top five it can get.
      app.refreshSharedBoard();
    },

    update(dt) {
      fade = Math.min(1, fade + dt / R.riseTime);
      if (fade >= 1) count = Math.min(1, count + dt / R.countTime);
      press += ((pressing ? 1 : 0) - press) * Math.min(1, dt / 0.09);
      if (submitTimer > 0) {
        submitTimer -= dt;
        if (submitTimer <= 0) flush();
      }
    },

    key(k) {
      if (/^[a-zA-Z0-9]$/.test(k)) {
        slots[focus] = k.toUpperCase();
        if (focus < 2) focus += 1;
        if (slots.every((s) => s)) commitRow();
        return true;
      }
      if (k === 'Backspace') {
        if (slots[focus]) slots[focus] = '';
        else if (focus > 0) { focus -= 1; slots[focus] = ''; }
        if (slots.every((s) => s)) commitRow();
        return true;
      }
      if (k === 'ArrowLeft') { focus = Math.max(0, focus - 1); return true; }
      if (k === 'ArrowRight') { focus = Math.min(2, focus + 1); return true; }
      return false;
    },

    pointerDown(p) {
      if (fade < 0.6) return;
      const B = R.button;
      pressing = p.x >= B.cx - B.w / 2 && p.x <= B.cx + B.w / 2 && p.y >= B.cy - B.h / 2 && p.y <= B.cy + B.h / 2;
    },

    pointerUp() { pressing = false; },

    tap(p) {
      if (fade < 0.6) return false;
      const S = R.slots;
      for (let i = 0; i < 3; i++) {
        const sx = S.x + i * S.pitch;
        if (p.x >= sx && p.x <= sx + S.w && p.y >= S.y && p.y <= S.y + S.h) { focus = i; return true; }
      }
      const B = R.button;
      if (p.x >= B.cx - B.w / 2 && p.x <= B.cx + B.w / 2 && p.y >= B.cy - B.h / 2 && p.y <= B.cy + B.h / 2) {
        flush(); // a restart inside the debounce window must not lose the insert
        wantsRestart = true;
        return true;
      }
      return false;
    },

    draw(ctx, t) {
      const k = easeOut(fade);
      layoutWave(k);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(0, (1 - k) * R.risePx);

      paperCard(ctx, R.card.x, R.card.y, R.card.w, R.card.h, 28);

      // The fold: a soft warm shadow seam down the middle of the card.
      const g = ctx.createLinearGradient(R.foldX - 8, 0, R.foldX + 8, 0);
      g.addColorStop(0, 'rgba(180,140,95,0)');
      g.addColorStop(0.5, 'rgba(180,140,95,0.28)');
      g.addColorStop(1, 'rgba(180,140,95,0)');
      ctx.fillStyle = g;
      ctx.fillRect(R.foldX - 8, R.card.y + 10, 16, R.card.h - 20);

      drawLeft(ctx, t);
      drawRight(ctx, t);

      feltButton(ctx, R.button.cx, R.button.cy, R.button.w, R.button.h, C.again, press, R.button.font);
      ctx.restore();
    },
  };
}
