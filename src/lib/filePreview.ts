/** How a file can be shown inside the app. `none` means it can only be downloaded. */
export type PreviewKind = 'pdf' | 'image' | 'text' | 'docx' | 'pptx' | 'xlsx' | 'none'

const IMAGE = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'ico']
const TEXT = [
  'txt', 'md', 'csv', 'tsv', 'log', 'json', 'xml', 'yaml', 'yml', 'ini', 'cfg', 'conf', 'sql', 'html', 'htm', 'css',
  'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'h', 'cpp', 'hpp', 'cs', 'go', 'rs', 'php', 'rb', 'kt', 'swift', 'sh',
  'bat', 'ps1', 'm', 'r', 'tex', 'ipynb',
]
const KINDS: Record<string, PreviewKind> = {
  pdf: 'pdf',
  docx: 'docx',
  docm: 'docx',
  pptx: 'pptx',
  pptm: 'pptx',
  ppsx: 'pptx',
  xlsx: 'xlsx',
  xlsm: 'xlsx',
  ...Object.fromEntries(IMAGE.map((ext) => [ext, 'image' as const])),
  ...Object.fromEntries(TEXT.map((ext) => [ext, 'text' as const])),
}

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  svg: 'image/svg+xml',
  jpg: 'image/jpeg',
  ico: 'image/x-icon',
}

export function extensionOf(name: string): string {
  const match = /\.([a-z0-9]{1,8})$/i.exec(name.trim())
  return match ? match[1].toLowerCase() : ''
}

/**
 * The preview for a file, from its name, or from the type the server sent when the name has no extension.
 * Old binary Office files (.doc, .ppt, .xls) and archives can't be read in the browser, so they are `none`.
 */
export function previewKind(name: string, mimeType = ''): PreviewKind {
  const ext = extensionOf(name)
  if (ext) return KINDS[ext] ?? 'none'
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType.startsWith('text/')) return 'text'
  if (mimeType.includes('wordprocessingml')) return 'docx'
  if (mimeType.includes('presentationml')) return 'pptx'
  if (mimeType.includes('spreadsheetml')) return 'xlsx'
  return 'none'
}

/** False only when the name already says the file can't be previewed; a name without an extension is worth a try. */
export function mayPreview(name: string): boolean {
  return !extensionOf(name) || previewKind(name) !== 'none'
}

/**
 * The blob with the type its extension calls for. The portal often serves files as `application/octet-stream`,
 * and an image or PDF with that type won't display.
 */
export function withType(blob: Blob, name: string): Blob {
  const ext = extensionOf(name)
  const kind = previewKind(name)
  const type = MIME[ext] ?? (kind === 'image' ? `image/${ext}` : '')
  return type && blob.type !== type ? new Blob([blob], { type }) : blob
}
