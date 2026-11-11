import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FONT_NAMES, FONTS, fontStack } from '../shared/fonts'

const css = readFileSync(resolve('src/theme/fonts.css'), 'utf8')
const faces = css.split('@font-face').slice(1)

describe('bundled fonts', () => {
  it('has every font but System in 400 and 700, with Polish letters (latin-ext)', () => {
    for (const font of FONT_NAMES.filter((f) => f !== 'System')) {
      for (const weight of [400, 700]) {
        const mine = faces.filter((f) => f.includes(`font-family: '${font}'`) && f.includes(`font-weight: ${weight};`))
        expect(mine.length, `${font} ${weight}`).toBe(2)
        expect(mine.some((f) => f.includes('U+0100-02BA')), `${font} ${weight} latin-ext`).toBe(true)
      }
    }
  })
  it('points only at local woff2 files that exist', () => {
    const urls = [...css.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1])
    expect(urls.length).toBe(faces.length)
    for (const url of urls) {
      expect(url).toMatch(/^\.\.\/\.\.\/node_modules\/@fontsource\/.+\.woff2$/)
      expect(existsSync(resolve('src/theme', url)), url).toBe(true)
    }
  })
  it('falls back to System for an unknown name', () => {
    expect(fontStack('Comic Sans')).toBe(FONTS.System)
    expect(fontStack(undefined)).toBe(FONTS.System)
    expect(fontStack('toString')).toBe(FONTS.System)
    expect(fontStack('Lora')).toContain("'Lora'")
  })
})
