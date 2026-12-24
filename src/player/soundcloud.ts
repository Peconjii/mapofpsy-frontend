import type { Track } from '../map/data/types';

// SoundCloud next to YouTube: some artists are only there. Its official widget (an iframe plus a small script) plays
// a track from its public link, with no API key, and tells the page where it is, so the mini player keeps its seek
// bar, volume and "next track when it ends".

/** What tells two tracks apart in the player: the YouTube video, or the SoundCloud page */
export const trackKey = (t: Track | null | undefined) => t?.youtube ?? t?.soundcloud ?? null;

/** A SoundCloud track page (soundcloud.com/artist/track), cleaned of tracking bits; null for anything else */
export function soundcloudUrlOf(text: string | null | undefined): string | null {
  if (!text) return null;
  try {
    const url = new URL(text.trim());
    const host = url.hostname.replace(/^(www|m)\./, '');
    const parts = url.pathname.split('/').filter(Boolean);
    // An artist's own page (one part) or their sets and likes aren't a track
    if (host !== 'soundcloud.com' || parts.length < 2 || ['sets', 'likes', 'tracks', 'albums', 'reposts'].includes(parts[1])) return null;
    return `https://soundcloud.com/${parts.join('/')}`;
  } catch {
    return null;
  }
}

/** The widget's address for a track: it starts at once and shows the artwork */
export const widgetSrc = (url: string) =>
  `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&auto_play=true&visual=true&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false`;

// Minimal typing for the SoundCloud Widget API (loaded at runtime from w.soundcloud.com)
interface SCWidget {
  bind: (event: string, cb: (e?: { currentPosition?: number }) => void) => void;
  getDuration: (cb: (ms: number) => void) => void;
  seekTo: (ms: number) => void;
  setVolume: (v: number) => void;
}
declare global {
  interface Window { SC?: { Widget: ((el: HTMLIFrameElement) => SCWidget) & { Events: Record<string, string> } } }
}

let apiPromise: Promise<NonNullable<Window['SC']>> | null = null;
function loadApi() {
  if (window.SC?.Widget) return Promise.resolve(window.SC);
  apiPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://w.soundcloud.com/player/api.js';
    s.onload = () => (window.SC ? resolve(window.SC) : reject(new Error('SoundCloud widget missing')));
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return apiPromise;
}

/** The same few controls the mini player uses on YouTube, in seconds and 0-100 */
export interface Controls {
  getDuration: () => number;
  getCurrentTime: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  unMute: () => void;
}

/** Wires a SoundCloud iframe: its length and position are kept here, since the widget only answers asynchronously */
export function connect(frame: HTMLIFrameElement, volume: number, onEnded: () => void): Promise<Controls> {
  return loadApi().then((SC) => {
    const widget = SC.Widget(frame);
    let length = 0;
    let now = 0;
    widget.bind(SC.Widget.Events.READY, () => {
      widget.setVolume(volume);
      widget.getDuration((ms) => { length = ms / 1000; });
    });
    widget.bind(SC.Widget.Events.PLAY_PROGRESS, (e) => {
      now = (e?.currentPosition ?? 0) / 1000;
      if (!length) widget.getDuration((ms) => { length = ms / 1000; });
    });
    widget.bind(SC.Widget.Events.FINISH, onEnded);
    return {
      getDuration: () => length,
      getCurrentTime: () => now,
      seekTo: (seconds) => { now = seconds; widget.seekTo(seconds * 1000); },
      setVolume: (v) => widget.setVolume(v),
      unMute: () => {},
    };
  });
}
