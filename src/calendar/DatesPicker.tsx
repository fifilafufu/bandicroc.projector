import { useState } from 'react'
import { addDays } from '../../shared/classes'
import { dayKey } from '../../shared/lessons'
import { BackIcon, CloseIcon, ForwardIcon } from '../components/icons'
import { clockNow, weekdayOrder } from '../../shared/clock'
import { weekPlace } from '../../shared/week'

const DAY_NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const chipDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

const toDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** A month calendar (from the day weeks start on) where clicking a day adds or removes it, with the picked dates as chips under it. */
export function DatesPicker({ picked, onChange }: { picked: string[]; onChange: (picked: string[]) => void }) {
  const today = dayKey(clockNow())
  // The month on screen: the first picked date's, else this one.
  const [month, setMonth] = useState(() => {
    const d = toDate(picked[0] ?? today)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const first = dayKey(month)
  // The first day of the week (Monday or Sunday) on or before the 1st, then six weeks.
  const lead = weekPlace((month.getDay() + 6) % 7)
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead))
  const inMonth = (key: string) => toDate(key).getMonth() === month.getMonth()
  const toggle = (key: string) => onChange(picked.includes(key) ? picked.filter((d) => d !== key) : [...picked, key].sort())
  const step = (months: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + months, 1))

  return (
    <div className="dates-picker" data-tour="block-dates">
      <div className="month-cal">
        <div className="month-head">
          <span className="month-name">{monthName.format(month)}</span>
          <button type="button" className="icon-btn" aria-label="Previous month" title="Previous month" onClick={() => step(-1)}>
            <BackIcon />
          </button>
          <button type="button" className="icon-btn" aria-label="Next month" title="Next month" onClick={() => step(1)}>
            <ForwardIcon />
          </button>
        </div>
        <div className="month-grid" role="grid">
          {weekdayOrder().map((day) => DAY_NAMES[day]).map((name) => (
            <span key={name} className="month-dayname">
              {name}
            </span>
          ))}
          {days.map((key) => {
            const on = picked.includes(key)
            const cls = ['month-day', !inMonth(key) && 'outside', key < today && 'past', key === today && 'today', on && 'picked'].filter(Boolean).join(' ')
            return (
              <button key={key} type="button" className={cls} aria-pressed={on} aria-label={chipDate.format(toDate(key))} onClick={() => toggle(key)}>
                {toDate(key).getDate()}
              </button>
            )
          })}
        </div>
      </div>
      <div className="picked-dates">
        <span className="field-label">{picked.length === 1 ? '1 block' : `${picked.length} blocks`}</span>
        {picked.length === 0 ? (
          <p className="helper">Click days in the calendar to add them.</p>
        ) : (
          <div className="picked-chips">
            {picked.map((key) => (
              <span key={key} className="picked-chip">
                {chipDate.format(toDate(key))}
                <button type="button" aria-label={`Remove ${chipDate.format(toDate(key))}`} title="Remove" onClick={() => toggle(key)}>
                  <CloseIcon />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
