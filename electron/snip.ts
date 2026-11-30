// Snips: the snip key (works over every program while the app is open) freezes every screen, lays a dimmed overlay on
// each, and the box dragged on one is saved at once as a PNG in the Screenshots folder and put on the clipboard as the
// picture and its full path. Nothing stays registered once the app quits.
import { app, BrowserWindow, clipboard, ClipboardItem, desktopCapturer, globalShortcut, ipcMain, screen, type Display, type NativeImage } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { clockNow } from '../shared/clock'
import { SCREENSHOTS_FOLDER, snipAccelerator, snipBase, snipCrop, snipDate, snipFileName, type SnipBox } from '../shared/snip'
import { appFolder } from './appFolder'
import { popoutFileOf } from './popouts'
import { loadSettings } from './store'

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
  app.on('will-quit', () => globalShortcut.unregisterAll())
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
    webPreferences: { preload: join(__dirname, '../preload/snipPreload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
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

/** The snip key: every screen is captured first (so the overlays aren't in it), then the overlays go up. */
async function snip(): Promise<void> {
  if (busy) return
  busy = true
  try {
    const displays = screen.getAllDisplays()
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
  closeAll()
  try {
    const png = cut.toPNG()
    const path = await saveSnip(png)
    // One entry with both: Paint and chats paste the picture, a file name box pastes the path.
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }), 'text/plain': path })]).catch(() => {})
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('snip:saved', path)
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
async function saveSnip(bytes: Buffer): Promise<string> {
  const folder = join(await appFolder(), SCREENSHOTS_FOLDER)
  await fs.mkdir(folder, { recursive: true })
  const base = snipBase(await sourceFile())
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
