import { useCallback, useEffect, useMemo, useState } from 'react'
import { clearData, loadDataset, saveParts } from './lib/db'
import { Flavor } from './lib/flavor'
import type { Parsed } from './lib/importer'
import { Shelf } from './lib/shelf'
import type { Dataset } from './lib/types'

export interface AppData {
  ready: boolean
  dataset?: Dataset
  shelf?: Shelf
  flavor?: Flavor
  importParts: (p: Parsed) => Promise<void>
  clear: () => Promise<void>
}

export function useAppData(): AppData {
  const [ready, setReady] = useState(false)
  const [dataset, setDataset] = useState<Dataset>()

  useEffect(() => {
    loadDataset()
      .then(setDataset)
      .finally(() => setReady(true))
  }, [])

  const library = dataset?.library
  const pairings = dataset?.pairings
  const shelf = useMemo(() => (library ? new Shelf(library) : undefined), [library])
  const flavor = useMemo(() => (pairings ? new Flavor(pairings) : undefined), [pairings])

  const importParts = useCallback(async (p: Parsed) => {
    await saveParts(p)
    setDataset(await loadDataset())
  }, [])

  const clear = useCallback(async () => {
    await clearData()
    setDataset(undefined)
  }, [])

  return { ready, dataset, shelf, flavor, importParts, clear }
}

/** useState that survives navigating away and back (sessionStorage), or relaunches (localStorage). */
export function useStored<T>(key: string, initial: T, store: Storage = sessionStorage) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = store.getItem(key)
      return s == null ? initial : (JSON.parse(s) as T)
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      store.setItem(key, JSON.stringify(v))
    } catch {
      /* private mode / quota: state just won't persist */
    }
  }, [key, v, store])
  return [v, setV] as const
}
