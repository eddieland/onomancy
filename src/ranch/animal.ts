/**
 * An origin to `Looks`. The breed gives the family: body, coat, colors. The keyword gives the individual. An
 * offspring keeps its parent's colors and what grows on its back, so a line has a family face.
 */
import type { State } from '@sim/index.ts'
import { clamp, clamp01, hashText } from '@stage/core/rng.ts'
import type { Looks, LooksInput } from '@stage/looks/looks.ts'
import { BACKS, completeLooks, patternsOf, suitsPlan } from '@stage/looks/looks.ts'
import { meaningOf, soundOf } from '@stage/looks/words.ts'

import { cast, part } from './cast.ts'

type Origin = State['creature']['origin']

function choose<T>(list: readonly T[], seed: number, salt: string): T {
    return list[hashText(`${salt}/${String(seed)}`) % list.length]
}

/** Whether there is a part here to pass on, and a body that can have it. */
const gives = (plan: Looks['plan'], what: 'tail' | 'back', id = 'none'): boolean =>
    id !== 'none' && suitsPlan(plan, what, id)

export function looksOf(origin: Origin, temperLimit: number, parent: Looks | null = null): Looks {
    const breed = part(cast.breeds, origin.breed)
    const seed = hashText(origin.keyword)
    const sound = soundOf(origin.keyword)
    const meaning = meaningOf(origin.keyword)
    const temperament: LooksInput['temperament'] = {}
    for (const [axis, value] of Object.entries(origin.temper)) {
        temperament[part(cast.tempers, axis).axis] = clamp(value / temperLimit, -1, 1)
    }
    const plan = breed.plans.find((p) => p === meaning.plan) ?? choose(breed.plans, seed, 'plan')
    // What its parent has, or else what its word says, and only where its own body can have it.
    const back = [parent?.back, BACKS.find((b) => b === meaning.back)].find((b) => gives(plan, 'back', b))
    const input: LooksInput = {
        seed,
        plan,
        coat: choose(breed.coats, seed, 'coat'),
        palette: parent?.palette ?? meaning.palette ?? choose(breed.palettes, seed, 'palette'),
        shape: { round: clamp01(1 - sound.sharp + (meaning.round ?? 0)), length: clamp01(0.25 + sound.long * 0.5) },
        temperament,
        ...(parent && patternsOf(plan).includes(parent.pattern) ? { pattern: parent.pattern } : {}),
        ...(parent && gives(plan, 'tail', parent.tail) ? { tail: parent.tail } : {}),
        ...(back === undefined ? {} : { back }),
    }
    return completeLooks(input)
}

/** An opponent: its name and id are all the game says of it, so they decide how it looks. */
export function looksOfRival(id: string, name: string, boldness: number): Looks {
    const meaning = meaningOf(name)
    const input = {
        seed: hashText(id),
        ...(meaning.palette === undefined ? {} : { palette: meaning.palette }),
        temperament: { bold: boldness, warm: -0.6, stubborn: 0.6 },
    }
    const looks = completeLooks(input)
    // Everybody at the ring has a coat. A bare one looks unfinished beside them.
    return looks.coat === 'slick' ? completeLooks({ ...input, coat: 'downy' }) : looks
}

/** Where it is in its life: 0 newborn, 1 at the end. Months already lost to bad care count as lived. */
export function ageOf(monthsLived: number, monthsLeft: number): number {
    const span = Math.max(1, monthsLived + monthsLeft)
    return clamp01(0.06 + 0.94 * (monthsLived / span) ** 0.8)
}
