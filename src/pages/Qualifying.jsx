import { useState } from 'react'
import { getFinaleSessions, get2027SessionsByRound, pickSession, openf1, fmtLap, fmtGap, dhakaTime } from '../lib/api'
import { CALENDAR_2027 } from '../lib/data'
import { useData } from '../lib/useData'
import { SectionTitle, Loading, ErrorBox, DriverTag, StaleNote } from '../components/ui'

// Abu Dhabi GP qualifying — real Q1/Q2/Q3 segment times from OpenF1.
// A missing segment time means the driver set no time in that segment
// (eliminated, or stopped on track) — the official classification, not a bug.
export default function Qualifying({ tick }) {
  const [season, setSeason] = useState('2027')
  const { data: sessions2027 } = useData(
    'qualifying-2027-sessions',
    () => get2027SessionsByRound().catch(() => ({})),
    { deps: [tick], ttlMs: 60 * 60 * 1000, enabled: season === '2027' }
  )
  const { data: q, loading, error, stale, updatedAt, retry } = useData(
    'qualifying-2026-previous',
    async () => {
      const { meeting, sessions } = await getFinaleSessions()
      const session = pickSession(sessions, 'Qualifying')
      if (!session) throw new Error('No qualifying session found for the finale')
      const [rows, drivers] = await Promise.all([
        openf1.sessionResult(session.session_key),
        openf1.drivers(session.session_key)
      ])
      return { meeting, session, rows, drivers }
    },
    { deps: [tick], ttlMs: 60 * 60 * 1000, enabled: season === '2026' }
  )

  if (season === '2027') {
    const opener = CALENDAR_2027[0]
    const weekend = sessions2027?.[opener.round] || []
    return (
      <div>
        <div className="page-head">
          <h1>Qualifying</h1>
          <p>2027 season · Current — next qualifying session first.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button className="btn btn-red" onClick={() => setSeason('2027')}><span>2027 season · Current</span></button>
          <button className="btn" onClick={() => setSeason('2026')}><span>2026 · Previous</span></button>
        </div>
        <div className="hero">
          <div className="kicker">2027 · Round {opener.round} · {opener.circuit}</div>
          <h1>{opener.name} qualifying</h1>
          <p>{opener.city}, {opener.country} · {opener.start} to {opener.end}. No 2027 qualifying times yet — the session has not run.</p>
          <div className="hero-row">
            <a className="btn btn-red" href="#/race-detail/2027/1"><span>Bahrain weekend →</span></a>
            <a className="btn" href="#/calendar"><span>2027 calendar →</span></a>
          </div>
        </div>
        <SectionTitle>Bahrain 2027 weekend sessions (Dhaka)</SectionTitle>
        <div className="table-wrap"><table className="data compact"><tbody>
          {weekend.length > 0 ? weekend.map((x) => (
            <tr key={x.session_key}><td>{x.session_name}</td><td className="num">{dhakaTime(x.date_start, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (Dhaka)</td></tr>
          )) : <tr><td>Session times</td><td className="num">Loading from OpenF1…</td></tr>}
        </tbody></table></div>
      </div>
    )
  }

  if (error && !q) return <ErrorBox error={error} onRetry={retry} />
  if (!q) return <Loading text="Loading qualifying…" />

  const { meeting, session, rows, drivers } = q
  const byNum = Object.fromEntries(drivers.map((d) => [d.driver_number, d]))
  // Order by each driver's best time across Q1–Q3, slowest to fastest down
  // the table. The API's official `position` disagrees with its own segment
  // times for this session (Bortoleto's Q1 1:25.476 is faster than Bearman's
  // and Sainz's Q1 times, yet the API classifies him P16), so sorting by
  // position leaves faster cars listed behind slower ones. Best time keeps
  // the table self-consistent: every row is slower than the one above it.
  const bestOf = (r) => {
    const times = (r.duration || []).filter((t) => t != null)
    return times.length ? Math.min(...times) : Infinity
  }
  const sorted = [...rows].sort((a, b) => bestOf(a) - bestOf(b))
  const q3 = sorted.map((r) => r.duration?.[2]).filter((t) => t != null)
  const pole = q3.length ? Math.min(...q3) : null

  return (
    <div>
      <div className="page-head">
        <h1>Qualifying · 2026 previous</h1>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button className="btn" onClick={() => setSeason('2027')}><span>2027 season · Current</span></button>
          <button className="btn btn-red" onClick={() => setSeason('2026')}><span>2026 · Previous</span></button>
        </div>
        <p>
          {meeting.meeting_official_name || meeting.meeting_name} · {meeting.circuit_short_name} ·{' '}
          {dhakaTime(session.date_start, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} (Dhaka)
        </p>
      </div>

      <div className="note">
        Rows are ordered by each driver’s best time across the three segments. Gap to pole is shown for drivers who reached Q3. A “—” in a segment means no
        time was set in that segment — the driver was eliminated earlier or stopped on
        track. That is the official classification, not a data error.
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

      <div className="table-wrap">
        <table className="data compact quali-table">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Driver</th>
              <th>Q1</th>
              <th>Q2</th>
              <th>Q3</th>
              <th>Gap</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r, i) => {
              const d = byNum[r.driver_number] || {}
              const [q1, q2, q3t] = r.duration || []
              const gap = q3t != null && pole != null ? q3t - pole : null
              return (
                <tr key={r.driver_number} className={i === 0 ? 'fastest-lap' : ''}>
                  <td className="num">{i + 1}</td>
                  <td>
                    <DriverTag driver={d} />
                  </td>
                  <td className="num">{fmtLap(q1)}</td>
                  <td className="num">{fmtLap(q2)}</td>
                  <td className="num">{fmtLap(q3t)}</td>
                  <td className="num">{gap != null ? fmtGap(gap) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <SectionTitle>How to read this</SectionTitle>
      <ul className="kbd-list muted">
        <li>Q1, Q2 and Q3 are the three knockout segments. The fastest Q3 time takes pole.</li>
        <li>Drivers eliminated in Q1 or Q2 keep their best earlier time — they simply have no later segment time.</li>
        <li>Times come live from OpenF1 session results for the finale qualifying session.</li>
      </ul>
    </div>
  )
}
