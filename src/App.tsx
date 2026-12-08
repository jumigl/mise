import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { EmptyState, TabIcon, ToastProvider } from './components/ui'
import { useAppData, useStored, type AppData } from './data'
import { TABS, toHash, useRoute, type Route, type Tab } from './lib/router'
import { BookRecipes, Books, Browse, RecipeDetail, TitledRecipes } from './screens/Lists'
import { FlavorDetail, Pairings } from './screens/Pairings'
import { Pantry } from './screens/Pantry'
import { ImportButton, Settings, Welcome } from './screens/Settings'

const LABELS: Record<Tab, string> = { pantry: 'Pantry', pairings: 'Pairings', browse: 'Browse', books: 'Books', settings: 'Settings' }

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  )
}

function Shell() {
  const data = useAppData()
  const route = useRoute()
  const hash = toHash(route)
  const [pantry, setPantry] = useStored<string[]>('mise.pantry', [], localStorage)

  // Each tab remembers where you were, like the native tab bar.
  const [lastInTab, setLastInTab] = useState<Partial<Record<Tab, string>>>({})
  const tab = route.tab
  if (lastInTab[tab] !== hash) setLastInTab({ ...lastInTab, [tab]: hash })

  // Restore scroll position per screen, so Back lands where you left.
  const scrolls = useRef(new Map<string, number>())
  useEffect(() => {
    const on = () => scrolls.current.set(hash, scrollY)
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [hash])
  useLayoutEffect(() => {
    scrollTo(0, scrolls.current.get(hash) ?? 0)
  }, [hash])

  if (!data.ready) return null

  const hasAny = !!(data.shelf || data.flavor)
  return (
    <>
      <main className="app">{hasAny ? <Screen data={data} route={route} pantry={pantry} setPantry={setPantry} /> : <Welcome data={data} />}</main>
      {hasAny && (
        <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => {
            const current = route.tab === t
            const root = toHash({ tab: t, stack: [] })
            return (
              <a key={t} href={current ? root : (lastInTab[t] ?? root)} aria-current={current ? 'page' : undefined}>
                <TabIcon name={t} />
                {LABELS[t]}
              </a>
            )
          })}
        </nav>
      )}
    </>
  )
}

function Screen({ data, route, pantry, setPantry }: { data: AppData; route: Route; pantry: string[]; setPantry: (p: string[]) => void }) {
  const { shelf, flavor } = data
  const top = route.stack.at(-1)

  if (route.tab === 'settings') return <Settings data={data} />

  const needShelf = (
    <EmptyState title="No cookbooks loaded" message="Load mise-data.json from iCloud Drive to search your shelf.">
      <div className="welcome-actions">
        <ImportButton data={data}>Choose file</ImportButton>
      </div>
    </EmptyState>
  )
  const needFlavor = (
    <EmptyState title="No pairing data" message="This file didn't include pairings. Load mise-data.json to add them.">
      <div className="welcome-actions">
        <ImportButton data={data}>Choose file</ImportButton>
      </div>
    </EmptyState>
  )

  if (top) {
    switch (top.kind) {
      case 'r':
        // Only the Pantry tab highlights what you have.
        return shelf ? <RecipeDetail shelf={shelf} route={route} id={top.arg} pantry={route.tab === 'pantry' ? pantry : []} /> : needShelf
      case 'b':
        return shelf ? <BookRecipes shelf={shelf} route={route} bookId={top.arg} /> : needShelf
      case 'f':
        return flavor ? <FlavorDetail flavor={flavor} shelf={shelf} route={route} entryKey={top.arg} /> : needFlavor
      case 'i': {
        if (!shelf) return needShelf
        const name = flavor?.display(top.arg) ?? top.arg
        const recipes = shelf.recipesWith(top.arg)
        return <TitledRecipes route={route} heading={`${recipes.length} recipes with ${name.toLowerCase()}`} recipes={recipes} />
      }
      case 'pair': {
        if (!shelf) return needShelf
        const a = route.stack.findLast((s) => s.kind === 'f')?.arg ?? ''
        const entry = flavor?.entry(a)
        const bText = entry?.pairings.find((p) => p.key === top.arg)?.text ?? top.arg
        return <TitledRecipes route={route} heading={`${entry?.name ?? a} + ${bText}`} recipes={shelf.recipesWithBoth(a, top.arg)} />
      }
    }
  }

  switch (route.tab) {
    case 'pantry':
      return shelf ? <Pantry shelf={shelf} route={route} pantry={pantry} setPantry={setPantry} /> : needShelf
    case 'pairings':
      return flavor ? <Pairings flavor={flavor} route={route} /> : needFlavor
    case 'browse':
      return shelf ? <Browse shelf={shelf} route={route} /> : needShelf
    case 'books':
      return shelf ? <Books shelf={shelf} route={route} /> : needShelf
  }
}
