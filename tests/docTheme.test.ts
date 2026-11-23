import { describe, expect, it } from 'vitest'
import { chroma, docColors, documentTheme, mainColors, savedDocTheme } from '../shared/docTheme'
import { PRESET_THEMES, deriveTheme } from '../shared/theme'

const sample = (color: string, weight: number) => ({ color, weight })

describe('document colours', () => {
  it('reads a white slide with orange headers and dark text', () => {
    const colors = docColors([sample('#ffffff', 700), sample('#c87420', 120), sample('#3a3a3a', 60), sample('#f7e8db', 90), sample('#d4985c', 10)])
    expect(colors).toEqual({ bg: '#ffffff', panel: '#f7e8db', text: '#3a3a3a', accent: '#c87420' })
  })

  it('follows a dark slide: a dark background stays dark', () => {
    const colors = docColors([sample('#16202c', 800), sample('#f2f2f2', 80), sample('#2d9cdb', 60)])
    expect(colors?.bg).toBe('#16202c')
    expect(colors?.text).toBe('#f2f2f2')
    expect(colors?.accent).toBe('#2d9cdb')
  })

  it('keeps a bright accent as the accent even when it would read as text', () => {
    // Blue on a dark slide reads well (over 4.5:1), but it is the colour, and the white is the text.
    const colors = docColors([sample('#16202c', 800), sample('#2d9cdb', 90), sample('#f2f2f2', 40)])
    expect(colors?.accent).toBe('#2d9cdb')
    expect(colors?.text).toBe('#f2f2f2')
  })

  it('gives a black-and-white file its own black-and-white look', () => {
    expect(docColors([sample('#ffffff', 900), sample('#111111', 100), sample('#777777', 20)])).toEqual({ bg: '#ffffff', panel: '#ffffff', text: '#111111', accent: '#777777' })
    expect(docColors([sample('#ffffff', 900), sample('#111111', 100)])?.accent).toBe('#111111')
  })

  it('gives nothing for an empty or one-colour file, so the chosen theme stays', () => {
    expect(docColors([])).toBeNull()
    expect(docColors([sample('#ffffff', 100)])).toBeNull()
  })

  it('counts close shades as one colour and leaves out specks', () => {
    const colors = mainColors([sample('#c87420', 50), sample('#ca7622', 50), sample('#00ff00', 0.1), sample('#ffffff', 100)])
    expect(colors).toHaveLength(2)
    expect(colors[1].share).toBeCloseTo(0.5, 2)
  })

  it('only uses colours that are in the file', () => {
    const inFile = ['#ffffff', '#c87420', '#3a3a3a', '#f7e8db']
    const colors = docColors(inFile.map((c) => sample(c, 100)))!
    for (const value of Object.values(colors)) expect(inFile).toContain(value)
  })

  it('tells grey from colour', () => {
    expect(chroma('#808080')).toBe(0)
    expect(chroma('#c87420')).toBeGreaterThan(0.6)
  })
})

describe('the document theme', () => {
  it('keeps the chosen theme’s fonts and roundness and takes the document’s colours', () => {
    const sage = PRESET_THEMES.find((t) => t.id === 'sage')!
    const theme = documentTheme(sage, { bg: '#ffffff', panel: '#f7e8db', text: '#3a3a3a', accent: '#c87420' })
    expect(theme.bodyFont).toBe(sage.bodyFont)
    expect(theme.radius).toBe(sage.radius)
    expect(theme.bg).toBe('#ffffff')
    expect(theme.accent).toBe('#c87420')
    expect(theme.followDay).toBe(false)
    expect(theme.night).toBeUndefined()
    expect(deriveTheme(theme).tokens['--surface']).toBe('#f7e8db')
  })

  it('saves as my own theme that keeps Aero’s gloss and no longer follows anything', () => {
    const aero = PRESET_THEMES.find((t) => t.id === 'aero')!
    const theme = savedDocTheme(aero, { bg: '#ffffff', panel: '#f7e8db', text: '#3a3a3a', accent: '#c87420' }, 'custom-1', '  Orange slides ')
    expect(theme.id).toBe('custom-1')
    expect(theme.name).toBe('Orange slides')
    expect(theme.finish).toBe(aero.finish)
    expect(theme.accent).toBe('#c87420')
    expect(theme.followDay).toBe(false)
    expect(theme.scene).toBeUndefined()
    expect(savedDocTheme(aero, { bg: '#ffffff', panel: '#ffffff', text: '#000000', accent: '#000000' }, 'x', ' ').name).toBe('My theme')
  })
})
