import { useEffect, useState } from 'react'
import { getFinaleSessions, pickSession, openf1, fmtLap, fmtGap, dhakaTime } from '../lib/api'
import { SectionTitle, Loading, ErrorBox, DriverTag } from '../components/ui'

// Abu Dhabi GP qualifying — real Q1/Q2/Q3 segment times from OpenF1.
// A missing segment time means the driver set no time in that segment
// (eliminated, or stopped on track) — the official classification, not a bug.
export default function Qualifying({ tick }) {
  const [q, setQ] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    let alive = true
    setErr(null)
    ;(async () => {
      try {
        const { meeting, sessions } = await getFinaleSessions()
        const session = pickSession(sessions, 'Qualifying')
        if (!session) throw new Error('No qualifying session found for the finale')
        const [rows, drivers] = await Promise.all([
          openf1.sessionResult(session.session_key),
          openf1.drivers(session.session_key)
        ])
        if (alive) setQ({ meeting, session, rows, drivers })
      } catch (e) {
        if (alive) setErr(e)
      }
    })()
    return () => {
      alive = false
    }
  }, [tick])

  if (err) return <ErrorBox error={err} onRetry={() => window.location.reload()} />
  if (!q) return <Loading text="Loading qualifying…" />

  const { meeting, session, rows, drivers } = q
  const byNum = Object.fromEntries(drivers.map((d) => [d.driver_number, d]))
  const sorted = [...rows].sort((a, b) => a.position - b.position)
  const q3 = sorted.map((r) => r.duration?.[2]).filter((t) => t != null)
  const pole = q3.length ? Math.min(...q3) : null

  return (
    <div>
      <div className="page-head">
        <h1>Qualifying</h1>
        <p>
          {meeting.meeting_official_name || meeting.meeting_name} · {meeting.circuit_short_name} ·{' '}
          {dhakaTime(session.date_start, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} (Dhaka)
        </p>
      </div>

      <div className="note">
        Gap to pole is shown for drivers who reached Q3. A “—” in a segment means no
        time was set in that segment — the driver was eliminated earlier or stopped on
        track. That is the official classification, not a data error.
      </div>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Driver</th>
              <th>Q1</th>
              <th>Q2</th>
              <th>Q3</th>
              <th>Gap to pole</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => {
              const d = byNum[r.driver_number] || {}
              const [q1, q2, q3t] = r.duration || []
              const gap = q3t != null && pole != null ? q3t - pole : null
              return (
                <tr key={r.driver_number} className={r.position === 1 ? 'fastest-lap' : ''}>
                  <td className="num">{r.position}</td>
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
