import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { Api } from '../shared/api'
import type { CalendarPatch } from '../shared/calendarPatch'
import type { OpenTab, Settings } from '../shared/types'

// The only bridge between the UI and the system. Grows one function at a time as steps need them.
const api: Api = {
  isDev: () => ipcRenderer.invoke('app:is-dev'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  pickFolder: (options) => ipcRenderer.invoke('folder:pick', options),
  pickFile: (options) => ipcRenderer.invoke('file:pick', options),
  checkFolder: (path) => ipcRenderer.invoke('folder:check', path),
  openLink: (url) => ipcRenderer.invoke('link:open', url),
  listCategories: (mainFolder) => ipcRenderer.invoke('folder:categories', mainFolder),
  listCategoryFiles: (categoryPath) => ipcRenderer.invoke('folder:files', categoryPath),
  listFolder: (path) => ipcRenderer.invoke('folder:level', path),
  readFile: (path) => ipcRenderer.invoke('file:read', path),
  saveNotes: (original, marks, fromBase) => ipcRenderer.invoke('notes:save', original, marks, fromBase),
  exportNoteCopy: (original, bytes) => ipcRenderer.invoke('notes:export', original, bytes),
  openNotes: (original) => ipcRenderer.invoke('notes:open', original),
  worksheetCopy: (original) => ipcRenderer.invoke('worksheet:copy', original),
  appFolder: () => ipcRenderer.invoke('appFolder:get'),
  chooseAppFolder: () => ipcRenderer.invoke('appFolder:choose'),
  openAppFolder: () => ipcRenderer.invoke('appFolder:open'),
  saveWorksheet: (original, bytes) => ipcRenderer.invoke('worksheet:save', original, bytes),
  exportWorksheet: (original) => ipcRenderer.invoke('worksheet:export', original),
  deleteWorksheet: (original) => ipcRenderer.invoke('worksheet:delete', original),
  getBlocks: () => ipcRenderer.invoke('blocks:get'),
  getClasses: () => ipcRenderer.invoke('classes:get'),
  getGoals: () => ipcRenderer.invoke('goals:get'),
  changeCalendar: (patch, from) => ipcRenderer.invoke('calendar:change', patch, from),
  onCalendarChanged: (listener) => {
    const handler = (_e: unknown, patch: CalendarPatch, from: string | null) => listener(patch, from)
    ipcRenderer.on('calendar:changed', handler)
    return () => ipcRenderer.removeListener('calendar:changed', handler)
  },
  exportPlan: () => ipcRenderer.invoke('plan:export'),
  pickPlan: () => ipcRenderer.invoke('plan:pick'),
  applyPlan: (plan) => ipcRenderer.invoke('plan:apply', plan),
  exportPresets: (presets) => ipcRenderer.invoke('presets:export', presets),
  pickPresets: () => ipcRenderer.invoke('presets:pick'),
  exportGoals: (goals) => ipcRenderer.invoke('goals:export', goals),
  pickGoals: () => ipcRenderer.invoke('goals:pick'),
  hardReset: (remove) => ipcRenderer.invoke('app:reset', remove),
  saveMoveReport: (report) => ipcRenderer.invoke('debug:move-report', report),
  exportBackup: () => ipcRenderer.invoke('backup:export'),
  pickBackup: () => ipcRenderer.invoke('backup:pick'),
  applyBackup: (file, parts) => ipcRenderer.invoke('backup:apply', file, parts),
  getThemes: () => ipcRenderer.invoke('themes:get'),
  setZenOpen: (open) => ipcRenderer.invoke('theme:zen-open', open),
  saveThemes: (themes) => ipcRenderer.invoke('themes:save', themes),
  exportTheme: (theme) => ipcRenderer.invoke('themes:export', theme),
  importTheme: () => ipcRenderer.invoke('themes:import'),
  watchMainFolders: (mainFolders) => ipcRenderer.invoke('folder:watch', mainFolders),
  onFolderChanged: (listener) => {
    const handler = () => listener()
    ipcRenderer.on('folder:changed', handler)
    return () => ipcRenderer.removeListener('folder:changed', handler)
  },
  popOut: (tab, at) => ipcRenderer.invoke('popout:open', tab, at),
  popoutList: () => ipcRenderer.invoke('popout:list'),
  popoutInfo: () => ipcRenderer.invoke('popout:info'),
  popoutPlace: (at) => ipcRenderer.invoke('popout:place', at),
  popoutNotesSaved: () => ipcRenderer.invoke('popout:notesSaved'),
  popoutPin: (pinned) => ipcRenderer.invoke('popout:pin', pinned),
  popoutDock: () => ipcRenderer.invoke('popout:dock'),
  onPopoutsChanged: (listener) => {
    const handler = (_e: unknown, list: { path: string; notes: boolean }[]) => listener(list)
    ipcRenderer.on('popouts:changed', handler)
    return () => ipcRenderer.removeListener('popouts:changed', handler)
  },
  onDock: (listener) => {
    const handler = (_e: unknown, tab: OpenTab) => listener(tab)
    ipcRenderer.on('tab:dock', handler)
    return () => ipcRenderer.removeListener('tab:dock', handler)
  },
  onSettingsChanged: (listener) => {
    const handler = (_e: unknown, patch: Partial<Settings>) => listener(patch)
    ipcRenderer.on('settings:changed', handler)
    return () => ipcRenderer.removeListener('settings:changed', handler)
  },
  onThemesChanged: (listener) => {
    const handler = () => listener()
    ipcRenderer.on('themes:changed', handler)
    return () => ipcRenderer.removeListener('themes:changed', handler)
  },
  onDockRequest: (listener) => {
    const handler = () => listener()
    ipcRenderer.on('popout:dock-request', handler)
    return () => ipcRenderer.removeListener('popout:dock-request', handler)
  },
  ghostShow: (look) => ipcRenderer.invoke('ghost:show', look),
  ghostHide: () => ipcRenderer.invoke('ghost:hide'),
  onDockHover: (listener) => {
    const handler = (_e: unknown, on: boolean) => listener(on === true)
    ipcRenderer.on('dock:hover', handler)
    return () => ipcRenderer.removeListener('dock:hover', handler)
  },
  popoutFocus: (path, notes) => ipcRenderer.invoke('popout:focus', path, notes),
  setTabShown: (shown) => ipcRenderer.invoke('tab:shown', shown),
  onCloseTab: (listener) => {
    const handler = () => listener()
    ipcRenderer.on('tab:close', handler)
    return () => ipcRenderer.removeListener('tab:close', handler)
  },
  previewNotification: (kind) => ipcRenderer.invoke('reminder:preview', kind),
  onChime: (listener) => {
    const handler = () => listener()
    ipcRenderer.on('reminder:chime', handler)
    return () => ipcRenderer.removeListener('reminder:chime', handler)
  },
  pathForDropped: (file) => webUtils.getPathForFile(file),
  snipCardInfo: () => ipcRenderer.invoke('snip:card-info'),
  onSnipCard: (listener) => {
    const handler = () => listener()
    ipcRenderer.on('snip:card', handler)
    return () => ipcRenderer.removeListener('snip:card', handler)
  },
  snipDrag: () => ipcRenderer.send('snip:drag'),
  snipRename: (name) => ipcRenderer.invoke('snip:rename', name),
  snipSign: (on) => ipcRenderer.invoke('snip:sign', on),
  snipReveal: () => ipcRenderer.invoke('snip:reveal'),
  snipClose: () => ipcRenderer.invoke('snip:close'),
  screenshotFolder: () => ipcRenderer.invoke('screenshots:get'),
  chooseScreenshotFolder: () => ipcRenderer.invoke('screenshots:choose'),
  defaultScreenshotFolder: () => ipcRenderer.invoke('screenshots:default'),
  openScreenshotFolder: () => ipcRenderer.invoke('screenshots:open'),
  answerSheets: () => ipcRenderer.invoke('answers:list'),
  answerSheetEntry: (path) => ipcRenderer.invoke('answers:entry', path),
  newAnswerSheet: (bytes) => ipcRenderer.invoke('answers:new', bytes),
  saveAnswerSheet: (path, bytes) => ipcRenderer.invoke('answers:save', path, bytes),
  renameAnswerSheet: (path, name) => ipcRenderer.invoke('answers:rename', path, name),
  openAnswerSheetsFolder: () => ipcRenderer.invoke('answers:open-folder'),
  saveAnswerPicture: (sheet, bytes) => ipcRenderer.invoke('snip:save-picture', sheet, bytes)
}

contextBridge.exposeInMainWorld('api', api)
