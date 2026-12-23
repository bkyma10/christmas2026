// src/entities/obstacles.js
// The obstacle ramp (brief/04-difficulty.md): one spawner for the ten flyers
// — drone, nemo, duo, eve, carpet, kiki, nimbus, ariel, buzz, catbus — plus
// the UFO and the two cosmetic beats (house balloons, the UFO's beam). Every
// number lives in CONFIG.difficulty; the run RNG is seeded so a pattern
// reproduces (same seed, same keypresses, same sequence).
//
// Fairness: spawns stay inside the player's movable area (lanes), every
// spawn carries its warning time at current speed, one 120px corridor
// always survives across the lane range, same-lane spawns keep 240px apart,
// and a near miss buys 0.4s of quiet. On an immune touch an obstacle is
// shoved aside with a squash instead of ending the run.

import { CONFIG } from '../config.js';
import * as Assets from '../assets.js';

const F = CONFIG.difficulty; // the ramp

// mulberry32: a small seeded PRNG; same seed, same sequence.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PHASE_NAMES = ['warm-up', 'drone', 'nemo', 'duo', 'eve', 'carpet', 'kiki', 'nimbus', 'ariel', 'buzz', 'catbus'];

// World speed at a run clock: piecewise linear over CONFIG.difficulty.speed.
// It only ever rises, never more than 8% at a phase boundary.
export function speedAt(clock) {
  const pts = F.speed;
  if (clock <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (clock <= pts[i][0]) {
      const [t0, v0] = pts[i - 1];
      const [t1, v1] = pts[i];
      return v0 + ((clock - t0) / (t1 - t0)) * (v1 - v0);
    }
  }
  return pts[pts.length - 1][1];
}

// Phase index 0..10 for the clock (0 is the warm-up; 1..10 map to keys 1-9,0).
export function phaseAt(clock) {
  let idx = 0;
  for (let i = 0; i < F.phases.length; i++) if (clock >= F.phases[i].at) idx = i + 1;
  return idx;
}

export function phaseLabel(clock) {
  const idx = phaseAt(clock);
  return `${idx} ${PHASE_NAMES[idx]}`;
}

// First clock each type joins the ramp (the phase whose weights name it).
const APPEARS = {};
for (const type of Object.keys(F.types)) {
  let at = Infinity;
  for (const p of F.phases) if (p.w[type] !== undefined) at = Math.min(at, p.at);
  APPEARS[type] = at;
}

// Difficulty weave at a run clock: amplitude and speed interpolate across
// the run so late obstacles hunt the player's altitude instead of holding.
function driftAt(clock) {
  const k = Math.min(1, clock / F.runCap);
  const [a0, a1] = F.drift.amp;
  const [p0, p1] = F.drift.period;
  return { amp: a0 + (a1 - a0) * k, period: p0 + (p1 - p0) * k };
}

// Wobble bound by type, for the corridor projection: how far off its lane
// an obstacle can drift while approaching.
function wobbleAmp(type) {
  const m = F.types[type];
  if (m.sine) return m.sine.amp;
  if (m.rise) return m.rise;
  return 0;
}

export function Obstacles() {
  let list = [];
  let balloons = [];
  let rng = mulberry32(1);
  let baseSeed = 1;
  let clockNow = 0;
  let nextAt = F.phases[0].at; // absolute clock of the next due spawn
  let sinceSpawn = 999;        // s since the last spawn (the star's 2s gap)

  const rand = (a, b) => a + rng() * (b - a);

  // The run's seed: ?seed= in the URL pins it, otherwise it is fresh per
  // run. The debug overlay shows it so a pattern can be replayed.
  function reseed(fresh) {
    if (fresh) {
      const m = /[#&]seed=(\d+)/.exec(window.location.hash || '');
      baseSeed = m ? (parseInt(m[1], 10) >>> 0)
        : ((Date.now() ^ ((Math.random() * 0x100000000) >>> 0)) >>> 0);
    }
    rng = mulberry32(baseSeed);
  }

  // A new obstacle reads before it threatens: for its first seconds on the
  // ramp it arrives slower than world speed.
  function introFactor(type, clock) {
    return clock < APPEARS[type] + F.introSlow.time ? F.introSlow.factor : 1;
  }

  function screenSpeed(type, clock, world) {
    return world * introFactor(type, clock) + (F.types[type].boost || 0);
  }

  function spriteFor(type) {
    const key = `obstacles.${type}`;
    const def = Assets.sprite(key);
    const scale = def ? F.types[type].drawW / def.fw : 1;
    return { key, scale };
  }

  // One safe corridor: walking the lane range past every approaching
  // obstacle's wobble-expanded hitbox must leave a gap at least `corridor`
  // tall. The difficulty weave counts toward the wobble.
  function corridorSurvives() {
    const sledX = CONFIG.player.x;
    const drift = driftAt(clockNow).amp;
    const spans = [];
    for (const o of list) {
      if (o.x <= sledX || F.types[o.type].harmless) continue;
      const r = rect(o);
      const amp = wobbleAmp(o.type) + drift;
      const top = Math.max(F.lanes.yMin, r.y - amp);
      const bot = Math.min(F.lanes.yMax, r.y + r.h + amp);
      if (bot > top) spans.push([top, bot]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let edge = F.lanes.yMin;
    for (const [top, bot] of spans) {
      if (top - edge >= F.corridor) return true;
      edge = Math.max(edge, bot);
    }
    return F.lanes.yMax - edge >= F.corridor;
  }

  function trySpawn(clock, v, houses, world) {
    const phase = F.phases[phaseAt(clock) - 1];
    if (!phase) return false;

    let total = 0;
    for (const k in phase.w) total += phase.w[k];
    let roll = rng() * total;
    let type = 'drone';
    for (const k in phase.w) { roll -= phase.w[k]; if (roll <= 0) { type = k; break; } }

    // Warning: far enough off the right edge that the hitbox cannot reach
    // the sled inside its telegraph time at current speed.
    const warn = F.types[type].telegraph || F.warning;
    const spawnX = v.dx0 + v.dw + screenSpeed(type, clock, world) * warn;

    // Lane: anywhere in the player's movable area — lanes outside it spawned
    // obstacles the player could not reach.
    const pickLane = () => rand(F.lanes.yMin, F.lanes.yMax);
    const clashes = (y) => list.some((o) => !F.types[o.type].harmless &&
      Math.abs(o.x - spawnX) < F.laneWindow && Math.abs(o.laneY + o.offY - y) < F.laneGap);
    let lane = pickLane();
    if (clashes(lane)) {
      lane = pickLane();
      if (clashes(lane)) return false; // no clean lane: hold, retry shortly
    }
    if (!corridorSurvives()) return false;

    const s = spriteFor(type);
    const o = {
      type, key: s.key, scale: s.scale,
      x: spawnX, x0: spawnX, laneY: lane, offY: 0,
      age: 0,
      phase: rand(0, Math.PI * 2),
      vy: 0, squash: 0, shoveCd: 0, rot: 0, rotV: 0,
      crossed: false, // has passed the sled's x (near-miss bookkeeping)
      beam: null,
    };

    // The beam: a UFO from 60s picks a house well ahead of the SLED and
    // scripts its whole beat around it — swoop in from the top right, hover
    // over the chimney, pull the house up in the cone, climb away. All three
    // durations are fitted into the house's remaining approach time so the
    // beat completes on screen however fast the world is moving.
    if (type === 'ufo' && clock >= F.beam.from) {
      const B = F.beam;
      const sledX = CONFIG.player.x;
      const free = (h) => h.liftT === null && !h._beamTarget && !h._balloons;
      let cands = houses.filter((h) =>
        free(h) && h.x >= sledX + B.aheadMin && h.x <= sledX + B.aheadMax);
      if (!cands.length) {
        cands = houses.filter((h) => free(h) && h.x > sledX + B.aheadMin * 0.6);
      }
      if (cands.length) {
        const h = cands[Math.floor(rng() * cands.length)];
        h._beamTarget = true;
        const budget = Math.max(0.8, (h.x - sledX) / Math.max(60, world));
        const approach = Math.min(B.approach, Math.max(0.5, budget * 0.38));
        const lift = Math.min(B.liftMax, Math.max(B.liftMin, budget - approach - B.beamIn - 0.3));
        // The swoop starts in the upper part of the lane range.
        o.laneY = rand(F.lanes.yMin, F.lanes.yMin + 120);
        o.beam = {
          h, t: 0, x0: spawnX, y0: o.laneY,
          hoverY: h.zone.top - B.hover,
          approach, beamIn: B.beamIn, lift,
          started: false, departing: false, done: false,
        };
      }
    }

    list.push(o);
    return true;
  }

  // Live centre in screen space: the collision anchor.
  function centre(o) {
    return { x: o.x, y: o.laneY + o.offY };
  }

  function rect(o) {
    const def = Assets.sprite(o.key);
    const c = centre(o);
    if (!def) return { x: c.x - 20, y: c.y - 20, w: 40, h: 40 };
    const frac = F.types[o.type].hit;
    const w = def.fw * o.scale * frac;
    const h = def.fh * o.scale * frac;
    return { x: c.x - w / 2, y: c.y - h / 2, w, h };
  }

  function updateBalloons(dt, clock, v, houses, world) {
    const B = F.balloons;
    if (clock >= B.from) {
      const dropX = CONFIG.player.x + CONFIG.present.releaseOffset.x;
      // Roll while the house is still in front of the sled (and never off
      // the right edge), so the lift-off plays out in view.
      const rollX = Math.min(dropX + B.lead, v.dx0 + v.dw - 60);
      for (const h of houses) {
        if (h._balloonRolled || h.liftT !== null || h._beamTarget) continue;
        if (h.zone.right < rollX) {
          h._balloonRolled = true;
          if (rng() < B.chance) {
            h._balloons = true;
            // Fit the lift into the remaining approach; cap the rise speed
            // so a fast phase shortens the travel instead of whooshing.
            const budget = Math.max(0.7, (h.x - dropX) / Math.max(60, world));
            const liftDur = Math.min(B.liftMax, Math.max(B.liftMin, budget - B.pop - B.hold - 0.25));
            const full = Math.max(280, (h._tlY - v.dy0) + B.pad);
            balloons.push({ h, t: 0, liftDur, rise: Math.min(full, liftDur * B.maxRiseV), started: false });
          }
        }
      }
    }
    for (let i = balloons.length - 1; i >= 0; i--) {
      const b = balloons[i];
      b.t += dt;
      const h = b.h;
      if (!b.started && b.t >= B.pop + B.hold) {
        b.started = true;
        if (h.liftT === null) {
          h.liftT = 0;
          h.liftDur = b.liftDur;
          h.liftRise = b.rise;
          h.liftMode = 'up';
        }
      }
      // The bunch rides the chimney: the house scrolls and lifts underneath it.
      b.x = h.x;
      b.y = h.zone.top + 10;
      if ((h.liftT !== null && h.liftK >= 1) || h.x < v.dx0 - 260) balloons.splice(i, 1);
    }
  }

  // A beaming UFO's scripted beat: swoop to the hover point over its house
  // (tracking it as the world scrolls), hold with the cone on while the
  // house lifts into the beam, then climb away. The script owns the path, so
  // an immunity shove only squashes the sprite.
  function updateBeamUfo(o, dt, v, world) {
    const B = F.beam;
    const bm = o.beam;
    const h = bm.h;
    bm.t += dt;
    o.vy = 0; o.rotV = 0; o.rot = 0;
    // Target scrolled off: cut the beat short and leave.
    if (h.x < v.dx0 - 200) bm.t = Math.max(bm.t, bm.approach + bm.beamIn + bm.lift);
    if (bm.t < bm.approach) {
      const k = bm.t / bm.approach;
      const e = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) * (-2 * k + 2)) / 2;
      o.x = bm.x0 + (h.x - bm.x0) * e;
      o.laneY = bm.y0 + (bm.hoverY - bm.y0) * e;
      o.offY = 0;
      return;
    }
    const th = bm.t - bm.approach;
    if (th < bm.beamIn + bm.lift) {
      o.x = h.x;
      o.laneY = bm.hoverY;
      o.offY = Math.sin(o.age * 3.1) * 5;
      if (th >= bm.beamIn && !bm.started) {
        bm.started = true;
        if (h.liftT === null) {
          const def = Assets.sprite(o.key);
          const bottom = bm.hoverY + (def ? def.fh * o.scale * 0.28 : 40);
          h.liftT = 0;
          h.liftDur = bm.lift;
          h.liftRise = Math.max(40, h.zone.top - bottom);
          h.liftMode = 'beam';
        }
      }
      return;
    }
    if (!bm.departing) { bm.departing = true; bm.departY = bm.hoverY; }
    const td = th - bm.beamIn - bm.lift;
    const e = Math.min(1, td / B.depart);
    o.laneY = bm.departY - B.departClimb * e * e;
    o.x -= world * 0.35 * dt;
    o.offY = 0;
    if (td >= B.depart || o.laneY < v.dy0 - F.despawnMargin) bm.done = true;
  }

  // The beam cone: a translucent trapezoid, warm white, drawn in code from
  // the UFO's belly down to the roof. It fades in over beamIn and thins away
  // as the house lifts.
  function drawBeam(ctx, o, y) {
    const B = F.beam;
    const bm = o.beam;
    const h = bm.h;
    const th = bm.t - bm.approach;
    if (th < 0 || bm.done) return;
    const def = Assets.sprite(o.key);
    const kIn = Math.min(1, th / bm.beamIn);
    const fade = h.liftT !== null ? 1 - h.liftK : 1;
    const alpha = B.alpha * kIn * fade;
    if (alpha <= 0.003) return;
    const topW = def ? def.fw * o.scale * 0.24 : 60;
    const ufoBottom = y + (def ? def.fh * o.scale * 0.28 : 40);
    const botW = h.fw * h.s * 0.7;
    const botY = h.zone.top + h.fh * h.s * 0.35;
    const cx = h.x;
    const g = ctx.createLinearGradient(0, ufoBottom, 0, botY);
    g.addColorStop(0, `rgba(255, 243, 214, ${alpha})`);
    g.addColorStop(1, `rgba(255, 243, 214, ${alpha * 0.45})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(o.x - topW / 2, ufoBottom);
    ctx.lineTo(o.x + topW / 2, ufoBottom);
    ctx.lineTo(cx + botW / 2, botY);
    ctx.lineTo(cx - botW / 2, botY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  return {
    get list() { return list; },
    get nextIn() { return Math.max(0, nextAt - clockNow); },
    get sinceSpawn() { return sinceSpawn; },
    get seed() { return baseSeed; },
    rect,
    centre,

    update(dt, clock, v, houses, world, refX, refY) {
      clockNow = clock;
      sinceSpawn += dt;

      if (clock >= F.phases[0].at && clock >= nextAt) {
        if (trySpawn(clock, v, houses, world)) {
          const ph = F.phases[phaseAt(clock) - 1];
          nextAt = clock + Math.max(0.4, ph.gap + (rng() * 2 - 1) * ph.jitter);
          sinceSpawn = 0;
        } else {
          nextAt = clock + 0.3; // a fairness hold: retry shortly
        }
      }

      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        o.age += dt;

        if (o.type === 'ufo') {
          if (o.beam) {
            updateBeamUfo(o, dt, v, world);
          } else {
            // Enters from the top, crosses the frame once, leaves below.
            const intro = introFactor('ufo', clock);
            o.x -= world * F.ufoPath.vx * intro * dt;
            o.laneY += world * F.ufoPath.vy * intro * dt;
          }
        } else {
          o.x -= screenSpeed(o.type, clock, world) * dt;
        }

        // Lane movement, per the brief: duo bobs, eve drifts slowly, the
        // nimbus weaves, buzz shifts on a slight sine, ariel floats up
        // across her pass. Everyone else holds their lane. On top of that the
        // difficulty weave sways everything, wider and faster as the ramp
        // climbs. offY is recomputed fresh each frame so it never accumulates.
        const m = F.types[o.type];
        let off = 0;
        if (m.sine) {
          off = Math.sin(o.age * ((Math.PI * 2) / m.sine.period) + o.phase) * m.sine.amp;
        } else if (m.rise) {
          const total = Math.max(1, o.x0 - (v.dx0 - F.despawnMargin));
          const k = Math.min(1, (o.x0 - o.x) / total);
          off = -m.rise * k;
        }
        if (!o.beam) {
          const d = driftAt(clock);
          if (d.amp > 0.01) off += Math.sin(o.age * ((Math.PI * 2) / d.period) + o.phase) * d.amp;
        }
        o.offY = off;

        // Shove physics (immunity kick), decaying.
        o.laneY += o.vy * dt;
        o.vy *= Math.max(0, 1 - 2.2 * dt);
        o.rot += o.rotV * dt;
        o.rotV *= Math.max(0, 1 - 3 * dt);
        o.squash = Math.max(0, o.squash - dt);
        o.shoveCd = Math.max(0, o.shoveCd - dt);

        // A moment of quiet after a near miss: passing the sled close but
        // clean holds the next spawn. Harmless scenery (the UFO) never holds.
        if (!o.crossed && o.x < refX && !F.types[o.type].harmless) {
          o.crossed = true;
          const r = rect(o);
          const nx = Math.max(r.x, Math.min(refX, r.x + r.w));
          const ny = Math.max(r.y, Math.min(refY, r.y + r.h));
          if (Math.hypot(nx - refX, ny - refY) < F.hitR + F.nearMiss.r) {
            nextAt = Math.max(nextAt, clock + F.nearMiss.hold);
          }
        }

        if ((o.beam && o.beam.done) ||
            o.x < v.dx0 - F.despawnMargin ||
            o.laneY > v.dy0 + v.dh + F.despawnMargin ||
            o.laneY < v.dy0 - F.despawnMargin) {
          list.splice(i, 1);
        }
      }

      updateBalloons(dt, clock, v, houses, world);
    },

    // Immune touch: kick the obstacle away from the rig with a squash.
    // Fires once per cooldown window so a single overlap squashes once.
    shove(o, rigY) {
      if (o.shoveCd > 0) return false;
      o.shoveCd = F.shove.cooldown;
      const dir = o.laneY + o.offY >= rigY ? 1 : -1;
      o.vy = dir * F.shove.kick;
      o.rotV = dir * 6;
      o.squash = F.shove.squash;
      return true;
    },

    draw(ctx, t) {
      // Balloons first: they ride the house chimney, behind the obstacles.
      // The bunch pops in over `pop` seconds and fades with its house.
      for (const b of balloons) {
        const p = Math.min(1, b.t / F.balloons.pop);
        const grow = 1 - (1 - p) * (1 - p);
        const alpha = b.h.liftT !== null ? Math.max(0, 1 - b.h.liftK * b.h.liftK) : 1;
        if (alpha <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = alpha;
        Assets.draw(ctx, 'props.balloons', 0, b.x, b.y, F.balloons.scale * grow);
        ctx.restore();
      }

      for (const o of list) {
        const y = o.laneY + o.offY;
        const k = o.squash > 0 ? o.squash / F.shove.squash : 0;
        const scaleX = 1 + 0.3 * k;
        const scaleY = 1 - 0.45 * k;
        // Animated WebPs are frame-picked from the decoded frames in
        // assets.js by o.age; the drone and the UFO are stills.
        if (o.beam) drawBeam(ctx, o, y);
        Assets.draw(ctx, o.key, o.age, o.x, y, o.scale, { rot: o.rot, scaleX, scaleY });
      }
    },

    // Phase jump keys (debug): clear the sky and reseed so the same key from
    // the same seed replays the same pattern.
    jumpTo(idx, clock) {
      rng = mulberry32((baseSeed ^ Math.imul(idx, 0x9E3779B9)) >>> 0);
      list = [];
      balloons = [];
      nextAt = clock + 0.6;
      sinceSpawn = 999;
    },

    reset() {
      reseed(true);
      list = [];
      balloons = [];
      clockNow = 0;
      nextAt = F.phases[0].at;
      sinceSpawn = 999;
    },
  };
}
