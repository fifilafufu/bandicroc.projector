import { useOpenOnDouble } from './useOpenOnDouble'
import { PassedNet } from './PassedNet'
import { useEffect, useState } from 'react'
import { countsAsLesson, showsAsBreak, coveredCancelled, layoutDay, timeLabel, shownTitle, cutsTime } from '../../shared/blocks'
import { addDays, advanceClass, breakBlocks, doneEarlyAt, classesInWeek, changeClass, insideKeys, hasPassed, isoAt, lateClass, lateText, lateTimes, passedShare, type CalendarClass } from '../../shared/classes'
import { blockShades, blockVars, goalColor } from '../../shared/colors'
import { daysLeftText, goalsInWeek, goalsToShow, goalTimeText } from '../../shared/goals'
import { dayKey, dayLabel, nextProgress } from '../../shared/lessons'
import type { Goal, Settings, TimeBlock, ZenScene, ZenZoom } from '../../shared/types'
import { hourLabel, hourMarks, weekDays } from '../../shared/week'
import { moonSky } from '../../shared/moon'
import { cleanLatitude, sunClock } from '../../shared/sun'
import { calmLine, cleanBreath, clockHour, dayShift, dayStatus, nowWindow, skyBodies, windowHours, zenColors, type SceneColors } from '../../shared/zen'
import { useTestClock, tickStamp } from '../app/dayClock'
import { BackIcon, FileIcon, FlipIcon, ForwardIcon, LinkIcon } from '../components/icons'
import { fileName, useGoalFile } from './files'
import { Toast, UndoToast, UNDO_TOAST_MS, useToast } from '../components/Toast'
import { dialogOpen, isTyping, useWindowKeys } from '../app/keys'
import { pressed } from '../app/shortcuts'
import { ClassDetails } from './ClassDetails'
import { PixelScene } from './PixelScene'
import { AeroScene } from './AeroScene'
import { aeroZenColors, type AeroColors } from '../../shared/aeroZen'
import { ProgressCircle } from './ProgressCircle'
import { useBlocks } from './useBlocks'
import { shownTopic, slideFiles } from '../../shared/folders'
import { blockName, classTitle } from './blockText'
import { BreakBands, breaksText, type InsideBlock } from './BreakBands'
import { BlockTitle } from './BlockTitle'
import { DoneEarlyTail } from './DoneEarlyTail'
import { PassedPart, passedMinute } from './PassedPart'
import { useNow } from '../app/dayClock'
import type { TimeRange } from '../../shared/week'
import { TestClock } from './TestClock'
import { ZenBreath } from './ZenBreath'
import { Tour } from '../tour/Tour'
import { BlockBody, NOW_MOVED } from './BlockBody'
import { TimeDialog } from './TimeDialog'
import { ZEN_SHIFT_CHOICES, type FocusHides } from '../../shared/focus'
import { ShiftHideMenu, useShiftHideMenu } from './ShiftHideMenu'

interface Span {
  start: number
  end: number
}

export type ZenSettings = Pick<Settings, 'zenScene' | 'zenZoom' | 'zenNights' | 'zenFlip' | 'zenShiftHides' | 'weekShiftHides' | 'breath' | 'latitude'>

const ZOOMS: { zoom: ZenZoom; name: string; text: string }[] = [
  { zoom: 'day', name: 'Zen 1', text: 'The whole day' },
  { zoom: 'now', name: 'Zen 2', text: 'Two hours before and after now, moving with the time' }
]
const SCENES: { scene: ZenScene; name: string }[] = [
  { scene: 'forest', name: 'Forest' },
  { scene: 'mountain', name: 'Mountains' },
  { scene: 'koi', name: 'Koi' }
]

/** Today, Tomorrow, Yesterday, or the name of the weekday. */
function dayTitle(date: string, daysFromToday: number): string {
  if (daysFromToday === 0) return 'Today'
  if (daysFromToday === 1) return 'Tomorrow'
  if (daysFromToday === -1) return 'Yesterday'
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { weekday: 'long' })
}

/** One day of the calendar in a quiet scene, only to look at. Classes can still be opened and marked. */
export function ZenDay({ hides, range, beginsOn, daysOff, palette, zen, glossy = false, onZenChange, onShowWeek, onShowYear, onShowMonth }: { /** Parts hidden by Shift (shared/focus.ts). */ hides: FocusHides; range: TimeRange; beginsOn: string | null; daysOff: number[]; palette: string; zen: ZenSettings; /** The Aero theme is on: smooth glossy scenes instead of pixel art. */ glossy?: boolean; onZenChange: (patch: Partial<ZenSettings>) => void; onShowWeek: () => void; onShowYear: () => void; onShowMonth: () => void }) {
  const { data, classes, changeClasses, goals, failed, undo, redo } = useBlocks(daysOff)
  /** What a circle choice, a Did change or a Bring back just did, with Undo. */
  const [undoNote, setUndoNote] = useToast<string>(null, UNDO_TOAST_MS)
  // Ctrl+Z and Ctrl+Y take back and redo ticks here too, as on the Calendar.
  useWindowKeys((e) => {
    if (isTyping(e) || dialogOpen()) return
    const back = pressed(e, 'undo')
    if (!back && !pressed(e, 'redo')) return
    e.preventDefault()
    if (back) undo()
    else redo()
  })
  const goalFile = useGoalFile()
  const [dayOffset, setDayOffset] = useState(0)
  const [details, setDetails] = useState<CalendarClass | null>(null)
  const opener = useOpenOnDouble(setDetails)
  const [showingTime, setShowingTime] = useState(false)
  /** Test time and Test date (dev only, TestClock). */
  const { testMinute, testDate } = useTestClock()
  const now = useNow()
  /** Right-click on the clock card or the day panel: what the second Shift hides. */
  const hideMenu = useShiftHideMenu()
  // Blocks look again where the now line crosses them, as it moves (before the early return: hooks keep their order).
  const minuteNowAll = testMinute ?? now.getHours() * 60 + now.getMinutes()
  useEffect(() => {
    window.dispatchEvent(new Event(NOW_MOVED))
  }, [minuteNowAll])

  if (!data) return null

  const closeUp = zen.zenZoom === 'now'
  // Zen 2 is about right now, so it's always today.
  const daysFromToday = closeUp ? 0 : dayOffset
  const today = dayKey(now)
  const date = addDays(today, daysFromToday)
  const [year, month, day] = date.split('-').map(Number)
  const minuteNow = testMinute ?? now.getHours() * 60 + now.getMinutes()
  const isToday = date === today
  const blank = !closeUp && beginsOn !== null && date < beginsOn
  const first = range.start * 60
  const last = range.end * 60
  const hours = hourMarks(range.start, range.end)
  const inRange = ({ start, end }: Span) => start < last && end > first
  const started = (shownOn: string) => !beginsOn || shownOn >= beginsOn

  const presets = data.presets
  const presetColors = new Map(presets.map((p) => [p.title, p.color]))
  const colored = (block: TimeBlock) => {
    return blockVars(blockShades(presetColors.get(block.title) ?? block.color, palette))
  }
  const alertColor = goalColor(palette)
  const alertStyle = blockVars(alertColor)

  // Zen 2 can reach past midnight on either side, so it looks at the days next to today too.
  const dates = closeUp ? [addDays(today, -1), today, addDays(today, 1)] : weekDays(new Date(year, month - 1, day)).map(dayKey)
  const allItems = blank ? [] : classesInWeek(data.blocks, classes, daysOff, dates).filter((c) => started(c.shownOn))
  const allGoals = blank ? [] : goalsInWeek(goals, dates).filter((g) => started(g.goal.date))
  const items = allItems.filter((c) => c.shownOn === date)
  const dayGoals = allGoals.filter((g) => g.goal.date === date)

  const win = nowWindow(minuteNow)
  /** A time counted from today's midnight, the way the window counts. */
  const inWindow = (span: Span, shownOn: string) => {
    const shift = dayShift(shownOn, today)
    return { start: span.start + shift, end: span.end + shift }
  }
  const touchesWindow = ({ start, end }: Span) => start < win.end && end > win.start
  // A cancelled class with another block over it hides here, as it does outside Edit calendar.
  const covered = coveredCancelled([
    ...allItems.map((c) => ({ id: c.key, day: c.shownOn, start: c.start, end: c.end, cancelled: c.cancelled, asBreak: showsAsBreak(c.block, presets) })),
    ...allGoals.map((g) => ({ id: `goal:${g.goal.id}`, day: g.goal.date, start: g.start, end: g.end }))
  ])
  const onScreen = (closeUp ? allItems.filter((c) => touchesWindow(inWindow(c, c.shownOn))) : items.filter(inRange)).filter((c) => !covered.has(c.key))
  // Blocks shown as a break inside a longer block are bands in it, not blocks beside it.
  const breakHosts = breakBlocks(onScreen, (c) => showsAsBreak(c.block, presets))
  const inside = insideKeys(breakHosts)
  const shown = onScreen.filter((c) => !inside.has(c.key))
  const bandsIn = (item: CalendarClass): InsideBlock[] =>
    (breakHosts.get(item.key) ?? []).map((c) => ({ key: c.key, name: shownTitle(c.block), emoji: c.block.emoji, start: c.start, end: c.end, onOpen: () => setDetails(c) }))
  const shownGoals = closeUp ? allGoals.filter((g) => touchesWindow(inWindow(g, g.goal.date))) : dayGoals.filter(inRange)
  const hidden = closeUp ? 0 : items.filter((c) => !covered.has(c.key)).length - onScreen.length + dayGoals.length - shownGoals.length
  const goalKey = (id: string) => `goal:${id}`
  const lanes = layoutDay([
    ...shown.map((c) => ({ id: c.key, order: c.block.order, ...(closeUp ? inWindow(c, c.shownOn) : { start: c.start, end: c.end }) })),
    ...shownGoals.map((g) => ({ id: goalKey(g.goal.id), ...(closeUp ? inWindow(g, g.goal.date) : { start: g.start, end: g.end }) }))
  ])

  const position = (span: Span, shownOn: string, id: string) => {
    const { lane, lanes: count, span: wide = 1 } = lanes.get(id) ?? { lane: 0, lanes: 1 }
    const across = { '--block-day': lane / count, '--block-width': wide / count }
    if (!closeUp) {
      return { ...across, '--block-top': (Math.max(span.start, first) - first) / 60, '--block-height': (Math.min(span.end, last) - Math.max(span.start, first)) / 60 }
    }
    const { start, end } = inWindow(span, shownOn)
    return { ...across, '--block-top': (start - win.start) / 60, '--block-height': (end - start) / 60 }
  }

  const status = dayStatus(
    [
      ...items.map((c) => ({ title: classTitle(blockName(c.block), shownTopic(c)), start: c.start, end: c.end, cancelled: c.cancelled, doneAt: c.cancelled ? undefined : (doneEarlyAt(c) ?? undefined) })),
      ...dayGoals.map((g) => ({ title: g.goal.title, start: g.start, end: g.end }))
    ],
    isToday ? minuteNow : null
  )
  // The scene follows the sun clock: in winter its evening comes earlier and lasts longer.
  const sunDate = testDate ?? now
  const sceneNow = sunClock(cleanLatitude(zen.latitude), minuteNow, sunDate)
  const colors = glossy ? aeroZenColors(zen.zenScene, sceneNow, zen.zenNights) : zenColors(zen.zenScene, sceneNow, zen.zenNights)
  // The koi pond is seen from above: it has no sides to swap.
  const canFlip = zen.zenScene !== 'koi'
  // The real moon. A waxing moon is lit on the right in the north, on the left in the south, and the other way round when mirrored.
  const latitude = cleanLatitude(zen.latitude)
  const moon = moonSky(sunDate, minuteNow, latitude)
  const sky = skyBodies(sceneNow, { along: moon.along, lit: moon.lit, litRight: (moon.waxing === latitude >= 0) !== (canFlip && zen.zenFlip) })
  const sceneStyle = { '--zen-sky': colors.sky, '--zen-plate': colors.plate, '--zen-ink': colors.ink, '--zen-ink2': colors.ink2, '--zen-orb': colors.orb, '--zen-light': colors.light } as React.CSSProperties
  const countdowns = goalsToShow(goals, today, minuteNow)
  const nothing = shown.length === 0 && shownGoals.length === 0
  const nowShown = isToday && minuteNow >= first && minuteNow <= last
  const pastHours = date < today ? hours.length - 1 : isToday && minuteNow > first ? (Math.min(minuteNow, last) - first) / 60 : 0

  const classBlock = (item: CalendarClass) => {
    const { block } = item
    const note = item.cancelled ? 'cancelled' : block.date ? 'once' : null
    const circle = !item.cancelled && countsAsLesson(block, presets)
    const early = item.cancelled ? null : doneEarlyAt(item)
    const share = passedShare(item.shownOn, item.start, item.end, today, minuteNow)
    return (
      <div
        key={item.key}
        className={`block${circle ? ' has-circle' : ''}${block.date ? ' one-time' : ''}${item.cancelled ? ' cancelled' : hasPassed(item.shownOn, item.end, today, minuteNow) ? ' past' : ''}`}
        style={{ ...position(item, item.shownOn, item.key), ...colored(block) } as React.CSSProperties}
        role="button"
        tabIndex={0}
        title={`${classTitle(shownTitle(block), shownTopic(item))}, ${timeLabel(item.start)}–${timeLabel(item.end)}${item.cancelled ? '' : breaksText(block.breaks, item.start, item.end)}${early === null ? '' : `, done early at ${timeLabel(early)}`}${note ? `, ${note}` : ''}`}
        onClick={() => opener.click(item)}
        onDoubleClick={() => opener.double(item)}
        onKeyDown={(e) => e.key === 'Enter' && setDetails(item)}
      >
        {!item.cancelled && <PassedPart share={share} />}
        <BreakBands breaks={item.cancelled ? undefined : block.breaks} start={item.start} end={item.end} inside={bandsIn(item)} nowAt={item.cancelled ? undefined : passedMinute(share, item.start, item.end)} />
        <DoneEarlyTail from={early} start={item.start} end={item.end} />
        <BlockBody>
          <BlockTitle block={block} topic={shownTopic(item)} />
          <span className="block-time">
            {timeLabel(item.start)}–{timeLabel(item.end)}
                      {item.link && (
                        <span className="block-link-mark" title="Has a link">
                          <LinkIcon />
                        </span>
                      )}
            {note && <span className="block-note"> · {note}</span>}
          </span>
        </BlockBody>
        {circle && (
          <ProgressCircle
            progress={item}
            name={classTitle(shownTitle(block), shownTopic(item))}
            onClick={() => changeClasses(advanceClass(classes, item, tickStamp()))}
            late={hasPassed(item.shownOn, item.end, today, minuteNow) ? lateTimes(item) : undefined}
            onLate={(choice) => {
              const next = lateClass(classes, item, choice)
              changeClasses(choice.kind === 'skipped' ? slideFiles(data.blocks, classes, next, daysOff, item.block, item.date) : next)
              setUndoNote(`${blockName(item.block)}: ${lateText(choice)}`)
            }}
          />
        )}
      </div>
    )
  }

  const goalBlock = (span: { goal: Goal; start: number; end: number }) => (
    <div
      key={span.goal.id}
      className={`block one-time goal${hasPassed(span.goal.date, span.end, today, minuteNow) ? ' past' : ''}`}
      style={{ ...position(span, span.goal.date, goalKey(span.goal.id)), ...alertStyle } as React.CSSProperties}
      title={`${span.goal.title}, ${goalTimeText(span.goal)}, ${daysLeftText(span.goal, today, minuteNow)}`}
      {...(span.goal.file && { role: 'button', tabIndex: 0, onClick: () => goalFile.open(span.goal), onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && goalFile.open(span.goal) })}
    >
      <BlockBody>
        <span className="block-title">! {span.goal.title}</span>
        <span className="block-time">{goalTimeText(span.goal)}</span>
      </BlockBody>
    </div>
  )

  const nowLine = (rows: number) => (
    <div className="week-now" style={{ '--block-day': 0, '--block-top': rows } as React.CSSProperties}>
      <span className="week-now-time">{timeLabel(minuteNow)}</span>
    </div>
  )

  return (
    <section className={`card week-card zen${testMinute === null ? '' : ' zen-testing'}${hides.tools ? ' hide-bar' : ''}${hides.clock ? ' hide-clock' : ''}${hides.panel ? ' hide-panel' : ''}`} style={sceneStyle}>
      {glossy ? (
        <AeroScene scene={zen.zenScene} minute={sceneNow} clock={minuteNow} colors={colors.scene as AeroColors} sky={sky} flipped={canFlip && zen.zenFlip} />
      ) : (
        <PixelScene scene={zen.zenScene} minute={sceneNow} clock={minuteNow} colors={colors.scene as SceneColors} sky={sky} flipped={canFlip && zen.zenFlip} />
      )}
      {/* The view buttons sit on a glass bar across the top, as on the Week view; the scene shows through it. */}
      <header className="zen-bar">
        <h2>Zen</h2>
        <div className="zen-top">
          <button className="btn btn-small" onClick={onShowWeek} data-tour="week-button">
            Week
          </button>
          <button className="btn btn-small" onClick={onShowMonth} title="The month, day by day">
            Month
          </button>
          <button className="btn btn-small" onClick={onShowYear} title="The whole year at a glance">
            Year
          </button>
          <button className="btn btn-small" onClick={() => setShowingTime(true)} title="How much time each block takes, planned and actual">
            Time
          </button>
          <div className="segmented" role="group" aria-label="Zen view" data-tour="zen-zoom">
            {ZOOMS.map(({ zoom, name, text }) => (
              <button key={zoom} className={zen.zenZoom === zoom ? 'active' : ''} aria-pressed={zen.zenZoom === zoom} title={text} onClick={() => onZenChange({ zenZoom: zoom })}>
                {name}
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label="Scene" data-tour="zen-scene">
            {SCENES.map(({ scene, name }) => (
              <button key={scene} className={zen.zenScene === scene ? 'active' : ''} aria-pressed={zen.zenScene === scene} onClick={() => onZenChange({ zenScene: scene })}>
                {name}
              </button>
            ))}
          </div>
          {canFlip && (
            <button className="btn btn-small zen-flip" aria-pressed={zen.zenFlip} title="Mirror the scene left to right" aria-label="Mirror the scene" data-tour="zen-scene" onClick={() => onZenChange({ zenFlip: !zen.zenFlip })}>
              <FlipIcon />
            </button>
          )}
        </div>
      </header>
      <div className="zen-side" onContextMenu={hideMenu.onContextMenu}>
        <div className="zen-hero">
          <p className="zen-date">{dayLabel(date, now).replace(/^(Today|Tomorrow), /, '')}</p>
          <p className="zen-clock">{isToday ? timeLabel(minuteNow) : dayTitle(date, daysFromToday)}</p>
          <p className="zen-status" role="status">
            {status.text}
          </p>
          {status.then && <p className="zen-then">{status.then}</p>}
          <p className="zen-line">{calmLine(date)}</p>
          <ZenBreath seconds={cleanBreath(zen.breath)} onChange={(breath) => onZenChange({ breath })} />
        </div>
        <TestClock now={now} latitude={cleanLatitude(zen.latitude)} />
      </div>
      <Tour id="zen" />
      <div className="zen-panel" data-tour="zen-panel" onContextMenu={hideMenu.onContextMenu}>
        <div className="zen-panel-head">
          {closeUp ? (
            <h2>Now</h2>
          ) : (
            <>
              <button className="icon-btn" onClick={() => setDayOffset(dayOffset - 1)} title="Previous day" aria-label="Previous day">
                <BackIcon />
              </button>
              <h2>{dayTitle(date, daysFromToday)}</h2>
              <button className="icon-btn" onClick={() => setDayOffset(dayOffset + 1)} title="Next day" aria-label="Next day">
                <ForwardIcon />
              </button>
              {!isToday && (
                <button className="btn btn-small" onClick={() => setDayOffset(0)}>
                  Back to today
                </button>
              )}
            </>
          )}
        </div>
        {countdowns.length > 0 && (
          <div className="week-goals">
            {countdowns.map((goal) => (
              goal.file ? (
                <button key={goal.id} className={`goal-pill${goal.highPriority ? ' high' : ''}`} onClick={() => goalFile.open(goal)} title={[goal.highPriority && 'High priority', dayLabel(goal.date, now), goalTimeText(goal), `opens ${fileName(goal.file)}`].filter(Boolean).join(', ')}>
                  <FileIcon />
                  {goal.title}
                  <strong>{daysLeftText(goal, today, minuteNow)}</strong>
                </button>
              ) : (
                <span key={goal.id} className={`goal-pill${goal.highPriority ? ' high' : ''}`} title={[goal.highPriority && 'High priority', dayLabel(goal.date, now), goalTimeText(goal)].filter(Boolean).join(', ')}>
                  {goal.title}
                  <strong>{daysLeftText(goal, today, minuteNow)}</strong>
                </span>
              )
            ))}
          </div>
        )}
        {closeUp ? (
          <div className="zen-window-box">
            <div className="zen-window">
              <div className="week-hours">
                {windowHours(win).map((hour) => (
                  <span key={hour} className="week-hour" style={{ '--week-row': hour - win.start / 60 } as React.CSSProperties}>
                    {hourLabel(clockHour(hour))}
                  </span>
                ))}
              </div>
              <div className="zen-column has-now" style={{ '--now-row': 2 } as React.CSSProperties}>
                {windowHours(win).map((hour) => (
                  <span key={hour} className="zen-hour-line" style={{ '--week-row': hour - win.start / 60 } as React.CSSProperties} />
                ))}
                <div className="zen-past" style={{ '--block-height': 2 } as React.CSSProperties} />
                <PassedNet className="zen-past" style={{ '--block-height': 2 } as React.CSSProperties} />
                {nothing && <p className="zen-empty">Nothing in these hours</p>}
                {shown.map(classBlock)}
                {shownGoals.map(goalBlock)}
                {nowLine(2)}
              </div>
            </div>
          </div>
        ) : (
          <div className="zen-day-scroll">
            <div className="zen-day" style={{ '--week-hours': hours.length - 1 } as React.CSSProperties}>
              <div className="week-hours">
                {hours.map((hour, i) => (
                  <span key={hour} className="week-hour" style={{ '--week-row': i } as React.CSSProperties}>
                    {hourLabel(hour)}
                  </span>
                ))}
              </div>
              <div className={`zen-column${nowShown ? ' has-now' : ''}`} style={nowShown ? ({ '--now-row': (minuteNow - first) / 60 } as React.CSSProperties) : undefined}>
                {pastHours > 0 && <div className="zen-past" style={{ '--block-height': pastHours } as React.CSSProperties} />}
                {pastHours > 0 && <PassedNet className="zen-past" style={{ '--block-height': pastHours } as React.CSSProperties} />}
                {nothing && <p className="zen-empty">{blank ? `Your calendar starts on ${dayLabel(beginsOn!, now).replace(/^(Today|Tomorrow), /, '')}` : 'A free day'}</p>}
                {shown.map(classBlock)}
                {shownGoals.map(goalBlock)}
                {nowShown && nowLine((minuteNow - first) / 60)}
              </div>
            </div>
          </div>
        )}
        {hidden > 0 && <p className="helper">{hidden === 1 ? '1 block is' : `${hidden} blocks are`} outside this time range.</p>}
      </div>
      <ShiftHideMenu at={hideMenu.at} choices={ZEN_SHIFT_CHOICES} value={zen.zenShiftHides} onChange={(zenShiftHides) => onZenChange({ zenShiftHides })} onClose={hideMenu.close} />
      {showingTime && <TimeDialog blocks={data.blocks} records={classes} daysOff={daysOff} presets={presets} palette={palette} beginsOn={beginsOn} today={today} onClose={() => setShowingTime(false)} />}
      {details && (
        <ClassDetails
          item={details}
          inside={breakHosts.get(details.key)?.filter(cutsTime)}
          title={blockName(details.block)}
          marked={countsAsLesson(details.block, presets)}
          now={now}
          onClose={() => setDetails(null)}
          onAdvance={() => {
            const stamp = tickStamp()
            changeClasses(advanceClass(classes, details, stamp))
            // Done goes back to not started: the times are cleared, not just left out.
            const next = nextProgress(details, stamp)
            setDetails({ ...details, startedAt: next.startedAt, doneAt: next.doneAt })
          }}
          late={hasPassed(details.shownOn, details.end, today, minuteNow) ? lateTimes(details) : undefined}
          onLate={(choice) => {
            const next = lateClass(classes, details, choice)
            changeClasses(choice.kind === 'skipped' ? slideFiles(data.blocks, classes, next, daysOff, details.block, details.date) : next)
            const times = choice.kind === 'planned' ? lateTimes(details) : choice.kind === 'times' ? choice : null
            setDetails(times ? { ...details, startedAt: isoAt(details.shownOn, times.from), doneAt: isoAt(details.shownOn, times.to) } : { ...details, cancelled: true, startedAt: undefined, doneAt: undefined })
            setUndoNote(`${blockName(details.block)}: ${lateText(choice)}`)
          }}
          onTimes={(from, to) => {
            changeClasses(lateClass(classes, details, { kind: 'times', from, to }))
            setDetails({ ...details, startedAt: isoAt(details.shownOn, from), doneAt: isoAt(details.shownOn, to) })
            setUndoNote(`${blockName(details.block)}: ${lateText({ kind: 'times', from, to })}`)
          }}
          onBringBack={
            details.block.date
              ? undefined
              : () => {
                  changeClasses(slideFiles(data.blocks, classes, changeClass(classes, details.block.id, details.date, { cancelled: false }), daysOff, details.block, details.date))
                  setDetails({ ...details, cancelled: false })
                  setUndoNote(`${blockName(details.block)}: brought back`)
                }
          }
        />
      )}
      {goalFile.missing && <Toast text={`File not found: ${goalFile.missing}`} error />}
      {failed && <Toast text="Couldn’t save your calendar" error />}
      {undoNote && (
        <UndoToast
          text={undoNote}
          onUndo={() => {
            undo()
            setUndoNote(null)
            setDetails(null)
          }}
        />
      )}
    </section>
  )
}
