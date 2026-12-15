import { useEffect, useState } from 'react'
import { FONT_NAMES, fontStack, type FontName } from '../../shared/fonts'
import {
  CLASSIC,
  deriveTheme,
  editTheme,
  importedTheme,
  isPresetId,
  RADIUS_MAX,
  RADIUS_MIN,
  savedTheme,
  shownTheme,
  themeAt,
  themeCards,
  themeFor,
  wantsNight,
  withPaletteAccent,
  type Theme,
  type ThemeMode
} from '../../shared/theme'
import { UI_SCALES, type ZenNights, type ZenScene } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { CloseIcon } from '../components/icons'
import { Help } from '../components/Help'
import { Tour } from '../tour/Tour'

const MODES: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' }
]

const COLOR_FIELDS: { key: 'bg' | 'panel' | 'text' | 'accent'; label: string }[] = [
  { key: 'bg', label: 'Background' },
  { key: 'panel', label: 'Panels' },
  { key: 'text', label: 'Text' },
  { key: 'accent', label: 'Accent' }
]

/** Light or dark right now, as the page sees it (Mode and the theme drive it through the main process). */
function useScheme(): 'dark' | 'light' {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setDark(list.matches)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [])
  return dark ? 'dark' : 'light'
}

type Pending = { kind: 'leave'; then: () => void } | { kind: 'delete'; id: string; name: string }

export function AppearanceDialog({
  themeId,
  mode,
  themes,
  palette,
  uiScale,
  onUiScaleChange,
  minute,
  scene,
  nights,
  draft,
  onDraftChange,
  onPick,
  onModeChange,
  zenTheme,
  onZenThemeChange,
  docTheme,
  onDocThemeChange,
  blockTextPanel,
  onBlockTextPanelChange,
  aeroGloss,
  onAeroGlossChange,
  aeroZen,
  onAeroZenChange,
  onSaveThemes,
  onClose
}: {
  themeId: string
  mode: ThemeMode
  themes: Theme[]
  palette: string
  uiScale: number
  onUiScaleChange: (scale: number) => void
  /** The minute of the day that day themes show (the zen Test time while set), and the zen scene they keep apart from. */
  minute: number
  scene: ZenScene
  nights: ZenNights
  /** Unsaved edits, shown live in the app. */
  draft: Theme | null
  onDraftChange: (draft: Theme | null) => void
  onPick: (id: string) => void
  onModeChange: (mode: ThemeMode) => void
  /** While zen is open, the app wears the theme of its scene. */
  zenTheme: boolean
  onZenThemeChange: (on: boolean) => void
  /** Theme follows the document: in the viewer, the app takes the open file's colours. */
  docTheme: boolean
  onDocThemeChange: (on: boolean) => void
  /** Block text in the panel colour on every block. */
  blockTextPanel: boolean
  onBlockTextPanelChange: (on: boolean) => void
  /** Aero glass on every theme. */
  aeroGloss: boolean
  onAeroGlossChange: (on: boolean) => void
  /** Zen draws the glossy Aero scenes on the Aero look. */
  aeroZen: boolean
  onAeroZenChange: (on: boolean) => void
  /** Saves the themes, then picks `pick` if given. */
  onSaveThemes: (themes: Theme[], pick?: string) => Promise<void>
  onClose: () => void
}) {
  const scheme = useScheme()
  const [pending, setPending] = useState<Pending | null>(null)
  const [newName, setNewName] = useState<string | null>(null)
  // Result of the last import or export.
  const [status, setStatus] = useState<string | null>(null)

  const base = themeFor(themeId, themes, scheme)
  // A draft of the other Classic version (Mode changed while editing) isn't the one on screen.
  const current = draft && draft.id === base.id ? draft : base
  const changed = draft !== null && draft.id === base.id
  const isClassic = themeId === CLASSIC || !savedTheme(themeId, themes)
  const builtIn = isPresetId(current.id)
  const hasSavedEdit = builtIn && themes.some((t) => t.id === current.id)
  // As it's shown right now: Classic's version, or a light theme's night version when Mode asks for it.
  const shownNow = (theme: Theme) => withPaletteAccent(isClassic ? themeAt(theme, minute, scene, nights) : shownTheme(theme, minute, wantsNight(mode, scheme === 'dark'), scene, nights), palette)
  // The cards follow Mode at once, whichever theme is picked: Dark and Light by themselves, System by what Windows is set to.
  const previewScheme = mode === 'system' ? scheme : mode
  const previewNight = wantsNight(mode, scheme === 'dark')
  const { adjusted } = deriveTheme(shownNow(current))
  // Only light themes can follow the time of day or take Mode: dark ones already are night themes.
  const lightTheme = !isClassic && !isDarkTheme(current)
  // On Dark the night version shows all day, so following the time of day changes nothing.
  const canFollowDay = lightTheme && mode !== 'dark'
  const hasMode = isClassic || lightTheme

  const edit = (patch: Partial<Theme>) => onDraftChange(editTheme(current, patch))

  /** Leaving unsaved edits asks first. */
  const leave = (then: () => void) => (changed ? setPending({ kind: 'leave', then }) : then())

  const close = () => leave(() => {
    onDraftChange(null)
    onClose()
  })

  async function save() {
    await onSaveThemes([...themes.filter((t) => t.id !== current.id), current])
    onDraftChange(null)
  }

  async function saveAsNew(name: string) {
    const theme: Theme = { ...current, id: `custom-${Date.now()}`, name: name.trim() || 'My theme' }
    await onSaveThemes([...themes, theme], theme.id)
    onDraftChange(null)
    setNewName(null)
  }

  async function exportCurrent() {
    const path = await window.api.exportTheme(current)
    if (path) setStatus(`Exported ${current.name} to ${path.split(/[\\/]/).pop()}.`)
  }

  async function importFile() {
    const read = await window.api.importTheme()
    if (read === 'unreadable') setStatus('That file isn’t a Bandicroc theme.')
    else if (read) {
      const theme = importedTheme(read, themes, `custom-${Date.now()}`)
      await onSaveThemes([...themes, theme], theme.id)
      setStatus(`Imported ${theme.name}.`)
    }
  }

  async function resetToDefault() {
    onDraftChange(null)
    if (hasSavedEdit) await onSaveThemes(themes.filter((t) => t.id !== current.id))
  }

  if (pending?.kind === 'leave') {
    return (
      <Dialog title="Unsaved changes" onClose={() => setPending(null)}>
        <p>Your changes to {current.name} aren't saved yet.</p>
        <div className="dialog-actions">
          <button className="btn dialog-action-left" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button
            className="btn"
            onClick={() => {
              onDraftChange(null)
              setPending(null)
              pending.then()
            }}
          >
            Discard
          </button>
          <button
            className="btn btn-primary"
            autoFocus
            onClick={async () => {
              await save()
              setPending(null)
              pending.then()
            }}
          >
            Save
          </button>
        </div>
      </Dialog>
    )
  }

  if (pending?.kind === 'delete') {
    return (
      <Dialog title="Delete this theme?" onClose={() => setPending(null)}>
        <p>{pending.name} will be deleted. This can't be undone.</p>
        <div className="dialog-actions">
          <button className="btn" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={async () => {
              if (draft?.id === pending.id) onDraftChange(null)
              await onSaveThemes(themes.filter((t) => t.id !== pending.id), themeId === pending.id ? CLASSIC : undefined)
              setPending(null)
            }}
          >
            Delete
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="Appearance" onClose={close} className="dialog-bands dialog-appearance" steady>
      <Tour id="appearance" inDialog />
      <div className="wide-body">
        <div className="wide-col">
          <section className="wide-section">
            <h3 className="wide-label wide-label-row">
              <span>Theme</span>
              <span className="section-actions" data-tour="theme-files">
                <button className="btn btn-small btn-ghost" onClick={() => leave(() => void importFile())}>
                  Import…
                </button>
                <button className="btn btn-small btn-ghost" onClick={() => void exportCurrent()} title={`Save ${current.name} as a file`}>
                  Export…
                </button>
              </span>
            </h3>
            <div className="theme-grid" role="listbox" aria-label="Themes" data-tour="theme-grid">
              {themeCards(themes).map((card) => {
                const shown = themeFor(card.id, themes, previewScheme)
                const look = deriveTheme(withPaletteAccent(shownTheme(draft && draft.id === shown.id ? draft : shown, minute, previewNight, scene, nights), palette)).tokens
                const picked = card.id === themeId || (card.id === CLASSIC && isClassic)
                return (
                  <div key={card.id} className={`theme-card${picked ? ' picked' : ''}`}>
                    <button
                      className="theme-card-pick"
                      role="option"
                      aria-selected={picked}
                      onClick={() => !picked && leave(() => onPick(card.id))}
                      style={{ background: look['--bg'], borderRadius: look['--radius-sm'] }}
                    >
                      <span className="theme-card-panel" style={{ background: look['--surface'], color: look['--text'], borderColor: look['--border'], borderRadius: look['--radius-xs'], fontFamily: look['--font-heading'] }}>
                        Aa
                      </span>
                      <span className="theme-card-accent" style={{ background: look['--accent'] }} />
                    </button>
                    <div className="theme-card-name">
                      <span className="theme-card-label" title={card.name}>
                        {card.name}
                      </span>
                      {card.custom && (
                        <button className="icon-btn icon-btn-small theme-card-delete" title="Delete theme" aria-label={`Delete ${card.name}`} onClick={() => setPending({ kind: 'delete', id: card.id, name: card.name })}>
                          <CloseIcon />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            {status && (
              <p className="helper theme-status" role="status">
                {status}
              </p>
            )}
            {!builtIn && (
              <label className="lesson-field">
                <span className="field-label">Name</span>
                <input className="input" value={current.name} maxLength={40} onChange={(e) => edit({ name: e.target.value })} />
              </label>
            )}
            <div className="wide-two">
              <div className="lesson-field" data-tour="theme-mode">
                <span className="field-label">
                  Mode
                  <Help>
                    {isClassic
                      ? 'Classic has a dark and a light version. System follows Windows.'
                      : lightTheme
                        ? 'Dark shows its night version, Light its day colours. System follows Windows.'
                        : `${current.name} is always dark.`}
                  </Help>
                </span>
                <div className="segmented segmented-fill" role="group" aria-label="Mode">
                  {MODES.map(({ mode: m, label }) => (
                    <button key={m} className={mode === m ? 'active' : ''} disabled={!hasMode} onClick={() => leave(() => onModeChange(m))}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="lesson-field" data-tour="ui-scale">
                <span className="field-label">
                  Interface size<Help>Makes everything in the app bigger or smaller.</Help>
                </span>
                <select className="input" value={uiScale} onChange={(e) => onUiScaleChange(Number(e.target.value))}>
                  {UI_SCALES.map((scale) => (
                    <option key={scale} value={scale}>
                      {Math.round(scale * 100)}%
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
          <section className="wide-section">
            <h3 className="wide-label">{lightTheme && wantsNight(mode, scheme === 'dark') ? 'Colours · day version, shown on Light' : current.followDay ? 'Colours · daytime' : 'Colours'}</h3>
            <div className="wide-four" data-tour="theme-colours">
              {COLOR_FIELDS.map(({ key, label }) => {
                const value = key === 'accent' ? withPaletteAccent(current, palette).accent : current[key]
                return (
                  <label key={key} className="lesson-field">
                    <span className="field-label">{label}</span>
                    <span className="color-field">
                      <input type="color" value={value} onChange={(e) => edit({ [key]: e.target.value })} />
                      <code>{value}</code>
                    </span>
                  </label>
                )
              })}
            </div>
            <label className="check-row" data-tour="theme-colours">
              <input type="checkbox" checked={current.followPalette === true} onChange={(e) => onDraftChange({ ...current, followPalette: e.target.checked })} />
              Accent follows the calendar palette
              <Help>Your calendar palette now is “{palette}” (Calendar → Edit calendar → Colours).</Help>
            </label>
          </section>
        </div>
        <div className="wide-col">
          <section className="wide-section">
            <h3 className="wide-label">Text and shape</h3>
            <div className="wide-two" data-tour="theme-shape">
              <FontField label="Body font" value={current.bodyFont} onChange={(bodyFont) => edit({ bodyFont })} />
              <FontField label="Heading font" value={current.headingFont} onChange={(headingFont) => edit({ headingFont })} />
              <label className="lesson-field">
                <span className="field-label">Corner roundness: {current.radius === 0 ? 'square' : `${current.radius} px`}</span>
                <input type="range" min={RADIUS_MIN} max={RADIUS_MAX} value={current.radius} onChange={(e) => edit({ radius: Number(e.target.value) })} />
              </label>
              <div className="lesson-field">
                <span className="field-label">
                  Document viewer
                  <Help>The toolbar over an open PDF, image or Word file, and the background around its pages. Only the viewer changes, whatever the Mode. Auto is light by day and dark at night.</Help>
                </span>
                <div className="segmented segmented-fill" role="group" aria-label="Document viewer">
                  {(['auto', 'dark', 'light'] as const).map((o) => (
                    <button key={o} className={current.overlay === o ? 'active' : ''} onClick={() => edit({ overlay: o })}>
                      {o === 'auto' ? 'Auto' : o === 'dark' ? 'Dark' : 'Light'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
          <section className="wide-section">
            <h3 className="wide-label">Follows</h3>
            <label className="check-row" data-tour="theme-follow">
              <input type="checkbox" disabled={!canFollowDay} checked={canFollowDay && current.followDay === true} onChange={(e) => onDraftChange({ ...current, followDay: e.target.checked })} />
              Follows the time of day
              <Help>
                {canFollowDay
                  ? mode === 'system'
                    ? 'Dims in the evening and fades to dark around sunset, back around sunrise. With Mode on System, only while Windows is set to light.'
                    : 'Dims in the evening and fades to dark around sunset, back around sunrise.'
                  : isClassic
                    ? 'Only for light themes like Sage or Koi. Classic uses Mode instead.'
                    : lightTheme
                      ? 'Mode is Dark: the night version shows all day.'
                      : `Only for light themes like Sage or Koi. ${current.name} is always dark.`}
              </Help>
            </label>
            <label className="check-row" data-tour="theme-follow">
              <input type="checkbox" checked={zenTheme} onChange={(e) => onZenThemeChange(e.target.checked)} />
              Theme follows the zen scene
              <Help>In zen, the app wears the Koi, Forest or Mountains theme of the scene. Everywhere else it goes back to the theme picked above.</Help>
            </label>
            <label className="check-row" data-tour="theme-follow">
              <input type="checkbox" checked={docTheme} onChange={(e) => onDocThemeChange(e.target.checked)} />
              Theme follows the document
              <Help>While a PDF, image or Word file is open, the app takes its colours (light or dark, as the file is), keeping this theme’s fonts and shape. A black-and-white file gives a black-and-white look. Everywhere else it goes back to the theme picked above.</Help>
            </label>
            <label className="check-row" data-tour="theme-look">
              <input type="checkbox" checked={blockTextPanel} onChange={(e) => onBlockTextPanelChange(e.target.checked)} />
              Block text in the panel colour
              <Help>Every block on the calendar takes the colour of the panels as its text: white on a light theme, dark on a dark one, following the time of day. On pale blocks it can be hard to read. Off, every block has dark text in a shade of its own colour.</Help>
            </label>
            <label className="check-row" data-tour="theme-look">
              <input type="checkbox" checked={aeroGloss} onChange={(e) => onAeroGlossChange(e.target.checked)} />
              Aero glass and gloss on every theme
              <Help>Gives whichever theme is picked the Aero glass panels and glossy buttons, in its own colours and over its own background. The blue sky stays Aero’s own.</Help>
            </label>
            <label className="check-row" data-tour="theme-look">
              <input type="checkbox" checked={aeroZen} onChange={(e) => onAeroZenChange(e.target.checked)} />
              Aero zen scenes
              <Help>With the Aero look, zen shows its smooth glossy scenes. Off, it shows the pixel-art scenes as on every other theme.</Help>
            </label>
          </section>
          {adjusted.length > 0 && (
            <div className="theme-adjusted" data-tour="theme-adjusted">
              <div className="field-label">Adjusted so text stays readable</div>
              {adjusted.map((a) => (
                <div key={a.token} className="helper theme-adjusted-row">
                  <span className="theme-dot" style={{ background: a.from }} /> → <span className="theme-dot" style={{ background: a.to }} />
                  {a.label}: {a.from} → {a.to} ({a.ratio.toFixed(1)}:1{a.reached ? '' : `, ${a.target}:1 can't be reached`})
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {newName !== null ? (
        <form
          className="dialog-actions"
          onSubmit={(e) => {
            e.preventDefault()
            void saveAsNew(newName)
          }}
        >
          <input className="input dialog-action-left" autoFocus value={newName} maxLength={40} placeholder="Name of the new theme" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setNewName(null))} />
          <button type="button" className="btn" onClick={() => setNewName(null)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!newName.trim()}>
            Save as new theme
          </button>
        </form>
      ) : (
        <div className="dialog-actions" data-tour="theme-save">
          <button className="btn dialog-action-left" disabled={!builtIn || (!hasSavedEdit && !changed)} title={builtIn ? undefined : 'Your own themes have no default'} onClick={() => void resetToDefault()}>
            Reset to default
          </button>
          <button className="btn" disabled={!changed} onClick={() => onDraftChange(null)}>
            Reset to my saved theme
          </button>
          <button className="btn" onClick={() => setNewName(`${current.name.replace(/ (dark|light)$/i, '')} copy`)}>
            Save as new theme
          </button>
          <button className="btn btn-primary" disabled={!changed} onClick={() => void save()}>
            Save
          </button>
        </div>
      )}
    </Dialog>
  )
}

const isDarkTheme = (theme: Theme) => deriveTheme(theme).scheme === 'dark'

function FontField({ label, value, onChange }: { label: string; value: FontName; onChange: (font: FontName) => void }) {
  return (
    <label className="theme-field">
      <span className="field-label">{label}</span>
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
