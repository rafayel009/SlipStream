import { useEffect, useState } from 'react'
import { relTime } from '../lib/api'
import { SectionTitle, Loading, ErrorBox } from '../components/ui'

export default function News({ tick }) {
  const [news, setNews] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    let alive = true
    setErr(null)
    fetch('/api/news')
      .then((r) => {
        if (!r.ok) throw new Error(`News proxy returned HTTP ${r.status}`)
        return r.json()
      })
      .then((d) => alive && setNews(d))
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [tick])

  if (err)
    return (
      <div>
        <div className="page-head">
          <h1>News</h1>
          <p>Latest Formula 1 headlines.</p>
        </div>
        <ErrorBox error={err} />
        <p className="muted small">
          News comes through the /api/news serverless proxy (Autosport, Motorsport.com, BBC
          Sport RSS feeds). It runs on Vercel; in local development without the proxy, this
          page shows this message.
        </p>
      </div>
    )
  if (!news) return <Loading text="Loading headlines…" />

  const [top, ...rest] = news.items || []

  return (
    <div>
      <div className="page-head">
        <h1>News</h1>
        <p>
          Latest F1 headlines from Autosport, Motorsport.com and BBC Sport.
          {news.updated && (
            <> Updated {relTime(news.updated)}.</>
          )}
        </p>
      </div>

      {top && (
        <div className="top-story">
          <div className="news-meta">
            <span className="source-chip"><span>{top.source}</span></span>
            <span className="news-time">{relTime(top.pubDate)}</span>
          </div>
          <h2>
            <a href={top.link} target="_blank" rel="noreferrer">
              {top.title}
            </a>
          </h2>
          {top.summary && <p style={{ margin: 0, color: '#cfcfe0' }}>{top.summary}</p>}
        </div>
      )}

      <SectionTitle>More headlines</SectionTitle>
      {rest.length === 0 && <p className="muted">No further headlines right now.</p>}
      {rest.map((item) => (
        <div className="news-row" key={item.link}>
          <div>
            <div className="news-meta">
              <span className="source-chip"><span>{item.source}</span></span>
              <span className="news-time">{relTime(item.pubDate)}</span>
            </div>
            <h3>
              <a href={item.link} target="_blank" rel="noreferrer">
                {item.title}
              </a>
            </h3>
            {item.summary && <p>{item.summary}</p>}
          </div>
        </div>
      ))}
      <p className="muted small">
        Headlines only — open a story at its publisher for the full article. Sources:
        Autosport, Motorsport.com, BBC Sport.
      </p>
    </div>
  )
}
