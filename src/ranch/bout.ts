/**
 * A meet, shown. The portal tells it as beats in order, with no time in them (ADR 0011). This file gives each beat
 * a movement, a sound, and a length.
 */
/* oxlint-disable no-await-in-loop -- a story is told in order: each step waits for the one before it */
import type { Content } from '@content/schema/index.ts'
import type { MeetDayView } from '@portal/index.ts'
import { rankIndex } from '@sim/index.ts'
import { clamp } from '@stage/core/rng.ts'

import { looksOfRival } from './animal.ts'
import { cast, part } from './cast.ts'
import type { Panel } from './panel.ts'
import { bar, h } from './panel.ts'
import type { Place, Resident } from './place.ts'
import { RING_TURN } from './place.ts'

type Battle = MeetDayView['battles'][number]
type Beat = Battle['beats'][number]
type Side = Beat['side']

const APART_M = 1.6

export async function showMeet(
    place: Place,
    panel: Panel,
    content: Content,
    meet: MeetDayView,
    name: string,
): Promise<void> {
    const { hero } = place
    if (!hero) {
        return
    }
    const ring = place.hollow.places.ring
    const front = ring.heading + RING_TURN
    const across = { x: Math.cos(front), z: -Math.sin(front) }
    place.put(hero, ring.x - across.x * APART_M, ring.z - across.z * APART_M, front + Math.PI / 2)
    place.look('ring', true)
    const rank = content.tournaments.find((tournament) => tournament.id === meet.tournament)?.rank

    for (const battle of meet.battles) {
        const boldness = rank === undefined ? 0 : 0.2 + rankIndex(rank) * 0.2
        const rival = place.setRival(looksOfRival(battle.opponent, battle.opponentName, boldness))
        if (!rival) {
            return
        }
        rival.boredS = Infinity
        place.put(rival, ring.x + across.x * APART_M, ring.z + across.z * APART_M, front - Math.PI / 2)
        hero.creature.lookAt(rival.creature.face)
        rival.creature.lookAt(hero.creature.face)
        place.feel(hero, { joy: 0.3, fear: 0, sad: 0, tired: 0, anger: 0.4 })
        place.feel(rival, { anger: 0.6 })
        place.mood('bout')
        panel.curtain(null)
        const round = `Round ${String(battle.round + 1)}`
        panel.say(`${round}. ${name} meets ${battle.opponentName}.`)
        rival.creature.act('taunt')
        await place.wait(1.5)
        place.audio.play('bell')
        await new Fight(place, panel, content, hero, rival, name, battle).run()
        if (battle.winner !== 'self') {
            break
        }
    }
    hero.creature.lookAt(null)
}

class Fight {
    private readonly health: Record<Side, number> = { self: 1, opponent: 1 }
    private readonly bars: Record<Side, HTMLElement>
    private readonly line = h('p', { class: 'said' })
    private readonly pace: number

    constructor(
        private readonly place: Place,
        private readonly panel: Panel,
        private readonly content: Content,
        private readonly hero: Resident,
        private readonly rival: Resident,
        private readonly name: string,
        private readonly battle: Battle,
    ) {
        this.bars = { self: h('div', {}, name), opponent: h('div', {}, battle.opponentName) }
        // A long bout keeps its first exchanges and hurries through the rest.
        const tries = battle.beats.filter((beat) => beat.beat === 'wind_up').length
        this.pace = clamp(13 / Math.max(1, tries), 0.42, 1)
    }

    private who(side: Side): Resident {
        return side === 'self' ? this.hero : this.rival
    }

    private nameOf(side: Side): string {
        return side === 'self' ? this.name : this.battle.opponentName
    }

    private hurt(side: Side, magnitude: number): void {
        this.health[side] = Math.max(0, this.health[side] - magnitude / this.content.tuning.scale)
        this.draw(side)
    }

    private draw(side: Side): void {
        const share = this.health[side]
        this.bars[side].replaceChildren(this.nameOf(side), bar(share, share < 0.3))
    }

    async run(): Promise<void> {
        const { place, battle } = this
        this.draw('self')
        this.draw('opponent')
        this.panel.say('', h('div', { class: 'versus' }, this.bars.self, this.bars.opponent), this.line)
        let tense = false
        for (const beat of battle.beats) {
            await this.show(beat)
            if (!tense && Math.min(this.health.self, this.health.opponent) < 0.35) {
                tense = true
                place.mood('bout-tense')
                place.audio.crowd('gasp')
            }
        }
        const won: Side = battle.winner === 'self' ? 'self' : 'opponent'
        const winner = this.who(won)
        const loser = winner === this.hero ? this.rival : this.hero
        loser.creature.act('fall')
        place.audio.play('thump', { weight: 0.9 })
        place.shake(0.12)
        await place.wait(0.9)
        this.line.textContent = `${this.nameOf(won)} takes the round.`
        place.audio.crowd('cheer')
        place.mood(battle.winner === 'self' ? 'win' : 'lose')
        place.feel(winner, { joy: 1, anger: 0 })
        winner.creature.act('win')
        await place.wait(2.6)
    }

    private async show(beat: Beat): Promise<void> {
        const { place, pace } = this
        const me = this.who(beat.side)
        const other = me === this.hero ? this.rival : this.hero
        const otherSide: Side = beat.side === 'self' ? 'opponent' : 'self'
        if (beat.beat === 'wind_up') {
            const technique = this.content.techniques.find((candidate) => candidate.id === beat.technique)
            const style = technique ? part(cast.classes, technique.class) : null
            const acts = style?.acts ?? ['rush']
            // The same technique always looks the same.
            me.creature.act(acts[beat.technique.length % acts.length])
            this.line.textContent = `${this.nameOf(beat.side)}: ${technique?.name ?? beat.technique}!`
            place.audio.play('whoosh', { pan: beat.side === 'self' ? -0.3 : 0.3 })
            await place.wait(0.55 * pace)
        } else if (beat.beat === 'impact') {
            const pan = beat.side === 'self' ? 0.3 : -0.3
            const force = beat.magnitude / this.content.tuning.scale
            this.hurt(otherSide, beat.magnitude)
            if (beat.outcome === 'clean') {
                other.creature.act('hit')
                place.audio.play('hit', { weight: clamp(0.4 + force * 3, 0, 1), pan })
                place.shake(0.05 + force * 0.6)
                if (force > 0.2) {
                    place.audio.crowd('gasp')
                }
            } else if (beat.outcome === 'glancing') {
                other.creature.act('hit')
                place.audio.play('thump', { weight: 0.3, pan })
            } else if (beat.outcome === 'blocked') {
                other.creature.act('guard')
                place.audio.play('block', { pan })
            } else {
                other.creature.act('dodge')
                place.audio.play('whoosh', { pan })
            }
            this.line.textContent += {
                clean: ' It lands.',
                glancing: ' It only grazes.',
                blocked: ' Blocked.',
                evaded: ' Not even close.',
            }[beat.outcome]
            await place.wait(0.8 * pace)
        } else if (beat.beat === 'reaction') {
            if (beat.outcome === 'countered') {
                // The one who answers is named. The one who began is hurt.
                this.hurt(otherSide, beat.magnitude)
                other.creature.act('hit')
                place.audio.play('hit', { weight: 0.5 })
                this.line.textContent = `${this.nameOf(beat.side)} answers it.`
                await place.wait(0.7 * pace)
            } else if (beat.outcome === 'staggered') {
                place.feel(me, { fear: 0.4 })
                await place.wait(0.2 * pace)
            }
        } else {
            place.feel(me, { tired: 0.8 })
            await place.wait(0.15 * pace)
        }
    }
}
