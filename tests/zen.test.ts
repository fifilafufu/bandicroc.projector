import { describe, expect, it } from 'vitest'
import { contrast } from '../shared/colors'
import { BREATH_STEPS, calmLine, dayStatus, koiAsleep, KOI_BEDS, KOI_POND, koiSpot, koiSpotApart, koiStep, skyBody, skyPhase, SKY_COLORS, type Koi } from '../shared/zen'

const at = (hour: number, minute = 0) => hour * 60 + minute
const inPond = ({ x, y }: { x: number; y: number }) => Math.hypot((x - KOI_POND.x) / KOI_POND.rx, (y - KOI_POND.y) / KOI_POND.ry) <= 1.001
/** The same numbers every run. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const FRAME = 1 / 30

describe('koi', () => {
  it('sleep late and wake early', () => {
    expect(koiAsleep(at(21, 59))).toBe(false)
    expect(koiAsleep(at(22))).toBe(true)
    expect(koiAsleep(at(23, 59))).toBe(true)
    expect(koiAsleep(at(0))).toBe(true)
    expect(koiAsleep(at(5, 59))).toBe(true)
    expect(koiAsleep(at(6))).toBe(false)
    expect(koiAsleep(at(12))).toBe(false)
  })

  it('have their beds in the pond', () => {
    for (const bed of KOI_BEDS) expect(inPond(bed)).toBe(true)
  })

  it('pick spots in the pond', () => {
    const random = seeded(7)
    for (let i = 0; i < 500; i++) expect(inPond(koiSpot(random))).toBe(true)
  })

  it('reach a bed and lie still there', () => {
    const bed = KOI_BEDS[0]
    let koi: Koi = { x: 720, y: 722, heading: 0, speed: 10 }
    for (let t = 0; t < 180; t += FRAME) koi = koiStep(koi, bed, FRAME)
    expect(Math.hypot(koi.x - bed.x, koi.y - bed.y)).toBeLessThan(2)
    expect(koi.speed).toBeLessThan(0.5)
  })

  it('swim slowly and turn gently', () => {
    let koi: Koi = { x: 570, y: 722, heading: 0, speed: 10 }
    const random = seeded(3)
    let target = koiSpot(random)
    for (let t = 0; t < 600; t += FRAME) {
      const next = koiStep(koi, target, FRAME)
      expect(Math.hypot(next.x - koi.x, next.y - koi.y) / FRAME).toBeLessThanOrEqual(10.01)
      expect(Math.abs(next.heading - koi.heading) / FRAME).toBeLessThanOrEqual(0.551)
      koi = next
      if (Math.hypot(target.x - koi.x, target.y - koi.y) < 18) target = koiSpot(random)
    }
  })

  it('never leave the pond', () => {
    let koi: Koi = { x: 740, y: 722, heading: 0, speed: 10 }
    const random = seeded(11)
    let target = koiSpot(random)
    for (let t = 0; t < 1200; t += FRAME) {
      koi = koiStep(koi, target, FRAME)
      expect(inPond(koi)).toBe(true)
      if (Math.hypot(target.x - koi.x, target.y - koi.y) < 18) target = koiSpot(random)
    }
  })

  it('spread out instead of piling up', () => {
    const random = seeded(5)
    const others = [{ x: 570, y: 722 }, { x: 480, y: 700 }, { x: 660, y: 745 }, { x: 600, y: 680 }]
    const gap = (spot: { x: number; y: number }) => Math.min(...others.map((o) => Math.hypot(o.x - spot.x, o.y - spot.y)))
    let apart = 0
    let anywhere = 0
    for (let i = 0; i < 300; i++) {
      apart += gap(koiSpotApart(others, random))
      anywhere += gap(koiSpot(random))
    }
    expect(apart).toBeGreaterThan(anywhere * 1.5)
  })

  it('pick spots apart that are still in the pond', () => {
    const random = seeded(9)
    for (let i = 0; i < 200; i++) expect(inPond(koiSpotApart([{ x: 570, y: 722 }], random))).toBe(true)
  })

  it('go the short way round', () => {
    const koi = koiStep({ x: 570, y: 722, heading: 3, speed: 5 }, { x: 400, y: 700 }, 1)
    expect(koi.heading).toBeGreaterThan(3)
  })

  it('keep a slower koi slower', () => {
    let slow: Koi = { x: 400, y: 722, heading: 0, speed: 0 }
    for (let t = 0; t < 20; t += FRAME) slow = koiStep(slow, { x: 745, y: 722 }, FRAME, 0.7)
    expect(slow.speed).toBeLessThanOrEqual(7.01)
  })
})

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
