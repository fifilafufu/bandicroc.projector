import { describe, expect, it } from 'vitest'
import { snipAccelerator, snipBase, snipCrop, snipDate, snipFileName } from '../shared/snip'
import { assignShortcut, cleanShortcuts, DEFAULT_SHORTCUTS, swapShortcut } from '../shared/shortcuts'

describe('snip names', () => {
  it('names a snip after the file, without folder and extension', () => {
    expect(snipBase('C:\\School\\Math\\Answers.docx')).toBe('Answers')
    expect(snipBase('D:/x/Unit 3. Test.pdf')).toBe('Unit 3. Test')
    expect(snipBase(null)).toBe('Screenshot')
    expect(snipBase('C:\\a\\...')).toBe('Screenshot')
  })

  it('writes the day as MM.DD.YY', () => {
    expect(snipDate(new Date(2026, 10, 30))).toBe('11.30.26')
    expect(snipDate(new Date(2027, 0, 5))).toBe('01.05.27')
  })

  it('numbers a second snip of the day', () => {
    expect(snipFileName('Answers', '11.30.26', [])).toBe('Answers.11.30.26.png')
    expect(snipFileName('Answers', '11.30.26', ['answers.11.30.26.png'])).toBe('Answers.11.30.26 (2).png')
    expect(snipFileName('Answers', '11.30.26', ['Answers.11.30.26.png', 'Answers.11.30.26 (2).png'])).toBe('Answers.11.30.26 (3).png')
  })
})

describe('snip box', () => {
  it('scales the box to the captured pixels', () => {
    expect(snipCrop({ x: 10, y: 20, width: 100, height: 50, viewWidth: 1536, viewHeight: 864 }, { width: 1920, height: 1080 })).toEqual({ x: 13, y: 25, width: 125, height: 63 })
  })

  it('keeps the box inside the picture and drops a tiny one', () => {
    expect(snipCrop({ x: -5, y: 0, width: 20, height: 20, viewWidth: 100, viewHeight: 100 }, { width: 100, height: 100 })).toEqual({ x: 0, y: 0, width: 15, height: 20 })
    expect(snipCrop({ x: 5, y: 5, width: 1, height: 40, viewWidth: 100, viewHeight: 100 }, { width: 100, height: 100 })).toBeNull()
  })
})

describe('snip key', () => {
  it('becomes an accelerator only with Ctrl or Alt', () => {
    expect(snipAccelerator('Ctrl+Shift+S')).toBe('Ctrl+Shift+S')
    expect(snipAccelerator('Ctrl+Alt+S')).toBeNull()
    expect(snipAccelerator('Ctrl++')).toBe('Ctrl+Plus')
    expect(snipAccelerator('Shift+S')).toBeNull()
    expect(snipAccelerator('')).toBeNull()
  })

  it('defaults to Ctrl+Shift+S and refuses a key without Ctrl or Alt, or with both (AltGr)', () => {
    expect(DEFAULT_SHORTCUTS.snip).toBe('Ctrl+Shift+S')
    expect(assignShortcut(DEFAULT_SHORTCUTS, 'snip', 'S')).toHaveProperty('fixed')
    expect(assignShortcut(DEFAULT_SHORTCUTS, 'snip', 'Ctrl+Alt+S')).toHaveProperty('fixed')
    expect(cleanShortcuts({ snip: 'Ctrl+Alt+S' }).snip).toBe('Ctrl+Shift+S')
    expect(assignShortcut(DEFAULT_SHORTCUTS, 'snip', 'Alt+P')).toEqual({ map: { ...DEFAULT_SHORTCUTS, snip: 'Alt+P' } })
    expect(cleanShortcuts({ snip: 'P' }).snip).toBe('Ctrl+Shift+S')
  })

  it('is left without a key rather than given a plain one in a swap', () => {
    const map = swapShortcut(DEFAULT_SHORTCUTS, 'zenWeek', 'Ctrl+Shift+S')
    expect(map.zenWeek).toBe('Ctrl+Shift+S')
    expect(map.snip).toBe('')
  })
})

describe('snip rename', () => {
  it('allows a plain name and says why another can’t be used', async () => {
    const { snipRenameProblem } = await import('../shared/snip')
    expect(snipRenameProblem('Question 3 answers')).toBeNull()
    expect(snipRenameProblem('')).toBe('Type a name.')
    expect(snipRenameProblem('a/b')).toMatch(/can’t have/)
    expect(snipRenameProblem('ends.')).toMatch(/dot or a space/)
    expect(snipRenameProblem('CON')).toMatch(/Windows/)
  })
})

import { signedBase, unsignedBase } from '../shared/snip'
describe('signedBase and unsignedBase', () => {
  it('puts my name in front once, and takes it off again', () => {
    expect(signedBase('Answers', 'Ada Lovelace')).toBe('Ada Lovelace Answers')
    expect(signedBase('Ada Lovelace Answers', 'Ada Lovelace')).toBe('Ada Lovelace Answers')
    expect(signedBase('Answers', '')).toBe('Answers')
    expect(unsignedBase('Ada Lovelace Answers.11.30.26', 'Ada Lovelace')).toBe('Answers.11.30.26')
    expect(unsignedBase('Answers', 'Ada Lovelace')).toBe('Answers')
  })
})
