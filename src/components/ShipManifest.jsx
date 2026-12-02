import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchGenresForEvents } from '../api/events.js'
import { data, genreById } from '../map/data/types'
import { artistSlug } from '../map/data/events'

// The event as a ship, like on the galaxy: the organizer is the captain, the artists of the line-up are the crew,
// the people who pressed I'm going are the passengers, and it flies in its genre's colour.
export default function ShipManifest({ event, details, going }) {
    const [genres, setGenres] = useState([])
    const eventId = event.id
    useEffect(() => {
        const controller = new AbortController()
        fetchGenresForEvents([{ id: eventId }], controller.signal).then(found => {
            if (!controller.signal.aborted) setGenres((found[eventId] ?? []).filter(g => genreById[g.genreId]))
        })
        return () => controller.abort()
    }, [eventId])

    const crew = (details?.lineUp ?? []).filter(line => line.artist)
    const main = genres[0] && genreById[genres[0].genreId]
    const color = main ? data.families[main.family].color : 'var(--accent)'
    const shown = crew.slice(0, 8)

    return (
        <section className="ship-manifest panel mt-6" style={{ '--c': color }} aria-label="Ship manifest">
            <svg className="ship-manifest__ship" viewBox="0 0 60 60" aria-hidden="true">
                <polygon points="30,4 54,54 30,42 6,54" />
            </svg>
            <div className="ship-manifest__rows">
                <div className="page-head__tag m-0">// Ship manifest</div>
                <dl>
                    <dt>Captain</dt>
                    <dd>{details?.organizer
                        ? <Link className="link" to={`/organizers/${encodeURIComponent(artistSlug(details.organizer))}`}>{details.organizer}</Link>
                        : <span className="muted">Not known yet</span>}</dd>
                    <dt>Crew</dt>
                    <dd>{crew.length === 0 ? <span className="muted">Line-up not out yet</span> : (
                        <span className="ship-manifest__crew">
                            {shown.map((line, i) => line.artistSlug
                                ? <Link key={i + line.artist} className="badge" to={`/artists/${encodeURIComponent(line.artistSlug)}`}>{line.artist}</Link>
                                : <span key={i + line.artist} className="badge">{line.artist}</span>)}
                            {crew.length > shown.length && <span className="muted text-sm">+{crew.length - shown.length} more</span>}
                        </span>
                    )}</dd>
                    <dt>Course</dt>
                    <dd>{main
                        ? <Link className="link" to={`/?genre=${main.id}`}>✦ {genres.map(g => genreById[g.genreId].name).join(' · ')}</Link>
                        : <span className="muted">In harbour: genre not known yet</span>}</dd>
                    {/* Without a count (still loading, or it couldn't be read) the row stays away */}
                    {going && <>
                        <dt>Passengers</dt>
                        <dd>{going.count > 0 ? `${going.count} going` : <span className="muted">Be the first: press I'm going</span>}</dd>
                    </>}
                </dl>
            </div>
        </section>
    )
}
