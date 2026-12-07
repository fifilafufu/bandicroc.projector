import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileEntry } from '../../shared/types'
import { pressed } from '../app/shortcuts'
import { usePane } from '../app/pane'
import type { Annotations } from './useAnnotations'
import { errorText } from '../app/errorText'
import { useToast } from '../components/Toast'

/** Asked before leaving the viewer. True means it's asking the user first, and calls `proceed` if they agree. */
export type LeaveGuard = (proceed: () => void) => boolean

/** How a file was opened. */
export interface ViewerSession {
  opened: 'original' | 'notes'
  /** Path of the file the marks belong to; `file.path` differs from it when an older copy is the base page. */
  original: string
  leaveGuard: React.RefObject<LeaveGuard | null>
  /** The marks were saved: the tab reopens on its notes from now on. */
  onNotesSaved?: () => void
}

export interface SaveCopy {
  save: (replace?: boolean) => Promise<boolean>
  saving: boolean
  /** Message to show after saving, or null. */
  toast: { text: string; error: boolean } | null
  /** A question for the user: replace existing notes, or what to do with unsaved marks before leaving. */
  ask: { kind: 'replace' } | { kind: 'leave'; proceed: () => void } | null
  closeAsk: () => void
  /** Saving from the original would replace notes saved earlier. */
  replaces: boolean
}

/**
 * Saves the marks of the open file in "My notes" (Save button or Ctrl+S), and guards unsaved marks when leaving.
 */
export function useSaveCopy(file: FileEntry, a: Annotations, session: ViewerSession): SaveCopy {
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useToast<NonNullable<SaveCopy['toast']>>(
    file.path !== session.original ? { text: 'Marks saved with an older version of the app are part of the page now. You can draw over them, but only newer marks can be erased.', error: false } : null
  )
  const [ask, setAsk] = useState<SaveCopy['ask']>(null)
  const [replaces, setReplaces] = useState(session.opened === 'original' && !!file.notes)
  const busy = useRef(false)
  const latest = useRef({ a, ask, replaces })
  latest.current = { a, ask, replaces }

  const save = useCallback(
    async (replace = false) => {
      if (busy.current) return false
      if (latest.current.replaces && !replace) {
        setAsk({ kind: 'replace' })
        return false
      }
      busy.current = true
      setSaving(true)
      try {
        // Close a text box still being typed in, and let its text reach the marks before saving them.
        ;(document.activeElement as HTMLElement | null)?.blur()
        await new Promise((r) => setTimeout(r, 0))
        const { a } = latest.current
        await window.api.saveNotes(session.original, a.marks, session.opened === 'notes')
        a.markSaved(a.marks)
        setReplaces(false)
        session.onNotesSaved?.()
        setToast({ text: 'Saved to My notes', error: false })
        return true
      } catch (e) {
        // Electron prefixes IPC errors with where they came from; keep only the message.
        const message = errorText(e)
        setToast({ text: `Couldn’t save: ${message}`, error: true })
        return false
      } finally {
        busy.current = false
        setSaving(false)
      }
    },
    [session.original, session.opened, session.onNotesSaved]
  )

  // The save key (Ctrl+S unless changed) saves, also while typing in a text box (caught before the box keeps the key to itself). Only in the tab on screen.
  const pane = usePane()
  const paneRef = useRef(pane)
  paneRef.current = pane
  useEffect(() => {
    if (!pane.active) return
    const onKey = (e: KeyboardEvent) => {
      if (!pressed(e, 'save')) return
      e.preventDefault()
      save()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [save, pane.active])

  // Leaving the file or closing the app with unsaved marks asks first.
  useEffect(() => {
    const guard = session.leaveGuard
    guard.current = (proceed) => {
      if (latest.current.ask) return true
      if (!latest.current.a.unsaved) return false
      setAsk({ kind: 'leave', proceed })
      return true
    }
    let closing = false
    const onClose = (e: BeforeUnloadEvent) => {
      if (closing || !guard.current?.(() => {
        closing = true
        window.close()
      })) return
      // A tab in the background comes forward, so its question can be seen.
      if (!paneRef.current.active) paneRef.current.reveal()
      e.preventDefault()
      e.returnValue = false
    }
    window.addEventListener('beforeunload', onClose)
    return () => {
      guard.current = null
      window.removeEventListener('beforeunload', onClose)
    }
  }, [session.leaveGuard])

  const closeAsk = useCallback(() => setAsk(null), [])

  return { save, saving, toast, ask, closeAsk, replaces }
}
