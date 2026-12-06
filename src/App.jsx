import { useEffect, useMemo, useState } from 'react'
import { ChequeredStrip } from './components/ui'
import Race from './pages/Race'
import Qualifying from './pages/Qualifying'
import { DriverStatus, TyreStatus, TrackStatus, WeatherPage } from './pages/Live'
import { Standings, RaceResult } from './pages/Standings'
import { LapChart, PitStops } from './pages/Laps'
import { Calendar, RaceDetail } from './pages/Calendar'
import { Circuit, CircuitDetail } from './pages/Circuit'
import News from './pages/News'
import AppAlerts from './pages/AppAlerts'

export const NAV = [
  { id: 'race', label: 'Race' },
  { id: 'qualifying', label: 'Qualifying' },
  { id: 'drivers', label: 'Driver status' },
  { id: 'tyres', label: 'Tyre status' },
  { id: 'track', label: 'Track status' },
  { id: 'weather', label: 'Weather' },
  { id: 'standings', label: 'Standings' },
  { id: 'result', label: 'Race result' },
  { id: 'laps', label: 'Lap chart' },
  { id: 'pits', label: 'Pit stops' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'circuit', label: 'Circuit' },
  { id: 'news', label: 'News' },
  { id: 'app', label: 'App & alerts' }
]

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [page, ...rest] = raw.split('/')
  const known = NAV.some((n) => n.id === page)
  if (!known && page !== 'race-detail' && page !== 'circuit-detail') return { page: 'race', params: [] }
  return { page: page || 'race', params: rest }
}

export default function App() {
  const [route, setRoute] = useState(parseHash)
  // Global live-data refresh tick — bumps every 5 minutes, and on manual refresh.
  const [tick, setTick] = useState(0)
  const [lastRefresh, setLastRefresh] = useState(new Date())

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const t = setInterval(() => {
      setTick((x) => x + 1)
      setLastRefresh(new Date())
    }, 5 * 60 * 1000)
    return () => clearInterval(t)
  }, [])

  const go = (id) => {
    window.location.hash = `#/${id}`
    window.scrollTo({ top: 0 })
  }

  const refresh = () => {
    setTick((x) => x + 1)
    setLastRefresh(new Date())
  }

  const page = useMemo(() => {
    const props = { tick, refresh }
    switch (route.page) {
      case 'qualifying':
        return <Qualifying {...props} />
      case 'drivers':
        return <DriverStatus {...props} />
      case 'tyres':
        return <TyreStatus {...props} />
      case 'track':
        return <TrackStatus {...props} />
      case 'weather':
        return <WeatherPage {...props} />
      case 'standings':
        return <Standings {...props} />
      case 'result':
        return <RaceResult {...props} />
      case 'laps':
        return <LapChart {...props} />
      case 'pits':
        return <PitStops {...props} />
      case 'calendar':
        return <Calendar {...props} />
      case 'race-detail':
        return <RaceDetail season={route.params[0]} round={route.params[1]} {...props} />
      case 'circuit':
        return <Circuit {...props} />
      case 'circuit-detail':
        return <CircuitDetail circuitId={route.params[0]} {...props} />
      case 'news':
        return <News {...props} />
      case 'app':
        return <AppAlerts {...props} />
      default:
        return <Race {...props} />
    }
  }, [route, tick])

  const activeTop = route.page === 'race-detail' ? 'calendar' : route.page === 'circuit-detail' ? 'circuit' : route.page

  return (
    <div>
      <ChequeredStrip height={8} />
      <header className="app-header">
        <div className="header-inner">
          <a className="brand" href="#/race" onClick={(e) => { e.preventDefault(); go('race') }}>
            <span className="brand-name">
              Slip<em>Stream</em>
            </span>
            <span className="brand-sub">F1 Telemetry</span>
          </a>
          <div className="header-actions">
            <span className="muted small">Auto-refresh 5 min · last {lastRefresh.toLocaleTimeString('en-GB')}</span>
            <button className="btn btn-red" onClick={refresh}>
              <span>↻ Refresh</span>
            </button>
          </div>
        </div>
        <nav className="nav" aria-label="Sections">
          {NAV.map((n) => (
            <a
              key={n.id}
              href={`#/${n.id}`}
              className={`nav-pill${activeTop === n.id ? ' active' : ''}`}
              onClick={(e) => { e.preventDefault(); go(n.id) }}
            >
              <span>{n.label}</span>
            </a>
          ))}
        </nav>
      </header>

      <main className="page">{page}</main>

      <footer className="footer">
        <ChequeredStrip height={8} />
        <p style={{ marginTop: 12 }}>
          SlipStream is an independent fan project. Live data: OpenF1 and Jolpica (Ergast);
          news from Autosport, Motorsport.com and BBC Sport RSS feeds; circuit facts and
          layout images from Wikipedia. Not affiliated with, endorsed by, or an official
          partner of Formula 1, the FIA, or any team.
        </p>
      </footer>
    </div>
  )
}
