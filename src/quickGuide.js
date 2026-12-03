import { forget } from './seen.js'

// Opens the quick guide (components/QuickGuide.jsx) again, from "Guide" in the More sheet
// A new guide gets a new key, so people who saw the old one see it once more
export const GUIDE_KEY = 'guideSeen:2'

// Window events between the guide and the galaxy: open the guide, move the galaxy, fold/unfold the ship console
export const GUIDE_EVENTS = { open: 'quick-guide', galaxy: 'guide:galaxy', cockpit: 'guide:cockpit' }

export function showGuide() {
    // Also works when the galaxy isn't on screen yet: it opens the guide when it comes
    forget(GUIDE_KEY)
    window.dispatchEvent(new Event(GUIDE_EVENTS.open))
}
