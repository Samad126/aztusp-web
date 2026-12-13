// Reads the text, pictures and tables out of .pptx and .xlsx files (zipped XML) so they can be shown without Office.
// Loaded on demand: only a preview of one of these files pulls in JSZip.
import JSZip from 'jszip'

export interface SlideBlock {
  kind: 'title' | 'text' | 'image' | 'table'
  /** Lines of text for `title` and `text`. */
  lines?: string[]
  /** Object URL of the picture for `image`; revoke it with `revokeSlides`. */
  src?: string
  /** Cells for `table`. */
  rows?: string[][]
}

export interface Slide {
  number: number
  blocks: SlideBlock[]
  notes: string[]
}

export interface Sheet {
  name: string
  rows: string[][]
  /** True when rows or columns past the limits were left out. */
  truncated: boolean
}

const MAX_ROWS = 500
const MAX_COLUMNS = 40

const parser = () => new DOMParser()

async function xml(zip: JSZip, path: string): Promise<Document | null> {
  const file = zip.file(path)
  return file ? parser().parseFromString(await file.async('text'), 'application/xml') : null
}

/** Elements by local name, whatever prefix the file uses for the namespace. */
function all(node: Element | Document, localName: string): Element[] {
  return Array.from(node.getElementsByTagNameNS('*', localName))
}

function children(node: Element, localName: string): Element[] {
  return Array.from(node.children).filter((child) => child.localName === localName)
}

/** Resolves a relationship target against the folder of the part that points to it. */
function resolve(fromPart: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const parts = fromPart.split('/').slice(0, -1)
  for (const piece of target.split('/')) {
    if (piece === '..') parts.pop()
    else if (piece !== '.') parts.push(piece)
  }
  return parts.join('/')
}

/** Relationship id -> part path for a part (`ppt/slides/slide1.xml` -> `ppt/slides/_rels/slide1.xml.rels`). */
async function relationships(zip: JSZip, part: string): Promise<Map<string, string>> {
  const folder = part.split('/').slice(0, -1).join('/')
  const name = part.split('/').pop()
  const doc = await xml(zip, `${folder}/_rels/${name}.rels`)
  const map = new Map<string, string>()
  for (const rel of doc ? all(doc, 'Relationship') : []) {
    const id = rel.getAttribute('Id')
    const target = rel.getAttribute('Target')
    if (id && target && rel.getAttribute('TargetMode') !== 'External') map.set(id, resolve(part, target))
  }
  return map
}

function relId(node: Element, attribute: string): string | null {
  for (const attr of Array.from(node.attributes)) if (attr.localName === attribute && attr.prefix === 'r') return attr.value
  return null
}

function paragraphs(node: Element): string[] {
  return all(node, 'p')
    .filter((p) => p.namespaceURI?.includes('drawingml'))
    .map((p) => all(p, 't').map((t) => t.textContent ?? '').join(''))
    .filter((line) => line.trim() !== '')
}

const IMAGE_TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp',
}

async function slideBlocks(zip: JSZip, rels: Map<string, string>, doc: Document): Promise<SlideBlock[]> {
  const tree = all(doc, 'spTree')[0]
  if (!tree) return []
  const blocks: SlideBlock[] = []
  // Walks shapes in drawing order; groups hold more shapes.
  const walk = async (container: Element) => {
    for (const shape of Array.from(container.children)) {
      if (shape.localName === 'grpSp') {
        await walk(shape)
      } else if (shape.localName === 'sp') {
        const lines = paragraphs(shape)
        if (!lines.length) continue
        const placeholder = all(shape, 'ph')[0]?.getAttribute('type') ?? ''
        blocks.push({ kind: placeholder === 'title' || placeholder === 'ctrTitle' ? 'title' : 'text', lines })
      } else if (shape.localName === 'pic') {
        const blip = all(shape, 'blip')[0]
        const target = blip && rels.get(relId(blip, 'embed') ?? '')
        const file = target ? zip.file(target) : null
        const type = target ? IMAGE_TYPES[target.split('.').pop()?.toLowerCase() ?? ''] : undefined
        // EMF/WMF pictures (common in older decks) can't be drawn by browsers, so they are skipped.
        if (file && type) blocks.push({ kind: 'image', src: URL.createObjectURL(new Blob([await file.async('arraybuffer')], { type })) })
      } else if (shape.localName === 'graphicFrame') {
        const table = all(shape, 'tbl')[0]
        if (table) {
          const rows = all(table, 'tr').map((tr) => children(tr, 'tc').map((tc) => paragraphs(tc).join('\n')))
          if (rows.some((row) => row.some(Boolean))) blocks.push({ kind: 'table', rows })
        }
      }
    }
  }
  await walk(tree)
  // A deck without placeholders: treat the first text as the title so each slide still has a heading.
  if (!blocks.some((block) => block.kind === 'title')) {
    const first = blocks.find((block) => block.kind === 'text')
    if (first && first.lines!.length === 1) first.kind = 'title'
  }
  return blocks
}

export async function readSlides(data: Blob): Promise<Slide[]> {
  const zip = await JSZip.loadAsync(await data.arrayBuffer())
  const presentation = await xml(zip, 'ppt/presentation.xml')
  const rels = await relationships(zip, 'ppt/presentation.xml')
  // The deck's order is the slide list in presentation.xml, not the file numbers.
  let parts = presentation ? all(presentation, 'sldId').map((id) => rels.get(relId(id, 'id') ?? '')).filter((p): p is string => !!p) : []
  if (!parts.length) {
    parts = Object.keys(zip.files)
      .filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path))
      .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)![1]) - Number(/(\d+)\.xml$/.exec(b)![1]))
  }
  const slides: Slide[] = []
  for (const [index, part] of parts.entries()) {
    const doc = await xml(zip, part)
    if (!doc) continue
    const slideRels = await relationships(zip, part)
    const notesPart = [...slideRels.values()].find((path) => path.includes('notesSlide'))
    const notesDoc = notesPart ? await xml(zip, notesPart) : null
    // Notes slides also carry the slide number and a picture of the slide; only the body placeholder is the notes.
    const notes = notesDoc
      ? all(notesDoc, 'sp')
          .filter((sp) => all(sp, 'ph')[0]?.getAttribute('type') === 'body')
          .flatMap(paragraphs)
      : []
    slides.push({ number: index + 1, blocks: await slideBlocks(zip, slideRels, doc), notes })
  }
  return slides
}

export function revokeSlides(slides: Slide[]) {
  for (const slide of slides) for (const block of slide.blocks) if (block.src) URL.revokeObjectURL(block.src)
}

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? 'A'
  return [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1
}

export async function readSheets(data: Blob): Promise<Sheet[]> {
  const zip = await JSZip.loadAsync(await data.arrayBuffer())
  const workbook = await xml(zip, 'xl/workbook.xml')
  if (!workbook) return []
  const rels = await relationships(zip, 'xl/workbook.xml')
  const sharedDoc = await xml(zip, 'xl/sharedStrings.xml')
  // Rich text keeps its runs in several <t> elements; phonetic hints (<rPh>) are not part of the value.
  const shared = sharedDoc
    ? all(sharedDoc, 'si').map((si) => all(si, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent ?? '').join(''))
    : []
  const sheets: Sheet[] = []
  for (const entry of all(workbook, 'sheet')) {
    const part = rels.get(relId(entry, 'id') ?? '')
    const doc = part ? await xml(zip, part) : null
    if (!doc) continue
    const rows: string[][] = []
    let truncated = false
    for (const row of all(doc, 'row')) {
      const rowNumber = Number(row.getAttribute('r') ?? rows.length + 1) - 1
      if (rowNumber >= MAX_ROWS) {
        truncated = true
        break
      }
      const cells: string[] = []
      for (const [position, cell] of children(row, 'c').entries()) {
        const column = cell.getAttribute('r') ? columnIndex(cell.getAttribute('r')!) : position
        if (column >= MAX_COLUMNS) {
          truncated = true
          continue
        }
        const type = cell.getAttribute('t')
        const raw = children(cell, 'v')[0]?.textContent ?? ''
        cells[column] =
          type === 's' ? (shared[Number(raw)] ?? '')
          : type === 'inlineStr' ? all(cell, 't').map((t) => t.textContent ?? '').join('')
          : type === 'b' ? (raw === '1' ? 'TRUE' : 'FALSE')
          : raw
      }
      rows[rowNumber] = Array.from(cells, (value) => value ?? '')
    }
    const filled = Array.from(rows, (row) => row ?? [])
    // Trailing empty rows are common (formatting only); they'd show as a blank tail.
    while (filled.length && filled[filled.length - 1].every((value) => value === '')) filled.pop()
    const width = Math.max(0, ...filled.map((row) => row.length))
    sheets.push({
      name: entry.getAttribute('name') ?? `Sheet ${sheets.length + 1}`,
      rows: filled.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? '')),
      truncated,
    })
  }
  return sheets
}
