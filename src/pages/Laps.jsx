import { useEffect, useMemo, useState } from 'react'
import { openf1, fmtLap, dhakaTime, TEAM_COLOURS } from '../lib/api'
import { SectionTitle, Loading, ErrorBox, DriverTag } from '../components/ui'

function useSessionData(tick) {
  const [session, setSession] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => {
    let alive = true
    openf1
      .latestSession()
      .then((s) => alive && setSession(s))
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [tick])
  return { session, err }
}

const LINE_COLOURS = ['#E10600', '#3671C6', '#FF8000', '#00F5D0', '#FFD12E', '#229971', '#64C4FF', '#B6BABD']

export function LapChart({ tick }) {
  const { session, err: sErr } = useSessionData(tick)
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!session) return
    let alive = true
    Promise.all([
      openf1.drivers(session.session_key),
      openf1.position(session.session_key),
      openf1.laps(session.session_key)
    ])
      .then(([drivers, pos, laps]) => {
        if (!alive) return
        const byNum = Object.fromEntries(drivers.map((d) => [d.driver_number, d]))
        const latestPos = {}
        for (const p of pos) {
          if (!latestPos[p.driver_number] || new Date(p.date) > new Date(latestPos[p.driver_number].date)) {
            latestPos[p.driver_number] = p
          }
        }
        const top = Object.values(latestPos)
          .sort((a, b) => a.position - b.position)
          .slice(0, 8)
          .map((p) => p.driver_number)
        const series = top.map((num) => ({
          num,
          driver: byNum[num],
          points: laps
            .filter((l) => l.driver_number === num && l.lap_duration != null)
            .sort((a, b) => a.lap_number - b.lap_number)
            .map((l) => ({ x: l.lap_number, y: l.lap_duration }))
        }))
        setData({ byNum, series })
      })
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [session])

  const errAll = err || sErr
  if (errAll) return <ErrorBox error={errAll} />
  if (!session || !data) return <Loading text="Loading lap chart…" />

  const allY = data.series.flatMap((s) => s.points.map((p) => p.y))
  const maxLap = Math.max(1, ...data.series.flatMap((s) => s.points.map((p) => p.x)))
  const yMin = Math.min(...allY)
  const yMax = Math.max(...allY)
  const pad = Math.max(2, (yMax - yMin) * 0.1)
  const W = 920
  const H = 380
  const ML = 56
  const MR = 12
  const MT = 16
  const MB = 34
  const x = (lap) => ML + ((lap - 1) / Math.max(1, maxLap - 1)) * (W - ML - MR)
  const y = (t) => MT + (1 - (t - (yMin - pad)) / (yMax - yMin + pad * 2)) * (H - MT - MB)

  return (
    <div>
      <div className="page-head">
        <h1>Lap chart</h1>
        <p>
          Lap times, top 8 by position — {session.session_name} · {session.circuit_short_name}
        </p>
      </div>
      <div className="panel">
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Lap time chart">
          {[0.25, 0.5, 0.75].map((f) => {
            const t = yMin - pad + (yMax - yMin + pad * 2) * f
            return (
              <g key={f}>
                <line x1={ML} x2={W - MR} y1={y(t)} y2={y(t)} stroke="#2a2a35" strokeWidth="1" />
                <text x={ML - 8} y={y(t) + 4} fill="#9a9aad" fontSize="12" textAnchor="end">
                  {fmtLap(t)}
                </text>
              </g>
            )
          })}
          <line x1={ML} x2={W - MR} y1={H - MB} y2={H - MB} stroke="#2a2a35" strokeWidth="1" />
          <text x={ML} y={H - 10} fill="#9a9aad" fontSize="12">Lap 1</text>
          <text x={W - MR} y={H - 10} fill="#9a9aad" fontSize="12" textAnchor="end">Lap {maxLap}</text>
          {data.series.map((s, i) => {
            const colour = LINE_COLOURS[i % LINE_COLOURS.length]
            const path = s.points.map((p, j) => `${j === 0 ? 'M' : 'L'}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')
            return (
              <g key={s.num}>
                <path d={path} fill="none" stroke={colour} strokeWidth="2" />
                {s.points.map((p) => (
                  <circle key={p.x} cx={x(p.x)} cy={y(p.y)} r="2.4" fill={colour} />
                ))}
              </g>
            )
          })}
        </svg>
        <div className="legend">
          {data.series.map((s, i) => (
            <span key={s.num}>
              <i style={{ background: LINE_COLOURS[i % LINE_COLOURS.length] }} />
              {s.driver?.name_acronym || s.driver?.full_name || `#${s.num}`}
            </span>
          ))}
        </div>
      </div>
      <p className="muted small">Lower is faster. Spikes usually mark pit stops, traffic or a slowdown under flags.</p>
    </div>
  )
}

export function PitStops({ tick }) {
  const { session, err: sErr } = useSessionData(tick)
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!session) return
    let alive = true
    Promise.all([openf1.drivers(session.session_key), openf1.pit(session.session_key)])
      .then(([drivers, pits]) => {
        if (!alive) return
        const byNum = Object.fromEntries(drivers.map((d) => [d.driver_number, d]))
        const rows = [...pits].sort((a, b) => a.lap_number - b.lap_number)
        setData({ byNum, rows })
      })
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [session])

  const errAll = err || sErr
  if (errAll) return <ErrorBox error={errAll} />
  if (!session || !data) return <Loading text="Loading pit stops…" />

  return (
    <div>
      <div className="page-head">
        <h1>Pit stops</h1>
        <p>
          {session.session_name} · {session.circuit_short_name} · {data.rows.length} stop{data.rows.length === 1 ? '' : 's'}
        </p>
      </div>
      {data.rows.length === 0 ? (
        <div className="panel">
          <p style={{ margin: 0 }}>No pit stops recorded in this session yet.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Lap</th>
                <th>Driver</th>
                <th>Stop time</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((p, i) => {
                const d = data.byNum[p.driver_number] || {}
                return (
                  <tr key={`${p.driver_number}-${p.lap_number}-${i}`}>
                    <td className="num">{p.lap_number}</td>
                    <td>
                      <DriverTag driver={d} />
                    </td>
                    <td className="num">
                      {dhakaTime(p.date, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td className="num">{p.pit_duration != null ? `${p.pit_duration.toFixed(1)}s` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
