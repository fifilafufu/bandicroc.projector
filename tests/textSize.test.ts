import { describe, expect, it } from 'vitest'
import { bodyTextSize, plainBaseSize, textBoxSize } from '../src/annotate/textSize'
import { TEXT_SIZES } from '../src/annotate/model'

describe('bodyTextSize', () => {
  const page = [
    { y: 100, size: 16, letters: 12 }, // heading "Zadanie 1.1."
    { y: 120, size: 12, letters: 80 }, // question text
    { y: 140, size: 12.2, letters: 30 },
    { y: 160, size: 9, letters: 20 }, // small print
    { y: 600, size: 20, letters: 400 } // far away, bigger
  ]
  it('picks the size most nearby letters are set in', () => {
    expect(bodyTextSize(page, 150)).toBe(12)
  })
  it('falls back to the whole page when nothing is near', () => {
    expect(bodyTextSize(page, 400)).toBe(20)
  })
  it('is undefined on a page without text', () => {
    expect(bodyTextSize([], 100)).toBeUndefined()
  })
})

describe('textBoxSize', () => {
  it('Medium is the base size, the others step around it', () => {
    expect(textBoxSize(12, TEXT_SIZES[1].value)).toBe(12)
    expect(textBoxSize(12, TEXT_SIZES[0].value)).toBeLessThan(12)
    expect(textBoxSize(12, TEXT_SIZES[2].value)).toBeGreaterThan(12)
  })
  it('does not depend on zoom: only page units go in', () => {
    expect(plainBaseSize(595)).toBeCloseTo(11.9)
  })
})
