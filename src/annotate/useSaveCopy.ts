import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileEntry } from '../../shared/types'

const TOAST_MS = 3500

export interface SaveCopy {
  save: () => void
  saving: boolean
  /** Message to show after saving, or null. */
  toast: { text: string; error: boolean } | null
}

/**
 * Saves the open file with its marks as a copy in "My notes" (Save button or Ctrl+S). `build` makes the copy's bytes
 * from the original's; the original itself is only read.
 */
export function useSaveCopy(file: FileEntry, build: (original: Uint8Array) => Promise<Uint8Array>): SaveCopy {
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<SaveCopy['toast']>(null)
  const busy = useRef(false)
  const buildRef = useRef(build)
  buildRef.current = build

  const save = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    try {
      // Close a text box still being typed in, and let its text reach the marks before building the copy.
      ;(document.activeElement as HTMLElement | null)?.blur()
      await new Promise((r) => setTimeout(r, 0))
      const copy = await buildRef.current(await window.api.readFile(file.path))
      const shown = await window.api.saveNoteCopy(file.path, copy)
      setToast({ text: `Saved to ${shown}`, error: false })
    } catch (e) {
      // Electron prefixes IPC errors with where they came from; keep only the message.
      const message = String((e as Error).message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
      setToast({ text: `Couldn’t save: ${/EBUSY|EPERM/.test(message) ? 'the copy is open in another program. Close it and try again.' : message}`, error: true })
    } finally {
      busy.current = false
      setSaving(false)
    }
  }, [file.path])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  // Ctrl+S saves, also while typing in a text box (caught before the box keeps the key to itself).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.code !== 'KeyS') return
      e.preventDefault()
      save()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [save])

  return { save, saving, toast }
}
