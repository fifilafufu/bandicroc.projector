import { useEffect, useState } from 'react'

/**
 * Whether the page is dark as far as light/dark goes. With Mode on System the main process leaves that to Windows,
 * so then this is what Windows is set to (the only time it's used).
 */
export function useWindowsDark(): boolean {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setDark(list.matches)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [])
  return dark
}
