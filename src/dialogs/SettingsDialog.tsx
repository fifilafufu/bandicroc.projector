import { useState } from 'react'
import type { ShortcutMap } from '../../shared/shortcuts'
import { cleanLatitude, LATITUDE_MAX, sunTimes } from '../../shared/sun'
import { timeLabel } from '../../shared/blocks'
import { UI_SCALES, type ZenNights } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { HiddenPath } from '../components/HiddenPath'
import { ResetDialog } from './ResetDialog'
import { ShortcutsEditor } from './ShortcutsEditor'

export function SettingsDialog({
  mainFolder,
  notifications,
  uiScale,
  latitude,
  onLatitudeChange,
  nights,
  onNightsChange,
  shortcuts,
  onChangeFolder,
  onNotificationsChange,
  onUiScaleChange,
  onShortcutsChange,
  onOpenAppearance,
  toursSeen,
  onShowTours,
  onClose
}: {
  mainFolder: string | null
  notifications: boolean
  uiScale: number
  latitude: number
  onLatitudeChange: (latitude: number) => void
  nights: ZenNights
  onNightsChange: (nights: ZenNights) => void
  shortcuts: ShortcutMap
  onChangeFolder: () => void
  onNotificationsChange: (on: boolean) => void
  onUiScaleChange: (scale: number) => void
  onShortcutsChange: (shortcuts: ShortcutMap) => void
  onOpenAppearance: () => void
  /** Some tour was seen already, so there is something to show again. */
  toursSeen: boolean
  onShowTours: () => void
  onClose: () => void
}) {
  // Typed freely, saved when it's a whole number in range.
  const [latText, setLatText] = useState(String(latitude))
  const [resetting, setResetting] = useState(false)
  const sun = sunTimes(new Date(), latitude)
  if (resetting) return <ResetDialog onClose={() => setResetting(false)} />
  return (
    <Dialog title="Settings" onClose={onClose} className="dialog-settings">
      <section className="settings-section">
        <div className="section-title">
          <span>General</span>
        </div>
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Interface size</div>
            <div className="helper">Makes everything in the app bigger or smaller.</div>
          </div>
          <div className="setting-control">
            <select className="input" value={uiScale} onChange={(e) => onUiScaleChange(Number(e.target.value))}>
              {UI_SCALES.map((scale) => (
                <option key={scale} value={scale}>
                  {Math.round(scale * 100)}%
                </option>
              ))}
            </select>
          </div>
        </label>
        <div className="setting-row">
          <div className="setting-text">
            <div className="field-label">Appearance</div>
            <div className="helper">Theme, colours, fonts and corner roundness.</div>
          </div>
          <div className="setting-control">
            <button className="btn btn-small" onClick={onOpenAppearance}>
              Open…
            </button>
          </div>
        </div>
        <div className="setting-row">
          <div className="setting-text">
            <div className="field-label">Tours</div>
            <div className="helper">{toursSeen ? 'Each screen shows its short tour again the next time it opens.' : 'Each screen shows its tour the next time it opens.'}</div>
          </div>
          <div className="setting-control">
            <button className="btn btn-small" onClick={onShowTours} disabled={!toursSeen}>
              Show again
            </button>
          </div>
        </div>
        <div className="setting-row">
          <div className="setting-text">
            <div className="field-label">Main folder</div>
            <div className="helper">{mainFolder ? <HiddenPath path={mainFolder} /> : <code className="path">Not chosen yet</code>}</div>
          </div>
          <div className="setting-control">
            <button className="btn btn-small" onClick={onChangeFolder}>
              Change…
            </button>
          </div>
        </div>
      </section>
      <section className="settings-section">
        <div className="section-title">
          <span>Calendar</span>
        </div>
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Latitude</div>
            <div className="helper">
              When evening comes in the zen scenes and day themes. Today: sunrise {timeLabel(sun.sunrise)}, sunset {timeLabel(sun.sunset)}.
            </div>
          </div>
          <div className="setting-control">
            <input
              className="input"
              type="number"
              min={-LATITUDE_MAX}
              max={LATITUDE_MAX}
              step={1}
              value={latText}
              aria-label="Latitude in degrees, negative for south"
              title="Degrees north; negative for south"
              onChange={(e) => {
                setLatText(e.target.value)
                const value = Number(e.target.value)
                if (e.target.value.trim() !== '' && Number.isInteger(value) && cleanLatitude(value) === value) onLatitudeChange(value)
              }}
              onBlur={() => setLatText(String(latitude))}
            />
            <span className="setting-unit">°N</span>
          </div>
        </label>
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Zen nights</div>
            <div className="helper">How the zen scenes look after sunset. Balmy stays warm and lively: a violet dusk and turquoise water instead of deep blue.</div>
          </div>
          <div className="setting-control">
            <select className="input" value={nights} onChange={(e) => onNightsChange(e.target.value as ZenNights)}>
              <option value="crisp">Crisp</option>
              <option value="balmy">Balmy</option>
            </select>
          </div>
        </label>
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Notifications</div>
            <div className="helper">5 minutes before a class that counts as a lesson, while the app is open.</div>
          </div>
          <div className="setting-control">
            <input type="checkbox" checked={notifications} onChange={(e) => onNotificationsChange(e.target.checked)} />
          </div>
        </label>
      </section>
      <ShortcutsEditor shortcuts={shortcuts} onChange={onShortcutsChange} />
      <section className="settings-section">
        <div className="section-title">
          <span>Reset</span>
        </div>
        <div className="setting-row">
          <div className="setting-text">
            <div className="field-label">Reset everything</div>
            <div className="helper">Deletes all settings, themes, the calendar, goals and My notes, and starts again like a new install. Your original files stay.</div>
          </div>
          <div className="setting-control">
            <button className="btn btn-small btn-danger" onClick={() => setResetting(true)}>
              Reset…
            </button>
          </div>
        </div>
      </section>
    </Dialog>
  )
}

