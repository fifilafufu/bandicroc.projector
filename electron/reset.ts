import { app, session, shell } from 'electron'
import { promises as fs } from 'node:fs'
import type { ResetFolders } from '../shared/types'
import { appFolder } from './appFolder'
import { resetFoldersToRemove } from './notes'
import { calendarSettled, forgetCalendar } from './calendarStore'
import { dataDir, forgetOldDataDir, loadNotesIndex, loadSettings, stopSaving } from './store'

/**
 * Hard reset: the ticked app folders (My notes with any older "My notes" folders and the Answer sheets folder, Import-export notes, Import-export
 * settings) go to the Recycle Bin, then all app data is deleted and the app starts again as a new install. With all
 * three ticked, the emptied app folder goes too. The main folders and their files are never touched. If a folder
 * can't be moved (a file in it is open somewhere), it stops there and nothing else is deleted.
 */
export async function hardReset(remove: ResetFolders): Promise<void> {
  const settings = await loadSettings()
  const index = await loadNotesIndex()
  const folder = await appFolder()
  const folders = resetFoldersToRemove(folder, settings.mainFolders, index.map((e) => e.copyPath), index.map((e) => e.originalPath), remove)
  for (const f of folders) {
    const there = await fs.access(f).then(() => true, () => false)
    if (there) await shell.trashItem(f)
  }
  // Only when it is empty, so nothing else I put in it is lost.
  if (remove.notes && remove.notesIo && remove.settingsIo) await fs.rmdir(folder).catch(() => {})
  // Calendar changes still being saved finish first; after that nothing can write the old data back.
  await calendarSettled()
  await stopSaving()
  forgetCalendar()
  await forgetOldDataDir()
  await fs.rm(dataDir(), { recursive: true, force: true })
  await session.defaultSession.clearStorageData().catch(() => {})
  app.relaunch()
  app.exit(0)
}
