import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { fetchFestivalVisits, setFestivalVisit } from '../api/backend.js'
import { useAuth } from '../context/AuthContext'
import { errorOf } from './formErrors.js'

const FIRST_YEAR = 1990

// "I was there" on a festival's page: the years the person was at it, also the ones no event list has. Everyone sees
// how many people were there each year; who they are stays with them.
export default function WasThere({ id, since }) {
    const { user } = useAuth()
    const location = useLocation()
    const [loaded, setLoaded] = useState({ id: null, status: null })
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const status = loaded.id === id ? loaded.status : null

    useEffect(() => {
        const controller = new AbortController()
        fetchFestivalVisits(id, controller.signal).then(found => setLoaded({ id, status: found })).catch(() => {})
        return () => controller.abort()
    }, [id, user?.id])

    if (!status) return null

    const mark = async (year, there) => {
        setSaving(true)
        setError('')
        try {
            setLoaded({ id, status: await setFestivalVisit(id, year, there) })
        } catch (err) {
            setError(errorOf(err))
        } finally {
            setSaving(false)
        }
    }
    const now = new Date().getFullYear()
    const years = Array.from({ length: now - (since ?? FIRST_YEAR) + 1 }, (_, i) => now - i).filter(y => !status.mine.includes(y))

    return (
        <section className="panel mb-4">
            <h2 className="panel__label">I was there{status.mine.length > 0 ? ` · ${status.mine.length}×` : ''}</h2>
            {!user ? (
                <p className="text-sm muted m-0">
                    <Link className="link" to="/login" state={{ from: location.pathname }}>Log in</Link> to keep the years you were here.
                </p>
            ) : (
                <div className="flex flex-wrap items-center gap-2">
                    {status.mine.map(y => (
                        <button key={y} type="button" className="chip is-on" disabled={saving} title="Click to undo" aria-label={`I was there in ${y}, undo`}
                            onClick={() => mark(y, false)}>✓ {y}</button>
                    ))}
                    {years.length > 0 && (
                        <select className="field" style={{ width: 'auto' }} value="" disabled={saving} aria-label="Add a year you were here"
                            onChange={(e) => e.target.value && mark(Number(e.target.value), true)}>
                            <option value="">+ Add a year…</option>
                            {years.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    )}
                </div>
            )}
            {status.years.length > 0 && (
                <p className="mono text-xs muted mt-3 mb-0">{status.years.map(y => `${y.year}: ${y.people} ${y.people === 1 ? 'person' : 'people'}`).join(' · ')}</p>
            )}
            {error && <p className="notice mt-2 mb-0">{error}</p>}
        </section>
    )
}
