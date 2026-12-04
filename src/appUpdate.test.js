import { describe, expect, it } from 'vitest'
import { compareVersions, newestRelease } from './appUpdate.js'

describe('compareVersions', () => {
    it('compares part by part, as numbers', () => {
        expect(compareVersions('1.4.0', '1.3.0')).toBe(1)
        expect(compareVersions('1.3.0', '1.3.0')).toBe(0)
        expect(compareVersions('1.10.0', '1.9.2')).toBe(1)
        expect(compareVersions('1.3', '1.3.1')).toBe(-1)
    })
})

describe('newestRelease', () => {
    const apk = (v) => ({ name: `map-of-psy-${v}.apk`, browser_download_url: `https://example.test/${v}.apk` })

    it('takes the highest app-X.Y.Z release that has an .apk', () => {
        const releases = [
            { tag_name: 'app-1.3.0', assets: [apk('1.3.0')] },
            { tag_name: 'app-1.10.0', assets: [apk('1.10.0')] },
            { tag_name: 'app-2.0.0', assets: [] },
            { tag_name: 'v9.9.9', assets: [apk('9.9.9')] },
            { tag_name: 'app-3.0.0', draft: true, assets: [apk('3.0.0')] },
        ]
        expect(newestRelease(releases)).toEqual({ version: '1.10.0', url: 'https://example.test/1.10.0.apk' })
    })

    it('is null without app releases', () => {
        expect(newestRelease([])).toBeNull()
        expect(newestRelease(null)).toBeNull()
    })
})
