/** `src/ranch/cast.json` speaks for every id in content, and names only things that the stage has. */
import { describe, expect, it } from 'vitest'

import { INTENSITIES, STAT_IDS, TECHNIQUE_CLASSES, TEMPER_IDS } from '@content/schema/index'
import { COATS, PALETTES, PLANS } from '@stage/looks/looks'
import { PLACES } from '@stage/world/terrain'

import { cast } from '../src/ranch/cast.ts'
import { content } from './helpers.ts'

const ids = (list: readonly { readonly id: string }[]): string[] => list.map((entry) => entry.id).toSorted()

describe('the cast', () => {
    it('has a part for each id, and no part for an id that is gone', () => {
        expect(Object.keys(cast.breeds).toSorted()).toEqual(ids(content.breeds))
        expect(Object.keys(cast.drills).toSorted()).toEqual(ids(content.drills))
        expect(Object.keys(cast.pastimes).toSorted()).toEqual(ids(content.pastimes))
        expect(Object.keys(cast.habits).toSorted()).toEqual(ids(content.habits))
        expect(Object.keys(cast.foods).toSorted()).toEqual(ids(content.foods))
        expect(Object.keys(cast.stats)).toEqual([...STAT_IDS])
        expect(Object.keys(cast.tempers)).toEqual([...TEMPER_IDS])
        expect(Object.keys(cast.classes).toSorted()).toEqual([...TECHNIQUE_CLASSES].toSorted())
        expect(Object.keys(cast.intensities).toSorted()).toEqual([...INTENSITIES].toSorted())
    })

    it('has words for each kind of effect that a habit uses', () => {
        for (const effect of content.habits.flatMap((habit) => habit.effects)) {
            expect(cast.effects).toHaveProperty(effect.kind)
        }
    })

    it('names only places, bodies, coats, and colors that the stage has', () => {
        for (const doing of [...Object.values(cast.drills), ...Object.values(cast.pastimes)]) {
            expect(PLACES).toHaveProperty(doing.place)
            expect(doing.lines.length).toBeGreaterThan(1)
        }
        for (const habit of Object.values(cast.habits)) {
            expect([...Object.keys(PLACES), 'lens']).toContain(habit.place)
            expect(habit.seen.length).toBeGreaterThan(1)
        }
        for (const breed of Object.values(cast.breeds)) {
            expect(PLANS).toEqual(expect.arrayContaining(breed.plans))
            expect(COATS).toEqual(expect.arrayContaining(breed.coats))
            expect(PALETTES.map((palette) => palette.id)).toEqual(expect.arrayContaining(breed.palettes))
        }
    })
})
