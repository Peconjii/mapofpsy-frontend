import { fetchArtistTracks, fetchMainGenres, fetchPlacements } from '../../api/backend.js';
import { data, useMainGenres } from './types';
import { indexMapArtists } from './events';
import { loadAddedGenres } from './addedGenres';
import { setProfileTracks } from './profileTracks';

// Which artists orbit which star comes from the backend, where admins edit it; genres.json only has the
// placements the map started with, and stays the fallback when the backend can't be reached.

let applied = false;
let loading: Promise<void> | null = null;

export const placementsApplied = () => applied;

// The galaxy waits this long at most: a sleeping free-tier backend takes minutes to wake, and the placements in
// genres.json are close enough for that visit
const WAIT_MS = 4000;
const TRACKS_TIMEOUT_MS = 30_000;

/** Loads the placements once and puts them into the map data before the galaxy is drawn */
export function loadPlacements(): Promise<void> {
  if (!loading) {
    // Aborted after WAIT_MS, so a late answer never changes the data under a galaxy that is already drawn
    const signal = AbortSignal.timeout(WAIT_MS);
    // The artists' own tracks: the galaxy waits for them as long as for the rest, but when they come later they
    // still count (a panel reads them when it opens; nothing drawn on the map changes)
    const ownTracks = fetchArtistTracks(AbortSignal.timeout(TRACKS_TIMEOUT_MS)).then(setProfileTracks)
      .catch((err: unknown) => console.warn("Could not load the artists' own tracks", err));
    // The added genres go into the map data first, so the artists orbiting them land there too
    const placed = Promise.all([fetchPlacements(signal), fetchMainGenres(signal), loadAddedGenres()])
      .then(([byGenre, main]: [Record<string, string[]>, Record<string, string>, void]) => {
        for (const genre of data.genres) genre.artists = byGenre[genre.id] ?? [];
        useMainGenres(main);
        indexMapArtists();
      })
      .catch((err: unknown) => console.warn('Could not load map placements, using the ones in genres.json', err));
    loading = Promise.all([placed, Promise.race([ownTracks, new Promise((done) => setTimeout(done, WAIT_MS))])])
      .then(() => {})
      .finally(() => { applied = true; });
  }
  return loading;
}

/** After an admin moved an artist, or an artist changed their tracks: the next visit to the galaxy loads the placements again */
export function reloadPlacementsLater() {
  applied = false;
  loading = null;
}
