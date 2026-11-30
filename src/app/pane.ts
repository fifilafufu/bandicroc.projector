import { createContext, useContext } from 'react'

/** A viewer tab: only the tab on screen listens to keys; one in the background can bring itself forward (to ask about unsaved work). */
export interface Pane {
  active: boolean
  reveal: () => void
}

export const PaneContext = createContext<Pane>({ active: true, reveal: () => undefined })

export const usePane = (): Pane => useContext(PaneContext)
