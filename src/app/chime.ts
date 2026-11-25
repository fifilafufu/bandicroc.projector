/**
 * The app's own notification chime: two soft bell notes made with Web Audio, so no sound file ships with the app.
 * Played when a notification goes out, so it's heard even when Windows keeps its notices quiet (a full-screen game).
 */
let context: AudioContext | null = null

export function playChime(): void {
  try {
    context ??= new AudioContext()
    const ctx = context
    void ctx.resume()
    const at = ctx.currentTime + 0.05
    // E6 then A5: a gentle "ding-dong", each note fading out like a bell.
    for (const [frequency, offset] of [
      [1318.5, 0],
      [880, 0.28]
    ] as const) {
      const tone = ctx.createOscillator()
      const volume = ctx.createGain()
      tone.type = 'sine'
      tone.frequency.value = frequency
      volume.gain.setValueAtTime(0.0001, at + offset)
      volume.gain.exponentialRampToValueAtTime(0.28, at + offset + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, at + offset + 1.1)
      tone.connect(volume).connect(ctx.destination)
      tone.start(at + offset)
      tone.stop(at + offset + 1.2)
    }
  } catch {
    // No sound device: the Windows notice is still there.
  }
}
