/** The save, in and out of `localStorage`. The key differs from the plain page's, so neither can spoil the other. */
import type { Content } from '@content/schema/index.ts'
import type { Session } from '@portal/index.ts'
import { fromSave, parseSave, refused, toSave } from '@portal/index.ts'

const KEY = 'onomancy.ranch.save'

export function store(session: Session): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(toSave(session)))
    } catch {
        // The farm continues in memory.
    }
}

export function clear(): void {
    try {
        localStorage.removeItem(KEY)
    } catch {
        // There was nothing to forget.
    }
}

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

/** The one clock read. The session records the seed, so every later state is a replay. */
export function drawSeed(): number {
    const named = new URLSearchParams(location.search).get('seed')
    return named !== null && Number.isSafeInteger(Number(named)) ? Number(named) : Date.now() >>> 0
}
