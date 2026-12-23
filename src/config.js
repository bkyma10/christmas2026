// src/config.js
// Every tuning number, the palette, layout constants. Copy lives in content.js.

export const CONFIG = {
  design: { w: 1920, h: 1080 },

  // Sampled from ui/desktop/*.png (the 14-colour palette is not shipped in the pack).
  palette: {
    paper: '#FDF8F0',      // cream card / text on dark
    ink: '#22303F',        // text on light
    red: '#B33A3A',        // primary button felt
    redDark: '#7E2A2A',    // button offset shadow
    goldStitch: '#E0A451', // stitch on felt
    gold: '#E8C15A',       // score numbers / star / shield (spec)
    copper: '#C4783C',     // hairlines, secondary stitch, numbers on cream
    sand: '#EDE4D3',       // tiles / secondary fills
    slate: '#414C58',      // hint pill ink, soft darks
    slateMid: '#5C6B7D',   // HUD chip labels (spec)
    skyTop: '#D8DFE1',
    skyMid: '#B6CFE0',
    skyLow: '#C9D8E1',
    creamWash: '#FDFAF4',  // baked fog / bottom wash
    fog: '#A6ADB3',
  },

  fonts: {
    display: '"Fraunces", Georgia, "Times New Roman", serif',
    body: '"Nunito", -apple-system, "Helvetica Neue", Arial, sans-serif',
  },

  // Title screen layout, measured from ui/desktop/01_title.png.
  title: {
    textBandY: 199,        // vertical centre of the title band
    textWidth: 920,        // fit the title to this width
    rig: { x: 824, y: 690, scale: 0.47, bobAmp: 6, bobSpeed: 2.1, tiltDeg: 2 }, // x centres the rig at 960: its pivot is 0.2944 of the 1121px cell, dog extends right; scale is 20% under the design measure so the couple matches the game rig
    button: { w: 394, h: 90, cx: 960, cy: 806 },
    pill: { h: 58, centerY: 95, rightMargin: 60 },
    iconGap: 11,
  },

  // Icon controls (assets/icons/svg via ui/icons.js), per assets/icons/README.md.
  ui: {
    iconSize: 65,        // desktop control diameter, design px
    helpSize: 44,        // the help glyph only ever ships at 44
    iconFloorCss: 44,    // never smaller than this on screen at any window scale
    idleAlpha: 0.3,      // untouched HUD controls sit at 30% until first use
    pressScale: 0.94,    // pressed state
    mobileCssWidth: 768, // below this window width the title swaps the text pill for the help icon
  },

  // Music bed + SFX mix (src/systems/audio.js). The bed is mastered at
  // -19 LUFS, so these are levels, not boosts: nothing here goes above 1.
  audio: {
    xfade: 1.5,   // loop crossfade in seconds; the track fades out at the end, so a hard restart would drop to silence
    duck: 0.6,    // music level while a bell, thud or chime plays, back up within a second
    quiet: 0.6,   // music level under the crash still and the results card
  },

  // World (used from the game scene onward; numbers from brief/01-kimi-brief.md).
  // World speed comes from the difficulty curve below, not from this section.
  world: {
    groundY: 1010,          // visible ground line: row bases and present landings tuck just under the front snowbank ridge (its top sits at ~1000)
    parallax: { hills: 0.15, village: 0.4, houses: 1.0, clouds: 0.08, snowbank: 1.2, backTrees: 0.8, frontTrees: 1.2 },
    treeScale: 0.5,         // decor row scale: manifest cells are 2x on-screen size
    houseScale: 0.41,       // gameplay houses, 82% of the first pass, one shared factor for all three
    houseSpacingMin: 700,
    houseSpacingMax: 900,
    houseGapMin: 380,
  },

  player: {
    x: 480,
    yMin: 200,          // keeps 140px clear of the top HUD
    yMax: 820,
    startY: 520,
    scale: 0.4,         // rig draw scale (manifest cells are ~2x on-screen size)
    lerp: 0.18,         // spring stiffness toward the input target
    maxClimb: 900,      // px/s
    accel: 4200,        // px/s^2
    tiltMaxDeg: 9,      // extra tilt from vertical speed, on top of the bob
    dragThreshold: 8,   // px of travel before a press counts as a drag
    // The run-ending tumble: the rig tips forward into the snow, the world
    // eases to a stop, and at the landing frame it cuts to the crash still.
    tumble: { rotMax: 0.5, fallTime: 0.5, slide: 130, landY: 1010 }, // tips forward and drops to the ground line, where the crash still takes over
    crash: { cardDelay: 0.9 }, // beat on the crash still before the results card rises
  },

  present: {
    cooldown: 0.32,
    fallStart: 420,     // px/s straight down on release (clearance rules: no horizontal carry)
    fallAccel: 300,     // px/s^2
    scale: 0.5,         // draw scale for the falling present
    releaseOffset: { x: 68, y: -136 }, // from the rig anchor (runners' bottom centre), at rig scale 0.4
  },

  shadow: { xOff: 24, y: 1010, rx: 88, ry: 13 }, // soft ellipse on the snow under the rig, on the world ground line

  // Screen-space snow in three depths; the front layer is pre-blurred.
  snow: {
    far: { count: 90, r: [1.5, 3], v: [55, 95], alpha: 0.5, scrollFactor: 0.1 },
    near: { count: 60, r: [3, 5.5], v: [110, 170], alpha: 0.8, scrollFactor: 0.25 },
    front: { count: 10, r: [9, 14], v: [220, 320], alpha: 0.85, scrollFactor: 0.6 },
    wind: -30,          // px/s base leftward drift
  },

  // Difficulty: the obstacle ramp (brief/04-difficulty.md). Phase gates,
  // weights, gaps, the world-speed curve, per-type hitboxes, draw sizes and
  // movement. Everything the spawner needs lives in this one object; the run
  // RNG is seeded so a pattern can be reproduced.
  difficulty: {
    runCap: 120,              // s; past the cap the final phase just holds
    corridor: 120,            // one safe gap this tall must survive across the lane range
    laneGap: 240,             // same-lane vertical separation between obstacles
    laneWindow: 480,          // horizontal window the lane gap applies within
    nearMiss: { r: 40, hold: 0.4 }, // a pass this close past the hit circle buys quiet
    hitR: 105,                // rig hit circle around the rig reference point
    warning: 1.1,             // s from first touching the right edge to reaching the sled
    // World speed by run clock, piecewise linear; it only ever rises, and
    // never jumps more than 8% at a boundary.
    speed: [[0, 340], [6, 340], [17, 360], [28, 390], [39, 420], [50, 450], [61, 480], [72, 510], [83, 540], [94, 565], [105, 590], [120, 620]],
    // Spawn phases: at = clock start (s), gap/jitter in s, w = weights. One
    // new type joins per phase, in the brief's order (the difficulty curve).
    phases: [
      { at: 6,   gap: 3.0,  jitter: 0.3,  w: { drone: 100 } },
      { at: 17,  gap: 2.8,  jitter: 0.3,  w: { drone: 65, nemo: 35 } },
      { at: 28,  gap: 2.6,  jitter: 0.3,  w: { drone: 50, nemo: 28, duo: 22, ufo: 10 } },
      { at: 39,  gap: 2.4,  jitter: 0.3,  w: { drone: 42, nemo: 22, duo: 18, eve: 18, ufo: 10 } },
      { at: 50,  gap: 2.2,  jitter: 0.3,  w: { drone: 36, nemo: 18, duo: 15, eve: 15, carpet: 16, ufo: 10 } },
      { at: 61,  gap: 2.0,  jitter: 0.3,  w: { drone: 31, nemo: 15, duo: 13, eve: 13, carpet: 14, kiki: 14, ufo: 10 } },
      { at: 72,  gap: 1.85, jitter: 0.25, w: { drone: 27, nemo: 13, duo: 11, eve: 11, carpet: 12, kiki: 13, nimbus: 13, ufo: 10 } },
      { at: 83,  gap: 1.7,  jitter: 0.25, w: { drone: 24, nemo: 11, duo: 10, eve: 10, carpet: 11, kiki: 11, nimbus: 12, ariel: 11, ufo: 10 } },
      { at: 94,  gap: 1.6,  jitter: 0.2,  w: { drone: 20, nemo: 10, duo: 9, eve: 9, carpet: 9, kiki: 10, nimbus: 10, ariel: 10, buzz: 13, ufo: 10 } },
      { at: 105, gap: 1.5,  jitter: 0.2,  w: { drone: 17, nemo: 8, duo: 8, eve: 8, carpet: 8, kiki: 9, nimbus: 9, ariel: 9, buzz: 12, catbus: 12, ufo: 10 } },
    ],
    // Per type: hit = hitbox fraction of its own drawn box (centred), drawW =
    // drawn width on the 1920 frame (height follows the sprite's aspect).
    // Movement: boost = px/s on top of world speed, sine = vertical wobble,
    // rise = a steady climb across the pass, telegraph = longer warning
    // before it can reach the sled. The brief quantifies nimbus and buzz;
    // duo's bob and eve's drift sizes are our pick.
    types: {
      drone:  { hit: 0.72, drawW: 260 },
      nemo:   { hit: 0.70, drawW: 220, boost: 60 },
      duo:    { hit: 0.65, drawW: 200, sine: { amp: 10, period: 2.2 } },
      eve:    { hit: 0.58, drawW: 200, sine: { amp: 8, period: 3.5 } },
      carpet: { hit: 0.75, drawW: 300 },
      kiki:   { hit: 0.70, drawW: 300, boost: 100 },
      nimbus: { hit: 0.62, drawW: 200, sine: { amp: 40, period: 1.6 } },
      ariel:  { hit: 0.60, drawW: 240, rise: 30 },
      buzz:   { hit: 0.65, drawW: 300, boost: 120, sine: { amp: 20, period: 1.8 } },
      catbus: { hit: 0.78, drawW: 340, telegraph: 1.2 },
      ufo:    { hit: 0.70, drawW: 240, harmless: true }, // scenery: crosses and beams houses, never ends a run
    },
    // The UFO crosses diagonally from the top on fractions of world speed,
    // and from beam.from on it may swoop to a house, hover, beam it up and
    // leave with it. approach/beamIn/depart are seconds; the whole beat is
    // fitted into the house's remaining approach time inside those bounds.
    ufoPath: { vx: 0.95, vy: 0.42 },
    beam: { from: 60, aheadMin: 850, aheadMax: 1600, hover: 150, approach: 1.0, beamIn: 0.25, liftMin: 0.45, liftMax: 1.4, depart: 0.9, departClimb: 620, alpha: 0.18 },
    // A house scrolling past can let a bunch of balloons go; the bunch holds,
    // then lifts the house away. Lead: the release rolls this far ahead of the
    // drop point so it happens in view, clamped inside the drop window.
    balloons: { from: 15, chance: 0.15, scale: 0.22, lead: 1150, pop: 0.35, hold: 0.3, liftMin: 0.8, liftMax: 2.4, maxRiseV: 650, pad: 140 },
    introSlow: { time: 10, factor: 0.85 }, // a newly joined type arrives slower for its first seconds
    lanes: { yMin: 220, yMax: 780 }, // spawn lanes inside the player's movable area (200-820): extremes were unreachable
    // Difficulty weave: every obstacle sways around its lane, amplitude and
    // speed rising linearly across the run (interp by clock over runCap).
    drift: { amp: [0, 30], period: [2.6, 1.4] },
    despawnMargin: 320,       // px beyond the frame before removal
    // The immunity shove: an obstacle touching the sled while the star is up
    // gets kicked aside with a squash instead of ending the run.
    shove: { kick: 340, squash: 0.28, cooldown: 0.35 },
  },

  star: {
    intervalMin: 16,
    intervalMax: 24,
    immunity: 5,            // s, refresh never stacks
    droneSpawnGap: 2,       // never within 2s of a drone spawn
    scale: 0.5,             // draw scale (manifest cells are ~2x on-screen size)
    spinPeriod: 1.2,        // s for the scaleX 1 → -1 → 1 spin
    bob: 4,                 // px vertical bob
    glowR: 210,             // radius of the soft gold glow sprite behind the star / immune sled
    arcR: 165,              // immunity ring radius around the sled
    pickupR: 110,           // pickup radius from a point near the rig centre (tunable, no spec number)
    rigRef: { x: 60, y: -90 }, // that point, as an offset from the rig anchor: pickups, glow and arc measure from it
    // Snow swirling off the rig while immune: specks spiralling out and up.
    swirl: { count: 16, r0: 60, r1: 210, spin: 3.4, grow: 130, rise: 26, size: [2, 5] },
  },

  guide: {
    alpha: 0.32,
    width: 2,
    dash: [6, 10],
    reticleRx: 26,
    reticleRy: 8,
  },

  scoring: { perPresent: 1 }, // a chimney hit counts as one delivered present; the old 20-point rule is gone

  // Results card, measured from ui/desktop/04_results.png: a folded holiday
  // card, greeting on the left page, score + initials + top five on the right.
  // Re-spaced with more air between the sections than the raw measurements.
  results: {
    card:   { x: 216, y: 90, w: 1490, h: 900 }, // vertically centred in the 1080 frame
    foldX:  962,
    left:   { cx: 588 },
    right:  { cx: 1335 },
    risePx: 24,
    riseTime: 0.22,
    countTime: 0.8,       // the score counts up before the caret starts
    wave:     { x: 588, y: 460, scale: 0.70 }, // couple_wave art, left page top
    greeting: { y1: 528, y2: 592, font: 64 },  // two lines: "...Christmas" / "and Happy New Year!"
    body:     { y1: 664, lineH: 40, font: 26, wrapW: 660 },
    signature:{ y: 732, font: 32 },
    newBest:  { y: 184, font: 26 },            // gold line, only on a new best
    score:    { y: 274, font: 96 },
    caption:  { y: 370, font: 15 },
    dividerY: 410, dividerW: 560,
    prompt:   { y: 464, font: 26 },
    hint:     { y: 502, font: 20 },
    slots:    { x: 1183, y: 532, w: 96, h: 120, pitch: 104, font: 64 },
    board:    { headingY: 710, firstY: 752, pitch: 38, rankX: 1121, leftX: 1168, rightX: 1558, font: 24, tileX: 1104, tileW: 471, tileH: 32 },
    button:   { cx: 588, cy: 850, w: 440, h: 100, font: 36 }, // left page, below the signature
    caretBlink: 0.53,
    backdropBlur: 8,    // CSS px: the world frosts over behind the card and button
    backdropVeil: 0.42, // paper veil alpha on top of the blur
  },

  // HUD chips: the content group (pickup icon on the presents chip, big
  // number, small label) centred in the chip both ways.
  hud: {
    margin: 24,       // chips' inset from the view edges
    chipH: 76,
    presentsW: 288,
    bestW: 180,
    iconPx: 43,       // pickup icon height inside the chip
    textGap: 13,      // icon to number
    labelGap: 9,      // number to label
    labelSize: 12,
    valueSize: 38,
    labelDy: 0,       // label nudge from the chip centre line
    valueDy: 0,       // number nudge from the chip centre line
    ctlGap: 14,       // gap between the bottom-right icon controls
  },

  storage: {
    sound: 'icf.sound',
    best: 'icf.best',
    hintsSeen: 'icf.hintsSeen',
    initials: 'icf.initials',
  },

  // The one network dependency: the shared top five (brief §6). This is the
  // publishable key; row-level security limits it to read + insert on the
  // scores table, so shipping it in the client is expected — never ship a
  // service role key.
  supabase: {
    url: 'https://xrryqwlbjmhfwhtnjarw.supabase.co',
    key: 'sb_publishable_tWW_PbJXnXt9iT_m09tgWQ_O-avdt--',
  },
};
