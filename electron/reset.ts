import { app, session, shell } from 'electron'
import { promises as fs } from 'node:fs'
import { appFolder } from './appFolder'
import { notesFoldersToRemove } from './notes'
import { dataDir, forgetOldDataDir, loadNotesIndex, loadSettings } from './store'

/**
 * Hard reset: the app folder's My notes and Import-export notes (and any older "My notes" folders) go to the Recycle Bin, then all app data is deleted and the app
 * starts again as a new install. The main folder and its files are never touched. If a folder can't be moved (a file in
 * it is open somewhere), it stops there and nothing else is deleted.
 */
export async function hardReset(): Promise<void> {
  const settings = await loadSettings()
  const index = await loadNotesIndex()
  const folders = notesFoldersToRemove(await appFolder(), settings.mainFolders, index.map((e) => e.copyPath), index.map((e) => e.originalPath))
  for (const folder of folders) {
    const there = await fs.access(folder).then(() => true, () => false)
    if (there) await shell.trashItem(folder)
  }
  await forgetOldDataDir()
  await fs.rm(dataDir(), { recursive: true, force: true })
  await session.defaultSession.clearStorageData().catch(() => {})
  app.relaunch()
  app.exit(0)
}
