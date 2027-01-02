// useData — one hook for every page's live-data loading.
//
// Behaviour:
// - Serves fresh cache instantly (no spinner, no network) when the entry is
//   within its TTL, so navigating back or switching tabs is instant.
// - Serves stale cache while revalidating in the background, and marks the
//   result stale so the page can show a "data may be stale" note.
// - On failure WITH cached data: keeps the data, marks it stale, and exposes
//   the error so the page can show a Retry button next to the note.
// - On failure WITHOUT any cached data: error state with a Retry button —
//   never a bare error screen without a way back.
// - retry() invalidates the entry and refetches.
//
// key: stable cache key for the combined result (e.g. 'race',
//   `circuit:${circuitId}`). deps: values that trigger a revalidation
//   (usually [tick] and any session/round id). enabled: false while a
//   prerequisite (e.g. the session) is still loading.
import { useCallback, useEffect, useRef, useState } from 'react'
import { consumeStaleServed, invalidateCache, readCacheEntry, writeCacheEntry } from './cache'

const MIN = 60 * 1000

function initialState(key, ttlMs) {
  const hit = readCacheEntry(key)
  if (!hit) return { data: null, loading: true, error: null, stale: false, updatedAt: null }
  const stale = Date.now() - hit.t > ttlMs
  return { data: hit.v, loading: false, error: null, stale, updatedAt: hit.t }
}

export function useData(key, fetcher, { deps = [], ttlMs = 5 * MIN, enabled = true } = {}) {
  const [state, setState] = useState(() => initialState(key, ttlMs))
  const [nonce, setNonce] = useState(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    if (!enabled) return
    let alive = true
    const hit = readCacheEntry(key)
    if (hit && Date.now() - hit.t < ttlMs) {
      setState({ data: hit.v, loading: false, error: null, stale: false, updatedAt: hit.t })
      return
    }
    if (hit) {
      setState({ data: hit.v, loading: false, error: null, stale: true, updatedAt: hit.t })
    } else {
      setState({ data: null, loading: true, error: null, stale: false, updatedAt: null })
    }
    ;(async () => {
      try {
        const value = await fetcherRef.current()
        if (!alive) return
        const servedStale = consumeStaleServed().length > 0
        // Never re-stamp a stale-served result as fresh: that made the
        // next reload treat days-old data as current and skip refetching
        // (News stuck ~4 days behind, 2 Jan 2027). Keep the old
        // timestamp so the next tick/reload revalidates again.
        const stamp = servedStale ? hit?.t ?? Date.now() - ttlMs - 1 : Date.now()
        writeCacheEntry(key, value, stamp)
        setState({
          data: value,
          loading: false,
          error: null,
          stale: servedStale,
          updatedAt: stamp
        })
      } catch (e) {
        if (!alive) return
        const h2 = readCacheEntry(key)
        if (h2) {
          setState({ data: h2.v, loading: false, error: e, stale: true, updatedAt: h2.t })
        } else {
          setState({ data: null, loading: false, error: e, stale: false, updatedAt: null })
        }
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, ttlMs, nonce, ...deps])

  const retry = useCallback(() => {
    invalidateCache(key)
    setNonce((n) => n + 1)
  }, [key])

  return { ...state, retry }
}
