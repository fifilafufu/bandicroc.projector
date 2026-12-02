// Snips: the snip key (works over every program while the app is open) freezes every screen, lays a dimmed overlay on
// each, and the box dragged on one is saved at once as a PNG in the Screenshots folder and put on the clipboard as the
// picture and its full path. Nothing stays registered once the app quits.
import { app, BrowserWindow, clipboard, ClipboardItem, desktopCapturer, dialog, globalShortcut, ipcMain, nativeImage, screen, shell, type Display, type NativeImage } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { clockNow } from '../shared/clock'
import { SCREENSHOTS_FOLDER, signedBase, snipAccelerator, snipBase, unsignedBase, snipCrop, snipDate, snipFileName, snipRenameProblem, type SnipBox, type SnipCardInfo } from '../shared/snip'
import { appFolder, appFolderProblem } from './appFolder'
import { popoutFileOf } from './popouts'
import { isAnswerSheet } from './answerSheets'
import { loadSettings, testDataDir, updateSettings } from './store'

interface Shot {
  win: BrowserWindow
  display: Display
  image: NativeImage
}

/** The screens frozen for the snip going on now, each with its overlay. */
let shots: Shot[] = []
let busy = false
/** The accelerator registered now. */
let key: string | null = null
/** The app's own window used last (not an overlay), for the file a snip is named after. */
let lastFocused: BrowserWindow | null = null

// The overlay: neutral dim like Windows' own snipping, not themed, as it lies over other programs.
const OVERLAY_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Snip</title><style>
html,body{margin:0;width:100%;height:100%;overflow:hidden;cursor:crosshair;user-select:none;background:rgba(0,0,0,.35)}
body.drag{background:transparent}
#box{position:fixed;display:none;outline:1px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.55),0 0 0 100000px rgba(0,0,0,.35)}
#hint,#size{position:fixed;font:12.5px/1.2 "Segoe UI",system-ui,sans-serif;color:#fff;background:rgba(20,20,24,.82);border-radius:999px;padding:6px 12px;pointer-events:none}
#hint{top:18px;left:50%;transform:translateX(-50%)}
#size{display:none;border-radius:4px;padding:3px 6px;font-size:11.5px;font-variant-numeric:tabular-nums}
body.drag #hint{display:none}
</style></head><body><div id="box"></div><div id="size"></div><div id="hint">Drag over what to snip · Esc cancels</div><script>
const box=document.getElementById('box'),size=document.getElementById('size');let start=null,rect=null;
const clamp=(v,max)=>Math.max(0,Math.min(max,v));
function draw(e){const x=clamp(e.clientX,innerWidth),y=clamp(e.clientY,innerHeight);
rect={x:Math.min(x,start.x),y:Math.min(y,start.y),width:Math.abs(x-start.x),height:Math.abs(y-start.y)};
Object.assign(box.style,{display:'block',left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'});
size.style.display='block';size.textContent=Math.round(rect.width*devicePixelRatio)+' × '+Math.round(rect.height*devicePixelRatio);
size.style.left=rect.x+'px';size.style.top=Math.max(0,rect.y-24)+'px';}
addEventListener('mousedown',e=>{if(e.button!==0)return;start={x:e.clientX,y:e.clientY};document.body.classList.add('drag');draw(e);});
addEventListener('mousemove',e=>{if(start)draw(e);});
addEventListener('mouseup',e=>{if(!start||e.button!==0)return;draw(e);const r=rect;start=null;
if(r.width<3||r.height<3){rect=null;box.style.display='none';size.style.display='none';document.body.classList.remove('drag');return;}
window.snip.done({...r,viewWidth:innerWidth,viewHeight:innerHeight});});
addEventListener('contextmenu',e=>{e.preventDefault();window.snip.cancel();});
addEventListener('keydown',e=>{if(e.key==='Escape')window.snip.cancel();});
</script></body></html>`

/** Starts listening for the overlays and remembers which of the app's windows was used last. */
export function startSnips(): void {
  app.on('browser-window-focus', (_e, win) => {
    if (!shots.some((s) => s.win === win)) lastFocused = win
  })
  ipcMain.on('snip:done', (e, box: SnipBox) => void finish(e.sender, box))
  ipcMain.on('snip:cancel', () => closeAll())
  // An answer sheet's part as a picture (H.4): named, saved, copied and shown like a snip, after its sheet.
  ipcMain.handle('snip:save-picture', async (e, sheet: unknown, bytes: unknown) => {
    if (typeof sheet !== 'string' || !(await isAnswerSheet(sheet))) throw new Error('This isn’t an answer sheet.')
    if (!(bytes instanceof Uint8Array) || bytes[0] !== 0x89 || bytes[1] !== 0x50) throw new Error('This isn’t a picture.')
    const png = Buffer.from(bytes)
    const image = nativeImage.createFromBuffer(png)
    if (image.isEmpty()) throw new Error('This isn’t a picture.')
    const path = await saveSnip(png, sheet)
    await copySnip(png, path)
    const win = BrowserWindow.fromWebContents(e.sender)
    showCard(path, image, win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay())
    return basename(path)
  })
  registerCardIpc()
  app.on('will-quit', () => globalShortcut.unregisterAll())
  // A run on a test data folder can start a snip without the key, for checks driven from outside.
  if (testDataDir() !== undefined) (globalThis as { bandicrocSnip?: (x?: number) => Promise<void> }).bandicrocSnip = snip
}

/** Registers the snip key from settings (none, or one without Ctrl or Alt, registers nothing). False when another program has it. */
export function setSnipKey(next: string): boolean {
  const accelerator = snipAccelerator(next)
  if (accelerator === key) return true
  if (key) globalShortcut.unregister(key)
  key = null
  if (!accelerator) return true
  try {
    if (globalShortcut.register(accelerator, () => void snip())) key = accelerator
  } catch {
    // A key Electron can't register: the snip has no key until another is picked.
  }
  return key !== null
}

function closeAll(): void {
  const closing = shots
  shots = []
  busy = false
  globalShortcut.unregister('Escape')
  for (const shot of closing) if (!shot.win.isDestroyed()) shot.win.destroy()
}

function overlay(display: Display): BrowserWindow {
  const win = new BrowserWindow({
    ...display.bounds,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: { preload: join(__dirname, '../preload/snipPreload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.on('closed', () => {
    if (shots.some((s) => s.win === win)) closeAll()
  })
  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return
    win.setBounds(display.bounds)
    win.show()
    if (screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id === display.id) win.focus()
  })
  void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(OVERLAY_HTML)}`)
  return win
}

/** The snip key: every screen is captured first (so the overlays aren't in it), then the overlays go up. `onlyAtX`: just the screen whose left edge is there (test runs). */
async function snip(onlyAtX?: number): Promise<void> {
  if (busy) return
  busy = true
  try {
    const displays = screen.getAllDisplays().filter((d) => onlyAtX === undefined || d.bounds.x === onlyAtX)
    const physical = (d: Display) => ({ width: Math.round(d.bounds.width * d.scaleFactor), height: Math.round(d.bounds.height * d.scaleFactor) })
    const thumbnailSize = displays.map(physical).reduce((m, s) => ({ width: Math.max(m.width, s.width), height: Math.max(m.height, s.height) }), { width: 1, height: 1 })
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize })
    shots = displays.flatMap((display, i) => {
      const source = sources.find((s) => s.display_id === String(display.id)) ?? (sources.length === displays.length ? sources[i] : undefined)
      return source && !source.thumbnail.isEmpty() ? [{ display, image: source.thumbnail, win: overlay(display) }] : []
    })
    if (!shots.length) return closeAll()
    // Esc cancels even if Windows keeps the focus on the program in front.
    try {
      globalShortcut.register('Escape', () => closeAll())
    } catch {
      // The overlay's own Esc and right-click still cancel.
    }
  } catch {
    closeAll()
  }
}

/** The box let go on one screen: cut from that screen's capture, saved and copied. */
async function finish(sender: Electron.WebContents, box: SnipBox): Promise<void> {
  const shot = shots.find((s) => s.win.webContents === sender)
  if (!shot) return
  const size = shot.image.getSize()
  const rect = snipCrop(box, size)
  if (!rect) return
  let cut = shot.image.crop(rect)
  // A screen captured larger than it is (next to a bigger one) is brought back to its own pixels.
  const own = Math.round((rect.width * shot.display.bounds.width * shot.display.scaleFactor) / size.width)
  if (own < rect.width - 1) cut = cut.resize({ width: own, quality: 'best' })
  const display = shot.display
  closeAll()
  try {
    const png = cut.toPNG()
    const path = await saveSnip(png)
    await copySnip(png, path)
    showCard(path, cut, display)
  } catch {
    // Nothing is saved; the overlays are gone, so the next snip can start.
  }
}

/** The file the snip is named after: the file in the app window used last (its front tab, or a file's own window). */
async function sourceFile(): Promise<string | null> {
  const popped = lastFocused && !lastFocused.isDestroyed() ? popoutFileOf(lastFocused) : null
  if (popped) return popped
  const { openTabs, popouts } = await loadSettings()
  const tab = openTabs.active !== null ? openTabs.tabs[openTabs.active] : undefined
  return tab?.path ?? popouts[0]?.path ?? null
}

/** Saves the picture in the Screenshots folder of the app folder as "<file>.MM.DD.YY.png" (never over another). */
async function saveSnip(bytes: Buffer, source?: string): Promise<string> {
  const folder = await screenshotsFolder()
  await fs.mkdir(folder, { recursive: true })
  const { ownerName, signWork } = await loadSettings()
  const base = signedBase(snipBase(source ?? (await sourceFile())), signWork ? ownerName : '')
  const date = snipDate(clockNow())
  for (let tries = 0; ; tries++) {
    const path = join(folder, snipFileName(base, date, await fs.readdir(folder).catch(() => [])))
    try {
      await fs.writeFile(path, bytes, { flag: 'wx' })
      return path
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || tries > 5) throw error
    }
  }
}

/** One clipboard entry with both: Paint and chats paste the picture, a file name box pastes the path. */
async function copySnip(png: Buffer, path: string): Promise<void> {
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }), 'text/plain': path })]).catch(() => {})
}

/** Where snips go: the folder chosen in Settings, or Screenshots in the app folder (also when the chosen one is no longer allowed). */
export async function screenshotsFolder(): Promise<string> {
  const { screenshotFolder, mainFolders } = await loadSettings()
  if (screenshotFolder && !appFolderProblem(screenshotFolder, mainFolders)) return screenshotFolder
  return join(await appFolder(), SCREENSHOTS_FOLDER)
}

// The pop-up after a snip: a small card in the bottom right of the screen it was taken on, on top of everything,
// shown without taking the focus from the program in front.
const CARD = { width: 440, height: 132 }
let card: BrowserWindow | null = null
let current: { path: string; image: NativeImage } | null = null

function cardInfo(): SnipCardInfo | null {
  if (!current) return null
  return { path: current.path, name: basename(current.path), thumb: current.image.resize({ height: Math.min(160, current.image.getSize().height) }).toDataURL() }
}

function showCard(path: string, image: NativeImage, display: Display): void {
  current = { path, image }
  const area = display.workArea
  const bounds = { x: area.x + area.width - CARD.width - 16, y: area.y + area.height - CARD.height - 16, ...CARD }
  if (card && !card.isDestroyed()) {
    card.setBounds(bounds)
    card.webContents.send('snip:card')
    card.showInactive()
    return
  }
  const win = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    title: 'Snip saved',
    webPreferences: { preload: join(__dirname, '../preload/preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  })
  card = win
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.on('closed', () => {
    if (card === win) card = null
  })
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.showInactive()
  })
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}?snipcard=1`)
  else void win.loadFile(join(__dirname, '../renderer/index.html'), { query: { snipcard: '1' } })
}

const fromCard = (sender: Electron.WebContents): boolean => !!card && !card.isDestroyed() && card.webContents === sender

async function pickScreenshotFolder(win: BrowserWindow | null): Promise<string | null> {
  const options = { title: 'Choose where snips are saved', defaultPath: await screenshotsFolder(), properties: ['openDirectory' as const, 'createDirectory' as const] }
  const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  if (result.canceled || !result.filePaths[0]) return null
  const target = resolve(result.filePaths[0])
  const problem = appFolderProblem(target, (await loadSettings()).mainFolders)
  if (problem) throw new Error(problem)
  await updateSettings({ screenshotFolder: target })
  return target
}

function registerCardIpc(): void {
  ipcMain.handle('snip:card-info', () => cardInfo())
  // Dragging the picture out of the card drops the file, like dragging it from Explorer.
  ipcMain.on('snip:drag', (e) => {
    if (!fromCard(e.sender) || !current) return
    e.sender.startDrag({ file: current.path, icon: current.image.resize({ width: Math.min(96, current.image.getSize().width) }) })
  })
  ipcMain.handle('snip:rename', async (e, wanted: unknown) => {
    if (!fromCard(e.sender) || !current) throw new Error('This snip is gone.')
    const name = typeof wanted === 'string' ? wanted.trim().replace(/\.png$/i, '').trim() : ''
    const problem = snipRenameProblem(name)
    if (problem) throw new Error(problem)
    const target = join(dirname(current.path), `${name}.png`)
    if (target.toLowerCase() !== current.path.toLowerCase()) {
      const taken = await fs.access(target).then(
        () => true,
        () => false
      )
      if (taken) throw new Error('A snip with that name is already there.')
    }
    await fs.rename(current.path, target)
    current = { ...current, path: target }
    await copySnip(current.image.toPNG(), target)
    return cardInfo()
  })
  // Sign my work switched in the pop-up: the snip on show gains or loses my name too.
  ipcMain.handle('snip:sign', async (e, on: unknown) => {
    if (!fromCard(e.sender) || !current) return cardInfo()
    const { ownerName } = await loadSettings()
    const name = basename(current.path).replace(/\.png$/i, '')
    const next = on === true ? signedBase(name, ownerName) : unsignedBase(name, ownerName)
    const target = join(dirname(current.path), `${next}.png`)
    if (next === name || (await fs.access(target).then(() => true, () => false))) return cardInfo()
    await fs.rename(current.path, target)
    current = { ...current, path: target }
    await copySnip(current.image.toPNG(), target)
    return cardInfo()
  })
  ipcMain.handle('snip:reveal', (e) => {
    if (fromCard(e.sender) && current) shell.showItemInFolder(current.path)
  })
  ipcMain.handle('snip:close', (e) => {
    if (fromCard(e.sender)) card?.close()
  })
  ipcMain.handle('screenshots:get', () => screenshotsFolder())
  ipcMain.handle('screenshots:choose', (e) => pickScreenshotFolder(BrowserWindow.fromWebContents(e.sender)))
  ipcMain.handle('screenshots:default', async () => {
    await updateSettings({ screenshotFolder: null })
    return screenshotsFolder()
  })
  ipcMain.handle('screenshots:open', async () => {
    const folder = await screenshotsFolder()
    await fs.mkdir(folder, { recursive: true })
    await shell.openPath(folder)
  })
}
