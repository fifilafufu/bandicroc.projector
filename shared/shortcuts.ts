/** The keyboard shortcuts that can be changed in Settings. `also` keys work too, but only while the action has its default key. */
export const SHORTCUT_ACTIONS = [
  { id: 'back', name: 'Go back', where: 'Category screen, viewer, calendar', key: 'Alt+Left' },
  { id: 'zoomIn', name: 'Zoom in', where: 'Viewer', key: '+', also: ['='] },
  { id: 'zoomOut', name: 'Zoom out', where: 'Viewer', key: '-' },
  { id: 'fit', name: 'Fit to window', where: 'Viewer', key: '0' },
  { id: 'actualSize', name: 'Actual size (100%)', where: 'Viewer', key: '1' },
  { id: 'undo', name: 'Undo', where: 'Notes mode, calendar', key: 'Ctrl+Z' },
  { id: 'redo', name: 'Redo', where: 'Notes mode, calendar', key: 'Ctrl+Y', also: ['Ctrl+Shift+Z'] },
  { id: 'save', name: 'Save your notes', where: 'Notes mode', key: 'Ctrl+S' },
  { id: 'pan', name: 'Move the page (hold)', where: 'Notes mode', key: 'Space' },
  { id: 'zenWeek', name: 'Switch Zen and Week', where: 'Calendar', key: 'Z' },
  { id: 'topBar', name: 'Hide or show the top bar (tabs, Home, settings)', where: 'Calendar, viewer', key: 'T' },
  { id: 'rotate', name: 'Turn the image a quarter to the right', where: 'Viewer (images)', key: 'R' },
  { id: 'onePage', name: 'One page at a time, or all pages in one scroll', where: 'Viewer (PDF)', key: 'P' },
  { id: 'fileCalendar', name: 'Switch between the file and the Calendar', where: 'Viewer, calendar', key: 'C' },
  { id: 'nextTab', name: 'Next file tab', where: 'Everywhere with tabs open', key: 'Ctrl+Tab', also: ['Ctrl+PageDown'] },
  { id: 'prevTab', name: 'Previous file tab', where: 'Everywhere with tabs open', key: 'Ctrl+Shift+Tab', also: ['Ctrl+PageUp'] },
  { id: 'snip', name: 'Snip a part of the screen', where: 'Over every program while the app is open (Ctrl or Alt, not both)', key: 'Ctrl+Shift+S' }
] as const

export type ShortcutId = (typeof SHORTCUT_ACTIONS)[number]['id']
/** The key of each action. An empty key means the action has none. */
export type ShortcutMap = Record<ShortcutId, string>

/** Keys that stay as they are, and why. */
const FIXED: Record<string, string> = {
  Escape: 'Esc closes dialogs and goes back.',
  Enter: 'Enter opens and confirms.',
  Tab: 'Tab moves between buttons and fields.',
  Delete: 'Delete removes what is selected.',
  Backspace: 'Backspace removes what is selected.',
  Left: 'The arrow keys scroll and move the page.',
  Right: 'The arrow keys scroll and move the page.',
  Up: 'The arrow keys scroll and move the page.',
  Down: 'The arrow keys scroll and move the page.',
  'Ctrl+C': 'Ctrl+C copies.',
  'Ctrl+V': 'Ctrl+V pastes.',
  'Ctrl+X': 'Ctrl+X cuts.',
  'Ctrl+A': 'Ctrl+A selects everything.',
  'Ctrl+F': 'Ctrl+F searches the folder, or the PDF on screen.',
  'Ctrl+R': 'Ctrl+R reloads the window, which would lose unsaved marks.',
  'Ctrl+Shift+R': 'Ctrl+Shift+R reloads the window, which would lose unsaved marks.',
  'Ctrl+Shift+I': 'Ctrl+Shift+I opens the developer tools.',
  'Ctrl+W': 'Ctrl+W closes the file tab on screen (the window when none is).',
  'Ctrl+F4': 'Ctrl+F4 closes the file tab on screen.',
  'Ctrl+T': 'Ctrl+T goes Home to pick a file for a new tab.',
  'Ctrl+M': 'Ctrl+M minimises the window.',
  'Ctrl+0': 'Ctrl+0 resets the window zoom.',
  'Ctrl+-': 'Ctrl+- zooms the whole window.',
  'Ctrl+=': 'Ctrl+= zooms the whole window.',
  'Ctrl++': 'Ctrl++ zooms the whole window.',
  F11: 'F11 switches full screen.',
  'Alt+F4': 'Alt+F4 closes the app.'
}

export const DEFAULT_SHORTCUTS = Object.fromEntries(SHORTCUT_ACTIONS.map((a) => [a.id, a.key])) as ShortcutMap

const action = (id: ShortcutId) => SHORTCUT_ACTIONS.find((a) => a.id === id)!

/** Why this key can't be used for a shortcut, or null if it can. */
export function fixedReason(key: string): string | null {
  return FIXED[key] ?? null
}

/**
 * The snip key works over every program, so it must have Ctrl or Alt (a plain key would be taken from all of them),
 * but not both: Ctrl+Alt is AltGr, which types letters such as ś on a Polish keyboard.
 */
const ANYWHERE: readonly string[] = ['snip']
const fitsAnywhere = (key: string): boolean => {
  const mods = key.split('+').slice(0, -1)
  return mods.includes('Ctrl') !== mods.includes('Alt')
}
const fitsAction = (id: string, key: string): boolean => !key || !ANYWHERE.includes(id) || fitsAnywhere(key)

interface KeyPress {
  key: string
  code: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

const ARROWS: Record<string, string> = { ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down' }
const MODIFIERS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'OS'])

/**
 * A key press written the way shortcuts are kept: "Ctrl+Shift+Z", "Alt+Left", "+", "Space".
 * Letters go by where they sit on the keyboard, so they work in any layout; a sign goes by the sign, without Shift.
 * Null for a modifier on its own, or with the Windows key.
 */
export function keyName(e: KeyPress): string | null {
  if (e.metaKey || MODIFIERS.has(e.key)) return null
  let main: string
  if (/^Key[A-Z]$/.test(e.code)) main = e.code.slice(3)
  else if (e.code === 'Space') main = 'Space'
  else if (ARROWS[e.key]) main = ARROWS[e.key]
  else if (e.key.length === 1) main = e.key.toUpperCase()
  else if (e.key === 'Unidentified' || e.key === 'Dead') return null
  else main = e.key
  const sign = main.length === 1 && !/[A-Z]/.test(main)
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && !sign && 'Shift', main].filter(Boolean).join('+')
}

/** The key without its modifiers: "Ctrl+Shift+Z" is "Z". */
export const mainKey = (key: string): string => (key.endsWith('++') ? '+' : key.split('+').pop()!)

/** Every key that does this action now. */
export function keysOf(map: ShortcutMap, id: ShortcutId): string[] {
  const { key, also } = action(id) as { key: string; also?: readonly string[] }
  if (!map[id]) return []
  return map[id] === key && also ? [map[id], ...also] : [map[id]]
}

/** The action that uses this key, apart from `except`. */
export function usedBy(map: ShortcutMap, key: string, except?: ShortcutId): ShortcutId | null {
  return SHORTCUT_ACTIONS.find((a) => a.id !== except && keysOf(map, a.id).includes(key))?.id ?? null
}

export const isShortcut = (map: ShortcutMap, id: ShortcutId, e: KeyPress): boolean => {
  const name = keyName(e)
  return name !== null && keysOf(map, id).includes(name)
}

/** Letting go of the key of a held action, whatever modifiers are down by then. */
export const releasesShortcut = (map: ShortcutMap, id: ShortcutId, e: KeyPress): boolean => {
  const name = keyName({ ...e, ctrlKey: false, altKey: false, shiftKey: false })
  return name !== null && keysOf(map, id).some((key) => mainKey(key) === name)
}

/** The keys with this one changed, or what's in the way: another action, or a key that stays fixed. */
export function assignShortcut(map: ShortcutMap, id: ShortcutId, key: string): { map: ShortcutMap } | { conflict: ShortcutId } | { fixed: string } {
  const fixed = fixedReason(key)
  if (fixed) return { fixed }
  if (!fitsAction(id, key)) return { fixed: 'It works over every program, so it needs Ctrl or Alt, but not both (Ctrl+Alt is AltGr, which types letters such as ś).' }
  const conflict = usedBy(map, key, id)
  if (conflict) return { conflict }
  return { map: { ...map, [id]: key } }
}

/** Gives `id` the key, and the action that had it gets the key `id` had. */
export function swapShortcut(map: ShortcutMap, id: ShortcutId, key: string): ShortcutMap {
  const other = usedBy(map, key, id)
  // The snip key never gets a key without Ctrl or Alt in a swap: it's left without one instead.
  return other ? { ...map, [id]: key, [other]: fitsAction(other, map[id]) ? map[id] : '' } : { ...map, [id]: key }
}

/** Keys that can be used, whatever is in the settings file: missing or broken ones are the default, and no key does two things. */
export function cleanShortcuts(value: unknown): ShortcutMap {
  const saved = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const map = { ...DEFAULT_SHORTCUTS }
  // All at once, so keys that were swapped stay swapped.
  const changed = SHORTCUT_ACTIONS.map((a) => a.id).filter((id) => {
    const key = saved[id]
    return typeof key === 'string' && key !== map[id] && (key === '' || (!fixedReason(key) && fitsAction(id, key)))
  })
  for (const id of changed) map[id] = saved[id] as string
  // A changed key that another action also has goes back to its default, or to none if that's taken too.
  const clashes = (id: ShortcutId) => keysOf(map, id).some((key) => usedBy(map, key, id) !== null)
  for (let pass = 0; pass < SHORTCUT_ACTIONS.length; pass++) {
    const clashing = changed.find((id) => map[id] !== DEFAULT_SHORTCUTS[id] && clashes(id))
    if (!clashing) break
    map[clashing] = DEFAULT_SHORTCUTS[clashing]
    if (clashes(clashing)) map[clashing] = ''
  }
  return map
}

/** "Undo (Ctrl+Z)", or just the name when the action has no key. */
export function withShortcut(map: ShortcutMap, id: ShortcutId, text: string): string {
  return map[id] ? `${text} (${map[id]})` : text
}
