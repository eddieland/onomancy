/** Numbers and ids of the portal's views, said in the page's words. */
import type { CharacterView, MonthView } from '@portal/index.ts'

import { cast, part } from './cast.ts'

const MONTHS = ['Early spring', 'Spring', 'Late spring', 'Early summer', 'High summer', 'Late summer']
const LATER = ['Early autumn', 'Autumn', 'Late autumn', 'First frost', 'Midwinter', 'Thaw']

export function monthName(monthOfYear: number): string {
    return [...MONTHS, ...LATER][monthOfYear % 12]
}

/** The two strongest leanings, as words. A creature near the middle of all four is hard to read. */
export function temperWords(temper: CharacterView['temper']): string {
    const strong = temper
        .toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .filter((axis) => Math.abs(axis.value) * 5 >= axis.limit)
        .slice(0, 2)
        .map((axis) => part(cast.tempers, axis.id)[axis.value < 0 ? 'low' : 'high'])
    return strong.length === 0 ? 'hard to read' : strong.join(' and ')
}

export interface Change {
    text: string
    good: boolean
}

function change(name: string, before: number, after: number, goodUp = true): Change[] {
    const by = after - before
    return by === 0 ? [] : [{ text: `${name} ${by > 0 ? '+' : '−'}${String(Math.abs(by))}`, good: by > 0 === goodUp }]
}

/** What an action did, in the order a player asks. */
export function changes(before: MonthView, after: MonthView): Change[] {
    return [
        ...change('Coins', before.money, after.money),
        ...after.stats.flatMap((stat, i) =>
            change(part(cast.stats, stat.id), before.stats[i]?.value ?? stat.value, stat.value),
        ),
        ...change('Tired', before.fatigue.value, after.fatigue.value, false),
        ...change('Strain', before.stress.value, after.stress.value, false),
        ...change('Spirits', before.spirits.value, after.spirits.value),
        ...change('Bond', before.bond.value, after.bond.value),
    ]
}

/** What a habit is worth, good things first. Amounts are in scale units, but coins are coins. */
export function effectWords(effects: CharacterView['habits'][number]['effects'], scale: number, now: boolean): string {
    return effects
        .map((effect) => {
            const amount = now ? effect.now : effect.full
            const what = part(cast.effects, effect.kind).replace(
                'STAT',
                effect.stat === null ? '' : part(cast.stats, effect.stat),
            )
            const sign = amount < 0 ? '−' : '+'
            const size = Math.abs(amount)
            return effect.kind === 'coins'
                ? `${sign}${String(size)} ${what}`
                : `${what} ${sign}${String(Math.round((size * 100) / scale))}%`
        })
        .join(', ')
}
