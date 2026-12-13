import { useEffect, useRef, useState } from 'react'
import { Alert, Box, CircularProgress } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { fixSymbolFonts } from '../../lib/symbolFonts.ts'

/** A Word document drawn as pages by docx-preview, loaded only when one is opened. */
export default function DocxPreview({ blob }: { blob: Blob }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading')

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
      {/* Pages keep their paper size, so a phone scrolls sideways instead of squeezing the text. */}
      <Box
        ref={ref}
        sx={{
          overflowX: 'auto',
          color: '#000',
          '& .docx-wrapper': { bgcolor: 'action.hover', p: { xs: 1, sm: 2 }, borderRadius: 1 },
          '& .docx-wrapper > section.docx': { mb: 2, boxShadow: 2 },
        }}
      />
    </>
  )
}
