// The Android app (Capacitor): the same site, packed with its files inside the app. Everything here runs only in
// the app; in a browser isNative is false and nothing changes.
// The app's address is https://mapofpsy.com (capacitor.config.json, server.hostname), so the backend lets it in like
// the site, and links that are shared from the app open the site for people without it.
import { Capacitor } from '@capacitor/core'

export const isNative = Capacitor.isNativePlatform()

export async function startNative() {
    if (!isNative) return
    const [{ App }, { StatusBar, Style }, { SplashScreen }, { Share }, { Network }] = await Promise.all([
        import('@capacitor/app'), import('@capacitor/status-bar'), import('@capacitor/splash-screen'),
        import('@capacitor/share'), import('@capacitor/network'),
    ])
    document.documentElement.classList.add('is-app')

    StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
    StatusBar.setBackgroundColor({ color: '#05040d' }).catch(() => {})
    SplashScreen.hide().catch(() => {})

    // Android's back button: back through the pages, and out of the app from the first one
    App.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) window.history.back()
        else App.exitApp()
    })

    // A tapped reminder (RemindButton) opens its event
    import('@capacitor/local-notifications').then(({ LocalNotifications }) =>
        LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
            const path = notification.extra?.path
            if (path && path.startsWith('/')) window.location.assign(path)
        })).catch(() => {})

    // The web share sheet doesn't exist in Android's WebView: the share buttons get Android's own
    navigator.share = ({ title, text, url }) => Share.share({ title, text, url, dialogTitle: title })

    // A line at the top while the phone has no internet (saved events and their timetables still open)
    const bar = document.createElement('div')
    bar.className = 'app-offline'
    bar.textContent = 'Offline · showing saved pages'
    bar.hidden = true
    document.body.appendChild(bar)
    const show = (connected) => { bar.hidden = connected }
    Network.getStatus().then(s => show(s.connected)).catch(() => {})
    Network.addListener('networkStatusChange', s => show(s.connected))

    // A newer site package: downloaded now, used from the next time the app is reopened (liveUpdate.js)
    import('./liveUpdate.js').then(({ liveUpdate }) => liveUpdate()).catch(() => {})

    // A newer app version on GitHub: a note with a download link (appUpdate.js)
    App.getInfo()
        .then(({ version }) => import('./appUpdate.js').then(({ checkForUpdate }) => checkForUpdate(version)))
        .catch(() => {})
}
