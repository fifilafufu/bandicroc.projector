import { describe, expect, it } from 'vitest'
import { cleanWindowState, fitsOnScreens } from '../shared/windowState'

const screen = { x: 0, y: 0, width: 1920, height: 1040 }
const second = { x: 1920, y: 0, width: 2560, height: 1400 }

describe('window state', () => {
  it('keeps a good state and drops broken ones', () => {
    expect(cleanWindowState({ x: 10.4, y: 20, width: 1200, height: 800, maximized: true })).toEqual({ x: 10, y: 20, width: 1200, height: 800, maximized: true })
    expect(cleanWindowState({ x: 'a', y: 0, width: 1200, height: 800 })).toBeNull()
    expect(cleanWindowState({ x: 0, y: 0, width: 20, height: 800 })).toBeNull()
    expect(cleanWindowState(null)).toBeNull()
  })
  it('fits when the top strip is on a screen there now', () => {
    expect(fitsOnScreens({ x: 100, y: 50, width: 1200, height: 800, maximized: false }, [screen])).toBe(true)
    expect(fitsOnScreens({ x: 2200, y: 100, width: 1200, height: 800, maximized: false }, [screen, second])).toBe(true)
  })
  it("doesn't fit on a screen that was unplugged or far off the edge", () => {
    expect(fitsOnScreens({ x: 2200, y: 100, width: 1200, height: 800, maximized: false }, [screen])).toBe(false)
    expect(fitsOnScreens({ x: 1850, y: 100, width: 1200, height: 800, maximized: false }, [screen])).toBe(false)
    expect(fitsOnScreens({ x: 100, y: -500, width: 1200, height: 800, maximized: false }, [screen])).toBe(false)
  })
})
