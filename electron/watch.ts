import { existsSync, watch, type FSWatcher } from 'node:fs'
import { isAbsolute } from 'node:path'
import type { WebContents } from 'electron'

const DEBOUNCE_MS = 300

// One watcher per window: the main folder that window is showing.
const watchers = new Map<number, { path: string; watcher: FSWatcher | null; timer?: NodeJS.Timeout }>()

function stop(id: number): void {
  const entry = watchers.get(id)
  if (!entry) return
  entry.watcher?.close()
  clearTimeout(entry.timer)
  watchers.delete(id)
}

/**
 * Tells the window "folder:changed" whenever anything inside `path` is added, removed or renamed.
 * Bursts (e.g. copying 20 files) are merged into one message.
 */
export function watchMainFolder(contents: WebContents, path: string): void {
  if (watchers.get(contents.id)?.path === path) return
  stop(contents.id)

  const entry: { path: string; watcher: FSWatcher | null; timer?: NodeJS.Timeout } = { path, watcher: null }
  const notify = () => {
    clearTimeout(entry.timer)
    entry.timer = setTimeout(() => {
      if (!contents.isDestroyed()) contents.send('folder:changed')
    }, DEBOUNCE_MS)
  }

  // The folder itself was deleted or became unreadable: stop watching and let the UI show "Folder not found".
  const gone = () => {
    entry.watcher?.close()
    entry.watcher = null
    notify()
  }

  try {
    entry.watcher = watch(path, { recursive: true }, (_event, name) => {
      // On Windows, deleting the watched folder makes Node repeat an event naming the folder itself
      // (an absolute path) in a tight loop. Detect that, otherwise the debounce would never fire.
      if ((!name || isAbsolute(name)) && !existsSync(path)) return gone()
      notify()
    })
    entry.watcher.on('error', gone)
  } catch {
    notify()
  }

  watchers.set(contents.id, entry)
  contents.once('destroyed', () => stop(contents.id))
}
