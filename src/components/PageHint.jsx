import { useState } from 'react'
import { createPortal } from 'react-dom'
import { markSeen, seen } from '../seen.js'

// A one-time tip the first time a page opens (after the quick guide on the galaxy); "Got it" and it's gone for good
export default function PageHint({ id, title, children }) {
    const key = `hint:${id}`
    const [open, setOpen] = useState(() => !seen(key))
    if (!open) return null
    const close = () => {
        markSeen(key)
        setOpen(false)
    }
    // On top of the whole page (the page's own layers, like the world map, would otherwise cover it)
    return createPortal(
        <aside className="page-hint" role="status">
            <p><b>// Tip · {title}</b>{children}</p>
            <button type="button" className="btn btn--ghost" onClick={close}>Got it</button>
        </aside>,
        document.body,
    )
}
