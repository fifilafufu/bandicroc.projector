import { useEffect, useState } from 'react'
import { assignShortcut, DEFAULT_SHORTCUTS, keyName, SHORTCUT_ACTIONS, swapShortcut, type ShortcutId, type ShortcutMap } from '../../shared/shortcuts'

/** What the row being changed shows under it. */
type Waiting = { id: ShortcutId; key?: string; conflict?: ShortcutId; fixed?: string }

const nameOf = (id: ShortcutId) => SHORTCUT_ACTIONS.find((a) => a.id === id)!.name

/** The changeable shortcuts: click a key, press the new one. A key another action has can be swapped. */
export function ShortcutsEditor({ shortcuts, onChange }: { shortcuts: ShortcutMap; onChange: (shortcuts: ShortcutMap) => void }) {
  const [waiting, setWaiting] = useState<Waiting | null>(null)
  const listening = waiting !== null && !waiting.conflict

  // While waiting for a key, it goes here first and nowhere else: not to Esc closing Settings, not to zooming.
  useEffect(() => {
    if (!listening) return
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey) return setWaiting(null)
      const key = keyName(e)
      if (!key) return
      const result = assignShortcut(shortcuts, waiting.id, key)
      if ('map' in result) {
        onChange(result.map)
        setWaiting(null)
      } else if ('conflict' in result) setWaiting({ id: waiting.id, key, conflict: result.conflict })
      else setWaiting({ id: waiting.id, key, fixed: result.fixed })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [listening, waiting, shortcuts, onChange])

  const changed = SHORTCUT_ACTIONS.some((a) => shortcuts[a.id] !== DEFAULT_SHORTCUTS[a.id])

  return (
    <section className="settings-section shortcuts">
      <div className="section-title">
        <span>Keyboard shortcuts</span>
        <span className="section-actions">
          <button className="btn btn-small btn-ghost" onClick={() => onChange(DEFAULT_SHORTCUTS)} disabled={!changed}>
            Reset all
          </button>
        </span>
      </div>
      <p className="helper">Click a key and press the new one. Esc cancels.</p>
      <ul className="shortcut-list">
        {SHORTCUT_ACTIONS.map(({ id, name, where }) => {
          const mine = waiting?.id === id ? waiting : null
          return (
            <li key={id} className="shortcut-row">
              <div className="setting-text">
                <span>{name}</span>
                <span className="helper">{where}</span>
              </div>
              {shortcuts[id] !== DEFAULT_SHORTCUTS[id] ? (
                <button className="btn btn-small btn-ghost" onClick={() => onChange(swapShortcut(shortcuts, id, DEFAULT_SHORTCUTS[id]))} title={`Back to ${DEFAULT_SHORTCUTS[id]}`}>
                  Reset
                </button>
              ) : (
                <span className="shortcut-reset-space" />
              )}
              <button className={`kbd-btn${mine ? ' recording' : ''}`} onClick={() => setWaiting(mine && !mine.conflict ? null : { id })} aria-label={`Change the key for ${name}`}>
                {mine && !mine.conflict ? 'Press a key…' : shortcuts[id] || 'None'}
              </button>
              {mine?.fixed && (
                <p className="shortcut-note" role="alert">
                  <kbd>{mine.key}</kbd> can’t be used. {mine.fixed} Press another key.
                </p>
              )}
              {mine?.conflict && (
                <div className="shortcut-note" role="alert">
                  <span>
                    <kbd>{mine.key}</kbd> is already used by <strong>{nameOf(mine.conflict)}</strong>.
                  </span>
                  <button
                    className="btn btn-small btn-primary"
                    onClick={() => {
                      onChange(swapShortcut(shortcuts, id, mine.key!))
                      setWaiting(null)
                    }}
                  >
                    Swap
                  </button>
                  <button className="btn btn-small" onClick={() => setWaiting(null)}>
                    Cancel
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
