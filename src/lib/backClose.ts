// Lets the browser's (or phone's) Back button close dialogs, menus and popovers, as people expect from apps.
// Each open layer gets a history entry of its own; Back leaves it, and the layer closes. A layer closed any other way
// (its X, Escape, a click outside) steps back over its entry, so Back doesn't have to be pressed twice afterwards.
//
// The entries are added with history.pushState and keep React Router's state, so the router sees the same page and
// only re-renders. The mobile menu drawer already works this way through the router (DashboardLayout).
import { useEffect, useRef } from 'react'

interface Layer {
  id: string
  close: () => void
}

const MARK = 'aztuspLayer'
// Ids carry a per-load prefix, so an entry left in history by an earlier page load never matches a new layer.
const LOAD = Math.random().toString(36).slice(2, 8)
let counter = 0

/** Open layers, bottom first. */
const layers: Layer[] = []
/** Layers opened while a step back is under way: their entries are added once it has landed. */
let waiting: Layer[] = []
/** Steps back the app started itself (history.go is asynchronous); their popstate must not close anything. */
let ownPops = 0

const markOf = (state: unknown): string | undefined =>
  state && typeof state === 'object' ? ((state as Record<string, unknown>)[MARK] as string | undefined) : undefined

function addEntry(layer: Layer) {
  const state = history.state && typeof history.state === 'object' ? history.state : {}
  history.pushState({ ...state, [MARK]: layer.id }, '')
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ownPops > 0) {
      ownPops--
      if (ownPops === 0) {
        waiting.forEach(addEntry)
        waiting = []
      }
      return
    }
    // Back (possibly several steps at once): close every layer above the entry we landed on.
    const current = markOf(history.state)
    while (layers.length && layers[layers.length - 1].id !== current) layers.pop()!.close()
  })
}

function openLayer(close: () => void): string {
  const layer = { id: `${LOAD}-${++counter}`, close }
  layers.push(layer)
  if (ownPops > 0) waiting.push(layer)
  else addEntry(layer)
  return layer.id
}

function closeLayer(id: string) {
  const index = layers.findIndex((layer) => layer.id === id)
  // Already gone: it was closed by Back.
  if (index < 0) return
  const removed = layers.splice(index)
  // Layers opened from this one (a menu inside a dialog) go with it.
  for (const layer of removed.slice(1)) layer.close()
  const withEntry = removed.filter((layer) => !waiting.includes(layer))
  waiting = waiting.filter((layer) => !removed.includes(layer))
  // Step back only while the page is still on these entries: a link in the dialog may have moved to another page.
  const current = markOf(history.state)
  if (!withEntry.length || !withEntry.some((layer) => layer.id === current)) return
  ownPops++
  history.go(-withEntry.length)
}

/** Closes the layer with Back while `open` is true. Use it for every dialog, menu, popover and dropdown. */
export function useBackClose(open: boolean, onClose: () => void) {
  const latest = useRef(onClose)
  useEffect(() => {
    latest.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const id = openLayer(() => latest.current())
    return () => closeLayer(id)
  }, [open])
}
