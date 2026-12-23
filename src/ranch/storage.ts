/** The save, in and out of `localStorage`. The key differs from the plain page's, so neither can spoil the other. */
import type { Content } from '@content/schema/index.ts'
import type { Session } from '@portal/index.ts'
import { fromSave, parseSave, refused, toSave } from '@portal/index.ts'

const KEY = 'onomancy.ranch.save'
/** The last save that this version could not read. It is kept, because it was somebody's farm. */
const UNREAD = 'onomancy.ranch.unread'
const QUIET = 'onomancy.ranch.quiet'

function write(key: string, value: string): boolean {
    try {
        localStorage.setItem(key, value)
        return true
    } catch {
        return false
    }
}

function read(key: string): string | null {
    try {
        return localStorage.getItem(key)
    } catch {
        return null
    }
}

/** False when the browser keeps nothing. The farm then continues in memory. */
export function store(session: Session): boolean {
    return write(KEY, JSON.stringify(toSave(session)))
}

/** The farm, or nothing, or word that there was a farm here that cannot be read. */
export function restore(content: Content): Session | 'nothing' | 'unreadable' {
    const raw = read(KEY)
    if (raw === null) {
        return 'nothing'
    }
    try {
        const save = parseSave(JSON.parse(raw))
        if (!refused(save)) {
            return fromSave(save, content).session
        }
    } catch {
        // The same answer as a refusal.
    }
    write(UNREAD, raw)
    return 'unreadable'
}

/** Another tab played on. This one would write an older farm over it, so it starts again from the newer one. */
export function followOtherTabs(): void {
    addEventListener('storage', (event) => {
        if (event.key === KEY) {
            location.reload()
        }
    })
}

export function isQuiet(): boolean {
    return read(QUIET) === 'yes'
}

export function setQuiet(quiet: boolean): void {
    write(QUIET, quiet ? 'yes' : 'no')
}

/** The one clock read. The session records the seed, so every later state is a replay. */
export function drawSeed(): number {
    const named = new URLSearchParams(location.search).get('seed')
    return named !== null && Number.isSafeInteger(Number(named)) ? Number(named) : Date.now() >>> 0
}
