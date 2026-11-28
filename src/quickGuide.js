// Opens the quick guide (components/QuickGuide.jsx) again, from "Guide" in the More sheet
// A new guide gets a new key, so people who saw the old one see it once more
export const GUIDE_KEY = 'guideSeen:2'

export function showGuide() {
    // Also works when the galaxy isn't on screen yet: it opens the guide when it comes
    try { localStorage.removeItem(GUIDE_KEY) } catch { /* the event below still opens it */ }
    window.dispatchEvent(new Event('quick-guide'))
}
