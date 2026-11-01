import { app, BrowserWindow, dialog, ipcMain, nativeTheme } from 'electron'
import { join } from 'node:path'
import type { Settings } from '../shared/types'
import { checkFolder, listCategories } from './files'
import { loadSettings, updateSettings } from './store'

const DARK_BG = '#18191c'
const LIGHT_BG = '#f3f2ef'

const themeBackground = (): string => (nativeTheme.shouldUseDarkColors ? DARK_BG : LIGHT_BG)

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 640,
    minHeight: 480,
    title: 'Class Materials',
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

  win.once('ready-to-show', () => win.show())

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
  ipcMain.handle('settings:get', () => loadSettings())
  ipcMain.handle('settings:update', (_e, patch: Partial<Settings>) => updateSettings(patch))
  ipcMain.handle('folder:check', (_e, path: string) => checkFolder(path))
  ipcMain.handle('folder:categories', (_e, mainFolder: string) => listCategories(mainFolder))
  ipcMain.handle('folder:pick', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { title: 'Choose your class materials folder', properties: ['openDirectory' as const] }
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    return result.canceled ? null : result.filePaths[0]
  })
}

app.whenReady().then(() => {
  registerIpc()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => app.quit())
