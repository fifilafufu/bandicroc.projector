export type CategoryView = 'list' | 'grid'

export interface Settings {
  mainFolder: string | null
  categoryView: CategoryView
  /** Page thumbnails sidebar in the PDF viewer is shown. */
  pdfSidebar: boolean
  /** First and last hour the weekly calendar shows. */
  calendarStart: number
  calendarEnd: number
}

export const DEFAULT_SETTINGS: Settings = {
  mainFolder: null,
  categoryView: 'list',
  pdfSidebar: true,
  calendarStart: 10,
  calendarEnd: 22
}

/** One lesson of the study plan. */
export interface Lesson {
  id: string
  title: string
  /** Local date: 2026-11-04. */
  date: string
  done: boolean
  /** ISO date and time it was marked done. */
  doneAt: string | null
}

export type FolderCheck = 'ok' | 'missing' | 'not-a-folder'

export interface Category {
  name: string
  path: string
  /** PDF, PNG and JPG files in this folder and all folders inside it. */
  fileCount: number
}

export interface FileEntry {
  name: string
  path: string
  /** 'image' is a PNG or JPG. */
  type: 'pdf' | 'image'
  size: number
  /** Last modified, ms since epoch. */
  modified: number
  /** The annotated copy of this file in "My notes", if there is one. */
  notes?: NotesEntry
}

export interface NotesOpened {
  /** The editable marks, per page. */
  marks: unknown
  /** The page they go on, if not the original: an older copy with marks baked in. */
  base: string | null
}

export interface NotesEntry {
  /** Where the exported copy is, or goes. */
  path: string
  /** Whether an exported copy is there. */
  exported: boolean
  /** Space the notes take on disk. */
  size: number
  /** Last saved, ms since epoch. */
  modified: number
}

export interface FileSection {
  /** Folder path inside the category, e.g. "Week 2 / Extra". Empty for files directly in the category. */
  title: string
  files: FileEntry[]
}

/** Read-only URL the UI uses to show a PDF/PNG/JPG from the main folder. */
export const fileUrl = (path: string): string => `cm-file://local/${encodeURIComponent(path)}`
