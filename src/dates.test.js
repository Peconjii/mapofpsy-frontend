import { expect, it } from 'vitest'
import { isOver } from './dates.js'

const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

it('tells a past event from one that still runs, from a list or from its details', () => {
    expect(isOver({ dateStart: day(-3), dateEnd: day(-1) })).toBe(true)
    expect(isOver({ startsAt: `${day(-2)}T20:00:00`, endsAt: `${day(-1)}T05:00:00` })).toBe(true)
    expect(isOver({ dateStart: day(-2), dateEnd: day(0) })).toBe(false)
    expect(isOver({ dateStart: day(4) })).toBe(false)
    expect(isOver({ dateStart: null })).toBe(false)
})
