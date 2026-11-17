import { screen, type BrowserWindow } from 'electron'
import { fitsOnScreens, type WindowState } from '../shared/windowState'
import { loadSettings, updateSettings } from './store'

/** Puts the hidden window back where it was last time, if that place is still on a screen. Resolves to whether it was maximised. */
export async function restoreWindow(win: BrowserWindow): Promise<boolean> {
  const { windowState } = await loadSettings()
  if (!windowState || !fitsOnScreens(windowState, screen.getAllDisplays().map((d) => d.workArea))) return false
  win.setBounds({ x: windowState.x, y: windowState.y, width: windowState.width, height: windowState.height })
  return windowState.maximized
}

/** Saves where the window is, shortly after each move or resize and when it closes. */
export function keepWindowState(win: BrowserWindow): void {
  let timer: NodeJS.Timeout | undefined
  const save = (): void => {
    clearTimeout(timer)
    if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return
    // The size it has when not maximised, so un-maximising after a restart goes back to it.
    const { x, y, width, height } = win.getNormalBounds()
    const state: WindowState = { x, y, width, height, maximized: win.isMaximized() }
    updateSettings({ windowState: state }).catch(() => {})
  }
  const later = (): void => {
    clearTimeout(timer)
    timer = setTimeout(save, 400)
  }
  for (const event of ['move', 'resize', 'maximize', 'unmaximize'] as const) win.on(event as 'move', later)
  win.on('close', save)
}
