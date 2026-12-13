import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Box } from '@mui/material'
import type { OcrResult } from '../../lib/ocr.ts'
import { textLayerSx } from './textLayer.ts'

const FONT = 'sans-serif'
let measurer: CanvasRenderingContext2D | null = null

function textWidth(text: string, size: number) {
  measurer ??= document.createElement('canvas').getContext('2d')
  if (!measurer) return 0
  measurer.font = `${size}px ${FONT}`
  return measurer.measureText(text).width
}

/**
 * Recognised words as invisible text over the picture they were read from, so they can be selected and copied.
 * Each word is stretched to its box, as pdf.js does for real PDF text; lines end in a <br> so a copy keeps them.
 */
export default function OcrLayer({ result }: { result: OcrResult }) {
  const ref = useRef<HTMLDivElement>(null)
  const [boxWidth, setBoxWidth] = useState(0)

  useEffect(() => {
    const box = ref.current
    if (!box) return
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const scale = boxWidth / result.width
  const lines = useMemo(
    () =>
      scale > 0
        ? result.lines.map((words) => {
            // One size per line keeps a line's words on one baseline when it is selected.
            const top = Math.min(...words.map((word) => word.y0))
            const size = Math.max(1, (Math.max(...words.map((word) => word.y1)) - top) * scale * 0.9)
            const spans = words.map((word, index) => {
              // A word and the space after it reach to the next word, so neighbours neither overlap nor leave a gap.
              const next = words[index + 1]
              const text = next ? `${word.text} ` : word.text
              const width = ((next ? next.x0 : word.x1) - word.x0) * scale
              const natural = textWidth(text, size)
              return { text, left: word.x0 * scale, top: top * scale, size, scaleX: natural > 0 && width > 0 ? width / natural : 1 }
            })
            return spans
          })
        : [],
    [result, scale],
  )

  return (
    <Box ref={ref} sx={textLayerSx} aria-hidden={false}>
      {lines.map((spans, lineIndex) => (
        <Fragment key={lineIndex}>
          {spans.map((word, index) => (
            <span
              key={index}
              className="ocr"
              style={{
                left: word.left,
                top: word.top,
                fontSize: word.size,
                fontFamily: FONT,
                transform: `scaleX(${word.scaleX})`,
              }}
            >
              {word.text}
            </span>
          ))}
          <br />
        </Fragment>
      ))}
    </Box>
  )
}
