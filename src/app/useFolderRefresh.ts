import { useEffect } from 'react'

/** Runs `load` now and again whenever something in the main folder is added, removed or renamed. */
export function useFolderRefresh(load: () => void, deps: React.DependencyList): void {
  useEffect(() => {
    load()
    return window.api.onFolderChanged(load)
    // The caller lists what `load` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
