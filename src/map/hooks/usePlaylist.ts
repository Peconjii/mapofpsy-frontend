import { useEffect, useState } from 'react';
import type { Track } from '../data/types';
import { trackKey } from '../../player/soundcloud';

const KEY = 'map-of-psy.playlist';

function load(): Track[] {
  try {
    const raw = localStorage.getItem(KEY);
    const items = raw ? (JSON.parse(raw) as Track[]) : [];
    return Array.isArray(items) ? items.filter((t) => t && trackKey(t) && t.title) : [];
  } catch {
    return [];
  }
}

export interface PlaylistApi {
  items: Track[];
  has: (t: Track) => boolean;
  toggle: (t: Track) => void;
  remove: (t: Track) => void;
  clear: () => void;
}

/** Saved tracks, kept in this browser only (localStorage) */
export function usePlaylist(): PlaylistApi {
  const [items, setItems] = useState<Track[]>(load);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage blocked: keep it in memory */ }
  }, [items]);
  const has = (t: Track) => items.some((x) => trackKey(x) === trackKey(t));
  const remove = (t: Track) => setItems((xs) => xs.filter((x) => trackKey(x) !== trackKey(t)));
  return {
    items,
    has,
    toggle: (t) => (has(t) ? remove(t) : setItems((xs) => [...xs, { artist: t.artist, title: t.title, year: t.year, ...(t.youtube ? { youtube: t.youtube } : { soundcloud: t.soundcloud }) }])),
    remove,
    clear: () => setItems([]),
  };
}
