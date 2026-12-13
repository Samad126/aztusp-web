import { useEffect, useRef, useState } from 'react'
import { Alert, Box, CircularProgress, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'

// pdf.js draws every page itself, so PDFs show on phones too (Chrome on Android can't show one inside a page).
async function openPdf(data: ArrayBuffer): Promise<PDFDocumentLoadingTask> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs.getDocument({ data })
}

/** One page: sized from the start so the scroll position is stable, drawn when it scrolls near the view. */
function PdfPage({ pdf, number, width }: { pdf: PDFDocumentProxy; number: number; width: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState(1.414)
  const [visible, setVisible] = useState(false)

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
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: '600px 0px' })
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible || !width) return
    let task: { cancel: () => void; promise: Promise<void> } | null = null
    let cancelled = false
    pdf.getPage(number).then((page) => {
      const canvas = canvasRef.current
      if (cancelled || !canvas) return
      const scale = (width / page.getViewport({ scale: 1 }).width) * Math.min(window.devicePixelRatio || 1, 2)
      const viewport = page.getViewport({ scale })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      task = page.render({ canvas, viewport })
      task.promise.catch(() => {
        // Cancelled when the width changes or the dialog closes; the next render replaces it.
      })
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [pdf, number, width, visible])

  return (
    <Box ref={boxRef} sx={{ width, aspectRatio: `1 / ${ratio}`, maxWidth: '100%', bgcolor: 'common.white', boxShadow: 2 }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </Box>
  )
}

export default function PdfPreview({ blob }: { blob: Blob }) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [failed, setFailed] = useState(false)
  const [width, setWidth] = useState(0)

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
          {Array.from({ length: pdf.numPages }, (_, index) => (
            <Stack key={index} spacing={0.5} sx={{ alignItems: 'center', width: '100%' }}>
              <PdfPage pdf={pdf} number={index + 1} width={width} />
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
