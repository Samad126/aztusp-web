const MAX_NAME = 100

/** A portal subject or file name made safe for a zip entry on any system. A long name keeps its extension. */
export function safeName(name: string, fallback: string): string {
  const clean = name
    .replace(/[\\/:*?"<>|\p{Cc}]+/gu, '_')
    .replace(/^[\s.]+|[\s.]+$/g, '')
  if (!clean) return fallback
  if (clean.length <= MAX_NAME) return clean
  const extension = /\.[^.]{1,8}$/.exec(clean)?.[0] ?? ''
  return clean.slice(0, MAX_NAME - extension.length).trimEnd() + extension
}

export interface MaterialFiles<T> {
  subject: string
  files: { name: string; content: T }[]
}

/** `name`, or `name (2)`, `name (3)`... if taken. Case is ignored, as Windows and macOS do when unpacking. */
function unused(name: string, taken: Set<string>): string {
  const extension = /(?<=.)\.[^.]{1,8}$/.exec(name)?.[0] ?? ''
  const stem = name.slice(0, name.length - extension.length)
  let candidate = name
  for (let number = 2; taken.has(candidate.toLowerCase()); number++) candidate = `${stem} (${number})${extension}`
  taken.add(candidate.toLowerCase())
  return candidate
}

/** Where each file goes in the zip: a material with several files gets its own folder, a single file sits at the top. */
export function zipEntries<T>(materials: MaterialFiles<T>[]): { path: string; content: T }[] {
  const top = new Set<string>()
  return materials.flatMap(({ subject, files }) => {
    if (files.length === 1) return [{ path: unused(safeName(files[0].name, 'file'), top), content: files[0].content }]
    if (files.length === 0) return []
    const folder = unused(safeName(subject, 'material'), top)
    const inside = new Set<string>()
    return files.map(({ name, content }) => ({ path: `${folder}/${unused(safeName(name, 'file'), inside)}`, content }))
  })
}
