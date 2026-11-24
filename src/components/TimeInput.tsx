import { useEffect, useRef, useState } from 'react'
import { clockSettings, clockValue, parseClock, timeLabel } from '../../shared/clock'

const DAY = 24 * 60
const STEP = 15

/**
 * A time box that shows and takes times as Settings → Calendar → Time says (13:00 or 1:00 PM), in place of the
 * browser's own time box, which only follows Windows. Its value is always "HH:MM" (24-hour, 00:00 for midnight), as
 * a time box's is; it takes "13:30", "1330", "1:30 pm", "1pm" or "9". Arrow up and down step 15 minutes.
 */
export function TimeInput({
  value,
  onChange,
  className = 'input',
  ...rest
}: {
  value: string
  onChange: (value: string) => void
  className?: string
  'aria-label'?: string
  autoFocus?: boolean
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
}) {
  const shown = (v: string) => {
    const minutes = parseClock(v)
    return minutes === null ? '' : timeLabel(minutes % DAY)
  }
  const [text, setText] = useState(() => shown(value))
  const focused = useRef(false)
  // A value set from outside (or a step) shows at once, unless it's what is being typed.
  useEffect(() => {
    if (!focused.current || parseClock(text) !== parseClock(value)) setText(shown(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const send = (minutes: number) => onChange(clockValue(((minutes % DAY) + DAY) % DAY))

  return (
    <input
      {...rest}
      className={`${className} time-input`}
      type="text"
      inputMode="text"
      size={clockSettings().timeFormat === '12h' ? 8 : 5}
      placeholder={timeLabel(13 * 60)}
      value={text}
      onFocus={(e) => {
        focused.current = true
        e.target.select()
      }}
      onBlur={() => {
        focused.current = false
        setText(shown(value))
      }}
      onChange={(e) => {
        setText(e.target.value)
        if (e.target.value.trim() === '') return onChange('')
        const minutes = parseClock(e.target.value)
        if (minutes !== null) send(minutes)
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault()
          const now = parseClock(value) ?? 0
          const step = e.key === 'ArrowUp' ? STEP : -STEP
          const next = Math.round((now + step) / STEP) * STEP
          send(next)
          setText(timeLabel(((next % DAY) + DAY) % DAY))
        }
        rest.onKeyDown?.(e)
      }}
    />
  )
}
