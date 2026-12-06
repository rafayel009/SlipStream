// Vercel serverless function: /api/news
// Merges the latest F1 headlines from Autosport, Motorsport.com and BBC Sport
// F1 RSS feeds, dedupes sister-site duplicates, newest first.
// Browsers cannot fetch these feeds cross-origin, so this proxy does it
// server-side. No API keys needed. Cached at the edge for 10 minutes.
//
// F1-only: the Motorsport.com "all news" feed used to be merged here and it
// carried IMSA, NASCAR and MotoGP stories onto the F1 page. It is gone.
// Every item must also pass an F1 keyword check on its title + summary, so
// a stray non-F1 story from any feed is dropped instead of shown.

// F1-only feeds. (Motorsport.com's /rss/all/news is deliberately NOT here:
// it covers every series and put IMSA/NASCAR/MotoGP stories on the F1 page.)
const FEEDS = [
  { source: 'Autosport', url: 'https://www.autosport.com/rss/f1/news' },
  { source: 'Motorsport.com', url: 'https://www.motorsport.com/rss/f1/news/' },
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

// Cut an excerpt at a sentence boundary (or a word boundary) instead of
// mid-sentence, so it never ends "...involvi".
export function excerpt(text, max = 220) {
  const s = stripTags(text || '')
  if (s.length <= max) return s
  const cut = s.slice(0, max)
  const sentenceEnd = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '))
  if (sentenceEnd > max * 0.4) return cut.slice(0, sentenceEnd + 1)
  const wordEnd = cut.lastIndexOf(' ')
  return (wordEnd > 0 ? cut.slice(0, wordEnd) : cut) + '…'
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
    const summary = excerpt(desc, 220)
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

// --- F1 filter ---
// An item is F1 if its title or summary mentions F1, a Grand Prix, the FIA,
// a team, or a driver. Short terms (f1, fia) need word boundaries so "FIA"
// does not match inside another word.
const F1_TERMS = [
  'formula 1', 'formula one', 'grand prix', 'grand-prix', 'verstappen',
  'antonelli', 'norris', 'piastri', 'hamilton', 'leclerc', 'russell', 'sainz',
  'alonso', 'ferrari', 'mercedes', 'mclaren', 'red bull', 'aston martin',
  'williams', 'haas', 'alpine', 'sauber', 'audi', 'cadillac', 'racing bulls',
  'hadjar', 'bearman', 'bortoleto', 'lawson', 'tsunoda', 'ocon', 'gasly',
  'albon', 'bottas', 'hirakawa', 'camara', 'lindblad', 'pirelli', 'drs',
  'pole position', 'qualifying', 'podium', 'pit stop', 'sprint race',
  'chequered flag', 'checkered flag', 'newey', 'wolff', 'horner', 'vowles'
]
const F1_WORD_TERMS = ['f1', 'fia']

export function isF1(item) {
  const hay = `${item.title || ''} ${item.summary || ''}`.toLowerCase()
  if (F1_TERMS.some((t) => hay.includes(t))) return true
  return F1_WORD_TERMS.some((t) => new RegExp(`\\b${t}\\b`).test(hay))
}

// --- Dedupe ---
// Sister sites run the same story under different headlines
// ("McLaren explains pace swing…" vs "McLaren 'flattered itself' with
// practice pace…"), so exact-title matching is not enough. Normalise
// aggressively (strip site names, punctuation, case), then treat two items
// as the same story when they share most of the shorter item's significant
// words. Same link is always a duplicate.
const STOPWORDS = new Set([
  'the', 'a', 'an', 'after', 'with', 'for', 'on', 'in', 'of', 'to', 'and',
  'as', 'by', 'at', 'from', 'is', 'are', 'was', 'were', 'has', 'have', 'had',
  'its', 'it', 'he', 'she', 'his', 'her', 'their', 'this', 'that', 'what',
  'why', 'how', 'when', 'not', 'no', 'but', 'or', 'if', 'will', 'would',
  'can', 'could', 'says', 'say', 'said', 'reveals', 'explains', 'admits'
])

function normWords(title) {
  return title
    .toLowerCase()
    .replace(/\s*[-|–—]\s*(autosport|motorsport\.com|bbc sport|formula 1|f1)\s*$/i, '')
    .replace(/^(f1|formula 1|formula one)[:\-|–]\s*/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => w && !STOPWORDS.has(w))
}

function normTitle(t) {
  return normWords(t).join(' ')
}

function sameStory(a, b) {
  if (a === b) return true
  const wa = new Set(normWords(a))
  const wb = new Set(normWords(b))
  if (wa.size === 0 || wb.size === 0) return false
  // A pole/qualifying story and a race-win story about the same driver are
  // different stories even when they share most words ("Hadjar takes maiden
  // F1 pole" vs "Hadjar wins Abu Dhabi Grand Prix").
  const hasPole = (s) => [...s].some((w) => w === 'pole' || w === 'qualifying' || w === 'polesitter')
  const hasWin = (s) => [...s].some((w) => w === 'win' || w === 'wins' || w === 'won' || w === 'victory' || w === 'triumph')
  if ((hasPole(wa) && hasWin(wb)) || (hasWin(wa) && hasPole(wb))) return false
  let shared = 0
  for (const w of wa) if (wb.has(w)) shared++
  return shared / Math.min(wa.size, wb.size) >= 0.6
}

// Dedupe: same normalised title, same story by word overlap, or same link.
// Sister sites also run the same story with different headlines AND an
// identical lead sentence, so a near-identical summary is a duplicate too
// (e.g. "Will Verstappen help Hadjar to his first F1 victory?" vs
// "Will Verstappen help Hadjar to his maiden F1 win?").
function normSummaryWords(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !STOPWORDS.has(w))
}

function sameSummary(a, b) {
  const wa = normSummaryWords(a)
  const wb = normSummaryWords(b)
  if (wa.length < 5 || wb.length < 5) return false
  const sa = new Set(wa)
  const sb = new Set(wb)
  let shared = 0
  for (const w of sa) if (sb.has(w)) shared++
  return shared / Math.min(sa.size, sb.size) >= 0.8
}

export function mergeItems(lists) {
  const flat = lists.flat().filter(isF1)
  flat.sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0))
  const out = []
  for (const item of flat) {
    const linkKey = item.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    if (out.some((o) => o.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') === linkKey)) continue
    if (out.some((o) => sameStory(o.title, item.title) || sameSummary(o.summary, item.summary))) continue
    out.push(item)
  }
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
