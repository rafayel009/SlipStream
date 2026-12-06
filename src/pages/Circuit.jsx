import { useEffect, useMemo, useState } from 'react'
import { jolpica, getCircuitWiki } from '../lib/api'
import { SectionTitle, Loading, ErrorBox } from '../components/ui'
import { CIRCUIT_WIKI, EXTRA_CIRCUITS_2027 } from '../lib/data'

function mergeCircuits(list2026) {
  const map = new Map()
  for (const c of list2026 || []) map.set(c.circuitId, c)
  for (const c of EXTRA_CIRCUITS_2027) if (!map.has(c.circuitId)) map.set(c.circuitId, c)
  return [...map.values()].sort((a, b) => a.circuitName.localeCompare(b.circuitName))
}

export function Circuit({ tick }) {
  const [circuits, setCircuits] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    let alive = true
    jolpica
      .circuits()
      .then((c) => alive && setCircuits(mergeCircuits(c)))
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [tick])

  if (err) return <ErrorBox error={err} />
  if (!circuits) return <Loading text="Loading circuits…" />

  return (
    <div>
      <div className="page-head">
        <h1>Circuit</h1>
        <p>All 27 venues on the 2026 and 2027 calendars — layout, facts and history.</p>
      </div>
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
  const [meta, setMeta] = useState(null)
  const [wiki, setWiki] = useState(null)
  const [winners, setWinners] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    let alive = true
    setErr(null)
    setWiki(null)
    setWinners(null)
    ;(async () => {
      try {
        const list = await jolpica.circuits()
        const all = mergeCircuits(list)
        const m = all.find((c) => c.circuitId === circuitId)
        if (!m) throw new Error(`Circuit not found: ${circuitId}`)
        if (alive) setMeta(m)
        const title = CIRCUIT_WIKI[circuitId]
        if (title) {
          const w = await getCircuitWiki(title)
          if (alive) setWiki(w)
        }
        const wins = await jolpica.circuitWinners(circuitId, [2026, 2025, 2024, 2023])
        if (alive) setWinners(wins)
      } catch (e) {
        if (alive) setErr(e)
      }
    })()
    return () => {
      alive = false
    }
  }, [circuitId])

  const facts = useMemo(() => {
    if (!wiki) return []
    const f = wiki.facts || {}
    const rows = []
    if (f.length) rows.push(['Lap length', f.length])
    if (f.turns) rows.push(['Corners', f.turns])
    if (f.lapRecord) rows.push(['Lap record', f.lapRecord])
    if (f.opened) rows.push(['Opened', f.opened])
    if (f.capacity) rows.push(['Capacity', f.capacity])
    if (f.designer) rows.push(['Designer', f.designer])
    return rows
  }, [wiki])

  if (err && !meta) return <ErrorBox error={err} />
  if (!meta) return <Loading text="Loading circuit…" />

  const lat = meta.Location?.lat
  const lng = meta.Location?.long
  const extractParas = (wiki?.extract || '').split('\n').filter(Boolean).slice(0, 2)

  return (
    <div>
      <div className="page-head">
        <h1>{meta.circuitName}</h1>
        <p>
          {meta.Location.locality}, {meta.Location.country}
        </p>
      </div>

      {wiki?.image && (
        <div className="panel">
          <img className="circuit-img" src={wiki.image} alt={`Layout of ${meta.circuitName}`} loading="lazy" />
          <p className="muted small">Track layout — Wikimedia Commons.</p>
        </div>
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
      {!winners && <Loading text="Loading winners…" />}
      {winners && winners.length === 0 && <p className="muted">No recent winners found for this circuit.</p>}
      {winners && winners.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Season</th>
                <th>Race</th>
                <th>Winner</th>
                <th>Team</th>
                <th>Winning time</th>
              </tr>
            </thead>
            <tbody>
              {winners.map((w) => (
                <tr key={`${w.season}-${w.raceName}`}>
                  <td className="num">{w.season}</td>
                  <td>{w.raceName}</td>
                  <td>{w.driver}</td>
                  <td>{w.constructor}</td>
                  <td className="num">{w.time || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {err && <ErrorBox error={err} />}
    </div>
  )
}
