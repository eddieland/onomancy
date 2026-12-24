/** The first day: what the rancher writes about it comes from the actions, and only a new player meets it. */
import { beforeEach, describe, expect, it } from 'vitest'

import type { Session } from '@portal/index'
import { characterView, startSession, stateAt } from '@portal/index'
import type { Action } from '@sim/index'
import { FOLK_MOVES } from '@stage/creature/folk-moves'

import { firstDay } from '../src/ranch/diary.ts'
import { Guide } from '../src/ranch/guide.ts'
import { lead } from '../src/ranch/lead.ts'
import { content, firstDrill, firstFood } from './helpers.ts'

const store = new Map<string, string>()
beforeEach(() => {
    store.clear()
    globalThis.localStorage = {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
    } as unknown as Storage
})

const born = startSession(7, 'pickle', content)
const after = (...actions: Action[]): Session => ({ ...born, actions })
const [pastime] = content.pastimes
if (!pastime) {
    throw new Error('the content has no pastime')
}
const outing: Action = { type: 'play', pastime: pastime.id }

describe('the page of the first day', () => {
    it('is empty before anything has happened', () => {
        expect(firstDay(born, content)).toEqual([])
    })

    it('begins with the word, and names what the two of them did', () => {
        const page = firstDay(after(outing), content)
        expect(page[0]).toBe('Somebody said “pickle” to the jar, and Pickle came out.')
        expect(page[1]).toContain(pastime.name.toLowerCase())
        expect(page.at(-1)).toBe(lead.day.wrote.hungry)
        expect(firstDay(after({ type: 'rest' }), content)[1]).toBe(lead.day.wrote.rested)
        const worked = firstDay(after({ type: 'train', drill: firstDrill.id, intensity: 'light' }), content)
        expect(worked[1]).toContain(firstDrill.name.toLowerCase())
    })

    it('says what the creature made of each supper', () => {
        const start = lead.day.wrote
        const endings = new Set(
            content.foods.map(({ id, name }) => {
                const page = firstDay(after(outing, { type: 'feed', food: id }), content)
                const said = (page.at(-1) ?? '').replace(name.toLowerCase(), 'FOOD')
                return Object.entries(start).find(([, says]) => says === said)?.[0]
            }),
        )
        expect(endings).toEqual(new Set(['ate', 'hates', 'loves']))
        // No supper, no taste: the page tells nothing that the player has not seen.
        const { loves, hates } = characterView(stateAt(after(outing), 1), content)
        expect([loves, hates]).toEqual([null, null])
    })

    it('stops at the end of the month, and leaves no blank', () => {
        const fed: Action = { type: 'feed', food: firstFood.id }
        const day = firstDay(after(outing, fed), content)
        expect(firstDay(after(outing, fed, { type: 'advance_month' }, { type: 'rest' }), content)).toEqual(day)
        expect(day.filter((line) => /\b[A-Z]{3,}\b/u.test(line))).toEqual([])
    })

    it('has a line for each habit', () => {
        expect(new Set(Object.keys(lead.day.habits))).toEqual(new Set(content.habits.map(({ id }) => id)))
    })
})

describe('the first day', () => {
    it('is in her voice', () => {
        for (const line of [lead.day.hand, lead.day.outing, lead.day.supper, lead.day.page]) {
            expect(lead.faces).toHaveProperty(line.face)
            expect(FOLK_MOVES).toHaveProperty(line.act)
            expect(line.says.length).toBeLessThanOrEqual(86)
        }
        for (const says of Object.values(lead.day.handed)) {
            expect(says.replace('NAME', 'Marmalade').length).toBeLessThanOrEqual(86)
        }
    })

    it('comes to a new player once, and to nobody who had a farm or asked for quiet', () => {
        const guide = Guide.open()
        guide.begin()
        expect(guide.fresh('day')).toBe(true)
        guide.closeDay(7)
        expect(guide.fresh('day')).toBe(false)
        const again = Guide.open()
        expect(again.fresh('day')).toBe(false)
        expect(again.hasClosedDay(7)).toBe(true)
        expect(again.hasClosedDay(8)).toBe(false)
        const old = new Guide(null)
        old.knowAll()
        expect(old.fresh('day')).toBe(false)
        expect(old.hasClosedDay(7)).toBe(false)
        const quiet = new Guide([])
        quiet.quiet = true
        expect(quiet.fresh('day')).toBe(false)
    })
})
