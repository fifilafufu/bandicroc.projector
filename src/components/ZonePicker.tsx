import { useMemo, useRef, useState } from 'react'
import { allTimeZones, pcTimeZone, zoneOffsetLabel } from '../../shared/clock'

const MAX_SHOWN = 120

/** "America/New_York" as "America / New York". */
const zoneName = (zone: string) => zone.replace(/_/g, ' ').replace(/\//g, ' / ')

/**
 * The time zone the calendar lives on: a box that searches every zone the app knows (typed "new york", "warsaw" or
 * "utc-5"), with each zone's offset from UTC now. The first choice is the PC's own.
 */
export function ZonePicker({ value, onChange }: { value: string | null; onChange: (zone: string | null) => void }) {
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState<{ left: number; top: number; width: number } | null>(null)
  const box = useRef<HTMLInputElement>(null)
  const pc = pcTimeZone()
  const zones = useMemo(() => allTimeZones().map((zone) => ({ zone, offset: zoneOffsetLabel(zone) })), [])

  const open = query !== null
  const words = (query ?? '').toLowerCase().replace(/[_/]/g, ' ').split(/\s+/).filter(Boolean)
  const found = zones.filter(({ zone, offset }) => {
    const text = `${zone.toLowerCase().replace(/[_/]/g, ' ')} ${offset.toLowerCase().replace('−', '-')}`
    return words.every((w) => text.includes(w.replace('−', '-')))
  })
  const choices: { zone: string | null; name: string; offset: string }[] = [
    ...(words.length === 0 ? [{ zone: null, name: `PC’s own (${zoneName(pc)})`, offset: zoneOffsetLabel(pc) }] : []),
    ...found.slice(0, MAX_SHOWN).map(({ zone, offset }) => ({ zone, name: zoneName(zone), offset }))
  ]
  const shown = value ? `${zoneName(value)} · ${zoneOffsetLabel(value)}` : `PC’s own (${zoneName(pc)}) · ${zoneOffsetLabel(pc)}`

  const start = () => {
    const r = box.current!.getBoundingClientRect()
    setPlace({ left: r.left, top: r.bottom + 4, width: r.width })
    setQuery('')
    setActive(0)
  }
  const pick = (zone: string | null) => {
    onChange(zone)
    setQuery(null)
    box.current?.blur()
  }

  return (
    <div className="zone-picker">
      <input
        ref={box}
        className="input"
        value={open ? query : shown}
        placeholder="Search, such as New York or UTC-5"
        aria-label="My time zone"
        role="combobox"
        aria-expanded={open}
        onFocus={start}
        onBlur={() => setQuery(null)}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(0, Math.min(choices.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))))
          } else if (e.key === 'Enter' && choices[active]) {
            e.preventDefault()
            pick(choices[active].zone)
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation()
            setQuery(null)
            box.current?.blur()
          }
        }}
      />
      {open && place && (
        <div className="zone-list" role="listbox" style={{ left: place.left, top: place.top, width: place.width }}>
          {choices.length === 0 && <p className="helper">No time zone has that name.</p>}
          {choices.map((c, i) => (
            <button
              key={c.zone ?? 'pc'}
              type="button"
              role="option"
              aria-selected={c.zone === value}
              className={`${i === active ? 'active' : ''}${c.zone === value ? ' picked' : ''}`}
              // Before the box loses focus, which would close the list.
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(c.zone)}
            >
              <span>{c.name}</span>
              <span className="zone-offset">{c.offset}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
