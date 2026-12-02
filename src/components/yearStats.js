// The numbers of "Your year in psy" (YearInPsy.jsx), kept apart so they can be tested

/** Great-circle distance in km between two { lat, lon } */
export function km(a, b) {
    const rad = Math.PI / 180
    const dLat = (b.lat - a.lat) * rad
    const dLon = (b.lon - a.lon) * rad
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
    return 6371 * 2 * Math.asin(Math.sqrt(h))
}

/** km from event to event in date order; events without a place are skipped */
export function travelled(events) {
    const placed = [...events].sort((a, b) => (a.dateStart ?? '').localeCompare(b.dateStart ?? ''))
        .filter(e => e.lat != null && e.lon != null)
    let total = 0
    for (let i = 1; i < placed.length; i++) total += km(placed[i - 1], placed[i])
    return Math.round(total)
}

/** The n most counted keys of a Map, most first */
export const top = (counts, n) => [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
