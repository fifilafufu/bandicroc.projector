/** What the second Shift press hides in the zen view: the clock card, the day panel (NOW), both, or nothing. */
export type ZenShiftHides = 'clock' | 'panel' | 'both' | 'none'
export const ZEN_SHIFT_HIDES: readonly ZenShiftHides[] = ['clock', 'panel', 'both', 'none']
/** What the second Shift press hides in the Week view: the week title with its arrows, the countdown pills, both, or nothing. */
export type WeekShiftHides = 'title' | 'pills' | 'both' | 'none'
export const WEEK_SHIFT_HIDES: readonly WeekShiftHides[] = ['title', 'pills', 'both', 'none']

/** The right-click menu's names for each choice. */
export const ZEN_SHIFT_CHOICES: { value: ZenShiftHides; name: string }[] = [
  { value: 'clock', name: 'The clock card' },
  { value: 'panel', name: 'The day panel' },
  { value: 'both', name: 'Both' },
  { value: 'none', name: 'None' }
]
export const WEEK_SHIFT_CHOICES: { value: WeekShiftHides; name: string }[] = [
  { value: 'title', name: 'The week title and arrows' },
  { value: 'pills', name: 'The countdown pills' },
  { value: 'both', name: 'Both' },
  { value: 'none', name: 'None' }
]

/** Shift presses go 0 (all shown), 1, 2, 3 (almost full screen), then back to 0. */
export const FOCUS_LEVELS = 4
export const nextFocus = (level: number): number => (level + 1) % FOCUS_LEVELS

/** What one focus level hides. `tools`: the view buttons; `topBar`: the app's top bar; the rest are the second press's parts. */
export interface FocusHides {
  tools: boolean
  title: boolean
  pills: boolean
  clock: boolean
  panel: boolean
  topBar: boolean
}

/** The second press's choice for each view, as kept in the settings. */
export interface ShiftChoices {
  weekShiftHides: WeekShiftHides
  zenShiftHides: ZenShiftHides
}

/**
 * What is hidden at this level of Shift presses. 1 the view buttons, 2 what the view's choice names (Week: title, pills,
 * both or none; Zen: clock card, day panel, both or none), 3 the top bar. Every level keeps the ones before it.
 */
export function focusHides(level: number, view: 'week' | 'zen', choices: ShiftChoices): FocusHides {
  const second = level >= 2
  const week = view === 'week' && second ? choices.weekShiftHides : 'none'
  const zen = view === 'zen' && second ? choices.zenShiftHides : 'none'
  return {
    tools: level >= 1,
    title: week === 'title' || week === 'both',
    pills: week === 'pills' || week === 'both',
    clock: zen === 'clock' || zen === 'both',
    panel: zen === 'panel' || zen === 'both',
    topBar: level >= 3
  }
}
