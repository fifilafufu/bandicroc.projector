import { describe, expect, it } from 'vitest'
import { pdfLinks } from '../src/viewer/pdfLinks'

// A 600×800 page with y going up in the PDF and down on screen.
const toView = (r: number[]) => [r[0], 800 - r[1], r[2], 800 - r[3]]
const view = { width: 600, height: 800 }

describe('PDF links', () => {
  it('places a web link in percent of the page', async () => {
    const links = await pdfLinks([{ subtype: 'Link', rect: [60, 700, 180, 720], url: 'https://example.com/task' }], toView, view, async () => null)
    expect(links).toEqual([{ left: 10, top: 10, width: 20, height: 2.5, url: 'https://example.com/task' }])
  })

  it('keeps links to a page of the file and drops other kinds', async () => {
    const links = await pdfLinks(
      [
        { subtype: 'Link', rect: [0, 0, 60, 80], dest: 'chapter2' },
        { subtype: 'Link', rect: [0, 0, 60, 80], url: 'javascript:alert(1)' },
        { subtype: 'Widget', rect: [0, 0, 60, 80], url: 'https://example.com' },
        { subtype: 'Link', rect: [0, 0, 60, 80], dest: 'missing' }
      ],
      toView,
      view,
      async (dest) => (dest === 'chapter2' ? 4 : null)
    )
    expect(links).toEqual([{ left: 0, top: 90, width: 10, height: 10, page: 4 }])
  })
})
