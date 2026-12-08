import type { SnipCardInfo } from './snip'
import type { BackupFile, BackupPart } from './backup'
import type { PlanFile } from './plan'
import type { CalendarPatch } from './calendarPatch'
import type { Theme } from './theme'
import type { BlockPreset, CalendarBlocks, Category, ClassRecord, FileEntry, FileSection, FolderCheck, Goal, NotesOpened, OpenTab, Popout, ResetFolders, Settings } from './types'

export interface Api {
  /** Running from the project, not from the installer: test tools may show. */
  isDev(): Promise<boolean>
  getSettings(): Promise<Settings>
  updateSettings(patch: Partial<Settings>): Promise<Settings>
  /** Opens the Windows folder picker (by default to choose the main folder). Resolves to null if cancelled. */
  pickFolder(options?: { title: string; defaultPath?: string }): Promise<string | null>
  /**
   * Opens the Windows file picker for a PDF, PNG, JPG or Word file. Resolves to its path, to null if cancelled, or to
   * 'outside' when the file isn't in a main folder.
   */
  pickFile(options?: { title?: string; defaultPath?: string }): Promise<string | null | 'outside'>
  checkFolder(path: string): Promise<FolderCheck>
  /** Opens an http(s) link in the default browser. Resolves to false if it isn't one. */
  openLink(url: string): Promise<boolean>
  listCategories(mainFolder: string): Promise<Category[]>
  listCategoryFiles(categoryPath: string): Promise<FileSection[]>
  /** One level of a folder: its subfolders (with file counts at any depth) and the files right in it, with their notes. */
  listFolder(path: string): Promise<{ folders: Category[]; files: FileEntry[] }>
  /** Bytes of a file inside a main folder or the app folder's notes folders (read-only; anything else is refused). */
  readFile(path: string): Promise<Uint8Array>
  /**
   * Saves the marks of `original` (a file inside a main folder) in its main folder's folder in the app folder's My notes.
   * `fromBase`: they were made on the notes' base page, not on a clean original. The original is never written.
   */
  saveNotes(original: string, marks: unknown, fromBase: boolean): Promise<void>
  /** Saves `original` merged with its marks into Import-export notes, replacing an earlier export. Resolves to its path from the app folder on. */
  exportNoteCopy(original: string, bytes: Uint8Array): Promise<string>
  /** What the notes version of `original` opens with. */
  openNotes(original: string): Promise<NotesOpened>
  /** The filled-in copy of a Word worksheet in "My notes" (a full path), or null when there is none yet. */
  worksheetCopy(original: string): Promise<string | null>
  /** The app folder ("Bandicroc Projector"), holding My notes, Import-export notes and Import-export settings. */
  appFolder(): Promise<string>
  /** Picks a new place for the app folder and moves it there with everything in it. Null if cancelled; throws why a place can't be used. */
  chooseAppFolder(): Promise<string | null>
  /** Opens the app folder in Explorer. */
  openAppFolder(): Promise<void>
  /**
   * Saves a filled-in Word worksheet as "<my name> <file>" in "My notes", replacing the earlier copy. The original is
   * never written. Resolves to the copy's full path and its path from "My notes" on.
   */
  saveWorksheet(original: string, bytes: Uint8Array): Promise<{ path: string; shown: string }>
  /**
   * Saves a copy of my filled-in worksheet where I pick (Windows' Save dialog), to send it on. Never into a main
   * folder. Resolves to where it went, or null if cancelled.
   */
  exportWorksheet(original: string): Promise<string | null>
  /** Moves my filled-in copy of a worksheet to the Recycle Bin, so it starts blank again. The original stays. */
  deleteWorksheet(original: string): Promise<void>
  getBlocks(): Promise<CalendarBlocks>
  getClasses(): Promise<ClassRecord[]>
  getGoals(): Promise<Goal[]>
  /**
   * Changes the calendar by the records that changed (shared/calendarPatch.ts). The main process keeps the one copy,
   * saves it and sends the patch to every window; `from` names the sender, so it can skip its own.
   */
  changeCalendar(patch: CalendarPatch, from?: string | null): Promise<void>
  /** The calendar changed (in any window, this one too): the patch, and who sent it. */
  onCalendarChanged(listener: (patch: CalendarPatch, from: string | null) => void): () => void
  /** Saves the whole calendar as a file the user picks. Resolves to its name, or null if cancelled. */
  exportPlan(): Promise<string | null>
  /** Reads a plan file the user picks, changing nothing. Null if cancelled. */
  pickPlan(): Promise<PlanFile | 'unreadable' | null>
  /** Replaces the whole calendar. Resolves to the settings after it. */
  applyPlan(plan: PlanFile): Promise<Settings>
  /** Saves these presets as a file the user picks. Resolves to its name, or null if cancelled. */
  exportPresets(presets: BlockPreset[]): Promise<string | null>
  /** Reads a presets file the user picks, changing nothing. Null if cancelled. */
  pickPresets(): Promise<BlockPreset[] | 'unreadable' | null>
  /** Saves these goals as a file the user picks. Resolves to its name, or null if cancelled. */
  exportGoals(goals: Goal[]): Promise<string | null>
  /** Reads a goals file the user picks, changing nothing. Null if cancelled. */
  pickGoals(): Promise<Goal[] | 'unreadable' | null>
  /** Moves the ticked app folders to the Recycle Bin, deletes all app data and restarts the app as a new install. */
  hardReset(remove: ResetFolders): Promise<void>
  /** Keeps a report of a drag that would have lost a block (move-problem.json in the data folder, the last 10). */
  saveMoveReport(report: unknown): Promise<void>
  /** Saves everything the app keeps as one file the user picks. Resolves to its name, or null if cancelled. */
  exportBackup(): Promise<string | null>
  /** Reads an all-settings file the user picks, changing nothing. Null if cancelled. */
  pickBackup(): Promise<BackupFile | 'unreadable' | null>
  /** Brings in the ticked parts of the file and restarts the app. */
  applyBackup(file: BackupFile, parts: BackupPart[]): Promise<void>
  /** The user's own themes and edited built-ins (themes.json). */
  getThemes(): Promise<Theme[]>
  /** Tells the main process whether the zen view is open, for the theme that follows the zen scene. */
  setZenOpen(open: boolean): Promise<void>
  /** Replaces all saved themes; light/dark and the window background follow straight away. */
  saveThemes(themes: Theme[]): Promise<void>
  /** Saves the theme as a file the user picks. Resolves to its path, or null if cancelled. */
  exportTheme(theme: Theme): Promise<string | null>
  /** Reads a theme file the user picks; the theme isn't saved yet. Null if cancelled. */
  importTheme(): Promise<Theme | 'unreadable' | null>
  /** Start watching the main folders; `onFolderChanged` listeners fire when anything in one of them changes. */
  watchMainFolders(mainFolders: string[]): Promise<void>
  /** Returns a function that removes the listener. */
  onFolderChanged(listener: () => void): () => void
  /** Pulls a tab out into a window of its own, pinned on top, at a point on the screen (null: under the mouse). */
  popOut(tab: OpenTab, at: { x: number; y: number } | null): Promise<void>
  /** The files in windows of their own now. */
  popoutList(): Promise<{ path: string; notes: boolean }[]>
  /** In a pulled-out window: its file, place and pin. Null in the main window. */
  popoutInfo(): Promise<Popout | null>
  /** In a pulled-out window: how far down it is read, to open there again. */
  popoutPlace(at: number): Promise<void>
  /** Marks were saved in this window from the original: it opens on its notes next time. */
  popoutNotesSaved(): Promise<void>
  /** In a pulled-out window: on top of every other window, or not. */
  popoutPin(pinned: boolean): Promise<void>
  /** In a pulled-out window: back into the main window's tabs. */
  popoutDock(): Promise<void>
  onPopoutsChanged(listener: (list: { path: string; notes: boolean }[]) => void): () => void
  /** A pulled-out window went back into the tabs: open its file as a tab. */
  onDock(listener: (tab: OpenTab) => void): () => void
  /** Another window changed settings: what changed. */
  onSettingsChanged(listener: (patch: Partial<Settings>) => void): () => void
  /** Another window saved the themes: read them again. */
  onThemesChanged(listener: () => void): () => void
  /** In a file's own window: it was let go over the main window's tab row, so go back into the tabs (asking about unsaved work first). */
  onDockRequest(listener: () => void): () => void
  /** While a tab is dragged off the row: an outline of the window it will become follows the mouse, in the theme's colours. */
  ghostShow(look: { title: string; accent: string; text: string; panel: string }): Promise<void>
  ghostHide(): Promise<void>
  /** A file's own window is being moved with the mouse over the tab row (true) or not any more (false): show the drop area. */
  onDockHover(listener: (on: boolean) => void): () => void
  /** Brings forward the window this file is open in. False when it isn't in one. */
  popoutFocus(path: string, notes: boolean): Promise<boolean>
  /** Tells the main process whether a file tab is on screen, so Ctrl+W closes that tab instead of the window. */
  setTabShown(shown: boolean): Promise<void>
  /** Ctrl+W or Ctrl+F4 was pressed with a file tab on screen: close it. */
  onCloseTab(listener: () => void): () => void
  /** Shows a sample notification of one kind now, with the chime when "Play a sound" is on. */
  previewNotification(kind: 'block' | 'break'): Promise<void>
  /** A notification just went out with the app's own chime on: play it. */
  onChime(listener: () => void): () => void
  /** Full path of a file or folder dropped onto the window. */
  pathForDropped(file: File): string
  /** The snip the pop-up after a snip shows, or null. */
  snipCardInfo(): Promise<SnipCardInfo | null>
  /** A new snip for the pop-up that is already open. */
  onSnipCard(listener: () => void): () => void
  /** Starts dragging the snip's file out of the pop-up. */
  snipDrag(): void
  /** Renames the snip in its folder (the name without .png); the clipboard gets the new path. */
  snipRename(name: string): Promise<SnipCardInfo | null>
  /** Sign my work was switched in the pop-up: the snip on show gains or loses my name. */
  snipSign(on: boolean): Promise<SnipCardInfo | null>
  /** Shows the snip in Explorer. */
  snipReveal(): Promise<void>
  /** Closes the pop-up. */
  snipClose(): Promise<void>
  /** Where snips are saved now. */
  screenshotFolder(): Promise<string>
  /** Picks another folder for snips (never inside or around a main folder); null if cancelled. */
  chooseScreenshotFolder(): Promise<string | null>
  /** Back to Screenshots in the app folder. */
  defaultScreenshotFolder(): Promise<string>
  /** Opens the snips folder in Explorer. */
  openScreenshotFolder(): Promise<void>
  /** The answer sheets in "Answer sheets" in the app folder, newest first. */
  answerSheets(): Promise<FileEntry[]>
  /** The answer sheet at `path`, or null when it isn't one (or is gone). */
  answerSheetEntry(path: string): Promise<FileEntry | null>
  /** Saves a new answer sheet as "Answers.docx" (then "Answers 2.docx"…) in the Answer sheets folder. */
  newAnswerSheet(bytes: Uint8Array): Promise<FileEntry>
  /** Writes an answer sheet over itself; anything outside the Answer sheets folder is refused. */
  saveAnswerSheet(path: string, bytes: Uint8Array): Promise<void>
  /** Renames an answer sheet (the name without .docx). */
  renameAnswerSheet(path: string, name: string): Promise<FileEntry | null>
  /** Opens the Answer sheets folder in Explorer. */
  openAnswerSheetsFolder(): Promise<void>
  /** Saves a picture of one part of an answer sheet as a snip named after the sheet, copies it and shows the snip pop-up. Resolves to its file name. */
  saveAnswerPicture(sheet: string, png: Uint8Array): Promise<string>
}

declare global {
  interface Window {
    api: Api
  }
}
