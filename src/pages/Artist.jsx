import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { fetchArtist, fetchMyArtists } from '../api/backend.js'
import { useAuth } from '../context/AuthContext'
import FollowButton from '../components/FollowButton.jsx'
import StoryButton from '../components/StoryButton.jsx'
import ShareButton from '../components/ShareButton.jsx'
import ClaimPage from '../components/ClaimPage.jsx'
import ArtistNumbers from '../components/ArtistNumbers.jsx'
import useDiscography from '../hooks/useDiscography.js'
import { discographyOf } from '../map/data/discography'
import usePageMeta from '../hooks/usePageMeta.js'
import {
    appearances, artists as mapProfiles, data, festivalById, genresOfArtist, labelsOfArtist, tracksOfArtist,
} from '../map/data/types'
import { mapArtistBySlug } from '../map/data/events'
import { peopleOf } from '../map/data/people'
import { loadPlacements } from '../map/data/placements'
import { ROLE_LABELS, roleOf } from '../components/artistRole.js'
import { WEEKDAY_DAY as GIG_DAY, DAY_YEAR as PAST_DAY, formatDay as day } from '../dates.js'
import { initials } from '../text.js'
import { countryName } from '../components/countries.js'
import { albumPath } from '../albumPath.js'
import { usePlayer } from '../player/PlayerContext'
import { soundcloudUrlOf, trackKey } from '../player/soundcloud'
import { youtubeIdOf } from '../utils/youtube.js'


// The links an artist's profile can have, in the order they are shown
const PROFILE_LINKS = [
    ['soundcloudUrl', 'SoundCloud'],
    ['bandcampUrl', 'Bandcamp'],
    ['instagramUrl', 'Instagram'],
    ['websiteUrl', 'Website'],
]

// Until the artist writes their own, a search for them there (like the SoundCloud links of an event's line-up)
const SEARCH_LINKS = [
    ['soundcloudUrl', 'SoundCloud', (name) => `https://soundcloud.com/search/people?q=${encodeURIComponent(name)}`],
]

const youtubeLink = (track) => track.youtube
    ? `https://www.youtube.com/watch?v=${track.youtube}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${track.artist} ${track.title}`)}`

// One section of the profile, in the site's panel style
function Section({ label, children }) {
    return (
        <section className="panel mb-4">
            <h2 className="panel__label">{label}</h2>
            {children}
        </section>
    )
}

// An artist's profile: who they are (photo, bio, links, booking), their sound from the map (genres, tracks,
// albums, labels, festivals) and where they play next and played before. Artists who are only on the map, not in
// any line-up yet, get a profile too, from the map alone.
function Artist() {
    // Albums and festival sets come from the backend, where the artist edits them
    useDiscography()
    const { slug } = useParams()
    const location = useLocation()
    const navigate = useNavigate()
    const { user } = useAuth()
    // The name as the link showed it, so the header doesn't wait for the backend
    const passedName = location.state?.name

    // Tagged with the slug it belongs to, so another artist's data never shows while this one loads
    const [loaded, setLoaded] = useState({ slug: null, artist: null, error: null })
    const [attempt, setAttempt] = useState(0)
    const [allAlbums, setAllAlbums] = useState(false)
    // Discography filter: Albums / EPs / Singles (shown when an artist has more than one kind)
    const [kind, setKind] = useState(null)
    // The map's placements come from the backend; until they are in, the genres are the bundled ones
    const [, setPlacementsIn] = useState(false)
    // Artists whose profile this account owns (an admin linked them), for "Edit profile"
    const [mine, setMine] = useState([])

    const artist = loaded.slug === slug ? loaded.artist : null
    const error = loaded.slug === slug ? loaded.error : null
    const onMap = mapArtistBySlug(slug)
    const name = artist?.name || onMap?.name || passedName || slug
    const profile = artist?.profile

    // The map's side of the artist, by the name the map knows them by
    const mapName = onMap?.name
    const genres = mapName ? genresOfArtist(mapName) : []
    const mapTracks = mapName ? tracksOfArtist(mapName).slice(0, 8) : []
    // By slug: an artist who isn't on the map has their albums too
    const disco = discographyOf(slug) ?? (mapName ? mapProfiles[mapName] : undefined)
    const albums = disco?.albums ?? []
    const people = mapName ? peopleOf(mapName) : []
    const labels = mapName ? labelsOfArtist(mapName) : []
    const mapFestivals = mapName ? (appearances[mapName] ?? []).filter(x => festivalById[x.festival]) : []
    // What the artist wrote on their profile comes first; the map's tracks only when they wrote none, and the map's
    // festivals unless they named the same one
    const ownTracks = artist?.tracks ?? []
    // The artist's own links play on the site when they are YouTube or SoundCloud; anything else opens in a new tab
    const player = usePlayer()
    const ownPlayable = ownTracks.map(t => {
        const youtube = youtubeIdOf(t.url)
        const soundcloud = youtube ? null : soundcloudUrlOf(t.url)
        return youtube || soundcloud ? { artist: name, title: t.title, ...(youtube ? { youtube } : { soundcloud }) } : null
    })
    const ownQueue = ownPlayable.filter(Boolean)
    const ownFestivals = artist?.festivals ?? []
    const tracks = ownTracks.length > 0 ? [] : mapTracks
    const named = new Set(ownFestivals.map(f => f.name.toLowerCase()))
    const festivals = mapFestivals.filter(x => {
        const f = festivalById[x.festival]
        return ![f.name, ...(f.aliases ?? [])].some(n => named.has(n.toLowerCase()))
    })
    const canEdit = Boolean(artist && (user?.admin || mine.some(a => a.slug === artist.slug)))
    const role = artist ? roleOf(artist) : null
    // MusicBrainz gives some countries as a code ("CH"): shown by name
    const origin = disco?.country
        ? countryName(disco.country)
        : null

    usePageMeta({
        title: `${name} – Psytrance Artist`,
        description: profile?.bio || `${name}: genres, tracks, labels and where they play next on Map of Psy.`,
        path: `/artists/${slug}`,
    })

    useEffect(() => {
        window.scrollTo(0, 0)
    }, [slug])

    useEffect(() => {
        loadPlacements().then(() => setPlacementsIn(true))
    }, [])

    useEffect(() => {
        if (!user) return
        const controller = new AbortController()
        fetchMyArtists(controller.signal).then(setMine).catch(() => {})
        return () => controller.abort()
    }, [user])

    useEffect(() => {
        const controller = new AbortController()
        fetchArtist(slug, controller.signal)
            .then(found => setLoaded({ slug, artist: found, error: null }))
            .catch(err => {
                if (controller.signal.aborted) return
                setLoaded({
                    slug,
                    artist: null,
                    // Artists only exist in the backend once a line-up with them has been read
                    error: err.response?.status === 404
                        ? 'notFound'
                        : err.response?.data?.message || 'Could not load this artist. Is the backend running?',
                })
            })
        return () => controller.abort()
    }, [slug, attempt])

    const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/artists'))
    const loading = !artist && !error
    const unknown = error === 'notFound' && !onMap
    const links = profile ? PROFILE_LINKS.filter(([key]) => profile[key]) : []
    // The map's links (from MusicBrainz, checked) for what the artist hasn't written themselves
    const mapLinks = Object.entries(disco?.links ?? {})
        .filter(([label]) => !links.some(([, own]) => own === label))
    const searches = SEARCH_LINKS.filter(([key, label]) => !profile?.[key] && !disco?.links?.[label])
    const firstGenre = genres[0]?.id

    return (
        <div className="page">
            <button onClick={goBack} className="back-link">← Back</button>

            {/* Who they are */}
            <div className="panel mb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="artist-head min-w-0">
                    {/* The artist's own photo first; otherwise the one from their checked Spotify or Deezer page */}
                    {(profile?.photoUrl || disco?.photo) ? (
                        <img className="artist-head__photo" src={profile?.photoUrl || disco.photo} alt={name} loading="lazy" referrerPolicy="no-referrer" />
                    ) : (
                        <div className="artist-head__photo artist-head__initials" aria-hidden="true">{initials(name)}</div>
                    )}
                    <div className="min-w-0">
                        <div className="page-head__tag">// Satellite · artist{origin ? ` · ${origin}` : ''}{disco?.since ? ` · since ${disco.since}` : ''}</div>
                        <h1 className="page-title">{name}</h1>
                        {(genres.length > 0 || role) && (
                            <div className="flex flex-wrap gap-2 mt-2">
                                {role && (
                                    <span className="badge" title={role.guessed ? 'Guessed from the map and the line-ups' : 'Picked by the artist'}>
                                        {ROLE_LABELS[role.role]}
                                    </span>
                                )}
                                {genres.map(g => (
                                    <Link key={g.id} className="genre-chip no-underline" style={{ '--c': data.families[g.family].color }}
                                        to={`/?genre=${g.id}&artist=${encodeURIComponent(mapName)}`}>
                                        {g.name}
                                    </Link>
                                ))}
                            </div>
                        )}
                        {artist?.followers > 0 && (
                            <p className="mono text-xs muted mt-2 mb-0">★ {artist.followers} {artist.followers === 1 ? 'follower' : 'followers'}</p>
                        )}
                        {(links.length > 0 || mapLinks.length > 0 || searches.length > 0 || profile?.bookingEmail) && (
                            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 mono text-xs artist-links">
                                {links.map(([key, label]) => (
                                    <a key={key} className="link" href={profile[key]} target="_blank" rel="noopener noreferrer">{label} ↗</a>
                                ))}
                                {mapLinks.map(([label, url]) => (
                                    <a key={label} className="link" href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a>
                                ))}
                                {searches.map(([key, label, url]) => (
                                    <a key={key} className="link" href={url(name)} target="_blank" rel="noopener noreferrer"
                                        title={`Find ${name} on ${label}`}>{label} ↗</a>
                                ))}
                                {profile?.bookingEmail && (
                                    <a className="link" href={`mailto:${profile.bookingEmail}?subject=${encodeURIComponent(`Booking: ${name}`)}`}>✉ Booking</a>
                                )}
                            </div>
                        )}
                        {disco?.about && !profile?.bio && (
                            <p className="soft text-sm mt-3 mb-0">
                                {disco.about.text}{' '}
                                <span className="mono text-xs">Sources: {disco.about.sources.map((s, i) => (
                                    <span key={s.url}>{i > 0 && ' · '}<a className="link" href={s.url} target="_blank" rel="noopener noreferrer">{s.name} ↗</a></span>
                                ))}</span>
                            </p>
                        )}
                        {disco?.wiki && !disco?.about && !profile?.bio && (
                            <p className="soft text-sm mt-3 mb-0">
                                {disco.wiki.text} <a className="link mono text-xs" href={disco.wiki.url} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                    {/* Only artists from the line-ups can be followed: they are the ones with gigs */}
                    {artist && <FollowButton slug={artist.slug} name={artist.name} />}
                    <ShareButton path={`/artists/${slug}`} title={name} text={`${name}: sound, tracks and next gigs on Map of Psy 🛸`} />
                    {firstGenre && (
                        <Link className="btn" to={`/?genre=${firstGenre}&artist=${encodeURIComponent(mapName)}`}>◎ View on the map</Link>
                    )}
                    {canEdit && (
                        <Link className="btn btn--ghost" to={`/artists/${encodeURIComponent(artist.slug)}/edit`}>✎ Edit profile</Link>
                    )}
                    <Link className="btn btn--ghost" title="Wrong name, genre or not an artist? Tell us"
                        to={`/feedback?${new URLSearchParams({ kind: 'CORRECTION', about: 'ARTIST', ref: name, from: `/artists/${slug}` })}`}>
                        ✎ Report
                    </Link>
                </div>
            </div>

            {unknown ? (
                <div className="empty">
                    <p><strong>We don't know {name} yet.</strong></p>
                    <p>
                        Artists show up here once a line-up with them has been read, so check back later or{' '}
                        <Link to="/artists" className="link">browse all artists</Link>.
                    </p>
                </div>
            ) : error && error !== 'notFound' ? (
                <div className="py-8 grid justify-items-center gap-3">
                    <p className="notice m-0">{error}</p>
                    <button onClick={() => setAttempt(count => count + 1)} className="btn">Try again</button>
                </div>
            ) : (
                <>
                    {profile?.bio && (
                        <Section label="About">
                            <p className="soft whitespace-pre-line m-0 max-w-3xl">{profile.bio}</p>
                        </Section>
                    )}

                    {people.length > 0 && (
                        <Section label="People behind it">
                            <ul className="list-none p-0 m-0 grid gap-2 text-sm">
                                {people.map(({ slug: personSlug, person }) => {
                                    const also = person.projects.filter(p => p.artist && p.artist !== mapName).map(p => p.artist)
                                    return (
                                        <li key={personSlug}>
                                            <Link className="link font-medium" to={`/people/${personSlug}`}>{person.name}</Link>
                                            {also.length > 0 && <span className="soft"> · also {also.join(', ')}</span>}
                                        </li>
                                    )
                                })}
                            </ul>
                            <p className="mono text-xs muted mt-3 mb-0">Now or before, from Discogs.</p>
                        </Section>
                    )}

                    {(ownTracks.length > 0 || tracks.length > 0 || albums.length > 0 || labels.length > 0 || disco?.labels?.length > 0 || ownFestivals.length > 0 || festivals.length > 0) && (
                        <Section label="Sound">
                            <div className="artist-sound">
                                {ownTracks.length > 0 && (
                                    <div>
                                        <h3 className="field-label">Tracks</h3>
                                        <ul className="list-none p-0 m-0 text-sm grid gap-1">
                                            {ownTracks.map((t, i) => (
                                                <li key={t.url}>
                                                    {ownPlayable[i] ? (
                                                        <button type="button" className={`link text-left${trackKey(player.playing) === trackKey(ownPlayable[i]) ? ' is-playing' : ''}`}
                                                            onClick={() => player.play(ownPlayable[i], false, ownQueue)}>
                                                            ▶ {t.title}{ownPlayable[i].soundcloud && <span className="muted mono text-xs"> · SoundCloud</span>}
                                                        </button>
                                                    ) : <a className="link" href={t.url} target="_blank" rel="noopener noreferrer">↗ {t.title}</a>}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {tracks.length > 0 && (
                                    <div>
                                        <h3 className="field-label">Tracks</h3>
                                        <ul className="list-none p-0 m-0 text-sm grid gap-1">
                                            {tracks.map((t, i) => (
                                                <li key={`${t.artist}|${t.title}|${i}`}>
                                                    <a className="link" href={youtubeLink(t)} target="_blank" rel="noopener noreferrer">▶ {t.title}</a>
                                                    {t.artist !== mapName && <span className="muted"> · {t.artist}</span>}
                                                    {t.year && <span className="muted mono text-xs"> {t.year}</span>}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {albums.length > 0 && (
                                    <div className="artist-sound__wide">
                                        <h3 className="field-label">Discography · {albums.length}</h3>
                                        {user && new Set(albums.map(a => a.type).filter(Boolean)).size > 1 && (
                                            <div className="flex flex-wrap gap-2 mb-3 mono text-xs" role="group" aria-label="Show">
                                                {[[null, 'All'], ['Album', 'Albums'], ['EP', 'EPs'], ['Single', 'Singles']]
                                                    .filter(([k]) => !k || albums.some(a => a.type === k))
                                                    .map(([k, label]) => (
                                                        <button key={label} type="button" className={`chip${kind === k ? ' is-on' : ''}`} aria-pressed={kind === k}
                                                            onClick={() => setKind(k)}>{label} · {k ? albums.filter(a => a.type === k).length : albums.length}</button>
                                                    ))}
                                            </div>
                                        )}
                                        {/* Newest first; albums and EPs from MusicBrainz and Deezer, checked */}
                                        {/* The encyclopedia (covers, album links) is for people with an account; others see how much is there */}
                                        {!user ? (
                                            <p className="text-sm muted m-0">
                                                <Link className="link" to="/login" state={{ from: `/artists/${slug}` }}>Log in</Link> or{' '}
                                                <Link className="link" to="/register" state={{ from: `/artists/${slug}` }}>make a free account</Link>{' '}
                                                to see {albums.length === 1 ? 'the release' : `all ${albums.length} releases`} with covers and where to listen.
                                            </p>
                                        ) : (<>
                                        <ul className="album-grid">
                                            {[...albums].filter(a => !kind || a.type === kind).sort((a, b) => (b.year ?? 0) - (a.year ?? 0)).slice(0, allAlbums ? undefined : 8).map((a, i) => {
                                                const body = (
                                                    <>
                                                        {a.cover
                                                            ? <img src={a.cover} alt="" loading="lazy" width="250" height="250" />
                                                            : <span className="album-grid__blank" aria-hidden="true">{a.title.slice(0, 1)}</span>}
                                                        <span className="album-grid__title">{a.title}</span>
                                                        <span className="muted mono text-xs">{[a.year, a.type, a.label].filter(Boolean).join(' · ')}</span>
                                                    </>
                                                )
                                                return (
                                                    <li key={`${a.title}|${a.year}|${i}`}>
                                                        <Link to={albumPath(slug, a.title)} state={{ name }}>{body}</Link>
                                                    </li>
                                                )
                                            })}
                                        </ul>
                                        {albums.length > 8 && (
                                            <button type="button" className="link mono text-xs mt-1 bg-transparent border-0 p-0 cursor-pointer"
                                                onClick={() => setAllAlbums(!allAlbums)}>{allAlbums ? 'Show fewer' : `All ${albums.length} →`}</button>
                                        )}
                                        <Link className="link mono text-xs mt-2 inline-block"
                                            to={`/feedback?${new URLSearchParams({ kind: 'SUGGESTION', about: 'ARTIST', ref: name, release: '1', from: `/artists/${slug}` })}`}>
                                            + Suggest a missing release</Link>
                                        </>)}
                                    </div>
                                )}
                                {(labels.length > 0 || disco?.labels?.length > 0) && (
                                    <div>
                                        <h3 className="field-label">Labels</h3>
                                        <ul className="list-none p-0 m-0 text-sm grid gap-1 artist-labels">
                                            {labels.map(l => (
                                                <li key={l}><Link className="link" to={`/labels/${encodeURIComponent(l)}`}>{l}</Link></li>
                                            ))}
                                            {/* Labels of their releases (Discogs) that aren't on the map yet: plain names */}
                                            {(disco?.labels ?? []).filter(l => !labels.some(m => m.toLowerCase() === l.toLowerCase())).map(l => (
                                                <li key={l} className="soft">{l}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {(ownFestivals.length > 0 || festivals.length > 0) && (
                                    <div>
                                        <h3 className="field-label">Festivals played</h3>
                                        <ul className="list-none p-0 m-0 text-sm grid gap-1">
                                            {ownFestivals.map((f, i) => (
                                                <li key={`${f.name}|${f.year}|${i}`}>
                                                    {f.url
                                                        ? <a className="link" href={f.url} target="_blank" rel="noopener noreferrer">▶ {f.name}</a>
                                                        : <span className="soft">{f.name}</span>}
                                                    {f.year && <span className="muted mono text-xs"> {f.year}</span>}
                                                </li>
                                            ))}
                                            {festivals.map(x => (
                                                <li key={x.festival}>
                                                    {x.video ? (
                                                        <a className="link" href={`https://www.youtube.com/watch?v=${x.video}`} target="_blank" rel="noopener noreferrer">
                                                            ▶ {festivalById[x.festival].name}
                                                        </a>
                                                    ) : (
                                                        <Link className="link" to={`/?festival=${x.festival}`}>{festivalById[x.festival].name}</Link>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </Section>
                    )}

                    {loading ? (
                        <p className="mono text-xs muted">Loading gigs…</p>
                    ) : artist && (
                        <>
                            <Section label={`Next gigs · ${artist.upcomingEvents.length}`}>
                                {artist.upcomingEvents.length === 0 ? (
                                    <p className="muted text-sm m-0">No upcoming gigs right now.</p>
                                ) : (
                                    <ul className="rows">
                                        {artist.upcomingEvents.map(event => (
                                            <li key={event.id} className={canEdit ? 'flex items-center gap-2' : undefined}>
                                                <Link to={`/events/${event.id}`} state={{ event }} className="rows__item flex-1 min-w-0">
                                                    <span className="rows__name">
                                                        <span className="mono text-xs muted artist-gig__day">{day(event.dateStart, GIG_DAY)}</span>
                                                        {event.nameParty}
                                                    </span>
                                                    <span className="rows__meta">{[event.nameTown, event.nameCountry].filter(Boolean).join(', ')}</span>
                                                </Link>
                                                {canEdit && <StoryButton artistName={name} event={event} />}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </Section>

                            {artist.pastEvents?.length > 0 && (
                                <Section label={`Played before · ${artist.pastEvents.length}`}>
                                    <ul className="rows">
                                        {artist.pastEvents.map(gig => (
                                            <li key={gig.eventId} className="rows__item">
                                                <span className="rows__name">{gig.name}</span>
                                                <span className="rows__meta">
                                                    {[day(gig.dateStart, PAST_DAY), gig.town, gig.country].filter(Boolean).join(' · ')}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </Section>
                            )}
                            <ArtistNumbers slug={artist.slug} />
                        </>
                    )}
                </>
            )}
            <ArtistSources profile={profile} disco={disco} albums={albums} tracks={tracks} festivals={festivals} people={people} />
            {artist && !canEdit && <div className="mt-2"><ClaimPage kind="ARTIST" target={artist.slug} name={artist.name} /></div>}
        </div>
    )
}

// Where each fact on the page comes from, so nobody has to guess whether we made it up. Only facts the page shows.
function ArtistSources({ profile, disco, albums, tracks, festivals, people }) {
    const src = disco?.sources ?? {}
    const rows = [
        profile?.bio && ['Bio, photo and links', 'the artist (their own page on Map of Psy)'],
        !profile?.photoUrl && disco?.photo && ['Photo', `the artist's ${src.photo ?? 'Spotify or Deezer'} page`],
        disco?.country && ['Country', src.country ?? 'MusicBrainz'],
        disco?.since && ['Since', src.since === 'first release' ? 'year of the first release we know (MusicBrainz, Deezer)' : src.since === 'Discogs' ? 'Discogs (when the project started)' : 'MusicBrainz (when the project started)'],
        disco?.about && ['About', disco.about.sources.map(x => x.name ?? x).join(', ')],
        disco?.wiki && !disco?.about && ['About', 'Wikipedia (the article MusicBrainz links to the artist)'],
        disco?.links && Object.keys(disco.links).length > 0 && ['Links', 'MusicBrainz and Deezer, checked by hand'],
        albums.length > 0 && ['Discography', 'MusicBrainz and Deezer; covers from Deezer'],
        albums.some(a => a.youtube) && ['Album links', 'YouTube playlists (the artist, label or official "Topic" channel where there is one), otherwise Deezer'],
        disco?.labels?.length > 0 && ['Labels', 'Discogs'],
        tracks.length > 0 && ['Genres and tracks on the map', 'picked by Map of Psy from Discogs styles, labels and how the tracks sound'],
        festivals.length > 0 && ['Festival sets', 'YouTube'],
        people.length > 0 && ['People behind it', 'Discogs'],
    ].filter(Boolean)
    if (!rows.length) return null
    return (
        <details className="panel mt-4 artist-sources">
            <summary className="field-label cursor-pointer">Sources <span className="muted normal-case tracking-normal">· where each fact on this page comes from</span></summary>
            <dl className="text-xs mono m-0 mt-2 grid gap-1">
                {rows.map(([what, from]) => (
                    <div key={what}><dt className="inline muted">{what}: </dt><dd className="inline m-0">{from}</dd></div>
                ))}
            </dl>
            <p className="text-xs muted mt-2 mb-0">Something wrong? Use Report at the top, or claim the page and fix it yourself.</p>
        </details>
    )
}

export default Artist
