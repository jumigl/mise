import Dexie, { type EntityTable } from 'dexie'
import type { Dataset, FlavorBook, Library } from './types'

interface Row {
  id: 'library' | 'pairings'
  value: Library | FlavorBook
  importedAt: number
}

class MiseDB extends Dexie {
  data!: EntityTable<Row, 'id'>
  constructor() {
    super('mise')
    this.version(1).stores({ data: 'id' })
  }
}

export const db = new MiseDB()

export async function loadDataset(): Promise<Dataset | undefined> {
  const [lib, pairs] = await db.data.bulkGet(['library', 'pairings'])
  if (!lib && !pairs) return undefined
  return {
    library: lib?.value as Library | undefined,
    pairings: pairs?.value as FlavorBook | undefined,
    importedAt: Math.max(lib?.importedAt ?? 0, pairs?.importedAt ?? 0),
  }
}

export async function saveParts(parts: Partial<Pick<Dataset, 'library' | 'pairings'>>) {
  const now = Date.now()
  const rows: Row[] = []
  if (parts.library) rows.push({ id: 'library', value: parts.library, importedAt: now })
  if (parts.pairings) rows.push({ id: 'pairings', value: parts.pairings, importedAt: now })
  await db.data.bulkPut(rows)
}

export async function clearData() {
  await db.data.clear()
}

/** Ask the browser not to evict our storage. iOS grants this to Home Screen apps. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
