import { useMemo, useState } from 'react'
import { BUILT_IN_PRESETS } from '../../shared/blocks'
import { EMOJI_GROUPS, findEmojis, type Emoji } from './emojis'

const QUICK_EMOJIS = [...new Set([...BUILT_IN_PRESETS.map((p) => p.emoji), '📚', '✏️', '🧪', '🎵', '🏃', '😴', '⭐'])]

/** Leaves out emojis made of several parts that this Windows draws side by side instead of as one. */
function drawnAsOne(emojis: Emoji[]): Emoji[] {
  const context = document.createElement('canvas').getContext('2d')!
  context.font = '16px "Segoe UI Emoji"'
  const limit = context.measureText('😀').width * 1.5
  return emojis.filter((e) => context.measureText(e.emoji).width < limit)
}

/** A row of common emojis, which opens to all of them. */
export function EmojiChooser({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  const [open, setOpen] = useState(false)

  function choose(emoji: string) {
    onChange(emoji)
    setOpen(false)
  }

  const button = (emoji: string, name = emoji) => (
    <button key={emoji} type="button" className={`emoji-btn${value === emoji ? ' picked' : ''}`} onClick={() => choose(emoji)} title={name} aria-label={`Emoji ${name}`}>
      {emoji}
    </button>
  )

  return (
    <>
      <div className="emoji-row">
        {QUICK_EMOJIS.map((emoji) => button(emoji))}
        <button type="button" className="btn btn-small emoji-more" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Fewer emojis' : 'All emojis'}
        </button>
        <button type="button" className="btn btn-small emoji-clear" onClick={() => choose('')} disabled={!value}>
          Clear
        </button>
      </div>
      {open && <EmojiPanel button={button} onChoose={choose} />}
    </>
  )
}

function EmojiPanel({ button, onChoose }: { button: (emoji: string, name: string) => React.ReactNode; onChoose: (emoji: string) => void }) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(0)
  const searching = query.trim() !== ''
  const emojis = useMemo(() => drawnAsOne(searching ? findEmojis(query) : EMOJI_GROUPS[group].emojis), [searching, query, group])

  return (
    <div className="emoji-panel">
      <input
        className="input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          // Enter takes the first match instead of saving the form.
          e.preventDefault()
          if (searching && emojis[0]) onChoose(emojis[0].emoji)
        }}
        placeholder="Search emojis, such as telescope"
        aria-label="Search emojis"
        autoFocus
      />
      {!searching && (
        <div className="emoji-tabs">
          {EMOJI_GROUPS.map(({ name, icon }, i) => (
            <button key={name} type="button" className={`emoji-btn${group === i ? ' picked' : ''}`} onClick={() => setGroup(i)} title={name} aria-label={name} aria-pressed={group === i}>
              {icon}
            </button>
          ))}
        </div>
      )}
      <div className="emoji-grid">
        {emojis.map(({ emoji, name }) => button(emoji, name))}
        {emojis.length === 0 && <p className="helper">No emoji has that name.</p>}
      </div>
    </div>
  )
}
