/** "Bandicroc plan 1.json", or the next number that no file in the folder has yet. */
export function nextNumberedName(base: string, taken: string[]): string {
  const used = new Set(taken.map((name) => name.toLowerCase()))
  let n = 1
  while (used.has(`${base} ${n}.json`.toLowerCase())) n++
  return `${base} ${n}.json`
}
