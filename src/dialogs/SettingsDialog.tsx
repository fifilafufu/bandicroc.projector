import type { ShortcutMap } from '../../shared/shortcuts'
import { UI_SCALES } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { HiddenPath } from '../components/HiddenPath'
import { ShortcutsEditor } from './ShortcutsEditor'

export function SettingsDialog({
  mainFolder,
  notifications,
  uiScale,
  shortcuts,
  onChangeFolder,
  onNotificationsChange,
  onUiScaleChange,
  onShortcutsChange,
  onOpenAppearance,
  onClose
}: {
  mainFolder: string | null
  notifications: boolean
  uiScale: number
  shortcuts: ShortcutMap
  onChangeFolder: () => void
  onNotificationsChange: (on: boolean) => void
  onUiScaleChange: (scale: number) => void
  onShortcutsChange: (shortcuts: ShortcutMap) => void
  onOpenAppearance: () => void
  onClose: () => void
}) {
  return (
    <Dialog title="Settings" onClose={onClose}>
      <label className="setting-row">
        <div className="setting-text">
          <div className="field-label">Interface size</div>
          <div className="helper">Makes everything in the app bigger or smaller.</div>
        </div>
        <select className="input" value={uiScale} onChange={(e) => onUiScaleChange(Number(e.target.value))}>
          {UI_SCALES.map((scale) => (
            <option key={scale} value={scale}>
              {Math.round(scale * 100)}%
            </option>
          ))}
        </select>
      </label>
      <div className="setting-row">
        <div className="setting-text">
          <div className="field-label">Appearance</div>
          <div className="helper">Theme, light or dark, colours, fonts and corner roundness.</div>
        </div>
        <button className="btn btn-small" onClick={onOpenAppearance}>
          Open…
        </button>
      </div>
      <div className="setting-row">
        <div className="setting-text">
          <div className="field-label">Main folder</div>
          <div className="helper">
            {mainFolder ? <HiddenPath path={mainFolder} /> : <code className="path">Not chosen yet</code>}
          </div>
        </div>
        <button className="btn btn-small" onClick={onChangeFolder}>
          Change…
        </button>
      </div>
      <label className="setting-row">
        <div className="setting-text">
          <div className="field-label">Notifications</div>
          <div className="helper">A Windows notification 5 minutes before a class that counts as a lesson. Only while the app is open.</div>
        </div>
        <input type="checkbox" checked={notifications} onChange={(e) => onNotificationsChange(e.target.checked)} />
      </label>
      <ShortcutsEditor shortcuts={shortcuts} onChange={onShortcutsChange} />
    </Dialog>
  )
}

