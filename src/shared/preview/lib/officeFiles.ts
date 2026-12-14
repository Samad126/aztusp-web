// Reads the cell values out of .xlsx files (zipped XML) so they can be shown without Office.
// Loaded on demand: only a preview of a workbook pulls in JSZip.
import JSZip from 'jszip'

export interface Sheet {
  name: string
  rows: string[][]
  /** True when rows or columns past the limits were left out. */
  truncated: boolean
}

const MAX_ROWS = 500
const MAX_COLUMNS = 40
// Limits against zip bombs: a few kilobytes can unpack to gigabytes and freeze the tab.
const MAX_FILE_BYTES = 30 * 1024 * 1024
const MAX_PART_BYTES = 20 * 1024 * 1024
const MAX_ENTRIES = 5000

const parser = () => new DOMParser()

async function xml(zip: JSZip, path: string): Promise<Document | null> {
  const file = zip.file(path)
  // The size in the zip directory is checked by JSZip against the real content, so it cannot be understated.
  const declared = (file as unknown as { _data?: { uncompressedSize?: number } } | null)?._data?.uncompressedSize ?? 0
  if (declared > MAX_PART_BYTES) throw new Error('Workbook part is too large')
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

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? 'A'
  return [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1
}

export async function readSheets(data: Blob): Promise<Sheet[]> {
  if (data.size > MAX_FILE_BYTES) throw new Error('Workbook is too large')
  const zip = await JSZip.loadAsync(await data.arrayBuffer())
  if (Object.keys(zip.files).length > MAX_ENTRIES) throw new Error('Workbook has too many parts')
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
