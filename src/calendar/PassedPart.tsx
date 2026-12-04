/** The part of a block that is over, from its top down to the now line (all of it once it has ended): its colour is
 *  drained to grey, then washed toward the panel, leaving only the coloured left edge (.block-passed). */
export function PassedPart({ share }: { share: number }) {
  if (share <= 0) return null
  const height = `${share * 100}%`
  return (
    <>
      <span className="block-passed" aria-hidden style={{ height }} />
      <span className="block-passed wash" aria-hidden style={{ height }} />
    </>
  )
}
