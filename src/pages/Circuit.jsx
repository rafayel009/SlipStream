import { useEffect, useMemo, useState } from 'react'
import { jolpica, getCircuitWiki, cleanDisplayText } from '../lib/api'
import { buildCalendarCircuits, wikiTitleFor, canonicalCircuitId } from '../lib/data'
import { useData } from '../lib/useData'
import { SectionTitle, Loading, ErrorBox, StaleNote } from '../components/ui'

export function Circuit({ tick }) {
  const {
    data: circuits,
    loading,
    error,
    stale,
    updatedAt,
    retry
  } = useData(
    'circuits',
    async () => buildCalendarCircuits(await jolpica.schedule(2026)),
    { deps: [tick], ttlMs: 60 * 60 * 1000 }
  )

  if (error && !circuits) return <ErrorBox error={error} onRetry={retry} />
  if (!circuits) return <Loading text="Loading circuits…" />

  return (
    <div>
      <div className="page-head">
        <h1>Circuit</h1>
        <p>
          All {circuits.length} venues on the current 2027 and previous 2026 calendars — layout, facts and history.
        </p>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}
      <div className="grid grid-2">
        {circuits.map((c) => (
          <a className="cal-card" key={c.circuitId} href={`#/circuit-detail/${c.circuitId}`}>
            <h3>{c.circuitName}</h3>
            <p>
              {c.Location.locality}, {c.Location.country}
            </p>
          </a>
        ))}
      </div>
    </div>
  )
}

export function CircuitDetail({ circuitId }) {
  const id = canonicalCircuitId(circuitId)
  const [imgBroken, setImgBroken] = useState(false)

  const {
    data,
    loading,
    error,
    stale,
    updatedAt,
    retry
  } = useData(
    `circuit:${id}`,
    async () => {
      const circuits = buildCalendarCircuits(await jolpica.schedule(2026))
      const meta = circuits.find((c) => c.circuitId === id)
      if (!meta) throw new Error(`Circuit not found: ${circuitId}`)
      const title = wikiTitleFor(id)
      // Wikipedia facts and recent winners are independent — fetch both at
      // once, and tolerate either failing so the page still shows the rest.
      const [wiki, winners] = await Promise.all([
        title ? getCircuitWiki(title).catch(() => null) : Promise.resolve(null),
        jolpica.circuitWinners(id, [2026, 2025, 2024, 2023]).catch(() => [])
      ])
      return { meta, wiki, winners }
    },
    { deps: [id], ttlMs: 60 * 60 * 1000 }
  )

  // A new circuit gets a fresh image state (a broken image on the previous
  // circuit must not hide the next circuit's layout).
  useEffect(() => {
    setImgBroken(false)
  }, [id])

  // Facts come from Wikipedia and may be served from cache — including
  // entries parsed by older code. Sanitize at render time so an empty "()"
  // left by a stripped template can never reach the screen.
  const facts = useMemo(() => {
    if (!data?.wiki) return []
    const f = data.wiki.facts || {}
    const rows = []
    if (f.length) rows.push(['Lap length', cleanDisplayText(`${f.length} km`)])
    if (f.turns) rows.push(['Corners', cleanDisplayText(f.turns)])
    if (f.lapRecord) rows.push(['Lap record', cleanDisplayText(f.lapRecord)])
    if (f.opened) rows.push(['Opened', cleanDisplayText(f.opened)])
    if (f.capacity) rows.push(['Capacity', cleanDisplayText(f.capacity)])
    if (f.designer) rows.push(['Designer', cleanDisplayText(f.designer)])
    return rows.filter(([, v]) => v)
  }, [data])

  if (error && !data) return <ErrorBox error={error} onRetry={retry} />
  if (!data) return <Loading text="Loading circuit…" />

  const { meta, wiki, winners } = data
  const lat = meta.Location?.lat
  const lng = meta.Location?.long
  // Wikipedia's own plaintext extract can contain empty parens itself
  // ("The Silverstone Circuit ( ) is …") — sanitize at render time, same
  // as the facts above, so stale cached extracts are cleaned too.
  const extractParas = (wiki?.extract || '')
    .split('\n')
    .filter(Boolean)
    .map(cleanDisplayText)
    .filter(Boolean)
    .slice(0, 2)

  return (
    <div>
      <div className="page-head">
        <h1>{meta.circuitName}</h1>
        <p>
          {meta.Location.locality}, {meta.Location.country}
        </p>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

      {wiki?.image && !imgBroken ? (
        <div className="panel">
          <img
            className="circuit-img"
            src={wiki.image}
            alt={`Layout of ${meta.circuitName}`}
            loading="lazy"
            onError={() => setImgBroken(true)}
          />
          <p className="muted small">Track layout — Wikimedia Commons.</p>
        </div>
      ) : wiki ? (
        <div className="note">Layout image unavailable for this circuit.</div>
      ) : (
        <p className="muted small">Circuit facts and layout could not be loaded from Wikipedia.</p>
      )}

      {facts.length > 0 && (
        <>
          <SectionTitle>Circuit facts</SectionTitle>
          <div className="fact-list">
            {facts.map(([k, v]) => (
              <div className="fact" key={k}>
                <div className="k">{k}</div>
                <div className="v">{v}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {extractParas.length > 0 && (
        <>
          <SectionTitle>History</SectionTitle>
          {extractParas.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <p className="muted small">Summary from Wikipedia.</p>
        </>
      )}

      {lat && lng && (
        <a
          className="btn map-link"
          href={`https://www.google.com/maps?q=${lat},${lng}`}
          target="_blank"
          rel="noreferrer"
        >
          <span>View on a map →</span>
        </a>
      )}

      <SectionTitle>Recent Grand Prix winners</SectionTitle>
      {winners.length === 0 && <p className="muted">No recent winners found for this circuit.</p>}
      {winners.length > 0 && (
        <div className="table-wrap">
          <table className="data compact">
            <thead>
              <tr>
                <th>Season</th>
                <th>Race</th>
                <th>Winner</th>
                <th>Team</th>
                <th className="hide-phone">Winning time</th>
              </tr>
            </thead>
            <tbody>
              {winners.map((w) => (
                <tr key={`${w.season}-${w.raceName}`}>
                  <td className="num">{w.season}</td>
                  <td>{w.raceName}</td>
                  <td>{w.driver}</td>
                  <td>{w.constructor}</td>
                  <td className="num hide-phone">{w.time || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
