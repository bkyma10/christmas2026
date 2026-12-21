# Start here

Everything the game needs is in this folder. Nothing else needs downloading: the art, the copy, the rules and the UI are all here, and the Figma file is only for reference.

## What is in here

```
brief/01-kimi-brief.md     the full spec: rules, systems, scenes, acceptance criteria
brief/02-ui-screens.md     the UI, both sets, every size, and the scaling rule
brief/03-assets-readme.md  how the sprites are packed, frames, pivots, the 3D-in-2D tricks
brief/content.js           every string a player sees, plus hint timings
assets/manifest.json       maps an asset key to its file, frame size and pivot
assets/sprites/            38 PNGs: cast, obstacles, houses, props, background, pickups, env
ui/desktop/                the desktop screens at 1920x1080. Reference only, not to be sliced
ui/mobile/                 the mobile screens at 844x390 plus the portrait rotate screen
ui/overview*.jpg           all screens on one sheet, for a quick look
```

Design frame is 1920 x 1080. Mobile landscape is 844 x 390.

The Figma source, if you want to check a detail against the live file:
https://www.figma.com/design/mSaUbQ9DwaAdKkflN05ZPl/Christmas-Game
Page "UI v3" is the desktop set, page "UI v3 mobile" is the phone set. You do not need access to build: the exported PNGs and the numbers in `brief/02-ui-screens.md` are complete.

## The prompt for KIMI

Paste this as the first message, then let it work one milestone at a time.

---

Build the game in this folder. Before writing any code, read these in order:

1. `brief/01-kimi-brief.md` - the spec. Rules, scoring, systems, scenes, acceptance criteria.
2. `brief/02-ui-screens.md` - the UI. Two sets, desktop 1920x1080 and mobile 844x390, with every size and the rule for scaling.
3. `brief/content.js` - all player-facing copy and the hint timings. Copy it in as-is; no strings anywhere else in the code.
4. `brief/03-assets-readme.md` and `assets/manifest.json` - how the art is packed and drawn.

Rules for the build:

- Plain JavaScript, one `index.html` plus modules, Canvas 2D. No framework, no build step, no CDN, no network calls. It has to run by opening the folder locally.
- Load art by manifest key, never by filename. `manifest.json` gives each key its file, frame width and height, fps and pivot. Sheets are horizontal strips: frame n is `floor(t * fps) % frames`.
- One run is 120 seconds. Star +1 point, present landing in a chimney +20, bird or drone hit -10. A star gives 5 seconds of protection with a ring that drains clockwise. The run ends when the clock reaches zero.
- A present falls straight down from the sled. No forward carry: the world scrolls under it.
- A chimney hit gets three quick effects: a snow puff, an expanding gold ring, and a "+20" that rises and fades. Half a second total. A miss gets nothing.
- Draw the world at 1920x1080 and scale it to the window, but draw the UI in its own layer at device CSS pixels using the mobile numbers when the viewport is under about 1000px wide. Scaling one bitmap puts the interface type at 6px on a phone.
- Safe areas: add `env(safe-area-inset-*)` to the 20px mobile margins. Portrait shows the rotate screen from `ui/mobile/m05_rotate.png`.
- Input: drag anywhere to fly (vertical), tap without dragging drops a present. Keyboard up/down also steers, for desktop testing. Show the four first-run hints from `content.js`, once per device.

Work in milestones and stop after each so I can play it:

1. Scaffold: `index.html`, canvas, asset loader, scene switch, FPS in a debug overlay. Title screen matches `ui/desktop/01_title.png` closely.
2. The rig: steering spring, bob, tilt, parallax layers, snow. No scoring yet.
3. Presents: tap to drop, straight-down physics, chimney detection, landing effect, score.
4. Obstacles and pickups: birds, drones, stars, the protection ring, damage.
5. Results card: greeting, score count-up, initials entry, top five, Fly again.
6. Mobile pass: UI layer at device pixels, safe areas, rotate screen, then test on a real phone.

Do not rename or edit anything in `assets/` or `brief/`. If the brief and an asset disagree, stop and ask rather than inventing a fix.
