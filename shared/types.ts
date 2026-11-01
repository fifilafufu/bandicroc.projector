export interface Settings {
  mainFolder: string | null
}

export const DEFAULT_SETTINGS: Settings = {
  mainFolder: null
}

export type FolderCheck = 'ok' | 'missing' | 'not-a-folder'
