import { createPortal } from 'react-dom'

/**
 * Draws something that floats at window coordinates (position: fixed) on the page itself. Inside a glass card or dialog
 * (Aero glass: backdrop-filter) a fixed element is placed from that panel's corner instead of the window's, so a list
 * or a dragged chip would land off to the side.
 */
export const OnPage = ({ children }: { children: React.ReactNode }) => createPortal(children, document.body)
