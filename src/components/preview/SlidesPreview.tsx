import { useEffect, useRef, useState } from 'react'
import { Alert, Box, CircularProgress } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { fixSymbolFonts } from '../../lib/symbolFonts.ts'

/**
 * A PowerPoint deck drawn slide by slide with its real layout (backgrounds, shapes, positioned text, pictures, tables,
 * charts) by pptx-renderer. Slides are mounted as they scroll into view and parsed on demand, so long decks stay fast.
 */
export default function SlidesPreview({ blob }: { blob: Blob }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading')

  useEffect(() => {
    const container = ref.current
    if (!container) return
    const controller = new AbortController()
    let viewer: { destroy: () => void } | null = null
    Promise.all([import('@aiden0z/pptx-renderer'), blob.arrayBuffer()])
      .then(async ([{ PptxViewer, RECOMMENDED_ZIP_LIMITS }, data]) => {
        viewer = await PptxViewer.open(data, container, {
          // The file comes from a teacher's upload, so the zip is read with the library's limits for untrusted files.
          zipLimits: RECOMMENDED_ZIP_LIMITS,
          fitMode: 'contain',
          lazySlides: true,
          lazyMedia: true,
          // The dialog body scrolls, not the window, so slides are mounted against it.
          scrollContainer: container.closest<HTMLElement>('.MuiDialogContent-root') ?? undefined,
          listOptions: { windowed: true, initialSlides: 3, batchSize: 4 },
          // Only EMF pictures with a PDF inside need pdf.js; leaving it out keeps a deck from loading it.
          pdfjs: false,
          // Bullets drawn with Wingdings/Symbol would be empty boxes without those fonts; fixed per slide as it mounts.
          onSlideRendered: (_index, element) => fixSymbolFonts(element),
          signal: controller.signal,
        })
        if (controller.signal.aborted) viewer.destroy()
        else setState('done')
      })
      .catch(() => !controller.signal.aborted && setState('failed'))
    return () => {
      controller.abort()
      viewer?.destroy()
      container.replaceChildren()
    }
  }, [blob])

  return (
    <>
      {state === 'loading' && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      )}
      {state === 'failed' && <Alert severity="warning">{t('preview.failed')}</Alert>}
      <Box ref={ref} sx={{ width: '100%', color: '#000' }} />
    </>
  )
}
