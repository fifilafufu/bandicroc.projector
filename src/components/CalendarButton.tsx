import type { ReactNode } from 'react'
import { CalendarIcon } from './icons'

/**
 * The big Calendar button with the divider under it, on top of Home and of the screen that asks for the main folder.
 * `pill` (the days left to the nearest goal) sits on its right edge, beside what it counts down in.
 */
export function CalendarButton({ onClick, pill }: { onClick: () => void; pill?: ReactNode }) {
  return (
    <>
      <div className="home-calendar-row">
        <button className="card card-clickable home-calendar" onClick={onClick} data-tour="calendar-button">
          <CalendarIcon />
          Calendar
        </button>
        {pill && <div className="home-calendar-pill">{pill}</div>}
      </div>
      <hr className="home-divider" />
    </>
  )
}
