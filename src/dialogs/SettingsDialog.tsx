import { FONT_NAMES, fontStack, type FontName } from '../../shared/fonts'
import type { ShortcutMap } from '../../shared/shortcuts'
import { UI_SCALES } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { HiddenPath } from '../components/HiddenPath'
import { ShortcutsEditor } from './ShortcutsEditor'

export function SettingsDialog({
  mainFolder,
  notifications,
  uiScale,
  bodyFont,
  headingFont,
  onFontsChange,
  shortcuts,
  onChangeFolder,
  onNotificationsChange,
  onUiScaleChange,
  onShortcutsChange,
  onClose
}: {
  mainFolder: string | null
  notifications: boolean
  uiScale: number
  bodyFont: FontName
  headingFont: FontName
  onFontsChange: (patch: { bodyFont?: FontName; headingFont?: FontName }) => void
  shortcuts: ShortcutMap
  onChangeFolder: () => void
  onNotificationsChange: (on: boolean) => void
  onUiScaleChange: (scale: number) => void
  onShortcutsChange: (shortcuts: ShortcutMap) => void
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
      <FontRow label="Font" helper="The font of the whole app. All fonts are part of the app, so they work offline." value={bodyFont} onChange={(f) => onFontsChange({ bodyFont: f })} />
      <FontRow label="Heading font" helper="The font of titles and card headings." value={headingFont} onChange={(f) => onFontsChange({ headingFont: f })} />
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
      {/* Fonts move into the Appearance dialog with the theme in PLAN 4.5. */}
    </Dialog>
  )
}

function FontRow({ label, helper, value, onChange }: { label: string; helper: string; value: FontName; onChange: (font: FontName) => void }) {
  return (
    <label className="setting-row">
      <div className="setting-text">
        <div className="field-label">{label}</div>
        <div className="helper">{helper}</div>
      </div>
      <select className="input" value={value} style={{ fontFamily: fontStack(value) }} onChange={(e) => onChange(e.target.value as FontName)}>
        {FONT_NAMES.map((font) => (
          <option key={font} value={font} style={{ fontFamily: fontStack(font) }}>
            {font}
          </option>
        ))}
      </select>
    </label>
  )
}
