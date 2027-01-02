// Cache + retry layer for every live API call in SlipStream.
//
// - In-memory cache (fast, per session) + localStorage (survives reloads,
//   so a revisit is instant even on a slow connection).
// - TTLs per source: live OpenF1 telemetry ~5 min, standings/results ~1 h,
//   circuit facts/history/layout ~7 days, news ~10 min.
// - Stale entries are served while a background revalidation refreshes them,
//   so a slow or flaky API never leaves a page empty.
// - Failed calls are retried twice with exponential backoff (600ms, ~1.5s).

const MIN = 60 * 1000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const LS_KEY = 'slipstream-cache-v2'
const LS_MAX_ENTRIES = 60
const LS_MAX_ENTRY_BYTES = 400 * 1024 // skip localStorage for huge payloads

export function ttlForKey(key) {
  if (/api\.openf1\.org/.test(key)) return 5 * MIN
  if (/\/api\/news/.test(key)) return 10 * MIN
  if (/api\.jolpi\.ca/.test(key)) return HOUR
  if (/en\.wikipedia\.org/.test(key)) return 7 * DAY
  return 5 * MIN
}

const mem = new Map()
let lsCache = null
let lsLoaded = false

function loadLS() {
  if (lsLoaded) return
  lsLoaded = true
  try {
    lsCache = JSON.parse(localStorage.getItem(LS_KEY)) || {}
  } catch {
    lsCache = {}
  }
}

function saveLS() {
  // Quota: evict oldest entries and retry until it fits. A single
  // evict-half retry is not enough when several large entries remain —
  // the save then fails every time and localStorage stays frozen at an
  // old snapshot, so every reload serves days-old data (seen 2 Jan 2027:
  // News stuck ~4 days behind a fresh /api/news).
  for (;;) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(lsCache))
      return
    } catch {
      const keys = Object.keys(lsCache).sort((a, b) => (lsCache[a]?.t || 0) - (lsCache[b]?.t || 0))
      if (keys.length <= 1) return // private mode / single huge entry; memory cache remains
      for (const k of keys.slice(0, Math.max(1, Math.ceil(keys.length / 4)))) delete lsCache[k]
    }
  }
}

function readEntry(key) {
  return mem.get(key) || (loadLS(), lsCache[key]) || null
}

export function readCacheEntry(key) {
  const e = readEntry(key)
  return e ? { t: e.t, v: e.v } : null
}

export function writeCacheEntry(key, value, t = Date.now()) {
  const entry = { t, v: value }
  mem.set(key, entry)
  try {
    if (JSON.stringify(value).length <= LS_MAX_ENTRY_BYTES) {
      loadLS()
      lsCache[key] = entry
      const keys = Object.keys(lsCache)
      if (keys.length > LS_MAX_ENTRIES) {
        keys
          .sort((a, b) => (lsCache[a]?.t || 0) - (lsCache[b]?.t || 0))
          .slice(0, keys.length - LS_MAX_ENTRIES)
          .forEach((k) => delete lsCache[k])
      }
      saveLS()
    }
  } catch {
    /* persistence is best-effort */
  }
}

export function invalidateCache(key) {
  mem.delete(key)
  loadLS()
  delete lsCache[key]
  saveLS()
}

export function clearAllCache() {
  mem.clear()
  lsCache = {}
  saveLS()
}

// URLs that were served from an expired cache entry during the most recent
// fetch round. useData consumes this right after its fetcher resolves so a
// page can show a "data may be stale" note even when the fetch succeeded
// on stale sub-data.
const staleServed = new Set()
export function consumeStaleServed() {
  const out = [...staleServed]
  staleServed.clear()
  return out
}

const inflight = new Map()

async function fetchWithRetry(url, timeoutMs, retries = 2) {
  let delay = 600
  for (let attempt = 0; ; attempt++) {
    let r
    try {
      r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    } catch (err) {
      if (attempt >= retries) throw err
      await new Promise((res) => setTimeout(res, delay))
      delay = Math.round(delay * 2.5)
      continue
    }
    if (r.ok) return r
    // Rate-limited: honour Retry-After when the server sends one, and
    // back off much longer than for ordinary failures — hammering a
    // 429 only extends the ban.
    if (r.status === 429 && attempt < retries) {
      const retryAfter = Number(r.headers.get('Retry-After'))
      const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 60000) : 4000 * (attempt + 1)
      await new Promise((res) => setTimeout(res, wait + Math.random() * 500))
      continue
    }
    // A 5xx may clear on its own — retry it. Any other 4xx (e.g. 404 for a
    // session that has no data yet) will not turn into a success on retry,
    // so fail fast instead of waiting out the backoffs.
    if (r.status >= 500 && attempt < retries) {
      await new Promise((res) => setTimeout(res, delay))
      delay = Math.round(delay * 2.5)
      continue
    }
    throw new Error(`HTTP ${r.status} for ${url}`)
  }
}

function revalidateInBackground(url, timeoutMs) {
  if (inflight.has(url)) return
  const p = (async () => {
    try {
      const r = await fetchWithRetry(url, timeoutMs)
      writeCacheEntry(url, await r.json())
    } catch {
      // Keep the stale entry; the next navigation or tick retries.
    } finally {
      inflight.delete(url)
    }
  })()
  inflight.set(url, p)
}

// The workhorse: returns { value, stale, updatedAt }.
// - Fresh cache hit: no network at all.
// - Recently expired entry (within 4x TTL): served immediately, refreshed
//   in the background.
// - Long-expired entry: fetched and awaited, so a returning visitor never
//   sees days-old data while a background refresh races their reload;
//   on failure the expired entry is still served instead of throwing.
// - No entry: fetched with retries; on failure with an expired entry still
//   present, that entry is served instead of throwing.
export async function cachedFetchJSON(url, { timeoutMs = 12000, force = false } = {}) {
  const ttl = ttlForKey(url)
  const now = Date.now()
  if (!force) {
    const hit = readEntry(url)
    if (hit) {
      if (now - hit.t < ttl) return { value: hit.v, stale: false, updatedAt: hit.t }
      if (now - hit.t < 4 * ttl) {
        staleServed.add(url)
        revalidateInBackground(url, timeoutMs)
        return { value: hit.v, stale: true, updatedAt: hit.t }
      }
      // Long-expired: fall through to the awaited fetch below.
    }
  }
  try {
    const r = await fetchWithRetry(url, timeoutMs)
    const v = await r.json()
    writeCacheEntry(url, v)
    return { value: v, stale: false, updatedAt: Date.now() }
  } catch (e) {
    const hit = readEntry(url)
    if (hit) {
      staleServed.add(url)
      return { value: hit.v, stale: true, updatedAt: hit.t, error: e }
    }
    throw e
  }
}
