# Visual design

Build the UI with this visual system and settings model.

## Overall feel
Calm, compact desktop tool. Flat surfaces with 1px borders, no heavy shadows or gradients. Rounded cards on a slightly darker background. 14px base type, line-height 1.45, tabular figures for numbers. One accent colour, only for primary buttons, selected states and focus rings: the theme's own, or the calendar palette's when the theme's "Accent follows the calendar palette" is on (Classic): grey with an all-colour palette, the complement with a one-family palette. UI chrome is not text-selectable; PDF text in the viewer is.

## Themes
Colour values live in code: presets in `shared/theme.ts` (`PRESET_THEMES`), palettes and their accents in `shared/colors.ts`, fallback tokens in `src/theme/tokens.css`.
- Presets: Classic (a dark and a light version, picked by Mode), Preppy pink (light; Nunito, Playfair Display headings, radius 16), Midnight (dark; Inter), Sage (light; Inter, Lora headings, radius 12), and the day themes Koi (Nunito, radius 14), Forest (Inter, Lora headings) and Mountains (Atkinson Hyperlegible, Lora headings, radius 8). Every theme except Classic and a theme that follows the time of day is only dark or only light, and the whole app follows it. With "Theme follows the zen scene" on, the zen view wears the theme of its scene (Koi, Forest, Mountains) and every other screen the chosen theme
- A theme is 4 colours (bg, panel, text, accent) plus body and heading font, radius and overlay style. Derived: surface-2 = panel 6% (dark) / 4% (light) toward text; border = 12% / 14%; text-2 = text 28% toward panel; muted = 42%; accent-ink = #1b1a1f or white, whichever contrasts more
- Contrast auto-fix on panel: text ≥ 7:1, text-2 ≥ 4.5:1, muted ≥ 4.4:1, accent-ink on accent ≥ 4.5:1, accent-text and danger ≥ 3:1. Nudge toward black or white in 5% steps; list what was adjusted
- Radius R (0–24, default 10): xs R-4, sm R-2, lg R+4. Cards lg, buttons and inputs sm, chips xs
- Selected state: accent 24% over surface-2, accent border, accent-text
- Marked (a high-priority goal pill, a new preset on import): accent 14% over surface-2, edge accent 65% toward border, text colour; never a bare thin line
- Applied before first paint (`cmtheme://local/theme.css`), so there's no flash of default colours
- Follows the time of day (a switch on any light theme; on for Koi, Forest, Mountains), on the sun clock (`shared/sun.ts`: real sunrise and sunset for the date and the latitude in Settings become 06:00 and 20:00 of the scenes' reference day; the zen Test time and Test date move it too). On that day: full colours 08:00–16:00, dimming toward the night colours with half of the night accent in them (up to 22%, so dusk stays light and coloured) until 20:15, then a 0.6 s crossfade of the whole app to the night version (an instant switch on a bigger jump of the Test time slider) (no mid tones, text always ≥ 7:1; none with reduced motion), deepening until 21:45, lifting from 04:30 and crossfading back to the dimmed day at 06:00. Night colours: the preset's own, or derived (accent-tinted near-black). Koi, Forest and Mountains tint bg 12% and panel 4% with their scene's sky (water for Koi). The bg is pushed away from the edge colours of the chosen zen scene (lighter by day, darker at night) until it's ≥ 1.2:1 against each, or as far as black gets from a nearly black night sky
- The Week view's card wears the app's colours at every time of day; its edge is the border 20% toward text, so it stays apart from the card and the page
- Fonts, bundled as woff2 (400/600/700): System, Inter, Nunito, Atkinson Hyperlegible, Lora, Playfair Display

## Typography
- App title: 40px, centred in the top bar, weight 650, letter-spacing -0.01em
- Card headings (h2): 26px, UPPERCASE, letter-spacing 0.08em, text-2, weight 700
- Field labels 12.5px text-2; helper text under settings 11.5px muted, line-height 1.35
- Stat tiles: number 26px/650, label 10.5px UPPERCASE, letter-spacing .06em, muted
- Shortcut keys: monospace (ui-monospace, Cascadia Mono, Consolas)

## Components
- Card: surface, 1px border, radius-lg, padding 16, column, gap 12. Category tiles are clickable cards; hover = muted border
- Home: each main folder is a card; its tiles are on surface-2, name in the body font 15.5px/600 (at most 2 lines), count in stat-tile style; the Empty row is a folding-section head with a muted count and tiles with a muted 0
- Button: surface-2, 1px border, radius-sm, 7px 14px; hover = muted border; disabled .45. Primary = accent bg, accent-ink, 600, hover brightness 1.08; ghost, small (4px 10px, 12.5px), big (full width, 12px, 15px)
- Focus: 2px solid accent outline, offset 1px
- Inputs: surface-2, 1px border, radius-sm, 6px 8px
- Chips and pills: 999px, a 2px border edge (`--pill-edge`, every pill and chip alike), 4px 11px; selected chip = solid accent
- Segmented control: surface-2 track, 3px padding; active = surface, shadow 0 1px 2px rgba(0,0,0,.25), 600
- Icon buttons 34×34 (46×46 large); 18px line icons, stroke 1.7, round caps
- Popovers: surface, border, radius, shadow 0 8px 24px rgba(0,0,0,.25). Dialogs: surface, border, radius-lg, padding 16, backdrop rgba(0,0,0,.5), max width 560–760px
- Folding sections (block dialog): a 1px border line above each, a 14px/600 heading with a muted chevron (turned when open), and when folded a 12.5px muted summary on the right. Inside, groups are split by a 1px dashed border line and can have a small label (stat label style)
- Dropzone: as wide as the Calendar button, fills the rest of the window, a folder icon in an accent circle and the content centred; 1.5px dashed border; drag-over = bg 80% with a 2px dashed accent box
- Spinner 16px ring, accent top, 0.8s. Tooltip inverted, radius-xs, 12px
- Lists: rows on surface-2, radius-sm, 4–6px gap; key lists striped
- Themed scrollbars: muted at 60%
- Tour: the screen dims (rgba(0,0,0,.5)) except the highlighted part, which gets a 2px accent ring; a popover-style bubble (at most 320px) beside it with a step count (stat label style), a 16px/650 title, text-2 text, and Skip tour, Back and Next/Done (primary). A try-it step adds a 600-weight accent line and lets clicks through to the spot. The spot moves in 0.25s (none with reduced motion); faded toolbars stay shown during a tour

## Calendar
- Week grid fills the window; hour rows share the height (32px at least); day names stay on top when it scrolls
- Time block: full colour, a 3px left edge one value deeper, text a very dark or very light tint of its colour (≥ 4.5:1). Colour tags: 8 hues × light, mid, dark, on a ladder of five values per hue (`shared/colors.ts`): lighter (mid 64% toward white), light (35%), mid, dark and darker (lightness × 0.76 and × 0.56 with the mid's colour strength × 1.2 and × 1.25, never mixed with black; yellows turn toward orange). Only the middle three can be picked; the outer two are for breaks and edges. Nothing on a block is grey except text. One-family palettes use shades of one family
- Passed block: colour 45% on surface, edge 75%, hatched with its colour at 22% (-45°, every 7px), a soft texture rather than stripes, running on across its breaks. Cancelled: colour 10%, muted crossed-out name, "cancelled" after the time. A cancelled block with another block over it: hidden outside Edit calendar; in Edit calendar a dashed muted outline at 55%, "cancelled · hides after editing", and a helper line under the week
- Tick circle (blocks that count as tickable): 15px, top left, block text colour; empty ring, half-full ring, full disc with a check
- Break inside a block: a full-width band at its time with square corners, 1px clear of the block above and below, one value lighter than the block on every theme (a light block's break is the lighter value), with cut edges (a 1.5px dashed line top and bottom in the block's edge colour) that only breaks have. Text a block-ink of that value, 11px, vertically centred at the left: a pause mark (two bars), name 600 and time tabular. Under 16px tall the pause mark and the time at 9.5px, under 11px only the cut edges (the block's tooltip lists its breaks). Behind the block's name and time, which stay above the first break when there's a line of room there (generalised to fit it); a band the name or time still crosses shows only its pause mark and time, on the right, and no text if even that would touch them. Passed: the value 60% over surface, text like the passed block's
- Finished early (ticked done before its planned end): from the tick down the block is washed out (surface 66% over it, so it shows through and isn't taken for a break), under a 1px dashed line in its edge colour, with "done early" 600 and the time freed, 11px, shrinking like a break's text; the edge runs the block's whole height
- Generalised like a map, on every block (`BlockBody.tsx` measures it): when the name and time don't fit whole (no broken words, no cut-off time), first the topic goes (a typed one or a pinned file's name), then the time, then the name, and the emoji stays with the circle; a name with no emoji stays, broken where it has to. The tooltip always has both. Done-early text hides under 68px wide
- One-time block and goal: a 4px dashed inner edge, block ink 45% over its colour, following the block's rounded corners (a repeating block has its left stripe instead); a goal is the palette's mid red (the complement in a one-family palette) with "!" before its name
- Goal pill: rounded, surface-2, name text-2, days left text 600; high priority = the marked look; a 14px file icon before the name when the goal has a file
- Now line: 2px accent, time label in the hours column, 8px dot on today; passed time = bg 45% over the grid, hatched (muted 16%, -45°, every 9px)
- Today's column: surface with 5% accent and a 1px accent edge at 45%, the lightest column, never grey
- Before the start date: faint diagonal lines (muted 9%, every 11px), no hour lines, day names 40%, dashed accent line where it starts, a small note when 2+ days wide

## Zen view
- Scenes in pixel art (Forest, Mountains, Koi), colours from the time of day and Zen nights (Crisp or Balmy), not the theme; mirrored left to right by a toggle button beside the scene picker (selected state when on; not for Koi); details in `docs/zen-scenes.md`. With reduced motion on in Windows, everything stands still
- Text on a plate at 86% in the upper sky's colour (water for Koi), adjusted so text is ≥ 7:1 and secondary ≥ 4.5:1 at every minute: date 12.5px, clock 64px/650, status 16px/600, the next thing under it 14px/600 secondary (only after a block finished early), calm line 13px
- Breathing circle 96px, only while running; a button beside Breathe shows the seconds (4-4-4-4)
- Day panel: frosted glass, surface 72% over the scene blurred 6px (day column 55%), at most 420px or 46% of the card
- Zen 2: 4 hours, now line in the middle, above it dimmed, sliding 1 second per minute, block text 15px
- Test time and Test date sliders with that date's sunrise and sunset: dashed plate at the bottom (in Week view too), only when running from the project, shared by both views until the Calendar closes. The time moves the now line and passed time; the date moves only the sun clock, not the calendar
- Below 760px: panel under the clock, clock 44px

## Layout
- Main screen width grows with the window: 1100px up to 78% of it, at most 1680px; centred, 18px/22px padding; below 900px 10–12px. Rows of controls wrap on narrow windows
- Top bar: 3 columns, title in the middle, stat pills and settings gear on the right

## Viewer and test mode
- Overlay style per theme, dark or light (values in `shared/theme.ts`)
- Toolbar: radius 14, padding 6, blur 8px, fades and slides down 8px when idle; toggled button = accent 22% bg, 50% border
- Word file: its own white pages (black text, as in Word) on the stage on every theme, a soft 1px shadow, 16px apart; text wraps inside its column, also one long word, and tables keep the column widths the file gives them; toolbar with Fill in (toggled style when on; the toolbar then stays shown), Save, −, %, + and 100%. While filling in: a typable paragraph gets a 1px dashed accent outline on hover and a 2px accent outline with a 10% accent wash when typed in; empty ones keep a faint dashed outline so answer lines and cells can be seen; empty lines one after another are one place to type (the first), which grows with the answer. A marks toolbar at the top, in the test-toolbar style: Highlight swatches (yellow, green, turquoise, pink, and white with a red stroke for none), and Text swatches (black, red, blue, green)
- Toasts and badges: fully rounded, dark translucent

## Settings model
- Settings and Appearance are sections (`.settings-section`): a section-title heading with its actions on the right (Import…, Export…, Reset all), then rows split by 1px border lines. Rows: label and a short muted description left, control right in one 132px column (checkboxes 18px, accent)
- Appearance sections: Theme (7 cards in one row, Name for my own, Mode for Classic, Follows the time of day: switched off with the reason for Classic and dark themes), Colours (Background, Panels, Text, Accent in one row; Accent follows the calendar palette), Text and shape (Body font, Heading font, Corner roundness; Overlay style). Settings sections: General (Interface size, Appearance, Tours, My name, Main folder), Calendar (Latitude with °N, Zen nights, Notifications), Keyboard shortcuts
- Shortcuts: striped rows of name, where (muted) and key on a monospace button; clicking shows "Press a key…"; a taken key offers Swap or Cancel; a fixed key says why; changed rows get Reset, Reset all at the top
