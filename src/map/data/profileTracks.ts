import { youtubeIdOf } from '../../utils/youtube.js';
import { soundcloudUrlOf, trackKey } from '../../player/soundcloud';
import { orbitingArtists, tracksOfArtist, type Genre, type Track } from './types';

// The tracks artists put on their own profile, shown on their star and satellite next to the key tracks. Kept apart
// from the key tracks: those are picked by admins and feed the quiz, the tours and "surprise me".

let byArtist: Record<string, Track[]> = {};

/** Puts the backend's answer in place, with only the links the player can play (YouTube and SoundCloud tracks) */
export function setProfileTracks(answer: Record<string, { title: string; url: string }[]>) {
  byArtist = Object.fromEntries(Object.entries(answer).map(([artist, tracks]) => [artist, tracks.flatMap(({ title, url }): Track[] => {
    const youtube = youtubeIdOf(url);
    if (youtube) return [{ artist, title, youtube }];
    const soundcloud = soundcloudUrlOf(url);
    return soundcloud ? [{ artist, title, soundcloud }] : [];
  })]));
}

// Without the tracks that are in the other list already: the same video, or the same title by that artist
function withoutThoseIn(list: Track[], tracks: Track[]) {
  const name = (t: Track) => `${t.artist}|${t.title}`.toLowerCase();
  const keys = new Set(list.map(trackKey));
  const names = new Set(list.map(name));
  return tracks.filter((t) => !keys.has(trackKey(t)) && !names.has(name(t)));
}

/** An artist's tracks for their panel: the key tracks they are in, then the ones from their profile */
export function allTracksOfArtist(artist: string): Track[] {
  const key = tracksOfArtist(artist);
  return [...key, ...withoutThoseIn(key, byArtist[artist] ?? [])];
}

/** The profile tracks of the artists orbiting this star that aren't among its key tracks */
export const profileTracksOf = (genre: Genre): Track[] =>
  withoutThoseIn(genre.tracks, orbitingArtists(genre).flatMap((artist) => byArtist[artist] ?? []));
