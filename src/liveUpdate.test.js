import { describe, expect, it } from 'vitest'
import { wantsPackage } from './liveUpdate.js'

const pkg = { version: '2026.12.04-abc1234', url: 'https://example.test/b.zip', checksum: 'x'.repeat(64), native: '1.4.0' }

describe('wantsPackage', () => {
    it('installs a new package the app is new enough for', () => {
        expect(wantsPackage(pkg, '1.4.0', 'builtin')).toBe(true)
        expect(wantsPackage(pkg, '1.5.0', '2026.12.01-0000000')).toBe(true)
    })

    it('skips the package it already runs', () => {
        expect(wantsPackage(pkg, '1.4.0', pkg.version)).toBe(false)
    })

    it('skips a package made for a newer app', () => {
        expect(wantsPackage({ ...pkg, native: '1.5.0' }, '1.4.0', 'builtin')).toBe(false)
    })

    it('skips an incomplete manifest', () => {
        expect(wantsPackage({ ...pkg, checksum: undefined }, '1.4.0', 'builtin')).toBe(false)
        expect(wantsPackage(null, '1.4.0', 'builtin')).toBe(false)
    })
})
