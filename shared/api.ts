import type { Category, FileSection, FolderCheck, Settings } from './types'

export interface Api {
  getSettings(): Promise<Settings>
  updateSettings(patch: Partial<Settings>): Promise<Settings>
  /** Opens the Windows folder picker. Resolves to null if cancelled. */
  pickFolder(): Promise<string | null>
  checkFolder(path: string): Promise<FolderCheck>
  listCategories(mainFolder: string): Promise<Category[]>
  listCategoryFiles(categoryPath: string): Promise<FileSection[]>
  /** Full path of a file or folder dropped onto the window. */
  pathForDropped(file: File): string
}

declare global {
  interface Window {
    api: Api
  }
}
