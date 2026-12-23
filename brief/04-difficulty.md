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
| 1 · drones | 6 to 25 s | drone (100) | 3.0 s (2.6 to 3.4) | 340 → 380 |
| 2 · EVE | 25 to 45 s | drone 70, EVE 30 | 2.4 s (2.1 to 2.7) | 380 → 430 |
| 3 · Buzz | 45 to 70 s | drone 40, EVE 30, Buzz 30 | 2.0 s (1.7 to 2.3) | 430 → 490 |
| 4 · carpet | 70 to 95 s | drone 25, EVE 20, Buzz 25, carpet 30 | 1.8 s (1.5 to 2.1) | 490 → 540 |
| 5 · catbus | 95 to 115 s | drone 20, EVE 15, Buzz 20, carpet 25, catbus 20 | 1.6 s (1.4 to 1.9) | 540 → 590 |
| 6 · UFO | 115 to 120 s | as phase 5, plus UFO 10 | 1.5 s (1.3 to 1.7) | 590 → 620 |

Two rules the table doesn't show:

- **Change one thing at a time.** A new obstacle joins at the start of its phase and the phase before it is where the player learns it: the new one always arrives *slower* than the world speed for its first 10 seconds, so it reads before it threatens.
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

- **UFO beams a house (phase 6).** When a UFO spawns, it picks a house 600 to 900 px ahead. After 0.6 s it draws a soft cone down to that house, the house lifts 120 px over 1.2 s while fading, and the house stops being a drop target for its pass. The UFO then flies on. The beam is drawn in code as a translucent trapezoid, warm white, 18 percent opacity, with a soft edge: do not generate it as art.
- **A house releases balloons (phase 5 and up).** Each house that scrolls past has a 15 percent chance to release `props.balloons` after it leaves the drop window. The balloons rise at 60 px/s while drifting left at world speed, and are gone once off screen. They are scenery: no collision, no score.

## How to know the tuning is right

Log every run with `{ duration_s, phase_at_death, obstacle_that_hit }` to the console in dev builds, play 20 runs, and read the distribution rather than the average:

- median under 20 s → phase 1 and 2 gaps are too tight, widen them by 0.4 s
- median over 40 s → the phase gates are too generous, pull each phase 10 s earlier
- deaths clustering on one obstacle → widen that obstacle's gap by 0.3 s and shrink its hitbox by 0.05
- nobody passing 60 s → the speed ramp is the problem, not the spawn rate; flatten it by 20 percent

Change one number, re-measure. A difficulty pass that changes four things at once cannot be read.

## Implementation notes

- All the numbers above live in `src/config.js` as one `difficulty` object: phase gates, weights, gap ranges, speed curve, hitbox fractions. No magic numbers in the game loop.
- Seed the run's RNG. Two runs from the same seed must spawn the same sequence, so a bad pattern can be reproduced instead of argued about.
- Tunable in one place, measured in one place: a debug overlay (key `D`) showing phase, elapsed time, world speed and the next spawn countdown makes tuning possible in a minute instead of an hour.
