/** Short message floating over the bottom of the viewer (VISUALS.md: fully rounded, dark translucent). */
export function Toast({ text, error }: { text: string; error?: boolean }) {
  return (
    <div className={`toast${error ? ' error' : ''}`} role="status" aria-live="polite">
      {text}
    </div>
  )
}
