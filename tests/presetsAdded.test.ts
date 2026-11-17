import { describe, expect, it } from 'vitest'
import { addedByAdd, mergePresets } from '../shared/presets'
import type { BlockPreset } from '../shared/types'

const preset = (id: string, title: string, emoji = ''): BlockPreset => ({ id, title, emoji, color: 'blue-mid', minutes: 60 })

describe('the presets Add to mine adds', () => {
  const mine = [preset('m1', 'Maths', '📐'), preset('m2', 'Art history', '🎨')]
  const file = [preset('f1', 'maths ', '🧮'), preset('f2', 'Sculpting', '🗿'), preset('f3', 'Painting', '🖌️'), preset('f4', 'Sculpting', '🪨')]

  it('are the names I don’t have, the first of each name in the file', () => {
    expect([...addedByAdd(mine, file)]).toEqual(['f2', 'f3'])
  })

  it('match what Add to mine really adds', () => {
    const added = mergePresets(mine, file, 'add').slice(mine.length).map((p) => p.title)
    expect(added).toEqual(file.filter((p) => addedByAdd(mine, file).has(p.id)).map((p) => p.title))
  })
})
