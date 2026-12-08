import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { goBack, type Route } from '../lib/router'

// ---------- the match dial ----------
// A result's job is to answer "how much of what I have does this use?".
// A wedge says that at a glance and stacks into a column of circles down the list.

export function MatchDial({ matched, total, size = 26 }: { matched: number; total: number; size?: number }) {
  const f = total === 0 ? 0 : Math.min(1, matched / total)
  const r = size / 2
  const full = matched >= total
  let wedge: ReactNode = null
  if (f >= 1) wedge = <circle cx={r} cy={r} r={r} fill="var(--olive)" />
  else if (f > 0) {
    const a = 2 * Math.PI * f - Math.PI / 2
    const x = r + r * Math.cos(a)
    const y = r + r * Math.sin(a)
    wedge = <path d={`M${r},${r} L${r},0 A${r},${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x},${y} Z`} fill={full ? 'var(--olive)' : 'var(--mustard)'} />
  }
  return (
    <svg className="dial" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${matched} of ${total} ingredients matched`}>
      <circle cx={r} cy={r} r={r} fill="var(--rule)" opacity={0.35} />
      {wedge}
      <circle cx={r} cy={r} r={r - 0.5} fill="none" stroke="var(--rule)" />
    </svg>
  )
}

// ---------- the bowl and yolk, from the icon ----------

/** Plays the entrance once per launch, not every time a screen reappears. */
let introPlayed = false

export function EmptyState({ title, message, animated = false, children }: { title: string; message: ReactNode; animated?: boolean; children?: ReactNode }) {
  const [play] = useState(() => {
    const p = animated && !introPlayed
    if (animated) introPlayed = true
    return p
  })
  return (
    <div className={`empty${play ? ' play' : ''}`}>
      <div className="bowlmark" aria-hidden="true">
        <span className="yolk" />
        <span className="bowl" />
      </div>
      <div className="empty-text">
        <h2 className="display">{title}</h2>
        <p>{message}</p>
        {children}
      </div>
    </div>
  )
}

// ---------- tier pips: the legend, repeated where it's needed ----------

export function Pips({ level }: { level: number }) {
  return (
    <span className="pips" aria-hidden="true">
      {[1, 2, 3, 4].map((i) => (
        <i key={i} className={i <= level ? (level >= 3 ? 'on hi' : 'on') : ''} />
      ))}
    </span>
  )
}

// ---------- headers ----------

export function LargeTitle({ children }: { children: ReactNode }) {
  return (
    <header className="large-title">
      <h1 className="display">{children}</h1>
    </header>
  )
}

export function BackBar({ route, title }: { route: Route; title?: string }) {
  return (
    <header className="backbar">
      <button className="back" onClick={() => goBack(route)} aria-label="Back">
        <svg width="11" height="19" viewBox="0 0 11 19" aria-hidden="true">
          <path d="M9.5 1.5 2 9.5l7.5 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Back
      </button>
      {title && <span className="backbar-title">{title}</span>}
    </header>
  )
}

export function Label({ children, tone = 'soft', className = '' }: { children: ReactNode; tone?: 'soft' | 'clay' | 'ink' | 'mustard' | 'olive' | 'ground'; className?: string }) {
  return <span className={`label tone-${tone} ${className}`}>{children}</span>
}

// ---------- tab icons, drawn in the icon's geometry ----------

export function TabIcon({ name }: { name: 'pantry' | 'pairings' | 'browse' | 'books' | 'settings' }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7 }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      {name === 'pantry' && (
        <>
          <circle cx="7" cy="7" r="3.6" {...p} />
          <circle cx="17" cy="7" r="3.6" {...p} />
          <circle cx="7" cy="17" r="3.6" {...p} />
          <circle cx="17" cy="17" r="3.6" {...p} />
        </>
      )}
      {name === 'pairings' && (
        <>
          <circle cx="9" cy="12" r="6" {...p} />
          <circle cx="15" cy="12" r="6" {...p} />
        </>
      )}
      {name === 'browse' && (
        <>
          <circle cx="10.5" cy="10.5" r="6.5" {...p} />
          <path d="m15.5 15.5 5 5" {...p} strokeLinecap="round" />
        </>
      )}
      {name === 'books' && (
        <>
          <rect x="4" y="9" width="16" height="11" rx="1.5" {...p} />
          <path d="M6 6h12M8 3h8" {...p} strokeLinecap="round" />
        </>
      )}
      {name === 'settings' && (
        <>
          <path d="M3 7h18M3 17h18" {...p} strokeLinecap="round" />
          <circle cx="9" cy="7" r="2.6" fill="var(--ground)" stroke="currentColor" strokeWidth={1.7} />
          <circle cx="15" cy="17" r="2.6" fill="var(--ground)" stroke="currentColor" strokeWidth={1.7} />
        </>
      )}
    </svg>
  )
}

// ---------- toast ----------

const ToastCtx = createContext<(msg: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string>()
  const timer = useRef<number>(undefined)
  const show = useCallback((m: string) => {
    setMsg(m)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(undefined), 2600)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast" role="status" aria-live="polite" data-show={msg ? '' : undefined}>
        {msg}
      </div>
    </ToastCtx.Provider>
  )
}
