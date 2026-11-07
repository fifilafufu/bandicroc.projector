import { DEFAULT_SHORTCUTS, isShortcut, releasesShortcut, withShortcut, type ShortcutId, type ShortcutMap } from '../../shared/shortcuts'

// The keys in use. App sets them from the settings, and every key handler reads them when a key is pressed, so a change works at once.
let current: ShortcutMap = DEFAULT_SHORTCUTS

export function setShortcutMap(map: ShortcutMap): void {
  current = map
}

/** This key press is the action's shortcut. */
export const pressed = (e: KeyboardEvent, id: ShortcutId): boolean => isShortcut(current, id, e)

/** This key going up ends the held action. */
export const released = (e: KeyboardEvent, id: ShortcutId): boolean => releasesShortcut(current, id, e)

/** A button's tooltip with its key: "Undo (Ctrl+Z)". */
export const tip = (id: ShortcutId, text: string): string => withShortcut(current, id, text)
