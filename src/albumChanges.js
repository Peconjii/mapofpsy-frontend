// Albums: which releases came, went or changed (titles; the copies hold the whole list with tracks)
export function albumsChanges(before, after) {
    const list = (json) => {
        try { return JSON.parse(json)?.albums ?? [] } catch { return [] }
    }
    const name = (a) => (a.year ? `${a.title} (${a.year})` : a.title)
    const a = list(before)
    const b = list(after)
    const byTitle = (xs) => new Map(xs.map(x => [x.title.toLowerCase(), x]))
    const was = byTitle(a)
    const now = byTitle(b)
    const added = b.filter(x => !was.has(x.title.toLowerCase())).map(name)
    const removed = a.filter(x => !now.has(x.title.toLowerCase())).map(name)
    const changed = b.filter(x => was.has(x.title.toLowerCase()) && JSON.stringify(was.get(x.title.toLowerCase())) !== JSON.stringify(x)).map(name)
    const parts = [
        added.length && `added ${added.join(', ')}`,
        removed.length && `removed ${removed.join(', ')}`,
        changed.length && `changed ${changed.join(', ')}`,
    ].filter(Boolean)
    return parts.length ? `${parts.join(' · ')} (${b.length} releases)` : `no change (${b.length} releases)`
}

// The artist's slug kept in an albums copy
export function albumsSlug(json) {
    try { return JSON.parse(json)?.slug ?? null } catch { return null }
}
