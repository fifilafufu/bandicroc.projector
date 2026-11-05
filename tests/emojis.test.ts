import { describe, expect, it } from 'vitest'
import { EMOJI_GROUPS, findEmojis } from '../src/calendar/emojis'

const all = EMOJI_GROUPS.flatMap((g) => g.emojis.map((e) => e.emoji))

describe('emojis', () => {
  it('has the library in its groups, each with a tab', () => {
    expect(all.length).toBeGreaterThan(1400)
    for (const group of EMOJI_GROUPS) {
      expect(group.icon).toBeTruthy()
      expect(group.emojis.length).toBeGreaterThan(0)
    }
  })
  it('leaves out country flags but keeps the others', () => {
    expect(all).not.toContain('🇵🇱')
    expect(all).toContain('🏁')
  })
  it('leaves out emojis Windows 10 cannot draw', () => {
    expect(all).not.toContain('🥲')
  })
  it('finds emojis by every typed word', () => {
    expect(findEmojis('telescope').map((e) => e.emoji)).toEqual(['🔭'])
    expect(findEmojis('RED  apple').map((e) => e.emoji)).toEqual(['🍎'])
    expect(findEmojis('no such emoji')).toEqual([])
  })
})
