import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { addToAlbumList, createAlbumList, fetchAlbumLists, removeFromAlbumList } from '../api/backend.js'
import { errorOf } from './formErrors.js'

const has = (list, album) => Boolean(list?.albums.some(a => a.artistSlug === album.artistSlug && a.title === album.title))

// On an album's page: the heart keeps it in the favorites, "+ Add to a list" puts it on lists the person named
export default function AlbumSave({ album }) {
    const [lists, setLists] = useState(null)
    const [open, setOpen] = useState(false)
    const [name, setName] = useState('')
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const controller = new AbortController()
        fetchAlbumLists(controller.signal).then(setLists).catch(err => !controller.signal.aborted && setError(errorOf(err)))
        return () => controller.abort()
    }, [])

    const favorites = lists?.find(l => l.favorites)
    const own = lists?.filter(l => !l.favorites) ?? []
    const inFavorites = has(favorites, album)

    const run = async (action) => {
        setSaving(true)
        setError('')
        try {
            setLists(await action())
        } catch (err) {
            setError(errorOf(err))
        } finally {
            setSaving(false)
        }
    }
    const toggle = (list) => run(() => (has(list, album) ? removeFromAlbumList : addToAlbumList)(list?.id ?? null, album))
    const create = (e) => {
        e.preventDefault()
        if (!name.trim()) return
        run(async () => {
            const known = new Set(own.map(l => l.id))
            const made = (await createAlbumList(name.trim())).find(l => !l.favorites && !known.has(l.id))
            setName('')
            return addToAlbumList(made.id, album)
        })
    }

    return (
        <div className="mt-3 grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={`btn${inFavorites ? ' is-on' : ''}`} aria-pressed={inFavorites} disabled={!lists || saving}
                    onClick={() => toggle(favorites)}>{inFavorites ? '♥ In your favorites' : '♡ Favorite'}</button>
                <button type="button" className="btn" aria-expanded={open} disabled={!lists} onClick={() => setOpen(o => !o)}>+ Add to a list</button>
                {(inFavorites || own.some(l => has(l, album))) && <Link className="link mono text-xs" to="/favorites/albums">Your albums →</Link>}
            </div>
            {open && (
                <form className="panel grid gap-3" onSubmit={create}>
                    {own.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {own.map(l => (
                                <button key={l.id} type="button" className={`chip${has(l, album) ? ' is-on' : ''}`} aria-pressed={has(l, album)} disabled={saving}
                                    onClick={() => toggle(l)}>{has(l, album) ? '✓ ' : '+ '}{l.name}</button>
                            ))}
                        </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <input className="field w-auto flex-1 min-w-0" value={name} maxLength={60} placeholder="New list, e.g. Sunrise" aria-label="Name of a new list"
                            onChange={(e) => setName(e.target.value)} />
                        <button type="submit" className="btn" disabled={saving || !name.trim()}>Make it and add</button>
                    </div>
                </form>
            )}
            {error && <p className="notice m-0">{error}</p>}
        </div>
    )
}
