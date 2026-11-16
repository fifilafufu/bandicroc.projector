import { shownTitle } from '../../shared/blocks'

/** A block's emoji, name and topic (History: Mini test 1). The topic is the first thing to go when there's no room. In a block too narrow for words only the emoji is left, as a small place keeps only its dot on a map. */
export function BlockTitle({ block, topic }: { block: { emoji: string; title: string; part?: string }; topic?: string }) {
  return (
    <span className={`block-title${block.emoji ? ' has-emoji' : ''}`}>
      {block.emoji && <span className="block-icon">{block.emoji} </span>}
      <span className="block-name">
        {shownTitle(block)}
        {topic && <span className="block-topic">: {topic}</span>}
      </span>
    </span>
  )
}
