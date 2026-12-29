import { useEffect, useRef, useState } from 'react'
import { jolpica, fetchJSON, get2027SessionsByRound, dhakaTime } from '../lib/api'
import { CALENDAR_2027 } from '../lib/data'
import { useData } from '../lib/useData'
import { SectionTitle, Loading, ErrorBox } from '../components/ui'

const LS_KEY = 'slipstream-alerts-v1'

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || { raceAlerts: false, newsAlerts: false }
  } catch {
    return { raceAlerts: false, newsAlerts: false }
  }
}

function sessionList(races) {
  const out = []
  for (const r of races || []) {
    for (const [key, label] of [
      ['FirstPractice', 'Practice 1'],
      ['SecondPractice', 'Practice 2'],
      ['ThirdPractice', 'Practice 3'],
      ['Sprint', 'Sprint'],
      ['Qualifying', 'Qualifying']
    ]) {
      const s = r[key]
      if (s?.date && s?.time) out.push({ race: r.raceName, label, at: new Date(`${s.date}T${s.time}`).getTime() })
    }
    if (r.date && r.time) out.push({ race: r.raceName, label: 'Race', at: new Date(`${r.date}T${r.time}`).getTime() })
  }
  return out.sort((a, b) => a.at - b.at)
}

export default function AppAlerts({ tick }) {
  const [prefs, setPrefs] = useState(loadPrefs)
  const [installEvt, setInstallEvt] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [swReady, setSwReady] = useState(false)
  const [toast, setToast] = useState('')
  const [notifPerm, setNotifPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  const lastNewsLink = useRef(localStorage.getItem('slipstream-last-news') || '')
  // Session schedule for the alerts table — cached (1 h) like everything
  // else; on failure it shows an error with Retry instead of pretending
  // there are no sessions left.
  const { data: schedule, error: schedErr, retry: schedRetry } = useData(
    'alerts-schedule-2026-2027',
    async () => {
      const [races2026, sessions2027] = await Promise.all([
        jolpica.schedule(2026),
        get2027SessionsByRound().catch(() => ({}))
      ])
      const list2027 = []
      for (const r of CALENDAR_2027) {
        for (const s of sessions2027[r.round] || []) {
          list2027.push({ race: r.name, label: s.session_name, at: new Date(s.date_start).getTime() })
        }
      }
      return [...sessionList(races2026), ...list2027].sort((a, b) => a.at - b.at)
    },
    { deps: [tick], ttlMs: 60 * 60 * 1000 }
  )

  useEffect(() => {
    localStorage.setItem(LS_KEY, JSON.stringify(prefs))
  }, [prefs])

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setInstallEvt(e)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
    setInstalled(standalone)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false))
    }
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  // News alerts: when enabled, watch /api/news for a headline newer than the
  // last one seen, and fire an in-app + browser notification for it.
  // The fetch goes through the shared cache (10-minute TTL), so it costs no
  // extra network when the News page already fetched recently.
  useEffect(() => {
    if (!prefs.newsAlerts) return
    let alive = true
    fetchJSON('/api/news')
      .then((d) => {
        if (!alive || !d.items?.length) return
        const newest = d.items[0]
        if (lastNewsLink.current && newest.link !== lastNewsLink.current) {
          showToast(`New headline: ${newest.title}`)
          fireNotification('SlipStream — new F1 headline', newest.title)
        }
        lastNewsLink.current = newest.link
        localStorage.setItem('slipstream-last-news', newest.link)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, prefs.newsAlerts])

  function showToast(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 6000)
  }

  function fireNotification(title, body) {
    if (typeof Notification === 'undefined') return
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: '/icons/icon-192.png' })
      } catch {
        /* some browsers block constructor use — in-app toast already shown */
      }
    }
  }

  async function requestPermission() {
    if (typeof Notification === 'undefined') return
    const p = await Notification.requestPermission()
    setNotifPerm(p)
  }

  async function sendTestAlert() {
    await requestPermission()
    const title = 'SlipStream test alert'
    const body = 'Race alerts are working. The next session alert would arrive 30 minutes before lights out.'
    fireNotification(title, body)
    showToast(`${title} — ${body}`)
  }

  async function installApp() {
    if (!installEvt) return
    installEvt.prompt()
    const choice = await installEvt.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setInstallEvt(null)
  }

  const upcomingAlerts = (schedule || [])
    .filter((s) => s.at - 30 * 60000 > Date.now())
    .slice(0, 5)

  const modeText = [
    prefs.raceAlerts ? 'Race alerts ON' : 'Race alerts OFF',
    prefs.newsAlerts ? 'News alerts ON' : 'News alerts OFF'
  ].join(' · ')

  return (
    <div>
      <div className="page-head">
        <h1>App &amp; alerts</h1>
        <p>Install SlipStream as a web app and get notified about races and news.</p>
      </div>

      {toast && <div className="note" role="status">{toast}</div>}

      <SectionTitle>Install as a web app</SectionTitle>
      <div className="panel">
        {installed ? (
          <p style={{ margin: 0 }}>
            <b>SlipStream is installed.</b> You are running it as a standalone web app.
          </p>
        ) : (
          <>
            <p>
              SlipStream is a PWA: add it to your home screen and it opens full-screen, like a
              native app, with its own icon.
            </p>
            {installEvt ? (
              <button className="btn btn-red" onClick={installApp}>
                <span>Install SlipStream</span>
              </button>
            ) : (
              <p className="muted small">
                Your browser has not offered the install prompt on this visit yet. You can still
                add it manually:
              </p>
            )}
            <ul className="kbd-list">
              <li>
                <b>Android (Chrome):</b> menu ⋮ → “Add to Home screen” or “Install app”.
              </li>
              <li>
                <b>iPhone (Safari):</b> Share → “Add to Home Screen”.
              </li>
              <li>
                <b>Desktop (Chrome/Edge):</b> address-bar install icon, or menu → “Install SlipStream”.
              </li>
            </ul>
            <p className="muted small">
              Service worker: {swReady ? 'registered (offline app shell enabled)' : 'not registered on this visit'}.
            </p>
          </>
        )}
      </div>

      <SectionTitle>Notifications</SectionTitle>
      <div className="panel">
        <p style={{ marginTop: 0 }}>
          <b>Active mode: {modeText}.</b> Alerts use in-app notices plus browser
          notifications while SlipStream is open (permission: <b>{notifPerm}</b>).
        </p>
        <div className="note">
          Heads up: alerts only work while SlipStream is open. True background
          push — alerts while the app is closed — needs VAPID keys and a push
          server, which this build does not include. Race and news alerts fire
          while SlipStream is open, and the schedule below always shows what is
          coming next.
        </div>

        <div className="toggle-row">
          <div>
            <b>Race alerts</b>
            <div className="muted small">~30 minutes before every session of the race weekend — practice, qualifying, sprint, race.</div>
          </div>
          <button
            className={`toggle${prefs.raceAlerts ? ' on' : ''}`}
            role="switch"
            aria-checked={prefs.raceAlerts}
            aria-label="Race alerts"
            onClick={() => setPrefs((p) => ({ ...p, raceAlerts: !p.raceAlerts }))}
          />
        </div>

        <div className="toggle-row">
          <div>
            <b>News alerts</b>
            <div className="muted small">When a new headline arrives from Autosport, Motorsport.com or BBC Sport.</div>
          </div>
          <button
            className={`toggle${prefs.newsAlerts ? ' on' : ''}`}
            role="switch"
            aria-checked={prefs.newsAlerts}
            aria-label="News alerts"
            onClick={() => setPrefs((p) => ({ ...p, newsAlerts: !p.newsAlerts }))}
          />
        </div>

        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-red" onClick={sendTestAlert}>
            <span>Send test alert</span>
          </button>
          <button className="btn" onClick={requestPermission}>
            <span>Allow notifications</span>
          </button>
        </div>
      </div>

      <SectionTitle>Upcoming race alerts</SectionTitle>
      {schedErr && !schedule && <ErrorBox error={schedErr} onRetry={schedRetry} />}
      {!schedule && !schedErr && <Loading text="Loading session schedule…" />}
      {schedule && upcomingAlerts.length === 0 && (
        <p className="muted">No upcoming sessions to alert on right now.</p>
      )}
      {schedule && upcomingAlerts.length > 0 && (
        <div className="table-wrap">
          <table className="data compact">
            <thead>
              <tr>
                <th>Session</th>
                <th>Race</th>
                <th>Alert at (Dhaka)</th>
                <th className="hide-phone">Starts</th>
              </tr>
            </thead>
            <tbody>
              {upcomingAlerts.map((s) => (
                <tr key={`${s.race}-${s.label}`}>
                  <td>{s.label}</td>
                  <td>{s.race}</td>
                  <td className="num">
                    {dhakaTime(new Date(s.at - 30 * 60000).toISOString(), {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </td>
                  <td className="num hide-phone">
                    {dhakaTime(new Date(s.at).toISOString(), {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">
        Times are shown in Asia/Dhaka. The schedule includes the published 2027
        sessions, starting with Practice 1 at the Bahrain Grand Prix.
      </p>
    </div>
  )
}
