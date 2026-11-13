import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TourId } from '../../shared/tours'
import { TourContext } from '../tour/Tour'
import type { CalendarView, Category, CategoryView, FileEntry, Settings } from '../../shared/types'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import type { TimeRange } from '../calendar/WeekGrid'
import { CalendarButton } from '../components/CalendarButton'
import { DaysLeftPill } from '../components/DaysLeftPill'
import { HiddenPath } from '../components/HiddenPath'
import { TopBar } from '../components/TopBar'
import { AppearanceDialog } from '../dialogs/AppearanceDialog'
import { SettingsDialog } from '../dialogs/SettingsDialog'
import { cleanThemeMode, nightSide, shownThemeId, themeCss, type Theme, type ThemeMode } from '../../shared/theme'
import { CalendarFiles } from '../calendar/files'
import { fullPath } from '../../shared/folders'
import { CalendarScreen } from '../screens/CalendarScreen'
import { CategoryScreen } from '../screens/CategoryScreen'
import { FirstRun } from '../screens/FirstRun'
import { Home } from '../screens/Home'
import { Viewer } from '../screens/Viewer'
import { cleanShortcuts } from '../../shared/shortcuts'
import { cleanLatitude } from '../../shared/sun'
import { useDayMinute } from './dayClock'
import { pressed, setShortcutMap } from './shortcuts'

/** A viewer opened from a class goes back to the calendar. */
type Screen = { name: 'home' } | { name: 'calendar' } | { name: 'category'; category: Category } | { name: 'viewer'; category: Category; file: FileEntry; notes: boolean; fromCalendar?: boolean }

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [folderMissing, setFolderMissing] = useState(false)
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
  const onFolderMissing = useCallback(() => setFolderMissing(true), [])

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
    window.api.getSettings().then(async (s) => {
      if (s.mainFolder) setFolderMissing((await window.api.checkFolder(s.mainFolder)) !== 'ok')
      setSettings(s)
    })
  }, [])

  const mainFolder = settings?.mainFolder
  useEffect(() => {
    if (mainFolder && !folderMissing) window.api.watchMainFolder(mainFolder)
  }, [mainFolder, folderMissing])

  const goHome = useCallback(() => setScreen({ name: 'home' }), [])

  const goBack = useCallback(() => {
    const leave = () => setScreen((s) => (s.name === 'viewer' ? (s.fromCalendar ? { name: 'calendar' } : { name: 'category', category: s.category }) : { name: 'home' }))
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

  async function chooseFolder(path: string) {
    setSettings(await window.api.updateSettings({ mainFolder: path }))
    setFolderMissing(false)
    setScreen({ name: 'home' })
  }

  async function changeFolder() {
    const path = await window.api.pickFolder()
    if (!path || (await window.api.checkFolder(path)) !== 'ok') return
    // Changing it from the viewer leaves the file, so unsaved marks are asked about first, without Settings in the way.
    const change = () => void chooseFolder(path)
    if (leaveGuard.current?.(change)) setSettingsOpen(false)
    else change()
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

  /** Opens a file of a class (from the main folder on) in the viewer. False when it isn't there. */
  const openClassFile = useCallback(
    async (relative: string): Promise<boolean> => {
      const mainFolder = settings?.mainFolder
      if (!mainFolder) return false
      const path = fullPath(mainFolder, relative)
      const name = relative.split(/[\\/]/)[0]
      const category = { name, path: fullPath(mainFolder, name), fileCount: 0 }
      const sections = await window.api.listCategoryFiles(category.path).catch(() => [])
      const file = sections.flatMap((s) => s.files).find((f) => f.path.toLowerCase() === path.toLowerCase())
      if (!file) return false
      setScreen({ name: 'viewer', category, file, notes: false, fromCalendar: true })
      return true
    },
    [settings?.mainFolder]
  )
  const calendarFiles = useMemo(() => ({ mainFolder: (!folderMissing && settings?.mainFolder) || null, openFile: openClassFile }), [folderMissing, settings?.mainFolder, openClassFile])

  function openFile(category: Category, file: FileEntry, notes: boolean) {
    categoryScroll.current = scrollRef.current?.scrollTop ?? 0
    setScreen({ name: 'viewer', category, file, notes })
  }

  // Background colour is already painted; render nothing until settings are read.
  if (!settings) return null
  // Set while rendering, so tooltips drawn now already show the new keys.
  const shortcuts = cleanShortcuts(settings.shortcuts)
  setShortcutMap(shortcuts)

  // The calendar doesn't use the main folder, so it stays open without one.
  const needsFolder = !settings.mainFolder || folderMissing
  const current: Screen = needsFolder && screen.name !== 'calendar' ? { name: 'home' } : screen
  const showFirstRun = needsFolder && current.name !== 'calendar'

  const topBar = (
    <TopBar
      stat={current.name === 'home' ? <DaysLeftPill onClick={() => setScreen({ name: 'calendar' })} /> : undefined}
      title={current.name === 'viewer' ? `${current.file.name}${current.notes ? ' (notes)' : ''}` : current.name === 'calendar' ? 'Calendar' : undefined}
      back={
        current.name === 'category' || current.name === 'calendar'
          ? { label: 'Home', onClick: goBack }
          : current.name === 'viewer'
            ? { label: current.fromCalendar ? 'Calendar' : current.category.name, onClick: goBack }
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
                  <FirstRun
                    onChosen={chooseFolder}
                    notice={
                      folderMissing ? (
                        <>
                          Folder not found: <HiddenPath path={settings.mainFolder!} />. It may have been moved or renamed. Pick it again.
                        </>
                      ) : undefined
                    }
                  />
                </>
              ) : current.name === 'calendar' ? (
                <CalendarFiles.Provider value={calendarFiles}>
                <CalendarScreen key={plansImported} view={settings.calendarView} onViewChange={setCalendarView} zen={settings} onZenChange={changeZen} range={{ start: settings.calendarStart, end: settings.calendarEnd }} onRangeChange={setCalendarRange} beginsOn={settings.calendarBeginsOn} onBeginsOnChange={setCalendarBeginsOn} daysOff={settings.daysOff} onDaysOffChange={setDaysOff} palette={settings.blockPalette} onPaletteChange={setBlockPalette} onPlanImported={onPlanImported} />
                </CalendarFiles.Provider>
              ) : current.name === 'category' ? (
                <CategoryScreen
                  key={current.category.path}
                  category={current.category}
                  view={settings.categoryView}
                  onViewChange={setCategoryView}
                  onOpenFile={(file, notes) => openFile(current.category, file, notes)}
                  scrollRef={scrollRef}
                  initialScroll={categoryScroll.current}
                  onCategoryGone={goHome}
                />
              ) : (
                <Home mainFolder={settings.mainFolder!} onFolderMissing={onFolderMissing} onChangeFolder={changeFolder} onOpenCategory={openCategory} onOpenCalendar={() => setScreen({ name: 'calendar' })} />
              )}
            </main>
          </div>
        )}
        {settingsOpen && <SettingsDialog mainFolder={settings.mainFolder} notifications={settings.notifications} latitude={cleanLatitude(settings.latitude)} onLatitudeChange={setLatitude} nights={settings.zenNights} onNightsChange={(zenNights) => changeZen({ zenNights })} shortcuts={shortcuts} onChangeFolder={changeFolder} onNotificationsChange={setNotifications} onShortcutsChange={(next) => changeZen({ shortcuts: next })} onOpenAppearance={() => (setSettingsOpen(false), setAppearanceOpen(true))} toursSeen={settings.toursSeen.length > 0} onShowTours={() => changeZen({ toursSeen: [] })} onClose={closeSettings} />}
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
