import { Link } from 'react-router-dom'
import { KOFI, PAYPAL } from '../support.js'

const AUTHOR_NAME = 'Petar Vlku'
const GITHUB_PROFILE = 'https://github.com/Peconjii'
const LINKEDIN_PROFILE = 'https://www.linkedin.com/in/petar-vlku-a6445b294/'
// The site's own Instagram (not Petar's): tours, quizzes and news from the map
const INSTAGRAM = 'https://www.instagram.com/mapofpsy/'

const repos = [
    { label: 'Frontend', href: 'https://github.com/Peconjii/psytrance-tracker' },
    { label: 'Backend', href: 'https://github.com/Peconjii/psytrance-tracker-backend' },
]

const dataSources = [
    { label: 'Goabase', href: 'https://www.goabase.net' },
    { label: 'Open-Meteo', href: 'https://open-meteo.com' },
    { label: 'YouTube', href: 'https://www.youtube.com' },
    { label: 'OpenStreetMap', href: 'https://www.openstreetmap.org/copyright' },
]

// What the galaxy's artists, genres and label crews were checked against (see About → How we check the data)
const checkedAgainst = [
    { label: 'MusicBrainz', href: 'https://musicbrainz.org' },
    { label: 'Discogs', href: 'https://www.discogs.com' },
    { label: 'Last.fm', href: 'https://www.last.fm' },
    { label: 'Spotify', href: 'https://open.spotify.com' },
    { label: 'Deezer', href: 'https://www.deezer.com' },
    { label: 'Bandcamp', href: 'https://bandcamp.com' },
]

function ExternalLink({ href, children, ...props }) {
    return (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
            {children}
        </a>
    )
}

function Footer() {
    return (
        <footer className="site-footer">
            <div className="site-footer__inner">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="m-0">
                        <span className="site-footer__brand">Map of Psy</span>
                        {' '}· built by <ExternalLink href={LINKEDIN_PROFILE}>{AUTHOR_NAME}</ExternalLink>
                    </p>
                    <p className="m-0">
                        <Link to="/about">About</Link> · <ExternalLink href={KOFI}>♡ Support</ExternalLink>{PAYPAL && <> · <ExternalLink href={PAYPAL}>PayPal ↗</ExternalLink></>} · <Link to="/feedback">✎ Feedback</Link> · <a href="mailto:hello@mapofpsy.com">hello@mapofpsy.com</a> ·{' '}
                        <ExternalLink href={INSTAGRAM}>Instagram ↗</ExternalLink> ·{' '}
                        <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link> ·{' '}
                        <ExternalLink href={GITHUB_PROFILE}>GitHub ↗</ExternalLink>
                        {LINKEDIN_PROFILE && <> · <ExternalLink href={LINKEDIN_PROFILE}>LinkedIn ↗</ExternalLink></>}
                    </p>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                    <p className="m-0">
                        Source code:{' '}
                        {repos.map((repo, i) => (
                            <span key={repo.href}>
                                {i > 0 && ' · '}
                                <ExternalLink href={repo.href}>{repo.label}</ExternalLink>
                            </span>
                        ))}
                    </p>
                    <p className="m-0">
                        Data:{' '}
                        {dataSources.map((source, i) => (
                            <span key={source.href}>
                                {i > 0 && ' · '}
                                <ExternalLink href={source.href}>{source.label}</ExternalLink>
                            </span>
                        ))}
                    </p>
                    <p className="m-0">
                        Checked against:{' '}
                        {checkedAgainst.map((source, i) => (
                            <span key={source.href}>
                                {i > 0 && ' · '}
                                <ExternalLink href={source.href}>{source.label}</ExternalLink>
                            </span>
                        ))}
                        {' · '}<Link to="/about#sources">how ↗</Link>
                    </p>
                </div>
                <p className="m-0">
                    © {new Date().getFullYear()} {AUTHOR_NAME} · Event data from Goabase’s public API. Map of Psy is an independent
                    project, not run by Goabase. The backend runs on a free tier, so the first load can take a minute.
                </p>
            </div>
        </footer>
    )
}

export default Footer
