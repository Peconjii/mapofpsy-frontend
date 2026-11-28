// The connection to the backend: the address and your login on every request. The calls themselves are in
// the files next to this one, by topic; backend.js gathers them all.
import axios from 'axios'
import { isNative } from '../native.js'
import { recall, remember } from './offline.js'

const api = axios.create({
    // Set VITE_API_URL at build time (e.g. on Vercel); falls back to the local backend
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080'
})

// Safely attach token only if it is a valid non-empty string
api.interceptors.request.use(config => {
    // A request that brings its own login keeps it (logging out in the app takes the phone off first)
    if (config.headers.Authorization) return config
    const token = localStorage.getItem('token')
    if (token && token !== 'undefined' && token !== 'null' && token.trim() !== '') {
        config.headers.Authorization = `Bearer ${token}`
    } else {
        delete config.headers.Authorization
    }
    return config
})

// The Android app keeps some answers for when there is no internet (offline.js)
if (isNative) {
    api.interceptors.response.use(
        response => { remember(response); return response },
        error => { const kept = recall(error); return kept ? kept : Promise.reject(error) })
}

export default api
