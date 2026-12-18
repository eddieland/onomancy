/**
 * The plain page: the portal's text render, and one button per move.
 *
 * It carries no style on purpose. The design brief is not written, and an
 * agent must not choose the look (ADR 0005). The React client replaces this
 * page when `docs/design.md` names the brief.
 *
 * The page dispatches moves the portal enumerated and prints text the portal
 * rendered. It holds no game logic, and it builds no action (ADR 0014).
 */
import { loadContent } from '@content/validate.ts'
import type { Move, Session } from '@portal/index.ts'
import {
    canonicalKeyword,
    dispatch,
    monthView,
    moves,
    renderText,
    startSession,
    successions,
    undo,
} from '@portal/index.ts'

import { drawSeed } from './seed.ts'
import { restore, store } from './storage.ts'

const content = loadContent()

function pageRoot(): HTMLElement {
    const root = document.querySelector<HTMLElement>('#page')
    if (root === null) {
        throw new Error('index.html has no #page')
    }
    return root
}

const page = pageRoot()

function element<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text = '',
    ...children: readonly Node[]
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag)
    node.append(text, ...children)
    return node
}

function button(text: string, onClick: () => void): HTMLButtonElement {
    const node = element('button', text)
    node.type = 'button'
    node.addEventListener('click', onClick)
    return node
}

/** A move in words: the values of its action, in the order the portal wrote them. */
function moveWords(move: Move): string {
    return Object.values(move.action).map(String).join(' ').replaceAll('_', ' ')
}

/** The seed and keyword in the address, when it names both. */
function farmInUrl(): { readonly seed: number; readonly keyword: string } | undefined {
    const query = new URLSearchParams(location.search)
    const typed = query.get('seed')
    const keyword = query.get('keyword')
    if (typed === null || typed.trim() === '' || keyword === null) {
        return undefined
    }
    const seed = Number(typed)
    return Number.isSafeInteger(seed) ? { seed, keyword } : undefined
}

/** Writes the farm's origin into the address, so the address reproduces it. */
function showInUrl(session: Session): void {
    const query = new URLSearchParams({ seed: String(session.seed), keyword: session.keyword })
    history.replaceState(null, '', `?${query.toString()}`)
}

/**
 * The session to open on. An address that names a farm wins, unless the
 * stored farm is the same one. A reload therefore keeps its log.
 */
function opening(): Session | undefined {
    const stored = restore(content)
    const named = farmInUrl()
    if (named === undefined) {
        return stored
    }
    if (stored?.seed === named.seed && stored.keyword === named.keyword) {
        return stored
    }
    return startSession(named.seed, named.keyword, content)
}

function leave(): void {
    history.replaceState(null, '', location.pathname)
    showShrine()
}

function showShrine(): void {
    const input = element('input')
    input.name = 'keyword'
    input.autocomplete = 'off'

    const form = element('form', '', element('label', 'Keyword ', input), element('button', 'Start a farm'))
    form.addEventListener('submit', (event) => {
        event.preventDefault()
        const session = startSession(drawSeed(), canonicalKeyword(input.value), content)
        store(session)
        showFarm(session)
    })

    page.replaceChildren(element('p', 'Enter a keyword. The same keyword always names the same creature.'), form)
    input.focus()
}

/** The applicable moves as buttons, then the refused ones with the sim's reason. */
function moveList(session: Session, list: readonly Move[], play: (next: Session) => void): readonly Node[] {
    const open = element('p')
    const closed = element('ul')

    for (const move of list) {
        if (move.applicability.ok) {
            open.append(
                button(moveWords(move), () => {
                    play(dispatch(session, move.action))
                }),
                ' ',
            )
        } else {
            const reason = move.applicability.reason.replaceAll('_', ' ')
            closed.append(element('li', `${moveWords(move)} (${reason})`))
        }
    }

    const refusals = element('details', '', element('summary', 'Refused moves'), closed)
    return [open, refusals]
}

function showFarm(session: Session, successor = session.state.creature.origin.keyword): void {
    showInUrl(session)
    const { state } = session
    const month = monthView(state, content)

    const play = (next: Session) => {
        // The page is rebuilt, so focus returns to the same button by its words.
        const pressed = document.activeElement?.textContent
        store(next)
        showFarm(next)
        const again = [...page.querySelectorAll('button')].find((node) => node.textContent === pressed)
        again?.focus()
    }

    const undoButton = button('undo', () => {
        play(undo(session))
    })
    undoButton.disabled = session.actions.length === 0

    const nodes: Node[] = [
        element('p', `${month.keyword}, ${month.breedName}. Month ${String(month.month)}.`),
        element('h2', 'Moves'),
    ]

    if (!month.alive) {
        const input = element('input')
        input.value = successor
        input.autocomplete = 'off'
        input.addEventListener('change', () => {
            showFarm(session, canonicalKeyword(input.value))
        })
        nodes.push(
            element('p', 'The creature is dead. Choose the keyword of its successor, then a legacy.'),
            element('p', '', element('label', 'Successor keyword ', input)),
        )
    }

    nodes.push(
        ...moveList(session, [...moves(state, content), ...successions(state, content, successor)], play),
        element('p', '', undoButton, document.createTextNode(' '), button('leave for the shrine', leave)),
        element('h2', 'Farm'),
        element('pre', renderText(state, content)),
    )
    page.replaceChildren(...nodes)
}

const session = opening()
if (session === undefined) {
    showShrine()
} else {
    showFarm(session)
}
