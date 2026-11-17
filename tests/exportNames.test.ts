import { describe, expect, it } from 'vitest'
import { nextNumberedName } from '../shared/exportNames'

describe('nextNumberedName', () => {
  it('starts at 1 in an empty folder', () => {
    expect(nextNumberedName('Bandicroc plan', [])).toBe('Bandicroc plan 1.json')
  })
  it('takes the first free number, ignoring other files and case', () => {
    expect(nextNumberedName('Bandicroc plan', ['bandicroc plan 1.json', 'Bandicroc plan 3.json', 'Bandicroc presets 2.json', 'Bandicroc plan 2026-11-17.json'])).toBe('Bandicroc plan 2.json')
  })
})
