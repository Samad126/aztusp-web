import { useEffect, useRef } from 'react'
import { useTheme } from '@mui/material'
import { isWinter } from '@shared/lib/season.ts'
import { useSnowfall } from './useSnowfall.ts'

interface Flake {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
}

const FLAKES_PER_PIXEL = 1 / 9000
const MAX_FLAKES = 200

function newFlake(width: number, height: number, anywhere: boolean): Flake {
  const r = 0.5 + Math.random() * 1.1
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -r * 2,
    r,
    speed: 0.1 + r * 0.17,
    drift: 0.3 + Math.random() * 0.8,
    phase: Math.random() * Math.PI * 2,
  }
}

/** Decorative falling snow over the whole app. Ignores clicks, pauses in background tabs and is off with reduced motion. */
export default function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null)
  const dark = useTheme().palette.mode === 'dark'
  const [enabled] = useSnowfall()
  const active = enabled && isWinter()

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!active || !canvas || !ctx || motion.matches) return

    const color = dark ? '255,255,255' : '150,185,225'
    let width = 0
    let height = 0
    let flakes: Flake[] = []
    let frame = 0

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(MAX_FLAKES, Math.round(width * height * FLAKES_PER_PIXEL))
      flakes = Array.from({ length: count }, () => newFlake(width, height, true))
    }

    const tick = (time: number) => {
      ctx.clearRect(0, 0, width, height)
      for (const [i, f] of flakes.entries()) {
        f.y += f.speed
        f.x += Math.sin(time / 2200 + f.phase) * 0.25 * f.drift
        if (f.y > height + f.r || f.x < -f.r || f.x > width + f.r) flakes[i] = newFlake(width, height, false)
        ctx.fillStyle = `rgba(${color},${0.3 + f.r * 0.3})`
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      frame = requestAnimationFrame(tick)
    }

    const onVisibility = () => {
      cancelAnimationFrame(frame)
      if (!document.hidden) frame = requestAnimationFrame(tick)
    }

    resize()
    frame = requestAnimationFrame(tick)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [dark, active])

  if (!active) return null

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2000 }}
    />
  )
}
