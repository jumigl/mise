import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EmptyState, Label, LargeTitle, useToast } from '../components/ui'
import type { AppData } from '../data'
import { requestPersistence } from '../lib/db'
import { readFiles } from '../lib/importer'

/** A hidden file input behind a real button. iOS opens the Files picker (iCloud Drive included). */
export function ImportButton({ data, children, className = 'btn' }: { data: AppData; children: ReactNode; className?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setError(undefined)
    try {
      const parts = await readFiles(files)
      await data.importParts(parts)
      const bits = [parts.library && `${parts.library.recipes.length.toLocaleString()} recipes`, parts.pairings && `${parts.pairings.entries.length} pairing entries`]
      toast(`Loaded ${bits.filter(Boolean).join(' and ')}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <>
      <input ref={input} type="file" accept=".json,application/json" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      <button className={className} onClick={() => input.current?.click()} disabled={busy}>
        {busy ? 'Loading…' : children}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

export function Welcome({ data }: { data: AppData }) {
  return (
    <EmptyState
      animated
      title="Load your shelf"
      message={
        <>
          Mise keeps your cookbook index on this device only. On the Mac, run <code>~/Mise/update.sh</code>, then pick{' '}
          <strong>mise-data.json</strong> from <strong>iCloud Drive › Mise</strong>.
        </>
      }
    >
      <div className="welcome-actions">
        <ImportButton data={data}>Choose mise-data.json</ImportButton>
      </div>
      <InstallHint />
    </EmptyState>
  )
}

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function InstallHint() {
  const [hidden, setHidden] = useState(() => localStorage.getItem('mise.installHint') === 'hidden')
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  if (hidden || !ios || isStandalone()) return null
  return (
    <div className="banner">
      <p>
        Install Mise: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. It opens full-screen, works offline, and iOS keeps
        its data safe there.
      </p>
      <button
        className="label tone-clay plain"
        onClick={() => {
          localStorage.setItem('mise.installHint', 'hidden')
          setHidden(true)
        }}
      >
        Dismiss
      </button>
    </div>
  )
}

export function Settings({ data }: { data: AppData }) {
  const { dataset, shelf, flavor } = data
  const toast = useToast()
  const [persisted, setPersisted] = useState<boolean>()
  const [usedMb, setUsedMb] = useState<number>()
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    ;(async () => {
      setPersisted(await requestPersistence())
      const est = await navigator.storage?.estimate?.()
      if (est?.usage != null) setUsedMb(est.usage / 1e6)
    })()
  }, [dataset])

  const lib = dataset?.library
  return (
    <>
      <LargeTitle>Settings</LargeTitle>
      <div className="detail settings">
        <Label className="section-label first">Library</Label>
        <Row k="Recipes" v={shelf ? `${lib!.recipes.length.toLocaleString()} · ${lib!.books.length} books` : '—'} />
        <Row k="Pairings" v={flavor ? `${flavor.book.entries.length} ingredients · ${flavor.pairingCount.toLocaleString()} pairings` : 'not loaded'} />
        {lib?.generated && <Row k="Indexed on Mac" v={new Date(lib.generated).toLocaleDateString()} />}
        {dataset && <Row k="Loaded here" v={new Date(dataset.importedAt).toLocaleDateString()} />}
        {usedMb != null && <Row k="Storage" v={`${usedMb.toFixed(1)} MB${persisted ? ' · protected' : ''}`} />}

        <Label className="section-label">Update</Label>
        <ImportButton data={data} className="action hairline">
          Load new mise-data.json <span aria-hidden="true">→</span>
        </ImportButton>
        <p className="note">
          Added a cookbook? Drop it in <code>~/Desktop/Cookbooks</code>, run <code>~/Mise/update.sh</code> on the Mac, then load the new file here
          from iCloud Drive › Mise.
        </p>
        {persisted === false && <p className="note">Add Mise to your Home Screen so iOS doesn't clear its storage.</p>}

        <InstallHint />

        <Label className="section-label">Pairing sources</Label>
        <Source title="The Flavor Bible" detail="Karen Page & Andrew Dornenburg — chef consensus, four levels of recommendation" />
        <Source title="Flavor network" detail="Ahn, Ahnert, Bagrow & Barabási, Scientific Reports 1:196 (2011) — shared volatile compounds" />
        <Source title="Your cookbooks" detail="recipe counts drawn from the books you've indexed" />

        <Label className="section-label">This device</Label>
        {confirming ? (
          <div className="confirm">
            <p>Remove the cookbook index from this device? You can load it again from iCloud Drive.</p>
            <div className="confirm-actions">
              <button className="btn ghost" onClick={() => setConfirming(false)}>
                Cancel
              </button>
              <button
                className="btn danger"
                onClick={async () => {
                  await data.clear()
                  setConfirming(false)
                  location.hash = '#/pantry'
                  toast('Removed from this device')
                }}
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button className="action hairline danger-text" onClick={() => setConfirming(true)} disabled={!dataset}>
            Remove data from this device
          </button>
        )}
        <p className="note tiny">Mise {__APP_VERSION__} · no accounts, no tracking, no network calls after it loads.</p>
      </div>
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="kv hairline">
      <span className="k">{k}</span>
      <span className="v">{v}</span>
    </div>
  )
}

function Source({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="source hairline">
      <strong>{title}</strong>
      <span className="note tiny">{detail}</span>
    </div>
  )
}
