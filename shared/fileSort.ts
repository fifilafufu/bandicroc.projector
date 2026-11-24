import type { FileEntry, FileSort } from './types'

/** Lower case without accents, so "resume" finds "Résumé". */
const fold = (text: string): string => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** The name holds every word of the search, in any order ("bio 3" finds "Biology test 3.pdf"). */
export function matchesSearch(name: string, search: string): boolean {
  const words = fold(search).split(/\s+/).filter(Boolean)
  const target = fold(name)
  return words.every((w) => target.includes(w))
}

const extension = (name: string): string => (name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '')
// As in Explorer: numbers in names count as numbers, so "file 2" comes before "file 10".
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare

/** The files in the chosen order. Ties (same type, same day) fall back to the name, A to Z. */
export function sortFiles(files: FileEntry[], { by, desc }: FileSort): FileEntry[] {
  const key = (a: FileEntry, b: FileEntry): number => {
    switch (by) {
      case 'name':
        return 0
      case 'added':
        return a.added - b.added
      case 'modified':
        return a.modified - b.modified
      case 'size':
        return a.size - b.size
      case 'type':
        return byName(extension(a.name), extension(b.name))
    }
  }
  return [...files].sort((a, b) => {
    const k = key(a, b)
    if (k !== 0) return desc ? -k : k
    const n = byName(a.name, b.name)
    return by === 'name' && desc ? -n : n
  })
}
