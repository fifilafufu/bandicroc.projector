import { app, BrowserWindow, dialog, ipcMain, nativeTheme, net, protocol } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { PlanFile } from '../shared/plan'
import { clampUiScale, type CalendarBlocks, type ClassRecord, type Goal, type Settings } from '../shared/types'
import { checkFolder, isInside, isSupportedFile, listCategories, listCategoryFiles } from './files'
import { isNoteCopy, notesPathFor, openNotes, shownNotesPath, withNotes, writeNoteCopy, writeNoteMarks } from './notes'
import { applyPlan, exportPlan, pickPlan } from './plan'
import { loadBlocks, loadClasses, loadGoals, loadSettings, migrateOldDataDir, recordNote, saveBlocks, saveClasses, saveGoals, updateSettings } from './store'
import { startReminders } from './reminders'
import { watchMainFolder } from './watch'

const DARK_BG = '#18191c'
const LIGHT_BG = '#f3f2ef'

const themeBackground = (): string => (nativeTheme.shouldUseDarkColors ? DARK_BG : LIGHT_BG)

// cm-file://local/<encoded path> serves PDF/PNG/JPG files from the main folder to the UI, read-only.
protocol.registerSchemesAsPrivileged([
  { scheme: 'cm-file', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
])

/** The UI may only read PDF/PNG/JPG files inside the main folder, and the copies in "My notes". */
async function checkReadable(path: string): Promise<'ok' | 'not-allowed' | 'not-found'> {
  const { mainFolder } = await loadSettings()
  if (!mainFolder || !isSupportedFile(path) || !(isInside(mainFolder, path) || isNoteCopy(mainFolder, path))) return 'not-allowed'
  return (await checkFolder(path)) === 'not-a-folder' ? 'ok' : 'not-found'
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

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 640,
    minHeight: 480,
    title: 'Bandicroc Projector',
    // Match the theme background so the window never flashes white before first paint.
    backgroundColor: themeBackground(),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  // The interface size is set while the window is hidden, so it never shows at another size first.
  win.once('ready-to-show', () => {
    loadSettings()
      .then(({ uiScale }) => win.webContents.setZoomFactor(clampUiScale(uiScale)))
      .catch(() => {})
      .finally(() => win.show())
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

function registerIpc(): void {
  ipcMain.handle('app:is-dev', () => !app.isPackaged)
  ipcMain.handle('settings:get', () => loadSettings())
  ipcMain.handle('settings:update', async (e, patch: Partial<Settings>) => {
    const settings = await updateSettings(patch)
    if (patch.uiScale !== undefined) e.sender.setZoomFactor(clampUiScale(settings.uiScale))
    return settings
  })
  ipcMain.handle('folder:check', (_e, path: string) => checkFolder(path))
  ipcMain.handle('folder:categories', (_e, mainFolder: string) => listCategories(mainFolder))
  ipcMain.handle('folder:files', async (_e, categoryPath: string) => {
    const sections = await listCategoryFiles(categoryPath)
    const { mainFolder } = await loadSettings()
    return mainFolder ? withNotes(mainFolder, sections) : sections
  })
  ipcMain.handle('file:read', async (_e, path: string) => {
    const check = await checkReadable(path)
    if (check !== 'ok') throw new Error(check === 'not-found' ? 'File not found' : 'Not allowed')
    return new Uint8Array(await readFile(path))
  })
  // The UI only says which original the notes are of; the target path is worked out here, inside "My notes".
  async function notesTarget(original: string): Promise<{ mainFolder: string; target: string }> {
    const { mainFolder } = await loadSettings()
    const target = mainFolder && (await checkReadable(original)) === 'ok' ? notesPathFor(mainFolder, original) : null
    if (!mainFolder || !target) throw new Error('This file can’t be saved to My notes.')
    return { mainFolder, target }
  }
  ipcMain.handle('notes:save', async (_e, original: string, marks: unknown, fromBase: boolean) => {
    const { target } = await notesTarget(original)
    await writeNoteMarks(target, marks, fromBase)
    await recordNote(original, target)
  })
  ipcMain.handle('notes:export', async (_e, original: string, bytes: Uint8Array) => {
    const { mainFolder, target } = await notesTarget(original)
    await writeNoteCopy(target, bytes)
    return shownNotesPath(mainFolder, target)
  })
  ipcMain.handle('notes:open', async (_e, original: string) => {
    const { mainFolder } = await loadSettings()
    const target = mainFolder ? notesPathFor(mainFolder, original) : null
    if (!target) throw new Error('This file has no notes.')
    return openNotes(target)
  })
  ipcMain.handle('blocks:get', () => loadBlocks())
  ipcMain.handle('blocks:save', (_e, data: CalendarBlocks) => saveBlocks(data))
  ipcMain.handle('classes:get', () => loadClasses())
  ipcMain.handle('classes:save', (_e, classes: ClassRecord[]) => saveClasses(classes))
  ipcMain.handle('goals:get', () => loadGoals())
  ipcMain.handle('goals:save', (_e, goals: Goal[]) => saveGoals(goals))
  ipcMain.handle('plan:export', (e) => exportPlan(BrowserWindow.fromWebContents(e.sender)!))
  ipcMain.handle('plan:pick', (e) => pickPlan(BrowserWindow.fromWebContents(e.sender)!))
  ipcMain.handle('plan:apply', (_e, plan: PlanFile) => applyPlan(plan))
  ipcMain.handle('folder:watch', (e, mainFolder: string) => watchMainFolder(e.sender, mainFolder))
  ipcMain.handle('folder:pick', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { title: 'Choose your main folder', properties: ['openDirectory' as const] }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    return result.canceled ? null : result.filePaths[0]
  })
}

// Windows shows notifications under this name. It's the installer's, so a dev run keeps the default.
if (app.isPackaged) app.setAppUserModelId('com.fifilafufu.bandicrocprojector')

app.whenReady().then(async () => {
  // A failed move just means starting with the first-run screen, so it must not stop the app.
  await migrateOldDataDir().catch(() => {})
  registerIpc()
  registerFileProtocol()
  createWindow()
  startReminders()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => app.quit())
