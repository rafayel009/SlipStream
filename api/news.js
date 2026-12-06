// Vercel serverless function: /api/news
// Merges the latest F1 headlines from Autosport, Motorsport.com and BBC Sport
// RSS feeds, dedupes sister-site duplicates, newest first.
// Browsers cannot fetch these feeds cross-origin, so this proxy does it
// server-side. No API keys needed. Cached at the edge for 10 minutes.

const FEEDS = [
  { source: 'Autosport', url: 'https://www.autosport.com/rss/f1/news' },
  { source: 'Motorsport.com', url: 'https://www.motorsport.com/rss/f1/news/' },
  { source: 'Motorsport.com', url: 'https://www.motorsport.com/rss/all/news' },
  { source: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/formula1/rss.xml' }
]

function decodeEntities(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim()
}

function stripTags(s) {
  return decodeEntities(s.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

function tagText(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'))
  return m ? decodeEntities(m[1]) : ''
}

// Parse one RSS 2.0 document into items. Exported for local smoke tests.
export function parseRss(xml, source) {
  const items = []
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || []
  for (const b of blocks) {
    const title = tagText(b, 'title')
    const link = tagText(b, 'link')
    const pub = tagText(b, 'pubDate')
    const desc = tagText(b, 'description')
    if (!title || !link) continue
    const summary = stripTags(desc).slice(0, 220)
    const date = pub ? new Date(pub) : new Date(0)
    items.push({
      title,
      link,
      source,
      pubDate: isNaN(date.getTime()) ? null : date.toISOString(),
      summary
    })
  }
  return items
}

function normTitle(t) {
  return t
    .toLowerCase()
    .replace(/^(f1|formula 1)[:\-|–]\s*/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Dedupe: same normalised title (sister sites run the same story), or same link.
export function mergeItems(lists) {
  const seen = new Set()
  const out = []
  for (const item of lists.flat()) {
    const key = normTitle(item.title)
    const linkKey = item.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    if (!key || seen.has('t:' + key) || seen.has('l:' + linkKey)) continue
    seen.add('t:' + key)
    seen.add('l:' + linkKey)
    out.push(item)
  }
  out.sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0))
  return out.slice(0, 40)
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=600')
  res.setHeader('Content-Type', 'application/json')
  try {
    const results = await Promise.allSettled(
      FEEDS.map(async (f) => {
        const r = await fetch(f.url, {
          headers: { 'User-Agent': 'SlipStream/1.0 (F1 news aggregator)' },
          signal: AbortSignal.timeout(15000)
        })
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const xml = await r.text()
        return parseRss(xml, f.source)
      })
    )
    const lists = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value)
    const items = mergeItems(lists)
    res.status(200).json({ updated: new Date().toISOString(), count: items.length, items })
  } catch (e) {
    res.status(502).json({ updated: new Date().toISOString(), count: 0, items: [], error: String(e && e.message ? e.message : e) })
  }
}
