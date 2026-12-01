import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchEventById, fetchEventDetails, fetchGenresForEvents } from '../api/events.js'
import { data, genreById } from '../map/data/types'
import { yearImage } from './yearImage.js'

// "Your year in psy" on the profile: the events this account pressed I'm going on this year, as a few numbers
// (events, countries, km between them), the sounds and the artists it saw the most, and a story picture to share.
const MAX_EVENTS = 40

function km(a, b) {
    const rad = Math.PI / 180
    const dLat = (b.lat - a.lat) * rad
    const dLon = (b.lon - a.lon) * rad
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
    return 6371 * 2 * Math.asin(Math.sqrt(h))
}

const top = (counts, n) => [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)

export default function YearInPsy({ going }) {
    const year = new Date().getFullYear()
    const mine = going.filter(item => item.startsOn?.startsWith(String(year))).slice(0, MAX_EVENTS)
    const key = mine.map(item => item.eventId).join(',')
    const [stats, setStats] = useState(null)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        if (!key) return
        let cancelled = false
        const ids = key.split(',').map(Number)
        Promise.all([
            Promise.all(ids.map(id => fetchEventById(id))),
            Promise.all(ids.map(id => fetchEventDetails(id).catch(() => null))),
            fetchGenresForEvents(ids.map(id => ({ id }))),
        ]).then(([events, details, genres]) => {
            if (cancelled) return
            const found = events.map((e, i) => e && { ...e, lineUp: details[i]?.lineUp ?? [] }).filter(Boolean)
                .sort((a, b) => (a.dateStart ?? '').localeCompare(b.dateStart ?? ''))
            const placed = found.filter(e => e.lat != null && e.lon != null)
            let distance = 0
            for (let i = 1; i < placed.length; i++) distance += km(placed[i - 1], placed[i])
            const genreCount = new Map()
            found.forEach(e => (genres[e.id] ?? []).forEach(g => {
                if (genreById[g.genreId]) genreCount.set(g.genreId, (genreCount.get(g.genreId) ?? 0) + 1)
            }))
            const artistCount = new Map()
            found.forEach(e => new Set(e.lineUp.filter(l => l.artist).map(l => l.artist))
                .forEach(a => artistCount.set(a, (artistCount.get(a) ?? 0) + 1)))
            setStats({
                year,
                events: found.length,
                countries: new Set(found.map(e => e.nameCountry).filter(Boolean)).size,
                km: Math.round(distance),
                genres: top(genreCount, 3).map(([id]) => ({ id, name: genreById[id].name, color: data.families[genreById[id].family].color })),
                // An artist counts once they were on two of your line-ups; with one event, simply its first names
                artists: top(artistCount, 3).filter(([, n]) => n > 1 || found.length === 1).map(([name]) => ({ name })),
            })
        })
        return () => { cancelled = true }
    }, [key, year])

    const share = async () => {
        setBusy(true)
        try {
            const blob = await yearImage(stats)
            const fileName = `my-${year}-in-psy.png`
            const file = new File([blob], fileName, { type: 'image/png' })
            if (navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file], title: `My ${year} in psy` }).catch(() => {})
            } else {
                const link = document.createElement('a')
                link.href = URL.createObjectURL(blob)
                link.download = fileName
                link.click()
                setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
            }
        } finally {
            setBusy(false)
        }
    }

    if (!mine.length) {
        return (
            <section className="panel year-psy">
                <h2 className="panel__label">Your {year} in psy</h2>
                <p className="muted text-sm m-0">Press I'm going on the events you go to, and your year shows up here. <Link className="link" to="/events">Events →</Link></p>
            </section>
        )
    }
    return (
        <section className="panel year-psy">
            <h2 className="panel__label">Your {year} in psy</h2>
            {!stats ? <p className="mono text-xs muted m-0">Counting your year…</p> : (
                <>
                    <div className="year-psy__numbers">
                        <div><b>{stats.events}</b><span>{stats.events === 1 ? 'event' : 'events'}</span></div>
                        <div><b>{stats.countries}</b><span>{stats.countries === 1 ? 'country' : 'countries'}</span></div>
                        <div><b>{stats.km.toLocaleString('en')}</b><span>km between them</span></div>
                    </div>
                    {stats.genres.length > 0 && (
                        <p className="year-psy__line"><span className="field-label">Top sounds</span>
                            {stats.genres.map(g => <Link key={g.id} to={`/?genre=${g.id}`} style={{ color: g.color }}>{g.name}</Link>)}
                        </p>
                    )}
                    {stats.artists.length > 0 && (
                        <p className="year-psy__line"><span className="field-label">Seen the most</span>
                            {stats.artists.map(a => <span key={a.name}>{a.name}</span>)}
                        </p>
                    )}
                    <button type="button" className="btn" onClick={share} disabled={busy}>{busy ? '…' : '📷 Share my year'}</button>
                </>
            )}
        </section>
    )
}
