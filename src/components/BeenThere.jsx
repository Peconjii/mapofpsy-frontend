import { Link } from 'react-router-dom'
import { formatDay, WEEKDAY_DAY } from '../dates.js'

// The profile's "I was there": past events the person marked and festival editions they were at, by year
export default function BeenThere({ events, visits }) {
    const rows = [
        ...events.map(e => ({ key: `e${e.eventId}`, year: Number(e.startsOn.slice(0, 4)), date: e.startsOn, name: e.eventName, to: `/events/${e.eventId}` })),
        ...visits.map(v => ({ key: `f${v.festivalId}${v.year}`, year: v.year, date: '', name: v.name, to: `/festivals/${encodeURIComponent(v.festivalId)}` })),
    ]
    const years = [...new Set(rows.map(r => r.year))].sort((a, b) => b - a)
    return (
        <section className="panel">
            <h2 className="panel__label">I was there · {rows.length}</h2>
            {rows.length === 0 ? (
                <p className="muted text-sm m-0">
                    Events you were going to land here once they are over. For older years, open a <Link className="link" to="/festivals">festival</Link> and add the years you were there.
                </p>
            ) : years.map(year => (
                <div key={year} className="mb-3">
                    <h3 className="field-label">{year}</h3>
                    <ul className="rows">
                        {rows.filter(r => r.year === year).sort((a, b) => b.date.localeCompare(a.date)).map(r => (
                            <li key={r.key}>
                                <Link to={r.to} className="rows__item">
                                    <span className="rows__name">{r.name}</span>
                                    <span className="rows__meta">{r.date ? formatDay(r.date, WEEKDAY_DAY) : 'festival'}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </section>
    )
}
