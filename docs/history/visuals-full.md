<!-- Full VISUALS.md as it was on 2026-11-11, before it was slimmed. History only: VISUALS.md is current. -->

# Visual design

Build the UI with this visual system and settings model.

## Overall feel
Calm, compact desktop tool. Flat surfaces with 1px borders, no heavy shadows or
gradients. Rounded cards on a slightly darker background. Small type (14px base,
line-height 1.45). One accent colour, used only for primary buttons,
selected states, focus rings and progress. It's the theme's own accent, or, when the theme's
"Accent follows the calendar palette" is on (Classic), the palette's: neutral grey with a
palette of all colours, the complementary colour with a palette of one family. Numbers always use tabular figures.
UI chrome is not text-selectable (user-select: none); PDF text in the viewer stays
selectable so highlighting works.

## Colour tokens (CSS variables on :root)
Default is dark. Follow prefers-color-scheme for light.

Classic dark:
  --bg #18191c   --surface #222327   --surface-2 #2b2c31   --border #36373d
  --text #ececee --text-2 #b4b5bb    --muted #8a8b92
  --accent #c9cad0  --accent-ink #1b1a1f (label on accent)  --danger #e06c6c
  heat ramp (for the study calendar): #2b2c31 #5c4426 #8a6330 #b8823d #f0b465

Classic light:
  --bg #f3f2ef   --surface #ffffff   --surface-2 #f0efeb   --border #dcdad4
  --text #1c1c1e --text-2 #45464b    --muted #74757b
  --accent #55565c  --accent-ink #ffffff
  heat: #ebe9e4 #f3d7ae #e4ae67 #c47f26 #8a530e

Extra presets:
  Preppy pink (light): bg #fdf5f8, panel #fff, text #2e2329, accent #f4bccc,
    accent-ink #3b2230, accent-text #ad4a74, border #f2d8e1,
    body font Nunito, heading font Playfair Display, radius 16
  Midnight (dark): bg #0e1320, panel #161d2d, text #e7eaf3, accent #7fa7ff, font Inter, radius 10
  Sage (light): bg #f1f4ee, panel #fff, text #1d2820, accent #3d7651, body Inter, headings Lora, radius 12

Accent per palette of one family (dark background; 40% toward black on a light one):
  Light pink #5cc8b0 (teal)   Bubblegum #3fd6a0 (mint)   Sage #c48aa8 (dusty rose)   Peach #6aa8e8 (sky blue)

## Theme engine
A theme is 4 main colours (bg, panel, text, accent) plus font, radius and overlay
style. Everything else is derived:
- surface-2 = panel mixed 6% (dark) / 4% (light) toward text
- border = panel mixed 12% (dark) / 14% (light) toward text
- text-2 = text mixed 28% toward panel; muted = text mixed 42% toward panel
- accent-ink = near-black #1b1a1f or white, whichever contrasts more with accent
- Auto-fix contrast: text >= 7:1 on panel, text-2 >= 4.5:1, muted >= 4.4:1,
  accent-ink >= 4.5:1, accent-text/danger >= 3:1. Nudge toward black/white in 5%
  steps until it passes. Show which colours were adjusted.
- Radius scale from one value R (0 to 24, default 10): xs R-4, sm R-2, base R, lg R+4.
  Cards use lg, buttons/inputs sm, small chips xs.
- Selected/toggled state: background color-mix(accent 24%, surface-2), border accent,
  text accent-text.
- Save the computed variables and apply them before first paint, so there's no
  flash of default colours (served as a stylesheet, `cmtheme://local/theme.css`).
- Classic is one card with a dark and a light version, picked by Mode. Every other theme is
  only dark or only light, and the whole app follows it, whatever Mode or Windows say.

## Fonts
Bundled locally (woff2, weights 400/600/700): System (system-ui, Segoe UI, Roboto),
Inter, Nunito, Atkinson Hyperlegible, Lora (serif), Playfair Display (serif).
Separate body font and heading font settings.

## Typography
- App title: 40px, centred in the top bar, weight 650, letter-spacing -0.01em
- Card headings (h2): 26px, UPPERCASE, letter-spacing 0.08em, colour text-2, weight 700
- Field labels: 12.5px, text-2
- Helper descriptions under settings: 11.5px, muted, line-height 1.35
- Stat tiles (e.g. days left, lessons done): big number 26px/650 + tiny UPPERCASE
  label 10.5px, letter-spacing .06em, muted
- Shortcut keys: monospace (ui-monospace, Cascadia Mono, Consolas)

## Components
- Card: surface bg, 1px border, radius-lg, padding 16, flex column, gap 12
- Category tiles: cards, clickable, hover = border becomes muted
- Button: surface-2 bg, 1px border, radius-sm, padding 7px 14px; hover = border becomes muted;
  disabled opacity .45. Variants: primary (accent bg, accent-ink text, weight 600,
  hover brightness 1.08), ghost (transparent), small (4px 10px, 12.5px), big (full width, 12px pad, 15px)
- Focus: 2px solid accent outline, offset 1px
- Inputs/selects: surface-2 bg, 1px border, radius-sm, padding 6px 8px
- Chips / pills: fully rounded (999px), 5px 12px; selected chip = solid accent
- Tabs & segmented control: surface-2 track with 3px padding; active item = surface bg,
  shadow 0 1px 2px rgba(0,0,0,.25), weight 600
- Square icon buttons 34x34 (46x46 large); icons are 18px line icons, stroke 1.7, round caps
- Popovers/context menus: surface bg, border, radius, shadow 0 8px 24px rgba(0,0,0,.25)
- Dialogs: surface, border, radius-lg, padding 16, backdrop rgba(0,0,0,.5), max width 560 to 760px
- Dropzone (for picking the main folder): 1.5px dashed border; drag-over overlay =
  bg at 80% with a 2px dashed accent box
- Spinner: 16px ring, border colour, accent top, 0.8s spin
- Tooltip: inverted (text colour as bg, bg colour as text), radius-xs, 12px
- Lists: rows on surface-2, radius-sm, 4 to 6px gap; striped alternate rows for key lists
- Time blocks: filled with their full colour, 3px darker left edge. Text is a very dark or very
  light tint of the block's own colour (at least 4.5:1), never pure black or white.
  A block has a colour tag: one of 8 hues (red, orange, yellow, green, teal, blue, purple, pink)
  in light, mid or dark. The palette in use (`shared/colors.ts`) has its own version of each tag, so changing it recolours
  every block. Classic, Neon, Preppy pink, Midnight, Meadow, Sunset and Muted have all 8 hues. Light pink,
  Bubblegum, Sage and Peach stay in one colour family: every tag is a different shade of that family.
  Light = mid 35% toward white, dark = mid 28% toward black
- Passed block: colour 45% on surface, left edge 75%, text tinted with the block colour
- Cancelled block: colour at 10%, also on the left edge, muted crossed-out name, "cancelled" after the time
- Lesson circle: 15px on a block, in the block's text colour, top left, because a selected block's
  buttons sit top right. Empty ring = not started, half-full ring = started, full disc with a cut-out check = done, so shape tells them apart, not colour
- Before the calendar starts: surface with faint diagonal lines (muted 9%, every 11px), no hour lines, day names
  at 40%, a dashed accent line where it starts, and a small muted note when it's 2 days or wider
- Goal on the calendar: looks like a one-time block (dashed edge), filled with the palette's mid red, or with
  the complement in a palette of one family, and "!" before its name
- Goal pill: fully rounded, surface-2, name in text-2 and days left in text at weight 600.
  High priority = accent border
- Week grid: fills the window's width and height, hour rows share the height (32px at least), day names stay on top when the grid scrolls.
- Now line: 2px accent line across the week, accent time label in the hours column, 8px dot on today.
  Passed time: bg at 45% over the grid
- Study calendar: 20px squares, 4px gap, heat levels for completed lessons,
  future days = outlined only, today marked with a small triangle under the cell
- Progress bar toward the goal: thin 3px accent bar
- Themed scrollbars: color-mix(muted 60%, transparent)

## Zen view
- Scenes: pixel art, filling the card, anchored bottom left. Drawn on a canvas about 320 pixels across and scaled up by a whole number of screen pixels with sharp edges, so every pixel is the same size. Soft changes of colour (sky, haze, glow, deep water) are flat bands whose colours sit close together in value, with ragged, stepped edges where they meet: no checker dither and no smooth gradients. Slopes get short upright strokes of trees, only a little darker or lighter than the slope. Clouds have 4 close shades, lit on top and shaded underneath
- Forest: sky, far and mid hills, a lake that mirrors the sky and hills with shimmering lines, a near bank with spruces
- Mountains: pale teal sky over a golden haze at the horizon, long bands of cloud with a warm rim, 4 ridges that go from golden haze in the distance through olive to deep green close by, yellow-green light on the slopes, and dark spruces and bushes in front with a faint rim of light
- Street: deep blue sky and two lights, sun and shade, that change with the time of day (`TOWN` in `shared/zen.ts`). Every material (brick, mortar, tiles, wood, plaster, stone, leaves) has one plain colour and is lit by the sun or the shade, so brick is vivid orange in the low sun and dark blue-brown at night. Bricks are in two-point perspective: the courses of each wall run to its vanishing point, and bricks get shorter and thinner with distance (about 6 by 2 pixels with 1 pixel of mortar close by). Where they'd be smaller than 2 pixels they blend into an even brick colour with only the courses showing. A few close colours, now and then a dark brick. Windows, battlements and roof tiles follow the same perspective. Cobblestones are round stones of 4 close greys and pinks with dark gaps, laid evenly in perspective. From 19:30 to 06:30 lamps, string lights and some windows glow in warm yellow, fading over an hour
- Street: the lane runs into the card left of the middle, so a wide wedge of sky opens above it. The ivy-covered building on the left faces us almost straight on in soft light; the building on the right runs away from us, lit by the sun. A lamp on a bracket hangs over the lane; red ivy leaves drift down
- Koi: water seen from above with darker dithered patches, slow rings, a faint reflection of the sun or moon, glints, and water lilies with a notch, a darker rim and veins, some with a pink flower. The koi swim under the lilies
- Colours come from the time of day, not the theme (`shared/zen.ts`). Each scene has keyframes: night (until 04:30), dawn 05:30, morning 07:30, day 12:30, afternoon 16:30, golden hour 18:45, sunset 20:00, blue hour 20:45, night from 21:45. Between two keyframes every colour is blended minute by minute. Mountains takes its colours from a warm pixel-art evening in the hills: pale teal sky, golden haze, olive and deep green ridges; greener at noon, orange at sunset, dark blue at night
- Moving: about 12 frames a second. Clouds drift over 3 to 5 minutes, stars twinkle, the water shimmers. Spruces sway in the wind, a few pixels at the top and none at the trunk, each on its own rhythm and stronger in slow gusts. On the Street, gusts run across the ivy: loose leaves turn their lighter side up or lift a pixel. The sun or moon crosses on a low arc between the text and the day panel, low enough that a wide window doesn't cut it off. With reduced motion turned on in Windows, everything stands still
- Koi fish: 5, flat colours that stay the same all day (white with red, orange, gold, white with black and red, dark with white). About 85 units long, in pixels, with a shadow, a tail that swings and small fins. They swim at about 14 scene units a second in an ellipse under the text and left of the day panel. Asleep (22:00 to 06:00): close together, still, dimmer, a very slow tail, and small pixel "z"s fading above them
- Text sits on a plate at 86%, since the sun and moon pass behind it. The plate is the colour of the upper sky (the water for Koi), darkened or lightened just enough that the text is at least 7:1 and secondary text at least 4.5:1 at every minute: date 12.5px, clock 64px/650 with tabular figures, status 16px/600, calm line 13px
- Breathing circle: 96px, only there while it runs, full while holding in, smallest while holding out. A small button next to Breathe shows the seconds, such as 4-4-4-4
- Day panel: frosted glass, the surface colour at 72% over the scene blurred by 6px (the day column inside at 55%), so it takes on the scene's colours while text stays readable. 420px wide at most, 46% of the card. Blocks look the same as in the week, in one column
- Zen 2: the panel shows 4 hours, a quarter of its height each. The now line stays in the middle, what's above it is dimmed, and blocks and hours slide up, 1 second per minute. Block text is 15px
- Test time slider: dashed plate at the bottom of the scene, only when running from the project
- Below 760px window width the panel goes under the clock and the clock is 44px

## Layout
- Main screen max width 1100px, centred, 18px/22px padding
- Top bar: 3-column grid, title in the middle, stat pills + settings gear on the right
- Below 900px window width: tighter padding (10 to 12px) and gaps

## Viewer / test mode (floating controls over the document)
Two overlay styles, chosen per theme:
  dark: overlay bg rgba(24,25,28,.88), border rgba(255,255,255,.08), text #ececee,
        hover rgba(255,255,255,.08), separators rgba(255,255,255,.12), stage bg #111214
  light: overlay bg rgba(255,255,255,.93), border rgba(0,0,0,.08), text #1f1d1e, stage bg #f2f0ef
- Toolbar: pill-ish bar (radius 14), padding 6, backdrop-filter blur(8px),
  fades + slides down 8px when idle
- Toggled toolbar button (active pen, highlighter, etc.): accent at 22% bg, accent at 50% border
- Toasts and badges (e.g. "Saved to My notes"): fully rounded, dark translucent

## Settings model
Settings dialog: each row = label + one-line muted description on the left, control on the right.
Appearance dialog:
- Mode: segmented System / Light / Dark
- Theme grid of preview cards (mini swatch showing bg, a panel with "Aa", and an accent bar)
- Edit fields: Background, Panels, Text, Accent (colour pickers), Body font, Heading font,
  Corner roundness (slider 0 to 24), Overlay style (dark/light), Start screen background
  (none / colour / image)
- Live preview; "Save as new theme", "Save", "Reset to my saved theme", "Reset to default"
- Import / export themes as files (including the background image)
Other settings: interface size (UI scale), editable keyboard shortcuts with conflict
detection + swap.
Shortcuts: striped rows of name + where (muted) and the key on a monospace button.
Clicking it shows "Press a key…" in the selected state; Esc cancels. A taken key shows
under the row: "Ctrl+S is already used by Save your notes." with Swap (primary) and Cancel.
A fixed key says why it can't be used. Changed rows get a Reset, and Reset all sits at the top.