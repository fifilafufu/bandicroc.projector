import { Dialog } from '../components/Dialog'
import { WeekdayPicker } from './WeekdayPicker'

/** Which weekdays are off. Changes apply straight away. */
export function DaysOffDialog({ daysOff, onChange, onClose }: { daysOff: number[]; onChange: (daysOff: number[]) => void; onClose: () => void }) {
  const lastWorkingDay = daysOff.length === 6
  return (
    <Dialog title="Days off" onClose={onClose}>
      <WeekdayPicker
        picked={daysOff}
        onChange={onChange}
        isLocked={(day) => lastWorkingDay && !daysOff.includes(day)}
      />
      <p className="helper">Blocks that repeat every few days skip these days and count working days only. Pick none if every day is a working day. Blocks on chosen weekdays stay where they are.</p>
      <div className="dialog-actions">
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  )
}
