import { Mesh, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import type { Hollow } from '@stage/world/hollow.ts'
import { createHollow, UPGRADE_MAX, UPGRADES, WEATHERS } from '@stage/world/hollow.ts'

function named(hollow: Hollow, name: string): Mesh | undefined {
    let found: Mesh | undefined
    hollow.group.traverse((object) => {
        if (object instanceof Mesh && object.name === name) {
            found = object
        }
    })
    return found
}

function corners(hollow: Hollow, name: string): number[] {
    return [...(named(hollow, name)?.geometry.getAttribute('position').array ?? [])]
}

function vertices(hollow: Hollow, name: string): number {
    return named(hollow, name)?.geometry.getAttribute('position').count ?? 0
}

const EYE = new Vector3(0, 5, 8)

describe('the Hollow', () => {
    it('builds the same place twice', () => {
        const [a, b] = [createHollow({ quality: 'phone' }), createHollow({ quality: 'phone' })]
        const at = named(a, 'hollow-yard')?.geometry.getAttribute('position').array
        expect(at?.length).toBeGreaterThan(1000)
        expect(named(b, 'hollow-yard')?.geometry.getAttribute('position').array).toEqual(at)
        a.dispose()
        b.dispose()
    })

    it('names everything and keeps every corner a number', () => {
        const upgrades = Object.fromEntries(UPGRADES.map((name) => [name, UPGRADE_MAX]))
        const hollow = createHollow({ upgrades, fair: true })
        hollow.group.traverse((object) => {
            expect(object.name).not.toBe('')
            if (object instanceof Mesh) {
                expect(corners(hollow, object.name).every((value) => Number.isFinite(value))).toBe(true)
            }
        })
        hollow.dispose()
    })

    it('shows more of a place with each level, and takes the fair down again', () => {
        const hollow = createHollow({ quality: 'phone' })
        for (const name of UPGRADES) {
            let before = vertices(hollow, `hollow-${name}`)
            for (let level = 1; level <= UPGRADE_MAX; level++) {
                hollow.setUpgrade(name, level)
                const after = vertices(hollow, `hollow-${name}`)
                expect(after, `${name} ${level}`).toBeGreaterThan(before)
                before = after
            }
        }
        const plain = vertices(hollow, 'hollow-ring')
        hollow.setFair(true)
        expect(vertices(hollow, 'hollow-ring')).toBeGreaterThan(plain)
        hollow.setFair(false)
        expect(vertices(hollow, 'hollow-ring')).toBe(plain)
        hollow.dispose()
    })

    it('keeps the middle of the meadow flat and clear', () => {
        const hollow = createHollow({ quality: 'phone' })
        for (let a = 0; a < 6; a++) {
            expect(Math.abs(hollow.heightAt(Math.cos(a) * 4, Math.sin(a) * 4))).toBeLessThan(0.25)
        }
        expect(hollow.blocked.every(({ x, z, radius }) => Math.hypot(x, z) - radius > 3.5)).toBe(true)
        hollow.dispose()
    })

    it('goes through every weather and season without losing its colors', () => {
        const hollow = createHollow({ quality: 'phone' })
        for (const weather of WEATHERS) {
            for (const season of [0, 1.5, 3.9, 4]) {
                hollow.setSky({ hour: 24, season, weather, blendS: 0.5 })
                for (let i = 0; i < 8; i++) {
                    hollow.playful(i, 1)
                    hollow.update(0.1, EYE)
                }
                expect(Number.isFinite(hollow.fog.color.r + hollow.fog.near)).toBe(true)
            }
        }
        hollow.dispose()
    })
})
