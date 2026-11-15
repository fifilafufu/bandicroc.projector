import { useEffect, useId, useState } from 'react'
import { DAY_MINUTES, parseLength } from '../../shared/blocks'

export const LENGTHS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 480]

export function lengthLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  if (hours === 0) return `${minutes} minutes`
  if (minutes % 60 !== 0) return `${hours}h ${minutes % 60} minutes`
  return hours === 1 ? '1 hour' : `${hours} hours`
}

const CHOICES = LENGTHS.map(lengthLabel)

/**
 * How long something takes, typed in any way ("40", "1,5h", "2h 40m", "2:40") or picked from the usual lengths.
 * It changes on Enter, on leaving the box or on picking a choice; something it can't read goes back to the length there was.
 */
export function LengthInput({ value, onChange, max = DAY_MINUTES, label = 'How long' }: { value: number; onChange: (minutes: number) => void; max?: number; label?: string }) {
  const id = useId()
  const [text, setText] = useState(lengthLabel(value))
  const [wrong, setWrong] = useState(false)
  useEffect(() => setText(lengthLabel(value)), [value])

  /** Takes the typed length. `keep`: leave a wrong one in the box, marked, instead of going back. */
  const take = (typed: string, keep: boolean) => {
    const minutes = parseLength(typed)
    if (minutes === null || minutes > max) {
      setWrong(keep)
      if (!keep) setText(lengthLabel(value))
      return
    }
    setWrong(false)
    setText(lengthLabel(minutes))
    if (minutes !== value) onChange(minutes)
  }

  return (
    <>
      <input
        className={`input length-input${wrong ? ' wrong' : ''}`}
        list={id}
        value={text}
        aria-label={label}
        aria-invalid={wrong}
        title="Type a length such as 40, 1,5h or 2h 40m, or pick one"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setText(e.target.value)
          setWrong(false)
          if (CHOICES.includes(e.target.value)) take(e.target.value, false)
        }}
        onBlur={() => take(text, false)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          take(text, true)
        }}
      />
      <datalist id={id}>
        {CHOICES.map((choice) => (
          <option key={choice} value={choice} />
        ))}
      </datalist>
    </>
  )
}
