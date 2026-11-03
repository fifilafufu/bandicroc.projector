import type { Category, FileSection, FolderCheck, Settings } from './types'

export interface Api {
  getSettings(): Promise<Settings>
  updateSettings(patch: Partial<Settings>): Promise<Settings>
  /** Opens the Windows folder picker. Resolves to null if cancelled. */
  pickFolder(): Promise<string | null>
  checkFolder(path: string): Promise<FolderCheck>
  listCategories(mainFolder: string): Promise<Category[]>
  listCategoryFiles(categoryPath: string): Promise<FileSection[]>
  /** Bytes of a PDF/PNG/JPG inside the main folder (read-only; anything else is refused). */
  readFile(path: string): Promise<Uint8Array>
  /**
   * Saves the annotated copy of `original` (a file inside the main folder) into the "My notes" folder next to the main
   * folder, replacing an earlier copy. The original is never written. Resolves to the copy's path from "My notes" on.
   */
  saveNoteCopy(original: string, bytes: Uint8Array): Promise<string>
  /** Start watching the main folder; `onFolderChanged` listeners fire when anything in it changes. */
  watchMainFolder(mainFolder: string): Promise<void>
  /** Returns a function that removes the listener. */
  onFolderChanged(listener: () => void): () => void
  /** Full path of a file or folder dropped onto the window. */
  pathForDropped(file: File): string
}

declare global {
  interface Window {
    api: Api
  }
}
