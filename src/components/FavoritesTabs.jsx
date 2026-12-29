import { NavLink } from 'react-router-dom'

// What the person keeps: events and albums
export default function FavoritesTabs() {
    const tab = ({ isActive }) => `chip no-underline${isActive ? ' is-on' : ''}`
    return (
        <nav className="flex flex-wrap gap-2 mb-6" aria-label="Favorites">
            <NavLink to="/favorites" end className={tab}>Events</NavLink>
            <NavLink to="/favorites/albums" className={tab}>Albums</NavLink>
        </nav>
    )
}
