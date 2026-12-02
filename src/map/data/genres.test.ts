import { describe, expect, it } from 'vitest';
import raw from './genres.json';
import festivalsRaw from './festivals.json';
import checks from './checks.json';

// Hand-written galaxy data: the mistakes a quick edit makes (a typo in an id, a track twice, a range upside down)
// show up here instead of as a broken star on the site
type G = { id: string; name: string; bpm: number[]; bpmOpen?: boolean; artists: string[]; festivals: string[];
  tracks: { artist: string; title: string; youtube?: string; year?: number }[] };
const genres = (raw as unknown as { genres: G[]; links: string[][] }).genres;
const links = (raw as unknown as { links: string[][] }).links;
const ids = new Set(genres.map((g) => g.id));
const festivals = festivalsRaw as unknown as { id: string; genres: string[] }[];

describe('genres.json', () => {
  it('has unique genre ids', () => {
    expect(ids.size).toBe(genres.length);
  });

  it.each(genres.map((g) => [g.id, g]))('%s: tempo range low to high, a whole number of BPM', (_, g) => {
    const [lo, hi] = (g as G).bpm;
    expect(lo).toBeLessThan(hi);
    expect(Number.isInteger(lo) && Number.isInteger(hi)).toBe(true);
    if ((g as G).bpmOpen !== undefined) expect(typeof (g as G).bpmOpen).toBe('boolean');
  });

  it.each(genres.map((g) => [g.id, g]))('%s: each artist and each video once', (_, g) => {
    const { artists, tracks } = g as G;
    expect(new Set(artists).size).toBe(artists.length);
    const videos = tracks.map((t) => t.youtube).filter(Boolean);
    expect(new Set(videos).size).toBe(videos.length);
  });

  it('only uses YouTube ids that look like YouTube ids', () => {
    const bad = genres.flatMap((g) => g.tracks.filter((t) => t.youtube && !/^[\w-]{11}$/.test(t.youtube))
      .map((t) => `${g.id}: ${t.artist} – ${t.title} (${t.youtube})`));
    expect(bad).toEqual([]);
  });

  it('links and festival stations point at genres that exist', () => {
    expect(links.flat().filter((id) => !ids.has(id))).toEqual([]);
    expect(festivals.flatMap((f) => f.genres.filter((id) => !ids.has(id)).map((id) => `${f.id} → ${id}`))).toEqual([]);
  });

  it('ties Masters of Puppets and MoDem to Experimental', () => {
    for (const id of ['mop', 'modem']) expect(festivals.find((f) => f.id === id)!.genres).toContain('experimental');
  });

  it('has Experimental between Dark psy and Psycore, with an open tempo range', () => {
    const exp = genres.find((g) => g.id === 'experimental')!;
    expect(exp.bpmOpen).toBe(true);
    expect(links).toContainEqual(['dark', 'experimental']);
    expect(links).toContainEqual(['psycore', 'experimental']);
    expect(links.some((l) => l.includes('experimental') && l.includes('suomi'))).toBe(false);
  });
});

describe('checks.json (from scripts/check-galaxy.py)', () => {
  const all = checks as unknown as { checkedAt: string; genres: Record<string, { bpm?: { checked: number; inRange: number } }> };
  it('only talks about genres on the map, with sane counts', () => {
    expect(Object.keys(all.genres).filter((id) => !ids.has(id))).toEqual([]);
    for (const r of Object.values(all.genres)) if (r.bpm) expect(r.bpm.inRange).toBeLessThanOrEqual(r.bpm.checked);
    expect(all.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
