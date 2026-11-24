import { offsetZones, pcTimeZone, zoneOffsetLabel } from '../../shared/clock'

/** "America/New_York" as "America / New York". */
const zoneName = (zone: string) => zone.replace(/_/g, ' ').replace(/\//g, ' / ')

/**
 * The time zone the calendar lives on: the PC's own first, then UTC−12 to UTC+12, west to east. A zone saved
 * before this list (a city such as Europe/Warsaw) stays in it until another is picked.
 */
export function ZonePicker({ value, onChange }: { value: string | null; onChange: (zone: string | null) => void }) {
  const pc = pcTimeZone()
  const zones = offsetZones()
  const older = value !== null && !zones.some((z) => z.zone === value)
  return (
    <select className="input zone-picker" aria-label="My time zone" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">
        PC’s own ({zoneOffsetLabel(pc)}, {zoneName(pc)})
      </option>
      {older && (
        <option value={value}>
          {zoneOffsetLabel(value)} ({zoneName(value)})
        </option>
      )}
      {zones.map((z) => (
        <option key={z.zone} value={z.zone}>
          {z.label} · {z.places}
        </option>
      ))}
    </select>
  )
}
