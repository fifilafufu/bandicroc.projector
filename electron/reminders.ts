import { BrowserWindow, Notification } from 'electron'
import { followGoal } from '../shared/goals'
import { dueReminders } from '../shared/reminders'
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
  const { notifications, daysOff, calendarBeginsOn } = await loadSettings()
  if (!notifications || !Notification.isSupported()) return
  const [{ blocks, presets }, classes, goals] = await Promise.all([loadBlocks(), loadClasses(), loadGoals()])
  for (const { key, title, body } of dueReminders(goals.reduce(followGoal, blocks), presets, classes, daysOff, new Date(), calendarBeginsOn)) {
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
