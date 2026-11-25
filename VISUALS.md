# Visual design

The shared visual system every screen is built from. Exact per-screen details (Calendar, Zen, Viewer, Settings, tours, time-of-day timings) are in `docs/visuals-screens.md`; read its section before changing that screen.

## Cohesion and customisation
- The app must feel like one tool on every theme. Every colour comes from the theme tokens (or the block palette on the Calendar); no hard-coded colours except the white Word pages and the zen scene art
- New UI reuses the primitives below (card, button, input, chip, popover, dialog, section rows) with their sizes and radii; no one-off styles
- Everything a theme can set (4 colours, fonts, radius, overlay style, accent following the palette, time of day) must reach every new part of the UI. Check new UI on a dark, a light and a day theme

## Overall feel
Calm, compact desktop tool. Flat surfaces with 1px borders, no heavy shadows or gradients. Rounded cards on a slightly darker background. 14px base type, line-height 1.45, tabular figures for numbers. One accent colour, only for primary buttons, selected states and focus rings: the theme's own, or the calendar palette's when the theme's "Accent follows the calendar palette" is on (Classic): grey with an all-colour palette, the complement with a one-family palette. UI chrome is not text-selectable; PDF text in the viewer is. The one exception to flat is a theme with the gloss finish (Aero).

## Themes
Colour values live in code: presets in `shared/theme.ts` (`PRESET_THEMES`), palettes and their accents in `shared/colors.ts`, fallback tokens in `src/theme/tokens.css`.
- Presets: Classic (dark and light, picked by Mode), Preppy pink (light; Nunito, Playfair Display headings, radius 16), Midnight (dark; Inter), Sage (light; Inter, Lora headings, radius 12), and the day themes Koi (Nunito, radius 14), Forest (Inter, Lora headings) and Mountains (Atkinson Hyperlegible, Lora headings, radius 8), and Aero (light, Frutiger Aero: System font, radius 12, gloss finish, ocean night version). Mode (System, Light, Dark) turns Classic and every light theme dark or light: a light theme's Dark is its night version (`nightVersion`), System follows Windows; dark-only themes stay dark, and the whole app follows the theme. With "Theme follows the zen scene" on, zen wears its scene's theme and every other screen the chosen one
- A theme is 4 colours (bg, panel, text, accent) plus body and heading font, radius, overlay style (Auto, Dark, Light) and finish (flat, or gloss: Aero's sky, glass panels in a light frame, one glass orb for buttons, pills and blocks, icon buttons round unless Corner roundness is low; extra CSS from tokens, `shared/finish.ts`, details in `docs/visuals-screens.md`). Derived: surface-2 = panel 6% (dark) / 4% (light) toward text; border = 12% / 14%; divider (between sections) = 26% / 28%; text-2 = text 28% toward panel; muted = 42%; accent-ink = #1b1a1f or white, whichever contrasts more
- Contrast auto-fix on panel: text ≥ 7:1, text-2 ≥ 4.5:1, muted ≥ 4.4:1, accent-ink on accent ≥ 4.5:1, accent-text and danger ≥ 3:1. Nudge toward black or white in 5% steps; list what was adjusted
- Radius R (0–24, default 10): xs R-4, sm R-2, lg R+4. Cards lg, buttons and inputs sm, chips xs
- Selected state: accent 24% over surface-2, accent border, accent-text
- Marked (a high-priority key date pill, a new preset on import): accent 14% over surface-2, edge accent 65% toward border, text colour; never a bare thin line
- Applied before first paint (`cmtheme://local/theme.css`), so there's no flash of default colours; the live sheet then replaces it
- Follows the time of day: light themes can fade to a night version on the sun clock (`shared/sun.ts`), text always ≥ 7:1 (timings in `docs/visuals-screens.md`)
- Fonts, bundled as woff2 (400/600/700): System, Inter, Nunito, Atkinson Hyperlegible, Lora, Playfair Display

## Typography
- Top bar title, centred: the app name on Home 36px/700 (-0.01em), boldest, a screen name 28px, a file name 18px/600, body font, text colour. Back is a button
- Card and dialog headings (h2): 22px, UPPERCASE, letter-spacing 0.06em, text-2, weight 650
- Field labels 12.5px/600 in the text colour (grey is only for explanations); helper text under settings 11.5px muted, line-height 1.5
- One size scale: 10.5 (tiny uppercase labels), 11.5, 12.5, 14, 16, 22, 26 (stat numbers), 28/36 (titles); zen clocks 30/44/64. Blocks: 12px names, 11px times
- Stat tiles: number 26px/650, label 10.5px UPPERCASE, letter-spacing .06em, muted
- Shortcut keys: monospace (ui-monospace, Cascadia Mono, Consolas)

## Components
- Card: surface, 1px border, radius-lg, padding 16, column, gap 12. Clickable cards (tiles): hover = muted border
- Button: surface-2, 1px border, radius-sm, 7px 14px; hover = muted border; disabled .45. Primary = accent bg, accent-ink, 600, hover brightness 1.08; ghost, small (4px 10px, 12.5px), big (full width, 12px, 15px)
- Focus: 2px solid accent outline, offset 1px
- Inputs: surface-2, 1px border, radius-sm, 6px 8px
- Chips and pills: 999px, a 2px border edge (`--pill-edge`, every pill and chip alike), 4px 11px; selected chip = solid accent
- Segmented control: surface-2 track, 3px padding; active = surface, shadow 0 1px 2px rgba(0,0,0,.25), 600
- Icon buttons 34×34 (46×46 large); 18px line icons, stroke 1.7, round caps
- Popovers: surface, border, radius, shadow 0 8px 24px rgba(0,0,0,.25). Dialogs: surface, border, radius-lg, padding 16, backdrop rgba(0,0,0,.5), max width 560–760px (1180px for the banded dialog `dialog-bands`, see docs/visuals-screens.md); drawn on the page itself (`OnPage`), so they always fit the window
- Folding sections: border line above, heading with chevron, muted summary when folded; groups inside split by a dashed line
- Spinner 16px ring, accent top, 0.8s. Tooltip inverted, radius-xs, 12px
- Help: explanations are a small ? (18px round, `Help`) that shows the text in a popover on hover or click; only warnings and errors stay as text on the page
- Lists: rows on surface-2, radius-sm, 4–6px gap; key lists striped
- Settings-style sections: heading with actions on the right, rows split by 1px lines, label left, control right
- Themed scrollbars: muted at 60%

## Screens in short
- Calendar: blocks in full palette colour with a deeper left edge and dark ink text ≥ 4.5:1 (light only where dark can't read), or the panel colour with that switch on; 8 hues × 5 values per hue (`shared/colors.ts`), only the middle three pickable; passed time hatched, today lightest, now line (and its time pill) in the text colour with a 1px panel-colour edge, so it is darker or lighter than every block; nothing on a block grey except text
- Zen: pixel scenes coloured by time of day, not by theme (on Aero only: smooth glossy scenes, `docs/zen-scenes.md`); text on a plate kept ≥ 7:1
- Viewer: floating toolbar that fades when idle; pages white, rounded, framed (Aero: glass pane)
- Reduced motion in Windows stops every animation and crossfade

## Layout
- Main screen width grows with the window: 1100px up to 78% of it, at most 1680px; centred, 18px/22px padding; below 900px 10–12px. Rows of controls wrap on narrow windows
- Top bar: 3 columns, title in the middle, settings gear on the right. the days-left pill sits beside the settings gear on every screen but the Calendar
