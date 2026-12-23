# Sled & Dog: build brief for KIMI

An endless Christmas arcade game, side-scrolling, gift for Brendan's wife. Pre-rendered 3D-looking sprites on a 2D plane. Read this whole document before writing code.

Companion docs: `content.js` (every string, settled), `plan-v4-survival.md` (the rules and numbers), `assets/README.md` and `assets/manifest.json` (the art contract), `ui-screens.md` (the UI, once the Figma designs land).

## 1. The game in one paragraph

Two of us ride a wooden sleigh pulled by our dog, who is wearing reindeer antlers. The village scrolls past beneath us and we drop presents down chimneys. Every present that lands in a chimney counts one, and that tally is the only number in the game. There is no points scale beyond it. Obstacles arrive and multiply the longer we last, and one hit ends the run, unless a star is glowing: stars give five seconds of immunity. The run ends in a soft tumble, never a failure screen, then the Christmas greeting appears with the three of us waving. The player enters three initials and sees the top five flights from everyone who has played. The tone is warm, gentle, slightly silly.

## 2. Rules

- **No timer. The run is endless and ends only on a hit.**
- **Scoring is one for one.** A present through a chimney is +1. Nothing else counts: stars, near misses, distance and time are worth nothing, and there is no multiplier anywhere. Nothing in the UI, the code or the database carries a points total.
- **Stars:** 5 seconds of immunity, and nothing else. Picking one up while immune refreshes the five seconds, never stacks them.
- **Hit by any flying obstacle:** the run ends. Tumbling sleigh, dog shakes itself off, screen eases to the end card.
- **Birds do not exist in this build.** They were cut. `bird.png` sits in the assets folder as an unused file, it is not in the manifest, and it must never be spawned.
- **Presents are unlimited**, with a 0.32s cooldown between drops. No ammo count, no present cap.
- **HUD shows exactly two numbers:** presents delivered and the current best. No timer, no lives, no meters.

## 3. Tuning, all of it in `src/config.js`

Design resolution 1920x1080 logical units, letterboxed to fit the window. Portrait phones get a "turn your phone sideways" overlay.

- Scroll speed: 280 px/s at start, +90 px/s per minute survived, capped at 520.
- Sled x is fixed at 480. Sled vertical follows pointer or drag with a spring, lerp 0.18, max climb 900 px/s, acceleration 4200 px/s^2. Keyboard: up/down arrows, same spring.
- Sled vertical bounds: 200 to 820. Keep 140px clear of the top HUD.
- Present drop physics: initial velocity = sled velocity + (60 right, 160 down), gravity 1400 px/s^2, drag 0.02, terminal 1900 px/s.
- Landing: enters a house's `dropZone` rect from the manifest, or hits a rooftop or the ground plane.
- House stream: one every 620 to 900 px of scroll. Never two closer than 380px, so there is always a gap to fly through.
- Drone first spawn: 8s. Interval 5.0s, easing to 1.3s by 150s survived.
- Drones alive at once: 1, +1 per 22s survived, cap 7.
- Drone speed: 200 to 320 px/s leftward, sine vertical drift 60px, period 2.4 to 4.0s.
- Star spawn: every 16 to 24s, never within 2s of a drone spawn, spawned in the upper or lower third so it is a detour worth taking.
- Immunity: exactly 5s.
- Obstacles must never spawn within 200px of a dropZone, so aiming is never punished unfairly.

These numbers are a starting point, not sacred. Put every one in config and expose a debug panel (key `D`) showing each spawner's load, the run clock and the current drone count.

## 4. Controls

- Mouse / touch: press and drag anywhere to steer vertically. Tap without dragging = drop a present.
- Keyboard: up/down or W/S to steer, space to drop, P pause, M mute.
- Touch detail: the sled's target Y is pointer Y plus a small offset so the finger does not cover the action. Pointer delta drives velocity, not absolute position, on phones. Test on a real device; this is the most likely thing to feel wrong.

## 5. Tech

- Vanilla JavaScript ES modules, Canvas 2D. No game framework, no Three.js, no physics library.
- Vite for dev server and build only. Output is a plain static folder.
- **One network dependency: the leaderboard.** Everything else runs offline; if the leaderboard is unreachable the game must play normally and the end card must show a quiet "the leaderboard is offline" line instead of an error.
- Everything else local. No CDN fonts; ship fonts in `/assets/fonts`.
- Target 60fps on a 2018 mid-range Android phone. Budget: one background canvas with parallax, one entity canvas, DOM for HUD and menus.
- No autoplay audio. Start audio on the first tap on the title screen.
- All text and all numbers a human might change live in `src/config.js` or `src/content.js`.

### Music

There is one music bed: `assets/audio/theme.mp3`, 100 s, described in `assets/manifest.json` under `audio.theme` and in the asset readme.

- Start it on that first tap on the title screen, at the level it is mastered at (-19 LUFS, peaks -2.2 dBFS). Do not add gain; it is already pulled down so it does not clip on phone speakers.
- It fades in and fades out on its own, so do not hard-loop the element. Crossfade the tail into the head over about 1.5 s, or restart it 1.5 s early with the tail fading under the head. A hard restart drops to near silence and sounds like the track died.
- Duck it under the SFX: about 60% while a bell, thud or chime is playing, back up within a second. The SFX are synthesised, so they are the loudest thing in the mix.
- The existing Sound toggle and the M key mute music and SFX together. Pause pauses the music rather than muting it, so it resumes where it stopped.
- On the crash and the results card the music keeps playing, quietly. Do not stop it: the greeting card reads as the ending of the flight, not a new screen.


## 6. Leaderboard

Shared across everyone with the link, so it needs a real backend. Use **Supabase**, free tier is ample.

One table:

```sql
create table flights (
  id bigint generated always as identity primary key,
  initials text not null check (char_length(initials) between 1 and 3),
  presents int not null check (presents between 0 and 10000),
  duration_ms int not null default 0,
  created_at timestamptz not null default now()
);
alter table flights enable row level security;
create policy "anyone can read" on flights for select using (true);
create policy "anyone can insert" on flights for insert with check (true);
create index on flights (presents desc, created_at asc);
```

Client behaviour:

- `select id, initials, presents from flights order by presents desc, created_at asc limit 5`, fetched on the end card and on the title screen.
- One insert per finished run that landed at least one present. Never insert a zero-present flight, and never insert anything for a run that ended before the first gift.
- Three uppercase initials, A-Z and 0-9, entered with an on-screen keypad as well as the keyboard. Default to the last used initials from localStorage so a repeat run is one tap.
- Sanitise initials client-side and rely on the check constraints; never build SQL strings.
- The anon key is safe in the client because the policies only allow read and insert. Never ship the service role key.
- On a new personal best (most presents), the greeting says so in one line.

Setup steps for Brendan, once: create a Supabase project, run the SQL above, copy the project URL and anon key into `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Vite inlines them at build time; that is expected for these keys. Free tier never sleeps a project that has traffic, and Supabase is reachable from Hong Kong without a VPN.

## 7. Structure

```
/src
  main.js              boot, canvas setup, scene switching, resize, DPR
  config.js            every tuning number, keys, palette
  content.js           names, greeting text, HUD labels
  assets.js            loads manifest, exposes sprite(name) and sheet(name)
  leaderboard.js       the only file that talks to Supabase
  scenes/title.js      logo, start, how to play, sound toggle, top five
  scenes/game.js       run loop, clock, scoring, difficulty curve
  scenes/results.js    tumble, greeting, initials entry, top five, fly again
  entities/player.js   sled + dog, steering, tilt, tumble
  entities/present.js  drop physics, landing, dropZone hit test
  entities/star.js
  entities/drone.js
  entities/house.js    house + dropZone + target glow state
  systems/spawner.js   all spawn timing and lane placement
  systems/collision.js
  systems/parallax.js  sky, hills, village, clouds, snow layers
  systems/audio.js     tiny synth: bell, whoosh, thud, chime, jingle
  systems/input.js     pointer, keyboard, touch, initials keypad
  systems/scoring.js
  ui/hud.js            presents delivered, best
  ui/keypad.js         initials entry
/assets
  manifest.json        single source of truth for every sprite
  sprites/...          sprite sheets, PNG, transparent
  fonts/...
```

## 8. Rendering the 3D feel

The sprites are stop-motion sets: stills rendered to look 3D, played at 8fps. The depth is already in the pixels. Code adds motion and cheap depth cues on top:

- Hold frames, never interpolate. `frame = Math.floor(t * 8) % frames`.
- Boil: per animation loop, randomise rotation by plus or minus 0.7 degrees, position by plus or minus 1.2px, brightness by 1 or 2 percent. This is what makes it read handmade rather than cheap.
- The sled is one frame. Bob it in code, `y += sin(t * 2.1) * 6`, rotation plus or minus 2 degrees. Do not swap frames.
- Dog runs on its own loop in front of the sled, slightly out of phase with the sled bob.
- Soft elliptical shadow on the snow below, scaled by altitude, alpha by height.
- Parallax: hills 0.15, distant village 0.4, near houses 1.0, clouds 0.08, foreground snow bank 1.2. Use `village_far_tiled` when repeating that layer.
- Sky is a code gradient, pale blue to warm peach. Shift it toward dusk as the run gets longer; it is the quiet difficulty signal.
- Haze: far layers tinted 30-45 percent toward the sky colour.
- Snow in two depths, plus a few blurred foreground flakes at 1.2 scale.
- Film grain over the whole scene and a soft vignette. Cheap, and it sells the illusion better than any extra art.
- Bloom is faked with a pre-baked glow sprite behind the reticle, the star and the lamps. No canvas blur filters per frame on mobile.

**Immunity must be unmissable.** Warm gold glow around sled and dog, snow swirling off them, drones that touch them shoved aside with a squash. Those five seconds are the best in the game and should look like it. Do not slow time.

## 9. UI screens

Art comes from Figma (Brendan is designing it, then it lands in the project). Build against these screen IDs and states; the layout is authored in `ui-screens.md`. Do not invent screens.

- `title` — logo, Start, sound toggle, top five, and the four-rule block on the right third. The rules are not optional and not hidden behind a link: a single drone ends the run and the player has to know that before they press Start.
- `game` — HUD only: presents delivered top left, best top right, mute and pause small.
- `pause` — resume, restart, sound.
- "The reindeer need a breather", the presents delivered, initials entry, top five, "Fly again", and the Christmas greeting card with the three of them waving and the message from `content.js`.
- `offline` — a state, not a screen: leaderboard unreachable, end card still works.

Never the words "game over", "you died", "failed", or "try again". The end screen is a greeting that happens to contain a tally.

On the first run only, four timed hints fade in during play, from `content.js`. One flag in localStorage kills them forever after.

## 10. Milestones, build in this order

**M1, skeleton (half a day).**
Vite project, canvas, resize with DPR, scene switcher, three parallax layers of coloured rectangles, title screen with placeholder logo and start button. Done when it runs at 60fps and survives resizing to 390x844 and 1920x1080.

**M2, flight feel (one day).**
Player rig with placeholder shapes and the steering spring for pointer, drag, touch and keyboard. Tilt, bob, shadow, snow. Debug overlay with FPS and player Y. Done when dragging is smooth with no jitter and the sled cannot leave bounds.

**M3, the toy (one day).**
Houses and dropZones scrolling, star spawning and immunity, present drop with lead physics, landing, chimney hit, tally, guide line and reticle. Done when you can deliver ten presents by hand in placeholder art and every number is in config.

**M4, danger (half a day).**
Drones, the difficulty curve, collision, run-ending tumble, immunity shoving drones aside. Done when a hit ends the run exactly once, immunity is visible from across a room, and the drone count rises on schedule.

**M5, the ending (half a day).**
Tumble, "The reindeer need a breather", presents tally, initials keypad, top five, greeting card with names and message, characters waving, Fly again. Done when a full run reaches the greeting with no state bugs and replay restarts cleanly.

**M6, leaderboard and art (one to two days).**
Supabase wired with graceful offline, real sprites via the manifest, synthesised sound, difficulty tuning, real device test, loading screen, title card from Figma.

## 11. Definition of done

- Opens from a static host, no console errors.
- Plays fully with the leaderboard unreachable, degrading to the offline line only.
- 60fps on a mid-range phone, no frame spikes when a house and three drones are on screen.
- Endless run playable with keyboard, mouse and touch.
- The only number tracked anywhere is gifts delivered. No points, no multipliers, no score arithmetic.
- One hit ends the run once; immunity prevents it for exactly 5s.
- No state left behind on replay: no duplicated timers, stuck sprites, leaking audio nodes, duplicate leaderboard inserts.
- Every asset path comes from `manifest.json`, no hardcoded filenames.
- Greeting shows the right names and text from `content.js`.
- Initials survive a reload and prefills correctly.

## 12. Guardrails for KIMI

- Do not add features not in this document. No lives, no level select, no share buttons, no achievements, no unlockables.
- No birds, and no points. Both were cut on purpose; do not reintroduce either to make the game feel more gamey.
- Do not use a framework or a 3D engine. The 3D look comes from artwork, not code.
- Never block on missing assets. Placeholders first, always.
- Keep the game working at every milestone. A broken M3 is worse than a late M4.
- When something is ambiguous, choose the gentler, warmer option. A gift game must never feel punitive.
- Test on a real phone, portrait and landscape, before calling anything finished.

## 13. What is still needed from Brendan

- Her phone model, for the final performance and control test.
- All copy is settled: see `content.js`. English. The end card is addressed to whoever is playing, not to one person, because the page gets sent to friends and family too.
- The Figma UI designs, then they get exported into `/assets/ui`.
- A Supabase project URL and anon key.

## The rig, and how the dog animates

The rig arrives **already composed and already animated**. `cast.sled_dog_run` is a 5 cell strip, 1121 x 571, 8fps: sleigh, couple, the dog cycling its gallop, and both reins drawn from her hands to the harness ring in every cell. Draw it as one sprite, `frame = floor(t * 8) % 5`, pivoted at `[0.2944, 1.0]`, the bottom centre of the runners, so the rig sits on the lane rather than hanging off its centre.

`cast.sled_dog_run_drop` is the same rig with the man mid throw, 1239 x 572, pivot `[0.314, 1.0]`. It is height matched to the run strip, so swapping to it cannot resize the characters: only his arm changes. Show it for about 300ms on tap, then swap back. His hand is empty in it on purpose, because the present is its own sprite released on the same frame.

`cast.sled_dog` is the same rig as a single still, for the title card.

Do not composite the rig from `cast.dog_run` plus the sleigh unless you are deliberately re-authoring it. That route is what left the reins drifting off the harness between poses, and it is already solved in the baked strip.

## The crash state

`cast.sled_dog_crash` is one frame, 1079 x 512, pivot `[0.5, 1.0]`: the sled on its side, the sack spilled, the couple flat on their backs laughing, the dog sitting between them with its tongue out. All of them in the snow, so it reads as the end of the flight rather than a bug.

- Swap the rig out for this sprite on the frame the player is hit, and keep it up behind the results card. Cut, do not fade: a crash is sudden, and a cross-fade reads as a glitch.
- Its pivot is the bottom centre of the whole group, so draw it at the same ground line the rig was using and the characters will not jump between the swap.
- It is a still. If the results screen feels dead, move the camera or the snowfall behind it, not the sprite.
- Every obstacle hit ends the run, so all of them land on this sprite. The dog's tumble strip is unused now: there are no glancing hits left to animate.



## Icons

Every control icon is drawn and exported already. They live in `assets/icons/svg`, are registered in `assets/manifest.json` under `ui.icons`, and the per-screen mapping is written out in `assets/icons/README.md`. Do not redraw them, and do not pull them from an icon font.

Each icon ships twice: `sound.svg` is the glyph alone, transparent, with `currentColor` fills so CSS `color` tints it; `sound-plate.svg` is the whole Figma component with the cream stitched plate for when you want the exact button skin.

Which icon belongs to which control:

- **sound** — audio is on. Title top right, game HUD bottom right, and the "Sound on" button on the pause card.
- **mute** — audio is muted. Same three places, swapped in place of `sound` when toggled. The icon reports the state, so muted shows the crossed speaker, not the loud one.
- **pause** — pause the flight. Game HUD only, bottom right, right of the sound toggle.
- **close** — closes the how-to-play card, top right of that card, and nowhere else.
- **help** — the how-to-play button where it has no room for words: the mobile title bar. On desktop that control is a text button, not this icon.
- **rotate** — the "turn your phone upright" pictogram on the portrait blocker. Decorative, not a control.
- **drag** — the drag-anywhere pictogram in the first tile of the how-to-play card. Also decorative. The other three tiles use the sprite PNGs, not icons.

72 px on desktop, 44 px on mobile, and 44 is a floor: do not shrink a control below it at small window sizes. Size by width only. Idle HUD controls sit at 30 percent opacity until the first interaction; keep the icons at their own aspect and dim them with opacity rather than by tinting them grey.



## Difficulty and the obstacle ramp

The run has no fixed length: it ends when the sled is hit, and it is capped at 120 seconds. Target a **30 second median** and a ceiling a good player can reach in **60 to 120 seconds**. The full specification, with the phase table, fairness rules, hitboxes, draw sizes and tuning procedure, is `brief/04-difficulty.md`. Read it before touching the spawner; the numbers are there so nobody has to invent them.

In short:

- **The order is fixed: drone, EVE, Buzz, carpet, nimbus, catbus.** By elapsed time: 0-6s nothing (the player is learning that presents drop straight down), 6s drone, 20s EVE, 30s UFO, 45s Buzz, 60s carpet, 75s nimbus, 90s catbus. The UFO is the exception to the order because it is slow and announces itself. Balloons start at 15s as a house beat, not an obstacle.
- **Weights and gaps per phase** are in the table in 04. The gap tightens from 3.0s to 1.5s across seven phases and the world speed climbs 340 to 620 px/s. Change one thing at a time when tuning.
- **Every obstacle faces left.** They travel right to left toward a sled coming from the left.
- **Every flying obstacle ends the run, and nothing costs points.** There are no birds in this build and no points anywhere: the only tally is presents delivered. That is the whole difficulty budget, so hitboxes are forgiving fractions of each sprite, listed per obstacle in 04.
- **The new obstacles are all in the manifest** under `obstacles` with `appears_at`, `hitbox` and `nominal_speed`, and the balloon prop is `props.balloons`.
- **Two flourishes, both cosmetic:** from 60s a UFO beams a house and lifts it away, and from 15s a house can release the balloon cluster as it leaves. Neither can hurt the player.
- **All of it lives in one `difficulty` object in `src/config.js`**, the RNG is seeded per run so a spawn pattern can be reproduced, and a `D` key debug overlay shows phase, elapsed, speed and next spawn. Phase jump keys 1 to 7 set the clock to the start of a phase, so testing any tier takes a keypress. **Brendan does all the playtesting; do not script bots or run automated runs.**

## Clearance rules that make the game fair

- **Drones hold their own lanes.** Nothing may enter the sled's flight band (roughly y 300 to 620 on a 1080 frame) closer than 180px laterally while approaching. In look-dev the drones sit above at y 150 and below at y 840, with lateral drift under 22px, so a hit is always the player's mistake.
- **Houses are scaled to 82 percent of the first pass** and spaced 700 to 900px apart, which keeps at least 60px of air between the tallest chimney and the lowest safe flying height. Scale houses as one group, never individually.
- **Present physics: straight down.** No forward carry. The present leaves the sled and falls vertically under gravity while the world scrolls beneath it, so the skill is choosing the moment, not leading the target. This replaces the earlier arc. Fall: 420 px/s initial, 300 px/s^2 acceleration, landing on the chimney mouth.

## Chimney hit effect

A delivery needs to feel like a hit, not just a number change. Three layers, all in code, none of them new art:

1. **Puff** at the chimney mouth: a white ellipse, 0.55s, scaling from 14px to 60px, alpha 170 fading to zero. Draw it in the snow colour so it reads as snow knocked loose.
2. **Gold ring**: an ellipse outline expanding from 10px to 68px over the same 0.55s, stroke thinning from 6px to 1px, alpha 220 to 0.
3. **No points pop.** There is nothing to count up: the tally in the HUD ticks on its own. A "+1" at every chimney would read as arcade noise in a game that is meant to feel like a gift.

Timing is deliberately short. Anything longer and the next chimney arrives before the effect clears, which makes the screen feel busy. On a miss, no effect at all: silence is the feedback.

The same pieces reskin for a star pickup (gold ring only, no puff) and for an obstacle hit (red ring, no pop).

