import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Track } from '../map/data/types';
import { HeartButton } from '../map/components/Playlist';
import { usePlayer } from './PlayerContext';
import { connect, trackKey, widgetSrc, type Controls } from './soundcloud';
import './player.css';

// Minimal typing for the YouTube IFrame Player API (loaded at runtime from youtube.com)
interface YTPlayer {
  loadVideoById: (video: string | { videoId: string; startSeconds?: number }) => void;
  getDuration: () => number;
  getCurrentTime: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  unMute: () => void;
  pauseVideo?: () => void;
  destroy: () => void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: {
    host?: string;
    videoId: string;
    playerVars?: Record<string, number | string>;
    events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void };
  }) => YTPlayer;
}
declare global {
  interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return apiPromise;
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/**
 * A wide seek bar under the video: the video's own bar is too narrow to use on a phone. It follows the track twice a
 * second; dragging it shows the time and jumps there on release.
 */
function SeekBar({ playerRef, trackId }: { playerRef: { current: Controls | null }; trackId: string }) {
  const [time, setTime] = useState({ now: 0, length: 0 });
  const [dragging, setDragging] = useState<number | null>(null);
  useEffect(() => {
    setTime({ now: 0, length: 0 });
    const tick = setInterval(() => {
      const p = playerRef.current;
      if (!p?.getDuration) return;
      try { setTime({ now: p.getCurrentTime() ?? 0, length: p.getDuration() ?? 0 }); } catch { /* not ready yet */ }
    }, 500);
    return () => clearInterval(tick);
  }, [playerRef, trackId]);
  if (!time.length) return null;
  const shown = dragging ?? time.now;
  const jump = (sec: number) => { playerRef.current?.seekTo(sec, true); setTime((t) => ({ ...t, now: sec })); setDragging(null); };
  return (
    <div className="player__seek">
      <span>{clock(shown)}</span>
      <input type="range" min={0} max={Math.floor(time.length)} step={1} value={Math.floor(shown)} aria-label="Jump to a point in the track"
        aria-valuetext={`${clock(shown)} of ${clock(time.length)}`}
        onChange={(e) => setDragging(Number(e.target.value))}
        onPointerUp={(e) => jump(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => jump(Number((e.target as HTMLInputElement).value))} />
      <span>{clock(time.length)}</span>
    </div>
  );
}

// The volume, kept for the next visit (0-100)
const VOLUME_KEY = 'playerVolume';
function savedVolume() {
  try { const v = Number(localStorage.getItem(VOLUME_KEY)); return localStorage.getItem(VOLUME_KEY) != null && v >= 0 && v <= 100 ? v : 100; } catch { return 100; }
}

/**
 * Volume, on computers only (phones use their own buttons): the video's own volume control is fiddly in the small
 * player.
 */
function VolumeBar({ playerRef }: { playerRef: { current: Controls | null } }) {
  const [volume, setVolume] = useState(savedVolume);
  const change = (v: number) => {
    setVolume(v);
    try { localStorage.setItem(VOLUME_KEY, String(v)); } catch { /* only this visit */ }
    try { playerRef.current?.setVolume(v); if (v > 0) playerRef.current?.unMute(); } catch { /* not ready yet */ }
  };
  return (
    <div className="player__volume">
      <span aria-hidden="true">{volume === 0 ? '🔇' : volume < 50 ? '🔉' : '🔊'}</span>
      <input type="range" min={0} max={100} step={5} value={volume} aria-label="Volume" aria-valuetext={`${volume}%`}
        onChange={(e) => change(Number(e.target.value))} />
    </div>
  );
}

const ENDED = 0;
const PLAYING = 1;

// The quiz plays the part before the drop, which tells the genre far better than the intro: from a little before
// the drop admins wrote down (Admin -> Galaxy), or from somewhere between 30% and 60% of a track without one.
const BEFORE_DROP_SECONDS = 9;
const quizStart = (track: Track) => (track.drop != null ? Math.max(0, track.drop - BEFORE_DROP_SECONDS) : null);

/** The site's mini player: drawn once by the app, so it keeps playing from page to page */
export function Player() {
  const { playing: track, hidden, playlist, hasPrev, hasNext, step, play } = usePlayer();
  const onPrev = () => step(-1);
  const onNext = () => step(1);
  const onEnded = () => step(1);
  const onClose = () => play(null);
  // Its genre on the galaxy, for "back to the star" from any page
  const { genre } = usePlayer();
  const wrapRef = useRef<HTMLDivElement>(null);
  // Its height, for what stands on top of it (the galaxy's ship console): the volume and seek rows make it grow
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty('--player-height', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    const watch = new ResizeObserver(set);
    watch.observe(el);
    set();
    return () => { watch.disconnect(); root.style.removeProperty('--player-height'); };
  }, []);
  const playerRef = useRef<YTPlayer | null>(null);
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const id = track?.youtube;
  // A SoundCloud-only track plays in SoundCloud's widget instead (the YouTube player is torn down meanwhile)
  const sc = !id && track?.soundcloud ? track.soundcloud : null;
  const scRef = useRef<Controls | null>(null);
  const scFrameRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    scRef.current = null;
    const frame = scFrameRef.current;
    if (!sc || !frame) return;
    let cancelled = false;
    connect(frame, savedVolume(), () => onEndedRef.current())
      .then((c) => { if (!cancelled) scRef.current = c; })
      .catch(() => { /* the widget still plays; only the seek bar and volume stay off */ });
    return () => { cancelled = true; };
  }, [sc]);
  const controls = sc ? scRef : playerRef;
  const key = trackKey(track);
  // Read when a track loads: a quiz question starts mid-track, everything else from the beginning
  const quizRef = useRef<{ hidden: boolean; track: Track | null }>({ hidden, track });
  quizRef.current = { hidden, track };
  // A quiz track without a written drop jumps to a random point once it plays and its length is known
  const seekOnPlay = useRef(false);

  // One YouTube player for the lifetime of the mini player; new tracks are loaded into it
  useEffect(() => {
    if (!id) return;
    const { hidden: quiz, track: current } = quizRef.current;
    const start = quiz && current ? quizStart(current) : null;
    seekOnPlay.current = quiz && start == null;
    if (playerRef.current) {
      playerRef.current.loadVideoById(start != null ? { videoId: id, startSeconds: start } : id);
      return;
    }
    let cancelled = false;
    loadApi().then((YT) => {
      if (cancelled || !wrapRef.current) return;
      // The API swaps this element for its iframe, so it is created outside React
      const el = document.createElement('div');
      wrapRef.current.appendChild(el);
      playerRef.current = new YT.Player(el, {
        host: 'https://www.youtube-nocookie.com',
        videoId: id,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, ...(start != null ? { start } : {}) },
        events: {
          onReady: () => { try { playerRef.current?.setVolume(savedVolume()); } catch { /* keeps YouTube's */ } },
          onStateChange: (e) => {
            if (e.data === ENDED) onEndedRef.current();
            if (e.data === PLAYING && seekOnPlay.current) {
              seekOnPlay.current = false;
              const length = playerRef.current?.getDuration() ?? 0;
              if (length > 60) playerRef.current?.seekTo(length * (0.3 + Math.random() * 0.3), true);
            }
          },
        },
      });
    });
    return () => { cancelled = true; };
  }, [id]);

  // Tear the player down when the mini player closes
  useEffect(() => {
    if (id) return;
    playerRef.current?.destroy();
    playerRef.current = null;
  }, [id]);
  useEffect(() => () => { playerRef.current?.destroy(); playerRef.current = null; }, []);

  // Phones, pages other than the galaxy: scrolling down shrinks the bar to a small bubble in the corner so it stops
  // covering the list; it stays a bubble until a tap on it opens the bar again
  const [mini, setMini] = useState(false);
  useEffect(() => {
    if (!id) { setMini(false); return; }
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const phone = window.matchMedia('(max-width: 700px)').matches;
      const galaxy = document.documentElement.classList.contains('on-galaxy');
      // The galaxy doesn't scroll: there the bar's ▾ button makes the bubble
      if (galaxy) return;
      // Back at the top it stays a bubble: only a tap on it opens the bar again
      if (!phone) setMini(false);
      else if (y > 40 && y - last > 24) setMini(true);
      // Small moves (a finger resting) change nothing
      if (Math.abs(y - last) > 24) last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [id]);
  // Where the bubble sits: dragged with a finger like a chat head, then it snaps to the nearer side edge.
  // Remembered in this browser; without a spot it sits in the bottom right corner (player.css).
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(() => {
    try { return JSON.parse(localStorage.getItem('player-bubble') ?? 'null'); } catch { return null; }
  });
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const SIZE = 48;
  const MARGIN = 12;
  const keepIn = (x: number, y: number) => ({
    x: Math.min(Math.max(MARGIN, x), window.innerWidth - SIZE - MARGIN),
    y: Math.min(Math.max(MARGIN, y), window.innerHeight - SIZE - MARGIN),
  });
  const onBubbleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - box.left, dy: e.clientY - box.top, sx: e.clientX, sy: e.clientY, moved: false };
  };
  const onBubbleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
    d.moved = true;
    setSpot(keepIn(e.clientX - d.dx, e.clientY - d.dy));
  };
  // The bar ignores taps for a moment after it opens, so a late copy of the bubble's tap can't close or pause it
  const openedAt = useRef(0);
  // Set by the end of a press on the bubble: a drag moves it and must not open the bar
  const lastDragMoved = useRef(false);
  const [opening, setOpening] = useState(false);
  const openFromBubble = () => {
    if (lastDragMoved.current) { lastDragMoved.current = false; return; }
    openedAt.current = Date.now();
    setMini(false);
    // The video is an iframe the page can't stop taps on, so it ignores the pointer for that moment too
    setOpening(true);
    setTimeout(() => setOpening(false), 450);
  };
  const swallowGhostTap = (e: React.SyntheticEvent) => {
    if (Date.now() - openedAt.current < 450) { e.preventDefault(); e.stopPropagation(); }
  };
  const onBubbleUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    lastDragMoved.current = d.moved;
    // A tap opens the bar, but only on the click that ends it (see openFromBubble): opened now, the bar would be
    // under the finger and the phone would hand it the same tap, on the close button or the video (which pauses)
    if (!d.moved) return;
    setSpot((p) => {
      if (!p) return p;
      const snapped = keepIn(p.x + SIZE / 2 < window.innerWidth / 2 ? MARGIN : window.innerWidth, p.y);
      try { localStorage.setItem('player-bubble', JSON.stringify(snapped)); } catch { /* private window */ }
      return snapped;
    });
  };
  const bubbleStyle = mini && spot ? { ...keepIn(spot.x, spot.y) } : null;

  // Opening the ship console or the help panel on a phone shrinks the bar to the bubble so it covers neither
  useEffect(() => {
    const shrink = () => { if (id && window.matchMedia('(max-width: 700px)').matches) setMini(true); };
    window.addEventListener('player:shrink', shrink);
    return () => window.removeEventListener('player:shrink', shrink);
  }, [id]);

  useEffect(() => {
    document.documentElement.classList.toggle('player-mini', mini);
    return () => document.documentElement.classList.remove('player-mini');
  }, [mini]);

  return (
    <section ref={rootRef} className={['player', hidden && 'is-hidden', mini && 'is-mini', opening && 'is-opening', drag.current?.moved && 'is-dragged'].filter(Boolean).join(' ')}
      style={bubbleStyle ? { left: bubbleStyle.x, top: bubbleStyle.y, right: 'auto', bottom: 'auto' } : undefined} aria-label="Player" hidden={!key}
      onClickCapture={mini ? undefined : swallowGhostTap} onPointerUpCapture={mini ? undefined : swallowGhostTap}>
      {key && (
        <div className="player__head">
          {hidden
            ? <span className="player__now">♪ <b>Mystery track</b> · guess the genre</span>
            : (
              <span className="player__now">
                ▶ <b>{track.title}</b> · {track.artist}
                {genre && <Link className="player__star" to={`/?genre=${genre.id}`} title={`Open ${genre.name} on the galaxy`}>✦ {genre.name}</Link>}
              </span>
            )}
          {!hidden && <HeartButton track={track} playlist={playlist} />}
          {(hasPrev || hasNext) && !hidden && (
            <>
              <button onClick={onPrev} disabled={!hasPrev} aria-label="Previous track">⏮</button>
              <button onClick={onNext} disabled={!hasNext} aria-label="Next track">⏭</button>
            </>
          )}
          {!hidden && (
            sc
              ? <a href={sc} target="_blank" rel="noopener noreferrer" title="Open on SoundCloud">↗</a>
              : <a href={`https://www.youtube.com/watch?v=${track.youtube}`} target="_blank" rel="noopener noreferrer" title="Continue on YouTube from here"
                  // YouTube picks up where the site left off, and the site pauses so the track doesn't play twice
                  onClick={(e) => {
                    const p = playerRef.current;
                    let at = 0;
                    try { at = Math.floor(p?.getCurrentTime() ?? 0); p?.pauseVideo?.(); } catch { /* not ready yet */ }
                    e.currentTarget.href = `https://www.youtube.com/watch?v=${track.youtube}${at > 0 ? `&t=${at}s` : ''}`;
                  }}>↗</a>
          )}
          <button className="player__shrink" onClick={() => setMini(true)} aria-label="Shrink the player to a bubble">▾</button>
          {!hidden && !mini && <SeekBar playerRef={controls} trackId={key} />}
          {!mini && <VolumeBar playerRef={controls} />}
          <button onClick={onClose} aria-label="Close player">×</button>
        </div>
      )}
      <div className="player__frame">
        <div ref={wrapRef} className="player__mount" hidden={!!sc} />
        {sc && (
          <div className="player__mount player__mount--sc">
            <iframe key={sc} ref={scFrameRef} src={widgetSrc(sc)} title={`${track?.title ?? 'Track'} on SoundCloud`} allow="autoplay" />
          </div>
        )}
        {hidden && <div className="player__cover" aria-hidden="true"><span>?</span></div>}
      </div>
      {mini && <button type="button" className="player__bubble" aria-label="Open the player (drag to move it)"
        onPointerDown={onBubbleDown} onPointerMove={onBubbleMove} onPointerUp={onBubbleUp}
        onPointerCancel={() => { drag.current = null; }}
        onClick={openFromBubble}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMini(false); } }}><span aria-hidden="true">♪</span></button>}
    </section>
  );
}
