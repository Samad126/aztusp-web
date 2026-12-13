import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, CircularProgress, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { OcrResult } from '../../lib/ocr.ts'
import OcrBar, { OcrBadge, type OcrState } from './OcrBar.tsx'
import { installPdfFontSubstitutes, PDF_FONTS_URL } from './pdfFontSubstitutes.ts'
import OcrLayer from './OcrLayer.tsx'
import { textLayerSx } from './textLayer.ts'

const loadPdfjs = () => import('pdfjs-dist')

// pdf.js draws every page itself, so PDFs show on phones too (Chrome on Android can't show one inside a page).
async function openPdf(data: ArrayBuffer): Promise<PDFDocumentLoadingTask> {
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

// Canvas pixels per CSS pixel are capped, so zooming far into a long PDF doesn't use up the phone's memory.
const MAX_PIXEL_RATIO = 4

// Pages are read for OCR at about this width: enough detail for small print without making recognition slow.
const OCR_WIDTH = 2000

/** The page drawn large on a canvas of its own, for OCR. */
async function pageImage(page: PDFPageProxy): Promise<HTMLCanvasElement> {
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: Math.min(OCR_WIDTH / base.width, 4) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  await page.render({ canvas, viewport }).promise
  return canvas
}

interface PageProps {
  pdf: PDFDocumentProxy
  number: number
  width: number
  /** The preview's zoom: pages near the view are drawn at that resolution so they stay sharp. */
  zoom: number
  ocr: boolean
  onScanned: (number: number) => void
}

/**
 * One page: sized from the start so the scroll position is stable, drawn when it scrolls near the view. Its text is
 * laid over the drawing so it can be selected; a scanned page has none, and gets OCR text once OCR is turned on.
 */
function PdfPage({ pdf, number, width, zoom, ocr, onScanned }: PageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState(1.414)
  // `visible`: has come near the view (then it gets its text); `near`: is near it now (then it is redrawn on zoom).
  const [visible, setVisible] = useState(false)
  const [near, setNear] = useState(false)
  const drawn = useRef('')
  const [scanned, setScanned] = useState(false)
  const [ocrState, setOcrState] = useState<OcrState>('idle')
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null)

  useEffect(() => {
    let cancelled = false
    pdf.getPage(number).then((page) => {
      const viewport = page.getViewport({ scale: 1 })
      if (!cancelled) setRatio(viewport.height / viewport.width)
    })
    return () => {
      cancelled = true
    }
  }, [pdf, number])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting)
        if (entry.isIntersecting) setVisible(true)
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  // The drawing: redone when the width or zoom changes, for pages near the view only.
  useEffect(() => {
    if (!near || !width) return
    const ratio = Math.min((window.devicePixelRatio || 1) * zoom, MAX_PIXEL_RATIO)
    const key = `${width}@${ratio}`
    if (drawn.current === key) return
    let task: { cancel: () => void; promise: Promise<void> } | null = null
    let cancelled = false
    pdf.getPage(number).then((page) => {
      const canvas = canvasRef.current
      if (cancelled || !canvas) return
      const viewport = page.getViewport({ scale: (width / page.getViewport({ scale: 1 }).width) * ratio })
      // Drawn off-screen and swapped in, so the old drawing stays visible (just softer) until the sharp one is ready.
      const next = document.createElement('canvas')
      next.width = Math.floor(viewport.width)
      next.height = Math.floor(viewport.height)
      task = page.render({ canvas: next, viewport })
      task.promise
        .then(() => {
          if (cancelled) return
          canvas.width = next.width
          canvas.height = next.height
          canvas.getContext('2d')?.drawImage(next, 0, 0)
          drawn.current = key
        })
        .catch(() => {
          // Cancelled when the width or zoom changes or the dialog closes; the next render replaces it.
        })
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [pdf, number, width, zoom, near])

  // The selectable text, in CSS pixels of the page: the zoom scales it along with everything else.
  useEffect(() => {
    if (!visible || !width) return
    let textLayer: { cancel: () => void } | null = null
    let cancelled = false
    const textBox = textRef.current
    Promise.all([pdf.getPage(number), loadPdfjs()]).then(async ([page, pdfjs]) => {
      if (cancelled || !textBox) return
      const cssScale = width / page.getViewport({ scale: 1 }).width
      const content = await page.getTextContent()
      if (cancelled) return
      if (!content.items.some((item) => 'str' in item && item.str.trim())) {
        setScanned(true)
        onScanned(number)
        return
      }
      textBox.replaceChildren()
      textBox.style.setProperty('--scale-factor', String(cssScale))
      textBox.style.setProperty('--total-scale-factor', String(cssScale))
      const layer = new pdfjs.TextLayer({ textContentSource: content, container: textBox, viewport: page.getViewport({ scale: cssScale }) })
      textLayer = layer
      layer.render().catch(() => {
        // Cancelled by a newer render.
      })
    })
    return () => {
      cancelled = true
      textLayer?.cancel()
    }
  }, [pdf, number, width, visible, onScanned])

  useEffect(() => {
    if (!ocr || !scanned || !visible || ocrState !== 'idle') return
    let cancelled = false
    // Not set synchronously: the badge appears once the page image is being prepared.
    pdf
      .getPage(number)
      .then((page) => {
        if (!cancelled) setOcrState('running')
        return pageImage(page)
      })
      .then(async (image) => {
        const { recognize } = await import('../../lib/ocr.ts')
        return recognize(image)
      })
      .then((result) => {
        setOcrResult(result)
        setOcrState(result.lines.length ? 'done' : 'empty')
      })
      .catch(() => setOcrState('failed'))
    return () => {
      // The recognition keeps going (tesseract can't stop one job), and its result is still kept for this page.
      cancelled = true
    }
  }, [ocr, scanned, visible, ocrState, pdf, number])

  return (
    <Box ref={boxRef} sx={{ position: 'relative', width, aspectRatio: `1 / ${ratio}`, maxWidth: '100%', bgcolor: 'common.white', boxShadow: 2 }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
      <Box ref={textRef} sx={textLayerSx} />
      {ocrResult && <OcrLayer result={ocrResult} />}
      {ocr && scanned && <OcrBadge state={ocrState} />}
    </Box>
  )
}

export default function PdfPreview({ blob, zoom = 1 }: { blob: Blob; zoom?: number }) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [failed, setFailed] = useState(false)
  const [width, setWidth] = useState(0)
  const [scanned, setScanned] = useState(false)
  const [ocr, setOcr] = useState(false)
  const markScanned = useCallback(() => setScanned(true), [])

  useEffect(() => {
    let task: PDFDocumentLoadingTask | null = null
    let cancelled = false
    blob
      .arrayBuffer()
      .then(openPdf)
      .then((opened) => {
        task = opened
        if (cancelled) void opened.destroy()
        return opened.promise
      })
      .then((loaded) => !cancelled && setPdf(loaded))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      void task?.destroy()
    }
  }, [blob])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.min(Math.floor(entry.contentRect.width), 1000)))
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <Box ref={containerRef} sx={{ width: '100%' }}>
      {failed && <Alert severity="warning">{t('preview.failed')}</Alert>}
      {!pdf && !failed && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      )}
      {pdf && (
        <Stack spacing={2} sx={{ alignItems: 'center' }}>
          {scanned && <OcrBar message={t(ocr ? 'ocr.pdfRunning' : 'ocr.pdfScanned')} started={ocr} onStart={() => setOcr(true)} />}
          {Array.from({ length: pdf.numPages }, (_, index) => (
            <Stack key={index} spacing={0.5} sx={{ alignItems: 'center', width: '100%' }}>
              <PdfPage pdf={pdf} number={index + 1} width={width} zoom={zoom} ocr={ocr} onScanned={markScanned} />
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {t('preview.page', { n: index + 1, total: pdf.numPages })}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  )
}
