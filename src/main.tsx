import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { Solo } from './app/Solo'
import { SnipCard } from './app/SnipCard'
import { clickClearsSelection } from './app/clickClearsSelection'

// Dropping a file anywhere else must not make the window navigate to it.
window.addEventListener('dragover', (e) => e.preventDefault())
window.addEventListener('drop', (e) => e.preventDefault())
clickClearsSelection()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* A file pulled out of the tabs into a window of its own shows only that file. */}
    {/* The pop-up after a snip is a small window of its own. */}
    {new URLSearchParams(location.search).has('snipcard') ? <SnipCard /> : new URLSearchParams(location.search).has('popout') ? <Solo /> : <App />}
  </StrictMode>
)
