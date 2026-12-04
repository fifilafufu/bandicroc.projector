/**
 * A click on anything that isn't text (a page's empty parts, the background, the top bar) clears the selected text,
 * as it does in other apps; Chromium keeps it there by itself. A click on text starts a new selection as usual.
 * Buttons, fields, menus and dialogs keep it, so Copy, the highlighter and the fill-in tools can still use it.
 */
const keeps = 'button, a, input, textarea, select, label, [contenteditable], [role=button], [role=menu], [role=menuitem], [role=dialog], [role=toolbar], .viewer-toolbar'

export function clickClearsSelection(): void {
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) return
      const target = e.target instanceof Element ? e.target : null
      if (!target || target.closest(keeps)) return
      if (getComputedStyle(target).userSelect !== 'none') return
      selection.removeAllRanges()
    },
    true
  )
}
