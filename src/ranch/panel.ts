/** The page around the picture: the name and the life at the top, and one question at a time at the bottom. */
import { Color, SRGBColorSpace } from 'three'

import type { Looks } from '@stage/looks/looks.ts'

type Child = Node | string | null | false
type Props = Partial<{
    class: string
    onclick: () => void
    disabled: boolean
    title: string
    style: string
    type: string
    id: string
    role: string
    'aria-label': string
    'aria-hidden': string
    'aria-valuemin': string
    'aria-valuemax': string
    'aria-valuenow': string
}>

export function h<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    props: Props = {},
    ...children: Child[]
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag)
    const { onclick, disabled, ...attributes } = props
    for (const [key, value] of Object.entries(attributes)) {
        node.setAttribute(key, value)
    }
    if (onclick) {
        node.addEventListener('click', onclick)
    }
    if (disabled === true) {
        node.setAttribute('disabled', '')
    }
    node.append(...children.filter((child): child is Node | string => child !== null && child !== false))
    return node
}

/** Beside a way to the notice board that has something new. */
export function newDot(): HTMLElement {
    return h('i', { class: 'dot', role: 'img', 'aria-label': 'something new' })
}

/** A strip that is full at 1. With a name, a screen reader says the name and the value. */
export function bar(share: number, bad = false, name = ''): HTMLElement {
    const width = Math.round(Math.min(1, Math.max(0, share)) * 100)
    const said: Props =
        name === ''
            ? { 'aria-hidden': 'true' }
            : {
                  role: 'meter',
                  'aria-label': name,
                  'aria-valuemin': '0',
                  'aria-valuemax': '100',
                  'aria-valuenow': String(width),
              }
    return h('div', { class: 'bar', ...said }, h('i', { class: bad ? 'bad' : '', style: `width:${String(width)}%` }))
}

export interface Who {
    name: string
    line: string
    coins: number
    lived: number
    /** Months that bad care took. */
    lost: number
    left: number
}

function required(selector: string): HTMLElement {
    const node = document.querySelector<HTMLElement>(selector)
    if (!node) {
        throw new Error(`index.html has no ${selector}`)
    }
    return node
}

export class Panel {
    private readonly top = required('#top')
    private readonly sheet = required('#sheet')
    private readonly dark = h('div', { id: 'dark', class: 'display' })
    private readonly hurryButton = h('button', { id: 'hurry', type: 'button' }, 'Faster')
    private settle: (() => void) | null = null
    /** The last thing used was a key, so the next question takes the focus. */
    private keyed = false
    /** A question is open, so the menu may act. */
    asking = false
    /** The notice board has something new, and the way to it is behind About. */
    news = false
    onHurry: ((on: boolean) => void) | null = null
    onCover: ((px: number) => void) | null = null
    onTap: (() => void) | null = null
    /** A tap on a line that is being shown: on to the next one. */
    onSkim: ((on: boolean) => void) | null = null

    constructor() {
        this.dark.setAttribute('aria-live', 'polite')
        this.sheet.setAttribute('aria-live', 'polite')
        document.body.append(this.hurryButton, this.dark)
        this.hurryButton.hidden = true
        this.hurryButton.addEventListener('click', () => {
            const on = this.hurryButton.getAttribute('aria-pressed') !== 'true'
            this.hurryButton.setAttribute('aria-pressed', String(on))
            this.onHurry?.(on)
        })
        this.sheet.addEventListener('click', (event) => {
            if (event.target instanceof Element && event.target.closest('button')) {
                this.onTap?.()
            } else if (!this.asking) {
                this.onSkim?.(true)
            }
        })
        addEventListener('keydown', () => {
            this.keyed = true
        })
        addEventListener('pointerdown', () => {
            this.keyed = false
        })
        const cover = (): void => {
            // On a wide page the panel stands beside the picture and covers nothing that matters.
            this.onCover?.(
                innerWidth < 800 && innerWidth < innerHeight * 1.3
                    ? Math.min(this.sheet.offsetHeight, innerHeight * 0.55)
                    : 0,
            )
        }
        new ResizeObserver(cover).observe(this.sheet)
        addEventListener('resize', cover)
    }

    /** Dark enough behind light text for any palette: the coat gives the hue, and the page keeps the lightness. */
    wear(looks: Looks): void {
        const { palette } = looks
        const hsl = { h: 0, s: 0, l: 0 }
        new Color(palette.base).getHSL(hsl, SRGBColorSpace)
        const shade = (l: number, s: number): string =>
            `#${new Color().setHSL(hsl.h, Math.min(hsl.s, s), l, SRGBColorSpace).getHexString()}`
        const glow = new Color(palette.accent).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace)
        const { style } = document.documentElement
        style.setProperty('--deep', shade(0.115, 0.42))
        style.setProperty('--deeper', shade(0.065, 0.42))
        style.setProperty('--ink', shade(0.09, 0.5))
        style.setProperty('--coat', shade(0.45, 0.6))
        style.setProperty(
            '--glow',
            `#${new Color().setHSL(glow.h, Math.max(0.6, glow.s), Math.max(0.64, glow.l), SRGBColorSpace).getHexString()}`,
        )
    }

    /** Without a menu there is no way to the page about the creature: it is somebody else's. */
    who(who: Who | null, menu: (() => void) | null = null): void {
        if (!who) {
            this.top.replaceChildren()
            return
        }
        const span = `${String(who.lived)} months lived, about ${String(who.left)} left`
        const life = h('div', { class: 'life', title: span, role: 'img', 'aria-label': span })
        const total = who.lived + who.left + who.lost
        for (let month = 0; month < total; month++) {
            const lost = month >= who.lived + who.left
            const kind = month < who.lived ? 'lived' : month === who.lived && who.left > 0 ? 'now' : lost ? 'lost' : ''
            life.append(h('i', { class: kind }))
        }
        const about =
            menu &&
            h('button', { onclick: menu, type: 'button', style: 'pointer-events:auto' }, 'About', this.news && newDot())
        this.top.replaceChildren(
            h('div', { class: 'row' }, h('h1', {}, who.name), about),
            h('p', {}, who.line, ' · ', h('span', { class: 'coins' }, `${String(who.coins)} coins`)),
            life,
        )
    }

    /** A line and no question, while something happens in the picture. */
    say(text: string, ...more: Child[]): void {
        this.asking = false
        this.onSkim?.(false)
        this.hurryButton.hidden = false
        this.onHurry?.(this.hurryButton.getAttribute('aria-pressed') === 'true')
        this.sheet.className = 'slim'
        this.sheet.replaceChildren(
            h('p', { class: 'said' }, text),
            ...more.filter((node) => node !== null && node !== false),
        )
    }

    hide(): void {
        this.sheet.replaceChildren()
        this.hurryButton.hidden = true
    }

    /** Shows a question and waits for its answer. `null` means that the menu changed the farm. */
    ask<T>(build: (pick: (answer: T) => void) => readonly Child[], full = false): Promise<T | null> {
        this.asking = true
        this.onSkim?.(false)
        this.hurryButton.hidden = true
        // Nobody is in a hurry while there is a question.
        this.onHurry?.(false)
        return new Promise((resolve) => {
            const pick = (answer: T | null): void => {
                this.settle = null
                this.asking = false
                // An answer is given once. The page stays until the story has something to say.
                for (const button of this.sheet.querySelectorAll('button')) {
                    button.disabled = true
                }
                resolve(answer)
            }
            this.settle = () => {
                pick(null)
            }
            this.sheet.className = full ? 'full' : ''
            this.sheet.replaceChildren(...build(pick).filter((node) => node !== null && node !== false))
            this.sheet.scrollTop = 0
            if (this.keyed) {
                this.sheet.querySelector<HTMLElement>('input, button.main, button')?.focus()
            }
        })
    }

    /** Answers the open question with `null`. */
    interrupt(): void {
        this.settle?.()
    }

    /** A dark page with a few words, between two times. */
    curtain(text: string | null, note = ''): void {
        if (text !== null) {
            this.dark.replaceChildren(h('div', {}, text, note === '' ? null : h('p', { class: 'said' }, note)))
        }
        this.dark.classList.toggle('on', text !== null)
    }
}
