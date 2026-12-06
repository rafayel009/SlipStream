import { useEffect, useState } from 'react'
import { jolpica, fetchJSON, dhakaTime } from '../lib/api'
import { SectionTitle, Chip, Loading, ErrorBox } from '../components/ui'
import { CALENDAR_2027, TESTING_2027, F1_2027_SCHEDULE_URL } from '../lib/data'

function raceDateTime(r) {
  return new Date(`${r.date}T${r.time || '00:00:00Z'}`).getTime()
}

function statusOf(r) {
  const t = raceDateTime(r)
  const now = Date.now()
  if (t < now - 3 * 3600 * 1000) return 'done'
  if (t < now + 3 * 3600 * 1000) return 'live'
  return 'upcoming'
}

function statusChip(r) {
  const s = statusOf(r)
  if (s === 'done') return <Chip kind="done"><span>Completed</span></Chip>
  if (s === 'live') return <Chip kind="live"><span>● Live now</span></Chip>
  return <Chip kind="next"><span>Upcoming</span></Chip>
}

export function Calendar({ tick }) {
  const [season, setSeason] = useState('2026')
  const [races, setRaces] = useState(null)
  const [winners, setWinners] = useState({})
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (season !== '2026') return
    let alive = true
    Promise.all([
      jolpica.schedule(2026),
      fetchJSON('https://api.jolpi.ca/ergast/f1/2026/results/1.json?limit=30').then(
        (d) => d.MRData.RaceTable.Races
      )
    ])
      .then(([r, w]) => {
        if (!alive) return
        setRaces(r)
        setWinners(Object.fromEntries(w.map((x) => [x.round, x.Results[0]])))
      })
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [season, tick])

  return (
    <div>
      <div className="page-head">
        <h1>Calendar</h1>
        <p>Every Grand Prix — the 2026 championship season and the officially announced 2027 calendar.</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={`btn${season === '2026' ? ' btn-red' : ''}`} onClick={() => setSeason('2026')}>
          <span>2026 season</span>
        </button>
        <button className={`btn${season === '2027' ? ' btn-red' : ''}`} onClick={() => setSeason('2027')}>
          <span>2027 season</span>
        </button>
      </div>

      {season === '2027' && (
        <>
          <div className="note">
            2027 session start times have <b>not been published yet</b> — dates only, for now.
            Source:{' '}
            <a href={F1_2027_SCHEDULE_URL} target="_blank" rel="noreferrer">
              formula1.com 2027 schedule
            </a>
            . Pre-season testing: Bahrain, {TESTING_2027.start} – {TESTING_2027.end}.
          </div>
          <div className="grid grid-2">
            {CALENDAR_2027.map((r) => (
              <a className="cal-card" key={r.round} href={`#/race-detail/2027/${r.round}`}>
                <div className="round">Round {r.round}</div>
                <h3>{r.name}</h3>
                <p>
                  {r.circuit} · {r.city}, {r.country}
                </p>
                <p>
                  {r.start} – {r.end}
                </p>
                <div className="cal-chips">
                  {r.sprint && <Chip kind="sprint"><span>Sprint</span></Chip>}
                  <Chip kind="next"><span>Upcoming</span></Chip>
                </div>
                {r.note && <p style={{ marginTop: 6 }}>{r.note}</p>}
              </a>
            ))}
          </div>
        </>
      )}

      {season === '2026' && (
        <>
          {err && <ErrorBox error={err} />}
          {!races && !err && <Loading text="Loading 2026 calendar…" />}
          {races && (
            <div className="grid grid-2">
              {races.map((r) => {
                const w = winners[r.round]
                return (
                  <a className="cal-card" key={r.round} href={`#/race-detail/2026/${r.round}`}>
                    <div className="round">Round {r.round}</div>
                    <h3>{r.raceName}</h3>
                    <p>
                      {r.Circuit.circuitName} · {r.Circuit.Location.locality}, {r.Circuit.Location.country}
                    </p>
                    <p>
                      {dhakaTime(`${r.date}T${r.time || '00:00:00Z'}`, {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}{' '}
                      (Dhaka)
                    </p>
                    <div className="cal-chips">
                      {statusChip(r)}
                      {r.Sprint && <Chip kind="sprint"><span>Sprint</span></Chip>}
                    </div>
                    {w && (
                      <p style={{ marginTop: 6 }}>
                        Winner: {w.Driver.givenName} {w.Driver.familyName} · {w.Constructor.name}
                      </p>
                    )}
                  </a>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

const SESSION_LABELS = [
  ['FirstPractice', 'Practice 1'],
  ['SecondPractice', 'Practice 2'],
  ['ThirdPractice', 'Practice 3'],
  ['Sprint', 'Sprint'],
  ['Qualifying', 'Qualifying'],
  ['Race', 'Race']
]

export function RaceDetail({ season, round }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)
  const roundNum = Number(round)

  useEffect(() => {
    let alive = true
    if (season === '2027') {
      setData({ y27: CALENDAR_2027.find((r) => r.round === roundNum) || null })
      return
    }
    Promise.all([jolpica.schedule(2026), jolpica.roundResults(2026, roundNum)])
      .then(([races, race]) => {
        if (alive) setData({ race: races.find((r) => Number(r.round) === roundNum), results: race })
      })
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [season, roundNum])

  if (err) return <ErrorBox error={err} />
  if (!data) return <Loading text="Loading race detail…" />

  if (season === '2027') {
    const r = data.y27
    if (!r) return <ErrorBox error={new Error('Race not found in the 2027 calendar')} />
    return (
      <div>
        <div className="page-head">
          <h1>{r.name}</h1>
          <p>
            {r.circuit} · {r.city}, {r.country} · Round {r.round}
          </p>
        </div>
        <div className="note">
          Session start times for 2027 have not been published yet. Weekend: {r.start} – {r.end}
          {r.sprint ? ' · Sprint weekend.' : '.'} See the official{' '}
          <a href={F1_2027_SCHEDULE_URL} target="_blank" rel="noreferrer">
            formula1.com 2027 schedule
          </a>
          .
        </div>
        {r.note && <div className="note">{r.note}</div>}
        <SectionTitle>Weekend session plan</SectionTitle>
        <div className="table-wrap">
          <table className="data">
            <tbody>
              {['Practice 1', 'Practice 2', 'Practice 3', 'Qualifying', 'Race'].map((s) => (
                <tr key={s}>
                  <td>{s}</td>
                  <td className="num">TBC</td>
                </tr>
              ))}
              {r.sprint && (
                <tr>
                  <td>Sprint</td>
                  <td className="num">TBC</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 12 }}>
          <a className="btn btn-red" href={`#/circuit-detail/${r.circuitId}`}>
            <span>View circuit →</span>
          </a>
        </p>
      </div>
    )
  }

  const { race, results } = data
  if (!race) return <ErrorBox error={new Error('Race not found')} />
  const done = raceDateTime(race) < Date.now()
  const fastest = results?.Results?.find((r) => r.FastestLap)

  return (
    <div>
      <div className="page-head">
        <h1>{race.raceName}</h1>
        <p>
          {race.Circuit.circuitName} · {race.Circuit.Location.locality}, {race.Circuit.Location.country} · Round{' '}
          {race.round} · {done ? 'Completed' : 'Upcoming'}
        </p>
      </div>

      <SectionTitle>Weekend session plan</SectionTitle>
      <div className="table-wrap">
        <table className="data">
          <tbody>
            {SESSION_LABELS.map(([key, label]) => {
              const s = race[key]
              if (!s) return null
              return (
                <tr key={key}>
                  <td>{label}</td>
                  <td className="num">
                    {dhakaTime(`${s.date}T${s.time}`, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}{' '}
                    (Dhaka)
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {done && results && (
        <>
          <SectionTitle>Top 10 result</SectionTitle>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Pos</th>
                  <th>Driver</th>
                  <th>Team</th>
                  <th>Time / Status</th>
                  <th>Pts</th>
                </tr>
              </thead>
              <tbody>
                {results.Results.slice(0, 10).map((r) => (
                  <tr key={r.Driver.driverId}>
                    <td className="num">{r.position}</td>
                    <td>
                      {r.Driver.givenName} {r.Driver.familyName}
                    </td>
                    <td>{r.Constructor.name}</td>
                    <td className="num">{r.Time?.time || r.status}</td>
                    <td className="num">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {fastest && (
            <div className="note">
              Fastest lap: <b>{fastest.Driver.givenName} {fastest.Driver.familyName}</b> —{' '}
              {fastest.FastestLap.Time.time} on lap {fastest.FastestLap.lap}.
            </div>
          )}
        </>
      )}
      <p style={{ marginTop: 12 }}>
        <a className="btn btn-red" href={`#/circuit-detail/${race.Circuit.circuitId}`}>
          <span>View circuit →</span>
        </a>
      </p>
    </div>
  )
}
