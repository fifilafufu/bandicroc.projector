import { describe, expect, it } from 'vitest'
import { contrast } from '../shared/colors'
import { DEFAULT_SETTINGS } from '../shared/types'
import { BOX_BREATH, BREATH_REST, breathSteps, calmLine, cleanBreath, clockHour, dayShift, dayStatus, koiAsleep, KOI_BEDS, KOI_POND, koiSpot, koiSpotApart, koiStep, nowWindow, POND_COLORS, skyBody, skyPhase, SKY_COLORS, windowHours, type Koi } from '../shared/zen'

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
    const others = [{ x: 440, y: 600 }, { x: 240, y: 560 }, { x: 640, y: 660 }, { x: 500, y: 480 }]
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

})

describe('box breathing', () => {
  it('starts with four equal sides', () => {
    expect(BOX_BREATH).toEqual([4, 4, 4, 4])
    expect(DEFAULT_SETTINGS.breath).toEqual(BOX_BREATH)
    expect(breathSteps(BOX_BREATH).map((s) => [s.label, s.seconds])).toEqual([['Breathe in', 4], ['Hold', 4], ['Breathe out', 4], ['Hold', 4]])
  })

  it('stays full on the first hold and empty on the second', () => {
    const [, first, , second] = breathSteps(BOX_BREATH)
    expect(first.size).toBe(1)
    expect(second.size).toBe(BREATH_REST)
  })

  it('takes each side on its own', () => {
    expect(breathSteps([5, 2, 7, 3]).map((s) => s.seconds)).toEqual([5, 2, 7, 3])
  })

  it('leaves out a hold of 0 seconds', () => {
    expect(breathSteps([4, 0, 6, 0]).map((s) => s.label)).toEqual(['Breathe in', 'Breathe out'])
  })

  it('keeps breathing in and out at 1 second at least', () => {
    expect(cleanBreath([0, 0, 0, 0])).toEqual([1, 0, 1, 0])
  })

  it('keeps sides at 20 seconds at most, in whole seconds', () => {
    expect(cleanBreath([99, 4.4, 4.6, 21])).toEqual([20, 4, 5, 20])
  })

  it('goes back to box breathing when the settings file holds something else', () => {
    for (const bad of [undefined, null, 'slow', [4, 4], [1, 2, 3, 4, 5]]) expect(cleanBreath(bad)).toEqual(BOX_BREATH)
    expect(cleanBreath([6, 'x', null, 2])).toEqual([6, 4, 4, 2])
  })
})

describe('zen 2 window', () => {
  it('shows two hours on each side of now', () => {
    expect(nowWindow(at(12, 30))).toEqual({ start: at(10, 30), end: at(14, 30) })
  })

  it('lists the whole hours in it', () => {
    expect(windowHours(nowWindow(at(12, 30)))).toEqual([11, 12, 13, 14])
    expect(windowHours(nowWindow(at(12)))).toEqual([10, 11, 12, 13, 14])
  })

  it('goes on past midnight', () => {
    const hours = windowHours(nowWindow(at(23, 30)))
    expect(hours).toEqual([22, 23, 24, 25])
    expect(hours.map(clockHour)).toEqual([22, 23, 0, 1])
  })

  it('reaches back before midnight', () => {
    const hours = windowHours(nowWindow(at(0, 30)))
    expect(hours).toEqual([-1, 0, 1, 2])
    expect(hours.map(clockHour)).toEqual([23, 0, 1, 2])
  })

  it('counts yesterday and tomorrow from today', () => {
    expect(dayShift('2026-11-07', '2026-11-07')).toBe(0)
    expect(dayShift('2026-11-06', '2026-11-07')).toBe(-1440)
    expect(dayShift('2026-11-08', '2026-11-07')).toBe(1440)
    expect(dayShift('2027-01-01', '2026-12-31')).toBe(1440)
  })
})

describe('koi pond colours', () => {
  it('has readable text on the water at every time of day', () => {
    for (const { sky, ink, ink2 } of Object.values(POND_COLORS)) {
      expect(contrast(ink, sky)).toBeGreaterThanOrEqual(7)
      expect(contrast(ink2, sky)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
