import 'fake-indexeddb/auto'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { clearData, loadDataset, saveParts } from './db'
import { Flavor } from './flavor'
import { parseData, readFiles } from './importer'
import { parseHash, push, toHash } from './router'
import { Shelf } from './shelf'

const library = { generated: 'g', staples: [], books: [], recipes: [{ id: 'r1', bookId: 'b', bookTitle: 'B', title: 'T', ingredients: [] }] }
const pairings = { generated: 'g', source: 's', entries: [{ name: 'A', key: 'a', meta: {}, pairings: [] }] }

describe('parseData', () => {
  it('accepts a bundle', () => {
    const p = parseData({ library, pairings })
    expect(p.library?.recipes).toHaveLength(1)
    expect(p.pairings?.entries[0].affinities).toEqual([]) // optional arrays filled in
  })
  it('accepts bare files', () => {
    expect(parseData(library).library).toBeDefined()
    expect(parseData(pairings).pairings).toBeDefined()
  })
  it('rejects anything else', () => {
    expect(() => parseData({ hello: 1 })).toThrow(/Mise file/)
    expect(() => parseData([1, 2])).toThrow()
    expect(() => parseData({ library: { nope: 1 } })).toThrow(/neither/)
  })
  it('reads several files and merges them', async () => {
    const files = [new File([JSON.stringify(library)], 'library.json'), new File([JSON.stringify(pairings)], 'pairings.json')]
    const p = await readFiles(files)
    expect(p.library && p.pairings).toBeTruthy()
  })
  it('reports bad JSON by file name', async () => {
    await expect(readFiles([new File(['{oops'], 'x.json')])).rejects.toThrow(/x.json/)
  })
})

describe('db', () => {
  it('round-trips and keeps the other half when one is updated', async () => {
    await clearData()
    expect(await loadDataset()).toBeUndefined()
    await saveParts(parseData({ library, pairings }))
    await saveParts({ library: { ...library, generated: 'new' } })
    const d = await loadDataset()
    expect(d?.library?.generated).toBe('new')
    expect(d?.pairings?.source).toBe('s')
  })
})

describe('router', () => {
  it('round-trips routes with awkward keys', () => {
    const r = { tab: 'pairings' as const, stack: [{ kind: 'f' as const, arg: 'vinegar: balsamic/sherry' }] }
    expect(parseHash(toHash(r))).toEqual(r)
  })
  it('falls back to pantry and drops unknown steps', () => {
    expect(parseHash('#/nope')).toEqual({ tab: 'pantry', stack: [] })
    expect(parseHash('#/books/b/b001/zz/1')).toEqual({ tab: 'books', stack: [{ kind: 'b', arg: 'b001' }] })
  })
  it('push appends a step', () => {
    expect(push({ tab: 'books', stack: [] }, { kind: 'b', arg: 'b1' })).toBe('#/books/b/b1')
  })
})

// Parity check against the real index on the Mac. Skipped in CI, where the data never exists.
const real = join(homedir(), 'Mise/data')
describe.skipIf(!existsSync(join(real, 'library.json')))('real data', () => {
  it('loads and searches the actual shelf', () => {
    const lib = parseData(JSON.parse(readFileSync(join(real, 'library.json'), 'utf8'))).library!
    const shelf = new Shelf(lib)
    expect(lib.recipes.length).toBeGreaterThan(1000)
    const hits = shelf.search(['fennel', 'pork'])
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((h) => h.matched.length >= 1)).toBe(true)
    expect(shelf.search(['pea']).some((h) => h.recipe.ingredients.every((i) => !/\bpeas?\b/.test(i.name)))).toBe(false)
  })
  it('loads the flavor graph', () => {
    const fb = parseData(JSON.parse(readFileSync(join(real, 'pairings.json'), 'utf8'))).pairings!
    const f = new Flavor(fb)
    const pork = f.search('pork')[0]
    expect(pork).toBeDefined()
    expect(f.bridges(pork).length).toBeGreaterThan(0)
  })
})
