import { Dialog } from '../components/Dialog'

/** Asks before deleting: Cancel, optionally a smaller choice (which Enter then picks), and the delete itself. */
export function ConfirmDelete({
  title,
  text,
  deleteLabel = 'Delete',
  onlyLabel = 'Only this class',
  onClose,
  onOnlyThis,
  onDelete
}: {
  title: string
  text: string
  deleteLabel?: string
  onlyLabel?: string
  onClose: () => void
  /** Offers the smaller choice, which Enter then picks. */
  onOnlyThis?: () => void
  onDelete: () => void
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="helper">{text}</p>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        {onOnlyThis && (
          <button className="btn" onClick={onOnlyThis} autoFocus>
            {onlyLabel}
          </button>
        )}
        <button className="btn btn-primary" onClick={onDelete} autoFocus={deleteLabel === 'Delete'}>
          {deleteLabel}
        </button>
      </div>
    </Dialog>
  )
}
