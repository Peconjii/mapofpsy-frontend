// "Seen once" flags in localStorage (the quick guide, page tips). Without storage (private mode) nothing is shown,
// so a tip never gets stuck on screen
export function seen(key) {
    try { return Boolean(localStorage.getItem(key)) } catch { return true }
}

export function markSeen(key) {
    try { localStorage.setItem(key, '1') } catch { /* shows again next time */ }
}

export function forget(key) {
    try { localStorage.removeItem(key) } catch { /* nothing stored */ }
}
