import { youtubeIdOf } from '../utils/youtube.js'
import { soundcloudUrlOf } from '../player/soundcloud'

export const RELEASE_TYPES = [['album', 'Album'], ['ep', 'EP'], ['single', 'Single'], ['compilation', 'Compilation'], ['live', 'Live']]
export const MAX_ALBUM_GENRES = 5
export const MAX_TRACKS = 60

// An album as the form keeps it (empty strings for inputs) and as it is saved (nulls, ids only)
export const albumForm = (a = {}) => ({
    title: a.title ?? '', year: a.year ?? '', type: a.type ?? '', label: a.label ?? '', cover: a.cover ?? '', link: a.link ?? '',
    genres: a.genres ?? [], tracks: (a.tracks ?? []).map(t => ({ ...t, youtube: t.youtube ?? '', soundcloud: t.soundcloud ?? '' })),
})

export function albumToSave(a) {
    const text = (v) => (v ?? '').trim() || null
    return {
        title: a.title.trim(), year: a.year === '' ? null : Number(a.year), type: text(a.type), label: text(a.label),
        cover: text(a.cover), link: text(a.link), genres: a.genres,
        tracks: a.tracks.filter(t => t.title.trim()).map(t => ({
            title: t.title.trim(), length: t.length ?? null, artists: t.artists ?? null,
            youtube: youtubeIdOf(t.youtube), soundcloud: soundcloudUrlOf(t.soundcloud),
        })),
    }
}

