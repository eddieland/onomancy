/**
 * The browser's copy of the save. The portal defines the save and judges it.
 * This module only moves it in and out of `localStorage`.
 *
 * Every access can throw, because a browser may refuse storage. A refusal
 * costs the player the autosave and nothing else.
 */
import type { Content } from '@content/schema/index.ts'
import type { Session } from '@portal/index.ts'
import { fromSave, parseSave, refused, toSave } from '@portal/index.ts'

const KEY = 'onomancy.save'

export function store(session: Session): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(toSave(session)))
    } catch {
        // The farm continues in memory.
    }
}

/** The stored session, or `undefined` when there is none to read. */
export function restore(content: Content): Session | undefined {
    try {
        const raw = localStorage.getItem(KEY)
        if (raw === null) {
            return undefined
        }
        const save = parseSave(JSON.parse(raw))
        return refused(save) ? undefined : fromSave(save, content).session
    } catch {
        return undefined
    }
}
