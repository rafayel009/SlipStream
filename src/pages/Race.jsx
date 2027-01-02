import { jolpica, openf1, get2027SessionsByRound, dhakaTime, raceGaps, shortTeam, currentTeam, fetchJSON, relTime } from '../lib/api'
import { useData } from '../lib/useData'
import { SectionTitle, Stat, Chip, Countdown, Loading, ErrorBox, PosChip, StaleNote } from '../components/ui'
import { CALENDAR_2027 } from '../lib/data'

function raceDateTime(r) {
  return new Date(`${r.date}T${r.time || '00:00:00Z'}`).getTime()
}

export default function Race({ tick }) {
  const { data, loading, error, stale, updatedAt, retry } = useData(
    // v2: result now also carries sessions2027.
    'race-v3-2027-current',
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

  // Latest headlines up front (top 3); full list lives under Explore > News.
  const { data: news } = useData('news', () => fetchJSON('/api/news'), { deps: [tick], ttlMs: 10 * 60 * 1000 })

  // 2027 is current: the hero must show even if the 2026 previous-season
  // feeds are slow or fail, so fall back to empty previous-season data.
  const { races = [], drivers = [], constructors = [], last = null, latest = null, sessions2027 = {} } = data || {}
  const now = Date.now()
  const lastGaps = last ? raceGaps(last.Results) : null
  const upcoming = races.filter((r) => raceDateTime(r) > now - 3 * 3600 * 1000)
  const next = upcoming[0] || null
  const isFinale = next && races[races.length - 1]?.round === next.round
  const champion = drivers[0]
  const opener2027 = CALENDAR_2027[0]
  const openerRace2027 = (sessions2027?.[opener2027.round] || []).find((s) => s.session_name === 'Race')

  return (
    <div>
      <div className="page-head">
        <h1>Race</h1>
        <p>The 2027 season is current — next race first, 2026 kept below as previous.</p>
      </div>
      {(stale || (error && !data)) && <StaleNote error={error} onRetry={retry} updatedAt={updatedAt} />}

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
          <div className="kicker">2027 season · Round {opener2027.round} · {opener2027.circuit}</div>
          <h1>{opener2027.name}</h1>
          <p>
            {opener2027.city}, {opener2027.country} · {opener2027.start} to {opener2027.end}
            {openerRace2027
              ? ` · Race ${dhakaTime(openerRace2027.date_start, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} (Dhaka)`
              : ''}
          </p>
          <div className="hero-row">
            {openerRace2027 && <Countdown targetIso={openerRace2027.date_start} />}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a className="btn btn-red" href="#/calendar">
                <span>2027 calendar →</span>
              </a>
              <a className="btn" href="#/race-detail/2027/1">
                <span>Bahrain weekend →</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <SectionTitle>Current race — everything together</SectionTitle>
      <div className="panel">
        <h3>{opener2027.name} · weekend sessions (Dhaka)</h3>
        {(sessions2027?.[opener2027.round] || []).length > 0 ? (
          <div className="table-wrap">
            <table className="data compact"><tbody>
              {sessions2027[opener2027.round].map((sess) => (
                <tr key={sess.session_key}>
                  <td>{sess.session_name}</td>
                  <td className="num">{dhakaTime(sess.date_start, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>Session times load from OpenF1 — race Sunday 14 Mar 2027, 21:00 (Dhaka).</p>
        )}
      </div>
      <div className="hub-grid">
        {[
          ['qualifying', 'Qualifying', 'Grid & session times'],
          ['drivers', 'Driver status', 'Live positions'],
          ['tyres', 'Tyre status', 'Stints & compounds'],
          ['track', 'Track status', 'Race control'],
          ['weather', 'Weather', 'Track conditions'],
          ['laps', 'Lap chart', 'Lap times'],
          ['pits', 'Pit stops', 'Stops & durations'],
          ['result', 'Race result', 'Classification']
        ].map(([id, label, sub]) => (
          <a key={id} className="hub-card" href={`#/${id}`}>
            <span className="hub-card-title">{label}</span>
            <span className="hub-card-sub">{sub} →</span>
          </a>
        ))}
      </div>

      <SectionTitle>2027 season</SectionTitle>
      <div className="grid grid-4">
        <Stat label="Season opener" value="Bahrain GP" sub="14 Mar 2027 · 21:00 Dhaka" accent />
        <Stat label="Pre-season testing" value="Bahrain" sub="24–27 Feb 2027" />
        <Stat label="Rounds" value={String(CALENDAR_2027.length)} sub="2027 calendar" />
        <Stat label="Finale" value="Abu Dhabi GP" sub="12 Dec 2027" />
      </div>

      {news?.items?.length > 0 && (
        <>
          <SectionTitle right={<a href="#/news">All news →</a>}>Latest headlines</SectionTitle>
          {news.items.slice(0, 3).map((item) => (
            <div className="news-row" key={item.link}>
              <div>
                <div className="news-meta">
                  <span className="source-chip"><span>{item.source}</span></span>
                  <span className="news-time">{relTime(item.pubDate)}</span>
                </div>
                <h3><a href={item.link} target="_blank" rel="noreferrer">{item.title}</a></h3>
              </div>
            </div>
          ))}
        </>
      )}

      {latest && (
        <div className="panel">
          <h3>Latest session on OpenF1 · 2026 previous season</h3>
          <p style={{ margin: 0 }}>
            <b>{latest.session_name}</b> — {latest.circuit_short_name} ·{' '}
            {dhakaTime(latest.date_start, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (Dhaka)
          </p>
        </div>
      )}

      <SectionTitle right={<a href="#/standings">Full standings →</a>}>2026 · Previous season — championship snapshot</SectionTitle>
      <div className="grid grid-4">
        <Stat label="Drivers' champion" value={champion ? `${champion.Driver.familyName}` : '—'} sub={champion ? `${champion.points} pts · ${currentTeam(champion)}` : ''} accent />
        <Stat label="Constructors' champion" value={constructors[0]?.Constructor.name || '—'} sub={constructors[0] ? `${constructors[0].points} pts` : ''} />
        <Stat label="P2 drivers" value={drivers[1] ? `${drivers[1].Driver.familyName}` : '—'} sub={drivers[1] ? `${drivers[1].points} pts` : ''} />
        <Stat label="P2 constructors" value={constructors[1]?.Constructor.name || '—'} sub={constructors[1] ? `${constructors[1].points} pts` : ''} />
      </div>

      {last && (
        <>
          <SectionTitle right={<a href="#/result">Full result →</a>}>2026 · Previous season — last race: {last.raceName}</SectionTitle>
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
