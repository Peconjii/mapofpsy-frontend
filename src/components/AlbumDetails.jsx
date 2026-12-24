import { AddGenre, GenreChip } from './AdminParts'
import { MAX_ALBUM_GENRES, MAX_TRACKS, RELEASE_TYPES } from './albumForm.js'

/** The details of one album under its title: type, label, cover, where to listen, genres and the track list */
export default function AlbumDetails({ album, onChange, labelFixed = false }) {
    const set = (field, value) => onChange({ ...album, [field]: value })
    const setTrack = (i, field, value) => set('tracks', album.tracks.map((t, j) => (j === i ? { ...t, [field]: value } : t)))
    return (
        <details className="album-details">
            <summary className="mono text-xs muted cursor-pointer">
                Details{album.tracks.length > 0 && ` · ${album.tracks.length} tracks`}{album.genres.length > 0 && ` · ${album.genres.length} genres`}
            </summary>
            <div className="grid gap-2 mt-2">
                <div className="flex flex-wrap gap-2">
                    <select className="field w-auto" aria-label="Release type" value={album.type} onChange={(e) => set('type', e.target.value)}>
                        <option value="">Type…</option>
                        {RELEASE_TYPES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select>
                    <input className="field w-auto flex-1" placeholder="Label (e.g. Iboga Records)" aria-label="Label" maxLength={200}
                        value={album.label} readOnly={labelFixed} onChange={(e) => set('label', e.target.value)} />
                </div>
                <input className="field" placeholder="Cover image link (https://…)" aria-label="Cover image link" maxLength={500}
                    value={album.cover} onChange={(e) => set('cover', e.target.value)} />
                <input className="field" placeholder="Where to listen: YouTube playlist, Bandcamp, Deezer… (https://…)" aria-label="Listen link" maxLength={500}
                    value={album.link} onChange={(e) => set('link', e.target.value)} />
                <div className="flex flex-wrap items-center gap-2">
                    <span className="muted text-sm">Genres of this release:</span>
                    {album.genres.map(id => (
                        <GenreChip key={id} id={id} onRemove={() => set('genres', album.genres.filter(g => g !== id))} />
                    ))}
                    {album.genres.length < MAX_ALBUM_GENRES && (
                        <AddGenre exclude={album.genres} onAdd={(id) => set('genres', [...album.genres, id])} />
                    )}
                </div>
                <p className="muted text-xs m-0">Any star of the galaxy, also ones you aren&apos;t on: it shows how your sound moved over the years.</p>
                <span className="muted text-sm">Tracks</span>
                {album.tracks.map((track, i) => (
                    // Phone: number, title and ✕ on one line, the YouTube and SoundCloud links under the title; wider screens: one row
                    <div key={i} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-2 sm:flex">
                        <span className="mono text-xs muted w-6 self-center">{i + 1}.</span>
                        <input className="field w-auto min-w-0 flex-1" placeholder="Track title" aria-label={`Track ${i + 1} title`} maxLength={200}
                            value={track.title} onChange={(e) => setTrack(i, 'title', e.target.value)} />
                        <input className="field col-start-2 row-start-2 sm:w-48" placeholder="YouTube link" aria-label={`Track ${i + 1} YouTube`}
                            value={track.youtube} onChange={(e) => setTrack(i, 'youtube', e.target.value)} />
                        <input className="field col-start-2 row-start-3 sm:w-48" placeholder="SoundCloud link" aria-label={`Track ${i + 1} SoundCloud`}
                            maxLength={300} value={track.soundcloud ?? ''} onChange={(e) => setTrack(i, 'soundcloud', e.target.value)} />
                        <button type="button" className="btn btn--ghost col-start-3 row-start-1" aria-label={`Remove track ${i + 1}`}
                            onClick={() => set('tracks', album.tracks.filter((_, j) => j !== i))}>✕</button>
                    </div>
                ))}
                {album.tracks.length < MAX_TRACKS && (
                    <button type="button" className="btn w-fit" onClick={() => set('tracks', [...album.tracks, { title: '', youtube: '', soundcloud: '' }])}>+ Add track</button>
                )}
            </div>
        </details>
    )
}
