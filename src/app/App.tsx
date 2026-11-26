import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TourId } from '../../shared/tours'
import { applyClock, clockNow } from '../../shared/clock'
import { applyInkPanel, applyThemePalette } from '../../shared/colors'
import { TourContext } from '../tour/Tour'
import type { Category, FileEntry, Settings } from '../../shared/types'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import { CalendarButton } from '../components/CalendarButton'
import { DaysLeftPill } from '../components/DaysLeftPill'
import { TopBar } from '../components/TopBar'
import { AppearanceDialog } from '../dialogs/AppearanceDialog'
import { SaveDocThemeDialog } from '../dialogs/SaveDocThemeDialog'
import { SettingsDialog } from '../dialogs/SettingsDialog'
import { cleanThemeMode, nightSide, savedTheme, shownPanel, shownThemeId, themeCss, themeFor, type Theme } from '../../shared/theme'
import { documentTheme, savedDocTheme, type DocColors } from '../../shared/docTheme'
import { classOfFile, markClassDone, type ClassRef } from '../../shared/fileDone'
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
import { dialogOpen, useShiftTap, useWindowKeys } from './keys'
import { focusHides, nextFocus } from '../../shared/focus'

/** A viewer opened from a class goes back to the calendar. */
/** `folder`: a folder inside the category, when the screen is deeper than the category itself. */
type Screen =
  | { name: 'home' }
  | { name: 'calendar' }
  | { name: 'category'; category: Category; folder?: string }
  | { name: 'viewer'; category: Category; folder?: string; file: FileEntry; notes: boolean; fromCalendar?: boolean; fromHome?: boolean; fill?: boolean; classOf?: ClassRef }

/** The folder `path` is in. */
const parentOf = (path: string): string => path.replace(/[\\/][^\\/]*$/, '')


/**
 * Whether the page is dark as far as light/dark goes. With Mode on System the main process leaves that to Windows,
 * so then this is what Windows is set to (the only time it's used).
 */
function useWindowsDark(): boolean {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setDark(list.matches)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [])
  return dark
}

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
  // Goes up with each imported plan, so the calendar reads it from the start.
  const [plansImported, setPlansImported] = useState(0)
  const scrollRef = useRef<HTMLElement>(null)
  // Scroll position of the category list, restored when coming back from the viewer.
  const categoryScroll = useRef(0)
  // Set by the viewer, so leaving it can ask about unsaved marks first.
  const leaveGuard = useRef<LeaveGuard | null>(null)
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
  const tours = useMemo(() => ({ seen: settings?.toursSeen ?? [], onSeen: onTourSeen }), [settings?.toursSeen, onTourSeen])

  const [themes, setThemes] = useState<Theme[] | null>(null)
  // Unsaved edits from the Appearance dialog, shown live.
  const [themeDraft, setThemeDraft] = useState<Theme | null>(null)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  // The name dialog for keeping the open file's colours as a theme.
  const [savingDocTheme, setSavingDocTheme] = useState(false)
  // Theme follows the document: the colours of the file in the viewer, once read (null: none, or not read yet).
  const [docColors, setDocColors] = useState<DocColors | null>(null)
  const viewing = screen.name === 'viewer' ? screen.file.path : null
  useEffect(() => (setDocColors(null), setSavingDocTheme(false)), [viewing])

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
  }, [])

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

  const goBack = useCallback(() => {
    const leave = () =>
      setScreen((s) => {
        if (s.name === 'viewer') return s.fromHome ? { name: 'home' } : s.fromCalendar ? { name: 'calendar' } : { name: 'category', category: s.category, folder: s.folder }
        // Inside a category, Back goes up one folder at a time.
        if (s.name === 'category' && s.folder && s.folder !== s.category.path) {
          categoryScroll.current = 0
          const up = parentOf(s.folder)
          return { name: 'category', category: s.category, folder: up === s.category.path ? undefined : up }
        }
        return { name: 'home' }
      })
    if (!leaveGuard.current?.(leave)) leave()
  }, [])

  // A lone Shift on the Week or Zen view hides a little more each time (shared/focus.ts). Leaving the Calendar, or going to Month or Year, shows all again.
  const focusView = screen.name === 'calendar' && (settings?.calendarView === 'week' || settings?.calendarView === 'zen') ? settings.calendarView : null
  const [focus, setFocus] = useState<{ view: string | null; level: number }>({ view: null, level: 0 })
  // Week and Zen share the level, so switching between them keeps what is hidden.
  const focusOn = focusView ? 'calendar' : null
  const focusLevel = focus.view === focusOn ? focus.level : 0
  useShiftTap(() => setFocus({ view: focusOn, level: nextFocus(focusLevel) }), focusView !== null && !settingsOpen)

  useWindowKeys((e) => {
    // Esc in a dialog closes that dialog only.
    if (settingsOpen || dialogOpen()) return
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
    // Changing it from the viewer leaves the file, so unsaved marks are asked about first, without Settings in the way.
    const change = () => void setMainFolders(settings!.mainFolders.map((f, i) => (i === index ? path : f)))
    if (leaveGuard.current?.(change)) setSettingsOpen(false)
    else change()
  }

  function removeFolder(index: number) {
    void setMainFolders(settings!.mainFolders.filter((_, i) => i !== index))
  }

  function renameCategory(path: string, name: string) {
    const { [path]: _old, ...others } = settings!.folderNames
    void saveSettings({ folderNames: name ? { ...others, [path]: name } : others })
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

  /** Opens a file of a class in the viewer. False when it isn't there. */
  const mainFolders = settings?.mainFolders
  const openClassFile = useCallback(
    async (path: string, options?: { fill?: boolean; fromHome?: boolean; from?: 'home' | 'calendar' | 'folder'; classOf?: ClassRef; notes?: boolean }): Promise<boolean> => {
      const found = mainFolders && categoryOf(mainFolders, path)
      if (!found) return false
      const category = { ...found, fileCount: 0 }
      const folder = parentOf(path)
      const level = await window.api.listFolder(folder).catch(() => null)
      const file = level?.files.find((f) => f.path.toLowerCase() === path.toLowerCase())
      if (!file) return false
      const from = options?.from ?? (options?.fromHome ? 'home' : 'calendar')
      setScreen({ name: 'viewer', category, folder: folder === category.path ? undefined : folder, file, notes: !!options?.notes, fromCalendar: from === 'calendar', fromHome: from === 'home', fill: options?.fill, classOf: options?.classOf })
      return true
    },
    [mainFolders]
  )
  // Reopening where the app was closed: the file in the viewer is remembered, with how far down it is, and
  // forgotten when it is left (Back, Home) or marked Done. At start the remembered file opens again there.
  const lastOpenNow = screen.name === 'viewer' ? { path: screen.file.path, notes: screen.notes, from: (screen.fromHome ? 'home' : screen.fromCalendar ? 'calendar' : 'folder') as 'home' | 'calendar' | 'folder', classOf: screen.classOf } : null
  const lastKey = lastOpenNow ? `${lastOpenNow.path}|${lastOpenNow.notes}` : ''
  const reopening = useRef<{ key: string; at: number } | null>(null)
  const reopened = useRef(false)
  useEffect(() => {
    if (!settings || reopened.current || !mainFolders) return
    reopened.current = true
    const last = settings.lastOpen
    if (!last) return
    reopening.current = { key: `${last.path}|${last.notes}`, at: last.at }
    void openClassFile(last.path, { from: last.from, classOf: last.classOf, notes: last.notes }).then((opened) => {
      if (!opened) {
        reopening.current = null
        void saveSettings({ lastOpen: null })
      }
    })
  }, [settings, mainFolders, openClassFile, saveSettings])
  const savedKey = settings?.lastOpen ? `${settings.lastOpen.path}|${settings.lastOpen.notes}` : ''
  useEffect(() => {
    // Not before the remembered file has had its chance to open again.
    if (!settings || !reopened.current) return
    if (!lastOpenNow) {
      if (savedKey) void saveSettings({ lastOpen: null })
      return
    }
    if (lastKey !== savedKey) void saveSettings({ lastOpen: { ...lastOpenNow, at: reopening.current?.key === lastKey ? reopening.current.at : 0 } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey, savedKey, !!settings])
  const onPosition = useCallback(
    (at: number) => {
      if (lastOpenNow) void saveSettings({ lastOpen: { ...lastOpenNow, at } })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lastKey, saveSettings]
  )

  // Done at the end of a file: the day's block it belongs to is ticked done, the file is forgotten, and Back.
  const [doneFor, setDoneFor] = useState<{ key: string; ref: ClassRef | null } | null>(null)
  useEffect(() => {
    if (!lastOpenNow) return setDoneFor(null)
    if (lastOpenNow.classOf) return setDoneFor({ key: lastKey, ref: lastOpenNow.classOf })
    let current = true
    void Promise.all([window.api.getBlocks(), window.api.getClasses()]).then(([data, records]) => {
      if (current) setDoneFor({ key: lastKey, ref: classOfFile(data.blocks, records, lastOpenNow.path, dayKey(clockNow())) })
    })
    return () => void (current = false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey])
  const doneRef = doneFor?.key === lastKey ? doneFor.ref : null
  const onDone = useCallback(async () => {
    if (doneRef) {
      const records = await window.api.getClasses()
      await window.api.saveClasses(markClassDone(records, doneRef, tickStamp()))
    }
    await saveSettings({ lastOpen: null })
    goBack()
  }, [doneRef, saveSettings, goBack])
  const resumeAt = reopening.current?.key === lastKey ? reopening.current.at : undefined

  const calendarFiles = useMemo(() => ({ mainFolders: mainFolders ?? [], openFile: openClassFile }), [mainFolders, openClassFile])

  function openFile(category: Category, folder: string | undefined, file: FileEntry, notes: boolean) {
    categoryScroll.current = scrollRef.current?.scrollTop ?? 0
    setScreen({ name: 'viewer', category, folder, file, notes })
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
  const current: Screen = needsFolder && screen.name !== 'calendar' ? { name: 'home' } : screen
  const showFirstRun = needsFolder && current.name !== 'calendar'
  // The category as the app names it: its own name, the one set in the app, or dots.
  const shownCategory = (c: Category): Category => ({ ...c, name: categoryLabel(c, settings.folderNames, settings.hiddenNames) })

  // The days left to the nearest goal, in the top bar beside the settings gear.
  const goalPill = <DaysLeftPill onClick={() => setScreen({ name: 'calendar' })} onOpenFile={(path) => openClassFile(path, { fill: path.toLowerCase().endsWith('.docx'), fromHome: true })} />

  const topBar = (
    <TopBar
      kind={current.name === 'viewer' ? 'file' : current.name === 'calendar' ? 'screen' : 'brand'}
      title={current.name === 'viewer' ? `${current.file.name}${current.notes ? ' (notes)' : ''}` : current.name === 'calendar' ? 'Calendar' : undefined}
      back={
        // The category screen has its own Back beside its path bar.
        current.name === 'calendar'
          ? { label: 'Home', onClick: goBack }
          : current.name === 'viewer'
            ? { label: current.fromHome ? 'Home' : current.fromCalendar ? 'Calendar' : current.folder ? current.folder.split(/[\\/]/).pop()! : shownCategory(current.category).name, onClick: goBack }
            : undefined
      }
      stat={
        <>
          {/* While the open file's colours are on screen, they can be kept as a theme of my own. */}
          {current.name === 'viewer' && settings.docTheme && docColors && (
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
        {!(focusView && focusHides(focusLevel, focusView, settings).topBar) && topBar}
        {current.name === 'viewer' ? (
          <Viewer file={current.file} notes={current.notes} fill={current.fill} leaveGuard={leaveGuard} pdfSidebar={settings.pdfSidebar} onPdfSidebarChange={(pdfSidebar) => void saveSettings({ pdfSidebar })} fillGrows={settings.fillGrows} onFillGrowsChange={(fillGrows) => void saveSettings({ fillGrows })} onColors={settings.docTheme ? setDocColors : undefined} resume={{ startAt: resumeAt, onPosition, done: { note: doneRef ? `Ticks it done on the calendar (${dayLabel(doneRef.date, clockNow())}) and goes back.` : 'Goes back. Next time, the app opens where it usually does instead of on this file.', onDone: () => void onDone() } }} ownerName={settings.ownerName} onOwnerName={(ownerName) => saveSettings({ ownerName })} />
        ) : (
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
                />
              ) : (
                <Home
                  mainFolders={settings.mainFolders}
                  folderNames={settings.folderNames}
                  hiddenNames={settings.hiddenNames}
                  onAddFolder={addFolder}
                  onChangeFolder={(index) => void changeFolder(index)}
                  onRemoveFolder={removeFolder}
                  onRename={renameCategory}
                  onToggleHidden={toggleHidden}
                  onOpenCategory={openCategory}
                  onOpenCalendar={() => setScreen({ name: 'calendar' })}
                />
              )}
            </main>
          </div>
        )}
        {settingsOpen && <SettingsDialog ownerName={settings.ownerName} onOwnerNameChange={(ownerName) => void saveSettings({ ownerName })} mainFolders={settings.mainFolders} notifications={settings.notifications} breakNotifications={settings.breakNotifications} onBreakNotificationsChange={(breakNotifications) => void saveSettings({ breakNotifications })} notificationSound={settings.notificationSound} onNotificationSoundChange={(notificationSound) => void saveSettings({ notificationSound })} latitude={cleanLatitude(settings.latitude)} onLatitudeChange={(latitude) => void saveSettings({ latitude })} nights={settings.zenNights} onNightsChange={(zenNights) => void saveSettings({ zenNights })} shortcuts={shortcuts} onAddFolder={() => void addFolder()} onRemoveFolder={removeFolder} onNotificationsChange={(notifications) => void saveSettings({ notifications })} onShortcutsChange={(shortcuts) => void saveSettings({ shortcuts })} onOpenAppearance={() => (setSettingsOpen(false), setAppearanceOpen(true))} toursSeen={settings.toursSeen.length > 0} onShowTours={() => void saveSettings({ toursSeen: [] })} onDevModeChange={(on) => void saveSettings({ devMode: on })} clock={{ timeFormat: settings.timeFormat, timeZone: settings.timeZone, weekStart: settings.weekStart }} onClockChange={(patch) => void saveSettings(patch)} onClose={closeSettings} />}
        {savingDocTheme && current.name === 'viewer' && docColors && themes && themeId && (
          <SaveDocThemeDialog
            colors={docColors}
            fileName={current.file.name}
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
      </div>
    </TourContext.Provider>
  )
}
