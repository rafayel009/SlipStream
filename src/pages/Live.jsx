import { useEffect, useMemo, useState } from 'react'
import { openf1, fmtLap, dhakaTime } from '../lib/api'
import { SectionTitle, Stat, Loading, ErrorBox, DriverTag, TyreBadge } from '../components/ui'

function useLatestSession(tick) {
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

function latestBy(list, key) {
  const map = new Map()
  for (const row of list) {
    const k = row[key]
    const prev = map.get(k)
    if (!prev || new Date(row.date) > new Date(prev.date)) map.set(k, row)
  }
  return [...map.values()]
}

export function DriverStatus({ tick }) {
  const { session, err: sErr } = useLatestSession(tick)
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
        const latestPos = latestBy(pos, 'driver_number').sort((a, b) => a.position - b.position)
        const lapStats = {}
        for (const l of laps) {
          if (l.lap_duration == null) continue
          const s = lapStats[l.driver_number] || { count: 0, best: Infinity, last: null, lastNum: -1 }
          s.count++
          if (l.lap_duration < s.best) s.best = l.lap_duration
          if (l.lap_number > s.lastNum) {
            s.lastNum = l.lap_number
            s.last = l.lap_duration
          }
          lapStats[l.driver_number] = s
        }
        const fastestOverall = Math.min(...Object.values(lapStats).map((s) => s.best).filter(isFinite))
        setData({ byNum, latestPos, lapStats, fastestOverall })
      })
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [session])

  const errAll = err || sErr
  if (errAll) return <ErrorBox error={errAll} />
  if (!session || !data) return <Loading text="Loading driver status…" />

  return (
    <div>
      <div className="page-head">
        <h1>Driver status</h1>
        <p>
          {session.session_name} · {session.circuit_short_name} ·{' '}
          {dhakaTime(session.date_start, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (Dhaka)
        </p>
      </div>
      <div className="tower">
        {data.latestPos.map((p) => {
          const d = data.byNum[p.driver_number] || {}
          const s = data.lapStats[p.driver_number] || {}
          const isFastest = s.best === data.fastestOverall
          return (
            <div className={`tower-row${isFastest ? ' fastest' : ''}`} key={p.driver_number}>
              <span className="pos-chip">
                <span className="pos-bar" style={{ background: '#888' }} />
                <span className="pos-num">{p.position}</span>
                <span className="pos-body">
                  <DriverTag driver={d} />
                </span>
              </span>
              <span className="tower-gap">{p.position === 1 ? 'Leader' : p.gap_to_leader != null ? `+${p.gap_to_leader.toFixed(1)}s` : ''}</span>
              <span className="tower-time">Last {fmtLap(s.last)}</span>
              <span className={`tower-time${isFastest ? ' fastest-lap' : ''}`}>{fmtLap(s.best)}</span>
              <span className="tower-gap">{s.count ? `${s.count} laps` : ''}</span>
            </div>
          )
        })}
      </div>
      <p className="muted small">Fastest lap of the session is shown in red. Last = most recent lap time.</p>
    </div>
  )
}

export function TyreStatus({ tick }) {
  const { session, err: sErr } = useLatestSession(tick)
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!session) return
    let alive = true
    Promise.all([
      openf1.drivers(session.session_key),
      openf1.stints(session.session_key),
      openf1.position(session.session_key)
    ])
      .then(([drivers, stints, pos]) => {
        if (!alive) return
        const byNum = Object.fromEntries(drivers.map((d) => [d.driver_number, d]))
        const order = Object.fromEntries(latestBy(pos, 'driver_number').map((p) => [p.driver_number, p.position]))
        const latestStint = {}
        for (const s of stints) {
          const prev = latestStint[s.driver_number]
          if (!prev || s.lap_end > prev.lap_end) latestStint[s.driver_number] = s
        }
        const rows = Object.values(latestStint).sort(
          (a, b) => (order[a.driver_number] || 99) - (order[b.driver_number] || 99)
        )
        setData({ byNum, rows })
      })
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [session])

  const errAll = err || sErr
  if (errAll) return <ErrorBox error={errAll} />
  if (!session || !data) return <Loading text="Loading tyre status…" />

  return (
    <div>
      <div className="page-head">
        <h1>Tyre status</h1>
        <p>
          Current stint per driver — {session.session_name} · {session.circuit_short_name}
        </p>
      </div>
      <div className="tower">
        {data.rows.map((s) => {
          const d = data.byNum[s.driver_number] || {}
          return (
            <div className="tower-row" key={s.driver_number}>
              <span className="pos-chip">
                <span className="pos-num" style={{ width: 26 }}>{s.driver_number}</span>
                <span className="pos-body">
                  <DriverTag driver={d} />
                </span>
              </span>
              <TyreBadge compound={s.compound} age={s.tyre_age_at_start} />
              <span className="tower-gap">
                laps {s.lap_start}–{s.lap_end}
              </span>
            </div>
          )
        })}
      </div>
      <p className="muted small">Ring colours follow Pirelli: red soft, yellow medium, white hard, green intermediate, blue wet.</p>
    </div>
  )
}

export function TrackStatus({ tick }) {
  const { session, err: sErr } = useLatestSession(tick)
  const [msgs, setMsgs] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!session) return
    let alive = true
    openf1
      .raceControl(session.session_key)
      .then((rows) => alive && setMsgs([...rows].sort((a, b) => new Date(b.date) - new Date(a.date))))
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [session])

  const errAll = err || sErr
  if (errAll) return <ErrorBox error={errAll} />
  if (!session || !msgs) return <Loading text="Loading track status…" />

  const flagged = msgs.find((m) => m.flag)
  const flagColour = { GREEN: '#43B02A', YELLOW: '#FFD12E', RED: '#E10600', CHEQUERED: '#f5f5f7', BLUE: '#0067AD' }[flagged?.flag] || '#888'

  return (
    <div>
      <div className="page-head">
        <h1>Track status</h1>
        <p>
          Race control messages — {session.session_name} · {session.circuit_short_name}
        </p>
      </div>
      <div className="panel" style={{ borderLeft: `5px solid ${flagColour}` }}>
        <h3>Current flag: {flagged?.flag || '—'}</h3>
        <p style={{ margin: 0 }}>{flagged?.message || 'No flag message in this session yet.'}</p>
        {flagged && <p className="muted small">{dhakaTime(flagged.date, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })} (Dhaka)</p>}
      </div>
      <SectionTitle>Race control feed</SectionTitle>
      <div className="tower">
        {msgs.slice(0, 30).map((m, i) => (
          <div className="tower-row" key={`${m.date}-${i}`}>
            <span className="pos-chip">
              <span className="pos-num" style={{ width: 60, fontSize: 14 }}>{m.flag || m.category || '—'}</span>
              <span className="pos-body">{m.message}</span>
            </span>
            <span className="tower-gap">
              {dhakaTime(m.date, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function WeatherPage({ tick }) {
  const { session, err: sErr } = useLatestSession(tick)
  const [w, setW] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!session) return
    let alive = true
    openf1
      .weather(session.session_key)
      .then((rows) => alive && setW(rows[rows.length - 1]))
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [session])

  const errAll = err || sErr
  if (errAll) return <ErrorBox error={errAll} />
  if (!session || !w) return <Loading text="Loading weather…" />

  return (
    <div>
      <div className="page-head">
        <h1>Weather</h1>
        <p>
          Latest reading — {session.session_name} · {session.circuit_short_name} ·{' '}
          {dhakaTime(w.date, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (Dhaka)
        </p>
      </div>
      <div className="grid grid-3">
        <Stat label="Air temperature" value={`${w.air_temperature ?? '—'}°C`} />
        <Stat label="Track temperature" value={`${w.track_temperature ?? '—'}°C`} />
        <Stat label="Humidity" value={`${w.humidity ?? '—'}%`} />
        <Stat label="Pressure" value={`${w.pressure ?? '—'} hPa`} />
        <Stat label="Wind speed" value={`${w.wind_speed ?? '—'} m/s`} sub={w.wind_direction != null ? `from ${w.wind_direction}°` : ''} />
        <Stat label="Rainfall" value={w.rainfall ? 'Yes' : 'No'} sub={w.rainfall ? 'Rain reported' : 'Dry'} />
      </div>
      <p className="muted small">Weather is sampled live from OpenF1 during the session and refreshes with the 5-minute cycle.</p>
    </div>
  )
}
