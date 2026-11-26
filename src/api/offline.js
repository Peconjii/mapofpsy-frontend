// The Android app without internet: pages that were opened before (an event, its timetable, saved events,
// artists) open again from the copy kept on the phone. Only GET answers, only in the app (see client.js).
const PREFIX = 'offline:'
const MAX = 150
const KEEP = /^\/api\/(events(\/\d+(\/(details|timetable))?)?$|events\/map$|map\/|me\/(going|favorites|buddy)|favorites|crews\/|artists(\/[^/]+)?$|festivals|labels\/overview)/

const keyOf = (config) => {
    const url = (config.url || '').replace(/^https?:\/\/[^/]+/, '')
    const query = config.params ? '?' + new URLSearchParams(config.params).toString() : ''
    return { path: url.split('?')[0], key: PREFIX + url + query }
}

export function remember(response) {
    const { path, key } = keyOf(response.config)
    if (response.config.method !== 'get' || !KEEP.test(path)) return
    try {
        localStorage.setItem(key, JSON.stringify({ at: Date.now(), data: response.data }))
        const keys = Object.keys(localStorage).filter(k => k.startsWith(PREFIX))
        if (keys.length > MAX) {
            keys.map(k => [k, JSON.parse(localStorage.getItem(k)).at]).sort((a, b) => a[1] - b[1])
                .slice(0, keys.length - MAX).forEach(([k]) => localStorage.removeItem(k))
        }
    } catch {
        // Full storage: the page just isn't kept
    }
}

/** The kept answer for a request that failed without reaching the server, or null */
export function recall(error) {
    const config = error?.config
    if (!config || config.method !== 'get' || error.response) return null
    try {
        const saved = JSON.parse(localStorage.getItem(keyOf(config).key))
        return saved ? { data: saved.data, status: 200, statusText: 'OK (offline)', headers: {}, config } : null
    } catch {
        return null
    }
}

/** Logging out: the kept pages (some are the account's own) leave the phone */
export function forgetOffline() {
    try {
        Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).forEach(k => localStorage.removeItem(k))
    } catch {
        // nothing kept
    }
}
