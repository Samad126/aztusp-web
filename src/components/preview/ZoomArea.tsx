import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Box } from '@mui/material'
import { clampZoom, type ZoomAnchor } from '../../lib/zoom.ts'

interface Props {
  zoom: number
  onZoom: (zoom: number, anchor?: ZoomAnchor) => void
  /** Where the last zoom change should stay put; the middle of the view when not given. */
  anchor?: ZoomAnchor
  children: ReactNode
}

const DOUBLE_TAP_MS = 300
const TAP_SLOP = 12
/** The most one wheel event may zoom, in pixels of delta: exp(0.2) ≈ 1.22x per mouse-wheel notch. */
const MAX_WHEEL_DELTA = 20

const distance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const middle = (a: Touch, b: Touch) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })

/**
 * Zoomable preview content: pinch and double-tap on phones, Ctrl + wheel (and trackpad pinch) on computers, and the
 * dialog's buttons. The content keeps the width it has at 100% and is enlarged with CSS `zoom`, so it lays out once
 * and the viewers (which fit themselves to their width) don't undo the zoom; the dialog body scrolls around it.
 * While fingers are down the content is only scaled with a transform, which is cheap; the zoom is set when they lift.
 */
export default function ZoomArea({ zoom, onZoom, anchor, children }: Props) {
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [baseWidth, setBaseWidth] = useState(0)
  const zoomRef = useRef(zoom)
  const onZoomRef = useRef(onZoom)
  // The scroll position before a zoom change. Taken from scroll events, since shrinking the content makes the browser
  // clamp the scroll before the layout effect below can read it.
  const scrolled = useRef({ left: 0, top: 0 })

  useEffect(() => {
    onZoomRef.current = onZoom
  })

  useEffect(() => {
    const outer = outerRef.current
    if (!outer) return
    const observer = new ResizeObserver(([entry]) => setBaseWidth(Math.floor(entry.contentRect.width)))
    observer.observe(outer)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const scroller = outerRef.current?.parentElement
    if (!scroller) return
    const remember = () => (scrolled.current = { left: scroller.scrollLeft, top: scroller.scrollTop })
    remember()
    scroller.addEventListener('scroll', remember, { passive: true })
    return () => scroller.removeEventListener('scroll', remember)
  }, [])

  // Runs before the browser paints the new zoom: scrolls so the point under the anchor stays under it.
  useLayoutEffect(() => {
    const previous = zoomRef.current
    zoomRef.current = zoom
    const scroller = outerRef.current?.parentElement
    const inner = innerRef.current
    if (!scroller || !inner || previous === zoom) return
    const view = scroller.getBoundingClientRect()
    const { left, top } = scrolled.current
    // The content's top-left in the scroll area's coordinates. Its top doesn't move with the zoom; below 100% it is
    // centred, so its left moves by the change in the centring gap.
    const content = inner.getBoundingClientRect()
    const originY = content.top - view.top + scroller.scrollTop
    const originX = content.left - view.left + scroller.scrollLeft
    const outerWidth = outerRef.current?.clientWidth ?? 0
    const gap = (z: number) => Math.max(0, (outerWidth - baseWidth * z) / 2)
    const previousOriginX = originX - gap(zoom) + gap(previous)
    const x = (anchor?.x ?? view.left + view.width / 2) - view.left
    const y = (anchor?.y ?? view.top + view.height / 2) - view.top
    const ratio = zoom / previous
    scroller.scrollTo({ left: originX + (left + x - previousOriginX) * ratio - x, top: originY + (top + y - originY) * ratio - y, behavior: 'instant' })
    scrolled.current = { left: scroller.scrollLeft, top: scroller.scrollTop }
  }, [zoom, anchor, baseWidth])

  useEffect(() => {
    const outer = outerRef.current
    const inner = innerRef.current
    const scroller = outer?.parentElement
    if (!outer || !inner || !scroller) return

    const request = (next: number, point?: ZoomAnchor) => {
      const target = clampZoom(next)
      if (Math.abs(target - zoomRef.current) > 0.001) onZoomRef.current(target, point)
    }

    let pinch: { distance: number; zoom: number; center: ZoomAnchor; scale: number } | null = null
    let tap: { x: number; y: number; time: number; moved: boolean } | null = null
    let lastTap: { x: number; y: number; time: number } | null = null

    const setLiveScale = (scale: number, center: ZoomAnchor) => {
      const rect = inner.getBoundingClientRect()
      inner.style.transformOrigin = `${((center.x - rect.left) / rect.width) * 100}% ${((center.y - rect.top) / rect.height) * 100}%`
      inner.style.transform = `scale(${scale})`
    }
    const clearLiveScale = () => {
      inner.style.transform = ''
      inner.style.transformOrigin = ''
    }

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        const [a, b] = [event.touches[0], event.touches[1]]
        pinch = { distance: distance(a, b), zoom: zoomRef.current, center: middle(a, b), scale: 1 }
        tap = null
      } else if (event.touches.length === 1) {
        const touch = event.touches[0]
        tap = { x: touch.clientX, y: touch.clientY, time: Date.now(), moved: false }
      } else {
        tap = null
      }
    }

    const onTouchMove = (event: TouchEvent) => {
      if (pinch && event.touches.length === 2) {
        // Ours, not the browser's page zoom.
        event.preventDefault()
        const [a, b] = [event.touches[0], event.touches[1]]
        const target = clampZoom(pinch.zoom * (distance(a, b) / pinch.distance))
        pinch.scale = target / pinch.zoom
        setLiveScale(pinch.scale, pinch.center)
      } else if (tap && event.touches.length === 1) {
        const touch = event.touches[0]
        if (Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > TAP_SLOP) tap.moved = true
      }
    }

    const onTouchEnd = (event: TouchEvent) => {
      if (pinch && event.touches.length < 2) {
        const { scale, zoom: start, center } = pinch
        pinch = null
        clearLiveScale()
        request(start * scale, center)
        lastTap = null
        return
      }
      if (tap && !tap.moved && event.touches.length === 0 && Date.now() - tap.time < 250) {
        const now = Date.now()
        if (lastTap && now - lastTap.time < DOUBLE_TAP_MS && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < TAP_SLOP * 2) {
          // Double tap: in to 2x where tapped, or back to 100%.
          event.preventDefault()
          request(zoomRef.current > 1.05 ? 1 : 2, { x: tap.x, y: tap.y })
          lastTap = null
        } else {
          lastTap = { x: tap.x, y: tap.y, time: now }
        }
      }
      tap = null
    }

    const onWheel = (event: WheelEvent) => {
      // Ctrl + wheel, and a trackpad pinch (which browsers report as Ctrl + wheel).
      if (!event.ctrlKey) return
      event.preventDefault()
      // A pinch sends many small deltas, but a mouse wheel sends ~100px (or a few lines) per notch, which would zoom
      // ~2.7x at once. Bring both to pixels and cap each event, so one notch is a ~20% step.
      const pixels = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 800 : 1)
      const delta = Math.max(-MAX_WHEEL_DELTA, Math.min(MAX_WHEEL_DELTA, pixels))
      request(zoomRef.current * Math.exp(-delta * 0.01), { x: event.clientX, y: event.clientY })
    }

    // Safari's own pinch zoom of the page.
    const stopGesture = (event: Event) => event.preventDefault()

    scroller.addEventListener('touchstart', onTouchStart, { passive: true })
    scroller.addEventListener('touchmove', onTouchMove, { passive: false })
    scroller.addEventListener('touchend', onTouchEnd, { passive: false })
    scroller.addEventListener('touchcancel', onTouchEnd, { passive: false })
    scroller.addEventListener('wheel', onWheel, { passive: false })
    scroller.addEventListener('gesturestart', stopGesture)
    return () => {
      scroller.removeEventListener('touchstart', onTouchStart)
      scroller.removeEventListener('touchmove', onTouchMove)
      scroller.removeEventListener('touchend', onTouchEnd)
      scroller.removeEventListener('touchcancel', onTouchEnd)
      scroller.removeEventListener('wheel', onWheel)
      scroller.removeEventListener('gesturestart', stopGesture)
    }
  }, [])

  return (
    // Centres the content once it is zoomed out below the view's width; `safe` keeps it at the left edge (so all of it
    // can be scrolled to) when it is wider. Auto margins don't work here: they see the unzoomed width, which fills the row.
    <Box ref={outerRef} sx={{ width: '100%', display: 'flex', justifyContent: 'safe center' }}>
      <Box
        ref={innerRef}
        style={{ width: baseWidth || '100%', flexShrink: 0, zoom, willChange: 'transform' }}
      >
        {children}
      </Box>
    </Box>
  )
}
