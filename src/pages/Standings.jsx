import { jolpica, dhakaTime, currentTeam, shortTeam, raceGaps } from '../lib/api'
import { useData } from '../lib/useData'
import { SectionTitle, Loading, ErrorBox, StaleNote } from '../components/ui'

const HOUR = 60 * 60 * 1000

export function Standings({ tick }) {
  const { data, loading, error, stale, updatedAt, retry } = useData(
    'standings',
    async () => {
      const [drivers, constructors] = await Promise.all([
        jolpica.driverStandings(2026),
        jolpica.constructorStandings(2026)
      ])
      return { drivers, constructors }
    },
    { deps: [tick], ttlMs: HOUR }
  )

  if (error && !data) return <ErrorBox error={error} onRetry={retry} />
  if (!data) return <Loading text="Loading standings…" />

  return (
    <div>
      <div className="page-head">
        <h1>Standings</h1>
        <p>2026 FIA Formula One World Championship — after the Abu Dhabi finale.</p>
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
        <h1>Race result</h1>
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
