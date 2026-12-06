import { useEffect, useState } from 'react'
import { jolpica, dhakaTime } from '../lib/api'
import { SectionTitle, Loading, ErrorBox } from '../components/ui'

export function Standings({ tick }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([jolpica.driverStandings(2026), jolpica.constructorStandings(2026)])
      .then(([drivers, constructors]) => alive && setData({ drivers, constructors }))
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [tick])

  if (err) return <ErrorBox error={err} />
  if (!data) return <Loading text="Loading standings…" />

  return (
    <div>
      <div className="page-head">
        <h1>Standings</h1>
        <p>2026 FIA Formula One World Championship — after the Abu Dhabi finale.</p>
      </div>

      <SectionTitle>Drivers’ championship</SectionTitle>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Driver</th>
              <th>Team</th>
              <th>Points</th>
              <th>Wins</th>
            </tr>
          </thead>
          <tbody>
            {data.drivers.map((d) => (
              <tr key={d.Driver.driverId} className={d.position === '1' ? 'fastest-lap' : ''}>
                <td className="num">{d.position}</td>
                <td>
                  {d.Driver.givenName} {d.Driver.familyName}
                </td>
                <td>{d.Constructors.map((c) => c.name).join(', ')}</td>
                <td className="num">{d.points}</td>
                <td className="num">{d.wins}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SectionTitle>Constructors’ championship</SectionTitle>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Team</th>
              <th>Points</th>
              <th>Wins</th>
            </tr>
          </thead>
          <tbody>
            {data.constructors.map((c) => (
              <tr key={c.Constructor.constructorId} className={c.position === '1' ? 'fastest-lap' : ''}>
                <td className="num">{c.position}</td>
                <td>{c.Constructor.name}</td>
                <td className="num">{c.points}</td>
                <td className="num">{c.wins}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function RaceResult({ tick }) {
  const [race, setRace] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    let alive = true
    jolpica
      .lastResults(2026)
      .then((r) => alive && setRace(r))
      .catch((e) => alive && setErr(e))
    return () => {
      alive = false
    }
  }, [tick])

  if (err) return <ErrorBox error={err} />
  if (!race) return <Loading text="Loading race result…" />

  const fastest = race.Results.find((r) => r.FastestLap)

  return (
    <div>
      <div className="page-head">
        <h1>Race result</h1>
        <p>
          {race.raceName} · {race.Circuit.circuitName} ·{' '}
          {dhakaTime(`${race.date}T${race.time || '00:00:00Z'}`, { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Driver</th>
              <th>Team</th>
              <th>Time / Status</th>
              <th>Points</th>
            </tr>
          </thead>
          <tbody>
            {race.Results.map((r) => (
              <tr key={r.Driver.driverId} className={r.position === '1' ? 'fastest-lap' : ''}>
                <td className="num">{r.position}</td>
                <td>
                  {r.Driver.givenName} {r.Driver.familyName}
                </td>
                <td>{r.Constructor.name}</td>
                <td className="num">{r.Time?.time || r.status}</td>
                <td className="num">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {fastest && (
        <div className="note">
          Fastest lap: <b>{fastest.Driver.givenName} {fastest.Driver.familyName}</b> —{' '}
          {fastest.FastestLap.Time.time} on lap {fastest.FastestLap.lap} (average speed{' '}
          {fastest.FastestLap.AverageSpeed?.speed || '—'} {fastest.FastestLap.AverageSpeed?.units || 'kph'}).
        </div>
      )}
    </div>
  )
}
