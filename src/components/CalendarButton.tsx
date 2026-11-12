import { CalendarIcon } from './icons'

/** The big Calendar button with the divider under it, on top of Home and of the screen that asks for the main folder. */
export function CalendarButton({ onClick }: { onClick: () => void }) {
  return (
    <>
      <button className="card card-clickable home-calendar" onClick={onClick} data-tour="calendar-button">
        <CalendarIcon />
        Calendar
      </button>
      <hr className="home-divider" />
    </>
  )
}
