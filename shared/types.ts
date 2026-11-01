export interface Settings {
  mainFolder: string | null
}

export const DEFAULT_SETTINGS: Settings = {
  mainFolder: null
}

export type FolderCheck = 'ok' | 'missing' | 'not-a-folder'

export interface Category {
  name: string
  path: string
  /** PDF and PNG files in this folder and all folders inside it. */
  fileCount: number
}
