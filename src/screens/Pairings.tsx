import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { BackBar, EmptyState, Label, LargeTitle, Pips } from '../components/ui'
import { useStored } from '../data'
import { TIERS, tier, type Flavor } from '../lib/flavor'
import { push, type Route } from '../lib/router'
import type { Shelf } from '../lib/shelf'
import type { FlavorEntry, FlavorPairing } from '../lib/types'

export function Pairings({ flavor, route }: { flavor: Flavor; route: Route }) {
  const [query, setQuery] = useStored('mise.pairings', '')
  const q = useDeferredValue(query)
  const results = useMemo(() => flavor.search(q), [flavor, q])

  return (
    <>
      <LargeTitle>Pairings</LargeTitle>
      <div className="sticky-field">
        <form className="field" onSubmit={(e) => e.preventDefault()} role="search">
          <span className="field-mark ring" aria-hidden="true" />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="An ingredient…"
            aria-label="Look up an ingredient"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
      </div>
      {query.trim().length < 2 ? (
        <EmptyState
          title="What are you cooking with?"
          message="Type an ingredient to see what the Flavor Bible pairs it with — and which of your own recipes already do it."
        />
      ) : results.length === 0 ? (
        <EmptyState title="Not in the book" message={`The Flavor Bible has no entry for “${query.trim()}”.`} />
      ) : (
        <ul className="list">
          {results.map((e) => (
            <li key={e.key}>
              <a className="row" href={push(route, { kind: 'f', arg: e.key })}>
                <span className="title display row-main">{e.name}</span>
                <span className="count display">{e.pairings.length}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

// ---------- one ingredient ----------

export function FlavorDetail({ flavor, shelf, route, entryKey }: { flavor: Flavor; shelf?: Shelf; route: Route; entryKey: string }) {
  const entry = flavor.entry(entryKey)
  const [showSuggested, setShowSuggested] = useState(false)

  // How many of your own recipes put this ingredient with each partner.
  const counts = useMemo(() => {
    const c = new Map<string, number>()
    if (!entry || !shelf) return c
    const base = shelf.recipeIndices(entry.key)
    if (base.size === 0) return c
    for (const p of entry.pairings) {
      let n = 0
      for (const i of shelf.recipeIndices(p.key)) if (base.has(i)) n++
      if (n > 0) c.set(p.key, n)
    }
    return c
  }, [entry, shelf])

  const bridges = useMemo(() => (entry ? flavor.bridges(entry).slice(0, 10) : []), [flavor, entry])

  if (!entry) {
    return (
      <>
        <BackBar route={route} />
        <EmptyState title="Not in the book" message={`No entry for “${entryKey}”.`} />
      </>
    )
  }

  const molecular = new Set((entry.compounds?.shares ?? []).map((s) => s.key))
  const bookKeys = new Set(entry.pairings.map((p) => p.key))
  const shelfCount = shelf?.recipeIndices(entry.key).size ?? 0
  const suggested = tier(entry, 1)
  const meta = ['season', 'taste', 'weight', 'volume'].filter((k) => entry.meta[k])
  const link = (key: string) => (flavor.entry(key) ? push(route, { kind: 'f', arg: flavor.entry(key)!.key }) : undefined)

  const row = (p: FlavorPairing, level: number) => {
    const n = counts.get(p.key) ?? 0
    const pairHref = push(route, { kind: 'pair', arg: p.key })
    const target = link(p.key) ?? (n > 0 ? pairHref : undefined)
    return (
      <li key={p.key + p.text} className="pair-row">
        <span className={`aroma${molecular.has(p.key) ? ' on' : ''}`} aria-label={molecular.has(p.key) ? 'shares aroma compounds' : undefined} />
        {target ? (
          <a className={`pair-text${level >= 3 ? ' strong' : ''}`} href={target}>
            {p.text}
          </a>
        ) : (
          <span className={`pair-text${level >= 3 ? ' strong' : ''}`}>{p.text}</span>
        )}
        <span className="pair-count">
          {n > 0 && (
            <a className="badge" href={pairHref} aria-label={`${n} of your recipes use both`}>
              {n}
            </a>
          )}
        </span>
        <span className="chev" aria-hidden="true">
          {target ? '›' : ''}
        </span>
      </li>
    )
  }

  const tierBlock = (t: (typeof TIERS)[number]) => {
    const items = tier(entry, t.level)
    if (!items.length) return null
    return (
      <section key={t.level} className="tier">
        <div className="tier-head">
          <Pips level={t.level} />
          <Label tone={t.level >= 3 ? 'ink' : 'soft'}>{t.label}</Label>
          <span className="spacer" />
          <span className="display small-num">{items.length}</span>
        </div>
        <p className="note tiny">{t.blurb}</p>
        <ul className="pair-list">{items.map((p) => row(p, t.level))}</ul>
      </section>
    )
  }

  return (
    <>
      <BackBar route={route} title={entry.name} />
      <article className="detail">
        <h1 className="display detail-title">{entry.name}</h1>
        {meta.length > 0 && (
          <div className="meta-chips">
            {meta.map((k) => (
              <span key={k} className="chip outline small">
                {k} · {entry.meta[k]}
              </span>
            ))}
          </div>
        )}
        {entry.meta.techniques && <p className="note techniques">techniques · {entry.meta.techniques}</p>}

        {shelfCount > 0 && (
          <a className="action hairline" href={push(route, { kind: 'i', arg: entry.key })}>
            {shelfCount} recipes with {entry.name.toLowerCase()}
            <span aria-hidden="true">→</span>
          </a>
        )}

        <div className="rule-mark" />

        {(entry.compounds?.shares.length ?? 0) > 0 && (
          <p className="legend">
            <span className="aroma on" aria-hidden="true" />
            <Label className="tiny">also shares aroma compounds</Label>
          </p>
        )}

        {TIERS.filter((t) => t.level >= 2).map(tierBlock)}

        {suggested.length > 0 &&
          (showSuggested ? (
            tierBlock(TIERS[3])
          ) : (
            <button className="reveal hairline" onClick={() => setShowSuggested(true)}>
              <Pips level={1} />
              <Label tone="clay">Worth trying</Label>
              <span className="display small-num clay">{suggested.length}</span>
              <span className="spacer" />
              <Label tone="clay" className="tiny">
                show
              </Label>
            </button>
          ))}

        <Compounds entry={entry} flavor={flavor} bookKeys={bookKeys} link={link} />

        {bridges.length > 0 && (
          <section>
            <Label className="section-label">Two steps away</Label>
            <p className="note tiny">Not paired with {entry.name.toLowerCase()} directly, but shared by several things that are.</p>
            <ul className="num-list">
              {bridges.map((b) => (
                <NumRow key={b.key} n={b.via.length} tone="mustard" href={link(b.key)}>
                  <span>{b.display}</span>
                  <span className="note tiny one-line">via {b.via.slice(0, 3).join(', ')}</span>
                </NumRow>
              ))}
            </ul>
          </section>
        )}

        {(entry.similar?.length ?? 0) > 0 && (
          <section>
            <Label className="section-label">Behaves like</Label>
            <p className="note tiny">Pairs with many of the same things — a starting point for substitutions.</p>
            <div className="meta-chips">
              {entry.similar!.map((s) => {
                const t = flavor.entry(s.key)
                return t ? (
                  <a key={s.key} className="chip outline" href={link(s.key)}>
                    {t.name}
                  </a>
                ) : null
              })}
            </div>
          </section>
        )}

        {entry.affinities.length > 0 && (
          <section>
            <Label className="section-label">Flavor affinities</Label>
            <p className="note tiny">Combinations that work as a whole, not just in pairs.</p>
            <ul className="plain-list">
              {entry.affinities.slice(0, 12).map((a) => (
                <li key={a} className="hairline">
                  {a}
                </li>
              ))}
            </ul>
          </section>
        )}

        {entry.avoid.length > 0 && (
          <section>
            <Label tone="clay" className="section-label">
              Avoid
            </Label>
            <p>{entry.avoid.join(', ')}</p>
          </section>
        )}
      </article>
    </>
  )
}

function Compounds({ entry, flavor, bookKeys, link }: { entry: FlavorEntry; flavor: Flavor; bookKeys: Set<string>; link: (k: string) => string | undefined }) {
  const c = entry.compounds
  if (!c || c.shares.length === 0) return null
  return (
    <section>
      <Label className="section-label">Shares aroma compounds</Label>
      <p className="note tiny">
        {entry.name} carries {c.n} volatile compounds. Two ingredients sharing many is the chemical case for putting them together.
      </p>
      <ul className="num-list">
        {c.shares.slice(0, 10).map((s) => (
          <NumRow key={s.key} n={s.n} tone="olive" href={link(s.key)}>
            <span>
              {flavor.display(s.key)}
              {bookKeys.has(s.key) && <Label tone="mustard" className="tiny inline-tag">also recommended</Label>}
            </span>
          </NumRow>
        ))}
      </ul>
    </section>
  )
}

function NumRow({ n, tone, href, children }: { n: number; tone: 'olive' | 'mustard'; href?: string; children: ReactNode }) {
  const body = (
    <>
      <span className={`display num tone-${tone}`}>{n}</span>
      <span className="num-main">{children}</span>
      <span className="chev" aria-hidden="true">
        {href ? '›' : ''}
      </span>
    </>
  )
  return <li>{href ? <a className="num-row" href={href}>{body}</a> : <div className="num-row">{body}</div>}</li>
}
