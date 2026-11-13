/** The first-use tours: one per screen, shown the first time it opens (src/tour/). */
export const TOUR_IDS = ['firstRun', 'home', 'category', 'viewer', 'testMode', 'calendar', 'calendarEdit', 'zen', 'appearance', 'starter', 'blockEdit'] as const

export type TourId = (typeof TOUR_IDS)[number]

/**
 * The tours already seen, whatever is in the settings file. A settings file from before the tours, with a main
 * folder already chosen, belongs to someone who knows the app: every tour counts as seen.
 */
export function cleanToursSeen(saved: unknown, mainFolder: unknown): TourId[] {
  if (!Array.isArray(saved)) return typeof mainFolder === 'string' && mainFolder ? [...TOUR_IDS] : []
  return TOUR_IDS.filter((id) => saved.includes(id))
}
