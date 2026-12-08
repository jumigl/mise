import { describe, expect, it } from 'vitest'
import { Flavor, tier } from './flavor'
import type { FlavorBook, FlavorEntry } from './types'

const e = (name: string, pairs: [string, number][], extra: Partial<FlavorEntry> = {}): FlavorEntry => ({
  name,
  key: name.toLowerCase(),
  meta: {},
  seeAlso: [],
  affinities: [],
  avoid: [],
  pairings: pairs.map(([key, strength]) => ({ text: key, key, strength })),
  ...extra,
})

const book: FlavorBook = {
  generated: '',
  source: 'test',
  entries: [
    e('Pork', [['apple', 4], ['sage', 3], ['fennel', 2]], { keys: ['pork', 'pork shoulder'] }),
    e('Apple', [['pork', 4], ['cinnamon', 3], ['caramel', 2]]),
    e('Sage', [['pork', 3], ['cinnamon', 1], ['butter', 2]]),
    e('Fennel', [['pork', 2], ['orange', 2], ['butter', 1]]),
    e('Pineapple', [['rum', 2]]),
  ],
}

describe('Flavor', () => {
  const f = new Flavor(book)

  it('looks up by any key, case-insensitively', () => {
    expect(f.entry('Pork Shoulder')?.name).toBe('Pork')
    expect(f.entry('nope')).toBeUndefined()
  })

  it('search ranks exact, then prefix, then substring', () => {
    expect(f.search('apple').map((x) => x.name)).toEqual(['Apple', 'Pineapple'])
    expect(f.search('a')).toEqual([])
  })

  it('splits pairings by tier', () => {
    expect(tier(f.entry('pork')!, 4).map((p) => p.key)).toEqual(['apple'])
  })

  it('bridges need two paths and skip first-degree partners', () => {
    const b = f.bridges(f.entry('pork')!)
    // cinnamon via apple + sage; butter via sage + fennel; caramel/orange have one path only
    expect(b.map((x) => x.key).sort()).toEqual(['butter', 'cinnamon'])
    const cinnamon = b.find((x) => x.key === 'cinnamon')!
    expect(cinnamon.via).toEqual(['Apple', 'Sage'])
    expect(cinnamon.weight).toBe(4 * 3 + 3 * 1)
    expect(b.some((x) => ['apple', 'sage', 'fennel', 'pork'].includes(x.key))).toBe(false)
  })

  it('counts pairings', () => expect(f.pairingCount).toBe(13))
})
