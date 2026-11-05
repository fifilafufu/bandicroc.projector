import groups from 'unicode-emoji-json/data-by-group.json'

export interface Emoji {
  emoji: string
  name: string
}

/** Windows 10 draws newer emojis as an empty box. */
const NEWEST_VERSION = 12.1
/** Windows shows country and region flags as letters. */
const COUNTRY_FLAG = /[\u{1F1E6}-\u{1F1FF}\u{E0061}-\u{E007A}]/u
/** The tab of each group, in the order of the data. */
const GROUP_ICONS = ['😀', '👋', '🐻', '🍎', '✈️', '⚽', '💡', '🔣', '🏁']

export const EMOJI_GROUPS = groups.map(({ name, emojis }, i) => ({
  name,
  icon: GROUP_ICONS[i],
  emojis: emojis.filter((e) => Number(e.emoji_version) <= NEWEST_VERSION && !COUNTRY_FLAG.test(e.emoji)).map(({ emoji, name }): Emoji => ({ emoji, name }))
}))

/** The emojis with every typed word in their name. */
export function findEmojis(query: string): Emoji[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return EMOJI_GROUPS.flatMap((g) => g.emojis).filter((e) => words.every((word) => e.name.includes(word)))
}
