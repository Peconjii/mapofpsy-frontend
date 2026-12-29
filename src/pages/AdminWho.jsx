import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchVisibleBuddies, fetchWho } from '../api/backend.js'
import AdminTabs from '../components/AdminTabs'
import { COUNTRIES } from '../components/countries.js'
import { errorOf } from '../components/formErrors.js'
import usePageMeta from '../hooks/usePageMeta.js'
import { DAY_YEAR } from '../dates.js'

// [title, what one of them is, its page]
const LISTS = {
    going: ['I’m going', 'event', (key) => `/events/${key}`],
    eventFavorites: ['Favorite events', 'event', (key) => `/events/${key}`],
    artistFollows: ['Followed artists', 'artist', (key) => `/artists/${encodeURIComponent(key)}`],
    labelFollows: ['Followed labels', 'label', (key) => `/labels/${encodeURIComponent(key)}`],
}
const PAGE = 30
const countryOf = (code) => COUNTRIES.find(c => c.code === code)?.name ?? code

// Admin -> Insights -> See who: the people behind a number. Only for what the Privacy page says an admin can see.
export default function AdminWho() {
    const { what } = useParams()
    const buddies = what === 'buddies'
    const list = LISTS[what]
    const title = buddies ? 'Festival Buddies' : list?.[0] ?? 'Insights'
    usePageMeta({ title: `${title} · admin`, path: `/admin/insights/${what}`, noindex: true })
    return (
        <div className="page">
            <AdminTabs />
            <header className="page-head">
                <div className="page-head__tag">// Admin · instruments</div>
                <h1 className="page-title">{title}</h1>
                <p className="page-head__sub">Only admins see this. <Link className="link" to="/admin/insights">← Insights</Link></p>
            </header>
            {buddies ? <Buddies /> : list ? <Kept key={what} what={what} list={list} /> : <p className="notice">There is no such list.</p>}
        </div>
    )
}

function useList(load) {
    const [state, setState] = useState({ rows: null, error: '' })
    useEffect(() => {
        const controller = new AbortController()
        load(controller.signal).then(rows => setState({ rows, error: '' }))
            .catch(err => !controller.signal.aborted && setState({ rows: null, error: errorOf(err, 'Could not load the list.') }))
        return () => controller.abort()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    return state
}

function Kept({ what, list: [, one, pathOf] }) {
    const { rows, error } = useList((signal) => fetchWho(what, signal))
    const [byPerson, setByPerson] = useState(false)
    const [search, setSearch] = useState('')
    const [shown, setShown] = useState(PAGE)
    if (error) return <p className="notice">{error}</p>
    if (!rows) return <p className="mono text-xs muted">Loading…</p>

    const term = search.trim().toLowerCase()
    const groups = Map.groupBy(rows.filter(r => !term || r.username.toLowerCase().includes(term) || r.name?.toLowerCase().includes(term)),
        r => (byPerson ? r.username : r.key))
    const sorted = [...groups].sort((a, b) => b[1].length - a[1].length)
    const thing = (r) => <Link className="link" to={pathOf(r.key)}>{r.name || `${one} ${r.key}`}</Link>
    return (
        <section className="panel">
            <input type="text" className="field mb-3" placeholder={`Person or ${one}…`} aria-label="Search the list" value={search}
                onChange={(e) => { setSearch(e.target.value); setShown(PAGE) }} />
            <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Group">
                {[[false, `By ${one}`], [true, 'By person']].map(([on, label]) => (
                    <button key={label} type="button" className={`chip${byPerson === on ? ' is-on' : ''}`} aria-pressed={byPerson === on}
                        onClick={() => { setByPerson(on); setShown(PAGE) }}>{label}</button>
                ))}
            </div>
            {sorted.length === 0 ? <p className="muted text-sm m-0">Nobody here.</p> : (
                <ul className="grid grid-cols-1 gap-3 list-none p-0 m-0">
                    {sorted.slice(0, shown).map(([key, group]) => (
                        <li key={key} className="border-b border-dashed border-[var(--line)] pb-3 min-w-0">
                            <span className="font-medium">{byPerson ? `@${key}` : thing(group[0])}</span>
                            <span className="mono text-xs muted ml-2">{group.length}</span>
                            <span className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm soft">
                                {group.map(r => (
                                    <span key={r.username + r.key}>{byPerson ? thing(r) : `@${r.username}`}
                                        {r.at && <span className="mono text-xs muted"> {DAY_YEAR.format(new Date(r.at))}</span>}</span>
                                ))}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {sorted.length > shown && <button type="button" className="btn mt-4" onClick={() => setShown(shown + PAGE)}>Show more · {sorted.length - shown}</button>}
            {rows.length === 1000 && <p className="mono text-xs muted mt-3 mb-0">The newest 1000 are here.</p>}
        </section>
    )
}

function Buddies() {
    const { rows, error } = useList(fetchVisibleBuddies)
    if (error) return <p className="notice">{error}</p>
    if (!rows) return <p className="mono text-xs muted">Loading…</p>
    return (
        <section className="panel">
            <p className="mono text-xs muted mt-0">People who have Festival Buddies on now, with what they wrote there.</p>
            {rows.length === 0 ? <p className="muted text-sm m-0">Nobody yet.</p> : (
                <ul className="grid grid-cols-1 gap-3 list-none p-0 m-0">
                    {rows.map(b => (
                        <li key={b.username} className="border-b border-dashed border-[var(--line)] pb-3 min-w-0">
                            <span className="font-medium">@{b.username}</span>
                            {b.country && <span className="mono text-xs muted ml-2">{countryOf(b.country)}</span>}
                            {b.instagram && <a className="link mono text-xs ml-2" href={`https://www.instagram.com/${encodeURIComponent(b.instagram)}/`} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}
                            {b.note && <span className="block text-sm soft mt-1">{b.note}</span>}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
