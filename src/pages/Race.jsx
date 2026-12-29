import { jolpica, openf1, get2027SessionsByRound, dhakaTime, raceGaps, shortTeam, currentTeam } from '../lib/api'
import { useData } from '../lib/useData'
import { SectionTitle, Stat, Chip, Countdown, Loading, ErrorBox, PosChip, StaleNote } from '../components/ui'
import { CALENDAR_2027 } from '../lib/data'

function raceDateTime(r) {
  return new Date(`${r.date}T${r.time || '00:00:00Z'}`).getTime()
}

export default function Race({ tick }) {
  const { data, loading, error, stale, updatedAt, retry } = useData(
    // v2: result now also carries sessions2027.
    'race-v2',
    async () => {
      const [races, drivers, constructors, last, latest, sessions2027] = await Promise.all([
        jolpica.schedule(2026),
        jolpica.driverStandings(2026),
        jolpica.constructorStandings(2026),
        jolpica.lastResults(2026),
        openf1.latestSession().catch(() => null),
        get2027SessionsByRound().catch(() => ({}))
      ])
      return { races, drivers, constructors, last, latest, sessions2027 }
    },
    { deps: [tick], ttlMs: 5 * 60 * 1000 }
  )

  if (error && !data) return <ErrorBox error={error} onRetry={retry} />
  if (!data) return <Loading text="Loading race weekend…" />

  const { races, drivers, constructors, last, latest, sessions2027 } = data
  const now = Date.now()
  const lastGaps = last ? raceGaps(last.Results) : null
  const upcoming = races.filter((r) => raceDateTime(r) > now - 3 * 3600 * 1000)
  const next = upcoming[0] || null
  const isFinale = next && races[races.length - 1].round === next.round
  const champion = drivers[0]
  const opener2027 = CALENDAR_2027[0]
  const openerRace2027 = (sessions2027?.[opener2027.round] || []).find((s) => s.session_name === 'Race')

  return (
    <div>
      <div className="page-head">
        <h1>Race</h1>
        <p>Live from the season finale — and everything around it.</p>
      </div>
      {stale && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

      {next ? (
        <div className="hero">
          <div className="kicker">
            {isFinale ? `Season finale · Round ${next.round}` : `Round ${next.round}`} · {next.Circuit.circuitName}
          </div>
          <h1>{next.raceName}</h1>
          <p>
            {next.Circuit.Location.locality}, {next.Circuit.Location.country} · Race{' '}
            {dhakaTime(`${next.date}T${next.time || '00:00:00Z'}`, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              hour: '2-digit',
              minute: '2-digit'
            })}{' '}
            (Dhaka)
          </p>
          <div className="hero-row">
            <Countdown targetIso={`${next.date}T${next.time || '00:00:00Z'}`} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Chip kind="live"><span>● Live weekend</span></Chip>
              <a className="btn btn-red" href="#/result">
                <span>Race result →</span>
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="hero">
          <div className="kicker">2026 season complete</div>
          <h1>{champion ? `${champion.Driver.givenName} ${champion.Driver.familyName} — World Champion` : 'Season complete'}</h1>
          <p>
            {champion ? `${champion.points} points · ${champion.Constructors[0]?.name || ''}` : ''}
            {' '}Next up: {opener2027.name}, {opener2027.city} — {opener2027.start} to {opener2027.end}
            {openerRace2027
              ? `, race ${dhakaTime(openerRace2027.date_start, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} (Dhaka).`
              : '.'}
          </p>
          <div className="hero-row">
            <a className="btn btn-red" href="#/calendar">
              <span>2027 calendar →</span>
            </a>
          </div>
        </div>
      )}

      {latest && (
        <div className="panel">
          <h3>Latest session on OpenF1</h3>
          <p style={{ margin: 0 }}>
            <b>{latest.session_name}</b> — {latest.circuit_short_name} ·{' '}
            {dhakaTime(latest.date_start, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (Dhaka)
          </p>
        </div>
      )}

      <SectionTitle right={<a href="#/standings">Full standings →</a>}>Championship snapshot</SectionTitle>
      <div className="grid grid-4">
        <Stat label="Drivers' champion" value={champion ? `${champion.Driver.familyName}` : '—'} sub={champion ? `${champion.points} pts · ${currentTeam(champion)}` : ''} accent />
        <Stat label="Constructors' champion" value={constructors[0]?.Constructor.name || '—'} sub={constructors[0] ? `${constructors[0].points} pts` : ''} />
        <Stat label="P2 drivers" value={drivers[1] ? `${drivers[1].Driver.familyName}` : '—'} sub={drivers[1] ? `${drivers[1].points} pts` : ''} />
        <Stat label="P2 constructors" value={constructors[1]?.Constructor.name || '—'} sub={constructors[1] ? `${constructors[1].points} pts` : ''} />
      </div>

      {last && (
        <>
          <SectionTitle right={<a href="#/result">Full result →</a>}>Last race — {last.raceName}</SectionTitle>
          <div className="tower">
            {last.Results.slice(0, 5).map((r) => (
              <div className="tower-row" key={r.Driver.driverId}>
                <PosChip pos={r.position} team={r.Constructor.name}>
                  {r.Driver.givenName} {r.Driver.familyName} · {shortTeam(r.Constructor.name)}
                </PosChip>
                <span className="tower-time">{lastGaps.get(r.Driver.driverId)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
