import { fetchArtistDiscography } from './api/backend.js'
import { artistSlug } from './map/data/events'
import { trackKey } from './player/soundcloud'

// The tracks of an album come from the database (the artist edits them); the files made by the maintenance script
// album-tracks.py (public/albums/<artist>.json) fill in an album the database has no tracks for.

/** The artist's file of tracks: { [album slug]: details }, empty when there is none */
export const loadAlbumFile = (slug) => fetch(`/albums/${slug}.json`).then(r => (r.ok ? r.json() : {})).catch(() => ({}))

/** One album's details with its tracks, from the file and the database's albums, or undefined */
export function albumDetails(file, dbAlbums, albumSlug) {
    const fromFile = file?.[albumSlug] ?? Object.entries(file ?? {}).find(([, v]) => artistSlug(v.title) === albumSlug)?.[1]
    const fromDb = dbAlbums.find(a => artistSlug(a.title) === albumSlug)
    // The database doesn't keep a track's Deezer page, so a track without a video takes it from the file (by title)
    const deezerOf = new Map((fromFile?.tracks ?? []).map(t => [artistSlug(t.title), t.deezer]))
    return fromDb?.tracks?.length
        ? { ...fromFile, tracks: fromDb.tracks.map(t => ({ ...t, deezer: deezerOf.get(artistSlug(t.title)) })) }
        : fromFile
}

/** The album's playable tracks as the player knows them, in order: from YouTube, else from SoundCloud */
export const albumQueue = (details, artistName) => (details?.tracks ?? []).filter(t => trackKey(t))
    .map(t => ({ artist: t.artists?.join(', ') || artistName, title: t.title, youtube: t.youtube || undefined, soundcloud: t.youtube ? undefined : t.soundcloud }))

/** The playable tracks of several albums ({ artistSlug, artistName, title }), one album after another */
export async function queueOfAlbums(albums) {
    const slugs = [...new Set(albums.map(a => a.artistSlug))]
    const loaded = new Map(await Promise.all(slugs.map(async slug => [slug, await Promise.all([
        loadAlbumFile(slug), fetchArtistDiscography(slug).then(d => d.albums ?? []).catch(() => []),
    ])])))
    const seen = new Set()
    return albums.flatMap(a => albumQueue(albumDetails(...loaded.get(a.artistSlug), artistSlug(a.title)), a.artistName))
        // The player finds its place by the track, so a track on two of the albums plays once
        .filter(t => !seen.has(trackKey(t)) && seen.add(trackKey(t)))
}
