import { useCallback, useSyncExternalStore } from 'react'
import { readStorage, writeStorage } from '@shared/lib/storage.ts'

const STORAGE_KEY = 'userhelper-snowfall'
const listeners = new Set<() => void>()
// Storage can be blocked, so the choice is also kept here for the current page.
let memory: string | null = null

function read() {
  return readStorage(STORAGE_KEY) ?? memory
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Whether the winter snow is switched on (off unless the user turned it on). Shared by the effect and the settings switch. */
export function useSnowfall(): [boolean, (on: boolean) => void] {
  const stored = useSyncExternalStore(subscribe, read)
  const setEnabled = useCallback((on: boolean) => {
    memory = on ? 'on' : null
    writeStorage(STORAGE_KEY, memory)
    listeners.forEach((l) => l())
  }, [])
  return [stored === 'on', setEnabled]
}
