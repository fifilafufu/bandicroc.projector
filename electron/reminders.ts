import { BrowserWindow, Notification } from 'electron'
import { applyClock, clockNow } from '../shared/clock'
import { followGoal } from '../shared/goals'
import { dueBreakReminders, dueReminders } from '../shared/reminders'
import { loadBlocks, loadClasses, loadGoals, loadSettings } from './store'

const CHECK_EVERY_MS = 20000

/** What was sent since the app started, so each class gets one. */
const sent = new Set<string>()
// A notification that's collected too early loses its click.
const showing = new Set<Notification>()

function show(title: string, body: string): void {
  const notification = new Notification({ title, body })
  const done = () => showing.delete(notification)
  showing.add(notification)
  notification.on('close', done)
  notification.on('failed', done)
  notification.on('click', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win?.isMinimized()) win.restore()
    win?.focus()
    done()
  })
  notification.show()
}

async function check(): Promise<void> {
  const settings = await loadSettings()
  const { notifications, breakNotifications, daysOff, calendarBeginsOn } = settings
  applyClock(settings)
  if ((!notifications && !breakNotifications) || !Notification.isSupported()) return
  const [{ blocks, presets }, classes, goals] = await Promise.all([loadBlocks(), loadClasses(), loadGoals()])
  const all = goals.reduce(followGoal, blocks)
  const now = clockNow()
  const due = [
    ...(notifications ? dueReminders(all, presets, classes, daysOff, now, calendarBeginsOn) : []),
    ...(breakNotifications ? dueBreakReminders(all, classes, daysOff, now, calendarBeginsOn) : [])
  ]
  for (const { key, title, body } of due) {
    if (sent.has(key)) continue
    sent.add(key)
    show(title, body)
  }
}

/** Runs only while the app is open: nothing is left behind when it closes. */
export function startReminders(): void {
  // A failed check just waits for the next one.
  const run = () => void check().catch(() => {})
  run()
  setInterval(run, CHECK_EVERY_MS)
}
