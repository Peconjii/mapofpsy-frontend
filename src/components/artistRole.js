import { artists as mapProfiles, data, labelsOfArtist, tracksOfArtist } from '../map/data/types'
import { artistSlug, mapArtistBySlug } from '../map/data/events'

// An artist's main role. It is only a label and a filter: every artist gets the same profile options.
// Producer is the stronger role: a producer shows as one, and counts as a DJ too (see matchesRole).
export const ROLES = [
    { value: 'DJ', label: 'DJ' },
    { value: 'PRODUCER', label: 'Producer' },
    { value: 'LIVE', label: 'Live act' },
]
export const ROLE_LABELS = Object.fromEntries(ROLES.map(r => [r.value, r.label]))

/** Whether an artist with this role shows under a role filter: every producer also plays DJ sets, not every DJ produces */
export function matchesRole(role, filter) {
    return role === filter || (filter === 'DJ' && role === 'PRODUCER')
}

/**
 * The role the artist picked, or a careful guess when they didn't: a producer only with releases (albums or a label
 * on the map, or a key track on the map: everyone with tracks there produces), a live act when most of their line-ups say "live", else a DJ.
 * Returns { role, guessed }.
 */
export function roleOf(artist) {
    if (artist.role) return { role: artist.role, guessed: false }
    const mapName = mapArtistBySlug(artist.slug)?.name
    const hasReleases = mapName && ((mapProfiles[mapName]?.albums?.length ?? 0) > 0 || labelsOfArtist(mapName).length > 0 || tracksOfArtist(mapName).length > 0)
    if (hasReleases) return { role: 'PRODUCER', guessed: true }
    if ((artist.liveShare ?? 0) >= 0.5) return { role: 'LIVE', guessed: true }
    return { role: 'DJ', guessed: true }
}

/** Map artists with key tracks: producers (so DJs too) even with no upcoming gig. Matched by name like the search. */
export function mapProducers(search = '') {
    const needle = search.trim().toLowerCase()
    const names = [...new Set(data.genres.flatMap(g => g.artists))]
    return names
        .filter(name => (!needle || name.toLowerCase().includes(needle)) && tracksOfArtist(name).length > 0)
        .sort((a, b) => a.localeCompare(b))
        .map(name => ({ name, slug: artistSlug(name) }))
}
