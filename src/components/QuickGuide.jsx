import { useEffect, useState } from 'react'
import { GUIDE_KEY as KEY } from '../quickGuide.js'

// The first time someone opens the galaxy: a short tour on the real map. Each step moves the galaxy (opens a style,
// the next ship, the ship console) and lights up the part it talks about; the rest of the screen goes dark. Seen once
// per browser/phone; "Guide" in the More sheet shows it again.
const galaxy = (what) => window.dispatchEvent(new CustomEvent('guide:galaxy', { detail: what }))
const cockpit = (open) => window.dispatchEvent(new CustomEvent('guide:cockpit', { detail: open }))
// On phones the console starts folded and goes back to it; on a computer it starts open and stays so
const fold = () => { if (phone()) cockpit(false) }
const tabs = (...n) => () => [...document.querySelectorAll('.bottom-nav__tab')].filter((_, i) => n.includes(i))
const one = (selector) => () => [document.querySelector(selector)].filter(Boolean)
const openCard = one('.hud:not(.hud--idle)')
// On a computer there is no tab bar at the bottom: the links are in the top bar, the galaxy's tools above the map
const links = (...names) => () => [...document.querySelectorAll('.site-nav__links a')].filter(a => names.includes(a.textContent.trim()))
const phone = () => window.matchMedia('(max-width: 700px)').matches

const STEPS = [
    { tag: 'Welcome aboard', title: 'Map of Psy',
        text: 'A galaxy of psytrance. Every glowing star is a style, from Goa to hi-tech, coloured by family. Here is a quick look around.',
        enter: () => { galaxy('clear'); fold() } },
    { tag: 'Styles', title: 'Tap a star',
        text: 'Tapping a style opens its card: its sound, history and key tracks. Zoom in close to see its artists orbiting.',
        enter: () => galaxy('genre'), target: openCard },
    { tag: 'Ships', title: 'Events are ships',
        text: 'Each ▲ is an upcoming event, flying in its style. This is the next one: tap any ship to open it like this.',
        enter: () => galaxy('ship'), target: openCard },
    { tag: 'Ship navigation', title: 'Every ship in one list',
        text: 'The console lists the ships of this week or month. ⚓ Harbour holds the events whose genre is not known yet.',
        enter: () => { galaxy('clear'); cockpit(true) }, target: one('.cockpit') },
    { tag: 'Tabs', title: 'Events · Map · Search',
        text: 'Events: the full list, soonest first, with filters. Map: where they are on the globe. Search: artists, labels, festivals and events.',
        enter: fold, target: tabs(1, 2, 3),
        desk: { title: 'Events · World map · Search', target: links('Events', 'World map', 'Search'),
            text: 'In the top bar. Events: the full list, soonest first, with filters. World map: where they are on the globe. Search: artists, labels, festivals and events.' } },
    { tag: 'More', title: 'The More tab',
        text: 'Year on the map (play history from 1965), Artists, Labels, Festivals, adding an event, and your login.',
        target: tabs(4),
        desk: { tag: 'Galaxy tools', title: 'Tours, quiz and time travel', target: one('.topbar__tools'),
            text: 'Above the map: search the galaxy, take a guided tour, browse labels, play the quiz or jump somewhere new. Bottom right, ▶ plays its history from 1965.' } },
    { tag: 'Your events', title: "I'm going · crew",
        text: "Open an event to press I'm going and ♡, and make a crew for your friends. Follow artists to hear about their gigs.",
        target: tabs(1), desk: { target: links('Events') } },
]

// A step as this screen shows it: a computer gets its own target and words where the layout differs
const stepAt = (i) => (phone() || !STEPS[i].desk ? STEPS[i] : { ...STEPS[i], ...STEPS[i].desk })

const PAD = 6

function boxOf(elements) {
    const rects = elements.map(el => el.getBoundingClientRect()).filter(r => r.width && r.height)
    if (!rects.length) return null
    const left = Math.min(...rects.map(r => r.left)) - PAD
    const top = Math.min(...rects.map(r => r.top)) - PAD
    // Kept inside the screen, so its frame is whole even for the tab bar at the very bottom
    const right = Math.min(Math.max(...rects.map(r => r.right)) + PAD, window.innerWidth - 2)
    const bottom = Math.min(Math.max(...rects.map(r => r.bottom)) + PAD, window.innerHeight - 2)
    return { left: Math.max(left, 2), top: Math.max(top, 2), width: right - Math.max(left, 2), height: bottom - Math.max(top, 2) }
}

export default function QuickGuide() {
    const [step, setStep] = useState(() => {
        // Not over a shared link to a style or ship (that visitor came to see it); it waits for their next visit
        if (window.location.search) return null
        try { return localStorage.getItem(KEY) ? null : 0 } catch { return null }
    })
    const [box, setBox] = useState(null)

    useEffect(() => {
        const open = () => setStep(0)
        window.addEventListener('quick-guide', open)
        return () => window.removeEventListener('quick-guide', open)
    }, [])

    // Each step moves the galaxy once, then follows its target while the camera flies and panels slide in
    useEffect(() => {
        if (step === null) return
        const s = stepAt(step)
        s.enter?.()
        let frame
        const follow = () => {
            const next = s.target ? boxOf(s.target()) : null
            setBox(prev => (prev && next && Math.abs(prev.left - next.left) + Math.abs(prev.top - next.top)
                + Math.abs(prev.width - next.width) + Math.abs(prev.height - next.height) < 1) ? prev : next)
            frame = requestAnimationFrame(follow)
        }
        // The galaxy's data (ships) may still be loading on the first visit: the step tries once more
        const retry = setTimeout(() => s.enter?.(), 1500)
        follow()
        return () => { cancelAnimationFrame(frame); clearTimeout(retry) }
    }, [step])

    if (step === null) return null
    const close = () => {
        try { localStorage.setItem(KEY, '1') } catch { /* shows again next time */ }
        galaxy('clear')
        fold()
        setStep(null)
        setBox(null)
    }
    const s = stepAt(step)
    const last = step === STEPS.length - 1
    // The card goes where the lit part isn't: under it when it is in the top half, above it otherwise
    const below = box && box.top + box.height / 2 < window.innerHeight / 2
    const cardStyle = !box ? {}
        : below ? { top: Math.min(box.top + box.height + 12, window.innerHeight - 230) }
            : { bottom: Math.min(window.innerHeight - box.top + 12, window.innerHeight - 230) }

    return (
        <div className="guide" role="dialog" aria-modal="true" aria-labelledby="guide-title">
            {box
                ? <div className="guide__spot" style={box} aria-hidden="true" />
                : <div className="guide__shade" aria-hidden="true" />}
            <div className={box ? 'guide__card is-pinned' : 'guide__card'} style={cardStyle}>
                <p className="guide__tag mono">// {s.tag} · {step + 1} / {STEPS.length}</p>
                <h2 id="guide-title" className="guide__title">{s.title}</h2>
                <p className="guide__text">{s.text}</p>
                <div className="guide__dots" aria-hidden="true">
                    {STEPS.map((_, i) => <span key={i} className={i === step ? 'is-on' : ''} />)}
                </div>
                <div className="guide__buttons">
                    <button type="button" className="btn btn--ghost" onClick={close}>Skip</button>
                    {step > 0 && <button type="button" className="btn btn--ghost" onClick={() => setStep(step - 1)}>Back</button>}
                    <button type="button" className="btn btn--primary" onClick={() => (last ? close() : setStep(step + 1))}>
                        {last ? 'Start exploring' : 'Next'}
                    </button>
                </div>
            </div>
        </div>
    )
}
