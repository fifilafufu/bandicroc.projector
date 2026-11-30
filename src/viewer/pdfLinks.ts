/** A link on a PDF page, placed in percent of the page so it needs no work on zoom. */
export interface PdfLink {
  left: number
  top: number
  width: number
  height: number
  /** A web link (http or https only). */
  url?: string
  /** Another page of the same file, counted from 0. */
  page?: number
}

/** The part of a pdf.js link annotation this needs. */
export interface LinkAnnotation {
  subtype?: string
  rect?: number[]
  url?: string
  unsafeUrl?: string
  dest?: unknown
}

const isWeb = (url: unknown): url is string => typeof url === 'string' && /^https?:\/\//i.test(url.trim())

/**
 * The links of a page: web links, and links to a page of the file (`pageOf` finds it from the destination; null when
 * it can't). `toView` turns a PDF rectangle into page pixels at scale 1, `view` is the page's size in those pixels.
 */
export async function pdfLinks(
  annotations: LinkAnnotation[],
  toView: (rect: number[]) => number[],
  view: { width: number; height: number },
  pageOf: (dest: unknown) => Promise<number | null>
): Promise<PdfLink[]> {
  const links: PdfLink[] = []
  for (const a of annotations) {
    if (a.subtype !== 'Link' || !a.rect || a.rect.length !== 4) continue
    const url = isWeb(a.url) ? a.url.trim() : isWeb(a.unsafeUrl) ? a.unsafeUrl.trim() : undefined
    const page = url || a.dest === undefined || a.dest === null ? null : await pageOf(a.dest).catch(() => null)
    if (!url && page === null) continue
    const [x1, y1, x2, y2] = toView(a.rect)
    const left = Math.min(x1, x2)
    const top = Math.min(y1, y2)
    const width = Math.abs(x2 - x1)
    const height = Math.abs(y2 - y1)
    if (width < 1 || height < 1) continue
    links.push({
      left: (left / view.width) * 100,
      top: (top / view.height) * 100,
      width: (width / view.width) * 100,
      height: (height / view.height) * 100,
      ...(url ? { url } : { page: page! })
    })
  }
  return links
}
