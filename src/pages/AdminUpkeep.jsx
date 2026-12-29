import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
    checkDeadTracks, checkLinks, fetchDeadTracks, fetchLinkCheck, fetchDuplicateArtists, fetchHiddenReleases, mergeArtists, setArtistHidden,
} from '../api/backend.js'
import usePageMeta from '../hooks/usePageMeta.js'
import AdminTabs from '../components/AdminTabs'
import { data, genresOfArtist, sources } from '../map/data/types'

// A getter: genres admins added to the galaxy join after the site loads
const GENRE_NAMES = new Proxy({}, { get: (_, id) => data.genres.find(g => g.id === id)?.name })
const errorOf = (err, fallback) => err.response?.data?.message || fallback

// Admin -> Upkeep: the lists that keep the map in order without waiting for someone to report a problem.
// Dead key-track videos (checked by the server once a day) and artists from the line-ups that are probably one person
// written two ways. Events without a genre are the harbour in Admin -> Events.
function AdminUpkeep() {
    usePageMeta({ title: 'Upkeep', path: '/admin/upkeep', noindex: true })
    return (
        <div className="page">
            <header className="page-head">
                <div className="page-head__tag">// Admin · ship maintenance</div>
                <h1 className="page-title">Upkeep</h1>
                <p className="page-head__sub">What needs a look, found before anyone reports it.</p>
            </header>
            <AdminTabs />
            <div className="grid grid-cols-1 gap-6">
                <DeadTracks />
                <DeadLinks />
                <DuplicateArtists />
                <HiddenReleases />
                <GenresToCheck />
            </div>
        </div>
    )
}

function DeadTracks() {
    const [state, setState] = useState({ loading: true, result: null, error: '' })
    const [checking, setChecking] = useState(false)

    useEffect(() => {
        const controller = new AbortController()
        fetchDeadTracks(controller.signal)
            .then(result => setState({ loading: false, result, error: '' }))
            .catch(err => { if (!controller.signal.aborted) setState({ loading: false, result: null, error: errorOf(err, 'Could not load.') }) })
        return () => controller.abort()
    }, [])

    const check = async () => {
        setChecking(true)
        try {
            setState({ loading: false, result: await checkDeadTracks(), error: '' })
        } catch (err) {
            setState(s => ({ ...s, error: errorOf(err, 'The check failed. Try again.') }))
        } finally {
            setChecking(false)
        }
    }

    const { result } = state
    return (
        <section className="panel">
            <div className="flex flex-wrap items-center gap-3 mb-3">
                <h2 className="panel__label m-0">Key tracks that don&apos;t play{result ? ` · ${result.tracks.length}` : ''}</h2>
                <button type="button" className="btn btn--ghost ml-auto" onClick={check} disabled={checking}>
                    {checking ? 'Checking… (about a minute)' : '↻ Check now'}
                </button>
            </div>
            <p className="mono text-xs muted mt-0">
                {result
                    ? `Checked ${result.checked} YouTube videos · ${new Date(result.checkedAt).toLocaleString()}. The server checks again every day.`
                    : state.loading ? 'Loading…' : 'Not checked yet since the server started: it checks within the hour, or press Check now.'}
            </p>
            {state.error && <p className="notice">{state.error}</p>}
            {result && result.tracks.length === 0 && <p className="soft m-0">✓ Every key track plays.</p>}
            {result && result.tracks.length > 0 && (
                <ul className="rows">
                    {result.tracks.map(t => (
                        <li key={`${t.genreId}-${t.youtube}`} className="rows__item">
                            <span className="rows__name">
                                <b>{t.artist}</b> – {t.title} <span className="muted">· {GENRE_NAMES[t.genreId] ?? t.genreId}</span>
                            </span>
                            <span className="flex items-center gap-3 mono text-xs">
                                <span style={{ color: 'var(--danger)' }}>{t.problem}</span>
                                <a className="link" href={`https://www.youtube.com/watch?v=${t.youtube}`} target="_blank" rel="noopener noreferrer">Open ↗</a>
                                <Link className="link" to={`/admin/galaxy?genre=${t.genreId}`}>Fix →</Link>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

// Links to other sites: festivals and labels
function DeadLinks() {
    const [state, setState] = useState({ loading: true, result: null, error: '' })
    const [checking, setChecking] = useState(false)
    useEffect(() => {
        const controller = new AbortController()
        fetchLinkCheck(controller.signal)
            .then(result => setState({ loading: false, result, error: '' }))
            .catch(err => { if (!controller.signal.aborted) setState({ loading: false, result: null, error: errorOf(err, 'Could not load.') }) })
        return () => controller.abort()
    }, [])
    const check = async () => {
        setChecking(true)
        try {
            setState({ loading: false, result: await checkLinks(), error: '' })
        } catch (err) {
            setState(s => ({ ...s, error: errorOf(err, 'The check failed. Try again.') }))
        } finally {
            setChecking(false)
        }
    }
    const { result } = state
    const groups = result ? [['Gone', result.problems.filter(p => p.gone)], ['Open by hand', result.problems.filter(p => !p.gone)]] : []
    return (
        <section className="panel">
            <div className="flex flex-wrap items-center gap-3 mb-3">
                <h2 className="panel__label m-0">Links that don&apos;t work{result ? ` · ${groups[0][1].length}` : ''}</h2>
                <button type="button" className="btn btn--ghost ml-auto" onClick={check} disabled={checking}>
                    {checking ? 'Checking… (a minute or two)' : '↻ Check now'}
                </button>
            </div>
            <p className="mono text-xs muted mt-0">
                {result
                    ? `Opened ${result.checked} links · ${new Date(result.checkedAt).toLocaleString()}. Instagram and Facebook are left out: they don't let a script look.`
                    : state.loading ? 'Loading…' : 'Not checked since the server started. Festivals and labels.'}
            </p>
            {state.error && <p className="notice">{state.error}</p>}
            {result && result.problems.length === 0 && <p className="soft m-0">✓ Every link opens.</p>}
            {groups.filter(([, rows]) => rows.length > 0).map(([label, rows]) => (
                <div key={label} className="mb-4">
                    <h3 className="field-label">{label} · {rows.length}</h3>
                    {label === 'Open by hand' && <p className="mono text-xs muted mt-0">The site didn&apos;t let our script in or didn&apos;t answer: the link may be fine.</p>}
                    <ul className="grid grid-cols-1 gap-3 list-none p-0 m-0">
                        {rows.map(p => (
                            <li key={p.url} className="text-sm border-b border-dashed border-[var(--line)] pb-2 min-w-0">
                                <a className="link break-all" href={p.url} target="_blank" rel="noopener noreferrer">{p.url} ↗</a>
                                <span className="mono text-xs ml-2" style={{ color: p.gone ? 'var(--danger)' : 'var(--gold)' }}>{p.problem}</span>
                                <span className="block mono text-xs muted mt-1">
                                    {p.usedAt.map((l, i) => <span key={`${l.page}${l.what}${i}`}>{i > 0 && ' · '}<Link className="link" to={l.page}>{l.name}</Link> ({l.what})</span>)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </section>
    )
}

function DuplicateArtists() {
    const [state, setState] = useState({ loading: true, groups: [], error: '' })
    const [busy, setBusy] = useState(null)
    useEffect(() => {
        const controller = new AbortController()
        fetchDuplicateArtists(controller.signal)
            .then(groups => setState({ loading: false, groups, error: '' }))
            .catch(err => { if (!controller.signal.aborted) setState({ loading: false, groups: [], error: errorOf(err, 'Could not load.') }) })
        return () => controller.abort()
    }, [])

    // Merges every other name of the group into the one picked; merges can't be undone, so it asks first
    const keep = async (group, into) => {
        const others = group.names.filter(n => n !== into)
        if (!window.confirm(`Merge ${others.join(', ')} into "${into}"? Their events become ${into}'s. This can't be undone.`)) return
        setBusy(group.key)
        try {
            for (const from of others) await mergeArtists(from, into)
            setState(s => ({ ...s, groups: s.groups.filter(g => g.key !== group.key), error: '' }))
        } catch (err) {
            setState(s => ({ ...s, error: errorOf(err, 'Could not merge.') }))
        } finally {
            setBusy(null)
        }
    }

    // Stage names and notes the line-up parser took for artists ("Main Floor", "More TBA"): hidden, not merged
    const hideAll = async (group) => {
        if (!window.confirm(`Hide ${group.names.join(', ')}? They stop counting as artists (Admin -> History can undo it).`)) return
        setBusy(group.key)
        try {
            for (const name of group.names) await setArtistHidden(name, true)
            setState(s => ({ ...s, groups: s.groups.filter(g => g.key !== group.key), error: '' }))
        } catch (err) {
            setState(s => ({ ...s, error: errorOf(err, 'Could not hide them.') }))
        } finally {
            setBusy(null)
        }
    }

    return (
        <section className="panel">
            <h2 className="panel__label">Probably the same artist{state.loading ? '' : ` · ${state.groups.length}`}</h2>
            <p className="mono text-xs muted mt-0">
                Names from the line-ups that differ only in brackets, &quot;DJ&quot;, &quot;live&quot; or punctuation. Press the name to keep:
                the others are merged into it. Not the same person? Just leave the row. Not artists at all (a stage name, a note)? ✕ hides them.
            </p>
            {state.error && <p className="notice">{state.error}</p>}
            {state.loading ? <p className="mono text-xs muted">Loading…</p>
                : state.groups.length === 0 ? <p className="soft m-0">✓ No look-alike names.</p>
                : (
                    <ul className="grid gap-2 list-none p-0 m-0">
                        {state.groups.slice(0, 80).map(group => (
                            <li key={group.key} className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="mono text-xs muted">keep:</span>
                                {group.names.map(name => (
                                    <button key={name} type="button" className="chip" disabled={busy === group.key}
                                        onClick={() => keep(group, name)} title={`Keep "${name}", merge the others into it`}>{name}</button>
                                ))}
                                <button type="button" className="btn btn--ghost btn--danger ml-auto" disabled={busy === group.key}
                                    onClick={() => hideAll(group)} title="Not artists at all (a stage, a note): hide them">✕ Not artists</button>
                            </li>
                        ))}
                    </ul>
                )}
        </section>
    )
}

// Releases with no track list stay off the artist pages: who has them, owners first, so they can be asked to add tracks
function HiddenReleases() {
    const [state, setState] = useState({ loading: true, rows: [], error: '' })
    const [onlyOwned, setOnlyOwned] = useState(true)
    useEffect(() => {
        const controller = new AbortController()
        fetchHiddenReleases(controller.signal)
            .then(rows => setState({ loading: false, rows, error: '' }))
            .catch(err => { if (!controller.signal.aborted) setState({ loading: false, rows: [], error: errorOf(err, 'Could not load.') }) })
        return () => controller.abort()
    }, [])
    const rows = onlyOwned ? state.rows.filter(r => r.owned) : state.rows
    const total = state.rows.reduce((n, r) => n + r.count, 0)
    return (
        <section className="panel">
            <h2 className="panel__label">Releases without tracks{state.loading ? '' : ` · ${total}`}</h2>
            <p className="mono text-xs muted mt-0">
                A release with no track list doesn&apos;t show on the artist&apos;s page. Artists who look after their page can add the
                tracks themselves (Edit → Albums → Details): write to them. The others we fill from Deezer or by hand.
            </p>
            <div className="flex flex-wrap gap-2 mb-3 mono text-xs" role="group" aria-label="Show">
                <button type="button" className={`chip${onlyOwned ? ' is-on' : ''}`} aria-pressed={onlyOwned} onClick={() => setOnlyOwned(true)}>
                    With an owner · {state.rows.filter(r => r.owned).length}</button>
                <button type="button" className={`chip${!onlyOwned ? ' is-on' : ''}`} aria-pressed={!onlyOwned} onClick={() => setOnlyOwned(false)}>
                    All artists · {state.rows.length}</button>
            </div>
            {state.error && <p className="notice">{state.error}</p>}
            {state.loading ? <p className="mono text-xs muted">Loading…</p>
                : rows.length === 0 ? <p className="soft m-0">✓ Nothing hidden here.</p>
                : (
                    <ul className="grid gap-2 list-none p-0 m-0">
                        {rows.slice(0, 100).map(r => (
                            <li key={r.slug} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm border-b border-dashed border-[var(--line)] pb-2">
                                <Link className="link font-medium" to={`/artists/${r.slug}`}>{r.name}</Link>
                                {r.owned && <span className="mono text-xs" style={{ color: 'var(--gold)' }}>owner</span>}
                                <span className="mono text-xs muted">{r.count} hidden: {r.titles.slice(0, 4).join(' · ')}{r.titles.length > 4 ? ' …' : ''}</span>
                            </li>
                        ))}
                    </ul>
                )}
        </section>
    )
}

// Artists whose place on the map the public tags (MusicBrainz, Last.fm in map/data/sources.json) don't back,
// or point somewhere else: a list to go through one by one. Built in the browser, the tags ship with the site.
function GenresToCheck() {
    const rows = Object.entries(sources).flatMap(([artist, src]) => {
        const placed = genresOfArtist(artist)
        if (placed.length === 0) return []
        const unconfirmed = placed.filter(g => src.check[g.id] === 'unconfirmed').map(g => g.id)
        const suggest = src.suggest.filter(id => GENRE_NAMES[id] && !placed.some(g => g.id === id))
        return unconfirmed.length || suggest.length ? [{ artist, src, placed, unconfirmed, suggest }] : []
    }).sort((a, b) => b.unconfirmed.length - a.unconfirmed.length || a.artist.localeCompare(b.artist))

    return (
        <section className="panel">
            <h2 className="panel__label">Genres to check · {rows.length}</h2>
            <p className="mono text-xs muted mt-0">
                Artists whose genre on the map the public tags (MusicBrainz, Last.fm) don&apos;t confirm, or whose tags point to
                another genre too. Tags can be wrong: open the sources, then fix it in Artist genres or leave it.
            </p>
            {rows.length === 0 ? <p className="soft m-0">✓ The tags back every placement.</p> : (
                <ul className="rows">
                    {rows.map(({ artist, src, placed, unconfirmed, suggest }) => (
                        <li key={artist} className="rows__item">
                            <span className="rows__name">
                                <b>{artist}</b>{' '}
                                <span className="muted">· on {placed.map(g => g.name).join(', ')}</span>
                                {unconfirmed.length > 0 && (
                                    <span className="mono text-xs" style={{ color: 'var(--danger)' }}>
                                        {' '}· not confirmed: {unconfirmed.map(id => GENRE_NAMES[id]).join(', ')}
                                    </span>
                                )}
                                {suggest.length > 0 && (
                                    <span className="mono text-xs" style={{ color: 'var(--gold)' }}>
                                        {' '}· tags point to: {suggest.map(id => GENRE_NAMES[id]).join(', ')}
                                    </span>
                                )}
                                {src.tags.length > 0 && <span className="block mono text-xs muted">tags: {src.tags.slice(0, 8).join(' · ')}</span>}
                            </span>
                            <span className="flex flex-wrap items-center gap-3 mono text-xs">
                                {src.musicbrainz && <a className="link" href={`https://musicbrainz.org/artist/${src.musicbrainz}`} target="_blank" rel="noopener noreferrer">MusicBrainz ↗</a>}
                                {src.discogs && <a className="link" href={`https://www.discogs.com/artist/${src.discogs}`} target="_blank" rel="noopener noreferrer">Discogs ↗</a>}
                                {src.lastfm && <a className="link" href={src.lastfm} target="_blank" rel="noopener noreferrer">Last.fm ↗</a>}
                                <Link className="link" to={`/admin/genres?artist=${encodeURIComponent(artist)}`}>Fix →</Link>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

export default AdminUpkeep
