import { useEffect, useMemo, useRef, useState } from 'react'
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
import History from './pages/History'

// Important things front, secondary things grouped into sub-menus
// (user, 2 Jan 2027): Race / Calendar / Standings on top, everything
// race-weekend together on the Race page itself (current-race hub),
// and History / News / Circuit / App & alerts under Explore.
// Hash ids are unchanged so old links work.
export const NAV_TOP = [
  { id: 'race', label: 'Race' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'standings', label: 'Standings' }
]
export const WEEKEND_ITEMS = [
      { id: 'qualifying', label: 'Qualifying' },
      { id: 'drivers', label: 'Driver status' },
      { id: 'tyres', label: 'Tyre status' },
      { id: 'track', label: 'Track status' },
      { id: 'weather', label: 'Weather' },
      { id: 'laps', label: 'Lap chart' },
      { id: 'pits', label: 'Pit stops' },
      { id: 'result', label: 'Race result' }
]
export const NAV_GROUPS = [
  {
    id: 'explore',
    label: 'Explore',
    items: [
      { id: 'history', label: 'History' },
      { id: 'news', label: 'News' },
      { id: 'circuit', label: 'Circuit' },
      { id: 'app', label: 'App & alerts' }
    ]
  }
]
export const NAV = [...NAV_TOP, ...WEEKEND_ITEMS, ...NAV_GROUPS.flatMap((g) => g.items)]

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [page, ...rest] = raw.split('/')
  const known = NAV.some((n) => n.id === page)
  if (!known && page !== 'race-detail' && page !== 'circuit-detail') return { page: 'race', params: [] }
  return { page: page || 'race', params: rest }
}

function relAgo(d, nowMs) {
  const s = Math.max(0, Math.floor((nowMs - d.getTime()) / 1000))
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${s % 60}s ago`
  return `${Math.floor(m / 60)}h ${m % 60}m ago`
}

export default function App() {
  const [route, setRoute] = useState(parseHash)
  // Global live-data refresh tick — bumps every 5 minutes, and on manual refresh.
  const [tick, setTick] = useState(0)
  const [lastRefresh, setLastRefresh] = useState(new Date())
  // Re-render once a second so the "updated Xs ago" label stays live.
  const [now, setNow] = useState(Date.now())
  const navRef = useRef(null)
  const [openGroup, setOpenGroup] = useState(null)

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // 5-minute auto-refresh, visibility-aware: it only fires while the tab is
  // visible, and revalidates once when the tab becomes visible again. The
  // tick bump itself is cheap — each page only refetches when its cache is
  // stale, so a refresh cycle that finds fresh cache costs no network.
  useEffect(() => {
    const bump = () => {
      setTick((x) => x + 1)
      setLastRefresh(new Date())
    }
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') bump()
    }, 5 * 60 * 1000)
    const onVis = () => {
      if (document.visibilityState === 'visible') bump()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // Keep the active nav pill visible: scroll it into the centre of the
  // horizontal nav on every route change, so no tab is cut off at an edge.
  useEffect(() => {
    setOpenGroup(null)
    navRef.current?.querySelector('.nav-pill.active')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [route])

  // Close an open sub-menu on Escape or a tap outside the nav.
  useEffect(() => {
    if (!openGroup) return
    const onKey = (e) => { if (e.key === 'Escape') setOpenGroup(null) }
    const onTap = (e) => { if (!navRef.current?.contains(e.target)) setOpenGroup(null) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onTap)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onTap)
    }
  }, [openGroup])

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
      case 'history':
        return <History {...props} />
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
            <svg className="brand-flag" viewBox="0 0 44 34" aria-hidden="true">
              <defs>
                <pattern id="brand-cq" width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill="#f5f5f5" />
                  <rect width="4" height="4" fill="#0b0b0e" />
                  <rect x="4" y="4" width="4" height="4" fill="#0b0b0e" />
                </pattern>
              </defs>
              <path d="M8 2 H40 Q44 9 40 17 Q44 25 40 32 H8 Z" fill="url(#brand-cq)" />
              <path d="M8 2 H40 Q44 9 40 17 Q44 25 40 32 H8 Z" fill="none" stroke="#e10600" strokeWidth="1.5" />
              <rect x="3" y="1" width="3.5" height="32" rx="1.5" fill="#e10600" />
            </svg>
            <span className="brand-text">
              <span className="brand-name">
                Slip<em>Stream</em>
              </span>
              <span className="brand-tagline">
                <span className="brand-speed" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="brand-sub">F1 Telemetry · 2027</span>
              </span>
            </span>
          </a>
          <div className="header-actions">
            <span className="muted small">
              Auto-refresh 5 min · last {lastRefresh.toLocaleTimeString('en-GB')} ({relAgo(lastRefresh, now)})
            </span>
            <button className="btn btn-red" onClick={refresh}>
              <span>↻ Refresh</span>
            </button>
          </div>
        </div>
        <div ref={navRef}>
          <nav className="nav" aria-label="Sections">
            {NAV_TOP.map((n) => (
              <a
                key={n.id}
                href={`#/${n.id}`}
                className={`nav-pill${activeTop === n.id ? ' active' : ''}`}
                aria-current={activeTop === n.id ? 'page' : undefined}
                onClick={(e) => { e.preventDefault(); go(n.id) }}
              >
                <span>{n.label}</span>
              </a>
            ))}
            {NAV_GROUPS.map((g) => {
              const groupActive = g.items.some((i) => i.id === activeTop)
              const open = openGroup === g.id
              return (
                <button
                  key={g.id}
                  type="button"
                  className={`nav-pill nav-group${groupActive ? ' active' : ''}${open ? ' open' : ''}`}
                  aria-haspopup="true"
                  aria-expanded={open}
                  onClick={() => setOpenGroup(open ? null : g.id)}
                >
                  <span>{g.label} {open ? '▴' : '▾'}</span>
                </button>
              )
            })}
          </nav>
          {NAV_GROUPS.filter((g) => g.id === openGroup).map((g) => (
            <nav key={g.id} className="subnav" aria-label={`${g.label} sections`}>
              {g.items.map((n) => (
                <a
                  key={n.id}
                  href={`#/${n.id}`}
                  className={`nav-pill subnav-pill${activeTop === n.id ? ' active' : ''}`}
                  aria-current={activeTop === n.id ? 'page' : undefined}
                  onClick={(e) => { e.preventDefault(); go(n.id) }}
                >
                  <span>{n.label}</span>
                </a>
              ))}
            </nav>
          ))}
        </div>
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
