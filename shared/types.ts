import type { TimeFormat, WeekStart } from './clock'
import type { WindowState } from './windowState'
import type { TourId } from './tours'
import type { ThemeMode } from './theme'
import type { WeekShiftHides, ZenShiftHides } from './focus'
import type { PartWord } from './answerSheet'

export type CategoryView = 'list' | 'grid'
/** How the files of a folder are ordered, as in Explorer. */
export const FILE_SORTS = ['name', 'added', 'modified', 'type', 'size'] as const
export type FileSortBy = (typeof FILE_SORTS)[number]
export interface FileSort {
  by: FileSortBy
  /** Z to A, newest or biggest first. */
  desc: boolean
}
export type CalendarView = 'week' | 'zen' | 'year' | 'month'
/** What fills the zen view: the forest lake, the mountain ridges or the koi pond seen from above. */
export type ZenScene = 'forest' | 'mountain' | 'koi'
export const ZEN_SCENES: ZenScene[] = ['forest', 'mountain', 'koi']
/** How the scenes look after dark: crisp (cool, deep blue) or balmy (warm and lively: violet dusk, turquoise water). */
export type ZenNights = 'crisp' | 'balmy'
export const ZEN_NIGHTS: ZenNights[] = ['crisp', 'balmy']
/** Zen 1 shows the whole day, Zen 2 the two hours on each side of now. */
export type ZenZoom = 'day' | 'now'

/** The kinds of files saved in Import-export settings, each in a folder of its own. */
export type ExportKind = 'plan' | 'presets' | 'goals' | 'themes' | 'backup'
export const EXPORT_KINDS: ExportKind[] = ['plan', 'presets', 'goals', 'themes', 'backup']

/** Which app folders Reset everything moves to the Recycle Bin. */
export interface ResetFolders {
  notes: boolean
  notesIo: boolean
  settingsIo: boolean
}

/** A file open in a viewer tab, to reopen it there next time. */
export interface OpenTab {
  path: string
  /** Its notes version was open. */
  notes: boolean
  /** Where Back goes from it. */
  from: 'home' | 'calendar' | 'folder'
  /** The day's block it was opened from, which Done ticks. */
  classOf?: { blockId: string; date: string }
  /** How far down it was, 0 (top) to 1 (bottom). */
  at: number
}

/** The screen the app was on when no file tab was (`empty`: the back window left empty once every file was pulled out into its own window). */
export type SavedScreen = { name: 'home' } | { name: 'calendar' } | { name: 'empty' } | { name: 'category'; path: string; folder?: string }

/** How far an image is turned clockwise on screen, in degrees. The file itself is never changed. */
export type Rotation = 0 | 90 | 180 | 270
export const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270]

/** A file pulled out of the tabs into a window of its own; `pinned` keeps it on top of every other window. */
export interface Popout extends OpenTab {
  id: string
  pinned: boolean
  bounds?: { x: number; y: number; width: number; height: number }
}

export type NotesBarPlace = 'bottom' | 'left'
export const NOTES_BAR_PLACES: NotesBarPlace[] = ['bottom', 'left']

export interface Settings {
  /** The folders whose subfolders show on Home, in order. Empty until the first is picked. */
  mainFolders: string[]
  /** Names shown in the app instead of a category folder's real name, by the folder's path. */
  folderNames: Record<string, string>
  /** The heading a main folder's card shows on Home, by the main folder's path. Missing: the folder's own name. */
  mainFolderNames: Record<string, string>
  /** Category folders whose names show as dots, by path. */
  hiddenNames: string[]
  categoryView: CategoryView
  /** The order of the files on the Category screen. */
  fileSort: FileSort
  /** Page thumbnails sidebar in the PDF viewer is shown. */
  pdfSidebar: boolean
  /** One page at a time in the PDF viewer: each page fills the window, the arrows and wheel go a whole page. */
  pdfOnePage: boolean
  /** Where the notes-mode toolbar sits: along the bottom, above the viewer toolbar, or upright on the left. */
  notesBar: NotesBarPlace
  /** The word a new answer sheet's headings start with ("Question 1" or "Zadanie 1"); the last one picked on a sheet. */
  answerWord: PartWord
  /** Fill in: a worksheet's answer boxes grow with each new line; off, a new line uses the empty lines below instead. */
  fillGrows: boolean
  /** Dev mode: the Test time and Test date panel. Typed in Settings: DEV.NOW turns it on, DEV.GONE off. */
  devMode: boolean
  /** Theme follows the document: in the viewer, the app wears colours taken from the open file. */
  docTheme: boolean
  /** Block text in the panel colour of the theme on screen, on every block; off, every block has a dark tint of its own colour (a light one where dark can't be read). */
  blockTextPanel: boolean
  /** Aero glass on every theme: the gloss finish (shared/finish.ts) on whichever theme is picked. */
  aeroGloss: boolean
  /** On the Aero look, zen draws its smooth glossy scenes; off, the pixel-art scenes. */
  aeroZen: boolean
  /** The files open in viewer tabs, so the app reopens them at the same place; `active` is the tab on screen (null: another screen was). A tab goes once it is closed or marked Done. */
  openTabs: { tabs: OpenTab[]; active: number | null }
  /** The screen the app was on when no tab was, to open there again. */
  lastScreen: SavedScreen
  /** Files pulled out into windows of their own; they open again with the app. */
  popouts: Popout[]
  /** Images turned on screen, by path in lower case (only turned ones). */
  imageRotation: Record<string, Rotation>
  /** Files marked done (Done at their end, or by hand in their folder), by path in lower case: the day (YYYY-MM-DD). */
  doneFiles: Record<string, string>
  /** First and last hour the weekly calendar shows. */
  calendarStart: number
  calendarEnd: number
  /** The date the calendar starts on: before it, it's blank. Null shows everything. */
  calendarBeginsOn: string | null
  /** Weekdays that aren't counted by "every few days", 0 is Monday. */
  daysOff: number[]
  /** The name of the palette that colours the calendar. */
  blockPalette: string
  /** A Windows notification before a class, while the app is open. */
  notifications: boolean
  /** A Windows notification when a break inside a block starts and ends, while the app is open. Its own switch. */
  breakNotifications: boolean
  /** The app's own chime with each notification, heard even when Windows keeps its notices quiet (Focus assist in a full-screen game). */
  notificationSound: boolean
  /** Interface size: 1 is 100%. */
  uiScale: number
  /** Light or dark for Classic: following Windows, or always one. Other themes have their own. */
  themeMode: ThemeMode
  /** The chosen theme: 'classic', a built-in id or one of the user's own (themes.json). */
  themeId: string
  /** How the Calendar opens: the whole week, or one day in zen view. */
  calendarView: CalendarView
  zenScene: ZenScene
  zenZoom: ZenZoom
  zenNights: ZenNights
  /** The scene mirrored left to right (not the koi pond, which is seen from above). */
  zenFlip: boolean
  /** What the second Shift press hides in the zen view (shared/focus.ts), set by right-clicking the clock card or the day panel. */
  zenShiftHides: ZenShiftHides
  /** What the second Shift press hides in the Week view (shared/focus.ts), set by right-clicking the week's head. */
  weekShiftHides: WeekShiftHides
  /** While the zen view is open, the app wears the theme of its scene (Koi, Forest, Mountains); elsewhere the chosen theme. */
  zenTheme: boolean
  /** Seconds of breathing in, holding, breathing out and holding. */
  breath: number[]
  /** Degrees north (negative is south): when the sun rises and sets, for the zen scenes and day themes. */
  latitude: number
  /** The key of each action that has one, such as { undo: 'Ctrl+Z' }. Actions not in it have their default (shared/shortcuts.ts). */
  shortcuts: Record<string, string>
  /** The first-use tours already shown (shared/tours.ts). */
  toursSeen: TourId[]
  /** False turns every tour off: no screen shows one, whatever was seen. */
  toursOn: boolean
  /** My name, for Sign my work. */
  ownerName: string
  /** Sign my work: my name in the file names of Word copies and snips, and on Word copies, answer sheets, exported PDFs and answer pictures. Off: nowhere. */
  signWork: boolean
  /** The Week view leaves out the days off. */
  hideDaysOff: boolean
  /** Times shown as 13:00 or 1:00 PM (shared/clock.ts). */
  timeFormat: TimeFormat
  /** The IANA time zone the calendar lives on, such as "America/New_York"; null is the PC's own. */
  timeZone: string | null
  /** The day the week starts on in the Week view, month pickers and Time per block. Stored weekdays always count from Monday. */
  weekStart: WeekStart
  /** Per kind of file, the folder one was last saved to; missing until then (its own folder in Import-export settings). */
  exportFolders: Partial<Record<ExportKind, string>>
  /** Where the last filled-in worksheet was sent on; null until then (Import-export notes in the app folder). */
  notesExportFolder: string | null
  /** The app folder ("Bandicroc Projector") where I chose it; null for DocumentsBandicroc Projector. */
  appFolder: string | null
  /** Where snips are saved; null for Screenshots in the app folder. Never inside or around a main folder. */
  screenshotFolder: string | null
  /** Each main folder's own folder name in My notes and Import-export notes, given once and kept. */
  notesNames: Record<string, string>
  /** Where the window was last time, so it opens there again; null until it's first moved or closed. */
  windowState: WindowState | null
}

/** The interface sizes to choose from. */
export const UI_SCALES = [0.8, 0.9, 1, 1.1, 1.25, 1.5]

/** A size the window can use, whatever is in the settings file. */
export function clampUiScale(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1
  return Math.min(Math.max(value, UI_SCALES[0]), UI_SCALES[UI_SCALES.length - 1])
}

export const DEFAULT_SETTINGS: Settings = {
  mainFolders: [],
  folderNames: {},
  mainFolderNames: {},
  hiddenNames: [],
  categoryView: 'list',
  fileSort: { by: 'name', desc: false },
  pdfSidebar: true,
  pdfOnePage: false,
  notesBar: 'bottom',
  answerWord: 'Question',
  fillGrows: false,
  devMode: false,
  docTheme: false,
  blockTextPanel: false,
  aeroGloss: false,
  aeroZen: true,
  openTabs: { tabs: [], active: null },
  lastScreen: { name: 'home' },
  popouts: [],
  imageRotation: {},
  doneFiles: {},
  calendarStart: 10,
  calendarEnd: 22,
  calendarBeginsOn: null,
  daysOff: [5, 6],
  blockPalette: 'Classic',
  notifications: true,
  breakNotifications: true,
  notificationSound: true,
  uiScale: 1,
  themeMode: 'system',
  themeId: 'classic',
  calendarView: 'week',
  zenScene: 'forest',
  zenZoom: 'day',
  zenNights: 'crisp',
  zenFlip: false,
  zenShiftHides: 'both',
  weekShiftHides: 'both',
  zenTheme: false,
  breath: [4, 4, 4, 4],
  latitude: 50,
  shortcuts: {},
  toursSeen: [],
  toursOn: true,
  ownerName: '',
  signWork: false,
  hideDaysOff: false,
  timeFormat: '24h',
  timeZone: null,
  weekStart: 'monday',
  exportFolders: {},
  notesExportFolder: null,
  appFolder: null,
  screenshotFolder: null,
  notesNames: {},
  windowState: null
}

/** How a block looks. */
interface BlockLook {
  title: string
  /** Can be empty. */
  emoji: string
  color: string
}

/** Something to work towards, such as finals. */
export interface Goal {
  id: string
  title: string
  /** Local date: 2026-11-04. */
  date: string
  highPriority: boolean
  /** When it happens, in minutes from midnight. Only with these does it show on the calendar. */
  start?: number
  end?: number
  /** A file from the main folders that goes with it, such as a homework worksheet (a full path). */
  file?: string
}

/** Where a schedule ends. With `untilGoal`, `until` is that goal's date and changes with it. */
interface ScheduleEnd {
  until?: string
  untilGoal?: string
  /** When that goal starts, in minutes from midnight: on its date, only a class over by then still happens. */
  untilStart?: number
}

/** More time than usual after one class of an "every few weeks" schedule. */
export interface LongGap {
  /** The date of the class before the gap. */
  after: string
  /** How many weeks on top of the usual gap. */
  weeks: number
}

/** When a block's classes are: on chosen weekdays, every so many working days, every so many weeks, or on picked dates. Dates are inclusive. */
export type BlockSchedule = (
  | { kind: 'weekdays'; weekdays: number[]; from?: string }
  | { kind: 'every'; days: number; from: string }
  | { kind: 'weeks'; weeks: number; from: string; gaps?: LongGap[] }
  /** Picked dates with no pattern, sorted; the last one is where it ends. */
  | { kind: 'dates'; dates: string[]; from?: string }
) & ScheduleEnd

/** A block of time on the weekly calendar. Repeats every week on `weekday`, unless it has a schedule or a date. */
export interface TimeBlock extends BlockLook {
  id: string
  /** 0 is Monday. */
  weekday: number
  /** A one-time occasion: it shows on this date only (2026-11-04). */
  date?: string
  schedule?: BlockSchedule
  /** The original block's id, on the parts a block was split into by moving it from a date on. */
  series?: string
  /** Minutes from midnight. */
  start: number
  end: number
  /** Its classes have a circle for started and done. Not set on older blocks, which follow their preset. */
  countsAsLesson?: boolean
  /** Inside a longer block it shows as a break of that block, with its own name and emoji. Not set: as its preset. */
  asBreak?: boolean
  /**
   * With `asBreak`, inside a longer block it is only a guide to what goes on then: its time stays part of that block,
   * and it counts no time of its own.
   */
  guide?: boolean
  /** Free text about the block, such as the room or the teacher. */
  note?: string
  /** A web link on every class from its date on ("Every block" in the block dialog); a class's own link wins. */
  link?: BlockLink
  /** A topic on every class from its date on ("Every block from now on" under the topic); a class's own topic or files win. */
  topic?: BlockTopic
  /** A folder pinned to the block, from the main folder on ("Geography\Unit 2"): its files go on the classes one by one. */
  folder?: string
  /** The date of the class that got the folder's first files. */
  folderStart?: string
  /** How many of the folder's files go on each class; 1 when not set. */
  perClass?: number
  /** Files of the pinned folder that never go on a class. */
  leftOut?: string[]
  /** Blocks set up together as several times a day (Meal 1, Meal 2…) share this id; they share their schedule and look. */
  group?: string
  /** The name shown for this one of the group, such as "Meal 2" or "Breakfast". The title stays the preset's name. */
  part?: string
  /** Breaks inside the block, such as lunch in a work day. They move and resize with it. */
  breaks?: BlockBreak[]
  /** Every block of this name shares its note, "Every block" link and pinned folder (one run of files across them all). */
  byName?: boolean
  /** Where it sits among blocks at the same time: lower is further left. 0 when not set. */
  order?: number
}

/** A break inside a block: its name, when it starts in minutes after the block starts, and how long it is. */
export interface BlockBreak {
  title: string
  start: number
  minutes: number
}

/** Where one class went. */
export interface MovedClass {
  date: string
  start: number
  end: number
}

/** A web link on a class: the button text (the address when empty) and an http(s) address. */
export interface ClassLink {
  label: string
  url: string
}

/** A link shown on every class of a block from `from` (a date) on, forever, unless a class has a link of its own. */
export interface BlockLink extends ClassLink {
  from: string
}

export interface BlockTopic {
  /** Shown on every class; empty when only some weekdays have a topic. */
  text: string
  from: string
  /** "Different on some weekdays": a weekday (0 for Monday, as a key) whose classes show this topic instead of `text`. */
  byDay?: Record<string, string>
}

/** What's set on one class of a block. `date` is the date the schedule gave it. */
export interface ClassRecord {
  blockId: string
  date: string
  cancelled?: boolean
  /** Deleted on its own ("Only this block"): not shown at all. Also cancelled, so everything that skips cancelled ones skips it. */
  removed?: boolean
  movedTo?: MovedClass
  /** What this class is about, such as Mini test 1. */
  topic?: string
  /** A web link for this class, such as its Zoom meeting. Opens only when its button is clicked. */
  link?: ClassLink
  /** The files of the block's pinned folder that go with this class, from the main folder on. */
  files?: string[]
  /** ISO date and time it was started and marked done. */
  startedAt?: string
  doneAt?: string
}

/** A ready block, placed with one click. */
export interface BlockPreset extends BlockLook {
  id: string
  minutes: number
  /** Whether blocks placed from it count as lessons. They do, unless this is false. */
  countsAsLesson?: boolean
  /** Blocks placed from it show as a break inside a longer block. */
  asBreak?: boolean
}

export interface CalendarBlocks {
  blocks: TimeBlock[]
  presets: BlockPreset[]
  /** A starter set was picked, or the presets came from before starter sets. Until then the Calendar asks "I'm a…". */
  presetsReady?: boolean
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
  /** 'image' is a PNG or JPG, 'word' a .docx. */
  type: 'pdf' | 'image' | 'word'
  size: number
  /** Last modified, ms since epoch. */
  modified: number
  /** When the file came into its folder (created there: a copy or download is new), ms since epoch. */
  added: number
  /** The annotated copy of this file in "My notes", if there is one. */
  notes?: NotesEntry
  /** An answer sheet the app made, in "Answer sheets" in the app folder (typed in, not filled in as a copy). */
  answerSheet?: boolean
}

export interface NotesOpened {
  /** The editable marks, per page. */
  marks: unknown
  /** The page they go on, if not the original: an older copy with marks baked in. */
  base: string | null
}

export interface NotesEntry {
  /** Where the exported copy is, or goes. For a Word file: its filled-in copy. */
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
