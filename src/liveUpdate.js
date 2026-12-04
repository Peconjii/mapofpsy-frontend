// Android app: live updates. The app carries the site's files inside it; this fetches the newest site package
// (built by .github/workflows/app-web-update.yml on every push to master) and switches to it the next time the
// app goes to the background, so a site change reaches the app without a new APK.
// A package says which app version it needs ("native"): an older app skips it and shows the new-version note
// (appUpdate.js) instead. If a new package fails to start, the plugin goes back to the previous one by itself.
import { compareVersions } from './appUpdate.js'

const MANIFEST = 'https://github.com/Peconjii/mapofpsy-frontend/releases/download/app-web/latest.json'

/** Whether this manifest's package should be installed on an app at this native version running this bundle */
export function wantsPackage(manifest, nativeVersion, currentBundle) {
    if (!manifest?.version || !manifest?.url || !manifest?.checksum) return false
    if (manifest.version === currentBundle) return false
    return compareVersions(nativeVersion, manifest.native || '0') >= 0
}

export async function liveUpdate() {
    const [{ CapacitorUpdater }, { CapacitorHttp }] = await Promise.all([
        import('@capgo/capacitor-updater'), import('@capacitor/core'),
    ])
    // This bundle started fine: without this the plugin would go back to the previous one
    await CapacitorUpdater.notifyAppReady()

    const { bundle, native } = await CapacitorUpdater.current()
    // GitHub's download link has no CORS headers: the native HTTP client reads it
    const res = await CapacitorHttp.get({ url: MANIFEST, params: { t: String(Date.now()) } })
    if (res.status !== 200) return
    const manifest = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    if (!wantsPackage(manifest, native, bundle.version)) return

    const next = await CapacitorUpdater.download({ url: manifest.url, version: manifest.version, checksum: manifest.checksum })
    // Switched to on the next trip to the background, never in the middle of what someone is doing
    await CapacitorUpdater.next({ id: next.id })
}
