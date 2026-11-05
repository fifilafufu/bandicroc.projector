import { Dialog } from '../components/Dialog'
import { HiddenPath } from '../components/HiddenPath'

export function SettingsDialog({
  mainFolder,
  notifications,
  onChangeFolder,
  onNotificationsChange,
  onClose
}: {
  mainFolder: string | null
  notifications: boolean
  onChangeFolder: () => void
  onNotificationsChange: (on: boolean) => void
  onClose: () => void
}) {
  return (
    <Dialog title="Settings" onClose={onClose}>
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
      {/* Interface size, shortcuts and appearance come in PLAN 4.1–4.5. */}
    </Dialog>
  )
}
