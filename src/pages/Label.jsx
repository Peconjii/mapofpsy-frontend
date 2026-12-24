import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchLabelPage, fetchLabelStats, fetchMyLabels } from '../api/backend.js'
import FollowButton from '../components/FollowButton.jsx'
import GigStats from '../components/GigStats.jsx'
import ClaimPage from '../components/ClaimPage.jsx'
import { useMapExtras } from '../components/useMapExtras.js'
import { useOwnedPage } from '../components/ownedPage.js'
import usePageMeta from '../hooks/usePageMeta.js'
import { artistSlug } from '../map/data/events'
import { appearances, festivalById, genresOfLabel, labels } from '../map/data/types'
import useDiscography from '../hooks/useDiscography.js'
import { albumPath } from '../albumPath.js'
import { discographyOf } from '../map/data/discography'
import ShareButton from '../components/ShareButton.jsx'
import { GenreChip } from '../components/AdminParts'
import { WEEKDAY_DAY as GIG_DAY, DAY_YEAR as PAST_DAY } from '../dates.js'


// The releases of the crew that came out on this label, newest first
function releasesOf(crew, label) {
    const same = (l) => l?.trim().toLowerCase() === label.trim().toLowerCase()
    return crew.flatMap(name => (discographyOf(artistSlug(name))?.albums ?? [])
        .filter(a => same(a.label)).map(a => ({ ...a, artist: name })))
        .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title))
}

// The festivals of the map where artists of the crew played (sets on video): most of the crew first
function festivalsOf(crew) {
    const byFestival = {}
    for (const name of crew) {
        for (const set of appearances[name] ?? []) {
            if (!festivalById[set.festival]) continue
            const f = (byFestival[set.festival] ??= { id: set.festival, name: festivalById[set.festival].name, artists: new Set() })
            f.artists.add(name)
        }
    }
    return Object.values(byFestival).map(f => ({ ...f, artists: [...f.artists] }))
        .sort((a, b) => b.artists.length - a.artists.length || a.name.localeCompare(b.name))
}

// A label of the map as a page: its crew, where the crew plays next (the label's tour) and its numbers
function Label() {
    // The crew's festival sets come from the backend
    useDiscography()
    const { name } = useParams()
    // Labels admins added to the map are looked up once they are loaded
    const extrasReady = useMapExtras()
    const label = labels[name]
    usePageMeta({
        title: `${name} – Psytrance Label`,
        description: `${name}: the label's artists, where they play next and how often.`,
        path: `/labels/${encodeURIComponent(name)}`,
    })
    const [loaded, setLoaded] = useState({ name: null, stats: null, error: null })
    const stats = loaded.name === name ? loaded.stats : null
    // What the label's owner wrote, and the crew with the changes admins approved (the map's until it loads)
    const { page, canEdit } = useOwnedPage(fetchLabelPage, fetchMyLabels, name, own => own.name === name)
    const crew = page?.crew ?? label?.artists ?? []
    // Its constellation on the map, oldest system first, and the festivals the crew played
    const systems = [...genresOfLabel(name)].sort((a, b) => a.year - b.year)
    const crewFestivals = festivalsOf(crew)
    const releases = releasesOf(crew, name)
    const profile = page?.profile
    const error = loaded.name === name ? loaded.error : null

    useEffect(() => {
        if (!label) return
        const controller = new AbortController()
        fetchLabelStats(name, controller.signal)
            .then(found => setLoaded({ name, stats: found, error: null }))
            .catch(() => { if (!controller.signal.aborted) setLoaded({ name, stats: null, error: 'Could not load the numbers.' }) })
        return () => controller.abort()
    }, [name, label])

    if (!label) {
        if (!extrasReady) return <div className="page"><p className="mono text-xs muted">Loading…</p></div>
        return (
            <div className="page">
                <div className="empty"><p><strong>No label called {name} on the map.</strong></p>
                    <p><Link className="link" to="/">Back to the galaxy</Link>
                        {' · '}<Link className="link" to={`/new-page?kind=LABEL&name=${encodeURIComponent(name)}`}>Is it your label? Ask for it →</Link></p></div>
            </div>
        )
    }

    return (
        <div className="page">
            <div className="panel mb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                    <div className="page-head__tag">// Constellation · label</div>
                    <h1 className="page-title">{name}</h1>
                    <p className="mono text-xs muted mt-2 mb-0">
                        {[label.country, label.since && `since ${label.since}`, `${crew.length} artists`].filter(Boolean).join(' · ')}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                    <FollowButton label={name} name={name} />
                    <ShareButton path={`/labels/${encodeURIComponent(name)}`} title={name} text={`${name}: the label's crew and their next gigs on Map of Psy 🛸`} />
                    <Link className="btn btn--ghost" to={`/?label=${encodeURIComponent(name)}`}>On the map →</Link>
                    {canEdit && <Link className="btn btn--ghost" to={`/labels/${encodeURIComponent(name)}/edit`}>✎ Edit page</Link>}
                </div>
            </div>

            {profile && (
                <section className="panel mb-4 flex flex-col sm:flex-row gap-4">
                    {profile.logoUrl && <img className="artist-head__photo" src={profile.logoUrl} alt={name} loading="lazy" referrerPolicy="no-referrer" />}
                    <div className="min-w-0">
                        <h2 className="panel__label">About</h2>
                        {profile.description && <p className="soft whitespace-pre-line m-0 max-w-3xl">{profile.description}</p>}
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 mono text-xs">
                            {[profile.websiteUrl, profile.bandcampUrl, profile.instagramUrl].filter(Boolean).map(link => (
                                <a key={link} className="link" href={link} target="_blank" rel="noopener noreferrer">{link.replace(/^https:\/\//, '')} ↗</a>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            <section className="panel mb-4">
                <h2 className="panel__label">Crew · {crew.length}</h2>
                <div className="flex flex-wrap gap-2">
                    {crew.map(a => (
                        <Link key={a} className="chip no-underline" to={`/artists/${encodeURIComponent(artistSlug(a))}`}>{a}</Link>
                    ))}
                </div>
            </section>

            {releases.length > 0 && (
                <section className="panel mb-4">
                    <h2 className="panel__label">Releases on {name} · {releases.length}</h2>
                    <ul className="album-grid">
                        {releases.map((a, i) => (
                            <li key={`${a.artist}|${a.title}|${i}`}>
                                <Link to={albumPath(artistSlug(a.artist), a.title)} state={{ name: a.artist }}>
                                    {a.cover
                                        ? <img src={a.cover} alt="" loading="lazy" width="250" height="250" />
                                        : <span className="album-grid__blank" aria-hidden="true">{a.title.slice(0, 1)}</span>}
                                    <span className="album-grid__title">{a.title}</span>
                                    <span className="muted mono text-xs">{[a.artist, a.year, a.type].filter(Boolean).join(' · ')}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {(systems.length > 0 || crewFestivals.length > 0) && (
                <section className="panel mb-4 grid sm:grid-cols-2 gap-4">
                    {systems.length > 0 && (
                        <div>
                            <h2 className="panel__label">Sound · the systems of its constellation</h2>
                            <div className="flex flex-wrap gap-2">
                                {systems.map(g => (
                                    <Link key={g.id} to={`/?genre=${g.id}`} className="no-underline"><GenreChip id={g.id} /></Link>
                                ))}
                            </div>
                        </div>
                    )}
                    {crewFestivals.length > 0 && (
                        <div>
                            <h2 className="panel__label">Festivals the crew played</h2>
                            <ul className="rows">
                                {crewFestivals.map(f => (
                                    <li key={f.id}>
                                        <Link to={`/festivals/${encodeURIComponent(f.id)}`} className="rows__item">
                                            <span className="rows__name">{f.name}</span>
                                            <span className="rows__meta">{f.artists.length} of the crew</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            )}

            {error && <p className="notice">{error}</p>}
            {!stats ? (
                !error && <p className="mono text-xs muted">Loading…</p>
            ) : (
                <>
                    <section className="panel mb-4">
                        <h2 className="panel__label">The crew plays next · {stats.upcoming.length}</h2>
                        {stats.upcoming.length === 0 ? (
                            <p className="muted text-sm m-0">No upcoming gigs of the crew right now.</p>
                        ) : (
                            <CrewGigs gigs={stats.upcoming} format={GIG_DAY} missing="Date TBA" />
                        )}
                    </section>
                    {stats.past?.length > 0 && (
                        <section className="panel mb-4">
                            <h2 className="panel__label">The crew played · {stats.past.length}</h2>
                            <CrewGigs gigs={stats.past} format={PAST_DAY} missing="Date unknown" />
                        </section>
                    )}
                    <section className="panel mb-4">
                        <h2 className="panel__label">Numbers</h2>
                        <GigStats stats={stats} extraTiles={[]} />
                        <p className="mono text-xs muted mt-3 mb-0">
                            {stats.crewWithGigs} of {stats.crew} artists of the crew have gigs in the line-ups we read; each event counts once.
                        </p>
                    </section>
                </>
            )}
            {!canEdit && <div className="mt-2"><ClaimPage kind="LABEL" target={name} name={name} /></div>}
        </div>
    )
}

// The crew's gigs as rows: date, event, who of the crew plays, where
function CrewGigs({ gigs, format, missing }) {
    return (
        <ul className="rows">
            {gigs.map(gig => (
                <li key={gig.eventId}>
                    <Link to={`/events/${gig.eventId}`} className="rows__item">
                        <span className="rows__name">
                            <span className="mono text-xs muted artist-gig__day">
                                {gig.dateStart ? format.format(new Date(gig.dateStart + 'T12:00:00')) : missing}
                            </span>
                            {gig.name}
                            <span className="block mono text-xs muted">{gig.artists.join(', ')}</span>
                        </span>
                        <span className="rows__meta">{[gig.town, gig.country].filter(Boolean).join(', ')}</span>
                    </Link>
                </li>
            ))}
        </ul>
    )
}

export default Label
