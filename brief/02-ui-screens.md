# UI screens

The design spec for the four screens. Brendan is designing these in Figma, then they get built there and exported. This document fixes the frames, the element sizes and the copy so the Figma work is layout only, not decisions.

Design frame: **1920 x 1080**. Build every screen at that size. The game letterboxes to fit, so a phone in landscape shows the same layout, and portrait gets the rotate overlay.

## Palette and type

Same 14 colours as the art, from `tools/palette.txt`. Two rules on top of it:

- Text is `#FDF8F0` on dark, `#22303F` on light. Never grey text.
- The tally uses gold `#E8C15A`. It is the only place gold is used in UI, so the number reads instantly.

Type: one display face for the logo and headings, one clean sans for numbers and body. If not decided, use the same family at two weights; the game ships its own fonts, so nothing comes from a CDN.

## Screens

### 1. `title`

- Sled and dog on the left third, drawn from `sled_idle` and `dog_run`, gently bobbing.
- Logo lockup top centre, two lines: **Sled & Dog**, then **"A little Christmas flight from our family to yours"** under it. Both from `content.js`, never hardcoded.
- Primary button, centred under the logo, 480 x 96, label **"Start flying"**.
- Sound toggle bottom right, 64 x 64, icon only.
- Top five flights by presents delivered, bottom left, small, five rows of dashes when empty.

**Rules block, right third of the screen.** This one has to work, because a single drone now ends the run and a player who does not know that will feel cheated. Small heading **"How it works"**, then four rows, each an icon plus one short sentence, left aligned, 28px, 96px of vertical space per row:

1. a hand or arrow mark: **"Drag anywhere to fly. Tap to drop a present."**
2. a chimney mark with a present going in: **"Land presents in chimneys. One each."**
3. a star mark: **"Grab a star for 5 seconds of protection."**
4. a drone mark: **"Touch a drone and the flight ends."**

Sled and dog on the left, rules on the right, logo and button centred between them. Four lines is the cap, a fifth and nobody reads any of them. Icons are simple line marks in the palette, not illustrations, so they never outshine the art.

### 2. `game` HUD

Nothing but what changes:

- Top left: present icon, then the count delivered, 48px gold.
- Top right: "Best" label small, then the best tally, 32px.
- Bottom right: mute and pause, 64 x 64 each, 12px gap, 30 percent opacity until first interaction.
- Immunity, when active: a gold ring around the sled, plus a shrinking arc showing the five seconds. Not a bar at the top of the screen; keep the eye on the sled.

### 3. `pause`

A dimmed game frame at 55 percent with a centred card, 640 x 420:

- "Paused" as a heading, warm not stern.
- Resume, Restart, Sound. Resume primary, the other two text buttons.

### 4. `results`

This is the screen that matters, so it gets the most space. Order top to bottom:

1. **Greeting first, written to whoever is playing, not to one person,** so the page can be sent to friends as well. The three of them waving (`couple_wave`, 16 frames at 12 fps, a 1.33 second loop) then **"Merry Christmas and Happy New Year!"** as the largest line, the one sentence from `content.js` under it, and the signature **"Brendan, Sharon and Iri"**. This is the gift; the tally is secondary and sits below.
2. **The line above the tally:** "The reindeer need a breather." Never "game over".
3. **Tally block:** presents delivered, one number, 96px gold, centred, with a subtle count-up animation on entry. There are no points and no second figure.
4. **Initials entry:** three slots, 96 x 120 each, 16px apart, uppercase. The middle one focused on arrival. Works with the keyboard and with an on-screen keypad for phones.
5. **Top five:** five rows, `initials` left, presents right, the player's fresh entry highlighted in gold. Dashes for empty slots.
6. **"Fly again"**, primary, 420 x 96, centred, at the bottom. One button only.

State details that are easy to forget:

- Leaderboard offline: board area shows "Scores are offline for now" in 24px, greyed, layout unchanged so nothing jumps.
- New personal best (most presents): one extra line above the tally, gold.
- Initials already used: allowed, no warnings.
- A run with no presents still gets its card; it just is not submitted to the board.

## In-run hints, first run only

Rules on the title screen are not enough on their own, because nobody reads them before tapping a big button. On the first run per device, show four short hints that fade in and out at set times, one at a time, low on the screen, 28px, never covering the sled:

- 1.5s: "Drag up and down to fly"
- 6s: "Hold still, then tap to drop"
- 14s: "Aim a little ahead of the chimney"
- 24s: "Drones incoming. A star makes you safe"

Store a flag in localStorage after the first run so they never come back. Timings and copy live in `content.js`, so they can be shifted without touching code.

## What to hand over

From Figma, per screen: a PNG at 1920 x 1080 for reference, plus exportable assets for anything that is not text or a plain rect (buttons, panels, icons, the logo). Text, spacing and colour go into the code from this document, so the build does not need sliced text.

Naming: `ui/title.png`, `ui/results.png`, and `ui/parts/<name>.png` for individual pieces.


## Restyle: dark diorama

Brendan's direction after the first pass: richer, like a dark teal Christmas diorama. The second build keeps every layout from this document and changes only the surface treatment.

- **Ground** is `night` with two large soft ellipses over it: palette green at 16% and gold at 8%. That reads as depth without adding a colour to the palette.
- **Type** is gold for display and numbers, cream for body, amber for the signoff and the breather line. Subheads are set in caps with 2.5 to 3px tracking.
- **Panels** are `slateDark` at 82% with a hairline gold stroke at 22%. Near-opaque, because at 60% the snow behind them killed the text.
- **Buttons** are amber with ink labels, not red. Red read as an alert on a dark ground; amber reads as warm light.
- **Bokeh** is 14 to 18 small gold ellipses at 10 to 24%, named `bokeh`, so they can be hidden in one click during review.
- The HUD stays quiet: two frosted chips, gold numbers, and the immunity ring got an 8px stroke plus a 14px glow ring behind it, because a thin line read as a selection box rather than a shield.

## As built in Figma

File `mSaUbQ9DwaAdKkflN05ZPl`, page 1, four frames side by side at y=80, each 1920x1080:

- `01 Title` (7:2) - logo, subtitle, Start, cream rules panel right (1210..1800, 392..844), leaderboard plate below it, sled and dog bottom left, sound toggle top right.
- `game` (no frame of its own yet) — HUD states live on frame `02 Game HUD` (4:59).
- `03 Pause` (4:105) - dimmed scene at 55 percent night, cream dialog 640x420.
- `04 Results` (7:58) - waving group at top, greeting set as two lines, signature, breather line in red, tally in copper, initials, Fly again, leaderboard plate right.

Tokens built in the file: `Colour` collection (13 palette colours, bound to fills and text) and `Radius` (12/20/28/44). Text styles: `Display/Hero`, `Display/H1` to `H3` in Fraunces SemiBold, `Body/L/M/S` and `Button` in Nunito, `Number/Hero`, `Number/M`, `Label/Caps`, `Signoff`.

Two things the build proved worth knowing:

- The greeting cannot be one line at 60px: "Merry Christmas and Happy New Year!" measures wider than 1000px in Fraunces SemiBold, so it is set as two deliberate lines. Never leave it to wrap, the second line lands on the body copy.
- Both right-hand panels are near-opaque. At 0.75 the house sprite behind them bled through and read as a smudge behind the leaderboard.

## Title screen, draft v2 (`01b Title draft`, node 14:3)

Brendan's revision, which supersedes the first title layout above:

- **Hero centred.** The rig sits in the middle of the frame at roughly 620 wide, the dog leading right. In the build the dog animates its five-frame run loop in place.
- **Start flying directly underneath**, centred, soft style: sand fill, 2px copper outline, drop shadow.
- **Rules are hidden.** A small "How it works" pill sits bottom left with a "?" in a ring; tapping it opens the rules panel as an overlay, not a page.
- **No leaderboard on the title.** Top five lives on the results card only, which is also where the initials entry already happens.
- **Title copy changed.** "Sled & Dog" was dropped as it described the props rather than the thing; the draft reads **"Iri's Christmas Flight"**. Needs Brendan's sign-off; alternatives considered were "Iri Takes Flight" and "Merry Sledding".
- **The backdrop is pre-washed**, with cream gradients baked into the image rather than stacked as overlay rectangles, because the overlays cut visible horizontal seams through the trees and chimney.

## UI v3: felt and paper (current, supersedes everything above)

Figma page **UI v3** in the same file. Seven frames, left to right: `00 Components`, `01 Title`, `01a How it works`, `02 Game HUD`, `02b Star protection`, `03 Pause`, `04 Results`. PNGs of each are in `ui/v3/`. The build scripts are in `figma/` (`lib.js` holds the helpers; `run.py setup.js` then `title.js`, `game.js`, `results.js` rebuilds the page).

**The idea.** Every surface is a piece of craft card laid on the scene: cream paper, red felt buttons, a dashed stitch inset 5 to 14px inside every edge, and a solid offset shadow under each piece (6px for buttons, 10px for cards) plus a soft one below it. It comes from the diorama reference and gives the UI a texture of its own without adding colours.

**Components** (all on `00 Components`, screens use instances):
- `Button/Primary`: red, 100 tall, fully round, gold stitch, cream label 36. One per screen, always the forward action.
- `Button/Secondary`: cream with a copper hairline and copper stitch, ink label. Pause only.
- `Button/How it works`: small pill, 64 tall, top right of the title.
- `Icon/Sound`, `Icon/Mute`, `Icon/Pause`, `Icon/Close`: 72 round. Same shape everywhere, which fixes the old pill-versus-circle mix. Exported to `assets/icons/svg` as `sound`, `mute`, `pause`, `close` (`-plate.svg` is the one with the plate). The same set also exists as `help` (44, mobile only), `rotate` (portrait blocker pictogram) and `drag` (rules tile); `assets/icons/README.md` is the mapping.
- `Chip/Presents`, `Chip/Best`: HUD, 88 tall, cream at 94 percent.
- `Hint`: ink pill with cream text. The one dark element, so it reads as information rather than something to press.
- `Card/Paper`, `Slot/Empty|Focus|Filled`.

**Screen decisions:**
- **Title.** Title, italic line, the rig, then Start, all on the centre line. A low fog bank behind the button keeps it off the tree texture. How it works and sound live top right.
- **How it works** is an overlay over the dimmed title: 2 by 2 rules, each a sand tile plus two short lines, and a Start button on the card so nobody has to close it first.
- **HUD.** Presents top left, Best top right, sound and pause bottom right, the first-run hint bottom centre. Nothing else.
- **Star protection.** A gold arc on a pale track around the sled drains clockwise from twelve o'clock over 5 s. A `Safe 3s` tag sits on the top of the ring where the arc starts.
- **Pause.** Card with heading, an italic line ("Iri is catching her breath"), Resume as primary, Restart and Sound as two equal secondaries.
- **Results** is a folded card. The left page is the greeting: the three waving, "Merry Christmas / and Happy New Year!", the line, and the signature in red italic. The right page is the run: the breather line, the presents tally, initials, top five with your row in gold. **Fly again sits under the card**, not on it, so the card stays a card.

**Changes from the older spec:**
- The tally is **copper on cream**, not gold. Gold text on cream fails contrast, so gold is kept for the star, the shield and your leaderboard row.
- The first initials slot takes focus on arrival (the old note said the middle one).
- Copy changes are already in `content.js`: the title, the lowercase italic subtitle, the 14 s hint ("Drop when a chimney is right below you", because drops now fall straight down), the pause line, `hud.shield`, and Sound on / Sound off.

**Motion for the build** (nothing in Figma animates):
- Buttons press down 4px into their offset shadow on tap and lift back over 120 ms.
- Cards and overlays rise 24px and fade in over 220 ms.
- On the results card the numbers count up over 0.8 s, then the focus slot's caret blinks.

**HUD caption, corrected.** The top-left chip reads **PRESENTS DELIVERED**, not "Presents". A bare "Presents" read as an inventory of presents still in the sack rather than a tally of what has been delivered. The chip is 422 wide to hold the caption on one line beside the count, and the Best chip sits 42px to its right.

## UI v3 mobile: landscape phone (same file, page "UI v3 mobile")

Eight frames at 1x CSS pixels: `00 Components`, `01m Title`, `01am How it works`, `02m Game HUD`, `02b` shield, `03m Pause`, `04m Results` (all 844 x 390), and `03m Rotate` at 390 x 844. PNGs are `ui/v3/m*.png`. Rebuild with `figma/run.py mob_comp.js`, then `mob_sc1.js`, `mob_sc2.js`, `mob_sc3.js`, in that order.

**Why a separate set.** The desktop screens are drawn at 1920x1080 and scaled to fit. On an iPhone in landscape that is a 0.36 scale, which put the HUD caption at about 6px and the round buttons at 35px. Mobile is not the desktop layout shrunk; it is the same design at phone numbers.

**The rules that make it work:**
- **Nothing below 11px.** HUD captions are 9 to 10px in caps with 8% tracking, body 11 to 16, headings 26 to 46.
- **Tap targets are 44 minimum.** Round buttons 44, initials slots 44 x 48, secondary buttons 120 x 42, primary 300 x 56.
- **20px edge margin**, then add `env(safe-area-inset-left/right/bottom)` at runtime. The hint pill sits at `bottom: 20 + inset`, clear of the home bar.
- **The HUD caption shortens to DELIVERED**, because "PRESENTS DELIVERED" will not fit beside the count at 10px.
- **Results drop to the top three** rows and put the greeting and the tally side by side, so nothing needs scrolling. The 660px-wide single column version does not fit 390px of height.
- The music toggle appears once on the pause card and once in the hold-to-rotate screen, never twice on screen at the same time.

**Build instruction, and this is the important one.** Draw the game world at 1920x1080 and scale it, but draw the UI in its own layer at device CSS pixels using these mobile numbers. Scaling one bitmap puts the type at 6px; two layers keep the world cheap and the interface readable. Same rule for the HUD hit areas: they are DOM or canvas overlays measured in CSS pixels, not world units.

**What changes on the rotate screen.** The heading sets on two lines ("Turn your phone / sideways") at 30px, with "Iri needs the runway." beneath it, and a single sound toggle.

