import { describe, expect, it } from 'vitest'
import { shortPath } from '../src/dialogs/SettingsDialog'

describe('shortPath', () => {
  it('keeps the last two folders of a long path, as typed', () => {
    expect(shortPath('C:\\Users\\Ada\\Desktop\\lekcje ;D\\0 historia sztuki 4.0')).toBe('…\\lekcje ;D\\0 historia sztuki 4.0')
  })
  it('leaves a short path whole', () => {
    expect(shortPath('D:\\Maths\\Unit 1')).toBe('D:\\Maths\\Unit 1')
  })
})
