// Text recognition for scanned PDF pages and pictures, done in the browser with tesseract.js: the file never leaves
// the device. The engine and language data are served from this site (tooling/ocrAssets.ts) the first time OCR is used,
// and the browser keeps the language data, so later runs start quickly.
import type { Worker } from 'tesseract.js'

/** A recognised word, with its box in the pixels of the image it was read from. */
export interface OcrWord {
  text: string
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface OcrResult {
  /** Size of the image the boxes refer to. */
  width: number
  height: number
  lines: OcrWord[][]
}

// Course materials are in Azerbaijani, English or Russian, often mixed on one page.
const LANGUAGES = ['aze', 'eng', 'rus']
// Words read with less confidence than this are mostly noise (specks, lines of a table).
const MIN_CONFIDENCE = 30

let worker: Promise<Worker> | null = null

function getWorker(): Promise<Worker> {
  worker ??= import('tesseract.js')
    .then(({ createWorker, OEM }) => {
      // Absolute addresses: the worker starts from a blob, where a path alone would not resolve.
      const base = location.origin + __OCR_BASE__
      return createWorker(LANGUAGES, OEM.LSTM_ONLY, { workerPath: `${base}/worker.min.js`, corePath: `${base}/core`, langPath: `${base}/lang` })
    })
    .catch((error: unknown) => {
      // Let a later click try again (e.g. after the connection is back).
      worker = null
      throw error
    })
  return worker
}

/** Reads the text of an image. Calls are queued by the worker, so pages are read one after another. */
export async function recognize(image: HTMLCanvasElement | Blob): Promise<OcrResult> {
  const [engine, size] = await Promise.all([getWorker(), imageSize(image)])
  const { data } = await engine.recognize(image, {}, { blocks: true, text: false })
  const lines = (data.blocks ?? [])
    .flatMap((block) => block.paragraphs)
    .flatMap((paragraph) => paragraph.lines)
    .map((line) =>
      line.words
        .filter((word) => word.text.trim() && word.confidence >= MIN_CONFIDENCE)
        .map((word) => ({ text: word.text, ...word.bbox })),
    )
    .filter((line) => line.length > 0)
  return { ...size, lines }
}

async function imageSize(image: HTMLCanvasElement | Blob) {
  if (image instanceof HTMLCanvasElement) return { width: image.width, height: image.height }
  const bitmap = await createImageBitmap(image)
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}
