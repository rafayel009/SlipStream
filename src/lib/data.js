// Static data that cannot come from a live API.
// 2027 calendar: the officially announced F1/FIA calendar (24 races, 10 sprints).
// Session start times for 2027 are published — they come live from OpenF1
// (get2027SessionsByRound in lib/api.js), so only the dates live here.

export const CALENDAR_2027 = [
  { round: 1, name: 'Bahrain Grand Prix', circuit: 'Bahrain International Circuit', circuitId: 'bahrain', city: 'Sakhir', country: 'Bahrain', start: '2027-03-12', end: '2027-03-14', raceDay: '2027-03-14', sprint: true, lat: '26.0325', long: '50.5106' },
  { round: 2, name: 'Saudi Arabian Grand Prix', circuit: 'Jeddah Corniche Circuit', circuitId: 'jeddah', city: 'Jeddah', country: 'Saudi Arabia', start: '2027-03-19', end: '2027-03-21', raceDay: '2027-03-21', sprint: false, lat: '21.6319', long: '39.1044' },
  { round: 3, name: 'Australian Grand Prix', circuit: 'Melbourne Grand Prix Circuit', circuitId: 'albert_park', city: 'Melbourne', country: 'Australia', start: '2027-04-02', end: '2027-04-04', raceDay: '2027-04-04', sprint: true },
  { round: 4, name: 'Japanese Grand Prix', circuit: 'Suzuka International Racing Course', circuitId: 'suzuka', city: 'Suzuka', country: 'Japan', start: '2027-04-09', end: '2027-04-11', raceDay: '2027-04-11', sprint: true },
  { round: 5, name: 'Chinese Grand Prix', circuit: 'Shanghai International Circuit', circuitId: 'shanghai', city: 'Shanghai', country: 'China', start: '2027-04-16', end: '2027-04-18', raceDay: '2027-04-18', sprint: false },
  { round: 6, name: 'Miami Grand Prix', circuit: 'Miami International Autodrome', circuitId: 'miami', city: 'Miami', country: 'USA', start: '2027-04-30', end: '2027-05-02', raceDay: '2027-05-02', sprint: false },
  { round: 7, name: 'Canadian Grand Prix', circuit: 'Circuit Gilles Villeneuve', circuitId: 'montreal', city: 'Montréal', country: 'Canada', start: '2027-05-21', end: '2027-05-23', raceDay: '2027-05-23', sprint: true },
  { round: 8, name: 'Monaco Grand Prix', circuit: 'Circuit de Monaco', circuitId: 'monaco', city: 'Monte Carlo', country: 'Monaco', start: '2027-06-04', end: '2027-06-06', raceDay: '2027-06-06', sprint: true },
  { round: 9, name: 'Portuguese Grand Prix', circuit: 'Algarve International Circuit', circuitId: 'portimao', city: 'Portimão', country: 'Portugal', start: '2027-06-18', end: '2027-06-20', raceDay: '2027-06-20', sprint: false, lat: '37.227', long: '-8.263' },
  { round: 10, name: 'British Grand Prix', circuit: 'Silverstone Circuit', circuitId: 'silverstone', city: 'Silverstone', country: 'United Kingdom', start: '2027-07-02', end: '2027-07-04', raceDay: '2027-07-04', sprint: true },
  { round: 11, name: 'Austrian Grand Prix', circuit: 'Red Bull Ring', circuitId: 'red_bull_ring', city: 'Spielberg', country: 'Austria', start: '2027-07-09', end: '2027-07-11', raceDay: '2027-07-11', sprint: false },
  { round: 12, name: 'Belgian Grand Prix', circuit: 'Circuit de Spa-Francorchamps', circuitId: 'spa', city: 'Stavelot', country: 'Belgium', start: '2027-07-23', end: '2027-07-25', raceDay: '2027-07-25', sprint: false },
  { round: 13, name: 'Hungarian Grand Prix', circuit: 'Hungaroring', circuitId: 'hungaroring', city: 'Mogyoród', country: 'Hungary', start: '2027-07-30', end: '2027-08-01', raceDay: '2027-08-01', sprint: false },
  { round: 14, name: 'Italian Grand Prix', circuit: 'Monza Circuit', circuitId: 'monza', city: 'Monza', country: 'Italy', start: '2027-09-03', end: '2027-09-05', raceDay: '2027-09-05', sprint: true },
  { round: 15, name: 'Spanish Grand Prix', circuit: 'Madring', circuitId: 'madrid', city: 'Madrid', country: 'Spain', start: '2027-09-10', end: '2027-09-12', raceDay: '2027-09-12', sprint: false, note: 'New venue — Madrid street circuit', lat: null, long: null },
  { round: 16, name: 'Azerbaijan Grand Prix', circuit: 'Baku City Circuit', circuitId: 'baku', city: 'Baku', country: 'Azerbaijan', start: '2027-09-24', end: '2027-09-26', raceDay: '2027-09-26', sprint: false },
  { round: 17, name: 'Turkish Grand Prix', circuit: 'Istanbul Park', circuitId: 'istanbul', city: 'Istanbul', country: 'Türkiye', start: '2027-10-01', end: '2027-10-03', raceDay: '2027-10-03', sprint: false, note: 'Subject to FIA circuit homologation', lat: '40.9517', long: '29.405' },
  { round: 18, name: 'Singapore Grand Prix', circuit: 'Marina Bay Street Circuit', circuitId: 'marina_bay', city: 'Singapore', country: 'Singapore', start: '2027-10-08', end: '2027-10-10', raceDay: '2027-10-10', sprint: false },
  { round: 19, name: 'United States Grand Prix', circuit: 'Circuit of the Americas', circuitId: 'austin', city: 'Austin', country: 'USA', start: '2027-10-22', end: '2027-10-24', raceDay: '2027-10-24', sprint: false },
  { round: 20, name: 'Mexico City Grand Prix', circuit: 'Autódromo Hermanos Rodríguez', circuitId: 'mexico', city: 'Mexico City', country: 'Mexico', start: '2027-10-29', end: '2027-10-31', raceDay: '2027-10-31', sprint: false },
  { round: 21, name: 'São Paulo Grand Prix', circuit: 'Interlagos Circuit', circuitId: 'interlagos', city: 'São Paulo', country: 'Brazil', start: '2027-11-05', end: '2027-11-07', raceDay: '2027-11-07', sprint: true },
  { round: 22, name: 'Las Vegas Grand Prix', circuit: 'Las Vegas Strip Circuit', circuitId: 'vegas', city: 'Las Vegas', country: 'USA', start: '2027-11-18', end: '2027-11-20', raceDay: '2027-11-20', sprint: false, note: 'Thursday–Saturday weekend; race on Saturday night' },
  { round: 23, name: 'Qatar Grand Prix', circuit: 'Lusail International Circuit', circuitId: 'losail', city: 'Lusail', country: 'Qatar', start: '2027-12-03', end: '2027-12-05', raceDay: '2027-12-05', sprint: true },
  { round: 24, name: 'Abu Dhabi Grand Prix', circuit: 'Yas Marina Circuit', circuitId: 'yas_marina', city: 'Abu Dhabi', country: 'United Arab Emirates', start: '2027-12-10', end: '2027-12-12', raceDay: '2027-12-12', sprint: true }
]

export const TESTING_2027 = {
  name: 'Pre-season testing',
  circuit: 'Bahrain International Circuit',
  city: 'Sakhir',
  country: 'Bahrain',
  start: '2027-02-24',
  end: '2027-02-27'
}

export const F1_2027_SCHEDULE_URL = 'https://www.formula1.com/en/racing/2027'

// Wikipedia article title per CANONICAL circuitId (27 unique venues across
// 2026 + 2027). Jolpica's 2026 schedule uses the real Ergast ids
// (villeneuve, americas, rodriguez, madring); the 2027 list below was written
// with shorter ids (montreal, austin, mexico, madrid) — see CIRCUIT_ID_ALIASES.
export const CIRCUIT_WIKI = {
  albert_park: 'Melbourne Grand Prix Circuit',
  jeddah: 'Jeddah Corniche Circuit',
  suzuka: 'Suzuka International Racing Course',
  bahrain: 'Bahrain International Circuit',
  miami: 'Miami International Autodrome',
  monaco: 'Circuit de Monaco',
  catalunya: 'Circuit de Barcelona-Catalunya',
  villeneuve: 'Circuit Gilles Villeneuve',
  red_bull_ring: 'Red Bull Ring',
  silverstone: 'Silverstone Circuit',
  spa: 'Circuit de Spa-Francorchamps',
  hungaroring: 'Hungaroring',
  zandvoort: 'Circuit Zandvoort',
  monza: 'Monza Circuit',
  baku: 'Baku City Circuit',
  marina_bay: 'Marina Bay Street Circuit',
  americas: 'Circuit of the Americas',
  rodriguez: 'Autódromo Hermanos Rodríguez',
  interlagos: 'Interlagos Circuit',
  vegas: 'Las Vegas Strip Circuit',
  losail: 'Lusail International Circuit',
  yas_marina: 'Yas Marina Circuit',
  shanghai: 'Shanghai International Circuit',
  portimao: 'Algarve International Circuit',
  istanbul: 'Istanbul Park',
  madring: 'Madring',
  sepang: 'Sepang International Circuit'
}

// The 2027 calendar entries use shorter ids for four circuits; map them to
// the canonical Jolpica/Ergast ids used everywhere else.
export const CIRCUIT_ID_ALIASES = {
  montreal: 'villeneuve',
  austin: 'americas',
  mexico: 'rodriguez',
  madrid: 'madring'
}

export function canonicalCircuitId(id) {
  return CIRCUIT_ID_ALIASES[id] || id
}

export function wikiTitleFor(circuitId) {
  return CIRCUIT_WIKI[canonicalCircuitId(circuitId)] || null
}

// Build the venue list ONLY from the live 2026 schedule + the hardcoded 2027
// calendar, deduplicated by canonical circuitId. Never use Jolpica's
// /circuits.json — it returns every circuit in F1 history (Adelaide,
// Aintree, AVUS, …) and is not a calendar.
export function buildCalendarCircuits(schedule2026) {
  const map = new Map()
  const add = (circuitId, circuitName, locality, country, lat, lng) => {
    if (!circuitId || !circuitName) return
    const id = canonicalCircuitId(circuitId)
    if (!map.has(id)) {
      map.set(id, {
        circuitId: id,
        circuitName,
        Location: { locality: locality || '', country: country || '', lat: lat ?? null, long: lng ?? null }
      })
    }
  }
  for (const r of schedule2026 || []) {
    const c = r.Circuit
    if (c) add(c.circuitId, c.circuitName, c.Location?.locality, c.Location?.country, c.Location?.lat, c.Location?.long)
  }
  for (const r of CALENDAR_2027) {
    add(r.circuitId, r.circuit, r.city, r.country, r.lat, r.long)
  }
  return [...map.values()].sort((a, b) => a.circuitName.localeCompare(b.circuitName))
}
