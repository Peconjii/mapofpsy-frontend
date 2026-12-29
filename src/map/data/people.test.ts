import { describe, expect, it } from 'vitest';
import { people, peopleOf, searchPeople } from './people';
import { data } from './types';

const onMap = new Set(data.genres.flatMap((g) => g.artists));

describe('people behind the projects', () => {
  it('links only to artists of the map, and each person to at least one', () => {
    for (const [slug, person] of Object.entries(people)) {
      const artists = person.projects.flatMap((p) => p.artist ?? []);
      expect(artists.length, slug).toBeGreaterThan(0);
      expect(artists.filter((a) => !onMap.has(a)), slug).toEqual([]);
      expect(person.projects.filter((p) => !p.artist && !p.url?.startsWith('https://www.discogs.com/artist/')), slug).toEqual([]);
    }
  });

  it('knows who is behind an artist', () => {
    expect(peopleOf('Shpongle').map((p) => p.slug)).toContain('simon-posford');
  });

  it('is found by the name of a project too', () => {
    expect(searchPeople('hallucinogen').map((p) => p.slug)).toContain('simon-posford');
    expect(searchPeople('h')).toEqual([]);
  });
});
