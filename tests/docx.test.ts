import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { answerFont, blockParagraphs, cleanOwnerName, holdsBreak, holdsPicture, markParagraphs, nearbyFont, ownerFileName, paragraphMark, paragraphText, setParagraphText } from '../shared/docx'

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
const parse = (body: string): Document => new DOMParser().parseFromString(`<w:document ${W}><w:body>${body}</w:body></w:document>`, 'text/xml') as unknown as Document
const xml = (doc: Document): string =>
  new XMLSerializer()
    .serializeToString(doc as never)
    .replace(/^<w:document[^>]*><w:body>/, '')
    .replace(/<\/w:body><\/w:document>$/, '')
const run = (text: string, bold = false) => `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t>${text}</w:t></w:r>`
const set = (body: string, text: string, index = 0): string => {
  const doc = parse(body)
  setParagraphText(blockParagraphs(doc)[index], text)
  return xml(doc)
}
const T = '<w:t xml:space="preserve">'

describe('blockParagraphs', () => {
  it('lists body, table and content-control paragraphs in order, without text boxes', () => {
    const doc = parse(
      `<w:p>${run('one')}</w:p><w:tbl><w:tr><w:tc><w:p>${run('two')}</w:p></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>` +
        `<w:sdt><w:sdtContent><w:p>${run('four')}</w:p></w:sdtContent></w:sdt>` +
        `<w:p><w:r><w:pict><w:txbxContent><w:p>${run('box')}</w:p></w:txbxContent></w:pict></w:r>${run('five')}</w:p><w:sectPr/>`
    )
    expect(blockParagraphs(doc).map(paragraphText)).toEqual(['one', 'two', '', 'four', 'five'])
  })
})

describe('paragraphText', () => {
  it('reads runs, tabs and line breaks, and skips deleted text and page breaks', () => {
    const doc = parse(`<w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="100"/></w:tabs></w:pPr>${run('a')}<w:r><w:tab/><w:t>b</w:t><w:br/><w:br w:type="page"/></w:r><w:del><w:r><w:delText>x</w:delText></w:r></w:del><w:hyperlink>${run('c')}</w:hyperlink></w:p>`)
    expect(paragraphText(blockParagraphs(doc)[0])).toBe('a\tb\nc')
  })
})

describe('setParagraphText', () => {
  it('writes into an empty paragraph with the paragraph’s own text look', () => {
    expect(set('<w:p><w:pPr><w:jc w:val="center"/><w:rPr><w:i/><w:ins w:id="1"/></w:rPr></w:pPr></w:p>', 'Paris')).toBe(
      `<w:p><w:pPr><w:jc w:val="center"/><w:rPr><w:i/><w:ins w:id="1"/></w:rPr></w:pPr><w:r><w:rPr><w:i/></w:rPr>${T}Paris</w:t></w:r></w:p>`
    )
    expect(set('<w:p/>', 'Paris')).toBe(`<w:p><w:r>${T}Paris</w:t></w:r></w:p>`)
  })

  it('adds after existing text in the same run, keeping other runs as they were', () => {
    expect(set(`<w:p>${run('Name: ', true)}${run('____')}</w:p>`, 'Name: Ada____')).toBe(`<w:p><w:r><w:rPr><w:b/></w:rPr>${T}Name: Ada</w:t></w:r>${run('____')}</w:p>`)
  })

  it('replaces the part that changed across runs', () => {
    expect(set(`<w:p>${run('Name: ', true)}${run('____')}${run(' Class: 2b')}</w:p>`, 'Name: Ada Class: 2b')).toBe(
      `<w:p>${run('Name: ', true)}<w:r>${T}Ada</w:t></w:r>${run(' Class: 2b')}</w:p>`
    )
  })

  it('leaves the paragraph alone when nothing changed', () => {
    const body = `<w:p>${run('Same')}</w:p>`
    expect(set(body, 'Same')).toBe(body)
  })

  it('takes text out, down to nothing', () => {
    expect(set(`<w:p>${run('Hello', true)}${run(' there')}</w:p>`, 'Hell')).toBe(`<w:p><w:r><w:rPr><w:b/></w:rPr>${T}Hell</w:t></w:r><w:r><w:t xml:space="preserve"/></w:r></w:p>`)
    const doc = parse(`<w:p>${run('Hello')}<w:r><w:tab/></w:r></w:p>`)
    setParagraphText(blockParagraphs(doc)[0], '')
    expect(paragraphText(blockParagraphs(doc)[0])).toBe('')
  })

  it('writes line breaks and keeps tabs', () => {
    expect(set(`<w:p>${run('ab')}</w:p>`, 'a1\n2b')).toBe(`<w:p><w:r>${T}a</w:t>${T}1</w:t><w:br/>${T}2</w:t>${T}b</w:t></w:r></w:p>`)
    const doc = parse(`<w:p><w:r><w:t>1.</w:t><w:tab/><w:t>Capital?</w:t></w:r></w:p>`)
    setParagraphText(blockParagraphs(doc)[0], '1.\tCapital? Paris')
    expect(xml(doc)).toBe(`<w:p><w:r><w:t>1.</w:t><w:tab/>${T}Capital? Paris</w:t></w:r></w:p>`)
  })

  it('writes after a tab and before the first piece', () => {
    const doc = parse(`<w:p><w:r><w:t>Name:</w:t><w:tab/></w:r></w:p>`)
    setParagraphText(blockParagraphs(doc)[0], 'Name:\tAda')
    expect(xml(doc)).toBe(`<w:p><w:r><w:t>Name:</w:t><w:tab/>${T}Ada</w:t></w:r></w:p>`)
    expect(set(`<w:p>${run('b')}</w:p>`, 'ab')).toBe(`<w:p><w:r>${T}ab</w:t></w:r></w:p>`)
  })

  it('round-trips any change', () => {
    const body = `<w:p>${run('The ', true)}<w:r><w:t>quick</w:t><w:tab/><w:t>brown</w:t><w:br/></w:r>${run('fox')}</w:p>`
    for (const text of ['', 'x', 'The quick\tbrown\nfox!', 'A quick\tbrown\nfox', 'The quick fox', 'The\n\nfox', '\tThe quick\tbrown\nfox', 'quick\tbrown\n']) {
      const doc = parse(body)
      setParagraphText(blockParagraphs(doc)[0], text)
      expect(paragraphText(blockParagraphs(doc)[0])).toBe(text)
    }
  })
})

describe('markParagraphs', () => {
  it('puts a bookmark after the paragraph settings of every paragraph, without changing its text', () => {
    const doc = parse(`<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${run('one')}</w:p><w:tbl><w:tr><w:tc><w:p/></w:tc></w:tr></w:tbl>`)
    expect(markParagraphs(doc)).toBe(2)
    expect(xml(doc)).toBe(
      `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:bookmarkStart w:id="900000" w:name="${paragraphMark(0)}"/><w:bookmarkEnd w:id="900000"/>${run('one')}</w:p>` +
        `<w:tbl><w:tr><w:tc><w:p><w:bookmarkStart w:id="900001" w:name="${paragraphMark(1)}"/><w:bookmarkEnd w:id="900001"/></w:p></w:tc></w:tr></w:tbl>`
    )
    expect(blockParagraphs(doc).map(paragraphText)).toEqual(['one', ''])
  })
})

describe('owner name', () => {
  it('is made safe for a file name', () => {
    expect(cleanOwnerName('  Ada   Lovelace ')).toBe('Ada Lovelace')
    expect(cleanOwnerName('A/d\\a: "L"?')).toBe('A d a L')
    expect(cleanOwnerName('Ada...')).toBe('Ada')
    expect(cleanOwnerName(5)).toBe('')
    expect(cleanOwnerName('x'.repeat(80))).toHaveLength(60)
    expect(ownerFileName('Ada Lovelace', 'Worksheet 3.docx')).toBe('Ada Lovelace Worksheet 3.docx')
  })
})

describe('an answer in an empty paragraph', () => {
  const times = '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:color w:val="FF0000"/><w:sz w:val="24"/></w:rPr>'
  const body = `<w:tbl><w:tr><w:tc><w:p><w:r>${times}<w:t>Name the sculpture</w:t></w:r></w:p></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>`

  it('takes the font and size of the question before it, not its colour', () => {
    const doc = parse(body)
    const paragraphs = blockParagraphs(doc)
    setParagraphText(paragraphs[1], 'rzeźba pełna', nearbyFont(paragraphs, 1))
    const out = xml(doc)
    expect(out).toContain('<w:tc><w:p><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">rzeźba pełna</w:t></w:r></w:p></w:tc>')
    expect(out.match(/FF0000/g)).toHaveLength(1)
  })

  it('keeps a font the paragraph sets itself', () => {
    const doc = parse(`<w:p><w:r>${times}<w:t>Q</w:t></w:r></w:p><w:p><w:pPr><w:rPr><w:rFonts w:ascii="Arial"/></w:rPr></w:pPr></w:p>`)
    const paragraphs = blockParagraphs(doc)
    expect(answerFont(paragraphs, 1)).toEqual({ family: 'Arial', points: 12 })
    setParagraphText(paragraphs[1], 'A', nearbyFont(paragraphs, 1))
    expect(xml(doc)).toContain('<w:rFonts w:ascii="Arial"/><w:sz w:val="24"/>')
  })

  it('shows on screen the font the file will get', () => {
    const paragraphs = blockParagraphs(parse(body))
    expect(answerFont(paragraphs, 1)).toEqual({ family: 'Times New Roman', points: 12 })
  })
})

describe('an answer written in an empty line the teacher coloured', () => {
  it('is black: the line’s colour is left out, its font and size stay', () => {
    const doc = parse('<w:p><w:pPr><w:rPr><w:rFonts w:ascii="Montserrat"/><w:color w:val="E36C0A" w:themeColor="accent6"/><w:sz w:val="21"/></w:rPr></w:pPr></w:p>')
    setParagraphText(blockParagraphs(doc)[0], 'rzeźba pełna')
    const out = xml(doc)
    expect(out).toContain('<w:r><w:rPr><w:rFonts w:ascii="Montserrat"/><w:sz w:val="21"/></w:rPr><w:t xml:space="preserve">rzeźba pełna</w:t></w:r>')
    // The empty line's own mark keeps its colour: only the answer is black.
    expect(out.match(/E36C0A/g)).toHaveLength(1)
  })
})

describe('holdsPicture', () => {
  it('finds a floating or inline picture, an old-style picture and an embedded object, at any depth', () => {
    const doc = parse(
      `<w:p><w:r><w:drawing><wp:anchor xmlns:wp="urn:wp"/></w:drawing></w:r></w:p>` +
        `<w:p><w:hyperlink><w:r><w:pict/></w:r></w:hyperlink></w:p>` +
        `<w:p><w:r><w:object/></w:r></w:p>` +
        `<w:p>${run('text only')}</w:p><w:p/>`
    )
    expect(blockParagraphs(doc).map(holdsPicture)).toEqual([true, true, true, false, false])
  })
})

describe('holdsBreak', () => {
  it('finds a section end, a page break and a column break, but not a line break or a page break in a text box', () => {
    const doc = parse(
      `<w:p><w:pPr><w:sectPr/></w:pPr></w:p>` +
        `<w:p><w:r><w:br w:type="page"/></w:r></w:p>` +
        `<w:p><w:r><w:br w:type="column"/></w:r></w:p>` +
        `<w:p><w:r><w:br/></w:r></w:p>` +
        `<w:p><w:r><w:pict><w:txbxContent><w:p><w:r><w:br w:type="page"/></w:r></w:p></w:txbxContent></w:pict></w:r></w:p><w:p/>`
    )
    expect(blockParagraphs(doc).map(holdsBreak)).toEqual([true, true, true, false, false, false])
  })
})

import { removeOwnerLine, setOwnerLine } from '../shared/docx'
describe('removeOwnerLine', () => {
  it('takes out the name line written before, and nothing else', () => {
    const doc = parse(`<w:p>${run('one')}</w:p>`)
    setOwnerLine(doc, 'Ada Lovelace')
    expect(blockParagraphs(doc).map(paragraphText)).toEqual(['Ada Lovelace', 'one'])
    removeOwnerLine(doc)
    expect(blockParagraphs(doc).map(paragraphText)).toEqual(['one'])
    removeOwnerLine(doc)
    expect(blockParagraphs(doc).map(paragraphText)).toEqual(['one'])
  })
})
