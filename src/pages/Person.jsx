import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GenreChip } from '../components/AdminParts'
import ShareButton from '../components/ShareButton.jsx'
import usePageMeta from '../hooks/usePageMeta.js'
import { artistSlug } from '../map/data/events'
import { people } from '../map/data/people'
import { artists, genresOfArtist } from '../map/data/types'
import { initials } from '../text.js'

const SHOWN = 12

// The person behind the projects: every name they make music under, the ones on the map first with their photo and
// sound, the rest as links to Discogs
function Person() {
    const { slug } = useParams()
    const person = people[slug]
    const onMap = person?.projects.filter(p => p.artist) ?? []
    const others = person?.projects.filter(p => !p.artist) ?? []
    const [allOf, setAllOf] = useState(null) // the person whose other projects are all shown
    usePageMeta({
        title: person ? `${person.name} – Psytrance Projects` : 'Person',
        description: person ? `${person.name}: the person behind ${onMap.map(p => p.artist).join(', ')} on Map of Psy.` : undefined,
        path: `/people/${slug}`,
        noindex: !person,
    })

    useEffect(() => {
        window.scrollTo(0, 0)
    }, [slug])

    if (!person) {
        return (
            <div className="page page--narrow">
                <div className="empty">
                    <p><strong>We don't have this person.</strong></p>
                    <p><Link to="/artists" className="link">Browse all artists</Link></p>
                </div>
            </div>
        )
    }

    return (
        <div className="page">
            <header className="page-head">
                <div className="page-head__tag">// The person behind the projects</div>
                <h1 className="page-title">{person.name}</h1>
                <div className="flex flex-wrap items-center gap-3 mt-3">
                    <ShareButton path={`/people/${slug}`} title={person.name} text={`${person.name}: every project on Map of Psy 🛸`} />
                    <Link className="btn btn--ghost" title="Something wrong, or you don't want this page? Tell us"
                        to={`/feedback?${new URLSearchParams({ kind: 'CORRECTION', about: 'ARTIST', ref: person.name, from: `/people/${slug}` })}`}>
                        ✎ Report
                    </Link>
                </div>
            </header>

            <section className="panel mb-4">
                <h2 className="panel__label">On the map · {onMap.length}</h2>
                <ul className="people-grid">
                    {onMap.map(p => (
                        <li key={p.artist}>
                            <Link className="people-card" to={`/artists/${encodeURIComponent(artistSlug(p.artist))}`}>
                                {artists[p.artist]?.photo
                                    ? <img src={artists[p.artist].photo} alt="" loading="lazy" referrerPolicy="no-referrer" />
                                    : <span className="people-card__initials" aria-hidden="true">{initials(p.artist)}</span>}
                                <span className="font-medium">{p.artist}</span>
                            </Link>
                            <div className="flex flex-wrap gap-1 mt-2">{genresOfArtist(p.artist).slice(0, 3).map(g => <GenreChip key={g.id} id={g.id} />)}</div>
                        </li>
                    ))}
                </ul>
            </section>

            {others.length > 0 && (
                <section className="panel mb-4">
                    <h2 className="panel__label">Other projects · {others.length}</h2>
                    <div className="flex flex-wrap gap-2">
                        {others.slice(0, allOf === slug ? undefined : SHOWN).map(p => (
                            <a key={p.url} className="chip no-underline" href={p.url} target="_blank" rel="noopener noreferrer">{p.name} ↗</a>
                        ))}
                        {others.length > SHOWN && allOf !== slug && (
                            <button type="button" className="chip" onClick={() => setAllOf(slug)}>Show all {others.length}</button>
                        )}
                    </div>
                </section>
            )}

            <p className="mono text-xs muted">
                Source: <a className="link" href={person.url} target="_blank" rel="noopener noreferrer">Discogs ↗</a>. Not every project there is psytrance.
            </p>
        </div>
    )
}

export default Person
