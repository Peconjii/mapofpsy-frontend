import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { startAnalytics } from './analytics.js'
import { startErrorReports } from './monitoring.js'
import { loadAddedGenres } from './map/data/addedGenres'
import { loadDiscography } from './map/data/discography'
import { isNative, startNative } from './native.js'

// Installable on phones (see public/sw.js); only in the built site, so local development is never cached
// Not in the Android app: its files are already on the phone
if (import.meta.env.PROD && !isNative && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker not registered:', err))
  })
}

startErrorReports()
// Genres admins added to the galaxy: every page that lists genres (filters, stage genres, the galaxy) gets them
loadAddedGenres()
// Albums and festival sets, which artists and festivals edit
loadDiscography()
if (!isNative) startAnalytics()
startNative()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
