import { useEffect, useState } from 'react'
import { clearGigArea, fetchGigArea, saveGigArea } from '../api/backend.js'
import { searchPlaces } from '../api/places.js'
import { errorOf } from './formErrors.js'

const RADII = [50, 100, 200, 300, 500, 1000]

// "Gigs near you" on the profile: the new-gig emails only for gigs within some km of a town the person picks
export default function GigArea() {
    const [area, setArea] = useState(undefined) // undefined: loading, null: anywhere
    const [town, setTown] = useState('')
    const [places, setPlaces] = useState(null)
    const [radius, setRadius] = useState(300)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const controller = new AbortController()
        fetchGigArea(controller.signal).then(found => {
            setArea(found)
            if (found) setRadius(found.radiusKm)
        }).catch(err => !controller.signal.aborted && setError(errorOf(err)))
        return () => controller.abort()
    }, [])

    const run = async (action) => {
        setBusy(true)
        setError('')
        try {
            await action()
        } catch (err) {
            setError(errorOf(err))
        } finally {
            setBusy(false)
        }
    }
    const find = (e) => {
        e.preventDefault()
        if (town.trim().length > 1) run(async () => setPlaces(await searchPlaces(town.trim())))
    }
    const save = (next) => run(async () => {
        setArea(await saveGigArea(next))
        setPlaces(null)
        setTown('')
    })
    const changeRadius = (km) => {
        setRadius(km)
        if (area) save({ ...area, radiusKm: km })
    }

    return (
        <section className="panel grid gap-3">
            <div>
                <h2 className="panel__label">Gigs near you</h2>
                <p className="muted text-sm m-0 max-w-md">
                    {area === undefined ? 'Loading…' : area
                        ? <>We email you new gigs of artists you follow only within <strong>{area.radiusKm} km</strong> of <strong>{area.place}</strong>.</>
                        : 'We email you new gigs of artists you follow anywhere in the world. Pick a town to get only the near ones.'}
                </p>
            </div>
            <form className="flex flex-wrap gap-2" onSubmit={find}>
                <input className="field w-auto flex-1 min-w-0" value={town} maxLength={80} placeholder={area ? 'Another town…' : 'Your town…'} aria-label="Town"
                    onChange={(e) => setTown(e.target.value)} />
                <select className="field" style={{ width: 'auto' }} value={radius} disabled={busy} aria-label="How far" onChange={(e) => changeRadius(Number(e.target.value))}>
                    {RADII.map(km => <option key={km} value={km}>{km} km</option>)}
                </select>
                <button type="submit" className="btn" disabled={busy || town.trim().length < 2}>Find</button>
                {area && <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => run(async () => { await clearGigArea(); setArea(null) })}>Anywhere again</button>}
            </form>
            {places && (places.length === 0 ? <p className="muted text-sm m-0">No town found. Try another spelling.</p> : (
                <div className="flex flex-wrap gap-2">
                    {places.map(p => (
                        <button key={`${p.lat},${p.lon}`} type="button" className="chip" disabled={busy}
                            onClick={() => save({ place: [p.name, p.country].filter(Boolean).join(', '), lat: p.lat, lon: p.lon, radiusKm: radius })}>
                            {[p.name, p.region, p.country].filter(Boolean).join(', ')}</button>
                    ))}
                </div>
            ))}
            {error && <p className="notice m-0">{error}</p>}
        </section>
    )
}
