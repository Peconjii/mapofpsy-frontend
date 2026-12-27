import { fetchDiscography, fetchFestivalSets } from '../../api/backend.js';
import { appearances, artists, data, type Appearance, type ArtistProfile } from './types';
import { artistSlug, mapArtistBySlug } from './events';

// Artists' albums, country and first year, and the sets they played at festival stations, from the backend (the
// artists and festivals edit them there); artists.json and appearances.json are what the map started with and stay
// the fallback when the backend can't be reached. Loaded once when the site opens; pages that show them wait for it.

interface DbAlbum {
  title: string; year: number | null; type: string | null; label: string | null; cover: string | null; link: string | null;
  genres: string[] | null;
}
interface Discography { country: string | null; since: number | null; albums: DbAlbum[] }

// The database keeps the type as an id ("ep"); the pages show its name ("EP")
const TYPE_NAMES: Record<string, string> = { album: 'Album', ep: 'EP', single: 'Single', compilation: 'Compilation', live: 'Live' };

// Only what the database has: an empty field there leaves the file's value (merged below)
function fromDb(a: DbAlbum): ArtistProfile['albums'][number] {
  const out: ArtistProfile['albums'][number] = { title: a.title };
  if (a.year != null) out.year = a.year;
  if (a.type) out.type = TYPE_NAMES[a.type] ?? a.type;
  if (a.label) out.label = a.label;
  if (a.cover) out.cover = a.cover;
  if (a.link) {
    if (/youtu\.?be/i.test(a.link)) out.youtube = a.link;
    else out.url = a.link;
  }
  if (a.genres?.length) out.genres = a.genres;
  return out;
}
interface FestivalSet { artistSlug: string; artist: string; festivalId: string; festival: string; year: number | null; url: string | null }

const WAIT_MS = 4000;
let loading: Promise<void> | null = null;
const bySlug = new Map<string, ArtistProfile>();

const toProfile = (d: Discography): ArtistProfile => ({
  country: d.country ?? undefined,
  since: d.since ?? undefined,
  albums: d.albums.map(fromDb),
});

/** An artist's country, first year and albums by slug: also artists who aren't on the map */
export function discographyOf(slug: string): ArtistProfile | undefined {
  return bySlug.get(slug);
}

/** Goes up when the albums change, so what is made from them (the search index) is made again */
let version = 0;
export const albumsVersion = () => version;

/** Every artist's albums; the bundled ones until (or when) the backend can't be reached */
export function allAlbums(): { slug: string; artist: string; title: string; year?: number }[] {
  const from: [string, string, ArtistProfile][] = bySlug.size > 0
    ? [...bySlug].map(([slug, p]) => [slug, mapArtistBySlug(slug)?.name ?? slug.replace(/-/g, ' '), p])
    : Object.entries(artists).map(([name, p]) => [artistSlug(name), name, p]);
  return from.flatMap(([slug, artist, p]) => (p.albums ?? []).map((a) => ({ slug, artist, title: a.title, year: a.year })));
}

const youtubeId = (url: string | null) => url?.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/)?.[1];

export function loadDiscography(): Promise<void> {
  loading ??= Promise.all([fetchDiscography(AbortSignal.timeout(WAIT_MS)), fetchFestivalSets(AbortSignal.timeout(WAIT_MS))])
    .then(([disco, sets]: [Record<string, Discography>, FestivalSet[]]) => {
      // The map knows artists by name: each map artist gets the discography of their slug
      const mapNames = new Map<string, string>();
      for (const g of data.genres) for (const a of g.artists) mapNames.set(artistSlug(a), a);
      for (const name of Object.keys(artists)) mapNames.set(artistSlug(name), name);
      for (const [slug, d] of Object.entries(disco)) {
        const profile = toProfile(d);
        bySlug.set(slug, profile);
        const name = mapNames.get(slug);
        if (name) {
          // The database has the albums (artists and admins edit them); the file adds what only it has: the checked
          // links, labels and Wikipedia intro, and each album's type and label
          const file = artists[name];
          const key = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
          const extra = new Map((file?.albums ?? []).map((a) => [key(a.title), a]));
          profile.albums = profile.albums.map((a) => ({ ...extra.get(key(a.title)), ...a }));
          artists[name] = { ...profile, country: profile.country ?? file?.country, since: profile.since ?? file?.since, links: file?.links, labels: file?.labels, wiki: file?.wiki, about: file?.about, photo: file?.photo, sources: file?.sources };
          bySlug.set(slug, artists[name]);
        }
      }
      version++;
      // The sets replace the bundled ones as a whole: what an artist or festival took out is gone
      for (const key of Object.keys(appearances)) delete appearances[key];
      for (const s of sets) {
        const name = mapNames.get(s.artistSlug) ?? s.artist;
        const video = youtubeId(s.url);
        const set: Appearance = {
          festival: s.festivalId,
          title: `${name} – ${s.festival}${s.year ? ` ${s.year}` : ''}`,
          ...(video ? { video } : {}),
          ...(s.year ? { year: s.year } : {}),
          ...(!video && s.url ? { url: s.url } : {}),
        };
        (appearances[name] ??= []).push(set);
      }
    })
    .catch((err: unknown) => console.warn('Could not load the albums and festival sets, using the bundled ones', err));
  return loading;
}

/** After an artist or festival saved: the next page that shows them loads them again */
export function reloadDiscographyLater() {
  loading = null;
}
