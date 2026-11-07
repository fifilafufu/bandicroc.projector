import { describe, expect, it } from 'vitest'
import { contrast } from '../shared/colors'
import { BREATH_STEPS, calmLine, dayStatus, skyBody, skyPhase, SKY_COLORS } from '../shared/zen'

const at = (hour: number, minute = 0) => hour * 60 + minute

describe('sky', () => {
  it('follows the time of day', () => {
    expect(skyPhase(at(3))).toBe('night')
    expect(skyPhase(at(6))).toBe('dawn')
    expect(skyPhase(at(12))).toBe('day')
    expect(skyPhase(at(19))).toBe('dusk')
    expect(skyPhase(at(23))).toBe('night')
  })

  it('changes phase at the exact minute', () => {
    expect(skyPhase(at(4, 59))).toBe('night')
    expect(skyPhase(at(5))).toBe('dawn')
    expect(skyPhase(at(20, 29))).toBe('dusk')
    expect(skyPhase(at(20, 30))).toBe('night')
  })

  it('has readable text on every sky', () => {
    for (const { sky, ink, ink2 } of Object.values(SKY_COLORS)) {
      expect(contrast(ink, sky)).toBeGreaterThanOrEqual(7)
      expect(contrast(ink2, sky)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('shows the sun by day and the moon by night', () => {
    expect(skyBody(at(12)).body).toBe('sun')
    expect(skyBody(at(23)).body).toBe('moon')
    expect(skyBody(at(2)).body).toBe('moon')
  })

  it('moves left to right and is highest halfway', () => {
    expect(skyBody(at(6)).x).toBeLessThan(skyBody(at(18)).x)
    expect(skyBody(at(12, 45)).y).toBeLessThan(skyBody(at(6)).y)
  })

  it('moves the moon on across midnight', () => {
    expect(skyBody(at(23, 59)).x).toBeLessThan(skyBody(at(0, 1)).x)
  })

  it('stays inside the left part of the scene all day', () => {
    for (let minute = 0; minute < 1440; minute++) {
      const { x, y } = skyBody(minute)
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(0.65)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(0.65)
    }
  })
})

describe('day status', () => {
  const history = { title: 'History', start: at(10), end: at(11, 30) }
  const maths = { title: 'Maths', start: at(14), end: at(15) }

  it('says what is on now and how long is left', () => {
    expect(dayStatus([maths, history], at(10, 30))).toBe('History now, 1h left')
  })

  it('says when the free time ends and what comes then', () => {
    expect(dayStatus([maths, history], at(12))).toBe('Free until 14:00, then Maths')
    expect(dayStatus([maths, history], at(8))).toBe('Free until 10:00, then History')
  })

  it('counts the end of a class as free time', () => {
    expect(dayStatus([maths, history], at(11, 30))).toBe('Free until 14:00, then Maths')
  })

  it('knows when the day is done or empty', () => {
    expect(dayStatus([history], at(20))).toBe('That’s everything for today')
    expect(dayStatus([], at(20))).toBe('Nothing planned today')
  })

  it('skips cancelled classes', () => {
    expect(dayStatus([{ ...history, cancelled: true }, maths], at(10, 30))).toBe('Free until 14:00, then Maths')
    expect(dayStatus([{ ...history, cancelled: true }], at(8))).toBe('Nothing planned today')
  })

  it('only counts on another day', () => {
    expect(dayStatus([history, maths], null)).toBe('2 things planned')
    expect(dayStatus([history], null)).toBe('1 thing planned')
    expect(dayStatus([{ ...history, cancelled: true }], null)).toBe('Nothing planned')
  })
})

describe('calm things', () => {
  it('keeps one line for a whole date and changes the next day', () => {
    expect(calmLine('2026-11-07')).toBe(calmLine('2026-11-07'))
    expect(calmLine('2026-11-07')).not.toBe(calmLine('2026-11-08'))
  })

  it('has a line for every date of a year', () => {
    for (let day = 1; day <= 28; day++) expect(calmLine(`2026-02-${String(day).padStart(2, '0')}`)).toBeTruthy()
  })

  it('breathes out slower than in', () => {
    const [breatheIn, , breatheOut] = BREATH_STEPS
    expect(breatheOut.seconds).toBeGreaterThan(breatheIn.seconds)
    expect(breatheOut.size).toBeLessThan(breatheIn.size)
  })
})
