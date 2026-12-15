import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { notesFoldersToRemove as foldersToRemove, resetFoldersToRemove } from '../electron/notes'
import { releaseGoal } from '../shared/goals'
import type { TimeBlock } from '../shared/types'

const p = (...parts: string[]) => resolve(join('C:/', ...parts))
// The app folder's own notes folders are always on the list (see notes.test.ts); these tests are about the older ones.
const APP = p('app', 'Bandicroc Projector')
const notesFoldersToRemove = (mainFolders: string[], copies: string[], originals: string[]) =>
  foldersToRemove(APP, mainFolders, copies, originals).filter((f) => !f.startsWith(APP))

describe('which My notes folders a hard reset removes', () => {
  it('takes the one next to the main folder', () => {
    expect(notesFoldersToRemove([p('school', 'Materials')], [], [])).toEqual([p('school', 'My notes')])
  })

  it('also takes the ones of earlier main folders from the notes index, once each', () => {
    const copies = [p('old', 'My notes', 'Maths', 'a.pdf'), p('old', 'My notes', 'Maths', 'b.pdf'), p('school', 'My notes', 'x.png')]
    expect(notesFoldersToRemove([p('school', 'Materials')], copies, [])).toEqual([p('school', 'My notes'), p('old', 'My notes')])
  })

  it('takes nothing for a main folder at a drive root, or none at all', () => {
    expect(notesFoldersToRemove([resolve('D:/')], [], [])).toEqual([])
    expect(notesFoldersToRemove([], [], [])).toEqual([])
  })

  it('never takes the main folder itself, even when it is called My notes', () => {
    expect(notesFoldersToRemove([p('a', 'My notes')], [p('a', 'My notes', 'x.pdf')], [])).toEqual([])
  })

  it('never takes a folder that holds the main folder or an original file', () => {
    expect(notesFoldersToRemove([p('a', 'My notes', 'Materials')], [p('a', 'My notes', 'Cat', 'x.pdf')], [])).toEqual([p('a', 'My notes', 'My notes')])
    expect(notesFoldersToRemove([p('school', 'Materials')], [], [p('school', 'My notes', 'original.pdf')])).toEqual([])
  })

  it('ignores copies that are not in a My notes folder', () => {
    expect(notesFoldersToRemove([], [p('somewhere', 'x.pdf')], [])).toEqual([])
  })
})

describe('clearing all goals', () => {
  it('lets every block go of its goal and keeps its end date', () => {
    const block = (id: string, goal: string): TimeBlock => ({ id, title: 'History', emoji: '', color: 'blue-mid', weekday: 0, start: 600, end: 690, schedule: { kind: 'weekdays', weekdays: [0], until: '2026-12-14', untilGoal: goal } })
    const blocks = ['g1', 'g2'].reduce((all, id) => releaseGoal(all, id), [block('a', 'g1'), block('b', 'g2')])
    expect(blocks.map((b) => b.schedule)).toEqual([0, 1].map(() => ({ kind: 'weekdays', weekdays: [0], until: '2026-12-14' })))
  })
})

describe('which app folders Reset everything takes, as ticked', () => {
  const notes = join(APP, 'My notes')
  const io = join(APP, 'Import-export notes')
  const settings = join(APP, 'Import-export settings')
  const old = p('school', 'My notes')
  const answers = join(APP, 'Answer sheets')
  const take = (notes: boolean, notesIo: boolean, settingsIo: boolean) => resetFoldersToRemove(APP, [p('school', 'Materials')], [], [], { notes, notesIo, settingsIo })

  it('takes My notes and Import-export notes but keeps Import-export settings by default', () => {
    expect(take(true, true, false)).toEqual([notes, io, old, answers])
  })
  it('takes only what is ticked', () => {
    expect(take(false, false, true)).toEqual([settings])
    expect(take(false, true, false)).toEqual([io])
    expect(take(false, false, false)).toEqual([])
  })
  it('takes all three when all are ticked', () => {
    expect(take(true, true, true)).toEqual([notes, io, old, answers, settings])
  })
  it('takes the answer sheets with My notes, whichever main folder is chosen, and not without it', () => {
    expect(take(true, false, false)).toContain(answers)
    expect(take(false, true, true)).not.toContain(answers)
    expect(resetFoldersToRemove(APP, [p('other', 'Anything')], [], [], { notes: true, notesIo: false, settingsIo: false })).toContain(answers)
  })
  it('never takes the answer sheets when a main folder is around or inside them', () => {
    expect(resetFoldersToRemove(APP, [join(answers, 'Materials')], [], [], { notes: true, notesIo: false, settingsIo: false })).not.toContain(answers)
  })
  it('never takes Import-export settings when a main folder is inside it', () => {
    expect(resetFoldersToRemove(APP, [join(settings, 'Materials')], [], [], { notes: false, notesIo: false, settingsIo: true })).toEqual([])
  })
})
