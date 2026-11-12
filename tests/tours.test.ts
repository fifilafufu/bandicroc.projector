import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cleanToursSeen, TOUR_IDS } from '../shared/tours'
import { TOURS } from '../src/tour/tours'

/** Every .tsx file under src, as text. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return entry.name.endsWith('.tsx') ? [readFileSync(path, 'utf8')] : []
  })
}

describe('tours seen', () => {
  it('starts empty on a new install', () => {
    expect(cleanToursSeen(undefined, null)).toEqual([])
    expect(cleanToursSeen(undefined, undefined)).toEqual([])
  })

  it('counts every tour as seen for settings from before the tours, with a main folder', () => {
    expect(cleanToursSeen(undefined, 'D:\\School')).toEqual([...TOUR_IDS])
  })

  it('keeps what was saved, and drops names that are not tours', () => {
    expect(cleanToursSeen(['home', 'zen', 'nonsense', 3], 'D:\\School')).toEqual(['home', 'zen'])
    expect(cleanToursSeen([], 'D:\\School')).toEqual([])
  })
})

describe('tour steps', () => {
  const ui = sources(join(__dirname, '..', 'src')).join('\n')

  it('has steps for every tour, each with a title and text', () => {
    for (const id of TOUR_IDS) {
      expect(TOURS[id].length).toBeGreaterThan(0)
      for (const step of TOURS[id]) expect(step.title && step.text).toBeTruthy()
    }
  })

  it('points only at parts of the screen that are marked for it', () => {
    for (const step of TOUR_IDS.flatMap((id) => TOURS[id])) {
      const marked = ui.includes(`data-tour="${step.target}"`) || ui.includes(`'${step.target}'`)
      expect(marked, step.target).toBe(true)
    }
  })
})
