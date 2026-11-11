import { useState } from 'react'
import type { ShortcutMap } from '../../shared/shortcuts'
import { cleanLatitude, LATITUDE_MAX, sunTimes } from '../../shared/sun'
import { timeLabel } from '../../shared/blocks'
import { UI_SCALES } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { HiddenPath } from '../components/HiddenPath'
import { ShortcutsEditor } from './ShortcutsEditor'

export function SettingsDialog({
  mainFolder,
  notifications,
  uiScale,
  latitude,
  onLatitudeChange,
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
  latitude: number
  onLatitudeChange: (latitude: number) => void
  shortcuts: ShortcutMap
  onChangeFolder: () => void
  onNotificationsChange: (on: boolean) => void
  onUiScaleChange: (scale: number) => void
  onShortcutsChange: (shortcuts: ShortcutMap) => void
  onOpenAppearance: () => void
  onClose: () => void
}) {
  // Typed freely, saved when it's a whole number in range.
  const [latText, setLatText] = useState(String(latitude))
  const sun = sunTimes(new Date(), latitude)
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
          <div className="field-label">Sun: how far north</div>
          <div className="helper">
            Latitude in degrees (south is negative), for when the zen scenes and day themes turn to evening. Today: sunrise {timeLabel(sun.sunrise)}, sunset {timeLabel(sun.sunset)}.
          </div>
        </div>
        <input
          className="input every-days"
          type="number"
          min={-LATITUDE_MAX}
          max={LATITUDE_MAX}
          step={1}
          value={latText}
          onChange={(e) => {
            setLatText(e.target.value)
            const value = Number(e.target.value)
            if (e.target.value.trim() !== '' && Number.isInteger(value) && cleanLatitude(value) === value) onLatitudeChange(value)
          }}
          onBlur={() => setLatText(String(latitude))}
        />
      </label>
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

