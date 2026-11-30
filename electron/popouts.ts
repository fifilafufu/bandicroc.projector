// Files pulled out of the tabs into windows of their own. The main process keeps the list (settings `popouts`), so
// they open again with the app, and tells the main window which files are out.
import { BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'node:path'
import { clampUiScale, type OpenTab, type Popout } from '../shared/types'
import { loadSettings, updateSettings } from './store'

/** The tab bar at the top of the main window (8px above the 32px tabs, a little below): a window let go with the mouse over it goes back into the tabs. Kept tight, so a window arranged near the top of the screen isn't docked by mistake. */
const DOCK_BAND = 44
const SIZE = { width: 900, height: 1000 }

let mainWin: BrowserWindow | null = null
let icon = ''
/** The open windows, by web contents id. */
const open = new Map<number, { win: BrowserWindow; rec: Popout }>()
/** The main window is closing: windows closed now stay on the list, to open again next time. */
let quitting = false

const listNow = (): Popout[] => [...open.values()].map((o) => o.rec)
const save = (): Promise<unknown> => updateSettings({ popouts: listNow() }).catch(() => undefined)
const tellMain = (): void => {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('popouts:changed', listNow().map(({ path, notes }) => ({ path, notes })))
}

/** Bounds that are on a screen now: a window left on a monitor that is gone, or pulled out at the edge, comes fully into view. */
function onScreen(bounds: Popout['bounds']): Popout['bounds'] {
  if (!bounds) return undefined
  const area = screen.getDisplayMatching(bounds).workArea
  const width = Math.min(bounds.width, area.width)
  const height = Math.min(bounds.height, area.height)
  const x = Math.min(Math.max(bounds.x, area.x), area.x + area.width - width)
  const y = Math.min(Math.max(bounds.y, area.y), area.y + area.height - height)
  return { x, y, width, height }
}

function openWindow(rec: Popout): void {
  const win = new BrowserWindow({
    ...(onScreen(rec.bounds) ?? SIZE),
    minWidth: 360,
    minHeight: 300,
    title: rec.path.split(/[\\/]/).pop(),
    icon,
    alwaysOnTop: rec.pinned,
    backgroundColor: mainWin?.getBackgroundColor(),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  const id = win.webContents.id
  open.set(id, { win, rec })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.once('ready-to-show', async () => {
    const { uiScale } = await loadSettings().catch(() => ({ uiScale: 1 }))
    win.webContents.setZoomFactor(clampUiScale(uiScale))
    win.show()
  })
  const keepBounds = (): void => {
    const entry = open.get(id)
    if (!entry || win.isMinimized() || win.isMaximized()) return
    entry.rec = { ...entry.rec, bounds: win.getNormalBounds() }
    void save()
  }
  win.on('resized', keepBounds)
  // Let go over the main window's tab bar: back into the tabs.
  win.on('moved', () => {
    keepBounds()
    if (overTabBar(screen.getCursorScreenPoint())) dock(id)
  })
  win.on('closed', () => {
    open.delete(id)
    if (!quitting) {
      void save()
      tellMain()
    }
  })
  const query = { popout: rec.id }
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}?popout=${encodeURIComponent(rec.id)}`)
  else void win.loadFile(join(__dirname, '../renderer/index.html'), { query })
}

function overTabBar(point: { x: number; y: number }): boolean {
  if (!mainWin || mainWin.isDestroyed() || !mainWin.isVisible() || mainWin.isMinimized()) return false
  const b = mainWin.getContentBounds()
  return point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + DOCK_BAND
}

/** Back into the main window's tabs, at the place it was read to. */
function dock(id: number): void {
  const entry = open.get(id)
  if (!entry || !mainWin || mainWin.isDestroyed()) return
  const { path, notes, from, classOf, at } = entry.rec
  mainWin.webContents.send('tab:dock', { path, notes, from, classOf, at } satisfies OpenTab)
  entry.win.close()
  if (mainWin.isMinimized()) mainWin.restore()
  mainWin.focus()
}

/** Called once the main window exists: opens the windows left open last time, and closes them with it. */
export function startPopouts(win: BrowserWindow, appIcon: string): void {
  mainWin = win
  icon = appIcon
  // Both: a window closed by its own page fires only `closed`.
  const closeAll = (): void => {
    if (quitting) return
    quitting = true
    void save()
    for (const { win: w } of open.values()) w.close()
  }
  win.on('close', closeAll)
  win.on('closed', closeAll)
  win.webContents.once('did-finish-load', async () => {
    const { popouts } = await loadSettings().catch(() => ({ popouts: [] as Popout[] }))
    for (const rec of popouts) openWindow(rec)
  })
}

export function registerPopoutIpc(): void {
  ipcMain.handle('popout:open', (_e, tab: OpenTab, at: { x: number; y: number } | null) => {
    const point = at && Number.isFinite(at.x) && Number.isFinite(at.y) ? at : screen.getCursorScreenPoint()
    // Under the mouse, as if the tab were carried out by its top.
    const rec: Popout = { ...tab, id: `pop-${Date.now()}-${Math.round(Math.random() * 1e6)}`, pinned: true, bounds: onScreen({ x: Math.round(point.x - 120), y: Math.round(point.y - 16), ...SIZE }) }
    openWindow(rec)
    void save()
    tellMain()
  })
  ipcMain.handle('popout:list', () => listNow().map(({ path, notes }) => ({ path, notes })))
  ipcMain.handle('popout:info', (e) => open.get(e.sender.id)?.rec ?? null)
  ipcMain.handle('popout:place', (e, at: number) => {
    const entry = open.get(e.sender.id)
    if (!entry || !Number.isFinite(at)) return
    entry.rec = { ...entry.rec, at }
    void save()
  })
  ipcMain.handle('popout:pin', (e, pinned: boolean) => {
    const entry = open.get(e.sender.id)
    if (!entry) return
    entry.rec = { ...entry.rec, pinned: pinned === true }
    entry.win.setAlwaysOnTop(entry.rec.pinned)
    void save()
  })
  ipcMain.handle('popout:dock', (e) => dock(e.sender.id))
  // A file opened again while it is in a window of its own: that window comes forward (never a second copy to edit).
  ipcMain.handle('popout:focus', (_e, path: string, notes: boolean) => {
    const entry = [...open.values()].find((o) => o.rec.path.toLowerCase() === String(path).toLowerCase() && o.rec.notes === notes)
    if (!entry) return false
    if (entry.win.isMinimized()) entry.win.restore()
    entry.win.focus()
    return true
  })
}
