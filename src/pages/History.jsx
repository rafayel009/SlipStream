import { jolpica, currentTeam, shortTeam } from '../lib/api'
import { useData } from '../lib/useData'
import { SectionTitle, Stat, Loading, ErrorBox, StaleNote } from '../components/ui'

const HOUR = 60 * 60 * 1000

// History — the previous (2026) season in one place: champion, final
// standings summary and links into the full previous-season views.
// All figures come live from Jolpica; nothing is hardcoded here.
export default function History({ tick }) {
  const { data, loading, error, stale, updatedAt, retry } = useData(
    'history-2026-previous',
    async () => {
      const [drivers, constructors, races, last] = await Promise.all([
        jolpica.driverStandings(2026),
        jolpica.constructorStandings(2026),
        jolpica.schedule(2026),
        jolpica.lastResults(2026)
      ])
      return { drivers, constructors, races, last }
    },
    { deps: [tick], ttlMs: HOUR }
  )

  if (error && !data)
    return (
      <div>
        <div className="page-head">
          <h1>History</h1>
          <p>2026 · Previous season.</p>
        </div>
        <ErrorBox error={error} onRetry={retry} />
      </div>
    )
  if (!data) return <Loading text="Loading 2026 history…" />

  const { drivers, constructors, races, last } = data
  const champion = drivers[0]
  const winner = last?.Results?.[0]

  return (
    <div>
      <div className="page-head">
        <h1>History</h1>
        <p>2026 · Previous season — champions, final standings and every race. The 2027 season is current.</p>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

      <div className="grid grid-4">
        <Stat label="2026 drivers' champion" value={champion ? champion.Driver.familyName : '—'} sub={champion ? `${champion.points} pts · ${currentTeam(champion)}` : ''} accent />
        <Stat label="2026 constructors' champion" value={constructors[0]?.Constructor.name || '—'} sub={constructors[0] ? `${constructors[0].points} pts` : ''} />
        <Stat label="Rounds" value={String(races.length)} sub="2026 calendar" />
        <Stat label="Finale winner" value={winner ? winner.Driver.familyName : '—'} sub={last ? last.raceName : ''} />
      </div>

      <SectionTitle right={<a href="#/standings">Full standings →</a>}>2026 final drivers' standings — top 5</SectionTitle>
      <div className="table-wrap">
        <table className="data compact">
          <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Points</th><th className="hide-phone">Wins</th></tr></thead>
          <tbody>
            {drivers.slice(0, 5).map((d) => (
              <tr key={d.Driver.driverId} className={d.position === '1' ? 'fastest-lap' : ''}>
                <td className="num">{d.position}</td>
                <td>{d.Driver.givenName} {d.Driver.familyName}</td>
                <td>{shortTeam(currentTeam(d))}</td>
                <td className="num">{d.points}</td>
                <td className="num hide-phone">{d.wins}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SectionTitle right={<a href="#/calendar">2026 calendar →</a>}>2026 races</SectionTitle>
      <div className="table-wrap">
        <table className="data compact">
          <thead><tr><th>Round</th><th>Grand Prix</th><th>Circuit</th><th>Date</th></tr></thead>
          <tbody>
            {races.map((r) => (
              <tr key={r.round}>
                <td className="num">{r.round}</td>
                <td><a href={`#/race-detail/2026/${r.round}`}>{r.raceName}</a></td>
                <td>{r.Circuit.circuitName}</td>
                <td className="num">{r.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <a className="btn" href="#/result"><span>Finale result →</span></a>
        <a className="btn" href="#/qualifying"><span>Finale qualifying →</span></a>
      </p>
    </div>
  )
}
