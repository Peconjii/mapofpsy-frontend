import { useState } from 'react'
import { errorOf } from './formErrors.js'

/**
 * "Import from a link": the artist pastes one album (Deezer, Bandcamp, a YouTube or YouTube Music playlist) and the
 * server fills in its tracks, label, year and cover, with a YouTube video per track where it finds one. It lands in
 * the list above for a check; the artist still presses Save.
 */
export default function AlbumImport({ load, onImported }) {
    const [link, setLink] = useState('')
    const [state, setState] = useState({ busy: false, note: '', error: '' })
    // Not a <form>: the Albums part around it is one, and Enter here must import, not save the part
    const run = async () => {
        if (!link.trim()) return
        setState({ busy: true, note: '', error: '' })
        try {
            const album = await load(link.trim())
            onImported(album)
            const playable = album.tracks.filter(t => t.youtube).length
            setState({ busy: false, error: '', note: `✓ "${album.title}": ${album.tracks.length} track${album.tracks.length === 1 ? "" : "s"}` +
                (playable ? `, ${playable} with a video` : '') + '. Check it, then press Save.' })
            setLink('')
        } catch (err) {
            setState({ busy: false, note: '', error: errorOf(err, 'Could not read that link.') })
        }
    }
    return (
        <div className="grid gap-1 border border-dashed border-[var(--accent)] p-2">
            <span className="mono text-xs" style={{ color: 'var(--accent)' }}>⚡ No typing: paste a link, we fill in the tracks</span>
            <span className="muted text-xs">
                Copy the album or playlist link from Deezer, Bandcamp, YouTube or YouTube Music and press Import. Title, year,
                cover and every track (with its YouTube video where we find one) are filled in for you to check.
            </span>
            <div className="flex flex-wrap gap-2">
                <input className="field w-auto flex-1" type="url" placeholder="https://www.deezer.com/album/…" aria-label="Album link"
                    value={link} onChange={(e) => setLink(e.target.value)} disabled={state.busy}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); run() } }} />
                <button type="button" className="btn" onClick={run} disabled={state.busy || !link.trim()}>{state.busy ? 'Reading…' : '↓ Import'}</button>
            </div>
            {state.note && <p className="mono text-xs m-0" style={{ color: 'var(--accent)' }} role="status">{state.note}</p>}
            {state.error && <p className="notice m-0" role="alert">{state.error}</p>}
        </div>
    )
}
