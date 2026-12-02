import { app, type WebContents } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { dataDir } from './store'

/** In the data folder: what went wrong and when, newest last, so a crash can be looked into afterwards. */
const LOG = 'crash-log.txt'
/** The log keeps only its last this many characters. */
const MAX_CHARS = 200_000
/** Errors from one page logged at most this many times per run, so a repeating error can't fill the log. */
const MAX_ERRORS = 40
/** A page that crashes again this soon after being reloaded is left as it is, so it can't reload over and over. */
const RELOAD_GAP_MS = 60_000

let writing: Promise<void> = Promise.resolve()

/** Adds a line to the crash log. Never throws: logging must not be what breaks. */
export function logCrash(line: string): Promise<void> {
  const path = join(dataDir(), LOG)
  const entry = `${new Date().toISOString()} v${app.getVersion()} ${line.replace(/\s+/g, ' ').slice(0, 2000)}\n`
  writing = writing.then(async () => {
    try {
      await fs.mkdir(dataDir(), { recursive: true })
      const old = await fs.readFile(path, 'utf8').catch(() => '')
      await fs.writeFile(path, (old + entry).slice(-MAX_CHARS), 'utf8')
    } catch {
      // Nothing to do: the app carries on without the log.
    }
  })
  return writing
}

/**
 * Watches a window's page: a crash, a freeze and uncaught errors go into the crash log, and a page that crashed is
 * loaded again (it reopens on its screen and tabs), instead of staying blank. `name` says which window it is.
 */
export function watchCrashes(contents: WebContents, name: string): void {
  let lastReload = 0
  let errors = 0
  contents.on('render-process-gone', (_e, details) => {
    void logCrash(`${name}: page crashed (${details.reason}, exit code ${details.exitCode})`)
    if (details.reason === 'clean-exit' || contents.isDestroyed()) return
    if (Date.now() - lastReload < RELOAD_GAP_MS) return
    lastReload = Date.now()
    contents.reload()
  })
  contents.on('unresponsive', () => void logCrash(`${name}: not responding`))
  contents.on('responsive', () => void logCrash(`${name}: responding again`))
  contents.on('console-message', (details) => {
    if (details.level !== 'error' || errors >= MAX_ERRORS) return
    errors++
    void logCrash(`${name}: error: ${details.message} (${details.sourceId}:${details.lineNumber})`)
  })
}
