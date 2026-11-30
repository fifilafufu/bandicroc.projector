import type { Rotation } from '../../shared/types'
import type { Size } from './zoom'

/** The turned images with this one's turn (left out when straight again). Keyed by path in lower case. */
export function turned(all: Record<string, Rotation>, path: string, turn: Rotation): Record<string, Rotation> {
  const { [path.toLowerCase()]: _old, ...others } = all
  return turn ? { ...others, [path.toLowerCase()]: turn } : others
}

/** The next quarter turn to the right. */
export const nextTurn = (turn: Rotation): Rotation => (((turn + 90) % 360) as Rotation)

/** The size an image takes on screen once turned: a quarter turn swaps width and height. */
export const turnedSize = (image: Size, turn: Rotation): Size => (turn === 90 || turn === 270 ? { width: image.height, height: image.width } : image)
