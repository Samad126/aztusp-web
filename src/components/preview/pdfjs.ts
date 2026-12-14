import type { PDFDocumentLoadingTask, PDFPageProxy } from 'pdfjs-dist'
import { installPdfFontSubstitutes, PDF_FONTS_URL } from './pdfFontSubstitutes.ts'

export const loadPdfjs = () => import('pdfjs-dist')

// pdf.js draws every page itself, so PDFs show on phones too (Chrome on Android can't show one inside a page).
export async function openPdf(data: ArrayBuffer): Promise<PDFDocumentLoadingTask> {
  const [pdfjs, worker] = await Promise.all([loadPdfjs(), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  // Fonts a PDF names without including are drawn with metric-compatible look-alikes on devices that lack them.
  installPdfFontSubstitutes()
  return pdfjs.getDocument({
    data,
    // pdf.js's own files: Liberation Sans for Arial/Helvetica, and the Symbol and Dingbats fonts.
    standardFontDataUrl: PDF_FONTS_URL,
  })
}

// Pages are read for OCR at about this width: enough detail for small print without making recognition slow.
const OCR_WIDTH = 2000

/** The page drawn large on a canvas of its own, for OCR. */
export async function pageImage(page: PDFPageProxy): Promise<HTMLCanvasElement> {
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: Math.min(OCR_WIDTH / base.width, 4) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  await page.render({ canvas, viewport }).promise
  return canvas
}
