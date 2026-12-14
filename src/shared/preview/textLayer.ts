import type { SxProps, Theme } from '@mui/material'

// Invisible, selectable text laid over a drawn page (pdf.js's text layer or OCR words). The glyphs are transparent;
// only the selection highlight shows. Trimmed from pdf.js's pdf_viewer.css.
// The highlight is opaque and the layer multiplies onto the page: neighbouring boxes often overlap a little, and a
// see-through highlight would show those overlaps as darker patches, while this way the page's text still shows.
const selection = {
  background: 'rgb(179 212 252)',
  color: 'transparent',
}
const hidden = { background: 'transparent' }

export const textLayerSx: SxProps<Theme> = {
  position: 'absolute',
  inset: 0,
  overflow: 'clip',
  lineHeight: 1,
  textAlign: 'initial',
  letterSpacing: 'normal',
  wordSpacing: 'normal',
  textSizeAdjust: 'none',
  forcedColorAdjust: 'none',
  transformOrigin: '0 0',
  colorScheme: 'only light',
  mixBlendMode: 'multiply',
  '--min-font-size': 1,
  '--text-scale-factor': 'calc(var(--total-scale-factor) * var(--min-font-size))',
  '--min-font-size-inv': 'calc(1 / var(--min-font-size))',
  '& :is(span, br)': {
    color: 'transparent',
    position: 'absolute',
    whiteSpace: 'pre',
    cursor: 'text',
    transformOrigin: '0% 0%',
    userSelect: 'text',
  },
  // pdf.js sizes its spans from these variables; OCR spans set their size inline instead.
  '& > :not(.markedContent):not(.ocr), & .markedContent span:not(.markedContent)': {
    zIndex: 1,
    '--font-height': 0,
    fontSize: 'calc(var(--text-scale-factor) * var(--font-height))',
    '--scale-x': 1,
    '--rotate': '0deg',
    transform: 'rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv))',
  },
  '& .markedContent': { display: 'contents' },
  '& span[role="img"]': { userSelect: 'none', cursor: 'default' },
  '& ::selection': selection,
  '& ::-moz-selection': selection,
  // Line breaks have no place of their own and would show as marks in the page's corner.
  '& br::selection': hidden,
  '& br::-moz-selection': hidden,
}
