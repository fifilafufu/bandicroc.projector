import { existsSync, watch, type FSWatcher } from 'node:fs'
import { isAbsolute } from 'node:path'
import type { WebContents } from 'electron'

const DEBOUNCE_MS = 300

interface Watching {
  /** The main folders this window is showing, joined, to see whether they changed. */
  key: string
  watchers: FSWatcher[]
  timer?: NodeJS.Timeout
}

// Per window: the main folders it shows.
const windows = new Map<number, Watching>()

function stop(id: number): void {
  const entry = windows.get(id)
  if (!entry) return
  for (const w of entry.watchers) w.close()
  clearTimeout(entry.timer)
  windows.delete(id)
}

/**
 * Tells the window "folder:changed" whenever anything inside one of `paths` is added, removed or renamed.
 * Bursts (e.g. copying 20 files) are merged into one message.
 */
export function watchMainFolders(contents: WebContents, paths: string[]): void {
  const key = paths.join('\n')
  if (windows.get(contents.id)?.key === key) return
  stop(contents.id)

  const entry: Watching = { key, watchers: [] }
  const notify = () => {
    clearTimeout(entry.timer)
    entry.timer = setTimeout(() => {
      if (!contents.isDestroyed()) contents.send('folder:changed')
    }, DEBOUNCE_MS)
  }

  for (const path of paths) {
    try {
      const watcher = watch(path, { recursive: true }, (_event, name) => {
        // On Windows, deleting the watched folder makes Node repeat an event naming the folder itself
        // (an absolute path) in a tight loop. Detect that, otherwise the debounce would never fire.
        if ((!name || isAbsolute(name)) && !existsSync(path)) return gone()
        notify()
      })
      // The folder itself was deleted or became unreadable: stop watching it and let the UI show "Folder not found".
      const gone = () => {
        watcher.close()
        entry.watchers = entry.watchers.filter((w) => w !== watcher)
        notify()
      }
      watcher.on('error', gone)
      entry.watchers.push(watcher)
    } catch {
      notify()
    }
  }

  windows.set(contents.id, entry)
  contents.once('destroyed', () => stop(contents.id))
}
