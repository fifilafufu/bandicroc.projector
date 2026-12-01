import { DOMParser } from '@xmldom/xmldom'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { emptySheet, fitPicture, newSheetName, readSheet, writeSheet, type Sheet } from '../shared/answerSheet'

const parse = (xml: string): Document => new DOMParser().parseFromString(xml, 'text/xml') as unknown as Document
// A 1×1 PNG.
const DOT = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

describe('newSheetName', () => {
  it('is Answers, then Answers 2 and up', () => {
    expect(newSheetName([])).toBe('Answers.docx')
    expect(newSheetName(['answers.docx'])).toBe('Answers 2.docx')
    expect(newSheetName(['Answers.docx', 'Answers 2.docx', 'Maths.docx'])).toBe('Answers 3.docx')
  })
})

describe('fitPicture', () => {
  it('keeps small pictures and shrinks wide ones to the page', () => {
    expect(fitPicture(300, 100)).toEqual({ width: 300, height: 100 })
    expect(fitPicture(1204, 400)).toEqual({ width: 602, height: 200 })
  })
})

describe('writeSheet and readSheet', () => {
  const sheet: Sheet = {
    parts: [
      {
        question: [{ kind: 'p', runs: [{ text: 'What is ' }, { text: 'osmosis', b: true }, { text: '?' }] }],
        answer: [{ kind: 'p', runs: [{ text: 'Water moving\tacross', i: true }] }]
      },
      {
        question: [
          { kind: 'p', runs: [{ text: 'Name two:' }] },
          { kind: 'p', runs: [{ text: 'one' }], list: 'number' },
          { kind: 'p', runs: [{ text: 'two' }], list: 'number' }
        ],
        answer: [
          { kind: 'img', data: DOT, type: 'png', width: 40, height: 20 },
          { kind: 'p', runs: [{ text: 'a point', u: true }], list: 'bullet' }
        ]
      },
      { question: [], answer: [] }
    ]
  }

  it('comes back the same', async () => {
    const back = await readSheet(await writeSheet(sheet), parse)
    expect(back).toEqual(sheet)
  })

  it('writes numbered Question headings and leaves my name out of the model', async () => {
    const bytes = await writeSheet(sheet, 'Ada Lovelace')
    const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string')
    expect(xml).toContain('Question 1')
    expect(xml).toContain('Question 3')
    expect(xml.indexOf('Ada Lovelace')).toBeLessThan(xml.indexOf('Question 1'))
    expect(await readSheet(bytes, parse)).toEqual(sheet)
  })

  it('keeps the picture bytes', async () => {
    const zip = await JSZip.loadAsync(await writeSheet(sheet))
    expect(await zip.file('word/media/image1.png')!.async('base64')).toBe(DOT)
  })

  it('reads an empty sheet as one empty question', async () => {
    expect(await readSheet(await writeSheet(emptySheet()), parse)).toEqual(emptySheet())
  })

  it('writes the headings in Polish when asked, and reads the word back from the file', async () => {
    const polish: Sheet = { parts: [{ question: [], answer: [] }, { question: [], answer: [] }], word: 'Zadanie' }
    const bytes = await writeSheet(polish)
    const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string')
    expect(xml).toContain('Zadanie 1')
    expect(xml).toContain('Zadanie 2')
    expect(xml).not.toMatch(/>Question \d/)
    expect((await readSheet(bytes, parse)).word).toBe('Zadanie')
    expect((await readSheet(await writeSheet(emptySheet()), parse)).word).toBeUndefined()
  })

  it('escapes XML letters', async () => {
    const odd: Sheet = { parts: [{ question: [{ kind: 'p', runs: [{ text: 'a < b & "c" > d' }] }], answer: [] }] }
    expect(await readSheet(await writeSheet(odd), parse)).toEqual(odd)
  })
})
