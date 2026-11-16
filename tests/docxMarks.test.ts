import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { addImageRelationship, addInlinePicture, blockParagraphs, ensurePngType, paragraphText, setOwnerLine, setRangeLook } from '../shared/docx'

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
const parseXml = (text: string): Document => new DOMParser().parseFromString(text, 'text/xml') as unknown as Document
const parse = (body: string): Document => parseXml(`<w:document ${W}><w:body>${body}</w:body></w:document>`)
const whole = (doc: Document): string => new XMLSerializer().serializeToString(doc as never)
const xml = (doc: Document): string =>
  whole(doc)
    .replace(/^<w:document[^>]*><w:body>/, '')
    .replace(/<\/w:body><\/w:document>$/, '')
const T = '<w:t xml:space="preserve">'

describe('setRangeLook', () => {
  it('highlights the middle of a run, leaving the text around it as it was', () => {
    const doc = parse('<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>The quick fox</w:t></w:r></w:p>')
    setRangeLook(blockParagraphs(doc)[0], 4, 9, { highlight: 'yellow' })
    expect(xml(doc)).toBe(
      `<w:p><w:r><w:rPr><w:b/></w:rPr>${T}The </w:t></w:r><w:r><w:rPr><w:b/><w:highlight w:val="yellow"/></w:rPr>${T}quick</w:t></w:r><w:r><w:rPr><w:b/></w:rPr>${T} fox</w:t></w:r></w:p>`
    )
    expect(paragraphText(blockParagraphs(doc)[0])).toBe('The quick fox')
  })

  it('colours across runs and keeps the settings in Word’s order', () => {
    const doc = parse('<w:p><w:r><w:t>ab</w:t></w:r><w:r><w:rPr><w:sz w:val="28"/><w:u w:val="single"/></w:rPr><w:t>cd</w:t><w:tab/><w:t>ef</w:t></w:r></w:p>')
    setRangeLook(blockParagraphs(doc)[0], 1, 5, { color: 'C62828', highlight: 'green' })
    expect(xml(doc)).toBe(
      `<w:p><w:r>${T}a</w:t></w:r><w:r><w:rPr><w:color w:val="C62828"/><w:highlight w:val="green"/></w:rPr>${T}b</w:t></w:r>` +
        `<w:r><w:rPr><w:color w:val="C62828"/><w:sz w:val="28"/><w:highlight w:val="green"/><w:u w:val="single"/></w:rPr><w:t>cd</w:t><w:tab/></w:r>` +
        `<w:r><w:rPr><w:sz w:val="28"/><w:u w:val="single"/></w:rPr><w:t>ef</w:t></w:r></w:p>`
    )
  })

  it('takes a highlight off and changes a colour', () => {
    const doc = parse('<w:p><w:r><w:rPr><w:color w:val="FF0000"/><w:highlight w:val="yellow"/></w:rPr><w:t>abc</w:t></w:r></w:p>')
    setRangeLook(blockParagraphs(doc)[0], 0, 3, { highlight: null, color: '1565C0' })
    expect(xml(doc)).toBe('<w:p><w:r><w:rPr><w:color w:val="1565C0"/></w:rPr><w:t>abc</w:t></w:r></w:p>')
  })
})

describe('setOwnerLine', () => {
  it('adds my name as the first line once, and changes that line later', () => {
    const doc = parse('<w:tbl><w:tr><w:tc><w:p><w:bookmarkStart w:id="7" w:name="x"/><w:bookmarkEnd w:id="7"/></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>Task</w:t></w:r></w:p>')
    setOwnerLine(doc, 'Ada Lovelace')
    expect(blockParagraphs(doc).map(paragraphText)).toEqual(['Ada Lovelace', '', 'Task'])
    expect(xml(doc).startsWith(`<w:p><w:bookmarkStart w:id="8" w:name="bandicroc_name"/><w:bookmarkEnd w:id="8"/><w:r>${T}Ada Lovelace</w:t></w:r></w:p><w:tbl>`)).toBe(true)
    setOwnerLine(doc, 'Ada King')
    expect(blockParagraphs(doc).map(paragraphText)).toEqual(['Ada King', '', 'Task'])
    setOwnerLine(doc, '  ')
    expect(blockParagraphs(doc)).toHaveLength(3)
  })
})

describe('pictures', () => {
  it('links a picture, says what a png is, and puts it at the end of a paragraph', () => {
    const rels = parseXml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdBp1" Type="t" Target="styles.xml"/></Relationships>')
    expect(addImageRelationship(rels, 'media/bpdraw1.png')).toBe('rIdBp2')
    expect(whole(rels)).toContain('<Relationship Id="rIdBp2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/bpdraw1.png"/>')

    const types = parseXml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>')
    ensurePngType(types)
    ensurePngType(types)
    expect(whole(types).match(/Extension="png"/g)).toHaveLength(1)

    const doc = parse('<w:p><w:r><w:t>Draw:</w:t></w:r><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:docPr id="4" name="old"/></wp:inline></w:drawing></w:r></w:p>')
    addInlinePicture(blockParagraphs(doc)[0], 'rIdBp2', 400, 200)
    const out = xml(doc)
    expect(out).toContain('<wp:extent cx="3810000" cy="1905000"/><wp:docPr id="5" name="Drawing 5"/>')
    expect(out).toContain('r:embed="rIdBp2"')
    expect(out).toContain('xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')
    expect(paragraphText(blockParagraphs(doc)[0])).toBe('Draw:')
    // Still XML that reads back.
    expect(blockParagraphs(parseXml(whole(doc)))).toHaveLength(1)
  })
})
