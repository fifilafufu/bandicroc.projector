/** What the second Shift press hides in the zen view: the clock card, the day panel (NOW), or both. */
export type ZenShiftHides = 'clock' | 'panel' | 'both'
export const ZEN_SHIFT_HIDES: readonly ZenShiftHides[] = ['clock', 'panel', 'both']

/** Shift presses go 0 (all shown), 1, 2, 3 (almost full screen), then back to 0. */
export const FOCUS_LEVELS = 4
export const nextFocus = (level: number): number => (level + 1) % FOCUS_LEVELS

/** What one focus level hides. `tools`: the view buttons; `head`: the week's title and countdowns; `topBar`: the app's top bar. */
export interface FocusHides {
  tools: boolean
  head: boolean
  clock: boolean
  panel: boolean
  topBar: boolean
}

/**
 * What is hidden at this level of Shift presses. Week: 1 the buttons row, 2 the week title and countdowns, 3 the top bar.
 * Zen: 1 the glass bar, 2 the clock card, the day panel or both (`zenHides`), 3 the top bar. Every level keeps the ones before it.
 */
export function focusHides(level: number, view: 'week' | 'zen', zenHides: ZenShiftHides): FocusHides {
  const second = level >= 2
  return {
    tools: level >= 1,
    head: view === 'week' && second,
    clock: view === 'zen' && second && zenHides !== 'panel',
    panel: view === 'zen' && second && zenHides !== 'clock',
    topBar: level >= 3
  }
}
