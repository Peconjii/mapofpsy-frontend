import peopleRaw from './people.json';

/** One project of a person: `artist` when it is on the map (its name there), otherwise a link to it on Discogs */
export interface PersonProject {
  artist?: string;
  name?: string;
  url?: string;
}

/** A person behind more than a name on a line-up: from Discogs, checked by its artist ids (scripts: people.py) */
export interface Person {
  name: string;
  url: string;
  projects: PersonProject[];
}

/** By slug, the address of their page: /people/simon-posford */
export const people = peopleRaw as Record<string, Person>;

const byArtist = new Map<string, { slug: string; person: Person }[]>();
for (const [slug, person] of Object.entries(people)) {
  for (const project of person.projects) {
    if (!project.artist) continue;
    if (!byArtist.has(project.artist)) byArtist.set(project.artist, []);
    byArtist.get(project.artist)!.push({ slug, person });
  }
}

/** The people who are or were behind an artist of the map */
export const peopleOf = (artist: string) =>
  [...(byArtist.get(artist) ?? [])].sort((a, b) => a.person.name.localeCompare(b.person.name));

/** By name or by any of their projects: "raja ram" finds Ron Rothfield */
export const searchPeople = (text: string) => {
  const term = text.trim().toLowerCase();
  if (term.length < 2) return [];
  return Object.entries(people).filter(([, p]) => p.name.toLowerCase().includes(term)
    || p.projects.some((x) => (x.artist ?? x.name)?.toLowerCase().includes(term))).map(([slug, person]) => ({ slug, person }));
};
