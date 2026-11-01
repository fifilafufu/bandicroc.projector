export type CategoryView = 'list' | 'grid'

export interface Settings {
  mainFolder: string | null
  categoryView: CategoryView
}

export const DEFAULT_SETTINGS: Settings = {
  mainFolder: null,
  categoryView: 'list'
}

export type FolderCheck = 'ok' | 'missing' | 'not-a-folder'

export interface Category {
  name: string
  path: string
  /** PDF and PNG files in this folder and all folders inside it. */
  fileCount: number
}

export interface FileEntry {
  name: string
  path: string
  type: 'pdf' | 'png'
  size: number
  /** Last modified, ms since epoch. */
  modified: number
}

export interface FileSection {
  /** Folder path inside the category, e.g. "Week 2 / Extra". Empty for files directly in the category. */
  title: string
  files: FileEntry[]
}

/** Read-only URL the UI uses to show a PDF/PNG from the main folder. */
export const fileUrl = (path: string): string => `cm-file://local/${encodeURIComponent(path)}`
