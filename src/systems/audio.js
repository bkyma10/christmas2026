// src/systems/audio.js
// The one audio home (brief/01-kimi-brief.md "Music", assets/README.md
// "Audio"). The music bed is assets/audio/theme.mp3; the bells, whoosh, thud
// and chime are synthesised here. Music and SFX meet at a single master
// gain, so the Sound toggle and the M key silence the whole game together.
//
// Chain: music sources -> crossfade gain -> duck -> quiet -> master -> out
//        sfx sources ---------------------> sfxBus ----> master -> out
//
// The bed is mastered at -19 LUFS, so every gain here tops out at 1: duck
// and quiet only ever pull the music down, never boost it.

import { CONFIG } from '../config.js';

const A = CONFIG.audio;
const LOOKAHEAD_S = 3;    // how far ahead the loop scheduler stays
const TICK_MS = 500;      // scheduler wake-up interval

let ctx = null;
let master;               // mute lives here: music and SFX together
let musicDuck;            // transient dip under an SFX
let musicQuiet;           // held level under the crash still / results card
let sfxBus;

let theme = null;         // decoded AudioBuffer of the bed
let muted = false;        // remembered before ctx exists, and across reloads via main.js
let playing = false;      // the bed is looping
let live = [];            // { src, until } — running music sources, for a clean stop
let nextStart = 0;        // ctx time the next loop buffer starts at
let schedTimer = null;
let noiseBuf = null;

// --- boot ------------------------------------------------------------------

// Runs during the loading screen. Creating the context before any gesture is
// fine — it starts suspended and startMusic() resumes it on the first tap.
export async function preload() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();

  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);

  musicQuiet = ctx.createGain();
  musicDuck = ctx.createGain();
  musicDuck.connect(musicQuiet);
  musicQuiet.connect(master);

  sfxBus = ctx.createGain();
  sfxBus.connect(master);

  try {
    const res = await fetch('assets/audio/theme.mp3');
    if (!res.ok) throw new Error('http ' + res.status);
    theme = await ctx.decodeAudioData(await res.arrayBuffer());
  } catch (err) {
    console.warn('music failed to load:', err);
    theme = null;
  }
}

// --- the bed ---------------------------------------------------------------

// One loop iteration per buffer: fade the head in over XFADE, fade the tail
// out, and start the next copy XFADE before this one ends, so the track's own
// fade-out never drops the room to silence.
function scheduleCopy(ac, dest, buffer, t) {
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const g = ac.createGain();
  const dur = buffer.duration;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1, t + A.xfade);
  g.gain.setValueAtTime(1, t + dur - A.xfade);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(t + dur + 0.05);
  return { src, until: t + dur };
}

function schedule() {
  if (!playing) return;
  while (nextStart < ctx.currentTime + LOOKAHEAD_S) {
    live.push(scheduleCopy(ctx, musicDuck, theme, nextStart));
    nextStart += theme.duration - A.xfade;
  }
  const now = ctx.currentTime;
  live = live.filter((s) => s.until > now - 1);
}

// Called from the first tap on the title screen (the same tap that starts
// the run). Idempotent: a restart never layers a second copy of the bed.
export function startMusic() {
  if (!ctx || !theme || playing) return;
  playing = true;
  ctx.resume();
  nextStart = ctx.currentTime + 0.1;
  schedule();
  schedTimer = setInterval(schedule, TICK_MS);
}

// Full stop: every live buffer halted, the scheduler cleared. Music normally
// plays straight across runs; this exists so a restart can never leave an
// old copy running under a new one.
export function stopMusic() {
  if (!playing) return;
  playing = false;
  clearInterval(schedTimer);
  schedTimer = null;
  for (const s of live) { try { s.src.stop(); } catch { /* already ended */ } }
  live = [];
}

// For the verbose debug readout and tests: whether the bed is looping and
// how the scheduler's queue looks.
export function state() {
  return {
    playing,
    live: live.length,
    nextStart,
    ctxTime: ctx ? ctx.currentTime : -1,
    ctxState: ctx ? ctx.state : 'none',
  };
}

// --- levels ----------------------------------------------------------------

// Sound toggle / M key: one mute for music and SFX together. A short ramp
// instead of a step, so the mute does not click.
export function setMuted(m) {
  muted = m;
  if (!ctx) return;
  master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.03);
}

// Pause suspends the whole context: the music freezes where it is and the
// scheduler's clock freezes with it, so resume picks up at the same beat.
export function setPaused(p) {
  if (!ctx || !playing) return;
  if (p) ctx.suspend();
  else ctx.resume();
}

// The crash still and the results card keep the music, just quieter; the
// next run lifts it back.
export function setQuiet(q) {
  if (!ctx) return;
  musicQuiet.gain.setTargetAtTime(q ? A.quiet : 1, ctx.currentTime, 0.3);
}

// Dip the bed under an SFX: down fast, back to full within about a second.
function duck(holdS) {
  if (!ctx) return;
  const t = ctx.currentTime;
  musicDuck.gain.cancelScheduledValues(t);
  musicDuck.gain.setTargetAtTime(A.duck, t, 0.03);
  musicDuck.gain.setTargetAtTime(1, t + holdS, 0.25);
}

// --- synthesised SFX -------------------------------------------------------

function noise() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function ready() {
  return !!ctx && ctx.state === 'running';
}

// A partial that decays exponentially; the body of a bell or chime note.
function partial(freq, gain, decayS, at = 0, type = 'sine') {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.setTargetAtTime(0, t, decayS / 3); // tau so the note is near-silent by decayS
  osc.connect(g);
  g.connect(sfxBus);
  osc.start(t);
  osc.stop(t + decayS + 0.1);
}

export const sfx = {
  // Present away: a short breath of air under the drop.
  whoosh() {
    if (!ready()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.exponentialRampToValueAtTime(1400, t + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.06);
    g.gain.setTargetAtTime(0, t + 0.1, 0.09);
    src.connect(bp);
    bp.connect(g);
    g.connect(sfxBus);
    src.start(t);
    src.stop(t + 0.5);
    duck(0.35);
  },

  // Chimney delivery: a small Christmas bell, fundamental plus the fifth and
  // octave above it.
  bell() {
    if (!ready()) return;
    partial(1318.5, 0.5, 1.1);            // E6
    partial(1975.5, 0.22, 0.8);           // B6
    partial(2637, 0.1, 0.5);              // E7 shimmer
    duck(0.4);
  },

  // Star pickup: a quick three-note sparkle climbing up.
  chime() {
    if (!ready()) return;
    partial(1568, 0.35, 0.5);             // G6
    partial(2093, 0.35, 0.5, 0.07);       // C7
    partial(2637, 0.4, 0.7, 0.14);        // E7
    duck(0.45);
  },

  // The crash: a low thump with a noise skirt.
  thud() {
    if (!ready()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.7, t);
    og.gain.setTargetAtTime(0, t, 0.09);
    osc.connect(og);
    og.connect(sfxBus);
    osc.start(t);
    osc.stop(t + 0.5);

    const src = ctx.createBufferSource();
    src.buffer = noise();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.4, t);
    ng.gain.setTargetAtTime(0, t, 0.07);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(sfxBus);
    src.start(t);
    src.stop(t + 0.4);
    duck(0.5);
  },
};
