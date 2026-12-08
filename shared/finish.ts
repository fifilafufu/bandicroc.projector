/**
 * A theme's finish: how its surfaces are drawn. "flat" (every theme by default) adds nothing. "gloss" is the
 * Frutiger Aero look of the Aero theme: a deep blue sky with silky light ribbons, streaks of light, a light burst
 * with rays at the top right and specks of light;
 * see-through glass cards and dialogs (strong blur, a diagonal shine streak, a bright top edge, water glow at the
 * bottom) in a thick light frame; one glass orb (curved reflection on top, glow from below) for buttons, pills,
 * round icon buttons and blocks; sparkles; and a thin title with a reflection. It is extra CSS that only the theme wearing it gets
 * (`themeCss` appends it), so every other theme's stylesheet stays exactly as it is.
 * Every colour comes from the theme tokens (the sky is the accent made deeper), so colour edits and the
 * time of day reach it. On a dark scheme the white highlights are much weaker.
 */

export type Finish = 'flat' | 'gloss'
export const FINISHES: Finish[] = ['flat', 'gloss']

export const isFinish = (value: unknown): value is Finish => FINISHES.includes(value as Finish)

/** `withSky`: the Aero sky behind everything; off when the glass and gloss are worn by another theme over its own background. */
export function finishCss(finish: Finish | undefined, scheme: 'dark' | 'light', withSky = true): string {
  if (finish !== 'gloss') return ''
  const dark = scheme === 'dark'
  const hi = (p: number) => `color-mix(in srgb, white ${p}%, transparent)`
  const tint = (color: string, p: number) => `color-mix(in srgb, ${color} ${p}%, transparent)`
  const aqua = 'oklch(from var(--accent) calc(l + 0.12) c h)'
  /** The sky's blues: the accent made deeper and a little more royal, darkest at the bottom left. */
  const sky = (dl: number) => `oklch(from var(--accent) calc(l - ${dl}) calc(c * 1.35) calc(h + 8))`
  /**
   * A silky ribbon of light: a wide see-through band along part of a huge ellipse, its two edges brighter than its
   * middle like a fold of silk, so the ribbons sweep across the window and cross each other.
   */
  const ribbon = (w: number, h: number, x: string, y: string, strength: number, width = 7) => {
    const o = 64 - width
    return `radial-gradient(ellipse ${w}% ${h}% at ${x} ${y}, transparent ${o - 1.5}%, ${hi(strength * 0.9)} ${o}%, ${hi(strength * 0.45)} ${o + 1}%, ${hi(strength * 0.3)} ${o + width / 2}%, ${hi(strength * 0.5)} 63%, ${hi(strength)} 64%, transparent 65.2%)`
  }
  /** A thin streak of light, like a long exposure: a hairline along an ellipse. */
  const streak = (w: number, h: number, x: string, y: string, strength: number) =>
    `radial-gradient(ellipse ${w}% ${h}% at ${x} ${y}, transparent 69.4%, ${hi(strength)} 69.7%, transparent 70%)`
  /** A tiny speck of light floating in the sky. */
  const speck = (x: string, y: string, r: number, strength: number) => `radial-gradient(circle ${r}px at ${x} ${y}, ${hi(strength)}, transparent)`
  /**
   * The Aero orb every control shares (buttons, pills, round icon buttons, the active segment), built like a
   * glass orb: the colour, a curved white reflection over the top that fades downward, and a brighter, more
   * saturated glow of the same colour rising from the bottom so it looks lit from inside. A rim, a thin white
   * inner line and a soft shadow set it on the page.
   */
  const orb = (base: string, rim: string) =>
    `background:radial-gradient(ellipse 56% 54% at 50% 0%, ${hi(dark ? 42 : 95)} 0%, ${hi(dark ? 22 : 62)} 62%, ${hi(dark ? 10 : 30)} 96%, transparent 100%),` +
    `radial-gradient(ellipse 62% 58% at 50% 100%, oklch(from ${base} calc(l + 0.14) calc(c * 1.35) h / ${dark ? 0.75 : 0.9}) 0%, transparent 100%),` +
    `linear-gradient(180deg, ${base} 0%, color-mix(in srgb, black ${dark ? 12 : 7}%, ${base}) 62%, ${base} 100%);` +
    `border:1px solid ${rim};` +
    `box-shadow:inset 0 0 0 1px ${hi(dark ? 10 : 45)},0 2px 5px ${tint('oklch(from var(--accent) calc(l - 0.3) c h)', dark ? 55 : 30)};` +
    `text-shadow:${dark ? '0 1px 2px rgba(0,0,0,.55)' : `0 1px 0 ${hi(70)}`}`
  /** Silver-white glass with a blue rim for plain controls, more blue for a selected one, full accent for primary. */
  const plain = dark ? 'color-mix(in srgb, var(--accent) 30%, var(--surface))' : 'color-mix(in srgb, var(--accent) 12%, white)'
  const plainRim = dark ? 'color-mix(in srgb, var(--accent) 55%, var(--surface))' : 'color-mix(in srgb, var(--accent) 70%, white)'
  const picked = `color-mix(in srgb, var(--accent) ${dark ? 55 : 40}%, ${dark ? 'var(--surface)' : 'white'})`
  const strongRim = 'color-mix(in srgb, black 22%, var(--accent))'
  /** A four-point twinkle, as in the Aero player skies. */
  const sparkle = (x: string, y: string, size: number) => [
    `radial-gradient(circle 3px at ${x} ${y}, ${hi(dark ? 70 : 100)}, transparent)`,
    `radial-gradient(ellipse ${size}px 1.2px at ${x} ${y}, ${hi(dark ? 55 : 95)}, transparent)`,
    `radial-gradient(ellipse 1.2px ${size}px at ${x} ${y}, ${hi(dark ? 55 : 95)}, transparent)`
  ]


  return [
    `html:root{--aero-shine:${hi(dark ? 18 : 75)};--aero-glow:${tint('var(--accent)', dark ? 30 : 26)}}`,
    ...(withSky ? [
    // The sky: deep blue, lighter toward a light burst at the top right, silky ribbons and thin streaks of light
    // sweeping across it, specks of light near the burst and a few twinkles.
    `html:root body{background:${[
      ...sparkle('93%', '7%', 16), ...sparkle('97%', '30%', 9),
      speck('86%', '14%', 3, dark ? 50 : 90), speck('80%', '22%', 2, dark ? 40 : 80), speck('74%', '12%', 2, dark ? 35 : 70), speck('90%', '26%', 3, dark ? 45 : 85),
      speck('68%', '30%', 2, dark ? 30 : 60), speck('77%', '38%', 1.5, dark ? 30 : 60), speck('62%', '20%', 1.5, dark ? 30 : 60), speck('84%', '44%', 2, dark ? 35 : 70),
      speck('56%', '36%', 1.5, dark ? 25 : 50), speck('70%', '48%', 1.5, dark ? 25 : 50), speck('48%', '26%', 1.5, dark ? 20 : 45),
      `radial-gradient(ellipse 14% 26% at 100% 0%, ${hi(dark ? 50 : 100)}, transparent 70%)`,
      `radial-gradient(ellipse 40% 60% at 100% 0%, ${tint(aqua, dark ? 55 : 85)}, transparent 75%)`,
      // The big loop: from the burst across the top and down the left side.
      ribbon(110, 190, '62%', '96%', dark ? 26 : 48, 5),
      // Two wide ribbons from the burst sweeping down to the bottom left, crossing in the middle.
      ribbon(160, 120, '20%', '160%', dark ? 22 : 42, 9),
      ribbon(150, 160, '-10%', '150%', dark ? 18 : 34, 8),
      ribbon(140, 90, '105%', '135%', dark ? 16 : 30, 6),
      streak(158, 118, '20%', '160%', dark ? 22 : 40), streak(108, 188, '62%', '96%', dark ? 18 : 34),
      `linear-gradient(210deg, ${sky(dark ? 0.3 : 0.02)} 0%, ${sky(dark ? 0.4 : 0.16)} 45%, ${sky(dark ? 0.48 : 0.26)} 100%)`
    ].join(',')};background-attachment:fixed}`,
    // Soft rays of light fanning out from the burst at the top right.
    `html:root body::before{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background:repeating-conic-gradient(from 200deg at 100% -4%, ${hi(dark ? 6 : 20)} 0deg 3deg, transparent 3deg 9deg);mask-image:radial-gradient(ellipse 70% 80% at 100% -4%, black, transparent 75%)}`,
    // Text straight on the sky (the title, a screen's heading) is white with a deep blue glow, readable on any part of it.
    `html:root .topbar .app-title,html:root .topbar:not(.topbar-file) .app-title,html:root .screen-heading{color:white;text-shadow:0 1px 2px ${sky(0.4)},0 0 14px ${sky(0.3)}}`
    ] : [
    // Without the sky the window is the theme's flat background: what scrolls fades out under the top bar instead of being cut
    // off in a hard line through the glass cards. (Not in the viewer, whose pane sits still.)
    `html:root .screen:not(:has(.stage))::before{content:'';display:block;position:sticky;top:0;z-index:5;height:18px;margin-bottom:-18px;pointer-events:none;background:linear-gradient(var(--bg), transparent)}`
    ]),
    // Glass: see-through panels with a strong blur, a diagonal shine streak, a bright top edge and water glow below.
    `html:root .card:not(.zen),html:root .dialog{background:${[
      // The shine fades out softly: a hard edge reads as a big triangle on a tall dialog.
      `linear-gradient(115deg, ${hi(dark ? 10 : 35)} 0, ${hi(dark ? 3 : 10)} 160px, transparent 340px)`,
      `linear-gradient(180deg, ${hi(dark ? 12 : 50)} 0, transparent 32px)`,
      `linear-gradient(0deg, ${tint(aqua, dark ? 22 : 24)} 0, transparent 50%)`,
      tint('var(--surface)', dark ? 64 : 66)
    ].join(',')};backdrop-filter:blur(18px) saturate(1.8);border:1px solid ${hi(dark ? 20 : 80)};box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 95)},inset 0 0 18px ${hi(dark ? 4 : 30)},inset 0 -14px 22px -14px ${tint(aqua, dark ? 45 : 60)},0 10px 30px ${tint('oklch(from var(--accent) calc(l - 0.25) c h)', dark ? 45 : 28)}}`,
    // Top-level panels and dialogs sit in a thick light glass frame, like an Aero window.
    `html:root .card:not(.zen):not(.card .card),html:root .dialog{box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 95)},inset 0 0 18px ${hi(dark ? 4 : 30)},inset 0 -14px 22px -14px ${tint(aqua, dark ? 45 : 60)},0 0 0 4px ${hi(dark ? 10 : 45)},0 0 0 5px ${tint('var(--accent)', dark ? 40 : 45)},0 12px 32px ${tint('oklch(from var(--accent) calc(l - 0.25) c h)', dark ? 45 : 28)}}`,
    // The zen card wears the same frame outside it; inside, the scene fills it, so it has no inner glow.
    `html:root .card.zen{box-shadow:0 0 0 4px ${hi(dark ? 10 : 45)},0 0 0 5px ${tint('var(--accent)', dark ? 40 : 45)},0 12px 32px ${tint('oklch(from var(--accent) calc(l - 0.25) c h)', dark ? 45 : 28)}}`,
    // The viewer: the area around a document is a glass pane inset from the window, in the overlay's colour, so the
    // sky shows around it and there is no hard edge under the top bar; the pages sit in the same light frame as cards.
    // 12px under the top bar: the pane's 5px light frame reaches out past its edge and would touch the Back orb.
    `html:root .stage{margin:12px 14px 14px;border-radius:var(--radius-lg);overflow:hidden;background:${[
      `linear-gradient(180deg, ${hi(dark ? 10 : 30)} 0, transparent 40px)`,
      `color-mix(in srgb, var(--stage-bg) 82%, transparent)`
    ].join(',')};backdrop-filter:blur(18px) saturate(1.6);border:1px solid ${hi(dark ? 20 : 70)};box-shadow:inset 0 1px 0 ${hi(dark ? 30 : 85)},0 0 0 4px ${hi(dark ? 10 : 40)},0 0 0 5px ${tint('var(--accent)', dark ? 40 : 45)},0 12px 32px ${tint('oklch(from var(--accent) calc(l - 0.25) c h)', dark ? 45 : 28)};--page-frame:0 0 0 3px ${hi(dark ? 22 : 60)},0 0 0 4px ${tint('var(--accent)', 45)},0 8px 24px rgba(0,0,0,.3)}`,
    // Scrollbars melt into the glass: a faint accent tint with a light rim, firmer only under the mouse.
    `html:root ::-webkit-scrollbar-thumb{background-color:${tint('var(--accent)', dark ? 30 : 28)};box-shadow:inset 0 0 0 1px ${hi(dark ? 14 : 55)}}`,
    `html:root ::-webkit-scrollbar-thumb:hover{background-color:${tint('var(--accent)', dark ? 50 : 50)}}`,
    `html:root .pdf-thumbs{background:color-mix(in srgb, var(--overlay-bg) 50%, transparent)}`,
    // Floating toolbars over a document are glass too: a shine on top, a light rim and a soft blur.
    `html:root .overlay{background:linear-gradient(180deg, ${hi(dark ? 14 : 40)} 0, transparent 55%),var(--overlay-bg);border-color:${hi(dark ? 22 : 75)};backdrop-filter:blur(14px) saturate(1.6);box-shadow:inset 0 1px 0 ${hi(dark ? 30 : 90)},0 0 0 1px ${tint('var(--accent)', 35)},0 8px 24px rgba(0,0,0,.3)}`,
    // Dialogs are read longest: a little more glass in them.
    `html:root .dialog{background-color:${tint('var(--surface)', dark ? 80 : 74)}}`,
    `html:root .card h2,html:root .home-calendar{text-shadow:${dark ? `0 0 12px ${tint(aqua, 35)}` : `0 1px 0 ${hi(80)}, 0 0 10px ${hi(70)}`}}`,
    // Glass lets the sky through, so a solid divider colour fades into it: a see-through line of the text colour shows on both.
    `html:root{--divider:color-mix(in srgb, var(--text) ${dark ? 30 : 26}%, transparent)}`,
    // An icon beside a heading gets the same glow as its letters, so the two read as one colour.
    `html:root .home-calendar svg{filter:${dark ? `drop-shadow(0 0 6px ${tint(aqua, 35)})` : `drop-shadow(0 1px 0 ${hi(80)}) drop-shadow(0 0 5px ${hi(70)})`}}`,
    `html:root .card-clickable:not(.zen):hover{border-color:${hi(dark ? 40 : 100)};box-shadow:inset 0 1px 0 ${hi(dark ? 45 : 100)},inset 0 0 24px ${hi(dark ? 8 : 45)},inset 0 -16px 26px -14px ${tint(aqua, dark ? 65 : 80)},0 0 0 1px var(--aero-glow),0 12px 34px var(--aero-glow)}`,
    // The zen day panel keeps its own fill (the scene must read through it) and gets the glass shine and edges.
    `html:root .zen-panel{background-image:linear-gradient(115deg, ${hi(dark ? 10 : 30)} 0%, ${hi(dark ? 3 : 8)} 36%, transparent 36.3%);border-color:${hi(dark ? 20 : 60)};box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 80)},inset 0 -14px 22px -14px ${tint(aqua, dark ? 45 : 50)},0 10px 30px rgba(0,0,0,.25)}`,
    // The zen bar across the top is the same glass: a shine streak, a bright top edge and a light line under it.
    // The shine fades out softly: on a short bar a hard edge reads as a stray rectangle on the glass.
    `html:root .zen-bar{background-image:linear-gradient(100deg, ${hi(dark ? 10 : 30)} 0, ${hi(dark ? 3 : 8)} 160px, transparent 340px);border-bottom-color:${hi(dark ? 20 : 60)};box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 80)}}`,
    // The zen text plate keeps its fill (its text is checked at 7:1 on it) and gets the glass edge and shine.
    `html:root .zen-hero{background-image:linear-gradient(115deg, ${hi(dark ? 10 : 28)} 0%, ${hi(dark ? 3 : 8)} 40%, transparent 40.3%);backdrop-filter:blur(10px) saturate(1.4);border:1px solid ${hi(dark ? 22 : 60)};box-shadow:inset 0 1px 0 ${hi(dark ? 35 : 80)},0 10px 28px rgba(0,0,0,.2)}`,
    // File rows as glass tinted by the accent, not a neutral grey slab (grey reads warm, even pinkish, beside a green or blue
    // glass card); their type badges are clear glass with an accent rim.
    `html:root .file-row{background:${tint('var(--accent)', dark ? 12 : 8)};box-shadow:inset 0 1px 0 ${hi(dark ? 14 : 75)},inset 0 0 0 1px ${hi(dark ? 8 : 45)}}`,
    `html:root .file-row:hover{border-color:${tint('var(--accent)', 55)}}`,
    `html:root .file-badge:not(.big){background:${hi(dark ? 10 : 60)};box-shadow:inset 0 0 0 1px ${tint('var(--accent)', 22)}}`,
    // Tiles inside a card (Home's category tiles, folder tiles) are glass like Aero's own: clear, a crisp gloss over the top
    // half ending in a soft horizon, a thin bright rim and a small shadow. No inner glow or water glow: on a small tile those
    // bloom, and in the dark they read as a lit-up, inverted tile.
    `html:root .card .card:not(.zen){background:${[
      `linear-gradient(180deg, ${hi(dark ? 9 : 55)} 0, ${hi(dark ? 4 : 22)} 46%, transparent 50%)`,
      tint('var(--surface)', dark ? 55 : 60)
    ].join(',')};border-color:${hi(dark ? 14 : 75)};box-shadow:inset 0 1px 0 ${hi(dark ? 20 : 95)},0 2px 8px ${dark ? 'rgba(0,0,0,.35)' : tint('oklch(from var(--accent) calc(l - 0.3) c h)', 14)}}`,
    `html:root .card .card-clickable:not(.zen):hover{border-color:${tint('var(--accent)', dark ? 60 : 55)};box-shadow:inset 0 1px 0 ${hi(dark ? 26 : 100)},0 0 0 1px var(--aero-glow),0 4px 14px var(--aero-glow)}`,
    // Settings rows as clear glass, not a grey slab: a light tint with a bright top edge and a thin light rim.
    `html:root .dialog-settings-bands{--setting-row:${dark ? 'rgba(0,0,0,.22)' : tint('var(--text)', 6)}}`,
    `html:root .setting-line,html:root .dialog-settings-bands .wide-section>.check-row,html:root .dialog-settings-bands .setting-folder{box-shadow:inset 0 1px 0 ${hi(dark ? 14 : 75)},inset 0 0 0 1px ${hi(dark ? 8 : 45)}}`,
    // The breathing circle as a glass orb: a shine across its top, clear of its label.
    `html:root .zen-orb{background-image:radial-gradient(ellipse 58% 30% at 50% 10%, ${hi(dark ? 35 : 75)}, transparent);box-shadow:inset 0 0 0 2px ${tint('var(--accent)', 45)},inset 0 -10px 18px -8px ${tint(aqua, dark ? 45 : 55)},0 4px 14px rgba(0,0,0,.2)}`,
    // The calendar: see-through glass columns under a frosted day row; today glows; the now line is lit.
    `html:root .week-column{background-color:${tint('var(--surface-2)', dark ? 45 : 40)}}`,
    `html:root .week-column.off{background-color:${tint('var(--surface-2)', dark ? 20 : 15)}}`,
    `html:root .week-column.today{background-color:${tint(aqua, dark ? 14 : 22)};box-shadow:inset 0 0 0 1px ${tint(aqua, dark ? 55 : 70)},inset 0 0 18px ${tint(aqua, dark ? 25 : 35)}}`,
    `html:root .week-day,html:root .week-corner{background:${tint('var(--surface)', dark ? 78 : 72)};backdrop-filter:blur(12px) saturate(1.6)}`,
    `html:root .week-now{box-shadow:0 0 6px ${tint(aqua, 70)}}`,
    `html:root .week-now-dot{background:${aqua};box-shadow:0 0 6px ${aqua},inset 0 1px 1px ${hi(80)}}`,
    // Blocks keep their palette colour, with a glass gloss over it: a shine at the top, a light rim and a glow
    // from below. A halo in the block's own colour keeps its ink readable over the shine.
    `html:root .block:not(.cancelled){background-image:radial-gradient(ellipse 54% 22px at 50% 0, ${hi(dark ? 28 : 55)} 0%, ${hi(dark ? 14 : 30)} 70%, ${hi(dark ? 7 : 15)} 97%, transparent 100%),radial-gradient(ellipse 65% 24px at 50% 100%, oklch(from var(--block-color) calc(l + 0.1) calc(c * 1.3) h / 0.85), transparent);box-shadow:inset 0 0 0 1px ${hi(dark ? 10 : 30)},0 1px 3px color-mix(in srgb, black ${dark ? 35 : 14}%, transparent)}`,
    // A halo the opposite of the ink (dark under light ink, light under dark ink), so text stays clear on the gloss's shine.
    `html:root .block:not(.cancelled) .block-body{text-shadow:0 0 1px oklch(from var(--block-ink) calc(1 - l) 0.02 h / 0.9),0 0 2px oklch(from var(--block-ink) calc(1 - l) 0.02 h / 0.7),0 0 6px oklch(from var(--block-ink) calc(1 - l) 0.02 h / 0.5)}`,
    `html:root .block.past{background-image:radial-gradient(ellipse 54% 22px at 50% 0, ${hi(dark ? 10 : 25)}, transparent);box-shadow:none}`,
    `html:root .block.past .block-body{text-shadow:none}`,
    `html:root .block:not(.cancelled):hover{filter:brightness(1.06) saturate(1.1);box-shadow:inset 0 1px 0 ${hi(dark ? 45 : 80)},0 0 10px color-mix(in srgb, var(--block-color) 70%, transparent)}`,
    `html:root .dialog-backdrop{background:color-mix(in srgb, var(--accent) 18%, rgba(0,0,0,.4));backdrop-filter:blur(4px)}`,
    // One glass orb for buttons, pills, icon buttons (round, as in the Aero players) and the active segment.
    `html:root .btn:not(.btn-ghost),html:root .pill,html:root .segmented button.active,html:root .icon-btn:not(:disabled){${orb(plain, plainRim)}}`,
    // Round orbs at the usual roundness, squarer as Corner roundness goes down, square glass tiles at 0. A length, not a
    // percentage: the browser shrinks a too-big one evenly to half the height, so a button that widens (Back with its
    // name) is a pill with round ends, never stretched into an oval.
    `html:root .icon-btn,html:root .icon-btn:hover{border-radius:calc(var(--radius) * 2)}`,
    `html:root .btn.btn-selected{${orb(picked, strongRim)};color:var(--text)}`,
    // The tab on screen is the picked orb, the one under the mouse a plain one; the others stay flat names.
    `html:root .file-tab.shown{${orb(picked, strongRim)};color:var(--text)}`,
    `html:root .file-tab:hover:not(.shown){${orb(plain, plainRim)}}`,
    `html:root .btn-primary:not(.btn-ghost){${orb('var(--accent)', strongRim)};color:var(--accent-ink);text-shadow:0 1px 0 ${hi(dark ? 25 : 55)}}`,
    `html:root .icon-btn:hover:not(:disabled){filter:brightness(1.07) saturate(1.15);box-shadow:inset 0 0 0 1px ${hi(dark ? 12 : 55)},0 0 10px var(--aero-glow)}`,
    `html:root .btn:not(.btn-ghost):hover:not(:disabled){filter:brightness(1.07) saturate(1.15);box-shadow:inset 0 0 0 1px ${hi(dark ? 12 : 55)},0 0 10px var(--aero-glow),0 0 0 1px var(--aero-glow)}`,
    `html:root .btn:not(.btn-ghost):active:not(:disabled),html:root .icon-btn:active:not(:disabled){filter:brightness(0.92)}`,
    // The segmented track is recessed: no gloss, a shadow inside; its active button is the raised orb.
    `html:root .segmented{background:color-mix(in srgb, var(--accent) ${dark ? 14 : 8}%, var(--surface-2));border-color:color-mix(in srgb, black ${dark ? 20 : 12}%, var(--border));box-shadow:inset 0 1px 3px color-mix(in srgb, black ${dark ? 45 : 16}%, transparent)}`,
    `html:root .segmented button.active{color:var(--text)}`,
    // The week grid's frame and day lines take the segmented track's edge, so the grid and its buttons match.
    `html:root .week-card{--grid-line:color-mix(in srgb, black ${dark ? 20 : 12}%, var(--border))}`,
    // The app's and a screen's name get a reflection; a file's name doesn't.
    `html:root .topbar:not(.topbar-file) .app-title{-webkit-box-reflect:below -12px linear-gradient(transparent 58%, rgba(255,255,255,${dark ? 0.16 : 0.32}))}`
  ].join('\n') + '\n'
}
