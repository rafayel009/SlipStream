import { getFinaleSessions, pickSession, openf1, fmtLap, dhakaTime } from '../lib/api'
import { useData } from '../lib/useData'
import { Loading, ErrorBox, StaleNote, DriverTag } from '../components/ui'

const LIVE_TTL = 5 * 60 * 1000

// One shared session fetch: every live page reads the same 'latest-session'
// cache entry, so switching pages costs no extra OpenF1 calls while fresh.
function useSessionData(tick) {
  return useData('latest-session', () => openf1.latestSession(), { deps: [tick], ttlMs: LIVE_TTL })
}

const LINE_COLOURS = ['#E10600', '#3671C6', '#FF8000', '#00F5D0', '#FFD12E', '#229971', '#64C4FF', '#B6BABD']

export function LapChart({ tick }) {
  const { data: session, error: sErr, stale: sStale, retry: sRetry } = useSessionData(tick)
  const {
    data,
    loading,
    error,
    stale,
    updatedAt,
    retry
  } = useData(
    session ? `laps:${session.session_key}` : 'laps:none',
    async () => {
      const [drivers, pos, laps] = await Promise.all([
        openf1.drivers(session.session_key),
        openf1.position(session.session_key),
        openf1.laps(session.session_key)
      ])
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
      return { byNum, series }
    },
    { deps: [session?.session_key], enabled: !!session, ttlMs: LIVE_TTL }
  )

  const errAll = error || sErr
  if (errAll && !session && !data) return <ErrorBox error={errAll} onRetry={retry || sRetry} />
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
      {(stale || sStale) && <StaleNote error={errAll} onRetry={retry} updatedAt={updatedAt} />}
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
  // Genuine race pit stops only. The old version read the latest session —
  // during qualifying week that is Qualifying, whose 100+ "pit" rows are
  // pit-lane exits with no stop duration. The race session is used instead;
  // before the race starts there is honestly nothing to show yet.
  const {
    data,
    loading,
    error,
    stale,
    updatedAt,
    retry
  } = useData(
    'pitstops-race',
    async () => {
      const { meeting, sessions } = await getFinaleSessions()
      const race = pickSession(sessions, 'Race')
      if (!race) return { race: null, meeting, rows: [], byNum: {} }
      // Before the race starts OpenF1 has no pit-lane data for the session
      // and answers 404 — that is "no data yet", not a failure. Catch it
      // (and a 404 from drivers, defensively) and report empty rows so the
      // page can say so honestly instead of showing an error box.
      const [drivers, pits] = await Promise.all([
        openf1.drivers(race.session_key).catch(() => []),
        openf1.pit(race.session_key).catch((e) => {
          if (/HTTP 404/.test(String(e?.message || e))) return []
          throw e
        })
      ])
      const byNum = Object.fromEntries(drivers.map((d) => [d.driver_number, d]))
      const rows = [...pits].sort((a, b) => a.lap_number - b.lap_number)
      return { race, meeting, rows, byNum }
    },
    { deps: [tick], ttlMs: LIVE_TTL }
  )

  if (error && !data) return <ErrorBox error={error} onRetry={retry} />
  if (!data) return <Loading text="Loading pit stops…" />

  const { race, rows, byNum } = data
  const hasDurations = rows.some((p) => p.pit_duration != null)

  return (
    <div>
      <div className="page-head">
        <h1>Pit stops</h1>
        <p>
          {race
            ? `${race.session_name} · ${race.circuit_short_name} · ${rows.length} stop${rows.length === 1 ? '' : 's'}`
            : '2026 previous season — Abu Dhabi Grand Prix race pit stops'}
        </p>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}
      {!race && (
        <div className="panel">
          <p style={{ margin: 0 }}>
            No race session found yet. Pit stops will appear here once the 2027 Bahrain Grand Prix
            race session starts.
          </p>
        </div>
      )}
      {race && rows.length === 0 && (
        <div className="panel">
          <p style={{ margin: 0 }}>
            {Date.now() < new Date(race.date_start).getTime()
              ? `No pit stops yet — the race starts at ${dhakaTime(race.date_start, { hour: '2-digit', minute: '2-digit' })} (Dhaka). They will appear here once the race is underway.`
              : 'No pit stops recorded in the race yet.'}
          </p>
        </div>
      )}
      {race && rows.length > 0 && (
        <div className="table-wrap">
          <table className="data compact">
            <thead>
              <tr>
                <th>Lap</th>
                <th>Driver</th>
                <th>Time (Dhaka)</th>
                {hasDurations && <th>Duration</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => {
                const d = byNum[p.driver_number] || {}
                return (
                  <tr key={`${p.driver_number}-${p.lap_number}-${i}`}>
                    <td className="num">{p.lap_number}</td>
                    <td>
                      <DriverTag driver={d} />
                    </td>
                    <td className="num">
                      {dhakaTime(p.date, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    {hasDurations && <td className="num">{p.pit_duration != null ? `${p.pit_duration.toFixed(1)}s` : '—'}</td>}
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
