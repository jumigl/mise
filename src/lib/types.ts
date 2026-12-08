// Mirrors library.json (ingest/ingest.py) and pairings.json (ingest/flavor.py + compounds.py).

export interface Ingredient {
  raw: string // "2 medium spring onions, quartered"
  name: string // "scallion" — normalized, searchable
}

export interface Recipe {
  id: string
  bookId: string
  bookTitle: string
  title: string
  ingredients: Ingredient[]
}

export interface Book {
  id: string
  title: string
  author: string
  file: string
  recipeCount: number
}

/** An ingredient this shelf actually puts alongside another: name, count, lift. */
export interface CoPartner {
  n: string
  c: number
  l: number
}

export interface Library {
  generated: string
  staples: string[]
  books: Book[]
  recipes: Recipe[]
  cooccur?: Record<string, CoPartner[]>
}

export interface FlavorPairing {
  text: string // as printed: "vinegar: balsamic, sherry"
  key: string // normalized for lookup: "vinegar"
  strength: number // 1 suggested … 4 the authors' favourite
}

export interface CompoundShare {
  key: string
  n: number // shared volatile compounds
  score: number
}

export interface FlavorEntry {
  name: string
  key: string
  keys?: string[]
  meta: Record<string, string>
  seeAlso: string[]
  pairings: FlavorPairing[]
  affinities: string[]
  avoid: string[]
  similar?: { key: string; score: number }[]
  compounds?: { n: number; shares: CompoundShare[] }
}

export interface FlavorBook {
  generated: string
  source: string
  entries: FlavorEntry[]
}

/** What the app keeps on-device: one or both halves of the data. */
export interface Dataset {
  library?: Library
  pairings?: FlavorBook
  importedAt: number
}
