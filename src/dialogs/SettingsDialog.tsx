import { Dialog } from '../components/Dialog'
import { HiddenPath } from '../components/HiddenPath'

export function SettingsDialog({
  mainFolder,
  onChangeFolder,
  onClose
}: {
  mainFolder: string | null
  onChangeFolder: () => void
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
      {/* Interface size, shortcuts and appearance come in PLAN 4.1–4.5. */}
    </Dialog>
  )
}
