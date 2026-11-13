// Makes build/icon.ico (the app, window and installer icon) from the 48×48 pixel art in build/icon-48.png.
// Run `npm run icon` after editing the PNG. The art's corners are rounded (radius CORNER art pixels, in stepped pixels)
// and see-through. Big sizes are whole-number pixel scales centred on a see-through square, so every pixel stays
// square; small sizes are averaged down from those.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync, inflateSync } from 'node:zlib'

const build = join(dirname(dirname(fileURLToPath(import.meta.url))), 'build')
const SOURCE = join(build, 'icon-48.png')
const OUT = join(build, 'icon.ico')
const BG = [0, 0, 0, 0]
/** Corner radius, in pixels of the 48×48 art. */
const CORNER = 4

/** Reads an 8-bit RGB or RGBA PNG (any row filters) into { size, px: [r,g,b,a][] }. */
function readPng(file) {
  const buf = readFileSync(file)
  let pos = 8, width = 0, height = 0, type = 0, depth = 0, interlaced = 0
  const idat = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), kind = buf.toString('ascii', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len)
    if (kind === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; type = data[9]; interlaced = data[12] }
    if (kind === 'IDAT') idat.push(data)
    pos += 12 + len
  }
  if (depth !== 8 || (type !== 2 && type !== 6) || interlaced) throw new Error(`${file}: needs an 8-bit RGB or RGBA PNG without interlacing`)
  const bpp = type === 6 ? 4 : 3, stride = width * bpp, raw = inflateSync(Buffer.concat(idat)), rows = []
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)], row = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))), up = rows[y - 1]
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = up ? up[i] : 0, c = up && i >= bpp ? up[i - bpp] : 0
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
      row[i] = (row[i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]) & 255
    }
    rows.push(row)
  }
  const px = []
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const r = rows[y], i = x * bpp; px.push([r[i], r[i + 1], r[i + 2], bpp === 4 ? r[i + 3] : 255]) }
  return { width, height, px }
}

/** The art with its corners cut round: a pixel goes see-through when its middle is outside the rounded square. */
function rounded(art) {
  const near = (v, size) => Math.min(Math.max(v + 0.5, CORNER), size - CORNER)
  const px = art.px.map((p, i) => {
    const x = i % art.width, y = Math.floor(i / art.width)
    return Math.hypot(x + 0.5 - near(x, art.width), y + 0.5 - near(y, art.height)) > CORNER ? [0, 0, 0, 0] : p
  })
  return { ...art, px }
}

/** The art scaled up by a whole number and centred on black in a size×size square. */
function scaledUp(art, k, size) {
  const off = Math.floor((size - art.width * k) / 2), px = []
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const ax = Math.floor((x - off) / k), ay = Math.floor((y - off) / k)
    px.push(ax >= 0 && ay >= 0 && ax < art.width && ay < art.height ? art.px[ay * art.width + ax] : BG)
  }
  return { width: size, height: size, px }
}

/** Averaged down by a whole number (box filter). Colours are weighed by how opaque they are, so see-through corners don't darken the edge. */
function averagedDown(img, k) {
  const size = img.width / k, px = []
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0, 0]
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
      const [r, g, b, a] = img.px[(y * k + j) * img.width + x * k + i]
      sum[0] += r * a; sum[1] += g * a; sum[2] += b * a; sum[3] += a
    }
    px.push(sum[3] ? [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], sum[3] / (k * k)].map(Math.round) : [0, 0, 0, 0])
  }
  return { width: size, height: size, px }
}

function pngBytes({ width, height, px }) {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  px.forEach((p, i) => { const y = Math.floor(i / width), x = i % width; raw.set(p, y * (width * 4 + 1) + 1 + x * 4) })
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) } return ~c >>> 0 }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(width, 0); ih.writeUInt32BE(height, 4); ih[8] = 8; ih[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

const source = readPng(SOURCE)
if (source.width !== 48 || source.height !== 48) throw new Error(`${SOURCE} must be 48×48 (it is ${source.width}×${source.height})`)
const art = rounded(source)
const big = scaledUp(art, 5, 256)
const images = [
  big,
  averagedDown(big, 2), // 128
  averagedDown(big, 4), // 64
  art, // 48
  averagedDown(big, 8), // 32
  averagedDown(art, 2), // 24
  averagedDown(art, 3) // 16
].map(pngBytes)
const sizes = [256, 128, 64, 48, 32, 24, 16]

// ICO: header, one directory entry per size, then the PNG data
const header = Buffer.alloc(6); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4)
let offset = 6 + 16 * images.length
const entries = images.map((png, i) => {
  const e = Buffer.alloc(16)
  e[0] = sizes[i] % 256; e[1] = sizes[i] % 256; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6)
  e.writeUInt32LE(png.length, 8); e.writeUInt32LE(offset, 12); offset += png.length
  return e
})
writeFileSync(OUT, Buffer.concat([header, ...entries, ...images]))
console.log(`Icon written: ${OUT} (${sizes.join(', ')} px)`)
