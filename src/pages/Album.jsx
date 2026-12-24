import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import useDiscography from '../hooks/useDiscography.js'
import usePageMeta from '../hooks/usePageMeta.js'
import { discographyOf } from '../map/data/discography'
import { artists as mapProfiles, genreById, genresOfArtist } from '../map/data/types'
import { artistSlug, mapArtistBySlug } from '../map/data/events'
import { usePlayer } from '../player/PlayerContext'
import { trackKey } from '../player/soundcloud'
import { albumPath } from '../albumPath.js'
import { fetchArtistDiscography } from '../api/backend.js'

// An album of the encyclopedia: cover, what it is, its tracks (played in the site's player when there is a YouTube
// video for them, otherwise opened on Deezer), the artist's albums before and after it, and where it all comes from.
// The tracks come from the database (the artist edits them); the files made by the maintenance script
// album-tracks.py (public/albums/<artist>.json) fill in an album the database has no tracks for.
// Like the discography on the artist page, it is for people with an account.

const length = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '')
const TYPES = { album: 'Album', ep: 'EP', single: 'Single', compile: 'Compilation', compilation: 'Compilation', live: 'Live' }


export default function Album() {
    const { slug, album: albumSlug } = useParams()
    const location = useLocation()
    const { user } = useAuth()
    const player = usePlayer()
    useDiscography()
    const [file, setFile] = useState({ slug: null, data: null })
    const [db, setDb] = useState({ slug: null, albums: [] })

    useEffect(() => {
        const controller = new AbortController()
        fetchArtistDiscography(slug, controller.signal)
            .then(d => setDb({ slug, albums: d.albums ?? [] }))
            .catch(() => { if (!controller.signal.aborted) setDb({ slug, albums: [] }) })
        return () => controller.abort()
    }, [slug])

    useEffect(() => {
        let alive = true
        fetch(`/albums/${slug}.json`)
            .then(r => (r.ok ? r.json() : {}))
            .catch(() => ({}))
            .then(data => alive && setFile({ slug, data }))
        return () => { alive = false }
    }, [slug])

    const onMap = mapArtistBySlug(slug)
    const name = onMap?.name ?? location.state?.name ?? slug
    const disco = discographyOf(slug) ?? (onMap ? mapProfiles[onMap.name] : undefined)
    const albums = [...(disco?.albums ?? [])].sort((a, b) => (a.year ?? 0) - (b.year ?? 0))
    const at = albums.findIndex(a => artistSlug(a.title) === albumSlug)
    const album = albums[at]
    const loaded = file.slug === slug ? file.data : null
    const fromFile = loaded?.[albumSlug] ?? Object.entries(loaded ?? {}).find(([, v]) => artistSlug(v.title) === albumSlug)?.[1]
    const fromDb = (db.slug === slug ? db.albums : []).find(a => artistSlug(a.title) === albumSlug)
    // The database doesn't keep a track's Deezer page, so a track without a video takes it from the file (by title)
    const deezerOf = new Map((fromFile?.tracks ?? []).map(t => [artistSlug(t.title), t.deezer]))
    const details = fromDb?.tracks?.length
        ? { ...fromFile, tracks: fromDb.tracks.map(t => ({ ...t, deezer: deezerOf.get(artistSlug(t.title)) })) }
        : fromFile
    const title = album?.title ?? details?.title ?? albumSlug
    // The genres the artist gave this release; without them, the star the artist orbits
    const albumGenres = (album?.genres ?? []).map(id => genreById[id]).filter(Boolean)
    const genre = albumGenres[0] ?? (onMap ? genresOfArtist(onMap.name)[0] : null)

    usePageMeta({
        title: `${title} – ${name}`,
        description: `${title} by ${name}${album?.year ? ` (${album.year})` : ''}: tracks, label and where to listen on Map of Psy.`,
        path: `/artists/${slug}/albums/${albumSlug}`,
    })
    useEffect(() => { window.scrollTo(0, 0) }, [slug, albumSlug])

    // The album's tracks as the player knows them, in order: "Play album" plays them one after another
    // A track plays from its YouTube video, else from its SoundCloud page
    const queue = (details?.tracks ?? []).filter(t => trackKey(t))
        .map(t => ({ artist: t.artists?.join(', ') || name, title: t.title, youtube: t.youtube || undefined, soundcloud: t.youtube ? undefined : t.soundcloud }))
    const play = (t) => player.play(queue.find(q => trackKey(q) === trackKey(t)) ?? null, false, queue,
        genre ? { id: genre.id, name: genre.name } : null)
    const playingHere = (t) => trackKey(t) != null && trackKey(player.playing) === trackKey(t)

    const label = album?.label ?? details?.label
    const type = album?.type ?? TYPES[details?.type] ?? null
    // Albums Deezer doesn't have take their tracks from iTunes or MusicBrainz
    const source = details?.itunes ? { name: 'iTunes', url: details.itunes }
        : details?.musicbrainz ? { name: 'MusicBrainz', url: details.musicbrainz } : null
    const total = details?.length ?? details?.tracks?.reduce((s, t) => s + (t.length || 0), 0)
    const featured = [...new Set((details?.tracks ?? []).flatMap(t => t.artists ?? []))].filter(a => a !== name)
    const prev = at > 0 ? albums[at - 1] : null
    const next = at >= 0 && at < albums.length - 1 ? albums[at + 1] : null

    return (
        <div className="page">
            <Link to={`/artists/${slug}`} className="back-link">← {name}</Link>

            <div className="panel mb-4 album-head">
                {album?.cover
                    ? <img className="album-head__cover" src={album.cover.replace('250x250', '500x500')} alt="" />
                    : <div className="album-head__cover album-grid__blank" aria-hidden="true">{title.slice(0, 1)}</div>}
                <div className="min-w-0">
                    <div className="page-head__tag">// Release{type ? ` · ${type}` : ''}</div>
                    <h1 className="page-title">{title}</h1>
                    <Link className="link" to={`/artists/${slug}`}>{name}</Link>
                    <dl className="album-facts">
                        {album?.year && <><dt>Released</dt><dd>{details?.released?.startsWith(String(album.year)) ? details.released : album.year}</dd></>}
                        {label && <><dt>Label</dt><dd><Link className="link" to={`/labels/${encodeURIComponent(label)}`}>{label}</Link></dd></>}
                        {genre && <><dt>{albumGenres.length > 1 ? 'Genres' : 'Genre'}</dt><dd>{(albumGenres.length ? albumGenres : [genre]).map(g => g.name).join(' · ')}</dd></>}
                        {details?.tracks?.length > 0 && <><dt>Length</dt><dd>{details.tracks.length} tracks{details.tracks.every(t => t.length) && ` · ${length(total)}`}</dd></>}
                    </dl>
                    {user && (
                        <div className="flex flex-wrap gap-2 mt-3">
                            {queue.length > 0 && <button type="button" className="btn btn--primary" onClick={() => play(queue[0])}>▶ Play album</button>}
                            {album?.youtube && <a className="btn" href={album.youtube} target="_blank" rel="noopener noreferrer">YouTube ↗</a>}
                            {(details?.deezer || album?.url) && <a className="btn" href={details?.deezer || album.url} target="_blank" rel="noopener noreferrer">Deezer ↗</a>}
                        </div>
                    )}
                    {user && (
                        <Link className="link mono text-xs mt-3 inline-block"
                            to={`/feedback?${new URLSearchParams({ kind: 'CORRECTION', about: 'ARTIST', ref: name, album: title, from: location.pathname })}`}>
                            ✎ Suggest a fix or a link (YouTube, Deezer, Spotify…)</Link>
                    )}
                </div>
            </div>

            {!user ? (
                <section className="panel mb-4">
                    <p className="text-sm muted m-0">
                        <Link className="link" to="/login" state={{ from: location.pathname }}>Log in</Link> or{' '}
                        <Link className="link" to="/register" state={{ from: location.pathname }}>make a free account</Link>{' '}
                        to see the tracks and play the album.
                    </p>
                </section>
            ) : (
                <section className="panel mb-4">
                    <h2 className="panel__label">Tracks</h2>
                    {!loaded ? <p className="muted text-sm m-0">Loading…</p> : !details ? (
                        <p className="muted text-sm m-0">We don't have this release's track list yet.
                            {album?.url && <> See it on <a className="link" href={album.url} target="_blank" rel="noopener noreferrer">Deezer ↗</a>.</>}</p>
                    ) : (
                        <ol className="album-tracks">
                            {details.tracks.map((t, i) => {
                                const others = (t.artists ?? []).filter(a => a !== name)
                                return (
                                    <li key={i} className={playingHere(t) ? 'is-playing' : ''}>
                                        <span className="album-tracks__n">{i + 1}</span>
                                        {trackKey(t) ? (
                                            <button type="button" className="album-tracks__play" onClick={() => play(t)}
                                                aria-label={`Play ${t.title}`}>{playingHere(t) ? '❚❚' : '▶'}</button>
                                        ) : t.deezer ? (
                                            <a className="album-tracks__play" href={t.deezer} target="_blank" rel="noopener noreferrer"
                                                title="No video for this track: opens it on Deezer" aria-label={`${t.title} on Deezer`}>↗</a>
                                        ) : <span className="album-tracks__play" aria-hidden="true">·</span>}
                                        <span className="album-tracks__title">{t.title}
                                            {others.length > 0 && <span className="muted"> · ft. {others.join(', ')}</span>}</span>
                                        <span className="album-tracks__len">{t.length ? length(t.length) : ''}</span>
                                    </li>
                                )
                            })}
                        </ol>
                    )}
                    {featured.length > 0 && (
                        <p className="text-sm mt-3 mb-0"><span className="field-label">Featured artists </span>
                            {featured.map((a, i) => {
                                const s = artistSlug(a)
                                return <span key={a}>{i > 0 && ' · '}{mapArtistBySlug(s) ? <Link className="link" to={`/artists/${s}`}>{a}</Link> : a}</span>
                            })}</p>
                    )}
                </section>
            )}

            {(prev || next) && (
                <nav className="album-nav mb-4">
                    {prev ? <Link className="link" to={albumPath(slug, prev.title)}>← {prev.title}{prev.year ? ` (${prev.year})` : ''}</Link> : <span />}
                    {next && <Link className="link" to={albumPath(slug, next.title)}>{next.title}{next.year ? ` (${next.year})` : ''} →</Link>}
                </nav>
            )}

            <details className="panel artist-sources">
                <summary className="field-label cursor-pointer">Sources <span className="muted normal-case tracking-normal">· where each fact on this page comes from</span></summary>
                <dl className="text-xs mono m-0 mt-2 grid gap-1">
                    <div><dt className="inline muted">Release, year and type: </dt><dd className="inline m-0">MusicBrainz and Deezer</dd></div>
                    <div><dt className="inline muted">Cover and tracks: </dt><dd className="inline m-0">{source
                        ? <a className="link" href={source.url} target="_blank" rel="noopener noreferrer">{source.name} ↗</a> : 'Deezer'}{details?.checked ? `, checked ${details.checked}` : ''}</dd></div>
                    <div><dt className="inline muted">Videos: </dt><dd className="inline m-0">YouTube, matched to the tracks by title and length</dd></div>
                    {label && <div><dt className="inline muted">Label: </dt><dd className="inline m-0">Discogs, otherwise {source?.name ?? 'Deezer'}</dd></div>}
                </dl>
                <p className="text-xs muted mt-2 mb-0">Something wrong or a link missing? <Link className="link" to={`/feedback?${new URLSearchParams({ kind: 'CORRECTION', about: 'ARTIST', ref: name, album: title, from: location.pathname })}`}>Suggest a fix</Link>.</p>
            </details>
        </div>
    )
}
