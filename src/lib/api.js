// Data layer — OpenF1, Jolpica (Ergast) and Wikipedia, all public, no keys.
// Every fetch goes through the cache layer (src/lib/cache.js): fresh cache
// is served with no network, expired entries are served stale while a
// background revalidation refreshes them, and failed calls retry twice
// with exponential backoff before giving up.
import { cachedFetchJSON } from './cache'

const OPENF1 = 'https://api.openf1.org/v1'
const JOLPICA = 'https://api.jolpi.ca/ergast/f1'
const WIKI = 'https://en.wikipedia.org/w/api.php'

export async function fetchJSON(url, { timeoutMs = 12000, force = false } = {}) {
  const { value } = await cachedFetchJSON(url, { timeoutMs, force })
  return value
}

// ---------- OpenF1 ----------
export const openf1 = {
  sessions: (q) => fetchJSON(`${OPENF1}/sessions?${q}`),
  latestSession: () => fetchJSON(`${OPENF1}/sessions?session_key=latest`).then((a) => a[0]),
  meetings: (year) => fetchJSON(`${OPENF1}/meetings?year=${year}`),
  drivers: (sk) => fetchJSON(`${OPENF1}/drivers?session_key=${sk}`),
  position: (sk) => fetchJSON(`${OPENF1}/position?session_key=${sk}`),
  laps: (sk) => fetchJSON(`${OPENF1}/laps?session_key=${sk}`),
  carData: (sk, n) => fetchJSON(`${OPENF1}/car_data?session_key=${sk}&driver_number=${n}`),
  stints: (sk) => fetchJSON(`${OPENF1}/stints?session_key=${sk}`),
  pit: (sk) => fetchJSON(`${OPENF1}/pit?session_key=${sk}`),
  weather: (sk) => fetchJSON(`${OPENF1}/weather?session_key=${sk}`),
  raceControl: (sk) => fetchJSON(`${OPENF1}/race_control?session_key=${sk}`),
  sessionResult: (sk) => fetchJSON(`${OPENF1}/session_result?session_key=${sk}`)
}

// Find the Abu Dhabi (final) 2026 meeting and its sessions.
export async function getFinaleSessions() {
  const meetings = await openf1.meetings(2026)
  const finale = [...meetings].reverse().find((m) => /abu dhabi/i.test(m.meeting_name)) || meetings[meetings.length - 1]
  if (!finale) throw new Error('No 2026 meetings found')
  const sessions = await openf1.sessions(`meeting_key=${finale.meeting_key}`)
  return { meeting: finale, sessions }
}

export function pickSession(sessions, name) {
  return sessions.find((s) => s.session_name === name) || null
}

// 2027 session start times ARE published (formula1.com 2027 schedule,
// verified 29 Dec 2026 against the Bahrain GP page) and OpenF1 carries
// every session. Group them by championship round: OpenF1's 2027 meetings
// in date order, pre-season testing excluded, line up 1:1 with
// CALENDAR_2027's rounds. Matching by meeting_key (not by date) matters —
// Las Vegas runs Saturday night local, so its sessions fall on the next
// UTC date. Returns { [round]: sessions sorted by start }.
export async function get2027SessionsByRound() {
  const [meetings, sessions] = await Promise.all([
    openf1.meetings(2027),
    openf1.sessions('year=2027')
  ])
  const gps = (meetings || [])
    .filter((m) => !/pre-season testing/i.test(m.meeting_name || ''))
    .sort((a, b) => new Date(a.date_start) - new Date(b.date_start))
  const byRound = {}
  gps.forEach((m, i) => {
    byRound[i + 1] = (sessions || [])
      .filter((s) => s.meeting_key === m.meeting_key)
      .sort((a, b) => new Date(a.date_start) - new Date(b.date_start))
  })
  return byRound
}

// ---------- Jolpica ----------
export const jolpica = {
  schedule: (year) => fetchJSON(`${JOLPICA}/${year}.json`).then((d) => d.MRData.RaceTable.Races),
  driverStandings: (year) =>
    fetchJSON(`${JOLPICA}/${year}/driverStandings.json`).then(
      (d) => d.MRData.StandingsTable.StandingsLists[0]?.DriverStandings || []
    ),
  constructorStandings: (year) =>
    fetchJSON(`${JOLPICA}/${year}/constructorStandings.json`).then(
      (d) => d.MRData.StandingsTable.StandingsLists[0]?.ConstructorStandings || []
    ),
  lastResults: (year) =>
    fetchJSON(`${JOLPICA}/${year}/last/results.json`).then((d) => d.MRData.RaceTable.Races[0] || null),
  roundResults: (year, round) =>
    fetchJSON(`${JOLPICA}/${year}/${round}/results.json`).then((d) => d.MRData.RaceTable.Races[0] || null),
  // NOTE: there is deliberately no circuits() here. Jolpica's /circuits.json
  // returns every circuit in F1 history, not a calendar — the venue list is
  // built from the 2026 schedule + the 2027 calendar instead
  // (buildCalendarCircuits in lib/data.js).
  circuitWinners: async (circuitId, seasons) => {
    // One request per season, in parallel (the old sequential loop took
    // 4x as long and left the winners section spinning for 10+ seconds).
    const results = await Promise.all(
      seasons.map((season) =>
        fetchJSON(`${JOLPICA}/${season}/circuits/${circuitId}/results.json?limit=1`)
          .then((d) => {
            const race = d.MRData.RaceTable.Races[0]
            if (!race?.Results?.[0]) return null
            const w = race.Results[0]
            return {
              season,
              raceName: race.raceName,
              driver: `${w.Driver.givenName} ${w.Driver.familyName}`,
              constructor: w.Constructor.name,
              time: w.Time?.time || null
            }
          })
          .catch(() => null) // season may not have raced there — skip
      )
    )
    return results.filter(Boolean).sort((a, b) => b.season - a.season)
  }
}

// ---------- Wikipedia ----------
// Fetch a circuit article's infobox facts + summary + layout image.
// Handles redirects and the {{Motorsport venue}} / {{Infobox motorsport venue}}
// templates, indented fields and bare-filename image fields.
export async function getCircuitWiki(wikiTitle) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    redirects: '1',
    prop: 'revisions|pageimages|extracts',
    titles: wikiTitle,
    rvprop: 'content',
    rvslots: 'main',
    piprop: 'original',
    pithumbsize: '900',
    exintro: '1',
    explaintext: '1'
  })
  const data = await fetchJSON(`${WIKI}?${params}`, { timeoutMs: 15000 })
  const page = Object.values(data.query?.pages || {})[0]
  if (!page || page.missing) throw new Error(`Wikipedia page not found: ${wikiTitle}`)
  const wikitext = page.revisions?.[0]?.slots?.main?.['*'] || ''
  const facts = parseInfobox(wikitext)
  // The infobox image is the track-layout map. Prefer it; the API's page
  // image is the fallback (it is usually the same map, sometimes a photo).
  const image = cleanImageFilename(facts.image)
    ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(cleanImageFilename(facts.image))}?width=1200`
    : page.original?.source || page.thumbnail?.source || null
  return {
    title: page.title,
    extract: page.extract || '',
    image,
    facts
  }
}

// An infobox image value is a bare filename, but it can carry wiki markup:
// "Bahrain International Circuit--Grand Prix Layout.svg{{!}}class=skin-invert"
// or "[[File:Sepang.svg|class=skin-invert|250px]]". Reduce it to the plain
// filename or return null. (The {{!}} case is what broke the Bahrain layout:
// the raw value became "...Layout.svgclass=skin-invert", a file that does
// not exist on Commons.)
export function cleanImageFilename(raw) {
  if (!raw) return null
  let v = String(raw).trim()
  v = v.replace(/\{\{!\}\}/g, '|')
  const fileLink = v.match(/^\[\[(?:File|Image):([^|\]]+)/i)
  if (fileLink) v = fileLink[1]
  v = v.split('|')[0].trim()
  v = v.replace(/^(File|Image):/i, '')
  v = v.replace(/class=.*$/i, '').trim()
  if (!/\.(svg|png|jpg|jpeg|gif|webp)$/i.test(v)) return null
  return v || null
}

function cleanWikiValue(v) {
  return v
    .replace(/<!--[\s\S]*?-->/g, '')
    // {{!}} is the wiki "pipe" magic word — treat it as a real pipe so
    // "file.svg{{!}}class=skin-invert" splits cleanly at the pipe later.
    .replace(/\{\{!\}\}/g, '|')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^/]*\/>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\{\{convert\|([^|}]+)\|([^|}]+)[^}]*\}\}/gi, '$1 $2')
    .replace(/\{\{cvt\|([^|}]+)\|([^|}]+)[^}]*\}\}/gi, '$1 $2')
    .replace(/\{\{[Ss]tart date(?: and age)?\|(?:df=yes\|)?(\d{4})(?:\|(\d{1,2}))?(?:\|(\d{1,2}))?[^}]*\}\}/g, (_, y, m, d) =>
      [y, m && String(m).padStart(2, '0'), d && String(d).padStart(2, '0')].filter(Boolean).join('-')
    )
    .replace(/\{\{(?:ubl|unbulleted list|flatlist)\|([\s\S]*?)\}\}/gi, (_, inner) => inner.split('|').join(', '))
    .replace(/\{\{small\|([\s\S]*?)\}\}/gi, '$1')
    .replace(/\[\[(?:File|Image):([^|\]]+)(?:\|[^\]]*)?\]\]/gi, '$1')
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/{{[^}]*}}/g, '')
    // A stripped template can leave empty parentheses behind, e.g.
    // "1:20.901 ({{cvt|…}})" → "1:20.901 ()" — drop them, never render "()".
    .replace(/\(\s*\)/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseInfobox(wt) {
  const facts = {}
  // Find the infobox block (Motorsport venue or generic infobox), honouring nesting.
  const start = wt.search(/\{\{\s*(Infobox motorsport venue|Motorsport venue|Infobox racing circuit|Infobox circuit)/i)
  if (start < 0) return facts
  let depth = 0
  let end = start
  for (let i = start; i < wt.length; i++) {
    if (wt[i] === '{' && wt[i + 1] === '{') depth++
    if (wt[i] === '}' && wt[i + 1] === '}') {
      depth--
      if (depth === 0) {
        end = i + 2
        break
      }
    }
  }
  const box = wt.slice(start, end)
  // Split top-level |field = value pairs (ignore nested template pipes).
  const pairs = []
  let cur = ''
  let d = 0
  for (let i = 0; i < box.length; i++) {
    const ch = box[i]
    if (ch === '{' && box[i + 1] === '{') d++
    if (ch === '}' && box[i + 1] === '}') d--
    if (ch === '[' && box[i + 1] === '[') d++
    if (ch === ']' && box[i + 1] === ']') d--
    if (ch === '|' && d <= 1 && i > 0) {
      pairs.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  pairs.push(cur)
  const wanted = {
    length: ['length', 'track length', 'circuit length', 'length km', 'length mi'],
    turns: ['turns', 'corners'],
    lapRecord: ['race lap record', 'lap record'],
    opened: ['opened', 'built', 'construction began'],
    capacity: ['capacity', 'seating capacity'],
    designer: ['architect', 'designer', 'architect(s)', 'designed by'],
    image: ['image', 'map', 'location map', 'image_file'],
    recordTime: ['record time'],
    recordDriver: ['record driver'],
    recordCar: ['record car'],
    recordTeam: ['record team'],
    recordYear: ['record year']
  }
  for (const pair of pairs) {
    const m = pair.match(/^\s*([^=\n]+?)\s*=\s*([\s\S]*)$/)
    if (!m) continue
    const key = m[1].trim().toLowerCase().replace(/_/g, ' ')
    let val = cleanWikiValue(m[2])
    if (!val) continue
    for (const [fk, aliases] of Object.entries(wanted)) {
      if (facts[fk]) continue
      const hit = aliases.find((a) => key === a || key.startsWith(a + ' '))
      if (hit) {
        if (fk === 'length' && hit === 'length km' && !/km/i.test(val)) val += ' km'
        if (fk === 'length' && hit === 'length mi' && !/mi/i.test(val)) val += ' mi'
        facts[fk] = fk === 'image' ? val.split('|')[0].trim() : val
      }
    }
  }
  // Compose the lap record from the infobox record_* fields when present
  // (e.g. Yas Marina: record_time 1:25.637, record_driver Kevin Magnussen).
  if (facts.recordTime && !facts.lapRecord) {
    const parts = [facts.recordTime]
    if (facts.recordDriver) parts.push('— ' + facts.recordDriver)
    const car = facts.recordCar || facts.recordTeam
    if (car) parts.push(`(${car}${facts.recordYear ? ', ' + facts.recordYear : ''})`)
    else if (facts.recordYear) parts.push(`(${facts.recordYear})`)
    facts.lapRecord = parts.join(' ')
  }
  // Never render an empty "()" in the lap record, whatever the infobox held.
  if (facts.lapRecord) facts.lapRecord = facts.lapRecord.replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim()
  delete facts.recordTime
  delete facts.recordDriver
  delete facts.recordCar
  delete facts.recordTeam
  delete facts.recordYear
  return facts
}

// ---------- helpers ----------
export const TEAM_COLOURS = {
  Mercedes: '#00F5D0',
  Ferrari: '#E8002D',
  'Red Bull': '#3671C6',
  'Red Bull Racing': '#3671C6',
  McLaren: '#FF8000',
  'Aston Martin': '#229971',
  Alpine: '#0093CC',
  Williams: '#64C4FF',
  'Racing Bulls': '#6692FF',
  RB: '#6692FF',
  Haas: '#B6BABD',
  'Kick Sauber': '#52E252',
  Sauber: '#52E252',
  Audi: '#F50537',
  Cadillac: '#E11837'
}

export const TYRE_COLOURS = { SOFT: '#E10600', MEDIUM: '#FFD12E', HARD: '#F5F5F5', INTERMEDIATE: '#43B02A', WET: '#0067AD' }

export function fmtLap(sec) {
  if (sec == null || !isFinite(sec)) return '—'
  const m = Math.floor(sec / 60)
  const s = (sec - m * 60).toFixed(3).padStart(6, '0')
  return `${m}:${s}`
}

export function fmtGap(sec) {
  if (sec == null || !isFinite(sec)) return ''
  return `+${sec.toFixed(3)}`
}

// ---------- race gaps ----------
// Jolpica's Time.time is NOT a gap to the winner for every finisher: cars on
// the lead lap carry their gap to the winner, but lapped cars carry their gap
// to the car ahead (e.g. P9 +22.479 after P8 +59.323). Displaying those raw
// values side by side makes the gaps fall instead of grow. Rebuild the true
// gap to the winner cumulatively: a lapped car's gap = the car ahead's gap
// to the winner + its own gap to that car. Returns driverId -> display text.
function parseGapSeconds(s) {
  if (!s) return null
  const t = s.replace(/^\+/, '')
  const parts = t.split(':')
  let sec = 0
  if (parts.length === 3) sec = Number(parts[0]) * 3600 + Number(parts[1]) * 60 + parseFloat(parts[2])
  else if (parts.length === 2) sec = Number(parts[0]) * 60 + parseFloat(parts[1])
  else sec = parseFloat(parts[0])
  return Number.isFinite(sec) ? sec : null
}

function fmtGapSeconds(sec) {
  if (sec < 60) return `+${sec.toFixed(3)}`
  const m = Math.floor(sec / 60)
  const s = (sec - m * 60).toFixed(3).padStart(6, '0')
  return `+${m}:${s}`
}

export function raceGaps(results) {
  const out = new Map()
  let prevCumulative = 0
  ;(results || []).forEach((r, i) => {
    const id = r.Driver.driverId
    if (i === 0) {
      out.set(id, r.Time?.time || r.status)
      prevCumulative = 0
      return
    }
    const raw = r.Time?.time
    if (!raw) {
      out.set(id, r.status)
      return
    }
    if (/lap/i.test(raw)) {
      // "+1 Lap" style values cannot be added to a seconds gap — show as-is.
      out.set(id, raw)
      return
    }
    const sec = parseGapSeconds(raw)
    if (sec == null) {
      out.set(id, raw)
      return
    }
    if (r.status === 'Lapped') {
      const cum = prevCumulative + sec
      out.set(id, fmtGapSeconds(cum))
      prevCumulative = cum
    } else {
      out.set(id, raw.startsWith('+') ? raw : `+${raw}`)
      prevCumulative = sec
    }
  })
  return out
}

// ---------- team names ----------
// A driver who changed teams mid-season has several Constructors in the
// Ergast standings; the first is the current team. Never join them with
// commas ("RB F1 Team, Red Bull" is not a team).
export function currentTeam(driverStanding) {
  return driverStanding?.Constructors?.[0]?.name || '—'
}

// Short, untruncated team labels for the timing tower and tables. OpenF1 and
// Jolpica spell some teams differently ("Red Bull Racing" vs "Red Bull").
const TEAM_SHORT = {
  'Red Bull Racing': 'Red Bull',
  'Red Bull': 'Red Bull',
  'Racing Bulls': 'Racing Bulls',
  'RB F1 Team': 'RB',
  RB: 'RB',
  'Alpine F1 Team': 'Alpine',
  Alpine: 'Alpine',
  'Haas F1 Team': 'Haas',
  Haas: 'Haas',
  'Aston Martin': 'Aston Martin',
  'Kick Sauber': 'Sauber',
  Sauber: 'Sauber',
  'Cadillac F1 Team': 'Cadillac',
  Cadillac: 'Cadillac',
  Mercedes: 'Mercedes',
  Ferrari: 'Ferrari',
  McLaren: 'McLaren',
  Williams: 'Williams',
  Audi: 'Audi'
}

export function shortTeam(name) {
  if (!name) return '—'
  return TEAM_SHORT[name] || name
}

// Display-time sanitizer for Wikipedia-derived text. A stripped template can
// leave empty parentheses behind ("1:20.901 ()", "The Silverstone Circuit
// ( ) is …") — and a value parsed by older code and served from cache can
// carry them too. Applied at render time so no empty "()" can ever reach
// the screen, even from stale cached data. Only empty parens are removed;
// parens with content ("(McLaren MCL39, 2025)") are untouched.
export function cleanDisplayText(s) {
  if (!s) return s
  let v = String(s)
  // Loop: "(( ))" collapses to "()" on the first pass, then to "".
  while (/\(\s*\)/.test(v)) v = v.replace(/\(\s*\)/g, '')
  return v.replace(/\s{2,}/g, ' ').trim()
}

// Race-control category labels arrive as camelCase ("SessionStatus") and
// the pill uppercases them, so they read "SESSIONSTATUS". Split them into
// words first ("Session Status").
export function humanizeLabel(s) {
  if (!s) return '—'
  return String(s)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim()
}

export function relTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const h = Math.floor(mins / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export function dhakaTime(iso, opts) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    ...opts
  }).format(new Date(iso))
}
