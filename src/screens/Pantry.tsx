import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { EmptyState, Label, LargeTitle, MatchDial } from '../components/ui'
import { useStored } from '../data'
import { push, type Route } from '../lib/router'
import { bookShort, clean, type Shelf } from '../lib/shelf'

const PAGE = 150

export function Pantry({ shelf, route, pantry, setPantry }: { shelf: Shelf; route: Route; pantry: string[]; setPantry: (p: string[]) => void }) {
  const [draft, setDraft] = useState('')
  const [requireAll, setRequireAll] = useStored('mise.requireAll', true, localStorage)
  const [shown, setShown] = useState(PAGE)
  const input = useRef<HTMLInputElement>(null)

  // Typing stays responsive; results catch up a frame later.
  const deferredPantry = useDeferredValue(pantry)
  const hits = useMemo(() => shelf.search(deferredPantry, requireAll), [shelf, deferredPantry, requireAll])
  const sugg = useMemo(() => shelf.suggestions(draft), [shelf, draft])

  const add = (t: string) => {
    const c = clean(t)
    if (c && !pantry.includes(c)) setPantry([...pantry, c])
    setDraft('')
    setShown(PAGE)
    input.current?.focus()
  }
  const remove = (t: string) => {
    setPantry(pantry.filter((x) => x !== t))
    setShown(PAGE)
  }

  return (
    <>
      <LargeTitle>Mise</LargeTitle>
      <div className="sticky-field">
        <form
          className="field"
          onSubmit={(e) => {
            e.preventDefault()
            add(draft)
          }}
        >
          <span className="field-mark plus" aria-hidden="true" />
          <input
            ref={input}
            type="search"
            enterKeyHint="done"
            inputMode="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="What do you have?"
            aria-label="Add an ingredient"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </form>
        {sugg.length > 0 && (
          <div className="suggestions" role="listbox" aria-label="Suggestions">
            {sugg.map((s) => (
              <button
                key={s}
                type="button"
                role="option"
                aria-selected={false}
                className="chip outline"
                // keep the keyboard up on iOS: don't let the tap blur the input
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => add(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {pantry.length > 0 && (
        <>
          <div className="chips">
            {pantry.map((t) => (
              <button key={t} className="chip filled" onClick={() => remove(t)} aria-label={`Remove ${t}`}>
                {t}
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
          <div className="summary hairline">
            <Label>{hits.length} recipes</Label>
            <span className="dash" />
            <button className={`toggle${requireAll ? ' on' : ''}`} onClick={() => setRequireAll(!requireAll)} aria-pressed={requireAll}>
              {requireAll ? `using all ${pantry.length}` : 'using any'}
            </button>
            <span className="spacer" />
            <button
              className="label tone-soft plain"
              onClick={() => {
                setPantry([])
                setDraft('')
              }}
            >
              clear
            </button>
          </div>
        </>
      )}

      {pantry.length === 0 ? (
        <EmptyState
          animated
          title="Start with what you have"
          message={`Add an ingredient or two. Mise searches ${shelf.library.recipes.length.toLocaleString()} recipes and names the book to open.`}
        />
      ) : hits.length === 0 ? (
        <EmptyState title="Nothing uses those together" message="Remove an ingredient, or switch to “using any”." />
      ) : (
        <ul className="list">
          {hits.slice(0, shown).map((h) => (
            <li key={h.recipe.id}>
              <a className="row hit" href={push(route, { kind: 'r', arg: h.recipe.id })}>
                <MatchDial matched={h.matched.length} total={pantry.length} />
                <div className="row-main">
                  <span className="title display">{h.recipe.title}</span>
                  <Label tone="clay" className="one-line small">
                    {bookShort(h.recipe.bookTitle)}
                  </Label>
                  {h.missing.length > 0 && <span className="note one-line">also needs {h.missing.slice(0, 3).join(', ')}</span>}
                </div>
              </a>
            </li>
          ))}
          {hits.length > shown && (
            <li>
              <button className="more" onClick={() => setShown(shown + PAGE)}>
                Show {Math.min(PAGE, hits.length - shown)} more
              </button>
            </li>
          )}
        </ul>
      )}
    </>
  )
}
