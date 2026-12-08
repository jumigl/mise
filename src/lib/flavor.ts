import { clean } from './shelf'
import type { FlavorBook, FlavorEntry, FlavorPairing } from './types'

/** The book's four typographic levels, named. */
export const TIERS = [
  { level: 4, label: 'Essential', blurb: 'near-universal agreement' },
  { level: 3, label: 'Excellent', blurb: 'widely recommended' },
  { level: 2, label: 'Good', blurb: 'commonly recommended' },
  { level: 1, label: 'Worth trying', blurb: 'occasionally recommended' },
] as const

export const lookupKeys = (e: FlavorEntry) => e.keys ?? [e.key]
export const tier = (e: FlavorEntry, level: number): FlavorPairing[] => e.pairings.filter((p) => p.strength === level)

/** A flavour two steps out: not paired directly, but shared by several things that are. */
export interface Bridge {
  key: string
  display: string
  via: string[]
  weight: number
}

/** The Flavor Bible, as a graph. */
export class Flavor {
  readonly book: FlavorBook
  private index = new Map<string, FlavorEntry>()

  constructor(book: FlavorBook) {
    this.book = book
    for (const e of book.entries) for (const k of lookupKeys(e)) if (!this.index.has(k)) this.index.set(k, e)
  }

  get pairingCount() {
    return this.book.entries.reduce((n, e) => n + e.pairings.length, 0)
  }

  entry(key: string) {
    return this.index.get(key.toLowerCase())
  }

  display(key: string) {
    return this.index.get(key)?.name ?? key
  }

  /** Entries whose name matches what's been typed, best-first. */
  search(query: string, limit = 30): FlavorEntry[] {
    const q = clean(query)
    if (q.length < 2) return []
    const hits = this.book.entries.filter(
      (e) => lookupKeys(e).some((k) => k === q || k.startsWith(q) || k.includes(' ' + q)) || e.name.toLowerCase().includes(q),
    )
    const exact = (e: FlavorEntry) => Number(lookupKeys(e).includes(q))
    const prefix = (e: FlavorEntry) => Number(lookupKeys(e).some((k) => k.startsWith(q)))
    hits.sort(
      (a, b) =>
        exact(b) - exact(a) ||
        prefix(b) - prefix(a) ||
        b.pairings.length - a.pairings.length ||
        a.name.localeCompare(b.name),
    )
    const seen = new Set<string>()
    return hits.filter((e) => !seen.has(e.key) && seen.add(e.key)).slice(0, limit)
  }

  /** Second-degree flavours, ranked by how many of the ingredient's own partners also recommend them. */
  bridges(entry: FlavorEntry, limit = 20): Bridge[] {
    const first = new Set(entry.pairings.map((p) => p.key))
    const own = new Set(lookupKeys(entry))
    const weight = new Map<string, number>()
    const via = new Map<string, Set<string>>()

    for (const p of entry.pairings) {
      const neighbour = this.index.get(p.key)
      if (!neighbour || neighbour.key === entry.key) continue
      for (const q of neighbour.pairings) {
        if (q.key === entry.key || first.has(q.key) || own.has(q.key)) continue
        weight.set(q.key, (weight.get(q.key) ?? 0) + p.strength * q.strength)
        const v = via.get(q.key) ?? new Set<string>()
        v.add(neighbour.name)
        via.set(q.key, v)
      }
    }

    const out: Bridge[] = []
    for (const [key, w] of weight) {
      const paths = [...(via.get(key) ?? [])].sort()
      if (paths.length < 2) continue // one link is noise, not a bridge
      out.push({ key, display: this.display(key), via: paths, weight: w })
    }
    return out.sort((a, b) => b.via.length - a.via.length || b.weight - a.weight).slice(0, limit)
  }
}
