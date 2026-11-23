import { useEffect, useState } from 'react'
import { BOX_BREATH, BREATH_REST, BREATH_SIDES, breathSteps, cleanBreath } from '../../shared/zen'
import { Dialog } from '../components/Dialog'

/** A circle to breathe along with, until it's stopped. */
export function ZenBreath({ seconds, onChange }: { seconds: number[]; onChange: (seconds: number[]) => void }) {
  const [step, setStep] = useState<number | null>(null)
  // The circle first shows at its smallest, so the first breath in grows it too.
  const [grown, setGrown] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const steps = breathSteps(seconds)
  const current = step === null ? null : steps[step % steps.length]

  useEffect(() => {
    if (step === null || !current) return
    const timer = setTimeout(() => setStep((step + 1) % steps.length), current.seconds * 1000)
    return () => clearTimeout(timer)
  }, [step, current?.seconds, steps.length])

  useEffect(() => {
    if (step === null) return setGrown(false)
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)))
    return () => cancelAnimationFrame(frame)
  }, [step === null])

  return (
    <div className="zen-breath" data-tour="breathe">
      {current && (
        <div className="zen-orb-holder">
          <span className="zen-orb" style={{ transform: `scale(${grown ? current.size : BREATH_REST})`, transitionDuration: `${current.seconds}s` }} />
          <span className="zen-orb-label" role="status">
            {current.label}
          </span>
        </div>
      )}
      <button className="btn btn-small" onClick={() => setStep(step === null ? 0 : null)}>
        {step === null ? 'Breathe' : 'Stop'}
      </button>
      <button className="btn btn-small" onClick={() => setChoosing(true)} title="Seconds to breathe in, hold, breathe out and hold">
        Timing {seconds.join('-')}
      </button>
      {choosing && <BreathDialog seconds={seconds} onChange={onChange} onClose={() => setChoosing(false)} />}
    </div>
  )
}

function BreathDialog({ seconds, onChange, onClose }: { seconds: number[]; onChange: (seconds: number[]) => void; onClose: () => void }) {
  return (
    <Dialog title="Breathing" onClose={onClose}>
      <p className="helper">Seconds for each part of the breath: in, hold, out, hold. Box breathing keeps all four the same. A hold of 0 leaves it out.</p>
      {BREATH_SIDES.map(({ label, least }, i) => (
        <label key={i} className="setting-row">
          <span className="field-label">{i === 3 ? 'Hold, empty' : i === 1 ? 'Hold, full' : label}</span>
          <input
            className="input zen-breath-input"
            type="number"
            min={least}
            max={20}
            value={seconds[i]}
            onChange={(e) => onChange(cleanBreath(seconds.map((s, side) => (side === i ? Number(e.target.value) : s))))}
          />
        </label>
      ))}
      <div className="dialog-actions">
        <button className="btn" onClick={() => onChange(BOX_BREATH)}>
          Box breathing (4-4-4-4)
        </button>
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  )
}
