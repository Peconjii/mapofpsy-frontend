import { useEffect, useState } from 'react'
import { fetchLabelReleases, importLabelRelease, saveLabelRelease } from '../api/pages.js'
import AlbumImport from './AlbumImport.jsx'
import AlbumDetails from './AlbumDetails.jsx'
import { albumForm, albumToSave } from './albumForm.js'
import { errorOf } from './formErrors.js'

// The label's owner (or an admin) adds and fixes releases on the label: title, year, type, cover, link, genres and
// tracks. An artist who runs their own page edits their albums themself, so those are only listed.
export default function LabelReleases({ label, crew }) {
    const [releases, setReleases] = useState(null)
    const [open, setOpen] = useState(null) // key of the release being edited, or 'new'
    const [form, setForm] = useState(null)
    const [status, setStatus] = useState({ ok: '', error: '' })
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        const controller = new AbortController()
        fetchLabelReleases(label, controller.signal)
            .then(setReleases)
            .catch(err => { if (!controller.signal.aborted) setStatus({ ok: '', error: errorOf(err, 'Could not load the releases.') }) })
        return () => controller.abort()
    }, [label])

    const keyOf = (r) => `${r.artistSlug}|${r.album.title}`
    const start = (r) => {
        setStatus({ ok: '', error: '' })
        if (r) {
            setOpen(keyOf(r))
            setForm({ artist: r.artist, oldTitle: r.album.title, ...albumForm(r.album) })
        } else {
            setOpen('new')
            setForm({ artist: crew[0] ?? '', oldTitle: null, ...albumForm({ label }) })
        }
    }

    async function save(e) {
        e.preventDefault()
        if (!form.title.trim()) return setStatus({ ok: '', error: 'The release needs a title.' })
        setSaving(true)
        try {
            const saved = await saveLabelRelease(label, form.artist, form.oldTitle, albumToSave({ ...form, label }))
            setReleases(list => [saved, ...(list ?? []).filter(r => form.oldTitle == null || keyOf(r) !== open)]
                .sort((a, b) => (b.album.year ?? 0) - (a.album.year ?? 0)))
            setOpen(null)
            setStatus({ ok: `Saved ${saved.album.title}.`, error: '' })
        } catch (err) {
            setStatus({ ok: '', error: errorOf(err, 'Could not save the release.') })
        } finally {
            setSaving(false)
        }
    }

    const editor = (
        <form className="grid gap-2 mt-2" onSubmit={save}>
            {open === 'new' && (
                <select className="field" aria-label="Artist" value={form?.artist ?? ''} onChange={(e) => setForm(f => ({ ...f, artist: e.target.value }))}>
                    {crew.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
            )}
            {form && (
                <AlbumImport load={(link) => importLabelRelease(label, form.artist, link)}
                    onImported={(album) => setForm(f => ({ ...f, ...albumForm(album), label, genres: f.genres }))} />
            )}
            <div className="flex flex-wrap gap-2">
                <input className="field w-auto flex-1" placeholder="Title" aria-label="Release title" maxLength={200}
                    value={form?.title ?? ''} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} />
                <input className="field w-24" placeholder="Year" aria-label="Release year" inputMode="numeric" maxLength={4}
                    value={form?.year ?? ''} onChange={(e) => setForm(f => ({ ...f, year: e.target.value.replace(/\D/g, '') }))} />
            </div>
            {form && <AlbumDetails album={{ ...form, label }} labelFixed onChange={(a) => setForm(f => ({ ...f, ...a }))} />}
            <div className="flex gap-2">
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
                <button type="button" className="btn btn--ghost" onClick={() => setOpen(null)}>Cancel</button>
            </div>
        </form>
    )

    return (
        <section className="panel mb-4 grid grid-cols-1 gap-3">
            <h2 className="panel__label m-0">Releases on {label}{releases ? ` · ${releases.length}` : ''}</h2>
            <p className="muted text-xs m-0">
                Add or fix releases of your crew on the label: tracks, cover, links and genres. Tip: paste a Deezer, Bandcamp or YouTube playlist link in the editor and the tracks fill in by themselves. Artists who run their own page edit theirs.
            </p>
            {status.ok && <span className="mono text-xs soft" role="status">{status.ok}</span>}
            {status.error && <p className="notice m-0">{status.error}</p>}
            {open === 'new' ? editor : crew.length > 0 && (
                <button type="button" className="btn w-fit" onClick={() => start(null)}>+ Add a release</button>
            )}
            {releases == null ? <p className="muted text-sm m-0">Loading…</p> : (
                <ul className="list-none p-0 m-0">
                    {releases.map(r => (
                        <li key={keyOf(r)} className="label-release">
                            <div className="flex items-center gap-3">
                                <div className="min-w-0 flex-1">
                                    <span className="block truncate">{r.album.title}</span>
                                    <span className="block mono text-xs muted">{[r.artist, r.album.year, r.album.tracks?.length ? `${r.album.tracks.length} track${r.album.tracks.length === 1 ? '' : 's'}` : 'no tracks'].filter(Boolean).join(' · ')}</span>
                                </div>
                                {r.owned
                                    ? <span className="mono text-xs muted shrink-0">the artist edits it</span>
                                    : open !== keyOf(r) && <button type="button" className="btn btn--ghost shrink-0" onClick={() => start(r)}>Edit</button>}
                            </div>
                            {open === keyOf(r) && editor}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
