/** Where the window was when it was last moved, resized or closed. */
export interface WindowState {
  x: number
  y: number
  width: number
  height: number
  maximized: boolean
}

interface Area {
  x: number
  y: number
  width: number
  height: number
}

/** A saved window state, or null if it isn't one (a hand-edited or broken settings file). */
export function cleanWindowState(value: unknown): WindowState | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
  if (!num(v.x) || !num(v.y) || !num(v.width) || !num(v.height) || v.width < 100 || v.height < 100) return null
  return { x: Math.round(v.x), y: Math.round(v.y), width: Math.round(v.width), height: Math.round(v.height), maximized: v.maximized === true }
}

/**
 * Whether the window can go back where it was: its top strip (where it's dragged from) must be on one of the
 * screens there now by at least 120 × 30 pixels, so a window from an unplugged screen never opens out of reach.
 */
export function fitsOnScreens(state: WindowState, screens: Area[]): boolean {
  const top = { x: state.x, y: state.y, width: state.width, height: 40 }
  return screens.some((s) => {
    const w = Math.min(top.x + top.width, s.x + s.width) - Math.max(top.x, s.x)
    const h = Math.min(top.y + top.height, s.y + s.height) - Math.max(top.y, s.y)
    return w >= 120 && h >= 30
  })
}
