import { Dialog } from '../components/Dialog'
import { Toast } from '../components/Toast'
import type { SaveCopy } from './useSaveCopy'

const REPLACE_WARNING = 'This file already has notes. Saving replaces them with the marks on this page.'

/** The toast after saving, and the questions asked before replacing notes or leaving with unsaved marks. */
export function SaveStatus({ copy }: { copy: SaveCopy }) {
  const { ask, closeAsk, toast } = copy

  async function saveAndLeave(proceed: () => void) {
    if (await copy.save(true)) {
      closeAsk()
      proceed()
    }
  }

  return (
    <>
      {toast && <Toast text={toast.text} error={toast.error} />}
      {ask?.kind === 'replace' && (
        <Dialog title="Replace your notes?" onClose={closeAsk}>
          <p className="helper">{REPLACE_WARNING} To keep them, cancel and open the notes version instead.</p>
          <div className="dialog-actions">
            <button className="btn" onClick={closeAsk}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                closeAsk()
                copy.save(true)
              }}
            >
              Replace
            </button>
          </div>
        </Dialog>
      )}
      {ask?.kind === 'leave' && (
        <Dialog title="Save your marks?" onClose={closeAsk}>
          <p className="helper">{copy.replaces ? REPLACE_WARNING : 'Your latest marks aren’t saved to My notes yet.'}</p>
          <div className="dialog-actions">
            <button className="btn" onClick={closeAsk}>
              Cancel
            </button>
            <button
              className="btn"
              onClick={() => {
                closeAsk()
                ask.proceed()
              }}
            >
              Discard
            </button>
            <button className="btn btn-primary" onClick={() => saveAndLeave(ask.proceed)} disabled={copy.saving}>
              Save
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
