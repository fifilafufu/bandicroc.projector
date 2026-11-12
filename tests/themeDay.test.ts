import { describe, expect, it } from 'vitest'
import { contrast } from '../shared/colors'
import { isDark } from '../shared/theme'
import { hexRgb } from '../shared/pixel'
import { apartTarget, APART, cleanAt, CONTRAST, deriveTheme, importedTheme, nightSide, isTheme, makeThemeFile, nightOf, PRESET_THEMES, readThemeFile, sceneEdges, themeAt, themeCss, type Theme } from '../shared/theme'
import { ZEN_SCENES } from '../shared/types'

const preset = (id: string) => PRESET_THEMES.find((t) => t.id === id)!
const DAY_THEMES: Theme[] = [preset('koi'), preset('forest'), preset('mountain'), { ...preset('preppy-pink'), followDay: true }, { ...preset('sage'), followDay: true }]
const at = (h: number, m = 0) => h * 60 + m

describe('day themes (4.6)', () => {
  it('Koi, Forest and Mountains follow the day with their own scene', () => {
    for (const id of ['koi', 'forest', 'mountain']) expect(preset(id)).toMatchObject({ followDay: true, scene: id })
    for (const t of PRESET_THEMES) expect(isTheme(t), t.id).toBe(true)
  })

  it('is light by day, dimmer in the evening, dark at night', () => {
    for (const theme of DAY_THEMES) {
      const scheme = (m: number) => deriveTheme(themeAt(theme, m)).scheme
      expect(scheme(at(12)), theme.id).toBe('light')
      expect(scheme(at(19)), theme.id).toBe('light')
      expect(scheme(at(22)), theme.id).toBe('dark')
      expect(scheme(at(3)), theme.id).toBe('dark')
      expect(scheme(at(6, 30)), theme.id).toBe('light')
      const panel = (m: number) => contrast(themeAt(theme, m).panel, '#ffffff')
      expect(panel(at(19, 30)), theme.id).toBeGreaterThan(panel(at(12)))
    }
  })

  it('keeps every text readable at every minute, in front of every scene', () => {
    for (const theme of DAY_THEMES) {
      for (const scene of ZEN_SCENES) {
        for (let minute = 0; minute < 1440; minute += 5) {
          const { tokens, adjusted } = deriveTheme(themeAt(theme, minute, scene))
          const text = contrast(tokens['--text'], tokens['--surface'])
          // No mid tones between day and night: the text keeps full contrast at every minute.
          expect(adjusted.every((a) => a.reached), `${theme.id} in ${scene} at ${minute}`).toBe(true)
          expect(text, `${theme.id} in ${scene} at ${minute}`).toBeGreaterThanOrEqual(CONTRAST.text)
        }
      }
    }
  })

  it('keeps the background apart from the edges of the zen scene, but in the same light', () => {
    for (const theme of DAY_THEMES) {
      for (const scene of ZEN_SCENES) {
        for (const nights of ['crisp', 'balmy'] as const) for (let minute = 0; minute < 1440; minute += 5) {
          const bg = themeAt(theme, minute, scene, nights).bg
          const edges = sceneEdges(scene, minute, nights)
          // APART, or as far as black gets from a nearly black night sky (the card's border still sets them apart).
          const goal = apartTarget(edges, isDark(bg))
          expect(goal, `${theme.id} in ${scene} at ${minute}`).toBeGreaterThanOrEqual(isDark(bg) ? 1.05 : APART)
          for (const edge of edges) expect(contrast(bg, edge), `${theme.id} in ${scene} at ${minute}`).toBeGreaterThanOrEqual(Math.min(APART, goal) - 1e-9)
        }
      }
    }
  })

  it('changes slowly through the day and switches between day and night only at sunset and sunrise', () => {
    for (const theme of DAY_THEMES) {
      let switches = 0
      for (let minute = 0; minute < 1440; minute++) {
        const next = (minute + 1) % 1440
        const a = deriveTheme(themeAt(theme, minute, 'koi')).tokens
        const b = deriveTheme(themeAt(theme, next, 'koi')).tokens
        if (nightSide(minute) !== nightSide(next)) {
          switches++
          // The switch itself is a jump (the app crossfades it), from a coloured dusk, not a grey one.
          continue
        }
        // About the zen scenes' own pace (before dawn the background follows the brightening scene).
        for (const key of ['--bg', '--surface', '--surface-2', '--border', '--accent', '--text']) {
          const jump = Math.max(...hexRgb(a[key]).map((v, i) => Math.abs(v - hexRgb(b[key])[i])))
          expect(jump, `${theme.id} ${key} at ${minute}`).toBeLessThanOrEqual(10)
        }
      }
      expect(switches, theme.id).toBe(2)
      // No muddy mid tones: just before the switch the panels are still clearly light.
      const dusk = deriveTheme(themeAt(theme, at(20, 14), 'koi')).tokens['--surface']
      expect(contrast(dusk, '#000000'), theme.id).toBeGreaterThanOrEqual(12)
    }
  })

  it('keeps the Week frame clean: the day look by day, the night look at night, nothing in between', () => {
    for (const theme of DAY_THEMES) {
      const night = nightOf(theme)
      for (let minute = 0; minute < 1440; minute += 5) {
        const frame = cleanAt(theme, minute)
        expect([theme.panel, night.panel], `${theme.id} at ${minute}`).toContain(frame.panel)
        expect(deriveTheme(frame).adjusted.every((a) => a.reached), `${theme.id} at ${minute}`).toBe(true)
      }
      expect(cleanAt(theme, at(19, 30)).panel).toBe(theme.panel)
      expect(cleanAt(theme, at(23)).panel).toBe(night.panel)
    }
    const css = themeCss({ themeId: 'koi', saved: [], palette: 'Classic', minute: at(23) })
    expect(css).toContain(`.week-frame{color-scheme:dark;`)
    expect(css).toContain(`--surface:${preset('koi').night!.panel}`)
    expect(themeCss({ themeId: 'sage', saved: [], palette: 'Classic' })).not.toContain('.week-frame')
  })

  it('leaves other themes as they are', () => {
    const sage = preset('sage')
    expect(themeAt(sage, at(23), 'koi')).toBe(sage)
    expect(themeCss({ themeId: 'sage', saved: [], palette: 'Classic', minute: at(23) })).toBe(themeCss({ themeId: 'sage', saved: [], palette: 'Classic' }))
  })

  it('derives night colours for a theme without its own', () => {
    const mine: Theme = { ...preset('sage'), id: 'custom-1', night: undefined, accent: '#aa3366' }
    const night = nightOf(mine)
    expect(deriveTheme({ ...mine, ...night }).scheme).toBe('dark')
    expect(night.accent).toBe('#aa3366')
    // An edited built-in saved without night colours keeps the preset's.
    expect(nightOf({ ...preset('preppy-pink'), night: undefined })).toEqual(preset('preppy-pink').night)
  })
})

describe('theme files (4.6)', () => {
  const mine: Theme = { ...preset('koi'), id: 'custom-1', name: 'Pond' }

  it('brings a theme back from its file', () => {
    expect(readThemeFile(JSON.stringify(makeThemeFile(mine)))).toEqual(mine)
  })

  it('refuses files that are not themes', () => {
    expect(readThemeFile('not json')).toBeNull()
    expect(readThemeFile(JSON.stringify({ kind: 'bandicroc-plan', version: 1, theme: mine }))).toBeNull()
    expect(readThemeFile(JSON.stringify({ kind: 'bandicroc-theme', version: 1, theme: { ...mine, bg: 'blue' } }))).toBeNull()
    expect(readThemeFile(JSON.stringify({ kind: 'bandicroc-theme', version: 1, theme: { ...mine, scene: 'street' } }))).toBeNull()
  })

  it('gets a new id and a free name on import', () => {
    expect(importedTheme(mine, [mine], 'custom-2')).toMatchObject({ id: 'custom-2', name: 'Pond 2' })
    expect(importedTheme({ ...mine, name: 'Koi' }, [], 'custom-3').name).toBe('Koi 2')
    expect(importedTheme(mine, [], 'custom-4').name).toBe('Pond')
  })
})
