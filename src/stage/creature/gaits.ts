import { clamp01 } from '../core/rng.ts'
import type { Gait } from '../looks/looks.ts'
import type { Manner } from './plan.ts'
import type { Pose } from './pose.ts'
import type { Carriage, Rig } from './rig.ts'
import type { Feeling } from './types.ts'

/** The body's part of a walk, for each way to walk that there is. The feet do theirs in `feet.ts`. */

/** What a gait knows, each frame. */
export interface Going {
    dtS: number
    pose: Pose
    carriage: Carriage
    rig: Rig
    gait: Gait
    feeling: Feeling
    /** Meters a second now, and at its own walk. */
    speed: number
    walkM: number
    turnRate: number
    /** Radians it leans into starting and stopping. */
    lean: number
}

/** Where it is in its walk. It outlives a rebuilt body, so a step goes on when the body grows. */
export interface Rhythm {
    /** 0 to 1, once around for each foot. */
    cycle: number
    /** Radians, for what never stands still. */
    swim: number
}

const TAU = Math.PI * 2

export const GAITS: Record<Manner['gait'], (g: Going, at: Rhythm) => void> = { step, swim }

function step(g: Going, at: Rhythm): void {
    const { pose: out, carriage, rig, speed, walkM, feeling, turnRate } = g
    const { manner } = rig
    const { bounce, sway, stomp } = g.gait
    const { heightM } = rig.body.size
    const go = clamp01(speed / Math.max(0.05, walkM * 0.6))
    const run = clamp01((speed / Math.max(0.05, walkM) - 1) / 0.8)
    const happy = 1 + feeling.joy * 0.5 - feeling.sad * 0.5 - feeling.tired * 0.4
    const turning = clamp01(Math.abs(turnRate) * 0.5)
    carriage.waveRad = manner.wave * Math.max(go, turning * 0.4)
    const travelM = rig.travelM * (1 + run * 0.35) * (0.86 + bounce * 0.14)
    const hz = speed <= 0 ? 0 : Math.max(0.75, (speed * manner.duty) / travelM)
    at.cycle = (at.cycle + hz * g.dtS) % 1
    const { cycle } = at
    carriage.wavePhase = cycle * TAU
    // A left hind foot is in the air from 0 to 1 - duty: that is when the right one carries it.
    const mid = (1 - manner.duty) / 2
    const side = Math.cos((cycle - mid) * TAU)
    const twice = Math.cos((cycle - mid) * TAU * (manner.bounds ? 1 : 2))
    const bobM = manner.bob * (0.5 + bounce) * happy * (1 + run * 1.1)
    carriage.riseM = twice * bobM * heightM * go
    out.crouch += go * (0.06 + run * 0.12)
    out.squash -= twice * go * bobM * 0.55
    out.roll += side * manner.waddle * (0.45 + sway) * go * happy
    out.shiftX -= side * manner.waddle * 0.22 * go
    out.pitch +=
        g.lean + run * 0.05 * go + (manner.bounds ? -Math.cos((cycle - mid - 0.1) * TAU) : -twice) * manner.nod * go
    out.twist -= side * manner.twist * go
    // The head arrives a little late.
    out.headP += Math.cos((cycle - mid - 0.13) * TAU * 2) * (0.025 + manner.nod * 0.4) * go * (1 + stomp * 0.5)
    out.reach += Math.cos((cycle - mid - 0.2) * TAU * 2) * manner.headBob * go
    out.headR += Math.cos((cycle - mid - 0.12) * TAU) * 0.05 * go * sway
    if (manner.arms === 'swing') {
        const armSwing = Math.sin((cycle - mid + 0.25) * TAU) * (0.35 + run * 0.3) * go
        out.foreLz += armSwing
        out.foreRz -= armSwing
        out.foreLy += run * 0.35 + Math.abs(armSwing) * 0.12
        out.foreRy += run * 0.35 + Math.abs(armSwing) * 0.12
    } else if (manner.arms === 'flap') {
        const flap = run * (0.5 + 0.5 * Math.sin(cycle * TAU * 2))
        out.foreLy += flap
        out.foreRy += flap
        out.foreLx += run * 0.5
        out.foreRx += run * 0.5
    }
    out.side += turnRate * 0.1
    out.roll -= turnRate * go * 0.05
}

/** Through the air as a jellyfish goes through water: it closes, it rises, it opens, it sinks. */
function swim(g: Going, at: Rhythm): void {
    const { pose: out, carriage, rig, speed, walkM, feeling } = g
    const { bounce, sway } = g.gait
    const go = clamp01(speed / Math.max(0.05, walkM * 0.6))
    const run = clamp01((speed / Math.max(0.05, walkM) - 1) / 0.8)
    at.swim += g.dtS * (0.42 + speed * 0.55 + feeling.fear * 0.5) * TAU
    const beat = Math.sin(at.swim)
    const close = Math.cos(at.swim)
    const soft = Math.sin(at.swim * 0.5 + 1)
    const still = 1 - clamp01(out.crouch + out.sit)
    carriage.riseM = beat * (0.035 + 0.05 * go) * (0.6 + bounce * 0.8) * rig.body.size.heightM * still
    out.flare += (-close * (0.16 + 0.35 * go) + 0.1) * (0.4 + still * 0.6)
    out.squash += close * (0.012 + 0.03 * go)
    out.roll += soft * (0.03 + rig.manner.waddle * go * (0.5 + sway)) - g.turnRate * 0.12
    out.shiftX += soft * 0.02 * still
    out.pitch += go * (0.2 + run * 0.22) + close * 0.03 * go
    const late = Math.sin(at.swim - 0.9) * (0.12 + 0.2 * go)
    out.foreLy += late
    out.foreRy += late
    out.foreLz -= go * (0.35 + close * 0.3)
    out.foreRz -= go * (0.35 + close * 0.3)
    out.pitch += g.lean * 1.4
}
