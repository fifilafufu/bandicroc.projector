import type { CalendarClass } from '../../shared/classes'
import { Dialog } from '../components/Dialog'

export type DeleteChoice = 'only' | 'weekday' | 'from' | 'all'

const weekdayName = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long' })
}

/**
 * Deleting repeating blocks: only the ones in hand, their weekday from here on, all days from here on, or all of
 * them in every week. Enter picks the smallest choice.
 */
export function DeleteBlocksDialog({ items, title, weekdayOk, onChoose, onClose }: { items: CalendarClass[]; title: string; weekdayOk: boolean; onChoose: (choice: DeleteChoice) => void; onClose: () => void }) {
  const one = items.length === 1
  const day = one ? weekdayName(items[0].date) : ''
  const choices: { choice: DeleteChoice; label: string; text: string }[] = [
    { choice: 'only', label: one ? 'Only this block' : 'Only these blocks', text: one ? 'Removes just this one; the others stay.' : 'Removes just the selected ones; the others stay.' },
    ...(weekdayOk
      ? [{ choice: 'weekday' as const, label: one ? `Every ${day} from here on` : 'Their weekdays from here on', text: one ? `Removes this one and every later ${day}. Other days and earlier weeks stay.` : 'Removes these and every later one on the same weekday. Other days and earlier ones stay.' }]
      : []),
    { choice: 'from', label: 'All days from here on', text: one ? 'Removes this one and every later one, on every day. Earlier ones stay.' : 'Removes these and every later one of their blocks, on every day. Earlier ones stay.' },
    { choice: 'all', label: 'All of them', text: 'Removes the whole block from every week, earlier ones too. One-time blocks among them go with any choice.' }
  ]
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="delete-choices">
        {choices.map((c, i) => (
          <button key={c.choice} type="button" className={`btn delete-choice${c.choice === 'all' ? ' btn-danger' : ''}`} onClick={() => onChoose(c.choice)} autoFocus={i === 0}>
            <span className="delete-choice-label">{c.label}</span>
            <span className="delete-choice-text">{c.text}</span>
          </button>
        ))}
      </div>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  )
}
