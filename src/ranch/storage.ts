/** The save, in and out of `localStorage`. A key never changes: it holds somebody's farm. */
import type { Content } from '@content/schema/index.ts'
import type { Session } from '@portal/index.ts'
import { fromSave, parseSave, refused, toSave } from '@portal/index.ts'

const KEY = 'onomancy.ranch.save'
/** The save of the page that stood here before the ranch (ADR 0021). The format is the same. It is read, never written. */
const OLDER = 'onomancy.save'
/** The last save that this version could not read. It is kept, because it was somebody's farm. */
const UNREAD = 'onomancy.ranch.unread'
const QUIET = 'onomancy.ranch.quiet'
/** When the newest change on the notice board was made, at the last look (`news.ts`). */
const NEWS = 'onomancy.ranch.news'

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
    const own = read(KEY)
    const raw = own ?? read(OLDER)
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
    if (own !== null) {
        write(UNREAD, own)
    }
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

export function newsSeen(): string | null {
    return read(NEWS)
}

export function setNewsSeen(at: string): void {
    write(NEWS, at)
}

/** The one clock read that the game depends on. The session records the seed, so every later state is a replay. */
export function drawSeed(): number {
    const query = new URLSearchParams(location.search)
    const named = query.get('seed')
    if (named !== null || query.has('keyword')) {
        // An address names one creature. The next word draws a seed of its own.
        query.delete('seed')
        query.delete('keyword')
        history.replaceState(null, '', `${location.pathname}${query.size > 0 ? `?${query.toString()}` : ''}`)
    }
    return named !== null && Number.isSafeInteger(Number(named)) ? Number(named) : Date.now() >>> 0
}
