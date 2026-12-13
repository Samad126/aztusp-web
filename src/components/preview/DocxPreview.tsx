import { useEffect, useRef, useState } from 'react'
import { Alert, Box, CircularProgress } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { fixSymbolFonts } from '../../lib/symbolFonts.ts'

/** A Word document drawn as pages by docx-preview, loaded only when one is opened. */
export default function DocxPreview({ blob, onFit }: { blob: Blob; onFit?: (zoom: number) => void }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading')
  const onFitRef = useRef(onFit)
  useEffect(() => {
    onFitRef.current = onFit
  })

  useEffect(() => {
    const container = ref.current
    if (!container) return
    let cancelled = false
    setState('loading')
    import('docx-preview')
      .then(({ renderAsync }) =>
        renderAsync(blob, container, undefined, {
          className: 'docx',
          inWrapper: true,
          ignoreLastRenderedPageBreak: true,
          breakPages: true,
          useBase64URL: true,
        }),
      )
      .then(() => {
        if (cancelled) return
        // Bullets and symbols in Wingdings/Symbol would show as empty boxes without those fonts.
        fixSymbolFonts(container)
        setState('done')
        // Pages keep their paper width; where that is wider than the view, start zoomed out to fit it.
        const wrapper = container.querySelector<HTMLElement>('.docx-wrapper')
        if (wrapper && wrapper.scrollWidth > container.clientWidth) onFitRef.current?.(container.clientWidth / wrapper.scrollWidth)
      })
      .catch(() => !cancelled && setState('failed'))
    return () => {
      cancelled = true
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
      {/* Pages keep their paper size; the preview opens zoomed out to fit them (see onFit). */}
      <Box
        ref={ref}
        sx={{
          color: '#000',
          // Grows to the page width instead of scrolling inside itself; the zoomable dialog body does the scrolling.
          '& .docx-wrapper': { bgcolor: 'action.hover', p: { xs: 1, sm: 2 }, borderRadius: 1, width: 'max-content', minWidth: '100%' },
          '& .docx-wrapper > section.docx': { mb: 2, boxShadow: 2 },
        }}
      />
    </>
  )
}
