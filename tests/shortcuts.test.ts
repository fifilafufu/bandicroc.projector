import { describe, expect, it } from 'vitest'
import { assignShortcut, cleanShortcuts, DEFAULT_SHORTCUTS, fixedReason, isShortcut, keyName, keysOf, releasesShortcut, swapShortcut, usedBy, withShortcut } from '../shared/shortcuts'
import { DEFAULT_SETTINGS } from '../shared/types'

const press = (key: string, code: string, mods: Partial<{ ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }> = {}) => ({ key, code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods })

describe('key names', () => {
  it('writes modifiers in one order', () => {
    expect(keyName(press('Z', 'KeyZ', { ctrlKey: true, shiftKey: true }))).toBe('Ctrl+Shift+Z')
    expect(keyName(press('ArrowLeft', 'ArrowLeft', { altKey: true }))).toBe('Alt+Left')
  })

  it('goes by where a letter sits, so it works in any layout', () => {
    expect(keyName(press('y', 'KeyY', { ctrlKey: true }))).toBe('Ctrl+Y')
    // The same key on a German keyboard says z.
    expect(keyName(press('z', 'KeyY', { ctrlKey: true }))).toBe('Ctrl+Y')
  })

  it('goes by the sign for signs, without Shift', () => {
    expect(keyName(press('+', 'Equal', { shiftKey: true }))).toBe('+')
    expect(keyName(press('=', 'Equal'))).toBe('=')
    expect(keyName(press('+', 'NumpadAdd'))).toBe('+')
    expect(keyName(press('0', 'Numpad0'))).toBe('0')
  })

  it('names Space and other named keys', () => {
    expect(keyName(press(' ', 'Space'))).toBe('Space')
    expect(keyName(press('F2', 'F2', { shiftKey: true }))).toBe('Shift+F2')
  })

  it('ignores a modifier on its own and the Windows key', () => {
    expect(keyName(press('Control', 'ControlLeft', { ctrlKey: true }))).toBeNull()
    expect(keyName(press('Shift', 'ShiftLeft', { shiftKey: true }))).toBeNull()
    expect(keyName(press('s', 'KeyS', { metaKey: true }))).toBeNull()
  })
})

describe('defaults', () => {
  it('are what the app used before', () => {
    expect(DEFAULT_SHORTCUTS).toEqual({ back: 'Alt+Left', zoomIn: '+', zoomOut: '-', fit: '0', actualSize: '1', undo: 'Ctrl+Z', redo: 'Ctrl+Y', save: 'Ctrl+S', pan: 'Space', zenWeek: 'Z', topBar: 'T', rotate: 'R', onePage: 'P', fileCalendar: 'C', nextTab: 'Ctrl+Tab', prevTab: 'Ctrl+Shift+Tab', snip: 'Ctrl+Shift+S' })
    expect(cleanShortcuts(DEFAULT_SETTINGS.shortcuts)).toEqual(DEFAULT_SHORTCUTS)
  })

  it('keep the extra keys while an action has its default', () => {
    expect(keysOf(DEFAULT_SHORTCUTS, 'zoomIn')).toEqual(['+', '='])
    expect(isShortcut(DEFAULT_SHORTCUTS, 'redo', press('Z', 'KeyZ', { ctrlKey: true, shiftKey: true }))).toBe(true)
  })

  it('drop the extra keys once the action has another key', () => {
    const map = { ...DEFAULT_SHORTCUTS, zoomIn: 'P' }
    expect(keysOf(map, 'zoomIn')).toEqual(['P'])
    expect(isShortcut(map, 'zoomIn', press('=', 'Equal'))).toBe(false)
  })

  it('have no key doing two things', () => {
    const all = Object.keys(DEFAULT_SHORTCUTS).flatMap((id) => keysOf(DEFAULT_SHORTCUTS, id as keyof typeof DEFAULT_SHORTCUTS))
    expect(new Set(all).size).toBe(all.length)
    for (const key of all) expect(fixedReason(key)).toBeNull()
  })
})

describe('changing a key', () => {
  it('works for a free key', () => {
    const next = assignShortcut(DEFAULT_SHORTCUTS, 'zoomIn', 'Q')
    expect('map' in next && next.map.zoomIn).toBe('Q')
  })

  it('names the action already using a key', () => {
    expect(assignShortcut(DEFAULT_SHORTCUTS, 'undo', 'Ctrl+S')).toEqual({ conflict: 'save' })
    expect(assignShortcut(DEFAULT_SHORTCUTS, 'undo', 'Ctrl+Shift+Z')).toEqual({ conflict: 'redo' })
  })

  it('swaps both keys', () => {
    const map = swapShortcut(DEFAULT_SHORTCUTS, 'undo', 'Ctrl+S')
    expect(map.undo).toBe('Ctrl+S')
    expect(map.save).toBe('Ctrl+Z')
    expect(usedBy(map, 'Ctrl+S')).toBe('undo')
  })

  it('swaps with an extra key too, which then goes', () => {
    const map = swapShortcut(DEFAULT_SHORTCUTS, 'undo', 'Ctrl+Shift+Z')
    expect(map.undo).toBe('Ctrl+Shift+Z')
    expect(map.redo).toBe('Ctrl+Z')
    expect(keysOf(map, 'redo')).toEqual(['Ctrl+Z'])
  })

  it('keeps its own key without a conflict', () => {
    expect(assignShortcut(DEFAULT_SHORTCUTS, 'save', 'Ctrl+S')).toEqual({ map: DEFAULT_SHORTCUTS })
  })

  it('refuses keys that stay fixed, and says why', () => {
    for (const key of ['Escape', 'Enter', 'Delete', 'Left', 'Ctrl+C', 'Ctrl+R', 'Ctrl+W', 'Ctrl+0']) {
      const next = assignShortcut(DEFAULT_SHORTCUTS, 'undo', key)
      expect('fixed' in next && next.fixed.length > 0).toBe(true)
    }
  })
})

describe('using the keys', () => {
  it('matches the key press of an action', () => {
    const map = { ...DEFAULT_SHORTCUTS, undo: 'Alt+U' }
    expect(isShortcut(map, 'undo', press('u', 'KeyU', { altKey: true }))).toBe(true)
    expect(isShortcut(map, 'undo', press('z', 'KeyZ', { ctrlKey: true }))).toBe(false)
  })

  it('needs the modifiers to be the same', () => {
    expect(isShortcut(DEFAULT_SHORTCUTS, 'save', press('s', 'KeyS'))).toBe(false)
    expect(isShortcut(DEFAULT_SHORTCUTS, 'save', press('S', 'KeyS', { ctrlKey: true, shiftKey: true }))).toBe(false)
  })

  it('lets go of a held key whatever modifiers are down', () => {
    expect(releasesShortcut(DEFAULT_SHORTCUTS, 'pan', press(' ', 'Space', { shiftKey: true }))).toBe(true)
    expect(releasesShortcut({ ...DEFAULT_SHORTCUTS, pan: 'Ctrl+H' }, 'pan', press('h', 'KeyH'))).toBe(true)
  })

  it('does nothing for an action without a key', () => {
    const map = { ...DEFAULT_SHORTCUTS, fit: '' }
    expect(isShortcut(map, 'fit', press('0', 'Digit0'))).toBe(false)
    expect(withShortcut(map, 'fit', 'Fit to window')).toBe('Fit to window')
    expect(withShortcut(DEFAULT_SHORTCUTS, 'undo', 'Undo')).toBe('Undo (Ctrl+Z)')
  })
})

describe('the settings file', () => {
  it('keeps changed keys', () => {
    expect(cleanShortcuts({ undo: 'Ctrl+S', save: 'Ctrl+Z' })).toEqual({ ...DEFAULT_SHORTCUTS, undo: 'Ctrl+S', save: 'Ctrl+Z' })
  })

  it('never lets two actions share a key', () => {
    const map = cleanShortcuts({ undo: 'Ctrl+S' })
    expect(map.undo).toBe('Ctrl+Z')
    expect(map.save).toBe('Ctrl+S')
  })

  it('goes back to the default for broken or fixed keys', () => {
    expect(cleanShortcuts({ undo: 7, fit: 'Escape', nothing: 'Q' })).toEqual(DEFAULT_SHORTCUTS)
    expect(cleanShortcuts('big')).toEqual(DEFAULT_SHORTCUTS)
    expect(cleanShortcuts(null)).toEqual(DEFAULT_SHORTCUTS)
  })

  it('keeps a three-way change', () => {
    const map = cleanShortcuts({ undo: 'Ctrl+S', save: 'Ctrl+Y', redo: 'Ctrl+Z' })
    expect([map.undo, map.save, map.redo]).toEqual(['Ctrl+S', 'Ctrl+Y', 'Ctrl+Z'])
  })

  it('gives none when a changed key and its default are both taken', () => {
    const map = cleanShortcuts({ fit: '1', actualSize: '0', zoomIn: '1' })
    expect(new Set(Object.values(map).filter(Boolean)).size).toBe(Object.values(map).filter(Boolean).length)
  })

  it('keeps an action without a key', () => {
    expect(cleanShortcuts({ pan: '' }).pan).toBe('')
  })
})
