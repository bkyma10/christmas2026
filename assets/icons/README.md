# Icons

Every icon the interface uses, exported from the Figma file (`mSaUbQ9DwaAdKkflN05ZPl`, pages "UI v3" and "UI v3 mobile"). Nothing here needs redrawing, resizing by hand, or re-exporting: drop the file in and style it.

## What each icon means, and where it goes

| File | Meaning | Where it appears | Size |
|---|---|---|---|
| `sound.svg` | Audio is **on**. This is a state, not an action. | Title, top right. Game HUD, bottom right. Pause card, the "Sound on" secondary button. | 72 desktop / 44 mobile |
| `mute.svg` | Audio is **muted**. Same control, swapped in place of `sound` when toggled. | Same three places as `sound`. | 72 / 44 |
| `pause.svg` | Pause the flight. Opens the pause panel. | Game HUD only, bottom right, to the right of the sound toggle. | 72 / 44 |
| `close.svg` | Close the "How it works" panel. | Top right corner of the rules panel only. Never used to leave a game screen. | 72 / 44 |
| `help.svg` | "How it works". Used where the button carries no words. | Mobile title screen, top right. Mobile rules panel. The desktop title uses the `Button/How it works` text button instead. | 44 |
| `rotate.svg` | "Turn your phone upright". Decorative pictogram, not a control. | Portrait blocker only, centred above the heading. | 120 |
| `drag.svg` | "Drag anywhere to fly". Pictogram, not a control. | Inside the first tile of the "How it works" panel. | 56 |

The rules panel's other three tiles are not icons: they use the sprite PNGs you already have (`props.present`, `pickups.star`, `obstacles.drone`).

## Two files per icon

- **`svg/<name>.svg`** is the glyph alone, transparent, exported at its own `viewBox` (36 for the round buttons, 22 for help, 56 for drag, 120 for rotate). Its fills and strokes are written as `currentColor`, so the icon takes the colour of whatever it sits in: set `color` in CSS and the icon follows. Do not edit the SVG to recolour it.
- **`svg/<name>-plate.svg`** is the whole component as drawn in Figma: the cream stitched plate plus the glyph at the correct inset. Use this when you want the exact button skin without rebuilding it. Its `viewBox` is 128.
- **`png/<name>-plate@2x.png`** is the plate rendered at 2x, for a quick mockup or anywhere a bitmap is easier than a vector.

Only the five round buttons have a plate. `rotate` and `drag` are pictograms that never sit on a button, so they are glyph-only: there is no `-plate.svg` or PNG for them, and drawing them inside a circle would be inventing a component that does not exist in the design.

## Sizing and states

- **72 px** on desktop, **44 px** on mobile. 44 is the floor: never draw one smaller, including the HUD at small window sizes.
- Size with `width` alone and let the height follow, or you will squash the glyph. Keep the aspect the `viewBox` gives you.
- **No state assets exist and none are needed.** Idle HUD controls sit at 30 percent opacity until the first interaction, then 100. Pressed is a 0.94 scale, hovered is the plate one step lighter. Tint with `color`, dim with `opacity`.
- The glyph stroke is 4.2 units on a 36 box, so it scales cleanly to 24 px; below that the lines start to mush, which is why 44 is the mobile floor.

## Regenerating

```
python tools/export_icons.py            # all
python tools/export_icons.py pause close  # just these
```

It pulls fresh SVGs through the Figma MCP by node id, rewrites the fills to `currentColor`, and writes both variants plus the 2x PNG. Node ids are in the script's `ICONS` map; the source components are `34:588`, `34:594`, `34:599`, `34:603` (desktop), `37:320`–`37:339` (mobile), plus the rotate and drag pictograms.
