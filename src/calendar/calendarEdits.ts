import { tickStamp } from '../app/dayClock'
import { followPreset, followPresetChanges, renumberGroups, withPreset, withSides, withDayTimes, THIS_TIME, type DayTime } from '../../shared/blocks'
import { advanceClass, applyMove, lateClass, type LateChoice, changeClass, classesInWeek, moveClass, sameSeries, sharedDetails, joinNamed, setTopics, withLongGap, type CalendarClass, type MoveMode, type TopicEdit } from '../../shared/classes'
import { applyLayout, clearFiles, slideFiles, type FolderLayout } from '../../shared/folders'
import { followGoal, mergeGoals, releaseGoal, withGoal } from '../../shared/goals'
import { dayKey } from '../../shared/lessons'
import { keepColors, mergePresets } from '../../shared/presets'
import type { BlockPreset, CalendarBlocks, ClassRecord, Goal, MovedClass, TimeBlock } from '../../shared/types'
import type { BlockDraft } from './BlockDialog'
import { applyChange, type PresetChange } from './BulkPresetDialog'
import { fillPinnedFolders } from './files'
import type { ColorTag } from './PaletteDialog'
import { changeStart, deleteFrom, rescheduleFrom, sameRepeats } from '../../shared/series'
import { clockNow } from '../../shared/clock'

/** What useBlocks gives, once the calendar is read. */
export interface CalendarStore {
  data: CalendarBlocks
  change: (next: CalendarBlocks) => void
  classes: ClassRecord[]
  changeClasses: (next: ClassRecord[]) => void
  goals: Goal[]
  changeGoals: (next: Goal[]) => void
}

/** A block in the block dialog, and the class it was opened from. */
export interface Editing {
  draft: BlockDraft
  item?: CalendarClass
}

/**
 * Every change the Week view makes to blocks, classes, presets and goals, kept apart from how they are shown.
 * Each one works on the calendar as it is when called and saves at once.
 */
export function calendarEdits({ data, change, classes, changeClasses, goals, changeGoals }: CalendarStore, daysOff: number[]) {
  /** Changes what is set on one class. */
  const changeOne = (item: CalendarClass, patch: Partial<ClassRecord>) => changeClasses(changeClass(classes, item.block.id, item.date, patch))

  /** Records after cancelling or bringing back these classes: each one's pinned-folder files slide along with it. */
  const sliding = (items: CalendarClass[], change: (records: ClassRecord[], item: CalendarClass) => ClassRecord[]) =>
    items.reduce((records, item) => slideFiles(data.blocks, records, change(records, item), daysOff, item.block, item.date), classes)

  /** Removes the blocks of these classes, with every part they were split into. */
  function deleteSeries(items: CalendarClass[]) {
    const gone = new Set(data.blocks.filter((b) => items.some((c) => sameSeries(b, c.block))).map((b) => b.id))
    // The other times of the day left in their group are numbered again, as the block dialog numbers them.
    const groups = new Set(data.blocks.filter((b) => gone.has(b.id) && b.group).map((b) => b.group!))
    change({ ...data, blocks: renumberGroups(data.blocks.filter((b) => !gone.has(b.id)), groups) })
    changeClasses(classes.filter((c) => !gone.has(c.blockId)))
  }

  /** Saves a preset, and the blocks that had its old name follow it: name, emoji and tick circle. */
  function savePreset(preset: BlockPreset, oldTitle: string) {
    const old = data.presets.find((p) => p.id === preset.id)
    const renamed = followPreset(data.blocks, oldTitle, preset)
    const blocks = old ? followPresetChanges(renamed, [{ ...old, title: preset.title }], [preset]) : renamed
    change({ ...data, blocks, presets: withPreset(data.presets, preset) })
  }

  return {
    changeOne,
    deleteSeries,
    savePreset,

    /** Blocks at the same time, left to right as they were dropped: each keeps that side on every day it repeats. */
    setSides(leftToRight: CalendarClass[]) {
      change({ ...data, blocks: withSides(data.blocks, leftToRight.map((c) => c.block)) })
    },

    add(block: Omit<TimeBlock, 'id'>) {
      change({ ...data, blocks: [...data.blocks, joinNamed(data.blocks, { ...block, id: crypto.randomUUID() })] })
    },

    /** Saves the block dialog. */
    saveBlock(editing: Editing, draft: BlockDraft, asPreset: boolean, topics: TopicEdit[], gap?: number, files?: { layout?: FolderLayout; classFiles?: string[] }, times?: DayTime[], putBack?: boolean) {
      const saved = { ...draft, id: draft.id ?? crypto.randomUUID() }
      const withTopics = topics.reduce((records, topic) => setTopics(records, saved, daysOff, editing.item!.date, topic, data.blocks), classes)
      const gapped = gap === undefined ? { block: saved, records: withTopics } : withLongGap(saved, withTopics, editing.item!.date, gap)
      let { block, records } = gapped
      const today = dayKey(clockNow())
      // A new Repeats goes for the whole block, every part of it, from the start of this week on; earlier weeks stay.
      let base = data.blocks
      if (draft.id && gap === undefined && !block.date && !editing.draft.date && !sameRepeats(editing.draft, block)) {
        const ownFrom = editing.draft.schedule?.from !== block.schedule?.from
        const cut = changeStart(today, editing.item?.date)
        const result = rescheduleFrom(data.blocks, records, block, cut, daysOff, () => crypto.randomUUID(), ownFrom)
        base = result.blocks
        records = result.records
        // The other times of a block that happens several times a day get the new Repeats the same way, so their
        // earlier weeks stay too. Marked as their own series, so the times below don't copy this block's schedule onto them.
        const repeats = { weekday: block.weekday, schedule: block.schedule }
        for (const t of times ?? []) {
          const other = t.id && t.id !== THIS_TIME && t.id !== block.id ? base.find((b) => b.id === t.id) : undefined
          if (!other) continue
          const moved = rescheduleFrom(base, records, { ...other, ...repeats }, cut, daysOff, () => crypto.randomUUID(), ownFrom)
          base = moved.blocks.map((b) => (b.id === other.id && !b.series ? { ...b, series: b.id } : b))
          records = moved.records
        }
        block = base.find((b) => b.id === block.id) ?? block
      }
      // A new block of a name whose blocks share their details joins them, unless it was unticked in its dialog.
      if (!draft.id && block.byName === undefined) block = joinNamed(data.blocks, block)
      const unshared = editing.draft.byName === true && !block.byName
      if (block.byName === false) block = { ...block, byName: undefined }
      // The note, the "Every block" link, the pinned folder and the breaks belong to every part of a split block;
      // the note, topic, link and pinned folder also to every block of its name when they share them ("Same for every block").
      const { breaks } = block
      const shared = sharedDetails(block)
      const named = (b: TimeBlock) => b.id !== block.id && !sameSeries(b, block) && (b.title === block.title || b.title === editing.draft.title)
      const list = draft.id ? base : [...data.blocks, block]
      // Blocks that join now and had another pinned folder: that folder's files come off them from today on.
      const joined = block.byName ? list.filter((b) => named(b) && (b.folder ?? '') !== (block.folder ?? '')) : []
      const changed = list.map((b) => {
        if (b.id === block.id) return block
        if (draft.id && sameSeries(b, block)) return { ...b, ...shared, breaks, byName: block.byName }
        if (block.byName && named(b)) return { ...b, ...shared, byName: true }
        if (unshared && named(b)) return { ...b, byName: undefined }
        return b
      })
      // Several times a day: one block per time, set up together.
      const daily = times ? withDayTimes(changed, block, times.map((t) => (t.id === THIS_TIME ? { ...t, id: block.id } : t)), () => crypto.randomUUID()) : { blocks: changed, removed: [] }
      // The name, emoji and colour belong to every block of that name.
      const blocks = draft.id ? followPreset(daily.blocks, editing.draft.title, block).map((b) => (b.title === block.title && b.color !== block.color ? { ...b, color: block.color } : b)) : daily.blocks
      const same = data.presets.find((p) => p.title === block.title)
      const preset = { id: same?.id ?? crypto.randomUUID(), title: block.title, emoji: block.emoji, color: same?.color ?? block.color, minutes: block.end - block.start, countsAsLesson: block.countsAsLesson === true, ...(block.asBreak ? { asBreak: true } : {}) }
      // A preset block: its name, emoji and colour are the preset's, so the preset changes with them.
      const own = data.presets.find((p) => p.title === editing.draft.title)
      const presets = own && (draft.id || block.title === own.title) ? withPreset(data.presets, { ...own, title: block.title, emoji: block.emoji, color: block.color }) : data.presets
      change({ ...data, blocks, presets: asPreset ? withPreset(presets, preset) : presets })
      // A folder pinned, changed or unpinned: the files come off the classes from today on, and the new folder's go
      // on, as laid out in the Files dialog. Then the clicked class gets the files picked for it.
      const item = editing.item
      const repinned = (editing.draft.folder ?? '') !== (block.folder ?? '')
      let next = daily.removed.length ? records.filter((r) => !daily.removed.includes(r.blockId)) : records
      for (const b of joined) if (b.folder) next = clearFiles(blocks, next, b, today)
      if (block.folder && files?.layout) next = applyLayout(blocks, next, daysOff, block, files.layout, today)
      else if (repinned && draft.id) next = clearFiles(blocks, next, block, today)
      if (item && files?.classFiles) next = changeClass(next, item.block.id, item.date, { files: files.classFiles.length > 0 ? files.classFiles : undefined })
      // The clicked block was dragged on its own, and the whole block took where it went: it isn't moved any more.
      if (item && putBack) next = changeClass(next, item.block.id, item.date, { movedTo: undefined })
      if (next !== classes) changeClasses(next)
      if ((repinned || joined.length > 0) && block.folder && !files?.layout) {
        fillPinnedFolders(blocks, next, daysOff, today, block).then((filled) => {
          if (filled !== next) changeClasses(filled)
        })
      }
    },

    /**
     * Puts dragged classes where they were dropped. Returns the key each one has afterwards, or null when a dropped
     * class wouldn't show where it was dropped: then nothing changes and a report of the move is saved for fixing it.
     */
    move(mode: MoveMode, moves: { item: CalendarClass; to: MovedClass }[], cutOf: (item: CalendarClass) => string): Map<string, string> | null {
      const result = applyMove(data.blocks, classes, daysOff, mode, moves, cutOf, () => crypto.randomUUID())
      const landed = moves.every(({ item, to }) =>
        classesInWeek(result.blocks, result.records, daysOff, [to.date]).some((c) => c.shownOn === to.date && c.start === to.start && sameSeries(c.block, item.block))
      )
      if (!landed) {
        const report = { at: new Date().toISOString(), mode, daysOff, moves: moves.map(({ item, to }) => ({ blockId: item.block.id, date: item.date, cut: cutOf(item), to })), blocks: data.blocks, classes }
        void window.api.saveMoveReport(report).catch(() => {})
        return null
      }
      if (result.records !== classes) changeClasses(result.records)
      if (result.blocks !== data.blocks) change({ ...data, blocks: result.blocks })
      return result.keys
    },

    moveOne(item: CalendarClass, to: MovedClass) {
      changeClasses(moveClass(classes, item.block, item.date, to))
    },

    /** The next state of a class's circle: not started, started, done. */
    advance(item: CalendarClass, stamp = tickStamp()) {
      changeClasses(advanceClass(classes, item, stamp))
    },
    /** The choice on the circle of a class that is over. */
    late(item: CalendarClass, choice: LateChoice) {
      changeClasses(choice.kind === 'skipped' ? sliding([item], (records) => lateClass(records, item, choice)) : lateClass(classes, item, choice))
    },
    /** Cancels a class, or brings it back; its pinned-folder files slide along. */
    cancel(item: CalendarClass, cancelled: boolean) {
      changeClasses(sliding([item], (records) => changeClass(records, item.block.id, item.date, { cancelled })))
    },
    /** Started and done times changed by hand. */
    setTimes(item: CalendarClass, from: number, to: number) {
      changeClasses(lateClass(classes, item, { kind: 'times', from, to }))
    },

    /** Brings back the cancelled ones among these classes. */
    bringBack(items: CalendarClass[]) {
      changeClasses(sliding(items.filter((c) => c.cancelled), (records, c) => changeClass(records, c.block.id, c.date, { cancelled: false })))
    },

    /** "Only these blocks": each is removed on its own, so it no longer shows; one-time blocks among them go. */
    removeOnly(items: CalendarClass[]) {
      const gone = new Set(items.filter((c) => c.block.date).map((c) => c.block.id))
      const removed = sliding(items.filter((c) => !c.block.date), (records, c) => changeClass(records, c.block.id, c.date, { cancelled: true, removed: true, movedTo: undefined }))
      change({ ...data, blocks: data.blocks.filter((b) => !gone.has(b.id)) })
      changeClasses(removed.filter((c) => !gone.has(c.blockId)))
    },

    /**
     * Deletes these blocks from their date on: on every day, or only on their weekday. Earlier blocks stay.
     * One-time blocks among them go. Several of one block start from the earliest.
     */
    deleteFrom(items: CalendarClass[], weekdayOnly: boolean) {
      const gone = new Set(items.filter((c) => c.block.date).map((c) => c.block.id))
      let blocks = data.blocks.filter((b) => !gone.has(b.id))
      let records = classes.filter((r) => !gone.has(r.blockId))
      const repeating = items.filter((c) => !c.block.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
      for (const item of repeating) {
        // A part deleted by an earlier item of the same block is found again through its series.
        const block = blocks.find((b) => b.id === item.block.id) ?? blocks.find((b) => !b.date && sameSeries(b, item.block))
        if (!block) continue
        const result = deleteFrom(blocks, records, block, item.date, weekdayOnly, daysOff, () => crypto.randomUUID())
        blocks = result.blocks
        records = result.records
      }
      change({ ...data, blocks })
      changeClasses(records)
    },

    /** Empties the calendar; presets and goals stay. */
    clearAll() {
      change({ ...data, blocks: [] })
      changeClasses([])
    },

    /** A preset colours the blocks with its name. Blocks of a name with no preset keep a colour of their own. */
    setTagColor(tag: ColorTag, color: string) {
      const preset = data.presets.find((p) => p.title === tag.title)
      if (preset) savePreset({ ...preset, color }, preset.title)
      else change({ ...data, blocks: data.blocks.map((b) => (b.title === tag.title ? { ...b, color } : b)) })
    },

    /**
     * Presets from a starter set or a file, in place of mine or added to them. Blocks of a preset renamed in Starter sets
     * (`renamed`, old name to new) take the new name; blocks of a preset that goes keep its colour.
     */
    applyPresets(incoming: BlockPreset[], replaceOrAdd: 'replace' | 'add', renamed: Map<string, string> = new Map()) {
      const next = mergePresets(data.presets, incoming, replaceOrAdd)
      const before = data.presets.map((p) => (renamed.has(p.title) ? { ...p, title: renamed.get(p.title)! } : p))
      let blocks = data.blocks
      for (const [from, to] of renamed) {
        const preset = next.find((p) => p.title === to)
        if (preset) blocks = followPreset(blocks, from, preset)
      }
      change({ blocks: followPresetChanges(keepColors(blocks, before, next), before, next), presets: next, presetsReady: true })
    },

    /** The same length, colour or lesson setting for several presets. */
    changePresets(chosen: BlockPreset[], changes: PresetChange) {
      const ids = new Set(chosen.map((p) => p.id))
      const presets = data.presets.map((p) => (ids.has(p.id) ? applyChange(p, changes) : p))
      change({ ...data, blocks: followPresetChanges(data.blocks, data.presets, presets), presets })
    },

    /** Deletes presets; their blocks keep the colour the preset gave them. */
    deletePresets(chosen: BlockPreset[]) {
      const gone = new Map(chosen.map((p) => [p.title, p.color]))
      const ids = new Set(chosen.map((p) => p.id))
      change({ ...data, blocks: data.blocks.map((b) => (gone.has(b.title) ? { ...b, color: gone.get(b.title)! } : b)), presets: data.presets.filter((p) => !ids.has(p.id)) })
    },

    /** Saves a goal, and the blocks ending at it follow its date. */
    saveGoal(goal: Goal) {
      changeGoals(withGoal(goals, goal))
      change({ ...data, blocks: followGoal(data.blocks, goal) })
    },

    /** Goals from a file, in place of mine or added to them; blocks follow or let go of the goals they end at. */
    importGoals(incoming: Goal[], mode: 'replace' | 'add') {
      const merged = mergeGoals(goals, incoming, data.blocks, mode)
      changeGoals(merged.goals)
      if (merged.blocks !== data.blocks) change({ ...data, blocks: merged.blocks })
    },

    /** Deletes every goal; blocks ending at one keep ending on its date. */
    clearGoals() {
      changeGoals([])
      change({ ...data, blocks: goals.reduce((blocks, goal) => releaseGoal(blocks, goal.id), data.blocks) })
    },

    deleteGoal(goal: Goal) {
      changeGoals(goals.filter((g) => g.id !== goal.id))
      change({ ...data, blocks: releaseGoal(data.blocks, goal.id) })
    }
  }
}
