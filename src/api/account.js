// Your account: email confirmation, password reset, mail settings, deleting it
import api from './client.js'

export async function setEventReminders(enabled) {
    const response = await api.put('/api/me/reminders', { enabled })
    return response.data.enabled
}

// "Delete my account": the password again; everything that is the person's goes for good
export async function deleteAccount(password) {
    await api.post('/api/me/delete-account', { password })
}

// The Monday email with the next gigs of who the account follows; returns the new setting
export async function setWeeklyDigest(enabled) {
    const response = await api.put('/api/me/weekly-digest', { enabled })
    return response.data.enabled
}

// Both throw on failure; the backend's { message } is in err.response.data
export async function requestPasswordReset(email) {
    const response = await api.post('/api/auth/forgot-password', { email })
    return response.data
}

export async function resetPassword(token, newPassword) {
    const response = await api.post('/api/auth/reset-password', { token, newPassword })
    return response.data
}

// The link from the verification email: { username, message }. Throws (400) for a used or expired link.
export async function verifyEmail(token) {
    const response = await api.post('/api/auth/verify-email', { token })
    return response.data
}

// "Send the link again" for the logged-in account: { message }. 429 when a link was just sent.
export async function resendVerification() {
    const response = await api.post('/api/auth/resend-verification')
    return response.data
}

// The account's album lists, the favorites first: [{ id, name, favorites, albums: [{ artistSlug, artistName, title }] }].
// Every change answers with all the lists as they are now. listId null: the favorites.
const LISTS = '/api/me/album-lists'
export const fetchAlbumLists = (signal) => api.get(LISTS, { signal }).then(r => r.data)
export const createAlbumList = (name) => api.post(LISTS, { name }).then(r => r.data)
export const renameAlbumList = (id, name) => api.put(`${LISTS}/${id}`, { name }).then(r => r.data)
export const deleteAlbumList = (id) => api.delete(`${LISTS}/${id}`).then(r => r.data)
export const addToAlbumList = (listId, album) =>
    api.put(`${LISTS}/albums`, album, { params: { list: listId ?? undefined } }).then(r => r.data)
export const removeFromAlbumList = (listId, album) =>
    api.delete(`${LISTS}/albums`, { params: { list: listId ?? undefined, artist: album.artistSlug, title: album.title } }).then(r => r.data)

// "Only gigs near me" for the new-gig emails: { place, lat, lon, radiusKm }, or null for gigs anywhere
export const fetchGigArea = (signal) => api.get('/api/me/gig-area', { signal }).then(r => r.data || null)
export const saveGigArea = (area) => api.put('/api/me/gig-area', area).then(r => r.data)
export const clearGigArea = () => api.delete('/api/me/gig-area')

// Festival editions the account was at: [{ festivalId, name, year }], newest first
export const fetchMyVisits = (signal) => api.get('/api/me/visits', { signal }).then(r => r.data)
