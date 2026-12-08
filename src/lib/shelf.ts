import type { Library, Recipe } from './types'

/**
 * Whole-word ingredient matching.
 *
 * Naive substring matching in both directions is wrong: "chickpea".includes("pea")
 * made every pea recipe match a chickpea search. Compare word sets instead.
 */
export const words = (s: string) => s.split(/[ -]+/).filter(Boolean)

/** Crude singular so "tomatoes" typed by hand still finds "tomato". */
export function stem(w: string): string {
  if (w.length <= 3) return w
  if (w.endsWith('ies')) return w.slice(0, -3) + 'y'
  if (['oes', 'ches', 'shes', 'sses', 'xes'].some((s) => w.endsWith(s))) return w.slice(0, -2)
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
  return w
}

/**
 * Every word you typed must appear in the ingredient's name.
 *
 * Deliberately one-directional: letting the ingredient's words be a subset of yours
 * meant "guava paste" matched the generic "paste", so tomato and miso paste came back.
 * "paste" alone still finds every paste; "guava paste" finds only guava.
 */
export function matches(name: string, term: string): boolean {
  if (name === term) return true
  const t = words(term).map(stem)
  if (t.length === 0) return false
  const n = new Set(words(name).map(stem))
  return t.every((w) => n.has(w))
}

export const clean = (s: string) => s.trim().toLowerCase()

/** "The Food Lab: Better Home Cooking Through Science" → "The Food Lab" */
export const bookShort = (title: string) => {
  const i = title.indexOf(':')
  return i < 0 ? title : title.slice(0, i).trim()
}

export interface Hit {
  recipe: Recipe
  matched: string[] // which pantry terms this recipe satisfies
  missing: string[] // non-staple ingredients you didn't list
}

/** The cookbook shelf with an in-memory ingredient index. */
export class Shelf {
  readonly library: Library
  /** normalized ingredient name → indices into library.recipes */
  readonly index = new Map<string, number[]>()
  /** every distinct ingredient name, sorted — drives autocomplete */
  readonly vocabulary: string[]
  readonly staples: Set<string>
  private vocabCache = new Map<string, string[]>()
  private recipeCache = new Map<string, Set<number>>()
  private byId = new Map<string, Recipe>()

  constructor(library: Library) {
    this.library = library
    this.staples = new Set(library.staples)
    library.recipes.forEach((r, i) => {
      this.byId.set(r.id, r)
      for (const ing of r.ingredients) {
        if (!ing.name) continue
        const list = this.index.get(ing.name)
        if (list) list.push(i)
        else this.index.set(ing.name, [i])
      }
    })
    this.vocabulary = [...this.index.keys()].sort()
  }

  recipe(id: string) {
    return this.byId.get(id)
  }

  /** Ingredient names in the vocabulary that a typed term should match. */
  vocabularyMatches(term: string): string[] {
    const t = clean(term)
    if (t.length < 2) return []
    let hit = this.vocabCache.get(t)
    if (!hit) {
      hit = this.vocabulary.filter((name) => matches(name, t))
      this.vocabCache.set(t, hit)
    }
    return hit
  }

  recipeIndices(term: string): Set<number> {
    const t = clean(term)
    let out = this.recipeCache.get(t)
    if (!out) {
      out = new Set<number>()
      for (const name of this.vocabularyMatches(t)) for (const i of this.index.get(name) ?? []) out.add(i)
      this.recipeCache.set(t, out)
    }
    return out
  }

  /** Rank recipes by how many of the pantry terms they use. */
  search(pantry: string[], requireAll = false): Hit[] {
    const terms = pantry.map(clean).filter(Boolean)
    if (terms.length === 0) return []

    const byRecipe = new Map<number, Set<string>>()
    for (const term of terms) {
      for (const i of this.recipeIndices(term)) {
        const s = byRecipe.get(i)
        if (s) s.add(term)
        else byRecipe.set(i, new Set([term]))
      }
    }

    const hits: Hit[] = []
    for (const [i, matchedTerms] of byRecipe) {
      if (requireAll && matchedTerms.size < terms.length) continue
      const recipe = this.library.recipes[i]
      const missing = new Set<string>()
      for (const { name } of recipe.ingredients) {
        if (!name || this.staples.has(name)) continue
        if ([...matchedTerms].some((t) => matches(name, t))) continue
        missing.add(name)
      }
      hits.push({ recipe, matched: [...matchedTerms].sort(), missing: [...missing].sort() })
    }

    return hits.sort(
      (a, b) =>
        b.matched.length - a.matched.length ||
        a.missing.length - b.missing.length ||
        a.recipe.title.localeCompare(b.recipe.title),
    )
  }

  /** Plain text search across recipe titles, book titles and ingredient names. */
  textSearch(query: string): Recipe[] {
    const q = clean(query)
    if (q.length < 2) return []
    return this.library.recipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.bookTitle.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.includes(q)),
    )
  }

  /** Autocomplete suggestions ranked by how many recipes use them. */
  suggestions(prefix: string, limit = 8): string[] {
    const p = clean(prefix)
    if (p.length < 2) return []
    const count = (s: string) => this.index.get(s)?.length ?? 0
    const candidates = this.vocabulary
      .filter((v) => v === p || v.startsWith(p) || v.includes(' ' + p))
      .sort((a, b) => Number(b === p) - Number(a === p) || count(b) - count(a) || a.length - b.length)

    // Once "banana" is offered, drop "extremely ripe banana". Keeps distinct names like
    // "banana leaf", which don't END in an already-suggested name.
    const kept: string[] = []
    for (const c of candidates) {
      if (kept.some((k) => c.endsWith(' ' + k))) continue
      kept.push(c)
      if (kept.length >= limit) break
    }
    return kept
  }

  /** Recipes on the shelf that use both flavours — the book's advice, already cooked. */
  recipesWithBoth(a: string, b: string): Recipe[] {
    const sb = this.recipeIndices(b)
    return [...this.recipeIndices(a)]
      .filter((i) => sb.has(i))
      .map((i) => this.library.recipes[i])
      .sort((x, y) => x.title.localeCompare(y.title))
  }

  recipesWith(term: string): Recipe[] {
    return [...this.recipeIndices(term)].map((i) => this.library.recipes[i]).sort((x, y) => x.title.localeCompare(y.title))
  }

  recipesInBook(bookId: string): Recipe[] {
    return this.library.recipes.filter((r) => r.bookId === bookId)
  }
}

/**
 * One row per printed line. "Kosher salt and freshly ground black pepper" yields two
 * searchable names, so collapse back to the line and mark it had if any name is in the pantry.
 */
export function ingredientLines(recipe: Recipe, pantry: string[]): { raw: string; have: boolean }[] {
  const got = new Map<string, boolean>()
  for (const ing of recipe.ingredients) {
    const have = pantry.some((t) => matches(ing.name, t))
    got.set(ing.raw, (got.get(ing.raw) ?? false) || have)
  }
  return [...got].map(([raw, have]) => ({ raw, have }))
}
