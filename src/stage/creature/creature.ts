import type { Object3D } from 'three'
import { Group, Vector3 } from 'three'

import { Rng, clamp, clamp01, damp, lerp, smoothstep } from '../core/rng.ts'
import type { Looks } from '../looks/looks.ts'
import type { Body, BodyOptions } from './body.ts'
import { buildBody } from './body.ts'
import type { Stride } from './feet.ts'
import { Feet } from './feet.ts'
import { FOLK_MOVES } from './folk-moves.ts'
import type { Now } from './idle.ts'
import { Idle } from './idle.ts'
import type { Manner } from './manners.ts'
import { MANNERS } from './manners.ts'
import { addMood } from './mood.ts'
import type { Moment, Move, MoveId } from './moves.ts'
import { MOVES } from './moves.ts'
import { PoseSpring, Spring, addPose, clearPose, newPose } from './pose.ts'
import type { Carriage } from './rig.ts'
import { Rig } from './rig.ts'
import { Touch } from './touch.ts'
import { Trailing } from './trailing.ts'
import type { ActionId, BodyState, Creature, Feeling } from './types.ts'

export interface CreatureOptions extends BodyOptions {
    /** Height of the ground at a point, meters. Without it, the ground is where `root` is. */
    heightAt?: (x: number, z: number) => number
    /** Two animals with the same looks behave differently with different seeds. */
    seed?: number
}

export interface Lively extends Creature {
    /** Seconds from the start of the last `act` to its blow, bite or landing. */
    beatS: number
    /** The rig, for tools. Rebuilt by `setBody`. */
    readonly body: Body
}

/** The fidgets of an animal that a person has too. */
const MANNERED: ReadonlySet<MoveId> = new Set(['shift', 'tilt', 'air', 'away', 'huff', 'stretch'])

/** One move, while it plays and while it fades. */
interface Layer {
    id: MoveId | null
    move: Move
    asked: boolean
    delayS: number
    lengthS: number
    timeS: number
    weight: number
    leaving: boolean
    moment: Moment
    before: number
}

const TAU = Math.PI * 2
const wrap = (a: number): number => a - TAU * Math.round(a / TAU)

const ALL_MOVES = { ...MOVES, ...FOLK_MOVES }

/**
 * Brings a body to life. Put `root` where it stands (`root.position`, `root.rotation.y`) and call `update` each frame.
 * Each frame it adds up a target pose (mood, idle, moves), lets a spring follow it, adds the walk, and then places the
 * feet, which stay where they were put down. Ears, tail and skirts come last and trail behind it all.
 */
export function createCreature(looks: Looks, state: BodyState, options: CreatureOptions = {}): Lively {
    const rng = new Rng((looks.seed ^ Math.imul(options.seed ?? 1, 0x9e3779b1)) >>> 0)
    const { temperament: temper, plan, gait } = looks
    const manner: Manner = MANNERS[plan]
    const root = new Group()
    root.name = 'creature-root'
    const tip = new Group()
    tip.name = 'creature-tip'
    tip.rotation.order = 'YXZ'
    root.add(tip)

    let body = buildBody(looks, state, options)
    tip.add(body.group)
    let rig = new Rig(body, manner)
    let age = state.age

    const target = newPose()
    const scratch = newPose()
    const out = newPose()
    const spring = new PoseSpring()
    const feet = new Feet()
    const trailing = new Trailing(looks.seed)
    const idle = new Idle(rng.fork('idle'), temper)
    // A person at work stays on their feet.
    idle.sits = !looks.dress
    const lookYaw = new Spring()
    const lookPitch = new Spring()
    const grow = new Spring()
    grow.x = 1
    const carriage: Carriage = { lookYaw: 0, lookPitch: 0, waveRad: 0, wavePhase: 0, riseM: 0, breath: 1 }
    const feeling: Feeling = { joy: 0, fear: 0, anger: 0, sad: 0, tired: 0, dirt: 0 }
    const wanted: Feeling = { ...feeling }

    let timeS = 0
    let heading = 0
    let turnRate = 0
    let speed = 0
    let cycle = rng.next()
    let breathAt = rng.next()
    let swim = rng.next() * TAU
    let lean = 0
    let slope = 0
    let hump = 0
    let goal = false
    let goalX = 0
    let goalZ = 0
    let pace = 1
    let faceTo: number | null = null
    let looking = false
    let started = false
    let carried: Object3D | null = null
    let worn: Object3D | null = null
    const touched = new Touch()
    let asleep = false
    let snoreIn = 0
    let sinceBlinkGaze = 0
    let speedWas = 0
    const lookPoint = new Vector3()
    const lastAt = new Vector3(Infinity, 0, 0)
    const at = new Vector3()

    const now: Now = { feeling, moving: false, busy: false }
    const groundAt = (x: number, z: number): number => options.heightAt?.(x, z) ?? root.position.y
    const stride: Stride = {
        pose: out,
        root,
        tip,
        heading: 0,
        speed: 0,
        turnRate: 0,
        cycle: 0,
        pace: 0,
        stomp: gait.stomp,
        groundAt,
        onStep: null,
    }

    const newLayer = (): Layer => {
        const layer: Layer = {
            id: null,
            move: MOVES.greet,
            asked: false,
            delayS: 0,
            lengthS: 1,
            timeS: 0,
            weight: 0,
            leaving: true,
            before: -1,
            moment: {
                u: 0,
                t: 0,
                pose: scratch,
                big: 1,
                side: 1,
                temper,
                plan,
                upright: manner.upright,
                voice: (when, kind, strength) => {
                    if (!layer.leaving && layer.before < when && layer.moment.u >= when) {
                        creature.onVoice?.(kind, strength * (layer.asked ? 1 : 0.6))
                    }
                },
                thud: (when, foot, weight) => {
                    if (!layer.leaving && layer.before < when && layer.moment.u >= when) {
                        if (foot >= 0) {
                            creature.onStep?.(foot, weight)
                        } else {
                            for (let i = 0; i < Math.max(1, feet.count); i++) {
                                creature.onStep?.(i, weight)
                            }
                        }
                    }
                },
            },
        }
        return layer
    }
    const layers = [newLayer(), newLayer(), newLayer(), newLayer()]
    let current: Layer | null = null

    const leave = (): void => {
        for (const layer of layers) {
            layer.leaving = true
        }
        current = null
        asleep = false
        creature.acting = null
    }

    const start = (id: MoveId, asked: boolean): Layer => {
        leave()
        // Whichever is most nearly gone.
        let layer = layers[0]
        for (const other of layers) {
            if (other.weight < layer.weight) {
                layer = other
            }
        }
        const move = ALL_MOVES[id]
        const quick = clamp(1 + temper.busy * 0.16 - feeling.tired * 0.2 - feeling.sad * 0.12, 0.72, 1.25)
        const slowToStart = Math.max(0, temper.stubborn) * 0.22 + Math.max(0, -temper.busy) * 0.16
        const reflex = id === 'startle' || id === 'hit' || id === 'dodge' || id === 'guard' || id === 'fall'
        layer.id = id
        layer.move = move
        layer.asked = asked
        layer.delayS = asked && !reflex ? slowToStart : 0
        layer.lengthS = move.lengthS / quick
        layer.timeS = 0
        layer.weight = 0
        layer.leaving = false
        layer.before = -1
        layer.moment.big =
            clamp(1 + temper.bold * 0.2 + temper.busy * 0.12 - feeling.tired * 0.25, 0.7, 1.3) *
            clamp(1 + (rng.next() - 0.5) * 0.16, 0.9, 1.1)
        layer.moment.side = rng.chance(0.5) ? 1 : -1
        layer.moment.t = rng.next()
        current = layer
        return layer
    }

    const creature: Lively = {
        looks,
        root,
        heightM: body.size.heightM,
        radiusM: body.size.radiusM,
        face: new Vector3(),
        beatS: 0,
        moving: false,
        acting: null,
        onStep: null,
        onVoice: null,
        get body() {
            return body
        },
        setBody: (next) => {
            const before = body.size.heightM * grow.x
            carried?.removeFromParent()
            worn?.removeFromParent()
            body.dispose()
            body = buildBody(looks, next, options)
            ;({ age } = next)
            tip.add(body.group)
            rig = new Rig(body, manner)
            creature.heightM = body.size.heightM
            creature.radiusM = body.size.radiusM
            // It starts at the size it had, and springs past the new one.
            grow.x = clamp(before / body.size.heightM, 0.6, 1.4)
            grow.v += 1.5
            spring.kick('squash', 1.6)
            feet.bind(rig)
            trailing.bind(body)
            if (carried) {
                hang(carried)
            }
            if (worn) {
                crown(worn)
            }
        },
        feel: (next) => {
            Object.assign(wanted, next)
        },
        lookAt: (point) => {
            looking = point !== null
            if (point) {
                lookPoint.copy(point)
            }
        },
        walkTo: (x, z, atPace = 1) => {
            goal = true
            goalX = x
            goalZ = z
            pace = clamp(atPace, 0.2, 2.6)
            faceTo = null
            creature.moving = true
            idle.stand()
            if (creature.acting === null) {
                leave()
            }
        },
        stop: () => {
            goal = false
            faceTo = null
            creature.moving = false
        },
        turnTo: (rad) => {
            goal = false
            creature.moving = false
            faceTo = rad
            idle.stand()
            if (creature.acting === null) {
                leave()
            }
        },
        act: (id) => {
            idle.stand()
            const layer = start(id, true)
            creature.acting = id
            creature.beatS = layer.delayS + layer.lengthS * layer.move.beat
            asleep = id === 'nap'
            snoreIn = layer.lengthS + 2.4
            idle.lookAhead()
            return layer.delayS + layer.lengthS
        },
        carry: (thing) => {
            carried?.removeFromParent()
            carried = thing
            if (thing) {
                hang(thing)
            }
        },
        wear: (thing) => {
            worn?.removeFromParent()
            worn = thing
            if (thing) {
                crown(thing)
            }
        },
        touched,
        feeling,
        get asleep() {
            return asleep
        },
        nudge: () => {
            spring.kick('squash', 3)
            spring.kick('headP', -3)
            spring.kick('earL', 9)
            spring.kick('earR', 6)
        },
        update,
        dispose: () => {
            carried?.removeFromParent()
            worn?.removeFromParent()
            body.dispose()
            root.removeFromParent()
        },
    }

    function hang(thing: Object3D): void {
        body.jaw.add(thing)
        const inJaw = body.rest.get(body.jaw)
        thing.position.copy(rig.mouthInHead)
        if (inJaw) {
            thing.position.sub(inJaw)
        }
        thing.position.y += body.size.headM * 0.04
    }

    function crown(thing: Object3D): void {
        body.head.add(thing)
        thing.position.copy(rig.mouthInHead).sub(body.size.mouth).add(body.size.crown)
    }

    function update(dtRaw: number): void {
        const dtS = clamp(dtRaw, 0, 0.1)
        if (dtS === 0) {
            return
        }
        timeS += dtS
        if (
            !started ||
            lastAt.distanceToSquared(root.position) > 1e-6 ||
            Math.abs(wrap(root.rotation.y - heading)) > 1e-4
        ) {
            // Somebody put it here.
            heading = root.rotation.y
            root.position.y = groundAt(root.position.x, root.position.z)
            root.updateWorldMatrix(true, true)
            feet.bind(rig)
            if (!started) {
                trailing.bind(body)
            }
            started = true
        }
        for (const key of FEELINGS) {
            // Fright comes at once. Everything else takes its time.
            feeling[key] = damp(feeling[key], clamp01(wanted[key]), key === 'fear' ? 7 : 3, dtS)
        }

        travelOn(dtS)
        clearPose(target)
        addMood(target, feeling, temper, timeS)
        playLayers(dtS)
        const busy = creature.acting !== null
        now.moving = goal || speed > 0.05
        now.busy = busy || asleep || touched.patted
        if (touched.update(dtS, target, asleep)) {
            creature.onVoice?.('purr', 0.7)
        }
        idle.update(dtS, target, now)
        const free = !busy && !asleep && !goal && current === null
        if (idle.wants !== null && free && (!looks.dress || MANNERED.has(idle.wants))) {
            start(idle.wants, false)
        }
        idle.wants = null
        if (asleep && !busy) {
            snoreIn -= dtS
            if (snoreIn < 0) {
                snoreIn = 3.3
                creature.onVoice?.('snore', 0.45)
            }
        }
        spring.update(target, dtS)

        clearPose(out)
        addPose(out, spring.now, 1)
        walkPose(dtS)
        lieOnGround(dtS)
        breathe(dtS)
        gaze(dtS)
        const { shiver } = out
        if (shiver > 0.01) {
            out.roll += Math.sin(timeS * 71) * shiver * 0.014
            out.headR += Math.sin(timeS * 83 + 1) * shiver * 0.03
            out.shiftX += Math.sin(timeS * 67) * shiver * 0.0025
            out.jaw += Math.max(0, Math.sin(timeS * 78)) * shiver * 0.06
        }

        placeWhole(dtS)
        rig.apply(out, carriage)
        root.updateWorldMatrix(true, true)
        stride.heading = heading
        stride.speed = speed
        stride.turnRate = turnRate
        stride.cycle = cycle
        stride.pace = speed / Math.max(0.01, topSpeed(1))
        stride.onStep = creature.onStep
        feet.update(dtS, stride)
        trailing.update(dtS, out, timeS, heading, speed, root.position.y)
        showFace(dtS)
        body.root.updateWorldMatrix(false, true)
        rig.headPoint(rig.faceInHead, creature.face)
        lastAt.copy(root.position)
    }

    function topSpeed(atPace: number): number {
        const size = lerp(0.45, 1, clamp01(body.size.heightM / 1.3))
        const { sad, tired, joy, fear, anger } = feeling
        const mood = 1 - sad * 0.35 - tired * 0.35 + joy * 0.12 + fear * 0.2 + anger * 0.1
        return manner.speedM * size * mood * gait.tempo * atPace
    }

    /** Where it goes: it turns first with the head, then with the body, and it leans into starting and stopping. */
    function travelOn(dtS: number): void {
        const held = creature.acting !== null || grow.x < 0.7
        const dx = goalX - root.position.x
        const dz = goalZ - root.position.z
        const far = Math.hypot(dx, dz)
        let toGo = 0
        let want = 0
        if (goal && !held) {
            toGo = wrap(Math.atan2(dx, dz) - heading)
            const top = topSpeed(pace)
            want = Math.min(top, Math.sqrt(2 * top * 1.6 * far)) * smoothstep(1.25, 0.35, Math.abs(toGo))
            if (far < 0.05 || (far < 0.3 && Math.abs(toGo) > 1)) {
                goal = false
                creature.moving = false
                want = 0
            }
        } else if (faceTo !== null && !held) {
            toGo = wrap(faceTo - heading)
            if (Math.abs(toGo) < 0.02 && Math.abs(turnRate) < 0.1) {
                faceTo = null
            }
        }
        const quick = manner.turnRadS * (0.75 + 0.25 * Math.max(1, pace)) * lerp(1, 0.7, feeling.tired)
        turnRate = damp(turnRate, clamp(toGo * 4.5, -quick, quick), 7, dtS)
        heading += turnRate * dtS
        speed = damp(speed, want, want > speed ? 3.2 : 7, dtS)
        if (speed < 0.004) {
            speed = 0
        }
        root.position.x += Math.sin(heading) * speed * dtS
        root.position.z += Math.cos(heading) * speed * dtS
        root.position.y = damp(root.position.y, groundAt(root.position.x, root.position.z), 14, dtS)
        root.rotation.y = heading
        idle.heading(clamp(toGo, -1.1, 1.1), Math.abs(toGo) > 0.12 && (goal || faceTo !== null))
        const push = (speed - speedWas) / dtS
        speedWas = speed
        lean = damp(lean, clamp(push * 0.055, -0.16, 0.14), 6, dtS)
    }

    function playLayers(dtS: number): void {
        for (const layer of layers) {
            if (layer.id === null) {
                continue
            }
            const { move, moment } = layer
            layer.timeS += dtS
            const inS = layer.timeS - layer.delayS
            if (inS < 0) {
                // It has heard you, and it is thinking about it.
                target.browL += 0.35
                target.earL += 0.3
                continue
            }
            if (inS > layer.lengthS && !layer.leaving && finish(layer, inS - layer.lengthS)) {
                continue
            }
            layer.weight = layer.leaving
                ? layer.weight - dtS / 0.24
                : Math.min(1, layer.weight + dtS / Math.min(0.16, layer.lengthS * 0.1))
            if (layer.weight <= 0) {
                layer.id = null
                layer.weight = 0
                continue
            }
            moment.u = Math.min(1, inS / layer.lengthS)
            moment.t += dtS
            clearPose(scratch)
            move.play(moment)
            layer.before = moment.u
            const w = layer.weight
            addPose(target, scratch, w * w * (3 - 2 * w))
        }
    }

    /** A move is over. It may stay as it is for a while. True if another took its place. */
    function finish(layer: Layer, pastS: number): boolean {
        if (layer === current && creature.acting === layer.id) {
            creature.acting = null
        }
        if (pastS <= (layer.move.staysS ?? 0)) {
            return false
        }
        layer.leaving = true
        if (layer === current) {
            current = null
        }
        if (!asleep) {
            return false
        }
        start('wake', false)
        return true
    }

    /** The body's part of a walk. The feet do theirs in `feet.ts`. */
    function walkPose(dtS: number): void {
        const go = clamp01(speed / Math.max(0.05, topSpeed(0.6)))
        const run = clamp01((speed / Math.max(0.05, topSpeed(1)) - 1) / 0.8)
        const flat = rig.manner
        const { bounce, sway, stomp } = gait
        const happy = 1 + feeling.joy * 0.5 - feeling.sad * 0.5 - feeling.tired * 0.4
        const turning = clamp01(Math.abs(turnRate) * 0.5)
        carriage.waveRad = flat.wave * Math.max(go, turning * 0.4)
        if (plan === 'drift') {
            const hz = 0.42 + speed * 0.55 + feeling.fear * 0.5
            swim += dtS * hz * TAU
            const beat = Math.sin(swim)
            const soft = Math.sin(swim * 0.5 + 1)
            const still = 1 - clamp01(out.crouch + out.sit)
            carriage.riseM = beat * (0.035 + 0.05 * go) * (0.6 + bounce * 0.8) * body.size.heightM * still
            out.flare += (-Math.cos(swim) * (0.16 + 0.35 * go) + 0.1) * (0.4 + still * 0.6)
            out.squash += Math.cos(swim) * (0.012 + 0.03 * go)
            out.roll += soft * (0.03 + flat.waddle * go * (0.5 + sway)) - turnRate * 0.12
            out.shiftX += soft * 0.02 * still
            out.pitch += go * (0.2 + run * 0.22) + Math.cos(swim) * 0.03 * go
            out.foreLy += Math.sin(swim - 0.9) * (0.12 + 0.2 * go)
            out.foreRy += Math.sin(swim - 0.9) * (0.12 + 0.2 * go)
            out.foreLz -= go * (0.35 + Math.cos(swim) * 0.3)
            out.foreRz -= go * (0.35 + Math.cos(swim) * 0.3)
            out.pitch += lean * 1.4
            return
        }
        const travelM = rig.travelM * (1 + run * 0.35) * (0.86 + bounce * 0.14)
        const hz = speed <= 0 ? 0 : Math.max(0.75, (speed * flat.duty) / travelM)
        cycle = (cycle + hz * dtS) % 1
        carriage.wavePhase = cycle * TAU
        // A left hind foot is in the air from 0 to 1 - duty: that is when the right one carries it.
        const mid = (1 - flat.duty) / 2
        const side = Math.cos((cycle - mid) * TAU)
        const twice = Math.cos((cycle - mid) * TAU * (flat.bounds ? 1 : 2))
        const bobM = flat.bob * (0.5 + bounce) * happy * (1 + run * 1.1)
        carriage.riseM = twice * bobM * body.size.heightM * go
        out.crouch += go * (0.06 + run * 0.12)
        out.squash -= twice * go * bobM * 0.55
        out.roll += side * flat.waddle * (0.45 + sway) * go * happy
        out.shiftX -= side * flat.waddle * 0.22 * go
        out.pitch +=
            lean + run * 0.05 * go + (flat.bounds ? -Math.cos((cycle - mid - 0.1) * TAU) : -twice) * flat.nod * go
        out.twist -= side * flat.twist * go
        // The head arrives a little late.
        out.headP += Math.cos((cycle - mid - 0.13) * TAU * 2) * (0.025 + flat.nod * 0.4) * go * (1 + stomp * 0.5)
        out.reach += plan === 'stilt' ? Math.cos((cycle - mid - 0.2) * TAU * 2) * 0.12 * go : 0
        out.headR += Math.cos((cycle - mid - 0.12) * TAU) * 0.05 * go * sway
        if (plan === 'lump' || plan === 'folk') {
            const armSwing = Math.sin((cycle - mid + 0.25) * TAU) * (0.35 + run * 0.3) * go
            out.foreLz += armSwing
            out.foreRz -= armSwing
            out.foreLy += run * 0.35 + Math.abs(armSwing) * 0.12
            out.foreRy += run * 0.35 + Math.abs(armSwing) * 0.12
        } else if (plan === 'stilt') {
            const flap = run * (0.5 + 0.5 * Math.sin(cycle * TAU * 2))
            out.foreLy += flap
            out.foreRy += flap
            out.foreLx += run * 0.5
            out.foreRx += run * 0.5
        }
        out.side += turnRate * 0.1
        out.roll -= turnRate * go * 0.05
    }

    /** On a slope it pitches with the ground, and over a hump it stands a little higher or lower. */
    function lieOnGround(dtS: number): void {
        if (!options.heightAt || plan === 'drift') {
            return
        }
        const { x, y, z } = root.position
        const half = body.size.radiusM * 0.6
        const dx = Math.sin(heading) * half
        const dz = Math.cos(heading) * half
        const front = groundAt(x + dx, z + dz)
        const back = groundAt(x - dx, z - dz)
        slope = damp(slope, clamp(Math.atan2(front - back, half * 2), -0.5, 0.5), 8, dtS)
        hump = damp(hump, (front + back) / 2 - y, 8, dtS)
        out.pitch -= slope * (manner.upright ? 0.25 : 0.9)
        carriage.riseM += hump * 0.6
    }

    function breathe(dtS: number): void {
        const small = clamp01(1.4 - body.size.heightM)
        const hz = 0.27 + small * 0.14 + feeling.fear * 0.7 + clamp01(speed) * 0.25 - feeling.tired * 0.05
        breathAt = (breathAt + dtS * (asleep ? 0.17 : hz)) % 1
        // In is quicker than out, with a rest between breaths.
        const chest = smoothstep(0, 0.36, breathAt) * (1 - smoothstep(0.42, 0.88, breathAt))
        const deep = 0.028 + feeling.tired * 0.014 + (asleep ? 0.024 : 0) + clamp01(speed) * 0.01
        carriage.breath = 1 + (chest - 0.35) * deep * 1.6
        out.headP -= (chest - 0.35) * deep * 1.1
        out.crouch -= (chest - 0.35) * deep * 0.8
        out.earDroop += (chest - 0.35) * 0.05
    }

    /** Eyes first. The head follows, and the eyes settle back as it arrives. */
    function gaze(dtS: number): void {
        let { yaw, pitch } = idle
        const listening = looking && !asleep
        if (listening && !idle.glancing) {
            rig.headPoint(rig.faceInHead, at)
            const dx = lookPoint.x - at.x
            const dz = lookPoint.z - at.z
            yaw = clamp(wrap(Math.atan2(dx, dz) - heading), -1.7, 1.7)
            pitch = clamp(-Math.atan2(lookPoint.y - at.y, Math.max(0.3, Math.hypot(dx, dz))), -0.8, 0.8)
        }
        const own = 1 - clamp01(out.gazeOn)
        const follow = Math.abs(yaw) > 0.3 || listening ? 0.82 : 0.4
        lookYaw.update(yaw * follow * own, 1.9, 0.8, dtS)
        lookPitch.update(pitch * 0.75 * own, 1.9, 0.8, dtS)
        carriage.lookYaw = lookYaw.x
        carriage.lookPitch = lookPitch.x
        const { face } = body
        const eyeX = lerp(out.gazeX, clamp(yaw - lookYaw.x, -0.5, 0.5), own)
        const eyeY = lerp(out.gazeY, clamp(lookPitch.x - pitch, -0.42, 0.42), own)
        sinceBlinkGaze += dtS
        if (Math.abs(eyeX - face.gaze.x) > 0.42 && sinceBlinkGaze > 1.2) {
            sinceBlinkGaze = 0
            idle.blink()
        }
        face.gaze.x = clamp(damp(face.gaze.x, eyeX, 32, dtS), -0.55, 0.55)
        face.gaze.y = clamp(damp(face.gaze.y, eyeY, 32, dtS), -0.45, 0.45)
    }

    /** Jumps, spins, falls and squash, which move the feet too. */
    function placeWhole(dtS: number): void {
        const tall = body.size.heightM
        grow.update(1, 2.6, 0.32, dtS)
        const squash = clamp(out.squash, -0.3, 0.35)
        const { x: size } = grow
        tip.scale.set(size * (1 + squash * 0.55), size * (1 - squash), size * (1 + squash * 0.55))
        tip.rotation.set(out.tipPitch, out.spin, out.tipRoll)
        // A thing that rolls over rests on its side and not on its middle.
        const s = Math.abs(Math.sin(out.tipRoll))
        const c = Math.cos(out.tipRoll)
        const drop = Math.max(0, rig.halfWideM * 0.92 * s, rig.halfWideM * 0.92 * s - tall * 0.8 * c)
        const sinkM = plan === 'drift' ? rig.clearM * s * 0.3 : 0
        tip.position.set(
            out.hopX * tall - Math.sin(out.tipRoll) * rig.halfWideM * -0.4,
            Math.max(0, out.hop) * tall + drop - sinkM,
            out.hopZ * tall,
        )
    }

    function showFace(dtS: number): void {
        const { face } = body
        const shut = idle.lid(dtS)
        const over = clamp01(asleep ? 0 : shut)
        face.lidUpper[0] = lerp(clamp(out.lidL, -0.4, 1.02), 1.02, over)
        face.lidUpper[1] = lerp(clamp(out.lidR, -0.4, 1.02), 1.02, over)
        face.lidLower[0] = clamp(out.lowL + over * 0.4, -0.4, 1.02)
        face.lidLower[1] = clamp(out.lowR + over * 0.4, -0.4, 1.02)
        face.browRaise[0] = clamp(out.browL - over * 0.12, -1, 1)
        face.browRaise[1] = clamp(out.browR - over * 0.12, -1, 1)
        face.browAngle[0] = clamp(out.angle, -1, 1)
        face.browAngle[1] = clamp(out.angle, -1, 1)
        face.smile[0] = clamp(out.smile + out.smirk, -1, 1)
        face.smile[1] = clamp(out.smile - out.smirk, -1, 1)
        face.jaw = clamp(Math.max(out.jaw, carried ? 0.16 : 0), 0, 1.1)
        face.pupil = clamp(0.5 + out.pupil + idle.pupil, 0.04, 1)
        face.blush = clamp01(out.blush)
        face.dirt = feeling.dirt
        face.grey = smoothstep(0.68, 1, age)
        const long = clamp01(out.tongue)
        body.tongue.rotation.x = long * 0.35
        const from = body.rest.get(body.tongue)
        if (from) {
            body.tongue.position.set(
                from.x,
                from.y + long * 0.04 * body.size.headM,
                from.z + long * 0.42 * body.size.headM,
            )
        }
        face.apply()
    }

    return creature
}

const FEELINGS: readonly (keyof Feeling)[] = ['joy', 'fear', 'anger', 'sad', 'tired', 'dirt']

export type { ActionId }
