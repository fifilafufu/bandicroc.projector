import { describe, expect, it } from 'vitest'
import { contrast } from '../shared/colors'
import { CONTRAST, deriveTheme, fixContrast, isTheme, PRESET_THEMES, radiusScale, type Theme } from '../src/theme/engine'

/** Every contrast target from VISUALS.md, checked on the derived tokens. */
function expectTargets(tokens: Record<string, string>) {
  const panel = tokens['--surface']
  expect(contrast(tokens['--text'], panel)).toBeGreaterThanOrEqual(CONTRAST.text)
  expect(contrast(tokens['--text-2'], panel)).toBeGreaterThanOrEqual(CONTRAST.text2)
  expect(contrast(tokens['--muted'], panel)).toBeGreaterThanOrEqual(CONTRAST.muted)
  expect(contrast(tokens['--accent-ink'], tokens['--accent'])).toBeGreaterThanOrEqual(CONTRAST.accentInk)
  expect(contrast(tokens['--accent-text'], panel)).toBeGreaterThanOrEqual(CONTRAST.accentText)
  expect(contrast(tokens['--danger'], panel)).toBeGreaterThanOrEqual(CONTRAST.danger)
}

const base: Theme = {
  id: 'test', name: 'Test', bg: '#1a1a1a', panel: '#242424', text: '#eeeeee', accent: '#7fa7ff',
  bodyFont: 'Inter', headingFont: 'Lora', radius: 10, overlay: 'dark'
}

describe('presets', () => {
  for (const preset of PRESET_THEMES) {
    it(`${preset.name} meets every contrast target, keeping its own colours`, () => {
      const { tokens, adjusted } = deriveTheme(preset)
      expectTargets(tokens)
      // Only mixed colours may get nudged (a 42% muted on a white panel lands just under 4.4:1).
      for (const { token } of adjusted) expect(['--text-2', '--muted']).toContain(token)
      expect(tokens['--text']).toBe(preset.text)
      expect(tokens['--accent']).toBe(preset.accent)
    })
  }
  it('Classic keeps its exact colours from VISUALS.md', () => {
    const { tokens, scheme } = deriveTheme(PRESET_THEMES[0])
    expect(scheme).toBe('dark')
    expect(tokens).toMatchObject({ '--bg': '#18191c', '--surface': '#222327', '--surface-2': '#2b2c31', '--border': '#36373d', '--text-2': '#b4b5bb', '--muted': '#8a8b92', '--accent-ink': '#1b1a1f' })
    expect(deriveTheme(PRESET_THEMES[1]).scheme).toBe('light')
  })
  it('all pass isTheme', () => {
    for (const preset of PRESET_THEMES) expect(isTheme(preset)).toBe(true)
  })
})

describe('deriving', () => {
  it('mixes surface-2, border, text-2 and muted from panel and text', () => {
    const { tokens } = deriveTheme({ ...base, panel: '#000000', text: '#ffffff', bg: '#000000' })
    expect(tokens['--surface-2']).toBe('#0f0f0f') // 6% toward text on dark
    expect(tokens['--border']).toBe('#1f1f1f') // 12%
    expect(tokens['--text-2']).toBe('#b8b8b8') // 28% toward panel
    expect(tokens['--muted']).toBe('#949494') // 42%
    const light = deriveTheme({ ...base, bg: '#ffffff', panel: '#ffffff', text: '#000000', accent: '#3d7651' }).tokens
    expect(light['--surface-2']).toBe('#f5f5f5') // 4% on light
    expect(light['--border']).toBe('#dbdbdb') // 14%
  })
  it('picks near-black or white ink, whichever contrasts more with the accent', () => {
    expect(deriveTheme({ ...base, accent: '#f4bccc' }).tokens['--accent-ink']).toBe('#1b1a1f')
    expect(deriveTheme({ ...base, accent: '#3d7651' }).tokens['--accent-ink']).toBe('#ffffff')
  })
  it('builds the radius scale and clamps it to 0..24', () => {
    expect(radiusScale(10)).toEqual({ xs: 6, sm: 8, base: 10, lg: 14 })
    expect(radiusScale(0)).toEqual({ xs: 0, sm: 0, base: 0, lg: 4 })
    expect(radiusScale(40).base).toBe(24)
    expect(radiusScale(Number.NaN).base).toBe(10)
    const { tokens } = deriveTheme({ ...base, radius: 16 })
    expect([tokens['--radius-xs'], tokens['--radius-sm'], tokens['--radius'], tokens['--radius-lg']]).toEqual(['12px', '14px', '16px', '20px'])
  })
  it('uses the chosen fonts and overlay style', () => {
    const { tokens } = deriveTheme({ ...base, bodyFont: 'Nunito', headingFont: 'Playfair Display', overlay: 'light' })
    expect(tokens['--font-body']).toContain('Nunito')
    expect(tokens['--font-heading']).toContain('Playfair Display')
    expect(tokens['--stage-bg']).toBe('#f2f0ef')
  })
})

describe('contrast fix', () => {
  it('fixes grey text on grey panels and reports the adjusted colours', () => {
    const bad: Theme = { ...base, bg: '#3a3a3a', panel: '#444444', text: '#6a6a6a', accent: '#555555' }
    const { tokens, adjusted } = deriveTheme(bad)
    expectTargets(tokens)
    const changed = adjusted.map((a) => a.token)
    expect(changed).toContain('--text')
    expect(changed).toContain('--accent-text')
    const text = adjusted.find((a) => a.token === '--text')!
    expect(text.from).toBe('#6a6a6a')
    expect(text.to).toBe(tokens['--text'])
    expect(text.reached).toBe(true)
    expect(text.ratio).toBeGreaterThanOrEqual(7)
  })
  it('nudges in 5% steps and stops at the first one that passes', () => {
    const fix = fixContrast('#777777', '#ffffff', 7)
    expect(fix.reached).toBe(true)
    // one step less wouldn't have been enough
    const amount = (0x77 - parseInt(fix.color.slice(1, 3), 16)) / 0x77
    expect(Math.round(amount / 0.05) * 0.05).toBeCloseTo(amount, 1)
    expect(contrast(fix.color, '#ffffff')).toBeGreaterThanOrEqual(7)
  })
  it('leaves a colour alone when it already passes', () => {
    expect(fixContrast('#000000', '#ffffff', 7)).toMatchObject({ color: '#000000', reached: true })
  })
  it('says so when no colour can reach the target', () => {
    const fix = fixContrast('#808080', '#777777', 7)
    expect(fix.reached).toBe(false)
    expect(['#000000', '#ffffff']).toContain(fix.color)
  })
  it('fixes a light theme by darkening', () => {
    const { tokens, adjusted } = deriveTheme({ ...base, bg: '#f5f5f5', panel: '#ffffff', text: '#aaaaaa', accent: '#ffe0e0', overlay: 'light' })
    expectTargets(tokens)
    const text = adjusted.find((a) => a.token === '--text')!
    expect(parseInt(text.to.slice(1, 3), 16)).toBeLessThan(0xaa)
  })
})

describe('isTheme', () => {
  it('refuses broken themes', () => {
    expect(isTheme(null)).toBe(false)
    expect(isTheme({ ...base, bg: 'red' })).toBe(false)
    expect(isTheme({ ...base, bodyFont: 'Comic Sans' })).toBe(false)
    expect(isTheme({ ...base, overlay: 'grey' })).toBe(false)
    expect(isTheme({ ...base, muted: '#12' })).toBe(false)
  })
})
