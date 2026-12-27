import { GUIDE_EVENTS } from '../quickGuide.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useFollows } from '../context/FollowsContext';
import { setReducedMotion, useReducedMotion } from '../motion.js';
import { shareGalaxyYear } from '../galaxyYear.js';
import { fetchEventDetails, fetchLabelPage } from '../api/backend.js';
import './map.css';
import { Galaxy, type CrewMember, type Focus, type ViewBounds } from './galaxy/Galaxy';
import { Cockpit } from './components/Cockpit';
import { Panel } from './components/Panel';
import { usePlayer } from '../player/PlayerContext';
import { Search } from './components/Search';
import { ToursMenu, TourBar } from './components/Tours';
import { Quiz } from './components/Quiz';
import { Compare } from './components/Compare';
import { PlaylistMenu } from './components/Playlist';
import { LabelsMenu } from './components/LabelsMenu';
import { FleetPanel } from './components/FleetPanel';
import { loadPlacements, placementsApplied } from './data/placements';
import { loadMapExtras, mapExtrasApplied } from './data/extras';
import { contentApplied, loadContent } from './data/content';
import { loadDiscography } from './data/discography';
import { fetchMapEvents, fetchMapFestivals, mapArtistBySlug, withFestivals, type Boarded, type EventPeriod, type MapEvent } from './data/events';
import { withRetries } from './data/retry';
import { buildLiveFleets, fetchMapTimetables, type Timetable } from './data/liveFleet';
import {
  data, festivalById, genreById, genresOfArtist, genresOfLabel, genresOfTrack, labels, mainGenreOf, randomTrack, stopTrack, type Tour, type Track,
} from './data/types';

const MIN_YEAR = 1965;
const MAX_YEAR = new Date().getFullYear();

/** Shareable links: ?genre=forest&artist=Derango opens the map on that system */
function readUrl() {
  const q = new URLSearchParams(window.location.search);
  const genre = q.get('genre');
  const artist = q.get('artist');
  const festival = q.get('festival');
  const label = q.get('label');
  const ship = Number(q.get('ship'));
  return {
    genre: genre && genreById[genre] ? genre : null,
    artist: genre && artist && genresOfArtist(artist).some((g) => g.id === genre) ? artist : null,
    festival: festival && festivalById[festival] ? festival : null,
    label: label && labels[label] ? label : null,
    // ?ship=118452 opens that event's ship once the events are loaded
    ship: Number.isInteger(ship) && ship > 0 ? ship : null,
  };
}

/** The home page: waits for the artist placements and the added labels and festivals, then draws the galaxy */
export default function MapHome() {
  const [ready, setReady] = useState(() => placementsApplied() && mapExtrasApplied() && contentApplied());
  useEffect(() => {
    if (!ready) Promise.all([loadPlacements(), loadMapExtras(), loadContent(), loadDiscography()]).then(() => setReady(true));
  }, [ready]);
  if (!ready) {
    return <div className="psy-map app"><p className="map-loading">Charting the galaxy…</p></div>;
  }
  return <MapOfPsy />;
}

/** Map of Psy, the galaxy of psytrance genres: the home page of the site. */
function MapOfPsy() {
  const [initial] = useState(readUrl);
  const [selectedId, setSelectedId] = useState<string | null>(initial.genre);
  const [year, setYear] = useState(MAX_YEAR);
  // The music is the site's (src/player), so it keeps playing when you leave the galaxy
  const player = usePlayer();
  const { playing, hidden, playlist } = player;
  // A quiz question left playing on another page shows its name there: the quiz stays on the galaxy
  const revealRef = useRef(player.reveal);
  revealRef.current = player.reveal;
  useEffect(() => () => revealRef.current(), []);
  const [artist, setArtist] = useState<string | null>(initial.artist);
  const [festival, setFestival] = useState<string | null>(initial.festival);
  const [label, setLabel] = useState<string | null>(initial.label);
  const [compare, setCompare] = useState<[string, string] | null>(null);
  const [showStations, setShowStations] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [tour, setTour] = useState<{ tour: Tour; index: number } | null>(null);
  const [quiz, setQuiz] = useState(false);
  const [timeTravel, setTimeTravel] = useState(false);
  // Phones: the year slider stays folded into a small button until it is opened
  const [yearOpen, setYearOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  // Upcoming events as ships: which period, the events, and the open fleet or harbour
  // A shared ship may sail later than this week, so its link opens the month
  const [period, setPeriod] = useState<EventPeriod | null>(initial.ship ? 'MONTH' : 'WEEK');
  const [events, setEvents] = useState<MapEvent[] | null>(null);
  // The events didn't come even after a few tries: the console says so and offers another one
  const [eventsFailed, setEventsFailed] = useState(false);
  const [eventsTry, setEventsTry] = useState(0);
  // Festivals stay on the map whatever the period (fainter outside it); loaded once
  const [festivalShips, setFestivalShips] = useState<MapEvent[]>([]);
  useEffect(() => {
    const stop = new AbortController();
    withRetries(fetchMapFestivals, stop.signal).then((list) => { if (!stop.signal.aborted) setFestivalShips(list); })
      .catch((err) => { if (!stop.signal.aborted) console.warn('Could not load the festivals for the map', err); });
    return () => stop.abort();
  }, [eventsTry]);
  const mapEvents = useMemo(() => withFestivals(events, festivalShips), [events, festivalShips]);
  const [fleet, setFleet] = useState<number[] | null>(null);
  const [harbour, setHarbour] = useState(false);
  // What the camera sees, and a way to move it: for the cockpit radar
  const [view, setView] = useState<ViewBounds | null>(null);
  const cameraRef = useRef<((x: number, y: number) => void) | null>(null);
  // The ship the user boarded (a fleet of one): its captain and crew, loaded from the event's details
  const [boarded, setBoarded] = useState<Boarded | null>(null);
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  // Events with artists the user follows: their ships are gold
  const { gigsByEvent, follows } = useFollows();
  // Followed artists get a place on their stars' orbits first
  const followedArtists = useMemo(() => new Set<string>(follows.map((f: { slug: string }) => f.slug)), [follows]);
  const reducedMotion = useReducedMotion();
  const boardedId = fleet?.length === 1 ? fleet[0] : null;

  useEffect(() => {
    if (boardedId === null) return;
    const controller = new AbortController();
    fetchEventDetails(boardedId, controller.signal)
      .then((details: { organizer?: string; organizerUrl?: string; lineUp: { artist: string | null; artistSlug: string | null }[] }) => {
        const seen = new Set<string>();
        const crew: CrewMember[] = [];
        for (const line of details.lineUp) {
          if (!line.artist || !line.artistSlug || seen.has(line.artistSlug)) continue;
          seen.add(line.artistSlug);
          const onMap = mapArtistBySlug(line.artistSlug);
          crew.push({ name: line.artist, slug: line.artistSlug, color: onMap ? data.families[genreById[onMap.genreId].family].color : null });
        }
        setBoarded({ id: boardedId, captain: details.organizer ?? null, captainUrl: details.organizerUrl ?? null, crew });
      })
      .catch(() => { if (!controller.signal.aborted) setBoarded({ id: boardedId, captain: null, captainUrl: null, crew: [] }); });
    return () => controller.abort();
  }, [boardedId]);
  const currentBoarded = boarded && boarded.id === boardedId ? boarded : null;

  // A crew member who is on the map opens their satellite; anyone else, their page with upcoming events
  const selectCrew = (member: CrewMember) => {
    const onMap = member.slug ? mapArtistBySlug(member.slug) : null;
    if (onMap) reveal(onMap.genreId, onMap.name);
    else if (member.slug) navigate(`/artists/${encodeURIComponent(member.slug)}`, { state: { name: member.name } });
  };

  // A shared ship link: board that ship as soon as its event is on the map
  const sharedShip = useRef(initial.ship);
  useEffect(() => {
    const id = sharedShip.current;
    if (id === null || !mapEvents) return;
    sharedShip.current = null;
    if (mapEvents.some((e) => e.id === id)) setFleet([id]);
  }, [mapEvents]);

  // Timetables of the period's events: festivals over several genres get a live fleet, one ship per genre
  const [timetables, setTimetables] = useState<Timetable[]>([]);
  useEffect(() => {
    if (!period) { setTimetables([]); return; }
    const stop = new AbortController();
    withRetries((signal) => fetchMapTimetables(period, signal), stop.signal)
      .then((list) => { if (!stop.signal.aborted) setTimetables(list); })
      .catch(() => { if (!stop.signal.aborted) setTimetables([]); });
    return () => stop.abort();
  }, [period, eventsTry]);
  // A set's genre is its artist's genre on the map; the map only opens once the placements are loaded (MapHome)
  const liveFleets = useMemo(() => (events ? buildLiveFleets(events, timetables) : []), [events, timetables]);

  // The map clock: the real time, or a fleet preview that plays a whole night in a few seconds
  const PREVIEW_MS = 14_000;
  const [preview, setPreview] = useState<{ eventId: number; startedAt: number; from: number; to: number } | null>(null);
  const clockRef = useRef<() => number>(() => Date.now());
  clockRef.current = preview
    ? () => preview.from + Math.min(1, (Date.now() - preview.startedAt) / PREVIEW_MS) * (preview.to - preview.from)
    : () => Date.now();
  useEffect(() => {
    if (!preview) return;
    const id = window.setTimeout(() => setPreview(null), PREVIEW_MS + 1500);
    return () => window.clearTimeout(id);
  }, [preview]);
  const startPreview = (eventId: number) => {
    const live = liveFleets.find((f) => f.eventId === eventId);
    if (live) setPreview({ eventId, startedAt: Date.now(), from: live.launch, to: live.end });
  };

  useEffect(() => {
    setEventsFailed(false);
    if (!period) { setEvents(null); return; }
    const stop = new AbortController();
    withRetries((signal) => fetchMapEvents(period, signal), stop.signal)
      .then((list) => { if (!stop.signal.aborted) setEvents(list); })
      // Without the backend the map still works, just without ships
      .catch((err) => {
        if (stop.signal.aborted) return;
        setEvents(null);
        setEventsFailed(true);
        console.warn('Could not load events for the map', err);
      });
    return () => stop.abort();
  }, [period, eventsTry]);

  // Time machine: plays history forward one year at a time, lighting stars as their genre appears
  useEffect(() => {
    if (!timeTravel) return;
    const id = window.setInterval(() => {
      setYear((y) => {
        if (y >= MAX_YEAR) { setTimeTravel(false); return y; }
        return y + 1;
      });
    }, 380);
    return () => window.clearInterval(id);
  }, [timeTravel]);
  const born = data.genres.filter((g) => g.year === year).map((g) => g.name);
  const toggleTimeTravel = () => {
    if (!timeTravel && year >= MAX_YEAR) setYear(MIN_YEAR);
    if (!timeTravel) setYearOpen(true);
    setTimeTravel((t) => !t);
  };

  // The phone menu ("More") has the year slider too
  const toggleRef = useRef(toggleTimeTravel);
  toggleRef.current = toggleTimeTravel;
  useEffect(() => {
    shareGalaxyYear({ active: true, year, min: MIN_YEAR, max: MAX_YEAR, traveling: timeTravel }, {
      setYear: (y: number) => { setTimeTravel(false); setYear(y); },
      toggleTravel: () => toggleRef.current(),
    });
  }, [year, timeTravel]);
  useEffect(() => () => shareGalaxyYear({ active: false }), []);

  const tourPath = useMemo(() => (tour ? { ids: tour.tour.stops.map((s) => s.genre), index: tour.index } : null), [tour]);
  // The open label's artists as the site has them now (the map's own list until they load)
  const [pointedArtist, setPointedArtist] = useState<string | null>(null);
  useEffect(() => setPointedArtist(null), [label]);
  const [labelCrew, setLabelCrew] = useState<{ label: string; crew: string[] } | null>(null);
  useEffect(() => {
    if (!label) return;
    const controller = new AbortController();
    fetchLabelPage(label, controller.signal)
      .then((page: { crew: string[] }) => setLabelCrew({ label, crew: page.crew }))
      .catch(() => { /* the map's list stays */ });
    return () => controller.abort();
  }, [label]);
  const focus = useMemo<Focus | null>(() => {
    if (compare) return { ids: compare, bottomCard: true };
    if (festival) { const f = festivalById[festival]; return { ids: f.genres, hub: { x: f.x, y: f.y } }; }
    if (label) { const l = labels[label]; return { ids: genresOfLabel(label).map((g) => g.id), hub: { x: l.x, y: l.y }, artists: labelCrew?.label === label ? labelCrew.crew : l.artists }; }
    return null;
  }, [compare, festival, label, labelCrew]);

  // Keep the address bar in sync so the current view can be shared
  useEffect(() => {
    const q = new URLSearchParams();
    if (selectedId) q.set('genre', selectedId);
    if (selectedId && artist) q.set('artist', artist);
    if (festival) q.set('festival', festival);
    if (label) q.set('label', label);
    if (fleet?.length === 1) q.set('ship', String(fleet[0]));
    const url = q.size ? `?${q}` : window.location.pathname;
    // Keeps the history entry's state (the router's, and the open panel's mark below)
    window.history.replaceState(window.history.state, '', url);
    const name = artist ?? (festival ? festivalById[festival].name : null) ?? label ?? (selectedId ? genreById[selectedId].name : null);
    document.title = name ? `${name} · Map of Psy` : 'Map of Psy · psy galaxy + event tracker';
  }, [selectedId, artist, festival, label, fleet]);

  // Phones: the back button closes an open panel first, like in an app, instead of leaving the galaxy.
  // Opening a panel adds a history entry marked "panel"; going back to the entry under it closes the panel.
  const panelOpen = Boolean(selectedId || artist || festival || label || fleet || harbour);
  const closeAllRef = useRef(() => {});
  closeAllRef.current = () => { setFleet(null); setHarbour(false); setFestival(null); setLabel(null); setSelectedId(null); setArtist(null); };
  useEffect(() => {
    if (!window.matchMedia('(max-width: 700px)').matches) return;
    const marked = Boolean(window.history.state?.panel);
    if (panelOpen && !marked) {
      // The entry under it is the galaxy with nothing open, so going back there shows a clean address
      const href = window.location.href;
      window.history.replaceState(window.history.state, '', window.location.pathname);
      window.history.pushState({ ...window.history.state, panel: true }, '', href);
    }
    // Closed with ✕ or a swipe: drop the extra entry, so back doesn't need two presses
    if (!panelOpen && marked) window.history.back();
  }, [panelOpen]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => { if (!e.state?.panel) closeAllRef.current(); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const clearFocus = () => {
    setFleet(null);
    setHarbour(false);
    setFestival(null);
    setLabel(null);
    setCompare(null);
  };
  const select = (id: string | null) => {
    clearFocus();
    setSelectedId(id);
    setArtist(null);
  };
  // Search must also reveal systems hidden by the year slider
  const reveal = (id: string, name: string | null = null) => {
    if (genreById[id].year > year) setYear(MAX_YEAR);
    clearFocus();
    setSelectedId(id);
    setArtist(name);
  };
  const openFestival = (id: string) => {
    select(null);
    setYear(MAX_YEAR);
    setFestival(id);
  };
  const openLabel = (name: string) => {
    select(null);
    setYear(MAX_YEAR);
    setLabel(name);
  };
  const openFleet = (ids: number[]) => {
    select(null);
    setFleet(ids);
  };
  // The ships of a genre, for the line in its panel (on phones the ship console steps aside while it is open)
  const shipsOf = (genreId: string) => {
    const ids = (events ?? []).filter((e) => e.genres.some((g) => g.genreId === genreId)).map((e) => e.id);
    return { count: ids.length, when: period === 'MONTH' ? 'this month' : 'this week', onOpen: () => openFleet(ids) };
  };
  // The quick guide (components/QuickGuide.jsx) moves the galaxy: a style's card, the next ship, everything closed
  const guideRef = useRef<(what: string) => void>(() => {});
  guideRef.current = (what) => {
    const ships = (events ?? []).filter((e) => e.genres.length);
    if (what === 'genre') {
      // The style with the most ships right now, so its card has something to show
      const count = new Map<string, number>();
      ships.forEach((e) => e.genres.forEach((g) => count.set(g.genreId, (count.get(g.genreId) ?? 0) + 1)));
      const best = [...count.entries()].filter(([id]) => genreById[id]).sort((a, b) => b[1] - a[1])[0]?.[0];
      reveal(best ?? data.genres[0].id);
    } else if (what === 'ship') {
      const next = [...ships].sort((a, b) => (a.dateStart ?? '9').localeCompare(b.dateStart ?? '9'))[0];
      if (next) openFleet([next.id]);
    } else if (what === 'clear') {
      closeAllRef.current();
    }
  };
  useEffect(() => {
    const onGuide = (e: Event) => guideRef.current((e as CustomEvent<string>).detail);
    window.addEventListener(GUIDE_EVENTS.galaxy, onGuide);
    return () => window.removeEventListener(GUIDE_EVENTS.galaxy, onGuide);
  }, []);
  const openHarbour = () => {
    select(null);
    setHarbour(true);
  };
  const fleetEvents = harbour
    ? (events ?? []).filter((e) => e.lineUpRead && !e.genres.length)
    : fleet ? (mapEvents ?? []).filter((e) => fleet.includes(e.id)) : [];
  const openCompare = (a: string, b?: string) => {
    const other = b ?? data.links.find(([x, y]) => x === a || y === a)?.find((id) => id !== a) ?? 'goa';
    setYear(MAX_YEAR);
    setCompare([a, other]);
  };

  /** Plays a track; with a queue, the next one starts when it ends */
  const play = (t: Track | null, mystery = false, list: Track[] | null = null) => {
    // A track from an artist's profile isn't a key track: it belongs to the star the artist orbits
    const from = t ? genresOfTrack(t)[0] ?? genreById[mainGenreOf(t.artist) ?? ''] : undefined;
    player.play(t, mystery, list, from ? { id: from.id, name: from.name } : null);
    // A new mystery track must not sit next to an open HUD that could give it away
    if (mystery) select(null);
  };

  // Each stop flies to its system, moves the year slider forward and plays the stop's track
  const goToStop = (t: Tour, index: number) => {
    const stop = t.stops[index];
    select(stop.genre);
    setYear(Math.max(...t.stops.slice(0, index + 1).map((s) => genreById[s.genre].year)));
    const track = stopTrack(stop);
    if (track?.youtube) play(track);
    setQuiz(false);
    setTour({ tour: t, index });
  };
  const exitTour = () => {
    setTour(null);
    setYear(MAX_YEAR);
  };
  const startQuiz = () => {
    exitTour();
    select(null);
    play(null);
    setQuiz(true);
  };
  const exitQuiz = () => {
    setQuiz(false);
    player.reveal();
  };
  // Jump to a random system and play one of its tracks
  const surprise = () => {
    if (tour) exitTour();
    const { genre, track } = randomTrack();
    setYear(MAX_YEAR);
    select(genre.id);
    play(track);
  };

  return (
    // has-player and year-open tell the phone layout what is stacked at the bottom (see map.css)
    <div className={['psy-map app', (tour || quiz || compare) && 'is-touring',
      yearOpen && 'year-open'].filter(Boolean).join(' ')}>
      <Galaxy selectedId={selectedId} artist={artist} year={year} onSelect={select} onSelectArtist={reveal}
        tourPath={tourPath} focus={focus} showStations={showStations} onSelectFestival={openFestival}
        showLabels={showLabels} onSelectLabel={openLabel}
        events={mapEvents} selectedFleet={fleet} onSelectFleet={openFleet} onSelectHarbour={openHarbour}
        onBackground={() => { if (window.matchMedia('(max-width: 700px)').matches) closeAllRef.current(); }}
        crew={currentBoarded?.crew ?? null} onSelectCrew={selectCrew}
        onView={setView} cameraRef={cameraRef} reducedMotion={reducedMotion}
        liveFleets={liveFleets} clockRef={clockRef}
        framedFleet={preview ? liveFleets.find((f) => f.eventId === preview.eventId) ?? null : null}
        followedEvents={gigsByEvent} followedArtists={followedArtists} pointedArtist={pointedArtist} />

      <header className="topbar">
        <div className="brand">
          <h1>MAP OF PSY</h1>
          <p className="brand__sub">psy galaxy <span className="brand__plus">+</span> event tracker</p>
        </div>
        <button className="menu-toggle" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="topbar-menu">
          {menu ? '✕ Close' : '☰ Menu'}
        </button>
        <div id="topbar-menu" className={menu ? 'topbar__menu is-open' : 'topbar__menu'}
          // On phones the menu closes as soon as something is picked inside a list
          onClick={(e) => { if ((e.target as HTMLElement).closest('.tours__list li button, .search__hits button, [data-closes-menu]')) setMenu(false); }}>
        <div className="legend">
          {Object.entries(data.families).map(([id, f]) => (
            <span key={id}><i style={{ background: f.color }} />{f.name}</span>
          ))}
          <button className={showStations ? 'legend__toggle is-on' : 'legend__toggle'} onClick={() => setShowStations((s) => !s)}
            aria-pressed={showStations} title="Click to show or hide festival stations">◇ Festivals {showStations ? 'on' : 'off'}</button>
          <button className={showLabels ? 'legend__toggle is-on is-label' : 'legend__toggle is-label'} onClick={() => setShowLabels((s) => !s)}
            aria-pressed={showLabels} title="Click to show or hide record labels">⬡ Labels {showLabels ? 'on' : 'off'}</button>
        </div>
        {/* On phones the navbar's own menu is hidden on this page, so the site's pages live here too */}
        <nav className="topbar__pages" aria-label="Pages">
          <Link to="/events">Events</Link>
          <Link to="/map">World map</Link>
          <Link to="/artists">Artists</Link>
          <Link to="/search">Search</Link>
          <Link to="/feedback">Feedback</Link>
          <Link to="/about">About</Link>
          <Link to={`/feedback?kind=SUGGESTION&newgenre=1&from=${encodeURIComponent('/')}`}>+ Suggest a genre</Link>
          <button onClick={() => setReducedMotion(!reducedMotion)} aria-pressed={!reducedMotion}>
            Motion {reducedMotion ? 'off' : 'on'}
          </button>
          {user ? (
            <>
              <Link to="/favorites">Favorites</Link>
              <Link to="/profile">{user.username}</Link>
              <button onClick={logout}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/register">Register</Link>
              <Link to="/login">Login</Link>
            </>
          )}
        </nav>
        <div className="topbar__tools">
          <ToursMenu onStart={(t) => goToStop(t, 0)} />
          <LabelsMenu onOpen={openLabel} />
          <button className="tools__btn" onClick={startQuiz} data-closes-menu>Quiz</button>
          <button className="tools__btn" onClick={surprise} data-closes-menu title="Surprise me: random system and track" aria-label="Surprise me">🎲 Surprise</button>
          {/* Artists, labels, festivals and crews that aren't on the map ask for a page, without searching first */}
          <Link className="tools__btn tools__btn--join" to="/new-page" data-closes-menu
            title="An artist, label, festival or crew that isn't on the map yet? Ask for your page">+ Not on the map? Add yourself</Link>
          <PlaylistMenu playlist={playlist} playing={hidden ? null : playing} onPlay={(t) => play(t, false, playlist.items)} />
          <Search onSelect={(id, name) => { setMenu(false); reveal(id, name); }}
            onOpenLabel={(l) => { setMenu(false); openLabel(l); }} onOpenFestival={(id) => { setMenu(false); openFestival(id); }} />
        </div>
        </div>
      </header>

      {fleetEvents.length > 0 ? (
        <FleetPanel events={fleetEvents} harbour={harbour} onSelect={select}
          boarded={currentBoarded} loadingCrew={boardedId !== null && !currentBoarded}
          onBoard={(id) => openFleet([id])} onSelectCrew={selectCrew}
          liveFleet={boardedId !== null ? liveFleets.find((f) => f.eventId === boardedId) ?? null : null}
          previewing={preview !== null && preview.eventId === boardedId}
          onPreview={() => boardedId !== null && startPreview(boardedId)}
          onClose={() => { setFleet(null); setHarbour(false); }} />
      ) : (
      <Panel genreId={selectedId} artist={artist} festival={festival} label={label}
        playing={hidden ? null : playing} playlist={playlist}
        onPlay={(t, list) => play(t, false, list ?? null)}
        onSelect={select} onSelectArtist={setArtist} onOpenFestival={openFestival} onOpenLabel={openLabel} onPointArtist={setPointedArtist}
        onOpenArtist={(name) => reveal(mainGenreOf(name) ?? genresOfArtist(name)[0].id, name)}
        ships={selectedId && !artist ? shipsOf(selectedId) : null}
        onCompare={openCompare} onClose={() => select(null)} />
      )}

      <Cockpit period={period} events={events} failed={eventsFailed} onRetry={() => setEventsTry((n) => n + 1)} view={view} festivalCount={period ? festivalShips.length : 0}
        onPeriod={(p) => { setPeriod(p); setFleet(null); setHarbour(false); }}
        onLook={(x, y) => cameraRef.current?.(x, y)} onBoard={(id) => openFleet([id])} onHarbour={openHarbour}
        picked={fleet} />

      {compare && (
        <Compare ids={compare} playing={playing} onChange={(a, b) => setCompare([a, b])}
          onPlay={(t) => play(t)} onClose={() => setCompare(null)} />
      )}

      {quiz && <Quiz onPlay={play} onReveal={(id) => { setYear(MAX_YEAR); select(id); }} onExit={exitQuiz} />}

      {tour && <TourBar tour={tour.tour} index={tour.index} onGo={(i) => goToStop(tour.tour, i)} onExit={exitTour} />}

      {timeTravel && born.length > 0 && (
        <div className="timeline__born" key={year} aria-live="polite">✦ {born.join(' · ')}</div>
      )}

      {/* Phones only (map.css): the year in a small button next to the ship console; it opens the slider */}
      <button className="timeline__chip" onClick={() => setYearOpen((o) => !o)} aria-expanded={yearOpen}
        aria-controls="timeline" aria-label={yearOpen ? 'Hide the year slider' : `Year ${year}: open the time machine`}>
        ◷ {year}
      </button>
      <footer className="timeline" id="timeline">
        <button className="timeline__play" onClick={toggleTimeTravel} aria-pressed={timeTravel}
          aria-label={timeTravel ? 'Pause the time machine' : 'Play history from 1965'} title={timeTravel ? 'Pause' : 'Play history'}>
          {timeTravel ? '❚❚' : '▶'}
        </button>
        <label htmlFor="year">YEAR</label>
        <input id="year" type="range" min={MIN_YEAR} max={MAX_YEAR} value={year}
          onChange={(e) => { setTimeTravel(false); setYear(Number(e.target.value)); }} />
        <output htmlFor="year">{year}</output>
      </footer>
    </div>
  );
}
