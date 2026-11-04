import { useState } from 'react'
import { BLOCK_COLORS, BUILT_IN_PRESETS, DAY_MINUTES, firstCharacter, parseTime, timeLabel } from '../../shared/blocks'
import type { TimeBlock } from '../../shared/types'
import { weekdayOf } from '../../shared/week'
import { Dialog } from '../components/Dialog'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A block being added (no id yet) or edited. */
export type BlockDraft = Omit<TimeBlock, 'id'> & { id?: string }

const EMOJIS = [...new Set([...BUILT_IN_PRESETS.map((p) => p.emoji), '📚', '✏️', '🧪', '🎵', '🏃', '😴', '⭐'])]

/** The value of a time box: it has no 24:00, so the end of the day is 00:00. */
const timeValue = (minutes: number) => timeLabel(minutes % DAY_MINUTES)

export function BlockDialog({
  draft,
  weekDates,
  onClose,
  onSave,
  onDelete
}: {
  draft: BlockDraft
  /** The dates of the week on screen, Monday first. */
  weekDates: string[]
  onClose: () => void
  onSave: (block: BlockDraft, asPreset: boolean) => void
  onDelete: () => void
}) {
  const [block, setBlock] = useState(draft)
  const [asPreset, setAsPreset] = useState(false)
  const set = (patch: Partial<BlockDraft>) => setBlock((b) => ({ ...b, ...patch }))
  const oneTime = block.date !== undefined
  const ready = block.title.trim() !== '' && block.end > block.start && block.date !== ''

  const colorButton = (color: string) => (
    <button
      key={color}
      type="button"
      className={`color-btn${block.color === color ? ' picked' : ''}`}
      style={{ background: color }}
      onClick={() => set({ color })}
      aria-label={`Colour ${color}`}
      aria-pressed={block.color === color}
    />
  )

  return (
    <Dialog title={draft.id ? 'Edit block' : 'New block'} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onSave({ ...block, title: block.title.trim(), weekday: block.date ? weekdayOf(block.date) : block.weekday }, asPreset)
        }}
      >
        <div className="block-fields">
          <label className="lesson-field block-emoji">
            <span className="field-label">Emoji</span>
            <input className="input" value={block.emoji} onChange={(e) => set({ emoji: firstCharacter(e.target.value) })} aria-label="Emoji" />
          </label>
          <label className="lesson-field lesson-field-title">
            <span className="field-label">Name</span>
            <input className="input" value={block.title} onChange={(e) => set({ title: e.target.value })} autoFocus />
          </label>
        </div>
        <div className="emoji-row">
          {EMOJIS.map((emoji) => (
            <button key={emoji} type="button" className={`emoji-btn${block.emoji === emoji ? ' picked' : ''}`} onClick={() => set({ emoji })} aria-label={`Emoji ${emoji}`}>
              {emoji}
            </button>
          ))}
        </div>
        <div className="lesson-field">
          <span className="field-label">Colourful</span>
          <div className="color-row">{BLOCK_COLORS.colourful.map(colorButton)}</div>
        </div>
        <div className="lesson-field">
          <span className="field-label">Muted</span>
          <div className="color-row">{BLOCK_COLORS.muted.map(colorButton)}</div>
        </div>
        <div className="block-fields">
          {oneTime ? (
            <label className="lesson-field lesson-field-title">
              <span className="field-label">Date</span>
              <input className="input" type="date" value={block.date} onChange={(e) => set({ date: e.target.value })} />
            </label>
          ) : (
            <label className="lesson-field lesson-field-title">
              <span className="field-label">Day</span>
              <select className="input" value={block.weekday} onChange={(e) => set({ weekday: Number(e.target.value) })}>
                {WEEKDAYS.map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="lesson-field">
            <span className="field-label">From</span>
            <input className="input" type="time" value={timeValue(block.start)} onChange={(e) => set({ start: parseTime(e.target.value) ?? block.start })} />
          </label>
          <label className="lesson-field">
            <span className="field-label">To</span>
            <input className="input" type="time" value={timeValue(block.end)} onChange={(e) => set({ end: parseTime(e.target.value) || DAY_MINUTES })} />
          </label>
        </div>
        <p className="helper">
          {oneTime ? 'Shows on this date only.' : 'Repeats every week.'}
          {block.end <= block.start ? ' The end must be after the start.' : ''}
        </p>
        <label className="check-row">
          <input
            type="checkbox"
            checked={oneTime}
            onChange={(e) => {
              if (e.target.checked) set({ date: weekDates[block.weekday] })
              else set({ date: undefined, weekday: block.date ? weekdayOf(block.date) : block.weekday })
            }}
          />
          One-time occasion
        </label>
        <label className="check-row">
          <input type="checkbox" checked={asPreset} onChange={(e) => setAsPreset(e.target.checked)} />
          Also save as a preset
        </label>
        <div className="dialog-actions">
          {draft.id && (
            <button className="btn dialog-action-left" type="button" onClick={onDelete}>
              Delete
            </button>
          )}
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={!ready}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  )
}
