import { useState } from 'react'
import { jolpica, fetchJSON, get2027SessionsByRound, dhakaTime, raceGaps, shortTeam } from '../lib/api'
import { useData } from '../lib/useData'
import { SectionTitle, Chip, Loading, ErrorBox, StaleNote } from '../components/ui'
import { CALENDAR_2027, TESTING_2027, F1_2027_SCHEDULE_URL } from '../lib/data'

const HOUR = 60 * 60 * 1000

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
  const [season, setSeason] = useState('2027')
  // The 2026 calendar comes from Jolpica exactly as published, including
  // the Round 16 Bahrain Grand Prix at Sepang. It is not re-derived here.
  const { data, loading, error, stale, updatedAt, retry } = useData(
    'calendar-2026',
    async () => {
      const [races, winners] = await Promise.all([
        jolpica.schedule(2026),
        fetchJSON('https://api.jolpi.ca/ergast/f1/2026/results/1.json?limit=30').then(
          (d) => d.MRData.RaceTable.Races
        )
      ])
      return { races, winners: Object.fromEntries(winners.map((x) => [x.round, x.Results[0]])) }
    },
    { deps: [tick], ttlMs: HOUR, enabled: season === '2026' }
  )
  const races = data?.races || null
  const winners = data?.winners || {}
  // 2027 session times are published and come live from OpenF1, grouped
  // by round. If that fetch fails the cards still show the dates.
  const { data: sessions2027 } = useData(
    'calendar-2027-sessions',
    () => get2027SessionsByRound().catch(() => ({})),
    { deps: [tick], ttlMs: HOUR, enabled: season === '2027' }
  )

  return (
    <div>
      <div className="page-head">
        <h1>Calendar</h1>
        <p>Every Grand Prix — the current 2027 championship season first, with the completed 2026 season kept as previous.</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={`btn${season === '2027' ? ' btn-red' : ''}`} onClick={() => setSeason('2027')}>
          <span>2027 season · Current</span>
        </button>
        <button className={`btn${season === '2026' ? ' btn-red' : ''}`} onClick={() => setSeason('2026')}>
          <span>2026 · Previous</span>
        </button>
      </div>

      {season === '2027' && (
        <>
          <div className="note">
            2027 session start times are <b>published</b> — race starts below are shown in
            Asia/Dhaka time, and each race page lists the full weekend. Source:{' '}
            <a href={F1_2027_SCHEDULE_URL} target="_blank" rel="noreferrer">
              formula1.com 2027 schedule
            </a>
            . Pre-season testing: Bahrain, {TESTING_2027.start} – {TESTING_2027.end}.
          </div>
          <div className="grid grid-2">
            {CALENDAR_2027.map((r) => {
              const raceSession = (sessions2027?.[r.round] || []).find((s) => s.session_name === 'Race')
              return (
              <a className="cal-card" key={r.round} href={`#/race-detail/2027/${r.round}`}>
                <div className="round">Round {r.round}</div>
                <h3>{r.name}</h3>
                <p>
                  {r.circuit} · {r.city}, {r.country}
                </p>
                <p>
                  {r.start} – {r.end}
                  {raceSession && (
                    <>
                      {' '}· Race{' '}
                      {dhakaTime(raceSession.date_start, {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}{' '}
                      (Dhaka)
                    </>
                  )}
                </p>
                <div className="cal-chips">
                  {r.sprint && <Chip kind="sprint"><span>Sprint</span></Chip>}
                  <Chip kind="next"><span>Upcoming</span></Chip>
                </div>
                {r.note && <p style={{ marginTop: 6 }}>{r.note}</p>}
              </a>
              )
            })}
          </div>
        </>
      )}

      {season === '2026' && (
        <>
          {error && !races && <ErrorBox error={error} onRetry={retry} />}
          {stale && races && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}
          {!races && !error && <Loading text="Loading 2026 calendar…" />}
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
  const roundNum = Number(round)
  const { data, loading, error, stale, updatedAt, retry } = useData(
    // v2: 2027 detail now carries sessions27 — old cached entries lack it
    // and would show the "could not load" row until their TTL expired.
    `race-detail-v2:${season}:${roundNum}`,
    async () => {
      if (season === '2027') {
        const sessions2027 = await get2027SessionsByRound().catch(() => ({}))
        return {
          y27: CALENDAR_2027.find((r) => r.round === roundNum) || null,
          sessions27: sessions2027[roundNum] || []
        }
      }
      const [races, results] = await Promise.all([
        jolpica.schedule(2026),
        jolpica.roundResults(2026, roundNum)
      ])
      return { race: races.find((r) => Number(r.round) === roundNum), results }
    },
    { deps: [season, roundNum], ttlMs: HOUR }
  )

  if (error && !data) return <ErrorBox error={error} onRetry={retry} />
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
          Weekend: {r.start} – {r.end}
          {r.sprint ? ' · Sprint weekend.' : '.'} Session times below are in Asia/Dhaka
          time. See the official{' '}
          <a href={F1_2027_SCHEDULE_URL} target="_blank" rel="noreferrer">
            formula1.com 2027 schedule
          </a>
          .
        </div>
        {r.note && <div className="note">{r.note}</div>}
        <SectionTitle>Weekend session plan</SectionTitle>
        <div className="table-wrap">
          <table className="data compact">
            <tbody>
              {(data.sessions27 || []).length > 0 ? (
                data.sessions27.map((s) => (
                  <tr key={s.session_key}>
                    <td>{s.session_name}</td>
                    <td className="num">
                      {dhakaTime(s.date_start, {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}{' '}
                      (Dhaka)
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td>Session times</td>
                  <td className="num">Could not load — check formula1.com</td>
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
  const gaps = results?.Results ? raceGaps(results.Results) : new Map()

  return (
    <div>
      <div className="page-head">
        <h1>{race.raceName}</h1>
        <p>
          {race.Circuit.circuitName} · {race.Circuit.Location.locality}, {race.Circuit.Location.country} · Round{' '}
          {race.round} · {done ? 'Completed' : 'Upcoming'}
        </p>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

      <SectionTitle>Weekend session plan</SectionTitle>
      <div className="table-wrap">
        <table className="data compact">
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
            <table className="data compact">
              <thead>
                <tr>
                  <th>Pos</th>
                  <th>Driver</th>
                  <th>Team</th>
                  <th>Time / Gap</th>
                  <th className="hide-phone">Pts</th>
                </tr>
              </thead>
              <tbody>
                {results.Results.slice(0, 10).map((r) => (
                  <tr key={r.Driver.driverId}>
                    <td className="num">{r.position}</td>
                    <td>
                      {r.Driver.givenName} {r.Driver.familyName}
                    </td>
                    <td>{shortTeam(r.Constructor.name)}</td>
                    <td className="num">{gaps.get(r.Driver.driverId)}</td>
                    <td className="num hide-phone">{r.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {fastest && (
            <div className="note">
              Fastest lap: <b>{fastest.Driver.givenName} {fastest.Driver.familyName}</b> —{' '}
              {fastest.FastestLap.Time.time} on lap {fastest.FastestLap.lap}
              {fastest.FastestLap.AverageSpeed?.speed
                ? ` (average speed ${fastest.FastestLap.AverageSpeed.speed} ${fastest.FastestLap.AverageSpeed.units || 'kph'})`
                : ''}
              .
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
