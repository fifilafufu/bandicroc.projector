import { useCallback, useEffect, useState } from 'react'
import type { Settings } from '../../shared/types'
import { TopBar } from '../components/TopBar'
import { SettingsDialog } from '../dialogs/SettingsDialog'
import { FirstRun } from '../screens/FirstRun'
import { Home } from '../screens/Home'

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [folderMissing, setFolderMissing] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  const onFolderMissing = useCallback(() => setFolderMissing(true), [])

  useEffect(() => {
    window.api.getSettings().then(async (s) => {
      if (s.mainFolder) setFolderMissing((await window.api.checkFolder(s.mainFolder)) !== 'ok')
      setSettings(s)
    })
  }, [])

  async function chooseFolder(path: string) {
    setSettings(await window.api.updateSettings({ mainFolder: path }))
    setFolderMissing(false)
  }

  async function changeFolder() {
    const path = await window.api.pickFolder()
    if (path && (await window.api.checkFolder(path)) === 'ok') await chooseFolder(path)
  }

  // Background colour is already painted; render nothing until settings are read.
  if (!settings) return null

  const showFirstRun = !settings.mainFolder || folderMissing

  return (
    <>
      <TopBar onOpenSettings={() => setSettingsOpen(true)} />
      <main className="shell">
        {showFirstRun ? (
          <FirstRun
            onChosen={chooseFolder}
            notice={folderMissing ? `Folder not found: ${settings.mainFolder}. It may have been moved or renamed. Pick it again.` : undefined}
          />
        ) : (
          <Home mainFolder={settings.mainFolder!} onFolderMissing={onFolderMissing} onChangeFolder={changeFolder} />
        )}
      </main>
      {settingsOpen && (
        <SettingsDialog mainFolder={settings.mainFolder} onChangeFolder={changeFolder} onClose={closeSettings} />
      )}
    </>
  )
}
