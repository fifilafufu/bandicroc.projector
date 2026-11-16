import { shownTitle } from '../../shared/blocks'
import { classTitle } from './blockText'

/** A block's emoji and name. In a block too narrow for words only the emoji is left, as a small place keeps only its dot on a map. */
export function BlockTitle({ block, topic }: { block: { emoji: string; title: string; part?: string }; topic?: string }) {
  return (
    <span className={`block-title${block.emoji ? ' has-emoji' : ''}`}>
      {block.emoji && <span className="block-emoji">{block.emoji} </span>}
      <span className="block-name">{classTitle(shownTitle(block), topic)}</span>
    </span>
  )
}
