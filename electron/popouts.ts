// Files pulled out of the tabs into windows of their own. The main process keeps the list (settings `popouts`), so
// they open again with the app, and tells the main window which files are out.
import { watchCrashes } from './crashLog'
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
const open = new Map<number, { win: BrowserWindow; rec: Popout; notesSaved?: boolean }>()
/** The main window is closing: windows closed now stay on the list, to open again next time. */
let quitting = false

/** The file shown in this window, when it's a file's own window. */
export function popoutFileOf(win: BrowserWindow): string | null {
  for (const o of open.values()) if (o.win === win) return o.rec.path
  return null
}

const listNow = (): Popout[] => [...open.values()].map((o) => o.rec)
/** As saved for next time: a window whose marks were saved from the original opens on its notes. */
const listSaved = (): Popout[] => [...open.values()].map((o) => (o.notesSaved ? { ...o.rec, notes: true } : o.rec))
const save = (): Promise<unknown> => updateSettings({ popouts: listSaved() }).catch(() => undefined)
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
      sandbox: true,
      // No red spell-check underlines: they mark Polish and pasted words as mistakes and don't help.
      spellcheck: false
    }
  })
  const id = win.webContents.id
  open.set(id, { win, rec })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  watchCrashes(win.webContents, 'file window')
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
  // While it is moved, the main window shows its drop area whenever the mouse is over the tab row; let go there and
  // it goes back into the tabs. Never anywhere else, and never without the drop area having been shown.
  let hovering = false
  const setHover = (on: boolean): void => {
    if (on === hovering) return
    hovering = on
    if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('dock:hover', on)
  }
  win.on('move', () => setHover(overTabBar(screen.getCursorScreenPoint())))
  win.on('moved', () => {
    keepBounds()
    const drop = hovering && overTabBar(screen.getCursorScreenPoint())
    setHover(false)
    // The window's page does it, as with Back to tabs, so unsaved work is asked about first.
    if (drop) win.webContents.send('popout:dock-request')
  })
  win.on('closed', () => {
    setHover(false)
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

/** Where a window pulled out under the mouse goes: as if carried out by its top, fully on a screen. */
const boundsAt = (point: { x: number; y: number }): NonNullable<Popout['bounds']> => onScreen({ x: Math.round(point.x - 120), y: Math.round(point.y - 16), ...SIZE })!

/** The colours of the theme on screen, for the ghost. */
interface GhostLook {
  title: string
  accent: string
  text: string
  panel: string
}

// While a tab is dragged off the row: a see-through outline of the window it will become, following the mouse, so
// where it lands can be seen before letting go (also outside the main window).
let ghost: BrowserWindow | null = null
let ghostTimer: ReturnType<typeof setInterval> | undefined
/** A ghost left by a drag that never ended (the page went away mid-drag) goes after this long. */
const GHOST_MAX_MS = 60_000

const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const cssColour = (value: string): string => (/^[#a-zA-Z0-9(),.%\s-]{1,60}$/.test(value) ? value : 'gray')

function ghostHtml(look: GhostLook): string {
  const accent = cssColour(look.accent)
  const text = cssColour(look.text)
  const panel = cssColour(look.panel)
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:transparent;overflow:hidden;font:600 13px system-ui,sans-serif}
.box{box-sizing:border-box;height:100%;border:2px dashed ${accent};border-radius:12px;background:color-mix(in srgb, ${panel} 35%, transparent);display:flex;flex-direction:column}
.bar{padding:10px 14px;color:${text};background:color-mix(in srgb, ${panel} 88%, transparent);border-bottom:1px solid color-mix(in srgb, ${accent} 50%, transparent);border-radius:10px 10px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.note{margin:auto;padding:6px 12px;border-radius:999px;color:${text};background:color-mix(in srgb, ${panel} 90%, transparent);font-weight:500}
</style></head><body><div class="box"><div class="bar">${esc(look.title)}</div><div class="note">Let go to open it here</div></div></body></html>`
}

function hideGhost(): void {
  clearInterval(ghostTimer)
  ghostTimer = undefined
  if (ghost && !ghost.isDestroyed()) ghost.destroy()
  ghost = null
}

function showGhost(look: GhostLook): void {
  hideGhost()
  ghost = new BrowserWindow({
    ...boundsAt(screen.getCursorScreenPoint()),
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: { sandbox: true, spellcheck: false, contextIsolation: true, nodeIntegration: false, javascript: false }
  })
  ghost.setAlwaysOnTop(true, 'screen-saver')
  ghost.setIgnoreMouseEvents(true)
  const shown = ghost
  shown.once('ready-to-show', () => !shown.isDestroyed() && shown.showInactive())
  void shown.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(ghostHtml(look))}`)
  const until = Date.now() + GHOST_MAX_MS
  ghostTimer = setInterval(() => {
    if (shown.isDestroyed() || Date.now() > until) return hideGhost()
    shown.setBounds(boundsAt(screen.getCursorScreenPoint()))
  }, 16)
}

/** Back into the main window's tabs, at the place it was read to. */
function dock(id: number): void {
  const entry = open.get(id)
  if (!entry || !mainWin || mainWin.isDestroyed()) return
  const { path, from, classOf, at } = entry.rec
  const notes = entry.rec.notes || !!entry.notesSaved
  mainWin.webContents.send('tab:dock', { path, notes, from, classOf, at } satisfies OpenTab)
  entry.win.close()
  if (mainWin.isMinimized()) mainWin.restore()
  mainWin.focus()
}

/** Called once the main window exists: opens the windows left open last time, and closes them with it. */
export function startPopouts(win: BrowserWindow, appIcon: string): void {
  mainWin = win
  icon = appIcon
  // Only once it is really gone: `close` can still be cancelled (unsaved marks), and a window closed by its own page
  // fires only `closed`. The ghost goes too, so nothing keeps the app running.
  win.on('closed', () => {
    if (quitting) return
    quitting = true
    hideGhost()
    void save()
    for (const { win: w } of open.values()) w.close()
  })
  win.webContents.once('did-finish-load', async () => {
    const { popouts } = await loadSettings().catch(() => ({ popouts: [] as Popout[] }))
    for (const rec of popouts) openWindow(rec)
    // The main window may have asked for the list before these opened.
    tellMain()
  })
}

export function registerPopoutIpc(): void {
  ipcMain.handle('popout:open', (_e, tab: OpenTab, at: { x: number; y: number } | null) => {
    const point = at && Number.isFinite(at.x) && Number.isFinite(at.y) ? at : screen.getCursorScreenPoint()
    // Where the ghost was: under the mouse, as if the tab were carried out by its top.
    const bounds = ghost && !ghost.isDestroyed() ? ghost.getBounds() : boundsAt(point)
    hideGhost()
    const rec: Popout = { ...tab, id: `pop-${Date.now()}-${Math.round(Math.random() * 1e6)}`, pinned: true, bounds }
    openWindow(rec)
    void save()
    tellMain()
  })
  ipcMain.handle('ghost:show', (_e, look: GhostLook) => showGhost({ title: String(look?.title ?? ''), accent: String(look?.accent ?? ''), text: String(look?.text ?? ''), panel: String(look?.panel ?? '') }))
  ipcMain.handle('ghost:hide', () => hideGhost())
  ipcMain.handle('popout:list', () => listNow().map(({ path, notes }) => ({ path, notes })))
  ipcMain.handle('popout:info', (e) => open.get(e.sender.id)?.rec ?? null)
  ipcMain.handle('popout:place', (e, at: number) => {
    const entry = open.get(e.sender.id)
    if (!entry || !Number.isFinite(at)) return
    entry.rec = { ...entry.rec, at }
    void save()
  })
  ipcMain.handle('popout:notesSaved', (e) => {
    const entry = open.get(e.sender.id)
    if (!entry || entry.rec.notes) return
    entry.notesSaved = true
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
