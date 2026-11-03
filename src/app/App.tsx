import { useCallback, useEffect, useRef, useState } from 'react'
import type { Category, CategoryView, FileEntry, Settings } from '../../shared/types'
import { HiddenPath } from '../components/HiddenPath'
import { TopBar } from '../components/TopBar'
import { SettingsDialog } from '../dialogs/SettingsDialog'
import { CategoryScreen } from '../screens/CategoryScreen'
import { FirstRun } from '../screens/FirstRun'
import { Home } from '../screens/Home'
import { Viewer } from '../screens/Viewer'

type Screen = { name: 'home' } | { name: 'category'; category: Category } | { name: 'viewer'; category: Category; file: FileEntry }

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [folderMissing, setFolderMissing] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const scrollRef = useRef<HTMLElement>(null)
  // Scroll position of the category list, restored when coming back from the viewer.
  const categoryScroll = useRef(0)
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  const onFolderMissing = useCallback(() => setFolderMissing(true), [])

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
    setScreen((s) => (s.name === 'viewer' ? { name: 'category', category: s.category } : { name: 'home' }))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (settingsOpen) return
      if (e.key === 'Escape' || (e.altKey && e.key === 'ArrowLeft')) goBack()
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
    if (path && (await window.api.checkFolder(path)) === 'ok') await chooseFolder(path)
  }

  async function setCategoryView(categoryView: CategoryView) {
    setSettings(await window.api.updateSettings({ categoryView }))
  }

  async function setPdfSidebar(pdfSidebar: boolean) {
    setSettings((s) => s && { ...s, pdfSidebar })
    setSettings(await window.api.updateSettings({ pdfSidebar }))
  }

  function openCategory(category: Category) {
    categoryScroll.current = 0
    setScreen({ name: 'category', category })
  }

  function openFile(category: Category, file: FileEntry) {
    categoryScroll.current = scrollRef.current?.scrollTop ?? 0
    setScreen({ name: 'viewer', category, file })
  }

  // Background colour is already painted; render nothing until settings are read.
  if (!settings) return null

  const showFirstRun = !settings.mainFolder || folderMissing
  const current: Screen = showFirstRun ? { name: 'home' } : screen

  const topBar = (
    <TopBar
      title={current.name === 'viewer' ? current.file.name : undefined}
      back={
        current.name === 'category'
          ? { label: 'Home', onClick: goBack }
          : current.name === 'viewer'
            ? { label: current.category.name, onClick: goBack }
            : undefined
      }
      onOpenSettings={() => setSettingsOpen(true)}
    />
  )

  return (
    <div className="app">
      {topBar}
      {current.name === 'viewer' ? (
        <Viewer file={current.file} pdfSidebar={settings.pdfSidebar} onPdfSidebarChange={setPdfSidebar} />
      ) : (
        <div className="screen" ref={scrollRef as React.RefObject<HTMLDivElement>}>
          <main className="shell">
            {showFirstRun ? (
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
            ) : current.name === 'category' ? (
              <CategoryScreen
                key={current.category.path}
                category={current.category}
                view={settings.categoryView}
                onViewChange={setCategoryView}
                onOpenFile={(file) => openFile(current.category, file)}
                scrollRef={scrollRef}
                initialScroll={categoryScroll.current}
                onCategoryGone={goHome}
              />
            ) : (
              <Home mainFolder={settings.mainFolder!} onFolderMissing={onFolderMissing} onChangeFolder={changeFolder} onOpenCategory={openCategory} />
            )}
          </main>
        </div>
      )}
      {settingsOpen && <SettingsDialog mainFolder={settings.mainFolder} onChangeFolder={changeFolder} onClose={closeSettings} />}
    </div>
  )
}
