# assets

Everything KIMI needs. `manifest.json` is the contract.

## Clips delivered

| clip | frames | cell | fps | loop | notes |
|--|--|--|--|--|--|
| `cast.dog_run` | 5 | 420 x 300 | 8 | yes | the main loop, gallop cycle |
| `cast.dog_tumble` | 3 | 420 x 300 | 8 | no | hit reaction, last frame is a recovery stand |
| `cast.sled_idle` | 1 | 560 x 340 | 8 | yes | single frame on purpose, see below |
| `cast.couple_wave` | 61 | 364 x 410 | 15 | yes | results card only, the three of them waving (animated WebP) |
| `cast.sled_dog_run` | 5 | 1121 x 571 | 8 | yes | **the rig**: sleigh, couple, animated dog, reins baked. Draw this one |
| `cast.sled_dog_run_drop` | 5 | 1239 x 572 | 8 | yes | same rig, man mid throw, height matched to the run strip |
| `cast.sled_dog_crash` | 1 | 1079 x 512 | | | the crash state, drawn in place of the rig when the run ends |
| `houses.house_a` to `house_d` | 1 | 640 x 580 | 8 | yes | four cottages, each with a `dropZone` |
| `props.pine` | 1 | 340 x 440 | | | snowy pine |
| `props.fence` | 1 | 520 x 180 | | | tileable fence run |
| `props.lamp` | 1 | 200 x 420 | | | street lamp, warm light baked |
| `props.snowbank` | 1 | 1200 x 300 | | | foreground snow layer |
| `background.hills_far` | 1 | 1600 x 400 | | | hazy distant ridge, parallax layer |
| `background.village_far` | 1 | 1600 x 380 | | | distant village row |
| `background.village_far_tiled` | 1 | 1600 x 380 | | | mirrored copy, repeats with no seam |
| `background.cloud` | 1 | 700 x 280 | | | soft cloud, tint and drift in code |
| `background.moon` | 1 | 280 x 280 | | | pale moon, halo baked for a dark sky |
| `pickups.star` | 1 | 180 x 180 | 8 | yes | spin it in code, see below |
| `pickups.present` | 1 | 150 x 150 | | | the falling gift |

## The obstacles

Ten flyers, all animated WebP with alpha except the drone, all facing left because the sled comes from the left. Play each one at its own fps from the manifest and loop it: the animations are baked and are not retimed to the world speed.

| key | frames | cell | fps | loop | drawn at | joins at |
|---|---|---|---|---|---|---|
| `obstacles.drone` | 1 | 260 x 220 | — | still | 260 x 220 | 6 s |
| `obstacles.nemo` | 22 | 320 x 304 | 7 | 3.1 s | 220 tall | 17 s |
| `obstacles.duo` | 44 | 156 x 140 | 12 | 3.7 s | 200 tall | 28 s |
| `obstacles.eve` | 24 | 144 x 134 | 11 | 2.2 s | 210 tall | 39 s |
| `obstacles.carpet` | 19 | 320 x 202 | 14 | 1.4 s | 300 wide | 50 s |
| `obstacles.kiki` | 2 | 548 x 284 | 8 | 0.25 s | 300 wide | 61 s |
| `obstacles.nimbus` | 7 | 148 x 146 | 15 | 0.47 s | 200 tall | 72 s |
| `obstacles.ariel` | 17 | 208 x 192 | 5 | 3.4 s | 245 tall | 83 s |
| `obstacles.buzz` | 4 | 458 x 286 | 8 | 0.5 s | 300 wide | 94 s |
| `obstacles.catbus` | 3 | 320 x 152 | 8 | 0.4 s | 320 wide | 105 s |

The whole set weighs 0.64 MB, which is why they ship as WebP rather than frames.

The ones Brendan had as GIFs (kiki, nimbus, buzz) are rebuilt from those originals with `tools/gif_to_webp.py`, which uses the GIF's own transparency index: exact, and the only way to keep black hair on a black-looking background. The rest arrived as video on a black background and are cut out with `tools/cutout_animated.py`. Two traps are worth knowing if any are ever redone:

- **Flooding the black background does not work on them.** The art is drawn with black outlines, so the background is connected to every dark interior and the catbus windows, Nemo's stripes and Jasmine's hair come back punched out. The script instead takes the bright pixels as certainly-character, grows them far enough to swallow the outlines, fills everything enclosed, then trims back.
- **Keep each clip's own frame rate.** They were GIFs at 5 to 15 fps; 2 to 4 frame pose flips are forced to 8 fps so they do not look frozen. Retiming them all to one rate destroys the timing the artist drew.

## Pickups and obstacles

**The star is a single frame on purpose.** Do not ask for rotation frames. Spin it in code: animate `scaleX` from 1 to minus 1 and back over 1.2 seconds and it reads as a coin spin, which is the classic and costs nothing. Add a soft glow sprite behind it and a 4px vertical bob.

**Presents** are drawn at 150px and scaled down for flight. Drop one, let it fall, swap it for the puff effect on a chimney hit.

## The waving clip on the results card

`cast.couple_wave` is an **animated WebP with alpha**: 364 x 410, 61 frames at 15 fps, a 4.04 second loop, 1.57 MB. It shows the three of them waving, cut out so it drops straight onto the card with no background of its own.

It is made, not drawn. The still is generated as a 4 second clip (FLORA, Seedance image-to-video, 480p, 4s, about $0.13 a go), then `tools/cutout_video.py` keys the background off and writes the sequence, the atlas and a preview.

Three things that were learned the hard way and are now baked into the script:

- **Generate on a flat chroma green background, not cream.** Keying the cream card colour left a halo and ate the white fur trim. Green keys cleanly with a one pixel choke and a despill. The prompt must ask for no ground, no shadow and no gradient.
- **Crop to the widest frame in the clip, not the typical one.** A median crop shaved the fingertips off on the two frames where the arms swing out.
- **Cut the loop on matching poses.** The clip is not periodic, so the script picks the pair of frames that match best about four seconds apart and starts the loop there; a straight wrap begs for a visible snap. `--fps 15` is the shipping rate: 24 fps costs another 400 KB for no visible gain.

The master clip is kept at `sprites/raw/couple_wave_master.mp4` so the cutout can be re-run without paying for another generation. Re-run with:

```
python tools/cutout_video.py assets/sprites/raw/couple_wave_master.mp4 /tmp/wave_out
```

Browser support: animated WebP with alpha plays in Chrome, Firefox, Safari 14+ and every current mobile browser. No fallback is shipped. If one is ever needed, the first frame works as a still.

**Birds are retired.** The sprite still exists as `sprites/bird.png` but it is not in the manifest and must never be spawned. The obstacles are the ten flyers in the table above.

**Drones need motion, not frames.** Two colourways exist so the village has variety. For rotors, draw the drone then overlay a semi-transparent disc on each rotor arm rotating at a different speed. Better than sprite frames and free.

## Background: what is art and what is code

- **Sky: code.** Vertical gradient, pale blue at the top to warm peach at the horizon. Code rather than an image: costs nothing, never bands, and lets the sky shift toward dusk during the finale.
- **Hills, distant village, clouds, moon: generated art.** Parallax at 0.15, 0.4, 0.08.
- **Snow bank: generated art**, foreground layer at 1.2, which is what sells the speed.
- Use `village_far_tiled` rather than `village_far` when you repeat the layer, the mirrors hide the seam.
- Tint every far layer 30 to 45 percent toward the current sky colour, or parallax reads as flat cutouts.

## Dropping presents

Each house carries a `dropZone` rect in its manifest entry, in cell pixels, top-left origin. That is where a present has to enter: the chimney cap, measured from the house's own silhouette, so it is exact rather than eyeballed.

When a released present's `y` crosses the top of the zone and its `x` is inside the width, count it as delivered and show the chimney glow. The rect is deliberately forgiving, 84 to 62 pixels wide on a 640 cell.

## Houses and props

All generated here rather than taken from Kenney, so they share the cast's faceting, lighting and palette. Houses were scaled by one shared factor (0.58 of source) before framing, which is why they keep their relative sizes: the townhouse is taller than the cottage, the tower is smaller than both. Do not scale them individually in code or the village will look wrong.

Preview videos of each loop are next to the sheets (`*.mp4`) at 24fps with the 8fps content held, for checking the timing.

## Three things the code must do

**1. Hold frames. Do not interpolate.** Draw frame `floor(t * fps) % frames`. At 8fps the character changes pose every 125ms. If you ease between frames it stops looking handmade and starts looking cheap.

**2. Play the boil.** Real stop motion never registers twice the same way. Per animation loop, randomise:

- rotation: plus or minus 0.7 degrees
- position: plus or minus 1.2 px in x and y
- brightness: 0.98 to 1.02

Re-randomise per loop, not per frame, or it reads as noise instead of as handmade wobble.

**3. The sled bobs in code, not in frames.** `sled_idle` is a single frame by design: three generated bob frames drifted in perspective and looked worse than one frame transformed. Apply `y = sin(t * 2.1) * 6` plus a rotation of plus or minus 2 degrees, and hang the dog sprite in front of it on its own loop.

## Pivots

The manifest carries `pivot` as a normalised point in the cell. Anchor the sprite there when drawing, so tilt and bob rotate around the runners and paws rather than the middle of the image.

- characters and sled: bottom centre
- obstacles: centre

## Palette

Every sheet was snapped to the 14 colours in `tools/palette.txt`, so characters and the Kenney props will sit in the same world. Do not add colours in code; if something must be tinted, tint with the palette values.

## Frame size and scaling

Cells are 2x the intended on-screen size, which is why they look generous. Draw at 0.5 scale on a 1920 wide design canvas and it will be crisp on a phone.

## Rebuilding

Any clip can be rebuilt from its pose folder:

```bash
python tools/build_stopmotion.py anim/dog_cycle assets/sprites/dog_run 420 300 \
  --palette tools/palette.txt --manifest assets/manifest.json --group cast
```

The pose sources are in `anim/`. Add a frame by dropping a PNG into the folder and re-running: frames are sorted by filename, so prefix them `a_`, `b_`, `c_` to control order.
## Environment set (v2)

The first environment pass read as pasted sprites: flat trees next to three-quarter houses, and a ridge in a harder low-poly language. Replaced with a matched set, all lit from the upper left and all in the same three-quarter view:

- `env.env_house_tall`, `env.env_house_wide`, `env.env_church`, `env.env_house_round` — red timber, cream trim, thick snow caps, warm windows.
- `env.env_pine_tall`, `env.env_pine_med`, `env.env_shrub` — felt pines with snow caps, now in three-quarter view.
- `env.env_ridge` — soft hazy distant ridge, no hard triangulation.

Superseded, kept for reference only: `houses.house_a`..`house_d`, `props.pine`, `props.fence`, `props.lamp`. Do not mix sets, the lighting will not match.

The backdrop and diorama renders used to judge the vibe live in `/env`: `env_backdrop_1920.png`, `scene_c_diorama.png`, `env_assets_sheet.png`. Those are 1024 native upscaled to 1920, so use them for look and layout, and re-render at 2x before shipping one as final art.

## Env3: profile houses for the side-scroller

The v2 houses were three-quarter, which is wrong for a straight side-scroller and made aiming ambiguous. `env3.*` are flat side profiles, one wall, no perspective, with deliberately oversized chimneys:

| asset | cell | chimney mouth |
|--|--|--|
| `env3_house_small` | 520 x 480 | 147 px wide |
| `env3_house_two` | 520 x 560 | 157 px |
| `env3_house_cottage` | 640 x 440 | 146 px |
| `env3_house_tall` | 480 x 600 | 88 px |

Each carries a `dropZone` rect in the manifest, measured from its own silhouette, so the aiming window is exact rather than eyeballed. Roughly a quarter of the house width, which is what makes the target feel fair rather than fiddly.

`env_band_3840.png` is a 3840 wide scroll strip: houses every 900 to 1000 px with pines between, one ground line, one horizon. Every object's base is buried under an opaque foreground snow field drawn last, which is the only reliable way to stop sprites looking like they float.

### Tower removed

`env3_house_tall` is out of the manifest: a four-storey townhouse makes no sense as a village chimney target in this game. The file stays on disk but nothing should reference it. The set in play is the single-storey cottage, the two-storey house and the small cottage.

## Day and night passes

`/env/env_scene_day_1920.png` and `/env/env_scene_night_1920.png` (with `env_band_day_3840.png` and `env_band_night_3840.png` for scrolling) are the same layout under two lightings, so the world can shift from afternoon to dusk over a run:

- **Day** — pale blue sky, snow at full white, chimney brick reads strongest, windows barely lit.
- **Night** — deep blue sky with stars, snow tinted cool, every window throwing a warm pool of light. The chimneys stay legible because the snow caps and the pale mortar lines catch the ambient light.

Both were built from the same item list, so houses sit in identical positions and the transition is a lighting change, not a layout change.

## Env4: wildlife and ground clutter

New in `env4.*`, all in the same felt-and-paper language:

- `env_deer` — buck in profile, snow on its back.
- `env_doe_fawn` — doe with a fawn, for a quieter beat between houses.
- `env_rocks` — boulder cluster with snow caps.
- `env_log` — fallen snow-covered log.
- `env_birches` — bare winter saplings for vertical rhythm between the pines.

Placement rules that made the scene read as alive rather than cluttered: deer sit in the gaps between houses, never in front of one, and never larger than about 110px wide at band scale. Rocks and logs sit at the base line so the snow field buries their feet.

## The band builder

`tools/build_env_band.py` builds both passes from one item list: houses, three layers of trees, rocks, logs, birches, deer, then the snow field, then falling snow. Changing the layout means editing the lists at the top of the file, not hand-placing images.

Two things it now gets right that the earlier attempts did not:

- **The base line is one number.** Every object stands on `GROUND` and the snow crest sits just above it, so nothing floats. An earlier pass had the crest below the bases and everything hovered.
- **Chimney smoke is derived from each house's `dropZone`.** The smoke rises from the actual aiming point, drifts right so it never covers the opening, and is brightened for the night pass where a mid grey was invisible.

## `cast.sled_dog`, the still of the combined rig

The separate sleigh and dog sprites left a visible gap where the reins ended in mid air, and the dog was too large next to the seated couple. `sprites/sled_dog.png` (1203 x 555) is both on one asset:

- sleigh re-rendered with NO reins, so there is only one rope in the asset
- dog scaled to 62 percent of the sleigh height, down from roughly 88 percent
- two reins, one from each of her hands, converging on the harness ring at the top of the dog's back. Both are drawn at 6x and downscaled so the curves are smooth rather than stepped. Her hands are found by skin tone inside a box around them, so a change of pose does not break the rig
- both sprites share one ground line at the bottom of the frame

The dog's running pose has its paws tucked, which reads as bounce rather than floating as long as the game adds its own shadow under the rig. Use this instead of `sled_idle` plus a separate dog.

Regenerate with `tools/build_rig.py` if either source sprite changes.

## `cast.sled_dog_run`, the combined rig with the dog animated

`sprites/sled_dog_run.png` is the same rig as one strip: **5 cells of 1121 x 571**, 8 fps, looping. Each cell has the sleigh, the couple, the dog in one frame of its gallop, and both reins already drawn from her hands to the harness ring. Nothing needs compositing in the game, and there is no way for the reins to drift off the harness.

- **The frame rule is the usual one:** `floor(t * 8) % 5`.
- **The pivot is `[0.2944, 1.0]`**, the bottom centre of the sleigh runners, not the centre of the cell. The dog sticks out to the right, so a 0.5 pivot would hang the rig wrong along the lane. Place it by the runners and the rig sits on the ground.
- **All five dog cells share one crop box**, taken across the whole cycle, so the dog cannot slide or change size between frames. Only its legs, tail and head move. The source cells each had the dog in a different place inside its 420px box, which is what made an earlier attempt jitter.

`sprites/sled_dog_run_drop.png` is the throw pose: **5 cells of 1239 x 572**, pivot `[0.314, 1.0]`. The throw art is drawn on a wider, shorter canvas, so it is matched by **height** to the run strip rather than by width. Swapping between the two therefore cannot resize the characters; only the man's arm changes. Swap to it for about 300ms when the player taps, then swap back.

## Icons

`assets/icons/` holds every control icon drawn in the Figma file, as SVG, plus a 2x PNG of each. The manifest lists them under `ui` and every one is mapped to the screen and the button it belongs to in `icons/README.md` — read that before wiring the HUD, because two of them (`help`, `rotate`) are pictograms rather than controls and `mute` is a state, not an action.

## Audio

`audio/theme.mp3` is the only music file: **100 seconds, 44.1 kHz stereo, 192 kbps, 2.3 MB**.

- **Mastered for a game, not for headphones.** -19 LUFS integrated, true peak -2.2 dBFS. The source peaked at 0 dBFS and would have clipped on phone speakers; it has been pulled down and limited, so do not add gain on top of it.
- **It fades in over its first two seconds and fades out at the end.** A hard `loop` on the element therefore drops to near silence once a cycle, which reads as the music restarting. Loop it with a 1.5-2 second crossfade (two buffers in Web Audio, or restart 1.5 s early and fade the tail under the head).
- **Nothing else is in this folder on purpose.** The bells, whoosh, thud and chime are synthesised in `systems/audio.js`. Music and SFX go through the same mute, so there is one place to silence the game.
- **No autoplay.** Browsers block it: start the music on the first tap on the title screen, which is the same tap that starts the run.

## `cast.sled_dog_crash`, the crash state

`cast.sled_dog_crash` is the crash: one frame, **1079 x 512**, pivot `[0.5, 1.0]`, no animation. The sled lies on its side with the runners up and the lights still on, the sack spilled with two presents, the man and the woman flat on their backs laughing with snow clumps on their suits and in their hair, and the dog sitting between them with the antler headband askew and its tongue out.

- **Draw it instead of the rig** for the moment the run ends: the instant the player touches any obstacle, and keep it on screen through the results card. Do not cross-fade it with the rig; cut on the hit frame, which is what a crash looks like.
- **The pivot is the bottom centre of the group**, not of the sled, so the whole pile sits on the ground line the rig was using. Draw the rig and this sprite at the same y before swapping or the snow will jump.
- **It is a still on purpose.** If you want movement on the results screen, animate the camera or the snow behind it, not the sprite.
- Colours are flattened to the same small palette as the rig so the two sit together.

The two rig strips are baked at 2x the size the game draws them (the rig is about 660px wide on a 1920 screen), so they stay sharp on a phone. Regenerate with `tools/build_rig_sheet.py`, which composes them through the same code as the gameplay renderer.

