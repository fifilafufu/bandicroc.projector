import { describe, expect, it } from 'vitest'
import { finishCss } from '../shared/finish'
import { deriveTheme, PRESET_THEMES, isTheme, savedTheme, themeCss, type Theme } from '../shared/theme'

const css = (themeId: string, saved: Theme[] = []) => themeCss({ themeId, saved, palette: 'Classic' })

describe('theme finish', () => {
  it('only Aero has the gloss finish', () => {
    expect(PRESET_THEMES.filter((t) => t.finish === 'gloss').map((t) => t.id)).toEqual(['aero'])
  })

  it('flat themes get no extra CSS', () => {
    expect(finishCss(undefined, 'light')).toBe('')
    expect(finishCss('flat', 'dark')).toBe('')
    for (const t of PRESET_THEMES.filter((p) => p.id !== 'aero')) expect(css(t.id)).not.toContain('--aero-')
    expect(css('classic')).not.toContain('--aero-')
  })

  it('Aero gets glass and gloss built from tokens only', () => {
    const sheet = css('aero')
    expect(sheet).toContain('--aero-shine')
    expect(sheet).toContain('html:root .btn-primary')
    // The zen view is a card too, but keeps its sky and scene.
    expect(sheet).toContain('.card:not(.zen)')
    expect(sheet).not.toMatch(/html:root \.card[,{]/)
    for (const scheme of ['light', 'dark'] as const) expect(finishCss('gloss', scheme)).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  })

  it('weaker highlights on a dark scheme', () => {
    expect(finishCss('gloss', 'light')).toContain('white 75%')
    expect(finishCss('gloss', 'dark')).toContain('white 18%')
  })

  it('Aero needs no colour adjusted, so Appearance looks the same in Light and Dark', () => {
    const aero = PRESET_THEMES.find((t) => t.id === 'aero')!
    expect(deriveTheme(aero).adjusted).toEqual([])
  })

  it('a theme file with a wrong finish is refused', () => {
    const aero = PRESET_THEMES.find((t) => t.id === 'aero')!
    expect(isTheme(aero)).toBe(true)
    expect(isTheme({ ...aero, finish: 'shiny' })).toBe(false)
  })
})

describe('an edit of a built-in saved before it gained a colour', () => {
  it('takes the colour it lacks from the built-in when its four colours are the built-in ones', () => {
    const aero = PRESET_THEMES.find((t) => t.id === 'aero')!
    const { muted: _muted, ...older } = aero
    const shown = savedTheme('aero', [{ ...older, overlay: 'light' }])!
    expect(shown.muted).toBe(aero.muted)
    expect(shown.overlay).toBe('light')
    expect(deriveTheme(shown).adjusted).toEqual([])
  })

  it('keeps an edit with its own colours as it is', () => {
    const aero = PRESET_THEMES.find((t) => t.id === 'aero')!
    const { muted: _muted, ...older } = aero
    expect(savedTheme('aero', [{ ...older, text: '#123456' }])!.muted).toBeUndefined()
  })
})
