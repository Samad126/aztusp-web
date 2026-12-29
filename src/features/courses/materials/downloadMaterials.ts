import { ApiError, apiGet, fetchFile, isAbort, saveBlob, type FetchedFile } from '@shared/api/client.ts'
import { endpoints } from '@shared/api/endpoints.ts'
import type { MaterialDetail } from '@shared/api/types.ts'
import { safeName, zipEntries, type MaterialFiles } from './lib/zipPaths.ts'

export interface MaterialRef {
  id: string
  title: string
}

export interface DownloadResult {
  saved: number
  /** Materials with no attached file: there is nothing to save for them. */
  empty: number
  /** Titles of materials or files that could not be fetched. */
  failed: string[]
}

/** An ended sign-in or a cancel stops the whole download; anything else only loses that one file. */
function rethrowIfFatal(error: unknown) {
  if (isAbort(error) || (error instanceof ApiError && error.status === 401)) throw error
}

async function materialFiles(material: MaterialRef, result: DownloadResult, signal: AbortSignal) {
  const files: MaterialFiles<Blob>['files'] = []
  let detail: MaterialDetail
  try {
    detail = await apiGet<MaterialDetail>(endpoints.material(material.id), signal)
  } catch (error) {
    rethrowIfFatal(error)
    result.failed.push(material.title)
    return { subject: material.title, files }
  }
  if (detail.attachments.length === 0) result.empty++
  for (const attachment of detail.attachments) {
    signal.throwIfAborted()
    try {
      if (!attachment.download) throw new Error('No download link')
      const file: FetchedFile = await fetchFile(attachment.download, attachment.name, signal)
      files.push({ name: file.name, content: file.blob })
    } catch (error) {
      rethrowIfFatal(error)
      result.failed.push(attachment.name)
    }
  }
  return { subject: detail.subject, files }
}

async function save(materials: MaterialFiles<Blob>[], zipName: string) {
  const entries = zipEntries(materials)
  if (entries.length === 0) return
  // One file needs no zip around it.
  if (entries.length === 1) return saveBlob(entries[0].content, entries[0].path)
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const { path, content } of entries) zip.file(path, content)
  // Stored, not compressed: documents are mostly packed already, and compressing them would stall a phone.
  saveBlob(await zip.generateAsync({ type: 'blob' }), `${safeName(zipName, 'materials')}.zip`)
}

/**
 * Fetches every file of the given materials and saves them as one download. Materials are read one at a time, so a long
 * list doesn't flood the university site. Reading a material counts as a view there, as opening it does.
 */
export async function downloadMaterials(
  materials: MaterialRef[],
  zipName: string,
  { signal, onProgress }: { signal: AbortSignal; onProgress: (done: number) => void },
): Promise<DownloadResult> {
  const result: DownloadResult = { saved: 0, empty: 0, failed: [] }
  const fetched: MaterialFiles<Blob>[] = []
  for (const [index, material] of materials.entries()) {
    signal.throwIfAborted()
    onProgress(index)
    fetched.push(await materialFiles(material, result, signal))
  }
  onProgress(materials.length)
  signal.throwIfAborted()
  result.saved = fetched.reduce((count, material) => count + material.files.length, 0)
  await save(fetched, zipName)
  return result
}
