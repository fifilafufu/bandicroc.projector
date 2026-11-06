import { useSyncExternalStore } from 'react'

function onResize(changed: () => void): () => void {
  window.addEventListener('resize', changed)
  return () => window.removeEventListener('resize', changed)
}

/** Screen pixels per CSS pixel. It changes with the interface size, which also fires a resize. */
export function usePixelRatio(): number {
  return useSyncExternalStore(onResize, () => window.devicePixelRatio || 1)
}
