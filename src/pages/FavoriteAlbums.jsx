import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createAlbumList, deleteAlbumList, fetchAlbumLists, removeFromAlbumList, renameAlbumList } from '../api/backend.js'
import { albumPath } from '../albumPath.js'
import { queueOfAlbums } from '../albumTracks.js'
import FavoritesTabs from '../components/FavoritesTabs.jsx'
import { errorOf } from '../components/formErrors.js'
import useDiscography from '../hooks/useDiscography.js'
import usePageMeta from '../hooks/usePageMeta.js'
import { discographyOf } from '../map/data/discography'
import { usePlayer } from '../player/PlayerContext'

// The albums the person keeps: the favorites and the lists they named, each played from its first album to its last
export default function FavoriteAlbums() {
    usePageMeta({ title: 'Your albums', path: '/favorites/albums', noindex: true })
    useDiscography()
    const [lists, setLists] = useState(null)
    const [name, setName] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        const controller = new AbortController()
        fetchAlbumLists(controller.signal).then(setLists).catch(err => !controller.signal.aborted && setError(errorOf(err)))
        return () => controller.abort()
    }, [])

    const run = async (action) => {
        setError('')
        try {
            setLists(await action())
            return true
        } catch (err) {
            setError(errorOf(err))
            return false
        }
    }
    const create = async (e) => {
        e.preventDefault()
        if (name.trim() && await run(() => createAlbumList(name.trim()))) setName('')
    }
    const favorites = lists?.find(l => l.favorites)
    const own = lists?.filter(l => !l.favorites) ?? []

    return (
        <div className="page">
            <header className="page-head">
                <div className="page-head__tag">// Your log</div>
                <h1 className="page-title">Your albums</h1>
                <p className="page-head__sub">Albums you keep, and lists you can play from start to end. Only you see them.</p>
            </header>
            <FavoritesTabs />
            {error && <p className="notice">{error}</p>}
            {!lists ? !error && <p className="mono text-xs muted">Loading…</p> : (
                <>
                    {favorites?.albums.length > 0 ? <AlbumList list={favorites} run={run} /> : (
                        <div className="empty mb-4">
                            <p><strong>No favorite albums yet.</strong></p>
                            <p>Press ♡ on an album: open an <Link to="/artists" className="link">artist</Link> and pick one from the discography.</p>
                        </div>
                    )}
                    {own.map(l => <AlbumList key={l.id} list={l} run={run} />)}
                    <form className="panel mb-4 flex flex-wrap gap-2" onSubmit={create}>
                        <input className="field w-auto flex-1 min-w-0" value={name} maxLength={60} placeholder="New list, e.g. Sunrise" aria-label="Name of a new list"
                            onChange={(e) => setName(e.target.value)} />
                        <button type="submit" className="btn" disabled={!name.trim()}>+ New list</button>
                    </form>
                </>
            )}
        </div>
    )
}

function AlbumList({ list, run }) {
    const player = usePlayer()
    const [play, setPlay] = useState({ loading: null, note: '' })

    // What to play is loaded on the click: the lists don't carry the albums' tracks
    const start = async (albums, key) => {
        setPlay({ loading: key, note: '' })
        const queue = await queueOfAlbums(albums).catch(() => [])
        setPlay({ loading: null, note: queue.length ? '' : 'None of these tracks can be played on the site yet.' })
        if (queue.length) player.play(queue[0], false, queue)
    }
    const rename = () => {
        const next = window.prompt('Name of the list', list.name)?.trim()
        if (next && next !== list.name) run(() => renameAlbumList(list.id, next.slice(0, 60)))
    }

    return (
        <section className="panel mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="panel__label m-0">{list.favorites ? '♥ ' : ''}{list.name} · {list.albums.length}</h2>
                <div className="flex flex-wrap gap-2">
                    {list.albums.length > 0 && (
                        <button type="button" className="btn btn--primary" disabled={play.loading !== null} onClick={() => start(list.albums, 'all')}>
                            {play.loading === 'all' ? 'Loading…' : '▶ Play all'}</button>
                    )}
                    {!list.favorites && <button type="button" className="btn btn--ghost" onClick={rename}>Rename</button>}
                    {!list.favorites && (
                        <button type="button" className="btn btn--ghost btn--danger"
                            onClick={() => window.confirm(`Delete the list “${list.name}”? The albums stay on the site.`) && run(() => deleteAlbumList(list.id))}>Delete</button>
                    )}
                </div>
            </div>
            {play.note && <p className="notice">{play.note}</p>}
            {list.albums.length === 0 ? <p className="muted text-sm m-0">Empty. On an album's page press “+ Add to a list”.</p> : (
                <ul className="album-grid">
                    {list.albums.map(a => {
                        const album = discographyOf(a.artistSlug)?.albums?.find(x => x.title === a.title)
                        const key = `${a.artistSlug}|${a.title}`
                        return (
                            <li key={key}>
                                <Link to={albumPath(a.artistSlug, a.title)} state={{ name: a.artistName }}>
                                    {album?.cover ? <img src={album.cover} alt="" loading="lazy" width="250" height="250" />
                                        : <span className="album-grid__blank" aria-hidden="true">{a.title.slice(0, 1)}</span>}
                                    <span className="album-grid__title">{a.title}</span>
                                    <span className="muted mono text-xs">{[a.artistName, album?.year].filter(Boolean).join(' · ')}</span>
                                </Link>
                                <span className="flex gap-1 mt-1">
                                    <button type="button" className="chip" aria-label={`Play ${a.title}`} disabled={play.loading !== null}
                                        onClick={() => start([a], key)}>{play.loading === key ? '…' : '▶'}</button>
                                    <button type="button" className="chip" aria-label={`Remove ${a.title} from ${list.name}`}
                                        onClick={() => run(() => removeFromAlbumList(list.id, a))}>✕</button>
                                </span>
                            </li>
                        )
                    })}
                </ul>
            )}
        </section>
    )
}
