import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Box } from '@mui/material'

/** Wraps content so files can be dropped onto it. Drag-enter/leave fire for every child, so a counter tracks when the drag really leaves. */
export default function FileDropZone({
  onFiles,
  disabled = false,
  children,
}: {
  onFiles: (files: File[]) => void
  disabled?: boolean
  children: ReactNode
}) {
  const [active, setActive] = useState(false)
  const depth = useRef(0)

  const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files')

  const reset = () => {
    depth.current = 0
    setActive(false)
  }

  return (
    <Box
      onDragEnter={(event) => {
        if (disabled || !hasFiles(event)) return
        event.preventDefault()
        depth.current += 1
        setActive(true)
      }}
      onDragOver={(event) => {
        if (disabled || !hasFiles(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDragLeave={(event) => {
        if (disabled || !hasFiles(event)) return
        depth.current = Math.max(0, depth.current - 1)
        if (depth.current === 0) setActive(false)
      }}
      onDrop={(event) => {
        if (disabled || !hasFiles(event)) return
        event.preventDefault()
        reset()
        const files = Array.from(event.dataTransfer.files)
        if (files.length) onFiles(files)
      }}
      sx={(theme) => ({
        p: 2,
        border: '2px dashed',
        borderColor: active ? 'primary.main' : 'divider',
        borderRadius: 2,
        bgcolor: active ? `color-mix(in srgb, ${theme.palette.primary.main} 8%, transparent)` : 'transparent',
        transition: 'border-color 120ms, background-color 120ms',
        opacity: disabled ? 0.6 : 1,
      })}
    >
      {children}
    </Box>
  )
}
