import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { setGoing } from '../api/backend.js'

// "I'm going" toggle with how many people are going. `status` is { count, going } from the
// backend (null while loading); the parent keeps it and gets the new one through `onChange`.
// `past`: the event is over, so the same mark reads "I was there".
function GoingButton({ eventId, status, onChange, past = false, className = '' }) {
    const { user } = useAuth()
    const navigate = useNavigate()
    const [saving, setSaving] = useState(false)
    const [failed, setFailed] = useState(false)

    const going = Boolean(user && status?.going)
    const count = status?.count ?? 0
    const text = past ? 'I was there' : "I'm going"

    const toggle = async () => {
        // Going is saved per account, so guests are sent to log in first
        if (!user) return navigate('/login')
        setSaving(true)
        setFailed(false)
        try {
            onChange(await setGoing(eventId, !going))
        } catch (err) {
            console.error('Could not update going:', err)
            setFailed(true)
        } finally {
            setSaving(false)
        }
    }

    return (
        <button
            onClick={toggle}
            disabled={saving}
            title={failed ? 'Could not save, try again' : going ? 'Marked. Click to undo' : past ? 'Keep it with the events you were at' : 'Let others know you are going'}
            className={`btn${going ? ' is-on' : ''}${failed ? ' btn--danger' : ''} ${className}`}
        >
            <span>{going && '✓ '}{text}</span>
            {count > 0 && <span className="btn__count">{count}</span>}
        </button>
    )
}

export default GoingButton
