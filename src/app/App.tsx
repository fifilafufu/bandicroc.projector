import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { classKey, diffList } from '../../shared/calendarPatch'
import { TOUR_IDS, type TourId } from '../../shared/tours'
import { applyClock, clockNow } from '../../shared/clock'
import { applyInkPanel, applyThemePalette } from '../../shared/colors'
import { TourContext } from '../tour/Tour'
import type { Category, ClassRecord, FileEntry, OpenTab, SavedScreen, Settings } from '../../shared/types'
import { turned } from '../viewer/rotation'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import { CalendarButton } from '../components/CalendarButton'
import { DaysLeftPill } from '../components/DaysLeftPill'
import { TopBar } from '../components/TopBar'
import { TabStrip } from '../components/TabStrip'
import { PaneContext } from './pane'
import { AppearanceDialog } from '../dialogs/AppearanceDialog'
import { SaveDocThemeDialog } from '../dialogs/SaveDocThemeDialog'
import { SettingsDialog } from '../dialogs/SettingsDialog'
import { cleanThemeMode, nightSide, savedTheme, shownPanel, shownThemeId, themeCss, themeFor, type Theme } from '../../shared/theme'
import { documentTheme, savedDocTheme, type DocColors } from '../../shared/docTheme'
import { classOfFile, markClassDone, tickRef, unmarkClassDone, type ClassRef } from '../../shared/fileDone'
import { UndoToast, UNDO_TOAST_MS, useToast } from '../components/Toast'
import { dayKey, dayLabel } from '../../shared/lessons'
import { CalendarFiles } from '../calendar/files'
import { categoryOf, isInsidePath, isMainFolder } from '../../shared/folders'
import { CalendarScreen } from '../screens/CalendarScreen'
import { CategoryScreen } from '../screens/CategoryScreen'
import { FirstRun } from '../screens/FirstRun'
import { categoryLabel, Home } from '../screens/Home'
import { Viewer } from '../screens/Viewer'
import { cleanShortcuts } from '../../shared/shortcuts'
import { cleanLatitude } from '../../shared/sun'
import { setDevMode, useDayMinute, tickStamp } from './dayClock'
import { playChime } from './chime'
import { pressed, setShortcutMap } from './shortcuts'
import { dialogOpen, isTyping, useShiftTap, useWindowKeys } from './keys'
import { focusHides, nextFocus } from '../../shared/focus'
import { useWindowsDark } from './useWindowsDark'
import { CopyMenu } from './CopyMenu'

/** Where Back goes from a file: Home, the Calendar (opened from a block) or its folder. */
type From = 'home' | 'calendar' | 'folder'

/**
 * A file open in a viewer tab. `folder`: a folder inside the category, when the file is deeper than the category itself.
 * `startAt`: where it opens (reopened after the app was closed on it).
 */
interface Tab {
  id: string
  category: Category
  folder?: string
  file: FileEntry
  notes: boolean
  from: From
  fill?: boolean
  classOf?: ClassRef
  startAt?: number
  /** Marks were saved from this tab of the original: it reopens (and pops out) on its notes. */
  notesSaved?: boolean
}

/** `folder`: a folder inside the category, when the screen is deeper than the category itself. The viewer shows one tab. */
type Screen =
  | { name: 'home' }
  | { name: 'calendar' }
  | { name: 'category'; category: Category; folder?: string }
  | { name: 'viewer'; tab: string }
  // Every file was pulled out into a window of its own: nothing here until Home or a window comes back into the tabs.
  | { name: 'empty' }

/** The screen Back goes to from a tab. */
const originOf = (tab: Tab): Screen => (tab.from === 'home' ? { name: 'home' } : tab.from === 'calendar' ? { name: 'calendar' } : { name: 'category', category: tab.category, folder: tab.folder })

/** What each tab hands its viewer, made once per tab so they keep the same identity. */
interface TabHooks {
  guard: React.RefObject<LeaveGuard | null>
  onColors: (colors: DocColors | null) => void
  onPosition: (at: number) => void
}

/** One tab's viewer: always kept, so its place, zoom and unsaved work stay while another tab is on screen. */
function TabPane({ active, onReveal, children }: { active: boolean; onReveal: () => void; children: React.ReactNode }) {
  const reveal = useRef(onReveal)
  reveal.current = onReveal
  const pane = useMemo(() => ({ active, reveal: () => reveal.current() }), [active])
  return (
    <PaneContext.Provider value={pane}>
      <div className={`tab-pane${active ? '' : ' tab-pane-hidden'}`} inert={!active}>
        {children}
      </div>
    </PaneContext.Provider>
  )
}

/** The folder `path` is in. */
const parentOf = (path: string): string => path.replace(/[\\/][^\\/]*$/, '')


export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // 12/24-hour, time zone and first day of the week (Settings → Calendar), set before anything below renders.
  if (settings) applyClock(settings)
  // Lets the CSS widen the hour column for 12-hour times.
  useEffect(() => {
    document.documentElement.dataset.clock = settings?.timeFormat === '12h' ? '12h' : '24h'
  }, [settings?.timeFormat])
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const screenRef = useRef(screen)
  screenRef.current = screen
  // The files open in tabs, in order. Each stays loaded while another is on screen.
  const [tabs, setTabs] = useState<Tab[]>([])
  const tabsRef = useRef(tabs)
  tabsRef.current = tabs
  const nextTabId = useRef(1)
  const shownTab = screen.name === 'viewer' ? tabs.find((t) => t.id === screen.tab) : undefined
  // The tab seen last, for the key that switches between the file and the Calendar.
  const lastTab = useRef<string | null>(null)
  if (shownTab) lastTab.current = shownTab.id
  // Goes up with each imported plan, so the calendar reads it from the start.
  const [plansImported, setPlansImported] = useState(0)
  const scrollRef = useRef<HTMLElement>(null)
  // Scroll position of the category list, restored when coming back from the viewer.
  const categoryScroll = useRef(0)
  const saves = useRef<Promise<unknown>>(Promise.resolve())
  // A change to the settings shows at once; the saves go one at a time, so a late reply never undoes a newer change.
  const saveSettings = useCallback((patch: Partial<Settings>): Promise<unknown> => {
    setSettings((s) => s && { ...s, ...patch })
    saves.current = saves.current.then(() => window.api.updateSettings(patch)).catch(() => undefined)
    return saves.current
  }, [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  // The tours seen so far, kept up to date for two tours ending close together.
  const toursSeen = useRef<TourId[]>([])
  toursSeen.current = settings?.toursSeen ?? []
  const onTourSeen = useCallback((id: TourId) => {
    const next = [...toursSeen.current.filter((seen) => seen !== id), id]
    toursSeen.current = next
    void saveSettings({ toursSeen: next })
  }, [saveSettings])
  // With tours off, every tour counts as seen, so none starts.
  const toursOff = settings?.toursOn === false
  const tours = useMemo(() => ({ seen: toursOff ? [...TOUR_IDS] : (settings?.toursSeen ?? []), onSeen: onTourSeen }), [toursOff, settings?.toursSeen, onTourSeen])

  const [themes, setThemes] = useState<Theme[] | null>(null)
  // Unsaved edits from the Appearance dialog, shown live.
  const [themeDraft, setThemeDraft] = useState<Theme | null>(null)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  // The name dialog for keeping the open file's colours as a theme.
  const [savingDocTheme, setSavingDocTheme] = useState(false)
  // Theme follows the document: the colours of each tab's file, once read (null: none, or not read yet).
  const [tabColors, setTabColors] = useState<Record<string, DocColors | null>>({})
  const docColors = shownTab ? (tabColors[shownTab.id] ?? null) : null
  const viewing = shownTab?.file.path ?? null
  useEffect(() => setSavingDocTheme(false), [viewing])

  // The theme as a <style> after the cmtheme:// sheet (which covers the first paint), so changes show at once.
  // With "Theme follows the zen scene", the zen view wears its scene's theme; the Appearance dialog shows the chosen one to edit.
  const zenOpen = screen.name === 'calendar' && settings?.calendarView === 'zen' && !appearanceOpen
  const themeId = settings && themes ? shownThemeId(settings.themeId, themes, settings.zenTheme, zenOpen, settings.zenScene) : undefined
  // The theme on screen has the gloss finish (Aero): the zen view draws its smooth glossy scenes.
  const glossy = !!settings?.aeroZen && (!!settings?.aeroGloss || (!!themeId && !!themes && savedTheme(themeId, themes)?.finish === 'gloss'))
  const palette = settings?.blockPalette
  // The "My theme" and "My theme tones" block colours come from the chosen theme, set before anything below renders.
  if (settings && themes) applyThemePalette(themeFor(settings.themeId, themes, 'light'))
  const scene = settings?.zenScene
  const nights = settings?.zenNights
  const minute = useDayMinute(cleanLatitude(settings?.latitude))
  const mode = cleanThemeMode(settings?.themeMode)
  const windowsDark = useWindowsDark()
  // With "Block text in the panel colour", every block's text is the panel colour of the theme on screen, set before the calendar renders.
  applyInkPanel(settings?.blockTextPanel && themeId && palette && themes ? shownPanel({ themeId, saved: themes, palette, draft: themeDraft, minute, scene, nights, mode, windowsDark }) : null)
  const lastSide = useRef<{ themeId: string; side: boolean; minute: number } | null>(null)
  const switchTimer = useRef<number>(undefined)
  useLayoutEffect(() => {
    if (!themeId || !palette || !themes) return
    let style = document.getElementById('live-theme')
    if (!style) {
      style = document.createElement('style')
      style.id = 'live-theme'
      document.head.appendChild(style)
      // The first-paint sheet has done its job: the live sheet holds the whole theme from now on. Left in, the
      // extra rules of the theme it was made for (a finish, shared/finish.ts) would stay on after a switch.
      document.querySelector('link[href^="cmtheme:"]')?.remove()
    }
    // At sunset and sunrise a day theme switches sides: a quick crossfade then (DAY_SWITCH in base.css), never on a
    // theme pick or a big jump of the Test time slider (a fade between far-apart colours passes through grey).
    const side = nightSide(minute)
    const last = lastSide.current
    lastSide.current = { themeId, side, minute }
    if (last && last.themeId === themeId && last.side !== side && Math.abs(minute - last.minute) <= 5) {
      const root = document.documentElement
      root.classList.add('day-switch')
      window.clearTimeout(switchTimer.current)
      switchTimer.current = window.setTimeout(() => root.classList.remove('day-switch'), 800)
    }
    // In the viewer, with Theme follows the document on, the file's colours on the chosen theme's fonts and shape.
    const fixed = settings?.docTheme && viewing && docColors && !appearanceOpen ? documentTheme(themeFor(themeId, themes, 'light'), docColors) : null
    style.textContent = themeCss({ themeId, saved: themes, palette, draft: themeDraft, minute, scene, nights, mode, windowsDark, fixed, gloss: !!settings?.aeroGloss })
  }, [themeId, palette, themes, themeDraft, minute, scene, nights, mode, windowsDark, settings?.docTheme, settings?.aeroGloss, viewing, docColors, appearanceOpen])

  useEffect(() => {
    window.api.getThemes().then(setThemes)
    // A file's own window can't save themes, but stays in step if one ever does.
    return window.api.onThemesChanged(() => void window.api.getThemes().then(setThemes))
  }, [])
  // A setting changed in a file's own window (the page sidebar, Grow, my name): kept here too, so it isn't saved back over.
  useEffect(() => window.api.onSettingsChanged((patch) => setSettings((s) => s && { ...s, ...patch })), [])

  useEffect(() => {
    void window.api.setZenOpen(zenOpen)
  }, [zenOpen])

  // A notification went out with the app's own chime on.
  useEffect(() => window.api.onChime(playChime), [])

  useEffect(() => {
    window.api.getSettings().then(setSettings)
  }, [])

  // Dev mode (the Test time and Test date panel) follows the setting typed in Settings.
  const devMode = settings?.devMode ?? false
  useEffect(() => setDevMode(devMode), [devMode])

  // Watched together; a folder that's missing is skipped by the watcher.
  const watched = settings?.mainFolders.join('\n') ?? ''
  useEffect(() => {
    if (watched) void window.api.watchMainFolders(watched.split('\n'))
  }, [watched])

  const goHome = useCallback(() => setScreen({ name: 'home' }), [])

  // Back from a file goes where it was opened from; its tab stays open, with its unsaved work.
  const goBack = useCallback(() => {
    setScreen((s) => {
      if (s.name === 'viewer') {
        const tab = tabsRef.current.find((t) => t.id === s.tab)
        return tab ? originOf(tab) : { name: 'home' }
      }
      // Inside a category, Back goes up one folder at a time.
      if (s.name === 'category' && s.folder && s.folder !== s.category.path) {
        categoryScroll.current = 0
        const up = parentOf(s.folder)
        return { name: 'category', category: s.category, folder: up === s.category.path ? undefined : up }
      }
      return { name: 'home' }
    })
  }, [])

  /** Shows a tab. Leaving the category screen keeps its scroll, for coming back to it. */
  const showTab = useCallback((id: string) => {
    if (screenRef.current.name === 'category') categoryScroll.current = scrollRef.current?.scrollTop ?? 0
    setScreen({ name: 'viewer', tab: id })
  }, [])

  // Where each tab is scrolled to (0 top, 1 bottom), kept for reopening.
  const positions = useRef(new Map<string, number>())
  const perTab = useRef(new Map<string, TabHooks>())
  const persistTabs = useRef(() => {})
  function tabHooks(id: string): TabHooks {
    let hooks = perTab.current.get(id)
    if (!hooks) {
      hooks = {
        guard: { current: null },
        onColors: (colors) => setTabColors((all) => ({ ...all, [id]: colors })),
        onPosition: (at) => {
          positions.current.set(id, at)
          persistTabs.current()
        }
      }
      perTab.current.set(id, hooks)
    }
    return hooks
  }

  /**
   * Closes a tab, asking first about unsaved work (the tab comes on screen for that). The tab on screen goes to the
   * next one, as in a browser, or with `toOrigin` (Done) or none left, back where the file was opened from.
   */
  /** Takes a tab away. If it was on screen: the next tab (`origin`: never), else where it was opened from, or `empty`. */
  const removeTab = useCallback((id: string, none: 'origin' | 'empty', toOrigin = false) => {
    const list = tabsRef.current
    const index = list.findIndex((t) => t.id === id)
    if (index < 0) return
    const tab = list[index]
    const rest = list.filter((t) => t.id !== id)
    tabsRef.current = rest
    setTabs(rest)
    perTab.current.delete(id)
    positions.current.delete(id)
    setTabColors(({ [id]: _gone, ...others }) => others)
    setScreen((s) => {
      if (s.name !== 'viewer' || s.tab !== id) return s
      const next = toOrigin ? undefined : (rest[index] ?? rest[index - 1])
      return next ? { name: 'viewer', tab: next.id } : none === 'empty' ? { name: 'empty' } : originOf(tab)
    })
  }, [])

  const closeTab = useCallback((id: string, toOrigin = false) => {
    const tab = tabsRef.current.find((t) => t.id === id)
    if (!tab) return
    const remove = () => removeTab(id, 'origin', toOrigin)
    if (perTab.current.get(id)?.guard.current?.(remove)) {
      setScreen({ name: 'viewer', tab: id })
      return
    }
    remove()
  }, [removeTab])

  /** Moves a tab to another place in the row. */
  const moveTab = useCallback((id: string, to: number) => {
    const list = tabsRef.current
    const from = list.findIndex((t) => t.id === id)
    if (from < 0 || from === to) return
    const next = [...list]
    const [tab] = next.splice(from, 1)
    next.splice(Math.max(0, Math.min(to, next.length)), 0, tab)
    tabsRef.current = next
    setTabs(next)
  }, [])

  /**
   * Pulls a tab out into a window of its own at a point on the screen (unsaved work is asked about first: the window
   * opens the saved file). The back window shows the next tab, or stays empty once none is left.
   */
  const popOutTab = useCallback(
    (id: string, at: { x: number; y: number } | null) => {
      const tab = tabsRef.current.find((t) => t.id === id)
      if (!tab) return
      const go = () => {
        void window.api.popOut({ path: tab.file.path, notes: tab.notes || !!tab.notesSaved, from: tab.from, classOf: tab.classOf, at: positions.current.get(id) ?? tab.startAt ?? 0 }, at)
        removeTab(id, 'empty')
      }
      if (perTab.current.get(id)?.guard.current?.(go)) {
        // The question about unsaved work comes first; the window then opens under the mouse.
        void window.api.ghostHide()
        setScreen({ name: 'viewer', tab: id })
        return
      }
      go()
    },
    [removeTab]
  )

  // The files in windows of their own. Shift then empties this window too, so only those windows are seen.
  const [popouts, setPopouts] = useState<{ path: string; notes: boolean }[]>([])
  useEffect(() => {
    void window.api.popoutList().then(setPopouts)
    return window.api.onPopoutsChanged(setPopouts)
  }, [])
  // A file's own window is being moved over the tab row: the drop area shows where letting go puts it back.
  const [dockHover, setDockHover] = useState(false)
  useEffect(() => window.api.onDockHover(setDockHover), [])
  const popoutsRef = useRef(popouts)
  popoutsRef.current = popouts
  const [blank, setBlank] = useState(false)
  useEffect(() => {
    if (popouts.length > 0) return
    // Every window closed: nothing is out any more, so the empty back window goes Home.
    setBlank(false)
    setScreen((s) => (s.name === 'empty' ? { name: 'home' } : s))
  }, [popouts.length])

  /** + or Ctrl+T: Home, where the next file opened gets a tab of its own; the tabs open now stay as they are. */
  const newTab = useCallback(() => setScreen({ name: 'home' }), [])

  /** The next (1) or previous (-1) tab, round the end; from another screen, the first or last. */
  const stepTab = useCallback(
    (by: 1 | -1) => {
      const list = tabsRef.current
      if (list.length === 0) return
      const s = screenRef.current
      const index = s.name === 'viewer' ? list.findIndex((t) => t.id === s.tab) : -1
      const next = index < 0 ? (by > 0 ? 0 : list.length - 1) : (index + by + list.length) % list.length
      showTab(list[next].id)
    },
    [showTab]
  )

  // Ctrl+W and Ctrl+F4 close the tab on screen: the main process catches them, so the window doesn't close.
  // Not while Shift has emptied this window: no tab is seen then.
  const tabOnScreen = !!shownTab && !blank
  useEffect(() => void window.api.setTabShown(tabOnScreen), [tabOnScreen])
  useEffect(
    () =>
      window.api.onCloseTab(() => {
        const s = screenRef.current
        if (s.name === 'viewer' && !dialogOpen()) closeTab(s.tab)
      }),
    [closeTab]
  )

  // A lone Shift on the Week or Zen view hides a little more each time (shared/focus.ts). Leaving the Calendar, or going to Month or Year, shows all again.
  const focusView = screen.name === 'calendar' && (settings?.calendarView === 'week' || settings?.calendarView === 'zen') ? settings.calendarView : null
  const [focus, setFocus] = useState<{ view: string | null; level: number }>({ view: null, level: 0 })
  // Week and Zen share the level, so switching between them keeps what is hidden.
  const focusOn = focusView ? 'calendar' : null
  const focusLevel = focus.view === focusOn ? focus.level : 0
  useShiftTap(() => setFocus({ view: focusOn, level: nextFocus(focusLevel) }), focusView !== null && !settingsOpen)
  // The top-bar key (T unless changed) hides the tabs and the top bar at once in the Calendar and on a file, apart from
  // the Shift steps. Switching between a file and the Calendar keeps it hidden; any other screen shows it again.
  const [barOff, setBarOff] = useState(false)
  const barScreen = screen.name === 'calendar' || screen.name === 'viewer'
  useEffect(() => {
    if (!barScreen) setBarOff(false)
  }, [barScreen])
  // Elsewhere, with files in windows of their own, a lone Shift empties this window and brings it back.
  useShiftTap(() => setBlank((b) => !b), (blank || popouts.length > 0) && focusView === null && !settingsOpen)

  useWindowKeys((e) => {
    // Esc in a dialog closes that dialog only.
    if (settingsOpen || dialogOpen()) return
    if (blank) {
      if (e.key === 'Escape') setBlank(false)
      return
    }
    // Tabs: next and previous (Ctrl+Tab, Ctrl+Shift+Tab unless changed), Ctrl+1 to Ctrl+8 one tab, Ctrl+9 the last.
    const next = pressed(e, 'nextTab')
    if (next || pressed(e, 'prevTab')) {
      e.preventDefault()
      stepTab(next ? 1 : -1)
      return
    }
    if (e.ctrlKey && !e.altKey && !e.shiftKey && e.code === 'KeyT' && tabsRef.current.length > 0) {
      e.preventDefault()
      newTab()
      return
    }
    if (e.ctrlKey && !e.altKey && !e.shiftKey && /^Digit[1-9]$/.test(e.code) && tabsRef.current.length > 0) {
      e.preventDefault()
      const list = tabsRef.current
      const n = Number(e.code.slice(5))
      const tab = n === 9 ? list[list.length - 1] : list[n - 1]
      if (tab) showTab(tab.id)
      return
    }
    // C (unless changed): from a file to the Calendar, as it was last seen (Week, Zen, Month or Year); from the
    // Calendar back to the file seen last. From another screen, the Calendar.
    if (pressed(e, 'fileCalendar') && !isTyping(e) && !document.querySelector('.tour')) {
      e.preventDefault()
      const s = screenRef.current
      if (s.name !== 'calendar') return setScreen({ name: 'calendar' })
      const list = tabsRef.current
      const back = list.find((t) => t.id === lastTab.current) ?? list[list.length - 1]
      if (back) showTab(back.id)
      return
    }
    if (pressed(e, 'topBar') && (screenRef.current.name === 'calendar' || screenRef.current.name === 'viewer') && !isTyping(e) && !document.querySelector('.tour')) {
      e.preventDefault()
      return setBarOff((off) => !off)
    }
    if (e.key === 'Escape' || pressed(e, 'back')) goBack()
  })

  async function setMainFolders(mainFolders: string[]) {
    // Shown only once saved: the main process lists only folders inside the saved main folders.
    saves.current = saves.current.then(() => window.api.updateSettings({ mainFolders })).catch(() => undefined)
    await saves.current
    setSettings((s) => s && { ...s, mainFolders })
    setScreen({ name: 'home' })
  }

  /** Why `path` can't be one more main folder, or null when it can. `except`: the one it replaces. */
  async function cantAdd(path: string, except?: string): Promise<string | null> {
    const check = await window.api.checkFolder(path)
    if (check !== 'ok') return check === 'missing' ? 'That folder could not be found.' : 'That is a file, not a folder.'
    const others = settings!.mainFolders.filter((f) => f !== except)
    const same = (a: string, b: string) => a.replace(/[\\/]+$/, '').toLowerCase() === b.replace(/[\\/]+$/, '').toLowerCase()
    if (others.some((f) => same(f, path))) return 'That folder is already on Home.'
    if (others.some((f) => isInsidePath(f, path))) return 'That folder is inside one already on Home, so its files are there already.'
    if (others.some((f) => isInsidePath(path, f))) return 'That folder holds one already on Home. Remove that one first, then add this one.'
    // Notes are never kept inside the materials.
    const appFolder = await window.api.appFolder()
    if (same(appFolder, path) || isInsidePath(appFolder, path) || isInsidePath(path, appFolder)) return 'That is (or holds) the Bandicroc Projector folder, where your notes are kept. Pick the folder with your materials instead.'
    return null
  }

  async function addFolder(given?: string): Promise<string | null> {
    const path = given ?? (await window.api.pickFolder({ title: 'Add a main folder' }))
    if (!path) return null
    const problem = await cantAdd(path)
    if (problem) return problem
    await setMainFolders([...settings!.mainFolders, path])
    return null
  }

  async function changeFolder(index: number) {
    const old = settings!.mainFolders[index]
    const path = await window.api.pickFolder({ title: 'Change this main folder', defaultPath: old })
    if (!path || (await cantAdd(path, old))) return
    // Open tabs stay open, with their unsaved marks. The card keeps the name it was given.
    const { [old]: name, ...names } = settings!.mainFolderNames
    if (name) void saveSettings({ mainFolderNames: { ...names, [path]: name } })
    void setMainFolders(settings!.mainFolders.map((f, i) => (i === index ? path : f)))
  }

  function removeFolder(index: number) {
    const { [settings!.mainFolders[index]]: _name, ...names } = settings!.mainFolderNames
    void saveSettings({ mainFolderNames: names })
    void setMainFolders(settings!.mainFolders.filter((_, i) => i !== index))
  }

  function renameCategory(path: string, name: string) {
    const { [path]: _old, ...others } = settings!.folderNames
    void saveSettings({ folderNames: name ? { ...others, [path]: name } : others })
  }

  function renameMainFolder(path: string, name: string) {
    const { [path]: _old, ...others } = settings!.mainFolderNames
    void saveSettings({ mainFolderNames: name ? { ...others, [path]: name } : others })
  }

  function toggleHidden(path: string) {
    const hidden = settings!.hiddenNames
    void saveSettings({ hiddenNames: hidden.includes(path) ? hidden.filter((p) => p !== path) : [...hidden, path] })
  }

  async function saveThemes(next: Theme[], pick?: string) {
    setThemes(next)
    await window.api.saveThemes(next)
    if (pick) await saveSettings({ themeId: pick })
  }

  function onPlanImported(next: Settings) {
    setSettings(next)
    setPlansImported((n) => n + 1)
  }

  function openCategory(category: Category) {
    categoryScroll.current = 0
    setScreen({ name: 'category', category })
  }

  const mainFolders = settings?.mainFolders
  /** The file at `path` with its category and folder, or null when it isn't in a main folder any more. */
  const findFile = useCallback(
    async (path: string): Promise<Pick<Tab, 'category' | 'folder' | 'file'> | null> => {
      const found = mainFolders && categoryOf(mainFolders, path)
      if (!found) {
        // An answer sheet, in the app folder: Back from it goes Home.
        const sheet = await window.api.answerSheetEntry(path).catch(() => null)
        return sheet && { category: { name: 'Answer sheets', path: parentOf(path), fileCount: 0 }, file: sheet }
      }
      const category = { ...found, fileCount: 0 }
      const folder = parentOf(path)
      const level = await window.api.listFolder(folder).catch(() => null)
      const file = level?.files.find((f) => f.path.toLowerCase() === path.toLowerCase())
      return file ? { category, folder: folder === category.path ? undefined : folder, file } : null
    },
    [mainFolders]
  )

  /** Opens a file in a tab of its own, or shows its tab when it is open already (Back then goes where it was opened from this time). */
  const openTab = useCallback(
    (tab: Omit<Tab, 'id'>, docking = false) => {
      // Already in a window of its own: that window comes forward, never a second copy whose saves would cross.
      // (Not when that window is the one coming back: it is closing as this runs.)
      const key = tab.file.path.toLowerCase()
      if (!docking && popoutsRef.current.some((p) => p.path.toLowerCase() === key && p.notes === tab.notes)) {
        void window.api.popoutFocus(tab.file.path, tab.notes)
        return
      }
      // An answer sheet has no folder screen to go back to.
      if (tab.file.answerSheet && tab.from === 'folder') tab = { ...tab, from: 'home' }
      const same = tabsRef.current.find((t) => t.file.path.toLowerCase() === tab.file.path.toLowerCase() && t.notes === tab.notes)
      if (same) {
        setTabs((list) => list.map((t) => (t.id === same.id ? { ...t, category: tab.category, folder: tab.folder, from: tab.from, classOf: tab.classOf } : t)))
        showTab(same.id)
        return
      }
      const id = `tab-${nextTabId.current++}`
      tabsRef.current = [...tabsRef.current, { ...tab, id }]
      setTabs(tabsRef.current)
      showTab(id)
    },
    [showTab]
  )

  /** Opens a file of a class in the viewer. False when it isn't there. */
  const openClassFile = useCallback(
    async (path: string, options?: { fill?: boolean; fromHome?: boolean; from?: From; classOf?: ClassRef; notes?: boolean }): Promise<boolean> => {
      const found = await findFile(path)
      if (!found) return false
      openTab({ ...found, notes: !!options?.notes, from: options?.from ?? (options?.fromHome ? 'home' : 'calendar'), fill: options?.fill, classOf: options?.classOf })
      return true
    },
    [findFile, openTab]
  )

  // A window let go over the tab bar (or its Back to tabs) comes back as a tab, at the place it was read to.
  useEffect(
    () =>
      window.api.onDock((t: OpenTab) => {
        setBlank(false)
        void findFile(t.path).then((found) => found && openTab({ ...found, notes: t.notes, from: t.from, classOf: t.classOf, startAt: t.at }, true))
      }),
    [findFile, openTab]
  )

  /** The screen saved as `saved`, if its folder is still there; else Home. */
  const screenFrom = useCallback(
    async (saved: SavedScreen, popoutsOpen: number): Promise<Screen> => {
      if (saved.name === 'calendar') return { name: 'calendar' }
      if (saved.name === 'empty') return popoutsOpen > 0 ? { name: 'empty' } : { name: 'home' }
      if (saved.name !== 'category' || !mainFolders) return { name: 'home' }
      // A path inside it names the category (the category's own path would name its main folder).
      const found = categoryOf(mainFolders, `${saved.path}\\_`)
      if (!found || found.path.toLowerCase() !== saved.path.toLowerCase()) return { name: 'home' }
      if ((await window.api.checkFolder(saved.folder ?? saved.path).catch(() => 'missing')) !== 'ok') return { name: 'home' }
      return { name: 'category', category: { ...found, fileCount: 0 }, folder: saved.folder }
    },
    [mainFolders]
  )

  // Reopening where the app was closed: the open tabs are remembered, each with how far down it is, and which one was
  // on screen. A tab is forgotten once it is closed or marked Done. At start they open again there.
  const reopened = useRef(false)
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    if (!settings || reopened.current) return
    reopened.current = true
    const saved = settings.openTabs
    void Promise.all(
      saved.tabs.map(async (t): Promise<Tab | null> => {
        const found = await findFile(t.path)
        return found && { ...found, id: `tab-${nextTabId.current++}`, notes: t.notes, from: t.from, classOf: t.classOf, startAt: t.at }
      })
    ).then((list) => {
      // A file that is in a window of its own isn't a tab too.
      const out = new Set(settings.popouts.map((p) => `${p.path.toLowerCase()}|${p.notes}`))
      const kept = list.filter((t): t is Tab => t !== null && !out.has(`${t.file.path.toLowerCase()}|${t.notes}`))
      for (const t of kept) positions.current.set(t.id, t.startAt ?? 0)
      tabsRef.current = [...kept, ...tabsRef.current]
      setTabs(tabsRef.current)
      const shown = saved.active !== null ? list[saved.active] : null
      const active = shown && kept.includes(shown) ? shown : null
      if (active) {
        setScreen((s) => (s.name === 'home' ? { name: 'viewer', tab: active.id } : s))
        setRestored(true)
        return
      }
      // No tab was on screen: the screen that was (a folder, the Calendar, Home, or the empty back window).
      void screenFrom(settings.lastScreen, settings.popouts.length).then((back) => {
        setScreen((s) => (s.name === 'home' ? back : s))
        setRestored(true)
      })
    })
  }, [settings, findFile, screenFrom])
  // The screen on now, when it isn't a tab, kept for next time.
  const savedScreen: SavedScreen | null = screen.name === 'viewer' ? null : screen.name === 'category' ? { name: 'category', path: screen.category.path, ...(screen.folder ? { folder: screen.folder } : {}) } : { name: screen.name }
  const savedScreenKey = savedScreen ? JSON.stringify(savedScreen) : ''
  useEffect(() => {
    if (!restored || !savedScreen || savedScreenKey === JSON.stringify(settings?.lastScreen)) return
    void saveSettings({ lastScreen: savedScreen })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedScreenKey, restored])
  persistTabs.current = () => {
    if (!restored) return
    const list = tabsRef.current
    const s = screenRef.current
    const active = s.name === 'viewer' ? list.findIndex((t) => t.id === s.tab) : -1
    void saveSettings({ openTabs: { tabs: list.map((t) => ({ path: t.file.path, notes: t.notes || !!t.notesSaved, from: t.from, classOf: t.classOf, at: positions.current.get(t.id) ?? 0 })), active: active >= 0 ? active : null } })
  }
  const shownId = shownTab?.id ?? null
  useEffect(() => persistTabs.current(), [tabs, shownId, restored])

  // Done at the end of a file: the day's block it belongs to (the one it was opened from, else found by its file).
  const tabsKey = tabs.map((t) => `${t.id}|${t.file.path}|${t.classOf?.blockId ?? ''}|${t.classOf?.date ?? ''}`).join('\n')
  const [doneRefs, setDoneRefs] = useState<Record<string, ClassRef | null>>({})
  const doneRefsRef = useRef(doneRefs)
  doneRefsRef.current = doneRefs
  useEffect(() => {
    const list = tabsRef.current
    if (list.length === 0) return
    let current = true
    void Promise.all([window.api.getBlocks(), window.api.getClasses()]).then(([data, records]) => {
      if (!current) return
      const today = dayKey(clockNow())
      setDoneRefs(Object.fromEntries(list.map((t) => [t.id, t.classOf ?? classOfFile(data.blocks, records, t.file.path, today)])))
    })
    return () => void (current = false)
  }, [tabsKey])
  // Files marked done, kept up to date for the async Done and its Undo.
  const doneFilesRef = useRef<Record<string, string>>({})
  doneFilesRef.current = settings?.doneFiles ?? {}
  /** Marks a file done today, or not done (the folder's right-click, Done, and Undo). */
  const setFileDone = useCallback(
    (path: string, day: string | undefined) => {
      const { [path.toLowerCase()]: _old, ...others } = doneFilesRef.current
      const next = day ? { ...others, [path.toLowerCase()]: day } : others
      doneFilesRef.current = next
      void saveSettings({ doneFiles: next })
    },
    [saveSettings]
  )

  // After Done: what it did, with Undo (it un-ticks, un-marks and opens the file again where it was).
  const [doneUndo, setDoneUndo] = useToast<{ text: string; undo: () => void }>(null, UNDO_TOAST_MS)

  /**
   * Done at the end of a file: closes its tab (unsaved work is asked about first), marks the file done, ticks the day's
   * block it belongs to (if any) and goes back where it was opened from, with an Undo toast.
   */
  const onDone = useCallback(
    (id: string) => {
      const tab = tabsRef.current.find((t) => t.id === id)
      if (!tab) return
      const finish = async () => {
        const ref = doneRefsRef.current[id]
        const at = positions.current.get(id) ?? tab.startAt ?? 1
        removeTab(id, 'origin', true)
        // As it was before, for Undo.
        const wasDone = doneFilesRef.current[tab.file.path.toLowerCase()]
        setFileDone(tab.file.path, dayKey(clockNow()))
        let before: ClassRecord | undefined
        let blockName = ''
        // Where the ticks are kept (a one-time block's under its own key), for Done and its Undo.
        let tick: ClassRef | null = null
        if (ref) {
          const [records, data] = await Promise.all([window.api.getClasses(), window.api.getBlocks()])
          const block = data.blocks.find((b) => b.id === ref.blockId)
          tick = tickRef(ref, block)
          const { date } = tick
          before = records.find((r) => r.blockId === ref.blockId && r.date === date)
          blockName = block?.title ?? ''
          // Only the one record is sent, so a Calendar open in another window keeps its own changes.
          const classes = diffList(records, markClassDone(records, tick, tickStamp(), block), classKey)
          if (classes) await window.api.changeCalendar({ classes })
        }
        setDoneUndo({
          text: ref ? `Ticked ${blockName || 'the block'} (${dayLabel(ref.date, clockNow())}) and marked the file done` : `Marked ${tab.file.name} done`,
          undo: () => {
            setDoneUndo(null)
            setFileDone(tab.file.path, wasDone)
            void (async () => {
              if (tick) {
                const records = await window.api.getClasses()
                const classes = diffList(records, unmarkClassDone(records, tick, before), classKey)
                if (classes) await window.api.changeCalendar({ classes })
              }
              openTab({ category: tab.category, folder: tab.folder, file: tab.file, notes: tab.notes, from: tab.from, classOf: tab.classOf, startAt: at })
            })()
          }
        })
      }
      if (perTab.current.get(id)?.guard.current?.(() => void finish())) {
        setScreen({ name: 'viewer', tab: id })
        return
      }
      void finish()
    },
    [removeTab, setFileDone, setDoneUndo, openTab]
  )

  const calendarFiles = useMemo(() => ({ mainFolders: mainFolders ?? [], openFile: openClassFile }), [mainFolders, openClassFile])

  function openFile(category: Category, folder: string | undefined, file: FileEntry, notes: boolean) {
    openTab({ category, folder, file, notes, from: 'folder' })
  }

  function openFolder(category: Category, path: string) {
    categoryScroll.current = 0
    setScreen({ name: 'category', category, folder: path === category.path ? undefined : path })
  }

  // Background colour is already painted; render nothing until settings are read.
  if (!settings) return null
  // Set while rendering, so tooltips drawn now already show the new keys.
  const shortcuts = cleanShortcuts(settings.shortcuts)
  setShortcutMap(shortcuts)

  // The calendar doesn't need a main folder, so it stays open without one.
  const needsFolder = settings.mainFolders.length === 0
  const current: Screen = (needsFolder && screen.name !== 'calendar') || (screen.name === 'viewer' && !shownTab) ? { name: 'home' } : screen
  // The tab on screen, when the viewer is.
  const view = current.name === 'viewer' ? shownTab : undefined
  // Shift on the Week or Zen view can hide the tabs and the top bar.
  const barsHidden = ((current.name === 'calendar' || !!view) && barOff) || (!!focusView && focusHides(focusLevel, focusView, settings).topBar)
  const showFirstRun = needsFolder && current.name !== 'calendar'
  // The category as the app names it: its own name, the one set in the app, or dots.
  const shownCategory = (c: Category): Category => ({ ...c, name: categoryLabel(c, settings.folderNames, settings.hiddenNames) })

  // The days left to the nearest goal, in the top bar beside the settings gear.
  const goalPill = <DaysLeftPill onClick={() => setScreen({ name: 'calendar' })} onOpenFile={(path) => openClassFile(path, { fill: path.toLowerCase().endsWith('.docx'), fromHome: true })} />

  const topBar = (
    <TopBar
      kind={view ? 'file' : current.name === 'calendar' ? 'screen' : 'brand'}
      title={view ? `${view.file.name}${view.notes ? ' (notes)' : ''}` : current.name === 'calendar' ? 'Calendar' : undefined}
      back={
        // The category screen has its own Back beside its path bar.
        current.name === 'calendar' || current.name === 'empty'
          ? { label: 'Home', onClick: goBack }
          : view
            ? { label: view.from === 'home' ? 'Home' : view.from === 'calendar' ? 'Calendar' : view.folder ? view.folder.split(/[\\/]/).pop()! : shownCategory(view.category).name, onClick: goBack }
            : undefined
      }
      stat={
        <>
          {/* While the open file's colours are on screen, they can be kept as a theme of my own. */}
          {view && settings.docTheme && docColors && (
            <button className="btn btn-small" onClick={() => setSavingDocTheme(true)} title="Keep the colours of this file as one of your own themes" data-tour="save-doc-theme">
              Save colours as theme
            </button>
          )}
          {/* The days left to the nearest goal, beside the gear on every screen but the Calendar, which shows its goals itself. */}
          {current.name !== 'calendar' && goalPill}
        </>
      }
      onOpenSettings={() => setSettingsOpen(true)}
    />
  )

  return (
    <TourContext.Provider value={tours}>
      <div className="app">
        {!barsHidden && !blank && !needsFolder && (tabs.length > 0 || popouts.length > 0) && <TabStrip tabs={tabs.map((t) => ({ id: t.id, name: t.file.name, type: t.file.type, notes: t.notes }))} shown={view?.id ?? null} onShow={showTab} onClose={closeTab} onStep={stepTab} onNew={newTab} onMove={moveTab} onPopOut={popOutTab} />}
        {!barsHidden && !blank && topBar}
        {blank && <p className="blank-hint">Press Shift to bring the app back</p>}
        {dockHover && <div className="dock-ghost">Let go to put it back in the tabs</div>}
        {doneUndo && <UndoToast text={doneUndo.text} onUndo={doneUndo.undo} />}
        <div className={`app-body${blank ? ' app-body-blank' : ''}`}>
          {!needsFolder &&
            tabs.map((tab) => {
              const hooks = tabHooks(tab.id)
              const doneRef = doneRefs[tab.id]
              return (
                <TabPane key={tab.id} active={tab.id === view?.id} onReveal={() => showTab(tab.id)}>
                  <Viewer file={tab.file} notes={tab.notes} fill={tab.fill} leaveGuard={hooks.guard} pdfSidebar={settings.pdfSidebar} onPdfSidebarChange={(pdfSidebar) => void saveSettings({ pdfSidebar })} pdfOnePage={settings.pdfOnePage} onPdfOnePageChange={(pdfOnePage) => void saveSettings({ pdfOnePage })} notesBar={{ place: settings.notesBar, onChange: (notesBar) => void saveSettings({ notesBar }) }} onAnswerWord={(answerWord) => void saveSettings({ answerWord })} fillGrows={settings.fillGrows} onFillGrowsChange={(fillGrows) => void saveSettings({ fillGrows })} onColors={settings.docTheme ? hooks.onColors : undefined} resume={{ startAt: tab.startAt, onPosition: hooks.onPosition, done: { note: doneRef ? `Ticks it done on the calendar (${dayLabel(doneRef.date, clockNow())}), marks the file done, closes the tab and goes back.` : 'Marks the file done, closes the tab and goes back.', onDone: () => onDone(tab.id) } }} ownerName={settings.ownerName} onOwnerName={(ownerName) => saveSettings({ ownerName })} signWork={settings.signWork} rotation={settings.imageRotation[tab.file.path.toLowerCase()]} onRotate={(turn) => void saveSettings({ imageRotation: turned(settings.imageRotation, tab.file.path, turn) })} onNotesSaved={tab.notes || tab.notesSaved ? undefined : () => setTabs((list) => list.map((t) => (t.id === tab.id ? { ...t, notesSaved: true } : t)))} />
                </TabPane>
              )
            })}
          {!view && (
          <div className="screen" ref={scrollRef as React.RefObject<HTMLDivElement>}>
            <main className={`shell${current.name === 'calendar' ? ' shell-calendar' : ''}${showFirstRun ? ' shell-first-run' : ''}`}>
              {showFirstRun ? (
                <>
                  <CalendarButton onClick={() => setScreen({ name: 'calendar' })} />
                  <FirstRun onChosen={(path) => void setMainFolders([path])} />
                </>
              ) : current.name === 'calendar' ? (
                <CalendarFiles.Provider value={calendarFiles}>
                <CalendarScreen key={`${plansImported}:${settings.timeFormat}:${settings.timeZone}:${settings.weekStart}`} focus={focusLevel} glossy={glossy} view={settings.calendarView} onViewChange={(calendarView) => void saveSettings({ calendarView })} zen={settings} onZenChange={saveSettings} range={{ start: settings.calendarStart, end: settings.calendarEnd }} onRangeChange={({ start, end }) => void saveSettings({ calendarStart: start, calendarEnd: end })} beginsOn={settings.calendarBeginsOn} onBeginsOnChange={(calendarBeginsOn) => void saveSettings({ calendarBeginsOn })} daysOff={settings.daysOff} onDaysOffChange={(daysOff) => void saveSettings({ daysOff })} hideDaysOff={settings.hideDaysOff} onHideDaysOffChange={(hideDaysOff) => void saveSettings({ hideDaysOff })} palette={settings.blockPalette} onPaletteChange={(blockPalette) => void saveSettings({ blockPalette })} onPlanImported={onPlanImported} />
                </CalendarFiles.Provider>
              ) : current.name === 'empty' ? (
                <div className="empty-back">
                  <p className="helper">Your files are in windows of their own. Let a window go over the tab bar up here, or click its Back to tabs, to bring it back.</p>
                  <button className="btn" onClick={goHome}>
                    Home
                  </button>
                </div>
              ) : current.name === 'category' ? (
                <CategoryScreen
                  key={current.folder ?? current.category.path}
                  category={shownCategory(current.category)}
                  filesOnly={isMainFolder(settings.mainFolders, current.category.path)}
                  folder={current.folder ?? current.category.path}
                  onOpenFolder={(path) => openFolder(current.category, path)}
                  view={settings.categoryView}
                  onViewChange={(categoryView) => void saveSettings({ categoryView })}
                  sort={settings.fileSort}
                  onSortChange={(fileSort) => void saveSettings({ fileSort })}
                  onOpenFile={(file, notes) => openFile(current.category, current.folder, file, notes)}
                  scrollRef={scrollRef}
                  initialScroll={categoryScroll.current}
                  onCategoryGone={goHome}
                  onBack={goBack}
                  onHome={goHome}
                  doneFiles={settings.doneFiles}
                  onFileDone={(path, done) => setFileDone(path, done ? dayKey(clockNow()) : undefined)}
                />
              ) : (
                <Home
                  mainFolders={settings.mainFolders}
                  folderNames={settings.folderNames}
                  mainFolderNames={settings.mainFolderNames}
                  onRenameMainFolder={renameMainFolder}
                  hiddenNames={settings.hiddenNames}
                  onAddFolder={addFolder}
                  onChangeFolder={(index) => void changeFolder(index)}
                  onRemoveFolder={removeFolder}
                  onRename={renameCategory}
                  onToggleHidden={toggleHidden}
                  onOpenCategory={openCategory}
                  onOpenCalendar={() => setScreen({ name: 'calendar' })}
                  answerWord={settings.answerWord}
                  onOpenAnswerSheet={(file) => openTab({ category: { name: 'Answer sheets', path: parentOf(file.path), fileCount: 0 }, file, notes: false, from: 'home' })}
                />
              )}
            </main>
          </div>
          )}
        </div>
        {settingsOpen && <SettingsDialog ownerName={settings.ownerName} onOwnerNameChange={(ownerName) => void saveSettings({ ownerName })} signWork={settings.signWork} onSignWorkChange={(signWork) => void saveSettings({ signWork })} mainFolders={settings.mainFolders} notifications={settings.notifications} breakNotifications={settings.breakNotifications} onBreakNotificationsChange={(breakNotifications) => void saveSettings({ breakNotifications })} notificationSound={settings.notificationSound} onNotificationSoundChange={(notificationSound) => void saveSettings({ notificationSound })} latitude={cleanLatitude(settings.latitude)} onLatitudeChange={(latitude) => void saveSettings({ latitude })} nights={settings.zenNights} onNightsChange={(zenNights) => void saveSettings({ zenNights })} shortcuts={shortcuts} onAddFolder={() => void addFolder()} onRemoveFolder={removeFolder} onNotificationsChange={(notifications) => void saveSettings({ notifications })} onShortcutsChange={(shortcuts) => void saveSettings({ shortcuts })} onOpenAppearance={() => (setSettingsOpen(false), setAppearanceOpen(true))} toursSeen={settings.toursSeen.length > 0} onShowTours={() => void saveSettings({ toursSeen: [] })} toursOn={settings.toursOn} onToursOnChange={(toursOn) => void saveSettings({ toursOn })} onDevModeChange={(on) => void saveSettings({ devMode: on })} clock={{ timeFormat: settings.timeFormat, timeZone: settings.timeZone, weekStart: settings.weekStart }} onClockChange={(patch) => void saveSettings(patch)} onClose={closeSettings} />}
        {savingDocTheme && view && docColors && themes && themeId && (
          <SaveDocThemeDialog
            colors={docColors}
            fileName={view.file.name}
            onSave={async (name) => {
              const theme = savedDocTheme(themeFor(themeId, themes, 'light'), docColors, `custom-${Date.now()}`, name)
              await saveThemes([...themes, theme], theme.id)
              setSavingDocTheme(false)
            }}
            onClose={() => setSavingDocTheme(false)}
          />
        )}
        {appearanceOpen && themes && (
          <AppearanceDialog
            themeId={settings.themeId}
            mode={cleanThemeMode(settings.themeMode)}
            themes={themes}
            palette={settings.blockPalette}
            uiScale={settings.uiScale}
            onUiScaleChange={(uiScale) => void saveSettings({ uiScale })}
            minute={minute}
            scene={settings.zenScene}
            nights={settings.zenNights}
            draft={themeDraft}
            onDraftChange={setThemeDraft}
            onPick={(themeId) => void saveSettings({ themeId })}
            onModeChange={(themeMode) => void saveSettings({ themeMode })}
            zenTheme={settings.zenTheme}
            onZenThemeChange={(zenTheme) => void saveSettings({ zenTheme })}
            docTheme={settings.docTheme}
            onDocThemeChange={(docTheme) => void saveSettings({ docTheme })}
            blockTextPanel={settings.blockTextPanel}
            onBlockTextPanelChange={(blockTextPanel) => void saveSettings({ blockTextPanel })}
            aeroGloss={settings.aeroGloss}
            onAeroGlossChange={(aeroGloss) => void saveSettings({ aeroGloss })}
            aeroZen={settings.aeroZen}
            onAeroZenChange={(aeroZen) => void saveSettings({ aeroZen })}
            onSaveThemes={saveThemes}
            // Appearance opens from Settings, so closing it goes back there.
            onClose={() => (setAppearanceOpen(false), setSettingsOpen(true))}
          />
        )}
        <CopyMenu />
      </div>
    </TourContext.Provider>
  )
}
