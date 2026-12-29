# SlipStream — Live F1 Telemetry Dashboard

A standalone, Vercel-deployable copy of the F1 Telemetry Dashboard.
Live race data for Kimi Antonelli's 2026 championship season and the
officially announced 2027 calendar. English throughout.

## Pages

Race, Qualifying, Driver status, Tyre status, Track status, Weather,
Standings, Race result, Lap chart, Pit stops, Calendar, Circuit, News,
App & alerts.

## Data sources (all public, no keys)

- **OpenF1** — https://api.openf1.org/v1 — live telemetry, sessions,
  qualifying segment times, race control, laps, pit stops, weather, stints.
- **Jolpica (Ergast)** — https://api.jolpi.ca/ergast/f1 — 2026 schedule,
  standings, race results, circuits, winners.
- **News** — RSS feeds from Autosport, Motorsport.com and BBC Sport F1,
  merged and deduped through the included serverless proxy (`/api/news`).
- **Circuits** — layout images, facts and history from Wikipedia
  (infobox + summary), fetched live at runtime.

The 2027 calendar is the officially announced one (F1/FIA): 24 races,
10 sprints, testing in Bahrain 24–27 Feb 2027, opener Bahrain 12–14 Mar,
finale Abu Dhabi 10–12 Dec. **2027 session start times are published**
(verified against formula1.com on 29 Dec 2026) — the app pulls them live
from OpenF1 and shows them in Asia/Dhaka time. Where a source lacks a fact, the app leaves it out
rather than inventing it.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
npm run preview    # serve the production build
```

## Deploy on Vercel

Import the repository into Vercel (framework preset: **Vite**).
No build settings to change: `npm run build` outputs to `dist/`.
The `/api/news` serverless function deploys automatically with the project.

## Notes

- Live data auto-refreshes every 5 minutes; the Refresh button forces it.
- Notifications on the App & alerts page use in-app + browser
  Notification API scheduling while the app is open. Real background
  Web Push needs VAPID keys and a push server, which are not part of
  this static build — the page says so plainly.
- SlipStream is an independent fan project. It is not affiliated with,
  endorsed by, or an official partner of Formula 1, the FIA, or any team.
