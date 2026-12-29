import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchInsights } from '../api/backend.js'
import AdminTabs from '../components/AdminTabs'
import StatBars from '../components/StatBars.jsx'
import { errorOf } from '../components/formErrors.js'
import usePageMeta from '../hooks/usePageMeta.js'

// What each count is: [name, what one of them is]
const USAGE = {
    going: ['I’m going', 'events'], eventFavorites: ['Favorite events', 'events'], artistFollows: ['Followed artists', 'follows'],
    labelFollows: ['Followed labels', 'follows'], albumFavorites: ['Favorite albums', 'albums'], albumLists: ['Album lists', 'lists'],
    visits: ['I was there', 'editions'], gigAreas: ['Gigs near you', 'areas'],
    crews: ['Crews, now', 'crews'], buddies: ['Festival Buddies', 'visible'], reviews: ['Reviews', 'reviews'], phones: ['Phone notifications', 'phones'],
}
// Where the people behind a number are; the others are private, so they stay numbers
const WHO = {
    going: '/admin/insights/going', eventFavorites: '/admin/insights/eventFavorites', artistFollows: '/admin/insights/artistFollows',
    labelFollows: '/admin/insights/labelFollows', buddies: '/admin/insights/buddies', reviews: '/admin/reviews',
}
const PAGES = {
    ARTIST: ['Artists', 'artists'], ORGANIZER: ['Organizers', 'organizers'], LABEL: ['Labels', 'labels'], FESTIVAL: ['Festivals', 'festivals'],
}
const pathOf = (kind, key) => `/${PAGES[kind][1]}/${encodeURIComponent(key)}`
const FEW = 12

// Admin -> Insights: what people use on the site and which pages have someone behind them. Names only where the
// Privacy page says an admin can see them (WHO); the rest it promises to keep private.
export default function AdminInsights() {
    usePageMeta({ title: 'Insights', path: '/admin/insights', noindex: true })
    const [data, setData] = useState(null)
    const [error, setError] = useState('')
    const [allFestivals, setAllFestivals] = useState(false)
    useEffect(() => {
        const controller = new AbortController()
        fetchInsights(controller.signal).then(setData).catch(err => !controller.signal.aborted && setError(errorOf(err, 'Could not load the numbers.')))
        return () => controller.abort()
    }, [])
    const tops = data ? [['Most kept albums', data.albums], ['Festivals with the most “I was there”', data.festivals]] : []
    const festivals = data?.festivalsWithoutOwner ?? []

    return (
        <div className="page">
            <AdminTabs />
            <header className="page-head">
                <div className="page-head__tag">// Admin · instruments</div>
                <h1 className="page-title">Insights</h1>
                <p className="page-head__sub">What people use and which pages have an owner. Albums, lists, crews, places and “I was there” are private: numbers only.</p>
            </header>
            {error && <p className="notice">{error}</p>}
            {!data ? !error && <p className="mono text-xs muted">Loading…</p> : (
                <div className="grid grid-cols-1 gap-6">
                    <section className="panel">
                        <h2 className="panel__label">What people use · {data.accounts} accounts</h2>
                        <ul className="rows">
                            {[...data.usage].sort((a, b) => b.people - a.people).map(u => (
                                <li key={u.key} className="rows__item" style={{ flexWrap: 'nowrap' }}>
                                    <span className="rows__name whitespace-normal">{USAGE[u.key]?.[0] ?? u.key}
                                        <span className="block mono text-xs muted">{u.total} {USAGE[u.key]?.[1]}{u.lastMonth > 0 && ` · +${u.lastMonth} in 30 days`}</span>
                                    </span>
                                    <span className="rows__meta text-right">{u.people} {u.people === 1 ? 'person' : 'people'}
                                        {WHO[u.key] && u.people > 0 && <Link className="link block" to={WHO[u.key]} aria-label={`See who: ${USAGE[u.key][0]}`}>See who →</Link>}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {tops.map(([label, rows]) => (
                            <section key={label} className="panel min-w-0">
                                <h2 className="panel__label">{label}</h2>
                                {rows.length === 0 ? <p className="muted text-sm m-0">Nobody yet.</p>
                                    : <StatBars unit="people" rows={rows.map(r => ({ key: `${r.key}${r.name}`, label: r.name, value: r.count }))} />}
                            </section>
                        ))}
                    </div>

                    <section className="panel">
                        <h2 className="panel__label">Pages with an owner</h2>
                        <ul className="rows">
                            {data.pages.map(p => (
                                <li key={p.kind} className="rows__item">
                                    <span className="rows__name">{PAGES[p.kind][0]}</span>
                                    <span className="rows__meta">{p.owned} of {p.total}{p.empty > 0 && ` · ${p.empty} empty`}</span>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="panel">
                        <h2 className="panel__label">Owned, but nothing written · {data.emptyPages.length}</h2>
                        <p className="mono text-xs muted mt-0">They claimed the page and stopped there: a message may help.</p>
                        {data.emptyPages.length === 0 ? <p className="soft m-0">✓ Every owner wrote something.</p> : (
                            <ul className="rows">
                                {data.emptyPages.map(p => (
                                    <li key={`${p.kind}${p.key}`} className="rows__item">
                                        <Link className="rows__name link" to={pathOf(p.kind, p.key)}>{p.name}</Link>
                                        <span className="rows__meta">@{p.owner} · {PAGES[p.kind][0]}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <section className="panel min-w-0">
                            <h2 className="panel__label">Artists to write to</h2>
                            <p className="mono text-xs muted mt-0">No owner yet: the most followed first, then the most gigs coming up.</p>
                            {data.artistsWithoutOwner.length === 0 ? <p className="muted text-sm m-0">Nobody.</p> : (
                                <ul className="rows">
                                    {data.artistsWithoutOwner.map(a => (
                                        <li key={a.key} className="rows__item">
                                            <Link className="rows__name link" to={pathOf('ARTIST', a.key)}>{a.name}</Link>
                                            <span className="rows__meta">{a.followers > 0 && `${a.followers} ${a.followers === 1 ? 'follower' : 'followers'} · `}{a.gigs} {a.gigs === 1 ? 'gig' : 'gigs'}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                        <section className="panel min-w-0">
                            <h2 className="panel__label">Festivals to write to · {festivals.length}</h2>
                            <p className="mono text-xs muted mt-0">No owner yet: the most “I was there” first.</p>
                            <ul className="rows">
                                {festivals.slice(0, allFestivals ? undefined : FEW).map(f => (
                                    <li key={f.key} className="rows__item">
                                        <Link className="rows__name link" to={pathOf('FESTIVAL', f.key)}>{f.name}</Link>
                                        <span className="rows__meta">{f.count > 0 && `${f.count} ${f.count === 1 ? 'person' : 'people'}`}</span>
                                    </li>
                                ))}
                            </ul>
                            {festivals.length > FEW && (
                                <button type="button" className="btn btn--ghost mt-3" onClick={() => setAllFestivals(!allFestivals)}>{allFestivals ? 'Show less' : `Show all ${festivals.length}`}</button>
                            )}
                        </section>
                    </div>
                </div>
            )}
        </div>
    )
}
