import { useEffect, useState } from 'react'

// Android app only (in place of "+ Calendar"): two notifications from the phone itself, the day before at noon and
// two hours before the start. No server and no account needed; tapping again takes them off.
const at = (startsAt) => new Date(startsAt.length === 10 ? `${startsAt}T20:00:00` : startsAt)

function times(startsAt) {
    const start = at(startsAt)
    const dayBefore = new Date(start); dayBefore.setDate(dayBefore.getDate() - 1); dayBefore.setHours(12, 0, 0, 0)
    const twoHours = new Date(start.getTime() - 2 * 3600 * 1000)
    return [dayBefore, twoHours].filter(t => t.getTime() > Date.now() + 60 * 1000)
}

// Notification ids from the event id (two per event)
const ids = (eventId) => [Number(eventId) % 1000000000 * 2, Number(eventId) % 1000000000 * 2 + 1]

export default function RemindButton({ eventId, name, town, startsAt }) {
    const [on, setOn] = useState(false)
    const [note, setNote] = useState('')

    useEffect(() => {
        import('@capacitor/local-notifications').then(({ LocalNotifications }) =>
            LocalNotifications.getPending().then(({ notifications }) =>
                setOn(notifications.some(n => ids(eventId).includes(n.id))))).catch(() => {})
    }, [eventId])

    if (!startsAt) return null
    const when = times(startsAt)
    if (!when.length && !on) return null

    const toggle = async () => {
        const { LocalNotifications } = await import('@capacitor/local-notifications')
        if (on) {
            await LocalNotifications.cancel({ notifications: ids(eventId).map(id => ({ id })) })
            setOn(false); setNote('Reminder off')
            return
        }
        const perm = await LocalNotifications.requestPermissions()
        if (perm.display !== 'granted') { setNote('Notifications are off for Map of Psy in the phone settings'); return }
        const [first, second] = ids(eventId)
        await LocalNotifications.schedule({
            notifications: when.map((t, i) => ({
                id: when.length === 2 ? [first, second][i] : (t.getHours() === 12 ? first : second),
                title: name,
                body: (t.getHours() === 12 && t.getMinutes() === 0 ? 'Tomorrow' : 'In two hours') + (town ? ` in ${town}` : ''),
                schedule: { at: t },
                // An inexact alarm: a few minutes either way is fine, and Android then asks for no extra permission
                isExactNotification: false,
                extra: { path: `/events/${eventId}` },
            })),
        })
        setOn(true); setNote('You get a reminder the day before and two hours before')
    }

    return (
        <>
            <button type="button" className={on ? 'btn is-active' : 'btn'} onClick={toggle} aria-pressed={on}>
                {on ? '✓ Reminder' : '+ Remind me'}
            </button>
            {note && <span className="text-xs text-[var(--muted)]" role="status">{note}</span>}
        </>
    )
}
