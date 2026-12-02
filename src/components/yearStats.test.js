import { describe, expect, it } from 'vitest'
import { km, top, travelled } from './yearStats.js'

describe('Your year in psy numbers', () => {
    it('measures Belgrade to Budapest at about 320 km', () => {
        expect(Math.round(km({ lat: 44.79, lon: 20.45 }, { lat: 47.50, lon: 19.04 }))).toBeGreaterThan(300)
        expect(Math.round(km({ lat: 44.79, lon: 20.45 }, { lat: 47.50, lon: 19.04 }))).toBeLessThan(340)
    })

    it('adds the trips in date order and skips events without a place', () => {
        const bg = { lat: 44.79, lon: 20.45 }, bp = { lat: 47.50, lon: 19.04 }
        const events = [
            { dateStart: '2026-08-01', ...bp },
            { dateStart: '2026-05-01', ...bg },
            { dateStart: '2026-06-01', lat: null, lon: null },
            { dateStart: '2026-09-01', ...bg },
        ]
        // Belgrade -> Budapest -> Belgrade, not in the order the list came in
        expect(travelled(events)).toBe(Math.round(2 * km(bg, bp)))
        expect(travelled([])).toBe(0)
    })

    it('keeps the most counted first', () => {
        expect(top(new Map([['a', 1], ['b', 3], ['c', 2]]), 2)).toEqual([['b', 3], ['c', 2]])
    })
})
