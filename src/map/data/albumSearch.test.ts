import { describe, expect, it } from 'vitest';
import { buildAlbumIndex, searchAlbumIndex } from './albumSearch';

const index = buildAlbumIndex([
  { slug: 'lemurians', artist: 'Lemurians', title: 'Animism', year: 2021 },
  { slug: 'daksinamurti', artist: 'Daksinamurti', title: 'Animism', year: 2021 },
  { slug: 'lemurians', artist: 'Lemurians', title: "It's Goaaan", year: 2020 },
  { slug: 'lemurians', artist: 'Lemurians', title: 'Eridian', year: 2022 },
  { slug: 'gong', artist: 'Gong', title: 'Shamal', year: 1975 },
  { slug: 'total-eclipse', artist: 'Total Eclipse', title: 'Tales of the Shaman', year: 2001 },
  { slug: 'x', artist: 'X', title: 'Unashamed', year: 2024 },
  { slug: 'y', artist: 'Ýmir', title: 'Café Noir' },
]);
const titles = (q: string) => searchAlbumIndex(index, q).map((a) => a.title);

describe('album search', () => {
  it('puts titles that start with the query first, then words, then the middle of a word', () => {
    expect(titles('sham')).toEqual(['Shamal', 'Tales of the Shaman', 'Unashamed']);
  });
  it('finds a shared release once, with all its artists', () => {
    const hits = searchAlbumIndex(index, 'animism');
    expect(hits).toHaveLength(1);
    expect(hits[0].artists).toEqual(['Lemurians', 'Daksinamurti']);
  });
  it('ignores case, accents and punctuation', () => {
    expect(titles('ITS goa')).toEqual(["It's Goaaan"]);
    expect(titles('cafe')).toEqual(['Café Noir']);
  });
  it('takes the artist together with the title, not alone', () => {
    expect(titles('lemurians eridian')).toEqual(['Eridian']);
    expect(titles('lemurians')).toEqual([]);
  });
  it('needs two letters', () => {
    expect(titles('e')).toEqual([]);
    expect(titles("'")).toEqual([]);
  });
});
