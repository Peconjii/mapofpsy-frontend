import { useState } from 'react'
import { Link } from 'react-router-dom'
import { markSeen, seen } from '../seen.js'

const KEY = 'privacy:2026-12-admin'

// On the profile until closed: the privacy page changed for people who already have an account
export default function PrivacyNews() {
    const [open, setOpen] = useState(() => !seen(KEY))
    if (!open) return null
    return (
        <section className="panel" role="status">
            <h2 className="panel__label">Privacy, updated</h2>
            <p className="soft text-sm mt-0 mb-3">
                The site&apos;s admins can see which events you save or are going to, the artists and labels you follow, and your
                Festival Buddies card when it is on. Your albums, lists, &ldquo;I was there&rdquo;, crews and the town of
                &ldquo;Gigs near you&rdquo; are not shown to them. <Link className="link" to="/privacy">Read more →</Link>
            </p>
            <button type="button" className="btn btn--ghost" onClick={() => { markSeen(KEY); setOpen(false) }}>Got it</button>
        </section>
    )
}
