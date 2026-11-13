import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TourId } from '../../shared/tours'
import { TourContext } from '../tour/Tour'
import type { CalendarView, Category, CategoryView, FileEntry, Settings } from '../../shared/types'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import type { TimeRange } from '../calendar/WeekGrid'
import { CalendarButton } from '../components/CalendarButton'
import { DaysLeftPill } from '../components/DaysLeftPill'
import { TopBar } from '../components/TopBar'
import { AppearanceDialog } from '../dialogs/AppearanceDialog'
import { SettingsDialog } from '../dialogs/SettingsDialog'
import { cleanThemeMode, nightSide, shownThemeId, themeCss, type Theme, type ThemeMode } from '../../shared/theme'
import { CalendarFiles } from '../calendar/files'
import { categoryOf, isInsidePath } from '../../shared/folders'
import { CalendarScreen } from '../screens/CalendarScreen'
import { CategoryScreen } from '../screens/CategoryScreen'
import { FirstRun } from '../screens/FirstRun'
import { categoryLabel, Home } from '../screens/Home'
import { Viewer } from '../screens/Viewer'
import { cleanShortcuts } from '../../shared/shortcuts'
import { cleanLatitude } from '../../shared/sun'
import { useDayMinute } from './dayClock'
import { pressed, setShortcutMap } from './shortcuts'

/** A viewer opened from a class goes back to the calendar. */
/** `folder`: a folder inside the category, when the screen is deeper than the category itself. */
type Screen =
  | { name: 'home' }
  | { name: 'calendar' }
  | { name: 'category'; category: Category; folder?: string }
  | { name: 'viewer'; category: Category; folder?: string; file: FileEntry; notes: boolean; fromCalendar?: boolean }

/** The folder `path` is in. */
const parentOf = (path: string): string => path.replace(/[\\/][^\\/]*$/, '')

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  // Goes up with each imported plan, so the calendar reads it from the start.
  const [plansImported, setPlansImported] = useState(0)
  const scrollRef = useRef<HTMLElement>(null)
  // Scroll position of the category list, restored when coming back from the viewer.
  const categoryScroll = useRef(0)
  // Set by the viewer, so leaving it can ask about unsaved marks first.
  const leaveGuard = useRef<LeaveGuard | null>(null)
  const zenSaves = useRef<Promise<unknown>>(Promise.resolve())
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  // The tours seen so far, kept up to date for two tours ending close together.
  const toursSeen = useRef<TourId[]>([])
  toursSeen.current = settings?.toursSeen ?? []
  const onTourSeen = useCallback((id: TourId) => {
    const next = [...toursSeen.current.filter((seen) => seen !== id), id]
    toursSeen.current = next
    setSettings((s) => s && { ...s, toursSeen: next })
    zenSaves.current = zenSaves.current.then(() => window.api.updateSettings({ toursSeen: next })).catch(() => undefined)
  }, [])
  const tours = useMemo(() => ({ seen: settings?.toursSeen ?? [], onSeen: onTourSeen }), [settings?.toursSeen, onTourSeen])

  const [themes, setThemes] = useState<Theme[] | null>(null)
  // Unsaved edits from the Appearance dialog, shown live.
  const [themeDraft, setThemeDraft] = useState<Theme | null>(null)
  const [appearanceOpen, setAppearanceOpen] = useState(false)

  // The theme as a <style> after the cmtheme:// sheet (which covers the first paint), so changes show at once.
  // With "Theme follows the zen scene", the zen view wears its scene's theme; the Appearance dialog shows the chosen one to edit.
  const zenOpen = screen.name === 'calendar' && settings?.calendarView === 'zen' && !appearanceOpen
  const themeId = settings && themes ? shownThemeId(settings.themeId, themes, settings.zenTheme, zenOpen, settings.zenScene) : undefined
  const palette = settings?.blockPalette
  const scene = settings?.zenScene
  const nights = settings?.zenNights
  const minute = useDayMinute(cleanLatitude(settings?.latitude))
  const lastSide = useRef<{ themeId: string; side: boolean; minute: number } | null>(null)
  const switchTimer = useRef<number>(undefined)
  useLayoutEffect(() => {
    if (!themeId || !palette || !themes) return
    let style = document.getElementById('live-theme')
    if (!style) {
      style = document.createElement('style')
      style.id = 'live-theme'
      document.head.appendChild(style)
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
    style.textContent = themeCss({ themeId, saved: themes, palette, draft: themeDraft, minute, scene, nights })
  }, [themeId, palette, themes, themeDraft, minute, scene, nights])

  useEffect(() => {
    window.api.getThemes().then(setThemes)
  }, [])

  useEffect(() => {
    void window.api.setZenOpen(zenOpen)
  }, [zenOpen])

  useEffect(() => {
    window.api.getSettings().then(setSettings)
  }, [])

  // Watched together; a folder that's missing is skipped by the watcher.
  const watched = settings?.mainFolders.join('\n') ?? ''
  useEffect(() => {
    if (watched) void window.api.watchMainFolders(watched.split('\n'))
  }, [watched])

  const goHome = useCallback(() => setScreen({ name: 'home' }), [])

  const goBack = useCallback(() => {
    const leave = () =>
      setScreen((s) => {
        if (s.name === 'viewer') return s.fromCalendar ? { name: 'calendar' } : { name: 'category', category: s.category, folder: s.folder }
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Esc in a dialog closes that dialog only.
      if (settingsOpen || document.querySelector('.dialog-backdrop')) return
      if (e.key === 'Escape' || pressed(e, 'back')) goBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settingsOpen, goBack])

  async function setMainFolders(mainFolders: string[]) {
    setSettings(await window.api.updateSettings({ mainFolders }))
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

  async function renameCategory(path: string, name: string) {
    const { [path]: _old, ...others } = settings!.folderNames
    setSettings(await window.api.updateSettings({ folderNames: name ? { ...others, [path]: name } : others }))
  }

  async function toggleHidden(path: string) {
    const hidden = settings!.hiddenNames
    setSettings(await window.api.updateSettings({ hiddenNames: hidden.includes(path) ? hidden.filter((p) => p !== path) : [...hidden, path] }))
  }

  async function setCategoryView(categoryView: CategoryView) {
    setSettings(await window.api.updateSettings({ categoryView }))
  }

  async function setPdfSidebar(pdfSidebar: boolean) {
    setSettings((s) => s && { ...s, pdfSidebar })
    setSettings(await window.api.updateSettings({ pdfSidebar }))
  }

  async function setCalendarRange({ start, end }: TimeRange) {
    const patch = { calendarStart: start, calendarEnd: end }
    setSettings((s) => s && { ...s, ...patch })
    setSettings(await window.api.updateSettings(patch))
  }

  async function setCalendarBeginsOn(calendarBeginsOn: string | null) {
    setSettings((s) => s && { ...s, calendarBeginsOn })
    setSettings(await window.api.updateSettings({ calendarBeginsOn }))
  }

  async function setNotifications(notifications: boolean) {
    setSettings((s) => s && { ...s, notifications })
    setSettings(await window.api.updateSettings({ notifications }))
  }

  async function setCalendarView(calendarView: CalendarView) {
    setSettings((s) => s && { ...s, calendarView })
    setSettings(await window.api.updateSettings({ calendarView }))
  }

  // Typing in the breathing fields can change this quickly: the saves go one at a time, and a late reply never undoes a newer change.
  function changeZen(patch: Partial<Settings>) {
    setSettings((s) => s && { ...s, ...patch })
    zenSaves.current = zenSaves.current.then(() => window.api.updateSettings(patch)).catch(() => undefined)
  }

  async function setLatitude(latitude: number) {
    setSettings((s) => s && { ...s, latitude })
    setSettings(await window.api.updateSettings({ latitude }))
  }

  async function setUiScale(uiScale: number) {
    setSettings((s) => s && { ...s, uiScale })
    setSettings(await window.api.updateSettings({ uiScale }))
  }

  async function pickTheme(themeId: string) {
    setSettings((s) => s && { ...s, themeId })
    setSettings(await window.api.updateSettings({ themeId }))
  }

  async function setZenTheme(zenTheme: boolean) {
    setSettings((s) => s && { ...s, zenTheme })
    setSettings(await window.api.updateSettings({ zenTheme }))
  }

  async function setThemeMode(themeMode: ThemeMode) {
    setSettings((s) => s && { ...s, themeMode })
    setSettings(await window.api.updateSettings({ themeMode }))
  }

  async function saveThemes(next: Theme[], pick?: string) {
    setThemes(next)
    await window.api.saveThemes(next)
    if (pick) await pickTheme(pick)
  }

  async function setBlockPalette(blockPalette: string) {
    setSettings((s) => s && { ...s, blockPalette })
    setSettings(await window.api.updateSettings({ blockPalette }))
  }

  async function setDaysOff(daysOff: number[]) {
    setSettings((s) => s && { ...s, daysOff })
    setSettings(await window.api.updateSettings({ daysOff }))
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
    async (path: string): Promise<boolean> => {
      const found = mainFolders && categoryOf(mainFolders, path)
      if (!found) return false
      const category = { ...found, fileCount: 0 }
      const folder = parentOf(path)
      const sections = await window.api.listCategoryFiles(category.path).catch(() => [])
      const file = sections.flatMap((s) => s.files).find((f) => f.path.toLowerCase() === path.toLowerCase())
      if (!file) return false
      setScreen({ name: 'viewer', category, folder: folder === category.path ? undefined : folder, file, notes: false, fromCalendar: true })
      return true
    },
    [mainFolders]
  )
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

  const topBar = (
    <TopBar
      stat={current.name === 'home' ? <DaysLeftPill onClick={() => setScreen({ name: 'calendar' })} /> : undefined}
      title={current.name === 'viewer' ? `${current.file.name}${current.notes ? ' (notes)' : ''}` : current.name === 'calendar' ? 'Calendar' : undefined}
      back={
        current.name === 'category' && current.folder
          ? { label: parentOf(current.folder) === current.category.path ? shownCategory(current.category).name : parentOf(current.folder).split(/[\\/]/).pop()!, onClick: goBack }
          : current.name === 'category' || current.name === 'calendar'
          ? { label: 'Home', onClick: goBack }
          : current.name === 'viewer'
            ? { label: current.fromCalendar ? 'Calendar' : current.folder ? current.folder.split(/[\\/]/).pop()! : shownCategory(current.category).name, onClick: goBack }
            : undefined
      }
      onOpenSettings={() => setSettingsOpen(true)}
    />
  )

  return (
    <TourContext.Provider value={tours}>
      <div className="app">
        {topBar}
        {current.name === 'viewer' ? (
          <Viewer file={current.file} notes={current.notes} leaveGuard={leaveGuard} pdfSidebar={settings.pdfSidebar} onPdfSidebarChange={setPdfSidebar} />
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
                <CalendarScreen key={plansImported} view={settings.calendarView} onViewChange={setCalendarView} zen={settings} onZenChange={changeZen} range={{ start: settings.calendarStart, end: settings.calendarEnd }} onRangeChange={setCalendarRange} beginsOn={settings.calendarBeginsOn} onBeginsOnChange={setCalendarBeginsOn} daysOff={settings.daysOff} onDaysOffChange={setDaysOff} palette={settings.blockPalette} onPaletteChange={setBlockPalette} onPlanImported={onPlanImported} />
                </CalendarFiles.Provider>
              ) : current.name === 'category' ? (
                <CategoryScreen
                  key={current.folder ?? current.category.path}
                  category={shownCategory(current.category)}
                  folder={current.folder ?? current.category.path}
                  onOpenFolder={(path) => openFolder(current.category, path)}
                  view={settings.categoryView}
                  onViewChange={setCategoryView}
                  onOpenFile={(file, notes) => openFile(current.category, current.folder, file, notes)}
                  scrollRef={scrollRef}
                  initialScroll={categoryScroll.current}
                  onCategoryGone={goHome}
                />
              ) : (
                <Home
                  mainFolders={settings.mainFolders}
                  folderNames={settings.folderNames}
                  hiddenNames={settings.hiddenNames}
                  onAddFolder={addFolder}
                  onChangeFolder={(index) => void changeFolder(index)}
                  onRemoveFolder={removeFolder}
                  onRename={(path, name) => void renameCategory(path, name)}
                  onToggleHidden={(path) => void toggleHidden(path)}
                  onOpenCategory={openCategory}
                  onOpenCalendar={() => setScreen({ name: 'calendar' })}
                />
              )}
            </main>
          </div>
        )}
        {settingsOpen && <SettingsDialog mainFolders={settings.mainFolders} notifications={settings.notifications} latitude={cleanLatitude(settings.latitude)} onLatitudeChange={setLatitude} nights={settings.zenNights} onNightsChange={(zenNights) => changeZen({ zenNights })} shortcuts={shortcuts} onAddFolder={() => void addFolder()} onNotificationsChange={setNotifications} onShortcutsChange={(next) => changeZen({ shortcuts: next })} onOpenAppearance={() => (setSettingsOpen(false), setAppearanceOpen(true))} toursSeen={settings.toursSeen.length > 0} onShowTours={() => changeZen({ toursSeen: [] })} onClose={closeSettings} />}
        {appearanceOpen && themes && (
          <AppearanceDialog
            themeId={settings.themeId}
            mode={cleanThemeMode(settings.themeMode)}
            themes={themes}
            palette={settings.blockPalette}
            uiScale={settings.uiScale}
            onUiScaleChange={setUiScale}
            minute={minute}
            scene={settings.zenScene}
            nights={settings.zenNights}
            draft={themeDraft}
            onDraftChange={setThemeDraft}
            onPick={pickTheme}
            onModeChange={setThemeMode}
            zenTheme={settings.zenTheme}
            onZenThemeChange={setZenTheme}
            onSaveThemes={saveThemes}
            // Appearance opens from Settings, so closing it goes back there.
            onClose={() => (setAppearanceOpen(false), setSettingsOpen(true))}
          />
        )}
      </div>
    </TourContext.Provider>
  )
}
