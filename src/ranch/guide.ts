/**
 * What the rancher explains, and when. A lesson has a panel, a test on the portal's views, and a text in `lead.json`.
 * It changes nothing in the farm, and it never takes a choice away.
 */
import type { MonthView } from '@portal/index.ts'

import type { LessonId, MeterId, RemarkId } from './lead.ts'
import { lead } from './lead.ts'
import { readKnown, writeKnown } from './storage.ts'

/** Where the player makes the choice that a lesson is about. */
export type PanelId = 'month' | 'work' | 'play' | 'meets' | 'moment' | 'supper' | 'call' | 'next'

export interface Facts {
    month: MonthView
    /** A meet at its own rank is open today. */
    meet: boolean
    /** One of the meets in the list takes a fee. */
    fee: boolean
}

/** A bar this full is worth a word, before it is a danger. */
const share = ({ value, cap }: { value: number; cap: number }): number => value / cap

interface Due {
    id: LessonId
    panel: PanelId
    when?: (facts: Facts) => boolean
    /** It gives way to a word about what just happened. */
    waits?: true
}

/** In order: the first one that is due wins, and the others wait for the next panel. */
const ORDER: readonly Due[] = [
    { id: 'work', panel: 'month' },
    { id: 'last', panel: 'month', when: ({ month }) => month.lifespan <= 3 },
    { id: 'meet', panel: 'month', when: ({ meet }) => meet },
    {
        id: 'danger',
        panel: 'month',
        when: ({ month }) => share(month.fatigue) > 0.5 || share(month.stress) > 0.5,
    },
    { id: 'tired', panel: 'month', when: ({ month }) => share(month.fatigue) > 0.15 },
    { id: 'life', panel: 'month', when: ({ month }) => month.age >= 3, waits: true },
    { id: 'old', panel: 'month', when: ({ month }) => month.age > month.lifespan * 2, waits: true },
    { id: 'drills', panel: 'work' },
    { id: 'effort', panel: 'work' },
    { id: 'play', panel: 'play' },
    { id: 'ring', panel: 'meets', when: ({ meet }) => meet },
    { id: 'coins', panel: 'meets', when: ({ fee }) => fee },
    { id: 'moment', panel: 'moment' },
    { id: 'supper', panel: 'supper' },
    { id: 'calls', panel: 'call' },
    { id: 'legacy', panel: 'next' },
]

/** The player knows the ranch and wants to hear nothing. It stands in the list beside the lessons. */
const OFF = 'off'

export class Guide {
    private readonly known: Set<string>
    /** The browser had no list: the rancher has never met this player. */
    readonly isNew: boolean

    constructor(known: readonly string[] | null) {
        this.isNew = known === null
        this.known = new Set(known)
    }

    static open(): Guide {
        return new Guide(readKnown())
    }

    /** The lesson for this panel, or none. The same one comes back until `note` says that it was given. */
    due(panel: PanelId, facts: Facts): LessonId | null {
        if (this.quiet) {
            return null
        }
        return (
            ORDER.find(
                (lesson) => lesson.panel === panel && !this.known.has(lesson.id) && (lesson.when?.(facts) ?? true),
            )?.id ?? null
        )
    }

    waits(lesson: LessonId): boolean {
        return ORDER.some(({ id, waits }) => id === lesson && waits === true)
    }

    /** Something she says once in all. */
    fresh(remark: RemarkId): boolean {
        return !this.quiet && !this.known.has(`said/${remark}`)
    }

    note(lesson: LessonId): void {
        this.keep(lesson)
    }

    noteRemark(remark: RemarkId): void {
        this.keep(`said/${remark}`)
    }

    /** From the gate on there is a list, so a page that is loaded again goes on where it was. */
    begin(): void {
        writeKnown([...this.known])
    }

    /** For a player who had a farm before the rancher came: every lesson is an old one. */
    knowAll(): void {
        for (const { id } of ORDER) {
            this.known.add(id)
        }
        for (const id of [...Object.keys(lead.remarks), 'goodbye']) {
            this.known.add(`said/${id}`)
        }
        this.begin()
    }

    get quiet(): boolean {
        return this.known.has(OFF)
    }

    set quiet(quiet: boolean) {
        if (quiet) {
            this.keep(OFF)
        } else {
            this.known.delete(OFF)
            this.begin()
        }
    }

    /** Whether a bar has been explained, by an earlier lesson or by the one on the page. */
    shows(meter: MeterId, now: LessonId | null): boolean {
        if (this.quiet) {
            return true
        }
        const lessons = ORDER.filter(({ id }) => lead.lessons[id].bars?.includes(meter) === true)
        return lessons.some(({ id }) => id === now || this.known.has(id))
    }

    /** The pages of the book, in the order of the lessons, and how many are still empty. */
    pages(): { written: LessonId[]; empty: number } {
        const written = ORDER.filter(({ id }) => this.known.has(id)).map(({ id }) => id)
        return { written, empty: ORDER.length - written.length }
    }

    private keep(id: string): void {
        this.known.add(id)
        this.begin()
    }
}
