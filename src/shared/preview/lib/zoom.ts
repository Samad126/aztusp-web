/** Zoom limits of the file preview (1 = 100%). */
export const MIN_ZOOM = 0.25
export const MAX_ZOOM = 5

export const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))

/** A point on screen (client coordinates) that should stay put while the zoom changes. */
export interface ZoomAnchor {
  x: number
  y: number
}
