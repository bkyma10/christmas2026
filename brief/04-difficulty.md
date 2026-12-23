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

- **Nothing costs points, because there are none.** The only number the game keeps is gifts delivered: one present through a chimney is one.
- **Every obstacle below ends the run** on contact. That is the whole difficulty budget: one mistake is the end, so hitboxes are forgiving (below).
- On the hit frame, swap the rig for `cast.sled_dog_crash` and run the results card. No death animation, no respawn.

## The obstacle set

Ten flyers, all animated except the drone, all facing left because the sled comes from the left. Every one is an animated WebP with alpha, and each animation loops on its own clock at the fps in the manifest: do not retime them.

| Key | What it is | Frames | fps | Loop |
|---|---|---|---|---|
| `drone` | the original drone, unchanged | 1 | — | still |
| `nemo` | clownfish, small and quick | 22 | 7 | 3.1 s |
| `duo` | green owl, bobs as it flies | 44 | 12 | 3.7 s |
| `eve` | white robot, hovers and drifts | 24 | 11 | 2.2 s |
| `carpet` | two riders on a flying rug, wide and slow | 19 | 14 | 1.4 s |
| `kiki` | girl on a broom, wide and fast | 2 | 8 | 0.25 s |
| `nimbus` | rider on a cloud, weaves | 7 | 15 | 0.5 s |
| `ariel` | mermaid with bubbles, floats up | 17 | 5 | 3.4 s |
| `buzz` | two figures flying, fast | 4 | 8 | 0.5 s |
| `catbus` | the big one | 3 | 8 | 0.4 s |

## The ramp

Time is elapsed run time. Weights are relative chances when a spawn is due. One new obstacle every eleven seconds: that is fast enough to keep a run interesting and slow enough that the player reads each one before the next arrives.

| Phase | Clock | Obstacles allowed (weight) | Gap between spawns | World speed |
|---|---|---|---|---|
| 0 · warm-up | 0 to 6 s | none | — | 340 px/s |
| 1 · drone | 6 to 17 s | drone (100) | 3.0 s (2.7 to 3.3) | 340 → 360 |
| 2 · nemo | 17 to 28 s | drone 65, nemo 35 | 2.8 s (2.5 to 3.1) | 360 → 390 |
| 3 · duo | 28 to 39 s | drone 50, nemo 28, duo 22 | 2.6 s (2.3 to 2.9) | 390 → 420 |
| 4 · eve | 39 to 50 s | drone 42, nemo 22, duo 18, eve 18 | 2.4 s (2.1 to 2.7) | 420 → 450 |
| 5 · carpet | 50 to 61 s | drone 36, nemo 18, duo 15, eve 15, carpet 16 | 2.2 s (1.9 to 2.5) | 450 → 480 |
| 6 · kiki | 61 to 72 s | drone 31, nemo 15, duo 13, eve 13, carpet 14, kiki 14 | 2.0 s (1.7 to 2.3) | 480 → 510 |
| 7 · nimbus | 72 to 83 s | drone 27, nemo 13, duo 11, eve 11, carpet 12, kiki 13, nimbus 13 | 1.85 s (1.6 to 2.1) | 510 → 540 |
| 8 · ariel | 83 to 94 s | drone 24, nemo 11, duo 10, eve 10, carpet 11, kiki 11, nimbus 12, ariel 11 | 1.7 s (1.45 to 1.95) | 540 → 565 |
| 9 · buzz | 94 to 105 s | drone 20, nemo 10, duo 9, eve 9, carpet 9, kiki 10, nimbus 10, ariel 10, buzz 13 | 1.6 s (1.4 to 1.8) | 565 → 590 |
| 10 · catbus | 105 to 120 s | drone 17, nemo 8, duo 8, eve 8, carpet 8, kiki 9, nimbus 9, ariel 9, buzz 12, catbus 12 | 1.5 s (1.3 to 1.7) | 590 → 620 |

Rules the table doesn't show:

- **The order is the difficulty curve.** Small and simple first, wide or fast later, the big one last: nemo, duo, eve, carpet, kiki, nimbus, ariel, buzz, catbus. Nothing arrives that the player has not had a phase of practice for.
- **Change one thing at a time.** A new obstacle joins at the start of its phase and arrives *slower* than the world speed for its first ten seconds, so it reads before it threatens.
- **The world speed only ever goes up**, never down, and never jumps more than 8 percent at a phase boundary. Everything else about difficulty is spawn rhythm.

## How each one moves

- `drone`, `nemo`, `duo`, `eve`, `carpet`, `ariel` hold their lane; eve drifts slowly, duo bobs, ariel floats up 30 px across her pass.
- `nemo` adds 60 px/s on top of world speed.
- `kiki` adds 100 px/s and is wide: it closes faster than it looks.
- `nimbus` weaves: sine path, 40 px amplitude, 1.6 s period.
- `buzz` adds 120 px/s with a slight 20 px sine, so it both closes fast and shifts lane.
- `catbus` is large and needs a 1.2 s telegraph before it can reach the sled.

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
| nemo | 0.70 | the fins are extra |
| duo | 0.65 | the feet are extra |
| eve | 0.58 | her body, not her arms |
| carpet | 0.75 | a rug: forgiving, and it is wide |
| kiki | 0.70 | exclude the bristle tail and the bag |
| nimbus | 0.62 | exclude the tail of the cloud |
| ariel | 0.60 | her body, not the bubbles |
| buzz | 0.65 | the wings are excluded |
| catbus | 0.78 | the legs and whiskers are part of it |

## Draw sizes

Drawn sizes on a 1920x1080 logical frame, keeping each sprite's aspect ratio:

- drone: 260 x 220 (as now)
- nemo: 220 tall
- duo: 200 tall
- eve: 210 tall
- carpet: 300 wide
- kiki: 300 wide (548 x 284 source, 1.93:1)
- nimbus: 200 tall (148 x 146 source)
- ariel: 245 tall
- buzz: 300 wide (458 x 286 source)
- catbus: 320 wide

## How the tuning gets checked

**Brendan does the testing, not KIMI.** Do not run automated playtests, do not script bots, and do not spend time self-testing: hand the build over and wait for the report. What KIMI owes the tester is the ability to reach any phase instantly instead of surviving 105 seconds first:

- A debug overlay on `D` showing phase, elapsed time, world speed and the next spawn countdown.
- Phase jump keys, `1` to `10`, which set the run clock to the start of that phase and reseed the spawner. Tuning a phase should take one keypress, not a run.
- A seeded RNG per run so a pattern that broke something can be reproduced exactly from the same seed.

When the tester reports, the fix is one number at a time:

- dying before 15 s → widen phase 1 and 2 gaps by 0.4 s
- dying around 20 to 35 s → the nemo overspeed or the duo bob is the suspect, not the gap
- stuck around 50 to 65 s → look at the kiki overspeed first, then the gap
- nobody getting past 80 s → the nimbus weave amplitude is usually the problem, not the density
- dying instantly at 105 s → the catbus telegraph is too short

Change one number, ask for another playtest. A difficulty pass that changes four things cannot be read.

## Implementation notes

- All the numbers above live in `src/config.js` as one `difficulty` object: phase gates, weights, gap ranges, speed curve, hitbox fractions. No magic numbers in the game loop.
- Obstacles are animated WebP files. Play each one at its own fps from the manifest and loop it; do not retime them to the world speed, and do not scale them non-uniformly.
- Seed the run's RNG. Two runs from the same seed must spawn the same sequence, so a bad pattern can be reproduced instead of argued about.
- A debug overlay (key `D`) showing phase, elapsed time, world speed and the next spawn countdown makes tuning possible in a minute instead of an hour.
