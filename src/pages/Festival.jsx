import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
    fetchFestivalPage, fetchFestivalStats, fetchMyFestivals, fetchPageTrust, setFestivalEdition, setOwnFestivalEdition,
} from '../api/backend.js'
import { useAuth } from '../context/AuthContext'
import { GenreChip } from '../components/AdminParts'
import ClaimPage from '../components/ClaimPage.jsx'
import WasThere from '../components/WasThere.jsx'
import { useMapExtras } from '../components/useMapExtras.js'
import StatView, { StatViewToggle } from '../components/StatView.jsx'
import { useOwnedPage } from '../components/ownedPage.js'
import { useStatsView } from '../components/statsView.js'
import usePageMeta from '../hooks/usePageMeta.js'
import { artistSlug } from '../map/data/events'
import { appearances, artistsAtFestival, data, festivalById, genreById } from '../map/data/types'
import { usePlayer } from '../player/PlayerContext'
import useDiscography from '../hooks/useDiscography.js'
import ShareButton from '../components/ShareButton.jsx'
import { DAY_YEAR as DAY } from '../dates.js'


// The core of a festival's name, to find its editions among the events: "Hadra Trance Festival" -> "hadra",
// "MoDem (Momento Demento)" -> "modem", "Universo Paralello" stays as it is
function festivalMatch(name) {
    return name.replace(/\(.*?\)/g, '').replace(/\b(trance festival|festival|open air)\b/gi, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

// A festival station of the map as a page: what the map knows (sound, sets on video) and what the site counted:
// its editions in the event lists, their line-ups, genres, "I'm going" and saves, and years artists wrote themselves
function Festival() {
    // The sets come from the backend, where the festival and its artists edit them
    useDiscography()
    const { id } = useParams()
    // Festivals admins added to the map are looked up once they are loaded
    const extrasReady = useMapExtras()
    const festival = festivalById[id]
    const player = usePlayer()
    usePageMeta({
        title: festival ? `${festival.name} – Psytrance Festival` : 'Festival',
        description: festival ? `${festival.name}: its sound, sets and editions on Map of Psy.` : undefined,
        path: `/festivals/${id}`,
    })
    const match = festival ? festivalMatch(festival.name) : ''
    // Shown to people: the festival's own words when the map file sets them (the backend goes by those too)
    const matchText = (festival?.match ?? [match]).map(m => `“${m}”`).join(' or ')
    const [view, toggleView] = useStatsView()
    const [loaded, setLoaded] = useState({ match: null, stats: null })
    const stats = loaded.match === match ? loaded.stats : null
    // What the festival's owner wrote: their words, links and the organizer who runs it
    const { page, canEdit } = useOwnedPage(fetchFestivalPage, fetchMyFestivals, id, own => own.id === id)
    const profile = page?.profile
    // Editors, admins and the festival's trusted owner set the editions the name doesn't show; bumped to load them again
    const { user } = useAuth()
    const [trustedOwner, setTrustedOwner] = useState(false)
    const canSetEditions = Boolean(user?.editor || trustedOwner)
    const [version, setVersion] = useState(0)
    const [linkText, setLinkText] = useState('')
    const [editionError, setEditionError] = useState('')

    useEffect(() => {
        window.scrollTo(0, 0)
    }, [id])

    useEffect(() => {
        if (match.length < 3) return
        const controller = new AbortController()
        fetchFestivalStats(match, id, controller.signal)
            .then(found => setLoaded({ match, stats: found }))
            .catch(() => { if (!controller.signal.aborted) setLoaded({ match, stats: { editions: [], byGenre: [], topArtists: [], reportedByYear: [] } }) })
        return () => controller.abort()
    }, [match, id, version])

    useEffect(() => {
        if (!canEdit || user?.editor) return
        const controller = new AbortController()
        fetchPageTrust('FESTIVAL', id, controller.signal).then(t => setTrustedOwner(t.trusted)).catch(() => {})
        return () => controller.abort()
    }, [canEdit, user, id])

    // edition: true (it is one), false (it isn't), null (go by the name again)
    const setEdition = async (eventId, edition) => {
        setEditionError('')
        try {
            await (user?.editor ? setFestivalEdition(eventId, id, edition) : setOwnFestivalEdition(id, eventId, edition))
            setVersion(v => v + 1)
            return true
        } catch (err) {
            setEditionError(err.response?.data?.message || 'Could not save. Try again.')
            return false
        }
    }
    const linkEdition = async (e) => {
        e.preventDefault()
        // An event's link (…/events/118537) or just its number
        const eventId = linkText.match(/(\d{4,})\D*$/)?.[1]
        if (!eventId) return setEditionError('Paste the event’s link or its number.')
        if (await setEdition(eventId, true)) setLinkText('')
    }

    if (!festival) {
        if (!extrasReady) return <div className="page"><p className="mono text-xs muted">Loading…</p></div>
        return (
            <div className="page"><div className="empty"><p><strong>No festival called {id} on the map.</strong></p>
                <p><Link className="link" to="/new-page?kind=FESTIVAL">Is it your festival? Ask for it →</Link></p></div></div>
        )
    }

    const sets = artistsAtFestival(id).flatMap(name => appearances[name].filter(x => x.festival === id).map(x => ({ name, ...x })))
    const genres = (stats?.byGenre ?? []).filter(g => genreById[g.key]).map(g => {
        const genre = genreById[g.key]
        return { key: g.key, label: genre.name, value: g.count, color: data.families[genre.family].color }
    })

    return (
        <div className="page">
            <div className="panel mb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0 flex items-start gap-4">
                    {profile?.logoUrl && <img className="artist-head__photo" src={profile.logoUrl} alt={festival.name} referrerPolicy="no-referrer" />}
                    <div className="min-w-0">
                        <div className="page-head__tag">// Station · festival</div>
                        <h1 className="page-title">{festival.name}</h1>
                        <p className="mono text-xs muted mt-2 mb-0">{[festival.country, festival.since && `since ${festival.since}`].filter(Boolean).join(' · ')}</p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                    <Link className="btn btn--ghost" to={`/?festival=${encodeURIComponent(id)}`}>On the map →</Link>
                    <ShareButton path={`/festivals/${encodeURIComponent(id)}`} title={festival.name} text={`${festival.name} on Map of Psy 🛸`} />
                    {canEdit && <Link className="btn btn--ghost" to={`/festivals/${encodeURIComponent(id)}/edit`}>✎ Edit page</Link>}
                </div>
            </div>

            <section className="panel mb-4">
                <h2 className="panel__label">About</h2>
                <p className="soft m-0 max-w-3xl">{festival.description}</p>
                {profile?.description && (
                    <>
                        <h3 className="field-label mt-4">From the festival</h3>
                        <p className="soft whitespace-pre-line m-0 max-w-3xl">{profile.description}</p>
                    </>
                )}
                <div className="flex flex-wrap gap-2 mt-3">{festival.genres.map(g => <GenreChip key={g} id={g} />)}</div>
                {(page?.organizer || profile?.websiteUrl || festival.website || festival.channels?.length || profile?.ticketUrl || profile?.instagramUrl || profile?.galleryUrl) && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 mono text-xs">
                        {page?.organizer && (
                            <Link className="link" to={`/organizers/${encodeURIComponent(page.organizer.slug)}`}>Organized by {page.organizer.name} →</Link>
                        )}
                        {[['Tickets', profile?.ticketUrl], ['Website', profile?.websiteUrl || festival.website], ['Instagram', profile?.instagramUrl], ['Gallery', profile?.galleryUrl],
                            ...(festival.channels ?? []).map((c, i) => [i ? `YouTube ${i + 1}` : 'YouTube', c])]
                            .filter(([, link]) => link).map(([label, link]) => (
                                <a key={label} className="link" href={link} target="_blank" rel="noopener noreferrer">{label} ↗</a>
                            ))}
                    </div>
                )}
            </section>

            {/* An aftermovie per edition, from the festival's own channel (festival-sources.py), played in the site's player */}
            {festival.aftermovies?.length > 0 && (
                <section className="panel mb-4">
                    <h2 className="panel__label">Aftermovies · {festival.aftermovies.length}</h2>
                    <ul className="list-none p-0 m-0 flex flex-wrap gap-2">
                        {[...festival.aftermovies].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)).map(a => (
                            <li key={a.video}>
                                <button type="button" className="chip" onClick={() => player.play({ artist: festival.name, title: `Aftermovie${a.year ? ` ${a.year}` : ''}`, youtube: a.video })}>
                                    ▶ {a.year ?? 'Aftermovie'}
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <WasThere id={id} since={festival.since} />

            {!stats ? (
                <p className="mono text-xs muted">Loading…</p>
            ) : (
                <>
                    <section className="panel mb-4">
                        <h2 className="panel__label">Editions in the event lists · {stats.editions.length}</h2>
                        {stats.editions.length === 0 ? (
                            <p className="muted text-sm m-0">No event named {matchText} in the lists we read yet.</p>
                        ) : (
                            <ul className="rows">
                                {stats.editions.map(e => (
                                    <li key={e.eventId} className={canSetEditions ? 'flex items-center gap-2' : undefined}>
                                        <Link to={`/events/${e.eventId}`} className="rows__item flex-1 min-w-0">
                                            <span className="rows__name">
                                                {e.name}
                                                <span className="block mono text-xs muted">
                                                    {e.dateStart ? DAY.format(new Date(e.dateStart + 'T12:00:00')) : 'Date TBA'}
                                                    {' · '}{[e.town, e.country].filter(Boolean).join(', ')}{e.upcoming ? ' · coming up' : ''}
                                                    {canSetEditions && e.linked ? ' · set by hand' : ''}
                                                </span>
                                            </span>
                                            <span className="rows__meta">{e.artists} artists · {e.going} going · {e.saved} saved</span>
                                        </Link>
                                        {canSetEditions && (
                                            <button type="button" className="btn btn--ghost shrink-0"
                                                title={e.linked ? 'Go by the name again' : 'Its name matches, but it is another event'}
                                                onClick={() => setEdition(e.eventId, e.linked ? null : false)}>
                                                {e.linked ? 'Unlink' : '✕ Not an edition'}
                                            </button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {canSetEditions && (
                            <form className="flex flex-wrap items-center gap-2 mt-3" onSubmit={linkEdition}>
                                <input className="field flex-1 min-w-48" aria-label="Event link or number" value={linkText}
                                    placeholder="An edition named differently: paste the event’s link"
                                    onChange={(ev) => setLinkText(ev.target.value)} />
                                <button type="submit" className="btn">+ Link edition</button>
                            </form>
                        )}
                        {editionError && <p className="notice mt-2 mb-0">{editionError}</p>}
                    </section>
                    {(genres.length > 0 || stats.topArtists.length > 0 || stats.reportedByYear.length > 0) && (
                        <section className="panel mb-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <h2 className="panel__label m-0">Numbers</h2>
                                <StatViewToggle view={view} onToggle={toggleView} />
                            </div>
                            <div className="grid md:grid-cols-2 gap-6">
                                {genres.length > 0 && (
                                    <div><h3 className="field-label">Sound of the editions</h3><StatView view={view} unit="editions" rows={genres} /></div>
                                )}
                                {stats.topArtists.length > 0 && (
                                    <div>
                                        <h3 className="field-label">Who plays most often</h3>
                                        <StatView view={view} unit="editions" rows={stats.topArtists.map(a => ({ key: a.key, label: a.key, value: a.count }))} />
                                    </div>
                                )}
                                {stats.reportedByYear.length > 0 && (
                                    <div>
                                        <h3 className="field-label">Artists who list it on their profile, by year</h3>
                                        <StatView view={view} unit="artists" rows={stats.reportedByYear.map(y => ({ key: y.key, label: y.key, value: y.count }))} />
                                    </div>
                                )}
                            </div>
                            <p className="mono text-xs muted mt-3 mb-0">Editions are the events whose name has {matchText} in it, and the ones an editor set by hand.</p>
                        </section>
                    )}
                    {stats.reportedBy?.length > 0 && (
                        <section className="panel mb-4">
                            <h2 className="panel__label">Played here, on their own profile · {stats.reportedBy.length}</h2>
                            <div className="flex flex-wrap gap-2">
                                {stats.reportedBy.map(a => (
                                    <Link key={a.slug} className="chip no-underline" to={`/artists/${encodeURIComponent(a.slug)}`}>
                                        {a.name}{a.year ? <span className="muted"> · {a.year}</span> : null}
                                    </Link>
                                ))}
                            </div>
                        </section>
                    )}
                </>
            )}
            {sets.length > 0 && (
                <section className="panel mb-4">
                    <h2 className="panel__label">Sets played here · {sets.length}</h2>
                    <ul className="list-none p-0 m-0">
                        {sets.map(s => (
                            <li key={`${s.name}|${s.year ?? ''}|${s.video ?? s.url ?? ''}`} className="grid gap-1 py-2 text-left border-b border-dashed border-[var(--line)] min-w-0">
                                <Link className="link font-medium" to={`/artists/${encodeURIComponent(artistSlug(s.name))}`}>{s.name}</Link>
                                {s.video || s.url ? (
                                    <a className="mono text-xs muted truncate block" href={s.video ? `https://www.youtube.com/watch?v=${s.video}` : s.url}
                                        target="_blank" rel="noopener noreferrer" title={s.title}>
                                        {s.title} ↗
                                    </a>
                                ) : <span className="mono text-xs muted">{s.title}</span>}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {!canEdit && <div className="mt-2"><ClaimPage kind="FESTIVAL" target={id} name={festival.name} /></div>}
        </div>
    )
}

export default Festival
