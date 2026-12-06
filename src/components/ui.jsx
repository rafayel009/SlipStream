import { useEffect, useState } from 'react'
import { TEAM_COLOURS, TYRE_COLOURS, fmtLap, shortTeam } from '../lib/api'

export function ChequeredStrip({ height = 10 }) {
  return (
    <div
      className="chequered"
      style={{ height }}
      aria-hidden="true"
    />
  )
}

export function SectionTitle({ children, right }) {
  return (
    <div className="section-title">
      <h2>
        <span className="red-slash">/</span> {children}
      </h2>
      {right && <div className="section-title-right">{right}</div>}
    </div>
  )
}

export function Stat({ label, value, sub, accent }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={accent ? { color: 'var(--red)' } : undefined}>
        {value}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

export function PosChip({ pos, team, children }) {
  const colour = TEAM_COLOURS[team] || '#888'
  return (
    <span className="pos-chip">
      <span className="pos-bar" style={{ background: colour }} />
      <span className="pos-num">{pos}</span>
      <span className="pos-body">{children}</span>
    </span>
  )
}

export function TyreBadge({ compound, age }) {
  const c = (compound || '').toUpperCase()
  const colour = TYRE_COLOURS[c] || '#888'
  return (
    <span className="tyre-badge" title={`${compound} tyre`}>
      <span
        className="tyre-ring"
        style={{ borderColor: colour, color: c === 'HARD' ? '#0b0b0e' : colour, background: c === 'HARD' ? colour : 'transparent' }}
      >
        {c ? c[0] : '?'}
      </span>
      <span className="tyre-label">
        {compound || '—'}
        {age != null && <em> · {age} laps</em>}
      </span>
    </span>
  )
}

export function Chip({ kind, children }) {
  return <span className={`chip chip-${kind}`}>{children}</span>
}

export function Loading({ text = 'Loading live data…' }) {
  return <div className="loading"><span className="spinner" /> {text}</div>
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="error-box">
      <strong>Couldn’t load live data.</strong>
      <span>{String(error?.message || error)}</span>
      {onRetry && (
        <button className="btn btn-red" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

// Shown above cached data when the live update failed or the data is older
// than its refresh window — the page still works, the numbers may be old.
export function StaleNote({ error, onRetry, updatedAt }) {
  return (
    <div className="stale-note" role="status">
      <span>
        Showing cached data
        {updatedAt ? ` from ${new Date(updatedAt).toLocaleTimeString('en-GB')}` : ''} — it may be out of
        date{error ? ' (the live update failed)' : ''}.
      </span>
      {onRetry && (
        <button className="btn btn-red" onClick={onRetry}>
          <span>Retry</span>
        </button>
      )}
    </div>
  )
}

export function useCountdown(targetIso) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!targetIso) return null
  const diff = new Date(targetIso).getTime() - now
  if (diff <= 0) return { live: true, d: 0, h: 0, m: 0, s: 0 }
  return {
    live: false,
    d: Math.floor(diff / 86400000),
    h: Math.floor((diff / 3600000) % 24),
    m: Math.floor((diff / 60000) % 60),
    s: Math.floor((diff / 1000) % 60)
  }
}

export function Countdown({ targetIso, label = 'Lights out in' }) {
  const cd = useCountdown(targetIso)
  if (!cd) return null
  if (cd.live) return <div className="countdown-live">● SESSION UNDERWAY</div>
  const pad = (n) => String(n).padStart(2, '0')
  return (
    <div className="countdown">
      <div className="countdown-label">{label}</div>
      <div className="countdown-figures">
        <span>
          <b>{pad(cd.d)}</b>
          <i>days</i>
        </span>
        <span>
          <b>{pad(cd.h)}</b>
          <i>hrs</i>
        </span>
        <span>
          <b>{pad(cd.m)}</b>
          <i>min</i>
        </span>
        <span>
          <b>{pad(cd.s)}</b>
          <i>sec</i>
        </span>
      </div>
    </div>
  )
}

export function DriverTag({ driver }) {
  // driver: { full_name, name_acronym, team_name, driver_number }
  // Short team name so the label never truncates mid-word on phone widths.
  const colour = TEAM_COLOURS[driver.team_name] || '#888'
  return (
    <span className="driver-tag">
      <span className="driver-bar" style={{ background: colour }} />
      <b>{driver.name_acronym || driver.full_name}</b>
      <span className="driver-team">{shortTeam(driver.team_name)}</span>
    </span>
  )
}

export function fmtLapCell(sec) {
  return fmtLap(sec)
}
