import { useContext, useEffect, useRef } from 'react'
import type { CalendarClass } from '../../shared/classes'
import { CalendarFiles } from './files'

/** How long a click waits for a second one before it opens the block's details. */
const DOUBLE_MS = 250

/**
 * A click on a block opens its details; a double-click opens what it has: its link in the default browser, or else
 * its first file in the viewer. A block with neither (or cancelled) opens its details at once, without waiting.
 */
export function useOpenOnDouble(openDetails: (item: CalendarClass) => void) {
  const { openFile } = useContext(CalendarFiles)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const hasMaterials = (item: CalendarClass) => !item.cancelled && (item.link !== undefined || (item.files?.length ?? 0) > 0)

  async function fire(item: CalendarClass) {
    if (item.link && (await window.api.openLink(item.link.url).catch(() => false))) return
    for (const path of item.files ?? []) {
      if (await openFile(path, { classOf: { blockId: item.block.id, date: item.date } })) return
    }
    // Nothing could be opened: the details say why (a file not found, a link that failed).
    openDetails(item)
  }

  return {
    click(item: CalendarClass) {
      clearTimeout(timer.current)
      if (!hasMaterials(item)) return openDetails(item)
      timer.current = setTimeout(() => openDetails(item), DOUBLE_MS)
    },
    double(item: CalendarClass) {
      clearTimeout(timer.current)
      if (hasMaterials(item)) void fire(item)
    }
  }
}
