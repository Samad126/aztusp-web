import { useEffect, useState } from 'react'
import { Alert, Box, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { Slide } from '../../lib/officeFiles.ts'
import CellTable from './CellTable.tsx'

/** A PowerPoint deck as a column of slides: each slide's title, text, pictures and tables, then its notes. */
export default function SlidesPreview({ blob }: { blob: Blob }) {
  const { t } = useTranslation()
  const [slides, setSlides] = useState<Slide[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let read: Slide[] | null = null
    let cancelled = false
    import('../../lib/officeFiles.ts')
      .then(async ({ readSlides, revokeSlides }) => {
        read = await readSlides(blob)
        if (cancelled) revokeSlides(read)
        else setSlides(read)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      if (read) void import('../../lib/officeFiles.ts').then(({ revokeSlides }) => revokeSlides(read!))
    }
  }, [blob])

  if (failed) return <Alert severity="warning">{t('preview.failed')}</Alert>
  if (!slides) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    )
  }
  if (!slides.length) return <Alert severity="info">{t('preview.empty')}</Alert>

  return (
    <Stack spacing={2}>
      <Alert severity="info" variant="outlined">
        {t('preview.slidesNote')}
      </Alert>
      {slides.map((slide) => (
        <Paper key={slide.number} variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="overline" sx={{ color: 'text.secondary' }}>
            {t('preview.slide', { n: slide.number, total: slides.length })}
          </Typography>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            {slide.blocks.map((block, index) =>
              block.kind === 'title' ? (
                <Typography key={index} variant="h6" sx={{ fontWeight: 700, wordBreak: 'break-word' }}>
                  {block.lines!.join(' ')}
                </Typography>
              ) : block.kind === 'text' ? (
                <Box key={index}>
                  {block.lines!.map((line, lineIndex) => (
                    <Typography key={lineIndex} sx={{ wordBreak: 'break-word' }}>
                      {line}
                    </Typography>
                  ))}
                </Box>
              ) : block.kind === 'image' ? (
                <Box key={index} component="img" src={block.src} alt="" sx={{ maxWidth: '100%', maxHeight: 420, objectFit: 'contain', alignSelf: 'center' }} />
              ) : (
                <CellTable key={index} rows={block.rows!} />
              ),
            )}
            {!slide.blocks.length && (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {t('preview.emptySlide')}
              </Typography>
            )}
            {slide.notes.length > 0 && (
              <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {t('preview.notes')}
                </Typography>
                {slide.notes.map((line, index) => (
                  <Typography key={index} variant="body2" sx={{ color: 'text.secondary' }}>
                    {line}
                  </Typography>
                ))}
              </Box>
            )}
          </Stack>
        </Paper>
      ))}
    </Stack>
  )
}
