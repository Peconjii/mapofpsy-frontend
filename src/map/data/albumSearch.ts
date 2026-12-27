import { albumsVersion, allAlbums } from './discography';

// Search in the artists' albums. All of them are already in the browser (discography.ts), so it is a plain pass over
// a few thousand titles: well under a millisecond or two per letter, and it finds a word anywhere in the title.

export interface AlbumSource { slug: string; artist: string; title: string; year?: number }
/** One album: a release that several artists list (a split EP, a compilation) is found once, with all of them */
export interface AlbumHit { slug: string; artists: string[]; title: string; year?: number }
interface Entry { album: AlbumHit; title: string; all: string }

/** "It's Goaaan (Vol. 2)" -> "its goaaan vol 2": accents, case and punctuation don't matter */
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function buildAlbumIndex(albums: AlbumSource[]): Entry[] {
  const byKey = new Map<string, AlbumHit>();
  for (const { slug, artist, title, year } of albums) {
    const key = `${norm(title) || title}|${year ?? ''}`;
    const same = byKey.get(key);
    if (!same) byKey.set(key, { slug, artists: [artist], title, year });
    else if (!same.artists.includes(artist)) same.artists.push(artist);
  }
  return [...byKey.values()].map((album) => {
    const title = norm(album.title);
    return { album, title, all: `${title} ${norm(album.artists.join(' '))}` };
  });
}

/**
 * Albums with every word of the query in the title or the artist, at least one of them in the title ("lemurians
 * eridian" works, "lemurians" alone is the artist's search). Titles that start with the query come first, then a word
 * that starts with it, then the rest; newest first among equals.
 */
export function searchAlbumIndex(index: Entry[], query: string): AlbumHit[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const words = q.split(' ');
  const found: { album: AlbumHit; rank: number }[] = [];
  for (const { album, title, all } of index) {
    if (!words.every((w) => all.includes(w)) || !words.some((w) => title.includes(w))) continue;
    const rank = title.startsWith(q) ? 0 : ` ${title}`.includes(` ${q}`) ? 1 : title.includes(q) ? 2 : 3;
    found.push({ album, rank });
  }
  return found
    .sort((a, b) => a.rank - b.rank || (b.album.year ?? 0) - (a.album.year ?? 0) || a.album.title.localeCompare(b.album.title))
    .map((f) => f.album);
}

let index: Entry[] = [];
let builtFor = -1;

export function searchAlbums(query: string): AlbumHit[] {
  if (builtFor !== albumsVersion()) {
    index = buildAlbumIndex(allAlbums());
    builtFor = albumsVersion();
  }
  return searchAlbumIndex(index, query);
}
