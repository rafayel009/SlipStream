import { useState } from 'react'
import { jolpica, dhakaTime, currentTeam, shortTeam, raceGaps } from '../lib/api'
import { CALENDAR_2027, TESTING_2027 } from '../lib/data'
import { useData } from '../lib/useData'
import { SectionTitle, Loading, ErrorBox, StaleNote } from '../components/ui'

const HOUR = 60 * 60 * 1000

export function Standings({ tick }) {
  const [season, setSeason] = useState('2027')
  const { data, loading, error, stale, updatedAt, retry } = useData(
    'standings-2026-previous',
    async () => {
      const [drivers, constructors] = await Promise.all([
        jolpica.driverStandings(2026),
        jolpica.constructorStandings(2026)
      ])
      return { drivers, constructors }
    },
    { deps: [tick], ttlMs: HOUR, enabled: season === '2026' }
  )

  if (season === '2027') {
    return (
      <div>
        <div className="page-head">
          <h1>Standings</h1>
          <p>2027 FIA Formula One World Championship — current season, pre-season.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button className="btn btn-red" onClick={() => setSeason('2027')}><span>2027 season · Current</span></button>
          <button className="btn" onClick={() => setSeason('2026')}><span>2026 · Previous</span></button>
        </div>
        <div className="hero">
          <div className="kicker">2027 season · No races yet</div>
          <h1>Season starts 14 March 2027</h1>
          <p>Round 1: {CALENDAR_2027[0].name}, {CALENDAR_2027[0].city} — race Sunday 14 March, 21:00 (Dhaka). Pre-season testing: {TESTING_2027.circuit}, {TESTING_2027.start} to {TESTING_2027.end}. Standings will appear here after the first race; no points have been scored yet.</p>
          <div className="hero-row">
            <a className="btn btn-red" href="#/calendar"><span>2027 calendar →</span></a>
          </div>
        </div>
        <SectionTitle>2027 calendar at a glance</SectionTitle>
        <div className="table-wrap"><table className="data compact"><thead><tr><th>Round</th><th>Grand Prix</th><th>Circuit</th><th>Race day</th></tr></thead><tbody>
          {CALENDAR_2027.map((r) => (<tr key={r.round}><td className="num">{r.round}</td><td>{r.name}</td><td>{r.circuit}</td><td className="num">{r.raceDay}</td></tr>))}
        </tbody></table></div>
      </div>
    )
  }

  if (error && !data) return <ErrorBox error={error} onRetry={retry} />
  if (!data) return <Loading text="Loading 2026 previous standings…" />

  return (
    <div>
      <div className="page-head">
        <h1>Standings</h1>
        <p>2026 · Previous season — final standings after the Abu Dhabi finale.</p>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn" onClick={() => setSeason('2027')}><span>2027 season · Current</span></button>
          <button className="btn btn-red" onClick={() => setSeason('2026')}><span>2026 · Previous</span></button>
        </div>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

      <SectionTitle>Drivers’ championship</SectionTitle>
      <div className="table-wrap">
        <table className="data compact">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Driver</th>
              <th>Team</th>
              <th>Points</th>
              <th className="hide-phone">Wins</th>
            </tr>
          </thead>
          <tbody>
            {data.drivers.map((d) => (
              <tr key={d.Driver.driverId} className={d.position === '1' ? 'fastest-lap' : ''}>
                <td className="num">{d.position}</td>
                <td>
                  {d.Driver.givenName} {d.Driver.familyName}
                </td>
                <td>{shortTeam(currentTeam(d))}</td>
                <td className="num">{d.points}</td>
                <td className="num hide-phone">{d.wins}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SectionTitle>Constructors’ championship</SectionTitle>
      <div className="table-wrap">
        <table className="data compact">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Team</th>
              <th>Points</th>
              <th className="hide-phone">Wins</th>
            </tr>
          </thead>
          <tbody>
            {data.constructors.map((c) => (
              <tr key={c.Constructor.constructorId} className={c.position === '1' ? 'fastest-lap' : ''}>
                <td className="num">{c.position}</td>
                <td>{shortTeam(c.Constructor.name)}</td>
                <td className="num">{c.points}</td>
                <td className="num hide-phone">{c.wins}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        Constructor points are the official published totals. They can differ from adding up the
        drivers above when a driver scored points for more than one team during the season
        (for example, a mid-season team change).
      </p>
    </div>
  )
}

export function RaceResult({ tick }) {
  const { data: race, loading, error, stale, updatedAt, retry } = useData(
    'last-results',
    () => jolpica.lastResults(2026),
    { deps: [tick], ttlMs: HOUR }
  )

  if (error && !race) return <ErrorBox error={error} onRetry={retry} />
  if (!race) return <Loading text="Loading race result…" />

  const fastest = race.Results.find((r) => r.FastestLap)
  const gaps = raceGaps(race.Results)

  return (
    <div>
      <div className="page-head">
        <h1>Race result · 2026 previous</h1>
        <p>
          {race.raceName} · {race.Circuit.circuitName} ·{' '}
          {dhakaTime(`${race.date}T${race.time || '00:00:00Z'}`, { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

      <div className="table-wrap">
        <table className="data compact">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Driver</th>
              <th>Team</th>
              <th>Time / Gap</th>
              <th className="hide-phone">Points</th>
            </tr>
          </thead>
          <tbody>
            {race.Results.map((r) => (
              <tr key={r.Driver.driverId} className={r.position === '1' ? 'fastest-lap' : ''}>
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
    </div>
  )
}
