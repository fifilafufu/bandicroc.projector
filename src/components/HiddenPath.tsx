import { useState } from 'react'
import { EyeIcon, EyeOffIcon } from './icons'

const MASK = '••••••••••••'

/** A folder path shown as dots until the eye button is clicked, so it isn't visible when sharing the screen. */
export function HiddenPath({ path }: { path: string }) {
  const [shown, setShown] = useState(false)
  return (
    <span className="hidden-path">
      <code className="path" aria-label={shown ? undefined : 'Folder path (hidden)'}>
        {shown ? path : MASK}
      </code>
      <button
        className="icon-btn icon-btn-small"
        onClick={() => setShown(!shown)}
        title={shown ? 'Hide folder path' : 'Show folder path'}
        aria-label={shown ? 'Hide folder path' : 'Show folder path'}
        aria-pressed={shown}
      >
        {shown ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </span>
  )
}
