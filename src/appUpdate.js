// Android app: tells people with an older app that a new version is out, with a link to download it.
// The app's files are packed inside it, so a new app version reaches people only when they install it.
// Versions are the GitHub releases tagged app-X.Y.Z with an .apk (test builds are pre-releases, so those count too).
const RELEASES = 'https://api.github.com/repos/Peconjii/mapofpsy-frontend/releases?per_page=10'
const LATER = 'appUpdateLater:'

/** 1 when version a is newer than b, -1 when older, 0 when the same ("1.10.0" is newer than "1.9.2") */
export function compareVersions(a, b) {
    const pa = String(a).split('.').map(n => parseInt(n, 10) || 0)
    const pb = String(b).split('.').map(n => parseInt(n, 10) || 0)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const d = (pa[i] || 0) - (pb[i] || 0)
        if (d) return d > 0 ? 1 : -1
    }
    return 0
}

/** The newest app release in GitHub's list: { version, url } of its .apk, or null */
export function newestRelease(releases) {
    let best = null
    for (const r of releases || []) {
        const m = /^app-(\d+(?:\.\d+)*)$/.exec(r.tag_name || '')
        const apk = (r.assets || []).find(a => /\.apk$/i.test(a.name || a.browser_download_url || ''))
        if (!m || !apk || r.draft) continue
        if (!best || compareVersions(m[1], best.version) > 0) best = { version: m[1], url: apk.browser_download_url }
    }
    return best
}

export async function checkForUpdate(installed) {
    let newest
    try {
        const res = await fetch(RELEASES, { headers: { Accept: 'application/vnd.github+json' } })
        if (!res.ok) return
        newest = newestRelease(await res.json())
    } catch {
        return // offline or GitHub didn't answer: next time
    }
    if (!newest || compareVersions(newest.version, installed) <= 0) return
    try { if (localStorage.getItem(LATER + newest.version)) return } catch { /* show it */ }
    showNotice(newest)
}

function showNotice({ version, url }) {
    const box = document.createElement('aside')
    box.className = 'app-update'
    box.setAttribute('role', 'status')
    box.innerHTML = `<p><b>// Update · Map of Psy ${version}</b>A new version of the app is out.</p>`
    const download = document.createElement('a')
    download.className = 'btn'
    download.href = url
    download.target = '_blank'
    download.rel = 'noopener noreferrer'
    download.textContent = 'Download'
    const later = document.createElement('button')
    later.type = 'button'
    later.className = 'btn btn--ghost'
    later.textContent = 'Later'
    // "Later" hides this version for good; the next one asks again
    later.onclick = () => {
        try { localStorage.setItem(LATER + version, '1') } catch { /* asks again next start */ }
        box.remove()
    }
    download.onclick = () => box.remove()
    const row = document.createElement('div')
    row.append(download, later)
    box.append(row)
    document.body.appendChild(box)
}
