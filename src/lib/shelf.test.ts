import { describe, expect, it } from 'vitest'
import { bookShort, ingredientLines, matches, Shelf, stem } from './shelf'
import type { Library, Recipe } from './types'

const r = (id: string, title: string, names: string[], raws?: string[]): Recipe => ({
  id,
  bookId: id.startsWith('b2') ? 'b2' : 'b1',
  bookTitle: id.startsWith('b2') ? 'The Food Lab: Better Home Cooking' : 'Salt Fat Acid Heat',
  title,
  ingredients: names.map((name, i) => ({ name, raw: raws?.[i] ?? name })),
})

const lib: Library = {
  generated: '2026-08-29T00:00:00Z',
  staples: ['salt', 'olive oil'],
  books: [
    { id: 'b1', title: 'Salt Fat Acid Heat', author: 'Samin Nosrat', file: 'x.epub', recipeCount: 4 },
    { id: 'b2', title: 'The Food Lab: Better Home Cooking', author: 'J. Kenji López-Alt', file: 'y.epub', recipeCount: 2 },
  ],
  recipes: [
    r('b1r1', 'Hummus', ['chickpea', 'tahini', 'lemon', 'salt']),
    r('b1r2', 'Pea Soup', ['pea', 'onion', 'salt']),
    r('b1r3', 'Guava Toast', ['guava paste', 'bread']),
    r('b1r4', 'Pasta Sauce', ['tomato paste', 'garlic', 'olive oil', 'onion']),
    r('b2r1', 'Banana Bread', ['banana', 'flour', 'egg']),
    r('b2r2', 'Smoothie', ['extremely ripe banana', 'banana leaf', 'yogurt']),
  ],
}

describe('stem', () => {
  it('singularises common plurals', () => {
    expect(stem('tomatoes')).toBe('tomato')
    expect(stem('berries')).toBe('berry')
    expect(stem('peaches')).toBe('peach')
    expect(stem('onions')).toBe('onion')
    expect(stem('glass')).toBe('glass')
    expect(stem('peas')).toBe('pea')
  })
})

describe('matches', () => {
  it('is whole-word: pea does not match chickpea', () => {
    expect(matches('chickpea', 'pea')).toBe(false)
    expect(matches('pea', 'pea')).toBe(true)
  })
  it('is one-directional: guava paste does not match tomato paste', () => {
    expect(matches('tomato paste', 'guava paste')).toBe(false)
    expect(matches('guava paste', 'paste')).toBe(true)
    expect(matches('tomato paste', 'paste')).toBe(true)
  })
  it('handles typed plurals', () => {
    expect(matches('tomato paste', 'tomatoes')).toBe(true)
  })
})

describe('Shelf.search', () => {
  const shelf = new Shelf(lib)

  it('ranks by terms matched, then fewest missing', () => {
    const hits = shelf.search(['onion', 'garlic'])
    expect(hits.map((h) => h.recipe.id)).toEqual(['b1r4', 'b1r2'])
    expect(hits[0].matched).toEqual(['garlic', 'onion'])
  })

  it('requireAll drops partial matches', () => {
    expect(shelf.search(['onion', 'garlic'], true).map((h) => h.recipe.id)).toEqual(['b1r4'])
  })

  it('lists missing ingredients, ignoring staples', () => {
    const [hit] = shelf.search(['chickpea'])
    expect(hit.missing).toEqual(['lemon', 'tahini'])
  })

  it('does not return chickpea recipes for pea', () => {
    expect(shelf.search(['pea']).map((h) => h.recipe.id)).toEqual(['b1r2'])
  })

  it('normalises case and whitespace, and ignores blanks', () => {
    expect(shelf.search(['  Pea ', ''])).toHaveLength(1)
    expect(shelf.search([])).toEqual([])
  })
})

describe('Shelf.suggestions', () => {
  const shelf = new Shelf(lib)
  it('needs two characters', () => expect(shelf.suggestions('b')).toEqual([]))
  it('drops longer forms of an offered name but keeps distinct ones', () => {
    const s = shelf.suggestions('banana')
    expect(s[0]).toBe('banana')
    expect(s).toContain('banana leaf')
    expect(s).not.toContain('extremely ripe banana')
  })
  it('matches word starts inside names', () => expect(shelf.suggestions('past')).toEqual(expect.arrayContaining(['guava paste', 'tomato paste'])))
})

describe('Shelf lookups', () => {
  const shelf = new Shelf(lib)
  it('text search covers title, book and ingredient', () => {
    expect(shelf.textSearch('hummus').map((r) => r.id)).toEqual(['b1r1'])
    expect(shelf.textSearch('food lab')).toHaveLength(2)
    expect(shelf.textSearch('tahini')).toHaveLength(1)
  })
  it('finds recipes using both ingredients', () => {
    expect(shelf.recipesWithBoth('onion', 'garlic').map((r) => r.id)).toEqual(['b1r4'])
    expect(shelf.recipesWithBoth('onion', 'nothing')).toEqual([])
  })
  it('lists a book', () => expect(shelf.recipesInBook('b2')).toHaveLength(2))
  it('looks up by id', () => expect(shelf.recipe('b2r1')?.title).toBe('Banana Bread'))
})

describe('ingredientLines', () => {
  it('collapses printed lines and marks any matching name as had', () => {
    const recipe = r('x', 'Seasoned', ['salt', 'black pepper', 'pork'], ['Salt and pepper', 'Salt and pepper', '1 lb pork'])
    expect(ingredientLines(recipe, ['pepper'])).toEqual([
      { raw: 'Salt and pepper', have: true },
      { raw: '1 lb pork', have: false },
    ])
  })
})

it('bookShort trims subtitles', () => {
  expect(bookShort('The Food Lab: Better Home Cooking')).toBe('The Food Lab')
  expect(bookShort('Plenty')).toBe('Plenty')
})
