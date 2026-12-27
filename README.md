# Map of Psy: psy galaxy + event tracker

[![CI](https://github.com/Peconjii/mapofpsy-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/Peconjii/mapofpsy-frontend/actions/workflows/ci.yml)

A map of psytrance as a galaxy, with the parties that are happening right now sailing through it.
Every genre is a star, artists orbit their genres as satellites, and every upcoming party from
[Goabase](https://www.goabase.net) is a ship that sails to the stars of the genres it plays. Around it grows an
encyclopedia: artists, their albums with track lists, labels and festivals.

On the map in December 2026: 36 genres, about 230 artists, 500 key tracks, 32 labels and 23 festivals, and about
1,800 releases with their tracks.

**Live: [mapofpsy.com](https://mapofpsy.com)**

> Hosted on free tiers (Vercel, Render, Neon). The backend can be asleep, so the first load may take a minute.
> The galaxy itself never waits longer than 4 seconds: without the backend it is drawn from the bundled data.

This repository is the **React frontend**.
**Backend (Java / Spring Boot):** [Peconjii/mapofpsy-backend](https://github.com/Peconjii/mapofpsy-backend)

![The galaxy: genres as stars, this week's parties as ships, the cockpit with the next departures](docs/screenshots/galaxy.png)

## The idea

| On the map | What it is |
|---|---|
| ⭐ **Star** | A genre (goa, full-on, twilight, forest, hi-tech, progressive, psybient...), colored by its scene |
| 🛰️ **Satellite** | An artist, orbiting the genres they play |
| 🚢 **Ship** | An upcoming party, placed between the stars of its genres by their share |
| 🧑‍✈️ **Captain** | The organizer of a party |
| 👥 **Crew** | The line-up; artists who are on the map wear their genre's color |
| ⚓ **Harbour** | Parties whose genre isn't known yet |
| ✈️ **Fleet** | Several parties in the same spot |
| 🚀 **Live fleet** | A festival with set times: one ship per genre, arriving at its star when that genre plays |

How a party gets its genres (worked out by the backend): artists on the map in its line-up first, then
genres named in its stage headers ("DARKPSY / FOREST STAGE"), and only when the line-up says nothing the
genres the organizer ticked on Goabase. Admins can correct it by hand.

## Screenshots

| | |
|---|---|
| ![An album's page: cover, year, label, length and the track list with a player](docs/screenshots/album.png) | ![An artist's page: sound, labels, festivals, discography and next gigs](docs/screenshots/artist.png) |
| **An album**: the whole release plays in the site's player, or track by track | **An artist**: sound, labels, festivals played, discography, next gigs, numbers |
| ![A genre's system: Full-on with its artists orbiting, its labels and the genre panel](docs/screenshots/genre-system.png) | ![A label's page: its crew and the covers of its releases](docs/screenshots/label.jpg) |
| **A genre's system**: artists orbit their star (12 at most, the rest one click away) | **A label**: its crew, its releases, and further down where the crew plays next |
| ![An event: flyer, ship manifest, timetable per stage, venue and organizer](docs/screenshots/event.png) | ![All upcoming events grouped by day with the weather](docs/screenshots/events.png) |
| **An event**: timetable per stage, venue, organizer, "I'm going", calendar | **Upcoming events** by day, with map genres and the forecast for the day |
| ![A festival's page: what it sounds like, its editions and numbers](docs/screenshots/festival.png) | ![The site's search: artists, albums, events and genres for one word](docs/screenshots/search.png) |
| **A festival**: its sound, aftermovies, editions in the event lists, sets on video | **Search**: artists, albums, events, genres, labels, festivals and organizers at once |

<p>
  <img src="docs/screenshots/mobile.jpg" alt="The galaxy on a phone" width="260">
  &nbsp;
  <img src="docs/screenshots/album-mobile.jpg" alt="An album's page on a phone" width="260">
  &nbsp;
  <img src="docs/screenshots/stage-cards.jpg" alt="Adding an event: the line-up as stage cards with set times" width="260">
</p>

On a phone: the galaxy, an album, and adding an event with the line-up as stage cards (stage genre, day, start, end,
live), with the artists the site knows offered while typing.

## Features

**The galaxy (home page)**
- Stars, satellites and the lines of which genre grew out of which, drawn with **PixiJS** (zoom and pan with
  pixi-viewport). A year slider replays history and lights stars up as their genre appears.
- Ships for the next 7 or 30 days, fleets, the harbour, and a **cockpit** with a radar of the whole galaxy and
  the next departures. Boarding a ship shows its captain and crew orbiting it.
- **Live fleets** from timetables, with "Preview the night" (a whole night in 14 seconds).
- Genre panels with key tracks (YouTube player and playlists), labels, festivals, guided tours, comparing two
  genres, and a **producer cheat sheet** per genre to print (BPM, arrangement, kick/bass, tools,
  reference tracks). What someone checked is marked **✓ verified**.
- A **quiz**: guess the genre of a mystery track. It plays the part just before the drop (9 seconds before the
  drop written in the admin panel, or from 30–60% of a track without one), which tells a genre far better
  than the intro.
- Artist panels with tracks, albums, labels, festivals and their **next gigs**. **From the artists** on a star lists
  the YouTube and SoundCloud tracks its artists put on their own profiles.
- If the events don't load, the map tries again by itself a few times, then offers **Try again**.
- **Search** in genres, artists, labels, festivals, albums and tracks; the camera flies to what you pick.
- Shareable links: `/?genre=forest&artist=Derango`, `/?ship=118537`.
- A **guide on the first visit**: seven steps on the real galaxy (a style's card, the next ship, the ship console,
  the tabs), each lighting up the part it talks about; again from More → Guide. It waits when someone comes in on
  a shared link. One-time **tips** on Events and the world map.
- **Checked** on every style card: what the galaxy check (in the maintenance scripts) found against outside
  sources, weak results shown as weak, and "Something wrong here? Tell us".
- **✎ Fix** on every star, artist, festival, label and key track opens the feedback form about it, and
  **+ Suggest a track** (on an artist) and **+ Suggest an artist** (on a genre) open it with fields for the
  track or artist, so listeners can fill the gaps.

**The encyclopedia**
- **Album pages** (`/artists/<artist>/albums/<album>`): cover, type, year, label, genre, length and the track list with
  guests; the whole album plays in the site's player. Track lists and playing need a free account.
- The **discography** on an artist's page, by albums, EPs and singles, and the releases on a label's page.
- Artists and labels edit their own releases: paste a Deezer, Bandcamp or YouTube playlist link and the fields and
  tracks are filled in.
- **Sources** on artist and album pages say where the facts come from (MusicBrainz, Discogs, Deezer, Last.fm...).

**The player**
- YouTube and SoundCloud in one player that keeps playing from page to page: a playlist, seeking, volume, and
  "continue on YouTube from here". On a phone it folds into a bubble.

**Events**
- All upcoming parties as tickets grouped by day, with their map genres, the **weather forecast for the day**
  of the party (Open-Meteo, up to 16 days ahead), "I'm going" counts and favorites. Search, country, subgenre
  and "this weekend" filters, **near me** (within 50 to 1000 km; the location isn't stored), infinite scroll, and an
  archive of past events.
- Event page: line-up with a link to every artist, **timetable per stage**, venue, entry, description,
  organizer, map, aftermovie, reviews.
- World map of every party (Leaflet), with star pins in the site's style, how many are going to each, and the
  towns people are going to (numbers only, no names).
- The event page shows the party as a **ship**: captain (organizer), crew (the line-up), course (its genres) and
  passengers (I'm going).
- Artists (DJ, producer, live act) and organizers: everyone in the upcoming line-ups, each with a page.
- **"+ Calendar"** (.ics) on every event; filters by map genre.

**Artists, organizers, labels and festivals**
- Artist pages: photo, bio, links (a SoundCloud search until the artist adds their own), tracks, festivals
  played, next gigs and numbers (where they play, the sound of their events, followers), as a list or a chart.
- **Label pages** (`/labels/<name>`): the crew and where it plays next; follow a label.
  **Festival pages** (`/festivals/<id>`): sound, editions found in the event lists, sets on video.
- **Owners**: an artist, organizer, label or festival edits its own page and sees numbers only it sees.
  "Is this you? **Claim this page**": an email on the page's official website makes it yours at once,
  otherwise an admin checks the link you send. **"Not on the map yet?"** asks for a page the site doesn't have.
- **Widgets** for the owner's own website: an artist's next gigs (`/embed/artists/<slug>`) and an organizer's next
  events (`/embed/organizers/<slug>`), always up to date.

**Accounts**
- Register (the email is confirmed with a link), log in (JWT), or **Continue with Google** (a new Google account
  picks a username first), and reset a forgotten password by email.
- Favorites, "I'm going", reviews, reminder emails before saved events.
- **Your year in psy** on the profile: events, countries and kilometres between them, top sounds, artists seen
  most, from the events you pressed I'm going on.
- **Festival Buddies**: find company for an event. Press I'm going, turn Festival Buddies on, and you see who else is
  going: username, country, a short note and an Instagram name, if they wrote them. Only people who are going, confirmed
  their email and turned it on themselves see each other; everyone else sees just how many there are.
- **Crews**: a private group for one event, joined by a link, with a shared packing list, the sets everyone picked and
  the camp spot.
- **Follow artists and labels** (☆ Follow): their ships get a spreading halo on the map, and an email arrives when they
  are added to a new line-up; a weekly email sums up the next two weeks. The profile lists who you follow.
- **Add an event** that isn't on Goabase: the line-up as **stage cards** (stage genre, set times, live) that
  the backend reads like any line-up. An admin approves it; an organizer's own events go on the map at once.

**Admin panel**
- Two roles: **admin** (everything) and **editor** (the content: events, artist genres, added events,
  reviews). Admins give roles in Users; the ones in the backend's `ADMIN_USERNAMES` always stay admins.
- **Dashboard** of what waits, **Feedback inbox** with replies by email, **Requests** (genre and name changes,
  label crews, page claims, new pages), **Users**, **Reviews** moderation.
- **Galaxy**: a genre's description, how it sounds, tempo and key tracks (add, remove, reorder, the second of
  the drop, verified), on the map at once without a deploy.
- **Artist genres**: place an artist in genres (the map changes at once, events are worked out again), hide
  words that aren't artists, merge two spellings of one artist.
- **Events**: the harbour queue, genres by hand, the timetable by stage, read the line-up again, hide an event,
  feature up to three on the map.
- **New genres**: a new star with its links to other genres, without a deploy.
- **Upkeep**: key tracks that no longer play, artists that are probably the same one, genres worth checking, releases
  without tracks.
- **History** of every change, with undo.

**Everywhere**
- **One search** for the whole site (`/search`): artists, albums, events, genres, labels, festivals, organizers.
- One look for the whole site, the HUD style of the map (`src/styles/site.css`, `src/map/map.css`).
- **Motion on/off**: a site-wide reduced motion switch that starts from the system setting.
- Made for phones: on the galaxy everything stacks at the bottom without covering anything (the ship console, a
  small year button, the player as a compact bar, the info sheet); the events list starts on the first screen
  with the filters folded; 16px fields so iPhones don't zoom in; finger-sized buttons. It also installs as an
  app (PWA, with an offline page).

## Tech stack

- **React 19** with **Vite**, **React Router 7**
- **TypeScript** for the map (`src/map`), JavaScript for the rest of the site
- **PixiJS 8** + **pixi-viewport** for the galaxy
- **Leaflet** / **React-Leaflet** for the world map
- **Tailwind CSS 4** plus the site's own CSS
- **Axios** for the API
- **Vitest** for tests
- **Docker** + **nginx** for the production build

## Getting started

**Easiest: Docker.** The [backend repo](https://github.com/Peconjii/mapofpsy-backend) has a Docker
Compose file that starts the database, backend and this frontend together. Clone both repos next to each other
(as `psytrance-tracker` and `psytrance-tracker-backend`)
and run `docker compose up --build` in the backend folder, then open `http://localhost:5173`.

**For development** with hot reload, run the backend on `http://localhost:8080` (see its README) and start
the dev server here:

```bash
npm install
npm run dev
```

Then open `http://localhost:5173`. To see the admin panel locally, start the backend with your username in
`ADMIN_USERNAMES` and register that user.

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint (JavaScript) |
| `npm run typecheck` | Type check the map's TypeScript |
| `npm test` | Run the tests (Vitest) |
| `npm run ci` | Lint, type check, tests and build, as GitHub Actions does on every push |

One test compares the map's data files with the backend's copies, so it only runs when the backend repository is
next to this one.

### Deployment

The live site is deployed on [Vercel](https://vercel.com) from the `master` branch.
The backend address is set at build time through the `VITE_API_URL` environment variable (without it, the app
calls `http://localhost:8080`), so a change to it needs a redeploy. `vercel.json` sends every path to
`index.html` so React Router can handle it. The Google client id for "Continue with Google" is not a build
setting: the frontend asks the backend for it (`GOOGLE_CLIENT_ID` there), and without it there is no button.

## Scripts

The maintenance scripts (the galaxy check that writes `src/map/data/checks.json`, artist suggestions and proposals,
the file-vs-site sync check, the dead link check) live in a separate private repository with the other tools that
look after the site.

The Android app (Capacitor) is in `android/`; how to build the APK is in [ANDROID.md](ANDROID.md).

## Project structure

```
src/
├── api/          # Axios instance (adds the JWT), all API calls, batched weather lookup
├── components/   # Event tickets and feed, buttons, maps, navbar, admin parts (AdminRoute, AdminParts)
├── context/      # AuthContext (user + token), FavoritesContext, FollowsContext
├── hooks/        # useDebouncedValue, usePageMeta
├── player/       # the site's player (YouTube and SoundCloud)
├── map/          # Map of Psy (TypeScript)
│   ├── MapOfPsy.tsx    # the home page: state, URL, panels
│   ├── galaxy/         # Galaxy.tsx: everything drawn with PixiJS (stars, satellites, ships, fleets)
│   ├── components/     # HUD panels: genre/artist panel, cockpit, fleet panel, playlist, search, tours, quiz...
│   └── data/           # genres.json and friends; events.ts (ships, fleets), liveFleet.ts, placements.ts, content.ts,
│                       # discography.ts, albumSearch.ts, profileTracks.ts
├── pages/        # Events, EventDetails, GlobalMap, Artists, Artist, Album, Labels, Crew, Search, Admin*, Profile...
├── styles/       # site.css: the site's HUD style
└── motion.js     # the reduced motion switch
```

### A few details

- **Placements from the backend.** Which artist orbits which star lives in the database, so admins can change
  it. `placements.ts` loads it before the galaxy is drawn, waits at most 4 seconds, and otherwise keeps the
  placements bundled in `genres.json`. `content.ts` does the same for each genre's texts and key tracks.
  The backend copies `genres.json` into its tables once; a genre new in the file gets its artists and card on the
  next start, but a change to an existing genre needs Admin → Galaxy or a database migration.
- **Album search.** All album titles are in the browser already, so `albumSearch.ts` goes through them one by one: about
  0.1 ms for some 2,000 albums, a word anywhere in the title counts, and there is no index to keep up to date.
- **The stars' glow** is one soft texture, tinted and scaled per star, instead of a blur filter, which
  some browsers skipped now and then, leaving flat discs.
- **Ships.** `events.ts` places each party at the share-weighted middle of its genres' stars, moves it out of a
  star's glow, and groups parties within one grid cell into a fleet. The same fleets feed the cockpit radar.
- **Live fleets.** `liveFleet.ts` turns a timetable into one ship per genre: each leaves the party's ship an
  hour before the first set and docks at its star while its genre plays (a set without an end lasts until the
  next set on its stage).
- **The event list.** `EventFeed` asks for the next page when an invisible sentinel halfway down the list comes
  into view, cancels requests that belong to old filters, and fetches weather for a whole page in one request.

## Data sources

- Events: [Goabase](https://www.goabase.net) (through the backend)
- Genres, artists, labels, festivals: hand-made for Map of Psy, corrected in the admin panel with feedback from
  the community; checked facts are marked verified
- Artists and releases: checked against [MusicBrainz](https://musicbrainz.org), [Discogs](https://www.discogs.com),
  [Deezer](https://www.deezer.com), [Last.fm](https://www.last.fm) and [Bandcamp](https://bandcamp.com)
- Music: played from [YouTube](https://www.youtube.com) and [SoundCloud](https://soundcloud.com); the site hosts none
- Weather: [Open-Meteo](https://open-meteo.com)
- Maps: [OpenStreetMap](https://www.openstreetmap.org) data, [Esri](https://www.esri.com) dark gray tiles,
  [Nominatim](https://nominatim.org) geocoding
