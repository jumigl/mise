import { useEffect, useState } from 'react'

export type Tab = 'pantry' | 'pairings' | 'browse' | 'books' | 'settings'
export const TABS: Tab[] = ['pantry', 'pairings', 'browse', 'books', 'settings']

/** One pushed screen: a kind and its argument, e.g. { kind: 'r', arg: 'b001r0001' }. */
export interface Step {
  kind: 'r' | 'b' | 'f' | 'i' | 'pair'
  arg: string
}

export interface Route {
  tab: Tab
  stack: Step[]
}

const KINDS = new Set<Step['kind']>(['r', 'b', 'f', 'i', 'pair'])

/** "#/pairings/f/pork/pair/apple" → { tab: 'pairings', stack: [f:pork, pair:apple] } */
export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const tab = (TABS as string[]).includes(parts[0]) ? (parts[0] as Tab) : 'pantry'
  const stack: Step[] = []
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const kind = parts[i] as Step['kind']
    if (!KINDS.has(kind)) break
    stack.push({ kind, arg: parts[i + 1] })
  }
  return { tab, stack }
}

export function toHash(r: Route): string {
  return '#/' + [r.tab, ...r.stack.flatMap((s) => [s.kind, s.arg])].map(encodeURIComponent).join('/')
}

/** Link target for pushing a screen on top of the current route. */
export function push(r: Route, step: Step): string {
  return toHash({ tab: r.tab, stack: [...r.stack, step] })
}

export function useRoute(): Route {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return parseHash(hash)
}

/** Back within the app; falls back to the tab root if there's no history to pop. */
export function goBack(r: Route) {
  if (history.length > 1 && r.stack.length > 0) history.back()
  else location.hash = toHash({ tab: r.tab, stack: r.stack.slice(0, -1) })
}
