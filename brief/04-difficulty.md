# 04 · Difficulty and the obstacle ramp

The run has no fixed length. It ends when the sled hits something, and it is capped at 120 seconds. The targets:

| Player | Typical run |
|---|---|
| First go, hasn't played it before | 15 to 25 s |
| Plays it a few times, gets the drop timing | **30 s median** |
| Good: plays it several times, learns the lanes | 60 to 90 s |
| Very good, on a good run | 100 to 120 s (the cap) |

So the median run should feel short and the ceiling should feel reachable. If a first-timer is dying in 4 seconds, phase 1 is too hard. If nobody ever passes 45 seconds, the top phases are arriving too fast.

## What ends a run

- **Nothing costs points, because there are none.** The only number the game keeps is gifts delivered: one present through a chimney is one. Birds were cut and must never spawn.
- **Every flying obstacle below ends the run** on contact: drone, EVE, Buzz, the carpet, the catbus, the nimbus, and the UFO body. That is the whole difficulty budget: one mistake is the end, so hitboxes are forgiving (below).
- On the hit frame, swap the rig for `cast.sled_dog_crash` and run the results card. No death animation, no respawn.

## The ramp

Time is elapsed run time. Weights are relative chances when a spawn is due.

| Phase | Clock | Obstacles allowed (weight) | Gap between spawns | World speed |
|---|---|---|---|---|
| 0 · warm-up | 0 to 6 s | none | — | 340 px/s |
| 1 · drones | 6 to 20 s | drone (100) | 3.0 s (2.7 to 3.3) | 340 → 370 |
| 2 · EVE | 20 to 30 s | drone 75, EVE 25 | 2.6 s (2.3 to 2.9) | 370 → 420 |
| 3 · UFO | 30 to 45 s | drone 55, EVE 25, UFO 10 | 2.4 s (2.1 to 2.7) | 420 → 470 |
| 4 · Buzz | 45 to 60 s | drone 40, EVE 25, UFO 10, Buzz 25 | 2.1 s (1.8 to 2.4) | 470 → 510 |
| 5 · carpet | 60 to 75 s | drone 30, EVE 20, UFO 10, Buzz 20, carpet 20 | 1.9 s (1.6 to 2.2) | 510 → 550 |
| 6 · nimbus | 75 to 90 s | drone 25, EVE 15, UFO 10, Buzz 15, carpet 20, nimbus 15 | 1.7 s (1.4 to 2.0) | 550 → 590 |
| 7 · catbus | 90 to 120 s | drone 20, EVE 12, UFO 10, Buzz 12, carpet 18, nimbus 14, catbus 14 | 1.5 s (1.3 to 1.8) | 590 → 620 |

Rules the table doesn't show:

- **Change one thing at a time.** A new obstacle joins at the start of its phase and the phase before it is where the player learns it: the new one always arrives *slower* than the world speed for its first 10 seconds, so it reads before it threatens.
- **The order is fixed and it is the difficulty curve:** drone, EVE, Buzz, carpet, nimbus, catbus. The nimbus weaves and the catbus is huge, so they come after the player has learned to read a lane.
- **The UFO is the exception to the order.** It joins early, at 30 seconds, because it is slow and crossing, and it is the one obstacle that announces itself. It carries a low weight (10) in every phase after that.
- **Balloons start early, at 15 seconds,** as a house beat rather than an obstacle: they are scenery, and having them appear while the player is still learning keeps the middle distance alive.
- **Never ramp on a curve the player can't read.** The world speed only ever goes up, never down, and never jumps more than 8 percent at a phase boundary. Everything else about difficulty is spawn rhythm.

## Fairness rules, which matter more than the numbers above

These are what separate "hard" from "unfair", and a player can feel every one of them.

- **Nothing spawns inside the sled's flight band.** The band is roughly y 300 to 620 on a 1080 frame. Obstacles appear above or below it and only drift into it once they are on screen, so a hit is always a choice the player could have avoided.
- **Minimum 1.1 seconds of warning.** From the frame an obstacle first touches the right edge to the frame its hitbox can reach the sled's x, there must be at least 1.1 s at the current speed. At 620 px/s that means spawning at least 680 px off-screen to the right.
- **One safe corridor at all times.** At least one 120 px tall gap must exist across the band, all the way from the right edge to the sled. Never kill the player with geometry that has no answer.
- **No same-lane clustering.** Two obstacles in the same vertical lane must be at least 240 px apart. Pairs are allowed; a wall is not.
- **A moment of quiet after a near miss.** When an obstacle passes within 40 px of the sled without a hit, hold the next spawn an extra 0.4 s. That is the beat where the game feels generous.
- **The first 6 seconds are empty.** The player is learning that presents fall straight down. Nothing to dodge yet.

## Hitboxes

Author the hitbox as a fraction of the sprite's own box, centred, never as the full image. The art has breathing room built into it and the player is watching the silhouette, not the pixels.

| Obstacle | Hitbox fraction | Notes |
|---|---|---|
| drone | 0.72 | as already built |
| EVE | 0.58 | tall and narrow, so use her body, not her arms |
| Buzz | 0.60 | wings are excluded |
| carpet | 0.80 wide, 0.55 tall | it is a rug: forgiving vertically |
| catbus | 0.78 | the legs are part of it |
| nimbus | 0.62 | exclude the tail of the cloud |
| UFO | 0.70 | the rim counts, the lights do not |

## Draw sizes

The sprites are authored larger than they are drawn. On a 1920x1080 logical frame:

- drone: 260 x 220 (as now)
- EVE: 240 tall
- Buzz: 200 tall
- carpet: 260 wide
- catbus: 300 wide
- nimbus: 330 tall
- UFO: 300 wide

## The two late flourishes

Both are cosmetic, both are in the top phases only, and neither can hurt the player.

- **UFO beams a house (from 60 s).** When a UFO spawns, it picks a house 600 to 900 px ahead. After 0.6 s it draws a soft cone down to that house, the house lifts 120 px over 1.2 s while fading, and the house stops being a drop target for its pass. The UFO then flies on. The beam is drawn in code as a translucent trapezoid, warm white, 18 percent opacity, with a soft edge: do not generate it as art.
- **A house releases balloons (from 15 s).** Each house that scrolls past has a 15 percent chance to release `props.balloons` after it leaves the drop window. The balloons rise at 60 px/s while drifting left at world speed, and are gone once off screen. They are scenery: no collision, no score.

## How the tuning gets checked

**Brendan does the testing, not KIMI.** Do not run automated playtests, do not script bots, and do not spend time self-testing: hand the build over and wait for the report. What KIMI owes the tester is the ability to reach any phase instantly instead of surviving 90 seconds first:

- A debug overlay on `D` showing phase, elapsed time, world speed and the next spawn countdown.
- Phase jump keys, `1` to `7`, which set the run clock to the start of that phase and reseed the spawner. Tuning a phase should take one keypress, not a run.
- A seeded RNG per run so a pattern that broke something can be reproduced exactly from the same seed.

When the tester reports, the fix is one number at a time:

- dying before 15 s → widen phase 1 and 2 gaps by 0.4 s
- dying around 20 to 35 s → the UFO weight or the EVE bob is the suspect, not the gap
- stuck around 45 to 60 s → look at the Buzz overspeed first, then the gap
- nobody getting past 75 s → the nimbus weave amplitude is usually the problem, not the density
- dying instantly at 90 s → the catbus telegraph is too short

Change one number, ask for another playtest. A difficulty pass that changes four things cannot be read.

## Implementation notes

- All the numbers above live in `src/config.js` as one `difficulty` object: phase gates, weights, gap ranges, speed curve, hitbox fractions. No magic numbers in the game loop.
- Seed the run's RNG. Two runs from the same seed must spawn the same sequence, so a bad pattern can be reproduced instead of argued about.
- Tunable in one place, measured in one place: a debug overlay (key `D`) showing phase, elapsed time, world speed and the next spawn countdown makes tuning possible in a minute instead of an hour.
