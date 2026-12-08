import { useDeferredValue, useMemo } from 'react'
import { BackBar, EmptyState, Label, LargeTitle } from '../components/ui'
import { useStored } from '../data'
import { push, type Route } from '../lib/router'
import { bookShort, ingredientLines, type Shelf } from '../lib/shelf'
import type { Recipe } from '../lib/types'

export function RecipeRows({ recipes, route, showBook = true }: { recipes: Recipe[]; route: Route; showBook?: boolean }) {
  return (
    <ul className="list">
      {recipes.map((r) => (
        <li key={r.id}>
          <a className="row" href={push(route, { kind: 'r', arg: r.id })}>
            <div className="row-main">
              <span className="title display">{r.title}</span>
              {showBook && (
                <Label tone="clay" className="one-line small">
                  {bookShort(r.bookTitle)}
                </Label>
              )}
            </div>
          </a>
        </li>
      ))}
    </ul>
  )
}

// ---------- Browse ----------

export function Browse({ shelf, route }: { shelf: Shelf; route: Route }) {
  const [query, setQuery] = useStored('mise.browse', '')
  const q = useDeferredValue(query)
  const results = useMemo(() => shelf.textSearch(q), [shelf, q])
  const { recipes, books } = shelf.library

  return (
    <>
      <LargeTitle>Browse</LargeTitle>
      <div className="sticky-field">
        <form className="field" onSubmit={(e) => e.preventDefault()} role="search">
          <span className="field-mark lens" aria-hidden="true" />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Recipe, book, or ingredient"
            aria-label="Search recipes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
      </div>
      {query.trim().length < 2 ? (
        <EmptyState
          title="Search everything"
          message={`${recipes.length.toLocaleString()} recipes across ${books.length} books. Try a recipe name, a book, or an ingredient.`}
        />
      ) : results.length === 0 ? (
        <EmptyState title="No matches" message={`Nothing on your shelf matches “${query.trim()}”.`} />
      ) : (
        <>
          <div className="summary hairline">
            <Label>{results.length > 300 ? `first 300 of ${results.length}` : `${results.length} recipes`}</Label>
          </div>
          <RecipeRows recipes={results.slice(0, 300)} route={route} />
        </>
      )}
    </>
  )
}

// ---------- Books ----------

export function Books({ shelf, route }: { shelf: Shelf; route: Route }) {
  const books = useMemo(() => [...shelf.library.books].sort((a, b) => a.title.localeCompare(b.title)), [shelf])
  return (
    <>
      <LargeTitle>Books</LargeTitle>
      <ul className="list">
        {books.map((b) => (
          <li key={b.id}>
            <a className="row" href={push(route, { kind: 'b', arg: b.id })}>
              <div className="row-main">
                <span className="title display">{b.title}</span>
                {b.author && <Label className="one-line small">{b.author}</Label>}
              </div>
              <span className="count display">{b.recipeCount}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

export function BookRecipes({ shelf, route, bookId }: { shelf: Shelf; route: Route; bookId: string }) {
  const book = shelf.library.books.find((b) => b.id === bookId)
  const recipes = useMemo(() => shelf.recipesInBook(bookId), [shelf, bookId])
  return (
    <>
      <BackBar route={route} title={book ? bookShort(book.title) : undefined} />
      {book ? (
        <>
          <div className="page-head">
            <h1 className="display">{book.title}</h1>
            {book.author && <Label>{book.author}</Label>}
          </div>
          <RecipeRows recipes={recipes} route={route} showBook={false} />
        </>
      ) : (
        <EmptyState title="Book not found" message="It may have been removed in the last update." />
      )}
    </>
  )
}

// ---------- "You already own recipes that do this" ----------

export function TitledRecipes({ route, heading, recipes }: { route: Route; heading: string; recipes: Recipe[] }) {
  return (
    <>
      <BackBar route={route} />
      <div className="summary hairline">
        <Label>{heading}</Label>
      </div>
      {recipes.length ? <RecipeRows recipes={recipes} route={route} /> : <EmptyState title="None on your shelf" message="No indexed recipe uses this." />}
    </>
  )
}

// ---------- One recipe ----------

export function RecipeDetail({ shelf, route, id, pantry }: { shelf: Shelf; route: Route; id: string; pantry: string[] }) {
  const recipe = shelf.recipe(id)
  const lines = useMemo(() => (recipe ? ingredientLines(recipe, pantry) : []), [recipe, pantry])
  if (!recipe) {
    return (
      <>
        <BackBar route={route} />
        <EmptyState title="Recipe not found" message="It may have been removed in the last update." />
      </>
    )
  }
  const book = bookShort(recipe.bookTitle)
  return (
    <>
      <BackBar route={route} />
      <article className="detail">
        <a className="label tone-clay" href={`#/books/b/${encodeURIComponent(recipe.bookId)}`}>
          {book}
        </a>
        <h1 className="display detail-title">{recipe.title}</h1>
        <div className="rule-mark" />
        <Label className="section-label">Ingredients</Label>
        <ul className="ingredients">
          {lines.map((l, i) => (
            <li key={i} className={l.have ? 'have' : undefined}>
              <span className="dot" aria-hidden="true" />
              <span>{l.raw}</span>
              {l.have && <span className="sr-only"> (you have this)</span>}
            </li>
          ))}
        </ul>
        <p className="note footnote">Open {book} for the method.</p>
      </article>
    </>
  )
}
