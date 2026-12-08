import { app, BrowserWindow, dialog, ipcMain, nativeTheme, net, protocol, shell } from 'electron'
import { copyFile, readFile, rm, stat as fsStat } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { PlanFile } from '../shared/plan'
import { cleanThemeMode, shownThemeId, themeCss, themeSource, windowBackground, type Theme, type ThemeMode } from '../shared/theme'
import { cleanLatitude, sunClock } from '../shared/sun'
import { isWebLink } from '../shared/classes'
import { clampUiScale, type BlockPreset, type FileEntry, type Goal, type ResetFolders, type Settings, type ZenNights, type ZenScene } from '../shared/types'
import { checkFolder, isInside, isSupportedFile, listCategories, listCategoryFiles, listFolder } from './files'
import { NOTES_IO_FOLDER, exportPathFor, isNoteCopy, isWordFile, notesPathFor, openNotes, shownNotesPath, withNotes, worksheetPathFor, writeNoteCopy, writeNoteMarks } from './notes'
import { appFolder, appSubfolder, chooseAppFolder, moveOldNotesIn, notesRoots, openAppFolder } from './appFolder'
import { applyPlan, exportGoals, exportPlan, exportPresets, pickGoals, pickPlan, pickPresets } from './plan'
import { forgetNote, saveMoveReport, loadNotesIndex, loadSettings, loadThemes, migrateOldDataDir, recordNote, saveThemes, testDataDir, updateSettings } from './store'
import { changeCalendar, getBlocks, getClasses, getGoals } from './calendarStore'
import { isCalendarPatch } from '../shared/calendarPatch'
import { showPreview, startReminders } from './reminders'
import { exportTheme, importTheme } from './themes'
import { hardReset } from './reset'
import { applyBackup, exportBackup, pickBackup } from './backup'
import { readBackup, type BackupFile, type BackupPart } from '../shared/backup'
import { watchMainFolders } from './watch'
import { keepWindowState, restoreWindow } from './windowState'
// The bandicroc icon (made from build/icon-48.png by `npm run icon`); the installed exe carries it too.
import appIcon from '../build/icon.ico?asset'
import { registerPopoutIpc, startPopouts } from './popouts'
import { logCrash, watchCrashes } from './crashLog'
import { applyClock } from '../shared/clock'
import { setSnipKey, startSnips } from './snip'
import { isAnswerSheet, registerAnswerSheetIpc } from './answerSheets'
import { cleanShortcuts } from '../shared/shortcuts'

// The theme, read when the window starts and after every change to it.
let theme = { id: 'classic', saved: [] as Theme[], palette: 'Classic', scene: 'forest' as ZenScene, nights: 'crisp' as ZenNights, mode: 'system' as ThemeMode, latitude: 50, zenTheme: false, gloss: false }
// Whether the zen view is on screen (the renderer says so), for the theme that follows the zen scene.
let zenOpen = false
/** The windows (by web contents id) that show a file tab now: Ctrl+W closes that tab instead of the window. */
const tabShown = new Set<number>()

/** The theme on screen: the chosen one, or the zen scene's while zen is open and that switch is on. */
const shownId = (): string => shownThemeId(theme.id, theme.saved, theme.zenTheme, zenOpen, theme.scene)

/** Now on the sun clock: the minute of the scenes' reference day (shared/sun.ts). */
const minuteNow = (): number => sunClock(theme.latitude)

// Drives prefers-color-scheme in the page: Mode for Classic, the theme's own for the others (by the time of day for day themes).
const applyThemeSource = (): void => {
  nativeTheme.themeSource = themeSource(shownId(), theme.saved, theme.mode, minuteNow())
}

async function loadTheme(): Promise<void> {
  const [settings, saved] = await Promise.all([loadSettings(), loadThemes()])
  applyClock(settings)
  theme = { id: settings.themeId, saved, palette: settings.blockPalette, scene: settings.zenScene, nights: settings.zenNights, mode: cleanThemeMode(settings.themeMode), latitude: cleanLatitude(settings.latitude), zenTheme: settings.zenTheme, gloss: settings.aeroGloss }
  applyThemeSource()
}

// With Mode on System the app leaves light/dark to Windows (themeSource 'system'), so this is what Windows is set to.
const themeBackground = (): string => windowBackground(shownId(), theme.saved, nativeTheme.shouldUseDarkColors, minuteNow(), theme.mode)

/** Day themes change with the time: light/dark and the window background are brought up to date every minute. */
function followTheClock(): void {
  setInterval(() => {
    applyThemeSource()
    for (const win of BrowserWindow.getAllWindows()) win.setBackgroundColor(themeBackground())
  }, 60_000)
}

// cm-file://local/<encoded path> serves PDF/PNG/JPG files from the main folder to the UI, read-only.
// cmtheme://local/theme.css is the chosen theme as a stylesheet, linked in index.html so it applies before first paint.
protocol.registerSchemesAsPrivileged([
  { scheme: 'cm-file', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  { scheme: 'cmtheme', privileges: { standard: true, secure: true } }
])

/** The main folder a file or folder is in (the deepest, if they nest), or null. */
async function mainFolderOf(path: string): Promise<string | null> {
  const { mainFolders } = await loadSettings()
  return mainFolders.filter((m) => isInside(m, path)).sort((a, b) => b.length - a.length)[0] ?? null
}

/** The UI may only read the files it shows inside a main folder, the copies in the app folder's notes folders and the answer sheets. */
async function checkReadable(path: string): Promise<'ok' | 'not-allowed' | 'not-found'> {
  const { mainFolders } = await loadSettings()
  const app = await appFolder()
  if (!isSupportedFile(path) || !(mainFolders.some((m) => isInside(m, path)) || isNoteCopy(app, path) || (await isAnswerSheet(path)))) return 'not-allowed'
  return (await checkFolder(path)) === 'not-a-folder' ? 'ok' : 'not-found'
}

const samePath = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/**
 * The filled-in copy of a Word worksheet, if there is one: the copy last saved for it (it keeps the name it was saved
 * under, also after my name changed), or the one under my name now.
 */
async function worksheetCopy(original: string): Promise<string | null> {
  const mainFolder = await mainFolderOf(original)
  if (!mainFolder || !isWordFile(original)) return null
  const app = await appFolder()
  const saved = (await loadNotesIndex())
    .filter((e) => samePath(e.originalPath, original) && isWordFile(e.copyPath) && isNoteCopy(app, e.copyPath))
    .sort((a, b) => (b.lastEdited ?? '').localeCompare(a.lastEdited ?? ''))
    .map((e) => e.copyPath)
  // Under either name, so a copy is found again after Sign my work is switched.
  const { ownerName } = await loadSettings()
  const roots = await notesRoots(mainFolder)
  const named = [worksheetPathFor(roots, mainFolder, original, ownerName, true), worksheetPathFor(roots, mainFolder, original, ownerName, false)].filter((p): p is string => p !== null)
  for (const path of [...saved, ...named]) if ((await checkFolder(path)) === 'not-a-folder') return path
  return null
}

/** Each Word file with its filled-in copy as its notes. */
async function withWorksheets(files: FileEntry[]): Promise<FileEntry[]> {
  return Promise.all(
    files.map(async (file) => {
      const copy = file.type === 'word' ? await worksheetCopy(file.path) : null
      const stat = copy ? await fsStat(copy).catch(() => null) : null
      return copy && stat ? { ...file, notes: { path: copy, exported: true, size: stat.size, modified: stat.mtimeMs } } : file
    })
  )
}

/** Folders the UI may list: a main folder or a folder inside one. */
async function checkListable(dir: string): Promise<void> {
  if (typeof dir !== 'string' || !(await mainFolderOf(dir))) throw new Error('Not allowed')
}

function registerFileProtocol(): void {
  protocol.handle('cm-file', async (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname.slice(1))
    const check = await checkReadable(path)
    if (check === 'not-allowed') return new Response('Not allowed', { status: 403 })
    if (check === 'not-found') return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(path).toString())
  })
}

function registerThemeProtocol(): void {
  protocol.handle('cmtheme', async () => {
    await loadTheme().catch(() => {})
    const css = themeCss({ themeId: shownId(), saved: theme.saved, palette: theme.palette, minute: minuteNow(), scene: theme.scene, nights: theme.nights, mode: theme.mode, windowsDark: nativeTheme.shouldUseDarkColors, gloss: theme.gloss })
    return new Response(css, { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' } })
  })
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 640,
    minHeight: 480,
    title: 'Bandicroc Projector',
    icon: appIcon,
    // Match the theme background so the window never flashes white before first paint.
    backgroundColor: themeBackground(),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // No red spell-check underlines: they mark Polish and pasted words as mistakes and don't help.
      spellcheck: false,
      // The notification chime plays while another app (a game) is in front, with no click in the app first.
      autoplayPolicy: 'no-user-gesture-required'
    }
  })

  // The app never leaves its own page: a file dropped outside a drop zone or a link can't load in the window, and no
  // other window opens. Class links go to the default browser through link:open only.
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // A crashed page loads again on its screen and tabs instead of staying blank; what happened goes in crash-log.txt.
  watchCrashes(win.webContents, 'main window')
  // Files pulled out into windows of their own open again with it, and close with it.
  startPopouts(win, appIcon)

  // Ctrl+W (and Ctrl+F4) close the file tab on screen, as in a browser; with no tab on screen Ctrl+W closes the window as before.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || !input.control || input.alt || input.shift || input.meta) return
    const key = input.key.toLowerCase()
    if (key !== 'w' && key !== 'f4') return
    if (!tabShown.has(win.webContents.id)) return
    e.preventDefault()
    win.webContents.send('tab:close')
  })

  // The interface size and the place it was last time are set while the window is hidden, so it never shows
  // at another size or place first.
  win.once('ready-to-show', async () => {
    let maximized = false
    try {
      const { uiScale } = await loadSettings()
      win.webContents.setZoomFactor(clampUiScale(uiScale))
      maximized = await restoreWindow(win)
    } catch {
      // Opens at the default size and place.
    }
    if (maximized) win.maximize()
    win.show()
    keepWindowState(win)
  })

  // Keep the native background in step when Windows switches between light and dark.
  const onThemeChange = (): void => win.setBackgroundColor(themeBackground())
  nativeTheme.on('updated', onThemeChange)
  win.on('closed', () => nativeTheme.off('updated', onThemeChange))

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** After a theme change: light or dark, and the window background behind every page (files in windows of their own too). */
async function updateTheme(): Promise<void> {
  await loadTheme()
  for (const win of BrowserWindow.getAllWindows()) win.setBackgroundColor(themeBackground())
}

/** Tells every other window (files in windows of their own, or the main one) what changed, so they show it at once. */
function tellOthers(sender: Electron.WebContents, channel: string, ...args: unknown[]): void {
  for (const win of BrowserWindow.getAllWindows()) if (win.webContents !== sender) win.webContents.send(channel, ...args)
}

/** The window an IPC call came from, for the dialogs it opens. */
const windowOf = (e: Electron.IpcMainInvokeEvent): BrowserWindow => BrowserWindow.fromWebContents(e.sender)!

/** Settings the theme on screen depends on. */
const THEME_SETTINGS: (keyof Settings)[] = ['themeId', 'themeMode', 'blockPalette', 'zenScene', 'zenNights', 'latitude', 'zenTheme', 'timeZone']

function registerIpc(): void {
  ipcMain.handle('app:is-dev', () => !app.isPackaged)
  ipcMain.handle('app:reset', (_e, remove: ResetFolders) => hardReset({ notes: remove?.notes === true, notesIo: remove?.notesIo === true, settingsIo: remove?.settingsIo === true }))
  ipcMain.handle('settings:get', () => loadSettings())
  ipcMain.handle('reminder:preview', (_e, kind: unknown) => (kind === 'block' || kind === 'break' ? showPreview(kind) : undefined))
  ipcMain.handle('settings:update', async (e, patch: Partial<Settings>) => {
    const settings = await updateSettings(patch)
    if (patch.uiScale !== undefined) for (const win of BrowserWindow.getAllWindows()) win.webContents.setZoomFactor(clampUiScale(settings.uiScale))
    if (THEME_SETTINGS.some((key) => patch[key] !== undefined)) await updateTheme()
    if (patch.shortcuts !== undefined) setSnipKey(cleanShortcuts(settings.shortcuts).snip)
    tellOthers(e.sender, 'settings:changed', patch)
    return settings
  })
  ipcMain.handle('themes:get', () => loadThemes())
  ipcMain.handle('tab:shown', (e, shown: boolean) => void (shown === true ? tabShown.add(e.sender.id) : tabShown.delete(e.sender.id)))
  ipcMain.handle('theme:zen-open', (e, open: boolean) => {
    zenOpen = open === true
    applyThemeSource()
    BrowserWindow.fromWebContents(e.sender)?.setBackgroundColor(themeBackground())
  })
  ipcMain.handle('themes:save', async (e, themes: Theme[]) => {
    await saveThemes(themes)
    await updateTheme()
    tellOthers(e.sender, 'themes:changed')
  })
  ipcMain.handle('themes:export', (e, t: Theme) => exportTheme(windowOf(e), t))
  ipcMain.handle('themes:import', (e) => importTheme(windowOf(e)))
  // A class link, opened in the default browser (which hands Zoom and the like to their app). Only http(s).
  ipcMain.handle('link:open', async (_e, url: unknown) => {
    if (typeof url !== 'string' || !isWebLink(url)) return false
    await shell.openExternal(url.trim())
    return true
  })
  ipcMain.handle('folder:check', (_e, path: string) => checkFolder(path))
  ipcMain.handle('folder:categories', async (_e, mainFolder: string) => {
    await checkListable(mainFolder)
    return listCategories(mainFolder)
  })
  ipcMain.handle('folder:files', async (_e, categoryPath: string) => {
    await checkListable(categoryPath)
    const sections = await listCategoryFiles(categoryPath)
    const mainFolder = await mainFolderOf(categoryPath)
    const noted = mainFolder ? await withNotes(await notesRoots(mainFolder), mainFolder, sections) : sections
    return Promise.all(noted.map(async (s) => ({ ...s, files: await withWorksheets(s.files) })))
  })
  ipcMain.handle('folder:level', async (_e, dir: string) => {
    await checkListable(dir)
    const { folders, files } = await listFolder(dir)
    const mainFolder = await mainFolderOf(dir)
    const withNoteCopies = mainFolder ? (await withNotes(await notesRoots(mainFolder), mainFolder, [{ title: '', files }]))[0].files : files
    return { folders, files: await withWorksheets(withNoteCopies) }
  })
  ipcMain.handle('file:read', async (_e, path: string) => {
    const check = await checkReadable(path)
    if (check !== 'ok') throw new Error(check === 'not-found' ? 'File not found' : 'Not allowed')
    return new Uint8Array(await readFile(path))
  })
  // The UI only says which original the notes are of; the target path is worked out here, inside "My notes".
  async function notesTarget(original: string, where: 'notes' | 'export' = 'notes'): Promise<{ target: string }> {
    const mainFolder = await mainFolderOf(original)
    const roots = mainFolder ? await notesRoots(mainFolder) : null
    const place = where === 'notes' ? notesPathFor : exportPathFor
    const target = mainFolder && roots && (await checkReadable(original)) === 'ok' ? place(roots, mainFolder, original) : null
    if (!target) throw new Error(where === 'notes' ? 'This file can’t be saved to My notes.' : 'This file can’t be exported.')
    return { target }
  }
  ipcMain.handle('notes:save', async (_e, original: string, marks: unknown, fromBase: boolean) => {
    const { target } = await notesTarget(original)
    await writeNoteMarks(target, marks, fromBase)
    await recordNote(original, target)
  })
  ipcMain.handle('notes:export', async (_e, original: string, bytes: Uint8Array) => {
    const { target } = await notesTarget(original, 'export')
    await writeNoteCopy(target, bytes)
    return shownNotesPath(await appFolder(), target)
  })
  ipcMain.handle('notes:open', async (_e, original: string) => {
    const mainFolder = await mainFolderOf(original)
    const target = mainFolder ? notesPathFor(await notesRoots(mainFolder), mainFolder, original) : null
    if (!target) throw new Error('This file has no notes.')
    return openNotes(target)
  })
  ipcMain.handle('worksheet:copy', (_e, original: string) => worksheetCopy(original))
  ipcMain.handle('appFolder:get', () => appFolder())
  ipcMain.handle('appFolder:choose', (e) => chooseAppFolder(BrowserWindow.fromWebContents(e.sender)))
  ipcMain.handle('appFolder:open', () => openAppFolder())
  // A copy of my filled-in worksheet, saved where I pick to send it on. The originals and the main folders are never written.
  ipcMain.handle('worksheet:export', async (e, original: string) => {
    const copy = await worksheetCopy(original)
    if (!copy) throw new Error('Fill in the worksheet and save it first.')
    const win = BrowserWindow.fromWebContents(e.sender)
    const { notesExportFolder } = await loadSettings()
    const start = notesExportFolder && (await checkFolder(notesExportFolder)) === 'ok' ? notesExportFolder : await appSubfolder(NOTES_IO_FOLDER)
    const options = { title: 'Save a copy of your worksheet', defaultPath: join(start, basename(copy)), filters: [{ name: 'Word file', extensions: ['docx'] }] }
    const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return null
    const target = resolve(result.filePath.toLowerCase().endsWith('.docx') ? result.filePath : `${result.filePath}.docx`)
    const { mainFolders } = await loadSettings()
    if (mainFolders.some((m) => isInside(m, target))) throw new Error('Pick a place outside your main folders, such as Desktop or Downloads.')
    await updateSettings({ notesExportFolder: dirname(target) })
    if (samePath(target, resolve(copy))) return target
    await copyFile(copy, target)
    return target
  })
  // My filled-in copy goes to the Recycle Bin (copies under earlier names too), so the worksheet starts blank again.
  // Only copies inside "My notes" are touched, never the original.
  ipcMain.handle('worksheet:delete', async (_e, original: string) => {
    const mainFolder = await mainFolderOf(original)
    if (!mainFolder || !isWordFile(original)) throw new Error('This file has no filled-in copy.')
    for (let copy = await worksheetCopy(original), left = 10; copy && left > 0; copy = await worksheetCopy(original), left--) {
      if (!isNoteCopy(await appFolder(), copy) || isInside(mainFolder, copy)) throw new Error('This file has no filled-in copy.')
      await shell.trashItem(copy)
      await forgetNote(copy)
    }
  })
  // The filled-in file comes from the UI; where it goes is worked out here, inside "My notes", under my name.
  ipcMain.handle('worksheet:save', async (_e, original: string, bytes: Uint8Array) => {
    const mainFolder = await mainFolderOf(original)
    if (!mainFolder || !isWordFile(original) || (await checkReadable(original)) !== 'ok') throw new Error('This file can’t be saved to My notes.')
    // A Word file is a zip: anything else isn't one.
    if (!(bytes instanceof Uint8Array) || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('This isn’t a Word file.')
    const { ownerName, signWork } = await loadSettings()
    const target = worksheetPathFor(await notesRoots(mainFolder), mainFolder, original, ownerName, signWork)
    if (!target) throw new Error('Type your name first.')
    const earlier = await worksheetCopy(original)
    await writeNoteCopy(target, bytes)
    await recordNote(original, target)
    // Saved under another name before (my name changed): one copy is kept, the new one.
    if (earlier && !samePath(earlier, target)) await rm(earlier, { force: true }).catch(() => {})
    return { path: target, shown: shownNotesPath(await appFolder(), target) }
  })
  ipcMain.handle('blocks:get', () => getBlocks())
  ipcMain.handle('classes:get', () => getClasses())
  ipcMain.handle('goals:get', () => getGoals())
  // Windows send only the records they changed; the calendar is kept and saved here (electron/calendarStore.ts).
  ipcMain.handle('calendar:change', (_e, patch: unknown, from: unknown) => {
    if (!isCalendarPatch(patch)) throw new Error('That isn’t a calendar change.')
    return changeCalendar(patch, typeof from === 'string' ? from : null)
  })
  ipcMain.handle('plan:export', (e) => exportPlan(windowOf(e)))
  ipcMain.handle('plan:pick', (e) => pickPlan(windowOf(e)))
  ipcMain.handle('plan:apply', (_e, plan: PlanFile) => applyPlan(plan))
  ipcMain.handle('debug:move-report', (_e, report: unknown) => saveMoveReport(report))
  ipcMain.handle('backup:export', (e) => exportBackup(windowOf(e)))
  ipcMain.handle('backup:pick', (e) => pickBackup(windowOf(e)))
  // The file is read again here, so only what readBackup lets through is written.
  ipcMain.handle('backup:apply', (_e, file: BackupFile, parts: BackupPart[]) => {
    const clean = readBackup(JSON.stringify(file))
    if (!clean) throw new Error('That file isn’t a Bandicroc all-settings file.')
    return applyBackup(clean, Array.isArray(parts) ? parts : [])
  })
  ipcMain.handle('presets:export', (e, presets: BlockPreset[]) => exportPresets(windowOf(e), presets))
  ipcMain.handle('presets:pick', (e) => pickPresets(windowOf(e)))
  ipcMain.handle('goals:export', (e, goals: Goal[]) => exportGoals(windowOf(e), goals))
  ipcMain.handle('goals:pick', (e) => pickGoals(windowOf(e)))
  ipcMain.handle('folder:watch', (e, mainFolders: string[]) => watchMainFolders(e.sender, mainFolders))
  ipcMain.handle('file:pick', async (e, asked?: { title?: string; defaultPath?: string }) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const { mainFolders } = await loadSettings()
    const options = {
      title: asked?.title ?? 'Choose a file',
      defaultPath: asked?.defaultPath ?? mainFolders[0],
      properties: ['openFile' as const],
      filters: [{ name: 'PDF, PNG, JPG and Word files', extensions: ['pdf', 'png', 'jpg', 'jpeg', 'docx'] }]
    }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (result.canceled || !result.filePaths[0]) return null
    const path = result.filePaths[0]
    return isSupportedFile(path) && (mainFolders.some((m) => isInside(m, path)) || (await isAnswerSheet(path))) ? path : 'outside'
  })
  ipcMain.handle('folder:pick', async (e, asked?: { title: string; defaultPath?: string }) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { title: asked?.title ?? 'Choose your main folder', defaultPath: asked?.defaultPath, properties: ['openDirectory' as const] }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    return result.canceled ? null : result.filePaths[0]
  })
}

// Windows shows notifications under this name. It's the installer's, so a dev run keeps the default.
if (app.isPackaged) app.setAppUserModelId('com.fifilafufu.bandicrocprojector')

// The app's own errors go in crash-log.txt too; watching them changes nothing about how they are handled.
process.on('uncaughtExceptionMonitor', (e) => void logCrash(`app error: ${e.stack ?? e}`))
app.on('child-process-gone', (_e, details) => {
  if (details.reason !== 'clean-exit') void logCrash(`${details.type} process gone (${details.reason}, exit code ${details.exitCode})`)
})

// One copy of the app at a time: each copy keeps the calendar in memory and saves all of it on a change, so a second
// copy would write its older calendar over changes made in the first. Starting it again brings the open window forward.
// A test data folder doesn't share the lock, so a test run can sit next to the real app.
const firstCopy = testDataDir() !== undefined || app.requestSingleInstanceLock()
if (!firstCopy) app.quit()
app.on('second-instance', () => {
  // The main window: the first one made.
  const win = BrowserWindow.getAllWindows().sort((a, b) => a.id - b.id)[0]
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
})

app.whenReady().then(async () => {
  if (!firstCopy) return

  // A failed move just means starting with the first-run screen, so it must not stop the app.
  await migrateOldDataDir().catch(() => {})
  // Notes from before the app folder move into it; if that fails they stay where they were and are moved next time.
  await moveOldNotesIn().catch(() => {})
  await loadTheme().catch(() => {})
  registerIpc()
  registerPopoutIpc()
  registerAnswerSheetIpc()
  registerFileProtocol()
  registerThemeProtocol()
  createWindow()
  startSnips()
  await loadSettings()
    .then((s) => setSnipKey(cleanShortcuts(s.shortcuts).snip))
    .catch(() => {})
  startReminders()
  followTheClock()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => app.quit())
