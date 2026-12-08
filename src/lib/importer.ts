import type { FlavorBook, Library } from './types'

export interface Parsed {
  library?: Library
  pairings?: FlavorBook
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function asLibrary(v: unknown): Library | undefined {
  if (!isObj(v) || !Array.isArray(v.recipes) || !Array.isArray(v.books)) return undefined
  const r = v.recipes[0]
  if (r !== undefined && !(isObj(r) && typeof r.id === 'string' && Array.isArray(r.ingredients))) return undefined
  return {
    generated: typeof v.generated === 'string' ? v.generated : '',
    staples: Array.isArray(v.staples) ? (v.staples as string[]) : [],
    books: v.books as Library['books'],
    recipes: v.recipes as Library['recipes'],
    cooccur: isObj(v.cooccur) ? (v.cooccur as Library['cooccur']) : undefined,
  }
}

function asPairings(v: unknown): FlavorBook | undefined {
  if (!isObj(v) || !Array.isArray(v.entries)) return undefined
  const e = v.entries[0]
  if (e !== undefined && !(isObj(e) && typeof e.key === 'string' && Array.isArray(e.pairings))) return undefined
  // Older pairings.json files may omit the optional arrays; normalise so views never see undefined.
  const entries = (v.entries as FlavorBook['entries']).map((x) => ({
    ...x,
    meta: x.meta ?? {},
    seeAlso: x.seeAlso ?? [],
    affinities: x.affinities ?? [],
    avoid: x.avoid ?? [],
  }))
  return {
    generated: typeof v.generated === 'string' ? v.generated : '',
    source: typeof v.source === 'string' ? v.source : '',
    entries,
  }
}

/**
 * Accepts any of: the mise-data.json bundle written by update.sh ({library, pairings}),
 * a bare library.json, or a bare pairings.json.
 */
export function parseData(json: unknown): Parsed {
  if (isObj(json) && (json.library || json.pairings)) {
    const out: Parsed = { library: asLibrary(json.library), pairings: asPairings(json.pairings) }
    if (!out.library && !out.pairings) throw new Error('That bundle has neither recipes nor pairings in it.')
    return out
  }
  const library = asLibrary(json)
  if (library) return { library }
  const pairings = asPairings(json)
  if (pairings) return { pairings }
  throw new Error("That doesn't look like a Mise file. Pick mise-data.json from iCloud Drive › Mise.")
}

export async function readFiles(files: FileList | File[]): Promise<Parsed> {
  const out: Parsed = {}
  for (const f of Array.from(files)) {
    let json: unknown
    try {
      json = JSON.parse(await f.text())
    } catch {
      throw new Error(`${f.name} isn't valid JSON.`)
    }
    const p = parseData(json)
    out.library = p.library ?? out.library
    out.pairings = p.pairings ?? out.pairings
  }
  return out
}
