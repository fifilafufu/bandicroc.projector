import { weekdayOrder } from '../../shared/clock'

const SHORT_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Seven buttons that turn weekdays (0 for Monday) on and off, from the day weeks start on. */
export function WeekdayPicker({ picked, onChange, isLocked }: { picked: number[]; onChange: (picked: number[]) => void; isLocked?: (day: number) => boolean }) {
  return (
    <div className="weekday-row">
      {weekdayOrder().map((day) => {
        const name = SHORT_NAMES[day]
        const on = picked.includes(day)
        return (
          <button
            key={name}
            type="button"
            className={`weekday-chip${on ? ' picked' : ''}`}
            disabled={isLocked?.(day)}
            aria-pressed={on}
            onClick={() => onChange(on ? picked.filter((d) => d !== day) : [...picked, day].sort())}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}
