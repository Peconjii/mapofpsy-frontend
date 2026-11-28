// Push notifications in the Android app (Firebase): a logged-in phone tells the backend its token, and gets a
// notification when the timetable of an event it's going to comes out, or someone joins its crew. Tapping one opens
// its page. Nothing here runs in a browser.
import { isNative } from './native.js'
import api from './api/backend'

const KEY = 'pushToken'
let started = false

export async function startPush() {
    if (!isNative) return
    const { PushNotifications } = await import('@capacitor/push-notifications')
    if (!started) {
        started = true
        PushNotifications.addListener('registration', ({ value }) => {
            try { localStorage.setItem(KEY, value) } catch { /* only used to log the phone out again */ }
            api.post('/api/me/push', { token: value }).catch(() => {})
        })
        PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
            const path = notification.data?.path
            if (path && path.startsWith('/')) window.location.assign(path)
        })
    }
    let { receive } = await PushNotifications.checkPermissions()
    if (receive === 'prompt' || receive === 'prompt-with-rationale') {
        receive = (await PushNotifications.requestPermissions()).receive
    }
    if (receive === 'granted') await PushNotifications.register()
}

/** Before logging out: this phone gets nothing more for the account */
export async function stopPush() {
    if (!isNative) return
    let token = null, login = null
    try { token = localStorage.getItem(KEY); login = localStorage.getItem('token') } catch { /* nothing to take off */ }
    // The login is read now: logging out removes it before the request goes
    if (token && login) {
        await api.delete('/api/me/push', { data: { token }, headers: { Authorization: `Bearer ${login}` } }).catch(() => {})
    }
}
