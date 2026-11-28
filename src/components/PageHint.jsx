import { useState } from 'react'
import { createPortal } from 'react-dom'

// A one-time tip the first time a page opens (after the quick guide on the galaxy); "Got it" and it's gone for good
export default function PageHint({ id, title, children }) {
    const key = `hint:${id}`
    const [open, setOpen] = useState(() => {
        try { return !localStorage.getItem(key) } catch { return false }
    })
    if (!open) return null
    const close = () => {
        try { localStorage.setItem(key, '1') } catch { /* shows again next time */ }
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
