import { useEffect, useRef, useState } from 'react'
import { takeAfterLogin } from '../utils/afterLogin.js'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isNative } from '../native.js'
import api from '../api/backend'

// The OAuth client id from Google Cloud Console comes from the backend (GOOGLE_CLIENT_ID on Render); while it is
// empty, or the backend can't be reached, there is no Google button
let clientIdRequest
function loadClientId() {
    clientIdRequest ??= api.get('/api/auth/google')
        .then(response => response.data?.clientId || null)
        .catch(() => {
            clientIdRequest = null
            return null
        })
    return clientIdRequest
}

let googleScript
function loadGoogle() {
    googleScript ??= new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.onload = () => resolve(window.google)
        script.onerror = () => {
            googleScript = null
            reject(new Error('Google sign-in did not load'))
        }
        document.head.appendChild(script)
    })
    return googleScript
}

// Google warns when it is set up more than once, so it is set up once per client id; its callback calls the
// handler of the button on screen
let initializedFor = null
let onCredential = null

/**
 * "Continue with Google" on the login and register pages. A Google account with no account here yet picks a
 * username first (the backend suggests one from the Google name); onNewAccount(true) lets the page hide its own
 * form meanwhile.
 */
function GoogleSignIn({ onNewAccount }) {
    const buttonRef = useRef(null)
    const { loginWithGoogle } = useAuth()
    const navigate = useNavigate()
    const [error, setError] = useState('')
    // Set when the Google account needs a username: { credential, email }
    const [newAccount, setNewAccount] = useState(null)
    const [username, setUsername] = useState('')
    const [clientId, setClientId] = useState(null)

    useEffect(() => {
        let cancelled = false
        loadClientId().then(id => !cancelled && setClientId(id))
        return () => { cancelled = true }
    }, [])

    async function handleCredential(credential) {
        setError('')
        try {
            const needs = await loginWithGoogle(credential)
            if (needs) {
                setNewAccount({ credential, email: needs.email })
                setUsername(needs.suggestedUsername)
                onNewAccount?.(true)
            } else {
                navigate(takeAfterLogin())
            }
        } catch (err) {
            setError(err.response?.data?.message || "Google sign-in didn't work. Try again.")
        }
    }

    // Google is set up once per visit, so its callback calls whichever button is on screen now
    useEffect(() => {
        onCredential = handleCredential
    })

    // The button is drawn by Google again each time it is on screen (also after "Back")
    useEffect(() => {
        if (!clientId || newAccount || isNative) return
        let cancelled = false
        loadGoogle().then(google => {
            if (cancelled || !buttonRef.current) return
            if (initializedFor !== clientId) {
                google.accounts.id.initialize({
                    client_id: clientId,
                    callback: ({ credential }) => onCredential?.(credential),
                })
                initializedFor = clientId
            }
            google.accounts.id.renderButton(buttonRef.current, {
                theme: 'filled_black',
                size: 'large',
                text: 'continue_with',
                // In English like the rest of the site; otherwise Google uses the browser's language
                locale: 'en',
                width: Math.min(buttonRef.current.offsetWidth || 320, 400),
            })
        }).catch(() => {
            if (!cancelled) setError('Google sign-in could not load. Use a username and password instead.')
        })
        return () => { cancelled = true }
    }, [clientId, newAccount])

    function back() {
        setNewAccount(null)
        setError('')
        onNewAccount?.(false)
    }

    async function createAccount(e) {
        e.preventDefault()
        setError('')
        try {
            await loginWithGoogle(newAccount.credential, username.trim())
            navigate(takeAfterLogin())
        } catch (err) {
            const status = err.response?.status
            setError(status === 409 ? 'That username is taken. Try another one.'
                : status === 401 ? 'The Google sign-in expired. Go back and continue with Google again.'
                    : err.response?.data?.errors?.username ? 'A username has 3 to 50 characters.'
                        : err.response?.data?.message || 'Could not make the account. Try again.')
        }
    }

    // In the Android app Google's web button can't work: the phone's own Google account picker gives the same token
    async function nativeGoogle() {
        setError('')
        try {
            const { SocialLogin } = await import('@capgo/capacitor-social-login')
            await SocialLogin.initialize({ google: { webClientId: clientId, mode: 'online', skipAuthOnlyAuthorizationAfterSignIn: true } })
            const { result } = await SocialLogin.login({ provider: 'google', options: {} })
            if (result?.idToken) await handleCredential(result.idToken)
        } catch (err) {
            // Closing the account picker is not an error
            if (!/cancel/i.test(String(err?.message || err))) setError("Google sign-in didn't work. Try again.")
        }
    }

    if (!clientId) return null

    if (newAccount) {
        return (
            <form onSubmit={createAccount} className="grid gap-4 mt-4">
                <p className="muted text-sm m-0">
                    New here with Google ({newAccount.email}). Pick the username others will see:
                </p>
                {error && <p className="notice m-0">{error}</p>}
                <div>
                    <label htmlFor="google-username" className="field-label">Username</label>
                    <input
                        id="google-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="field"
                    />
                </div>
                <button type="submit" className="btn btn--primary btn--block">Create account</button>
                <button type="button" className="btn btn--ghost btn--block" onClick={back}>Back</button>
            </form>
        )
    }

    return (
        <div className="grid gap-4 mt-4">
            {error && <p className="notice m-0">{error}</p>}
            {isNative
                ? <button type="button" className="btn btn--block" onClick={nativeGoogle}>Continue with Google</button>
                : <div ref={buttonRef} className="google-button" />}
            <p className="mono text-xs muted text-center m-0">// or with a username</p>
        </div>
    )
}

export default GoogleSignIn
