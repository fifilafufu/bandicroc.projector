import { describe, expect, it } from 'vitest'
import { contrast } from '../shared/colors'
import { DEFAULT_SETTINGS } from '../shared/types'
import { BOX_BREATH, BREATH_REST, breathSteps, calmLine, cleanBreath, clockHour, dayShift, dayStatus, koiAsleep, KOI_BEDS, KOI_POND, koiSpot, koiSpotApart, koiStep, nowWindow, skyBody, starsShown, sunShown, windowHours, zenColors, type Koi } from '../shared/zen'
import { blendAt, hexRgb, readableOn } from '../shared/pixel'
import type { ZenNights, ZenScene } from '../shared/types'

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
    expect(dayStatus([maths, history], at(10, 30)).text).toBe('History now, 1h left')
  })

  it('says how long until the next thing, what it is and when', () => {
    expect(dayStatus([maths, history], at(12)).text).toBe('2h until Maths at 14:00')
    expect(dayStatus([maths, history], at(8)).text).toBe('2h until History at 10:00')
    expect(dayStatus([maths, history], at(8, 9)).text).toBe('1h 51 min until History at 10:00')
  })

  it('counts the end of a class as free time', () => {
    expect(dayStatus([maths, history], at(11, 30)).text).toBe('2,5h until Maths at 14:00')
  })

  it('knows when the day is done or empty', () => {
    expect(dayStatus([history], at(20)).text).toBe('That’s everything for today')
    expect(dayStatus([], at(20)).text).toBe('Nothing planned today')
  })

  it('skips cancelled classes', () => {
    expect(dayStatus([{ ...history, cancelled: true }, maths], at(10, 30)).text).toBe('3,5h until Maths at 14:00')
    expect(dayStatus([{ ...history, cancelled: true }], at(8)).text).toBe('Nothing planned today')
  })

  it('says a block finished early is done, the time it freed and what comes next', () => {
    const art = { title: 'Art History', start: at(18), end: at(21), doneAt: at(19, 59) }
    const geography = { title: 'Geography', start: at(21, 30), end: at(22, 30) }
    expect(dayStatus([art, geography], at(20, 29))).toEqual({ text: 'Art History done · 1h 1 min freed up', then: '1h 1 min until Geography at 21:30' })
    expect(dayStatus([art], at(20, 29))).toEqual({ text: 'Art History done · 1h 1 min freed up', then: 'Free for the rest of the day' })
  })

  it('counts a block finished early as on until the tick, and gone after its planned end', () => {
    const art = { title: 'Art History', start: at(18), end: at(21), doneAt: at(19, 59) }
    expect(dayStatus([art], at(19)).text).toBe('Art History now, 2h left')
    expect(dayStatus([art], at(21)).text).toBe('That’s everything for today')
  })

  it('only counts on another day', () => {
    expect(dayStatus([history, maths], null).text).toBe('2 things planned')
    expect(dayStatus([history], null).text).toBe('1 thing planned')
    expect(dayStatus([{ ...history, cancelled: true }], null).text).toBe('Nothing planned')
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

describe('scene colours', () => {
  const SCENES: ZenScene[] = ['forest', 'mountain', 'koi']
  const NIGHTS: ZenNights[] = ['crisp', 'balmy']

  it('keeps the text readable on its plate at every minute of the day, in every scene', () => {
    for (const nights of NIGHTS) {
      for (const scene of SCENES) {
        for (let minute = 0; minute < 1440; minute++) {
          const { plate, ink, ink2 } = zenColors(scene, minute, nights)
          expect(contrast(ink, plate), `${scene} ${nights} at ${minute}`).toBeGreaterThanOrEqual(7)
          expect(contrast(ink2, plate), `${scene} ${nights} at ${minute}`).toBeGreaterThanOrEqual(4.5)
          // The breathing circle's label reads at least as well as the plate's text.
          const { orb } = zenColors(scene, minute, nights)
          expect(contrast(ink, orb), `orb ${scene} ${nights} at ${minute}`).toBeGreaterThanOrEqual(7)
        }
      }
    }
  })

  it('changes slowly: no colour jumps from one minute to the next, also past midnight', () => {
    for (const nights of NIGHTS) {
      for (const scene of SCENES) {
        for (let minute = 0; minute < 1440; minute++) {
          const now = zenColors(scene, minute, nights).scene as Record<string, string>
          const next = zenColors(scene, (minute + 1) % 1440, nights).scene as Record<string, string>
          for (const key of Object.keys(now)) {
            const a = hexRgb(now[key])
            const b = hexRgb(next[key])
            expect(Math.max(...a.map((v, i) => Math.abs(v - b[i]))), `${scene} ${nights} ${key} at ${minute}`).toBeLessThanOrEqual(8)
          }
        }
      }
    }
  })

  it('balmy nights change only the evening and night, and keep the koi water turquoise', () => {
    for (const scene of SCENES) expect(zenColors(scene, at(12, 30), 'balmy')).toEqual(zenColors(scene, at(12, 30)))
    const [r, g, b] = hexRgb((zenColors('koi', at(23), 'balmy').scene as Record<string, string>).water)
    expect(g).toBeGreaterThan(r * 2)
    expect(b).toBeGreaterThan(r * 2)
  })

  it('looks different at noon and at night', () => {
    expect(zenColors('mountain', at(12, 30)).sky).not.toBe(zenColors('mountain', at(1)).sky)
  })
})

describe('blending keyframes', () => {
  const frames = [
    { at: 0, colors: { c: '#000000' } },
    { at: 600, colors: { c: '#ffffff' } }
  ]

  it('is exactly the keyframe on its minute', () => {
    expect(blendAt(frames, 0).c).toBe('#000000')
    expect(blendAt(frames, 600).c).toBe('#ffffff')
  })

  it('is halfway between two keyframes halfway between them', () => {
    expect(blendAt(frames, 300).c).toBe('#808080')
  })

  it('runs from the last keyframe on into the first one after midnight', () => {
    // From 600 (white) to 1440 (black again): 1020 is halfway.
    expect(blendAt(frames, 1020).c).toBe('#808080')
  })
})

describe('readable text', () => {
  it('uses dark text on a light sky and light text on a dark one', () => {
    expect(contrast(readableOn('#e8f0f4').ink, '#000000')).toBeLessThan(2)
    expect(contrast(readableOn('#101626').ink, '#ffffff')).toBeLessThan(2)
  })

  it('leaves a plate that is already readable as it is', () => {
    expect(readableOn('#ffffff').plate).toBe('#ffffff')
  })

  it('darkens or lightens a mid-tone plate only as far as needed', () => {
    const { plate, ink } = readableOn('#7a7f8c')
    expect(plate).not.toBe('#7a7f8c')
    expect(contrast(ink, plate)).toBeGreaterThanOrEqual(7)
  })
})

describe('lamps and sun', () => {
  it('lets the sun shine by day only, and fades it at both ends', () => {
    expect(sunShown(at(12))).toBe(1)
    expect(sunShown(at(1))).toBe(0)
    expect(sunShown(at(5, 30))).toBeGreaterThan(0)
    expect(sunShown(at(5, 30))).toBeLessThan(1)
    expect(sunShown(at(20))).toBeGreaterThan(0)
    expect(sunShown(at(20))).toBeLessThan(1)
  })
})

describe('stars', () => {
  it('show at night and not by day', () => {
    expect(starsShown(at(1))).toBe(1)
    expect(starsShown(at(23))).toBe(1)
    expect(starsShown(at(12))).toBe(0)
  })

  it('fade in after sunset and out before dawn', () => {
    expect(starsShown(at(21))).toBeGreaterThan(0)
    expect(starsShown(at(21))).toBeLessThan(1)
    expect(starsShown(at(5))).toBeGreaterThan(0)
    expect(starsShown(at(5))).toBeLessThan(1)
  })
})
