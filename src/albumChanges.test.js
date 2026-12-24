import { describe, expect, it } from 'vitest'
import { albumsChanges } from './albumChanges.js'

const copy = (albums) => JSON.stringify({ slug: 'x', albums })

describe('albumsChanges', () => {
    it('names the releases that came, went or changed', () => {
        const before = copy([{ title: 'Night Shift', year: 2020 }, { title: 'Old', year: 2001 }])
        const after = copy([{ title: 'Night Shift', year: 2021 }, { title: 'New' }])
        expect(albumsChanges(before, after)).toBe('added New · removed Old (2001) · changed Night Shift (2021) (2 releases)')
    })

    it('copes with a missing copy', () => {
        expect(albumsChanges(null, copy([]))).toBe('no change (0 releases)')
    })
})
