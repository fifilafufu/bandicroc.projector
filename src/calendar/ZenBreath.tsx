import { useEffect, useState } from 'react'
import { BREATH_STEPS } from '../../shared/zen'

const REST_SIZE = BREATH_STEPS[BREATH_STEPS.length - 1].size

/** A circle to breathe along with, until it's stopped. */
export function ZenBreath() {
  const [step, setStep] = useState<number | null>(null)
  // The circle first shows at its smallest, so the first breath in grows it too.
  const [grown, setGrown] = useState(false)
  const current = step === null ? null : BREATH_STEPS[step]

  useEffect(() => {
    if (step === null) return
    const timer = setTimeout(() => setStep((step + 1) % BREATH_STEPS.length), BREATH_STEPS[step].seconds * 1000)
    return () => clearTimeout(timer)
  }, [step])

  useEffect(() => {
    if (step === null) return setGrown(false)
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)))
    return () => cancelAnimationFrame(frame)
  }, [step === null])

  return (
    <div className="zen-breath">
      {current && (
        <div className="zen-orb-holder">
          <span className="zen-orb" style={{ transform: `scale(${grown ? current.size : REST_SIZE})`, transitionDuration: `${current.seconds}s` }} />
          <span className="zen-orb-label" role="status">
            {current.label}
          </span>
        </div>
      )}
      <button className="btn btn-small" onClick={() => setStep(step === null ? 0 : null)}>
        {step === null ? 'Breathe' : 'Stop'}
      </button>
    </div>
  )
}
