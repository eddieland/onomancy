import type { PlanId } from '../looks/looks.ts'

/** How each plan carries itself: what the same pose and the same walk mean on a loaf, a heron, or a frog. */
export interface Manner {
    upright: boolean
    /** A walk, meters a second for a grown one. */
    speedM: number
    turnRadS: number
    /** Part of a cycle that a foot stays on the ground. */
    duty: number
    /** How far the body goes over a planted foot, in hip heights. */
    travel: number
    /** How high a foot goes, in leg lengths. */
    lift: number
    /** Of the walk: up and down in body heights, and radians of lean, nod, and twist. */
    bob: number
    waddle: number
    nod: number
    twist: number
    /** A wave that runs down a long back, radians a joint. */
    wave: number
    /** Both front feet, then both back feet. */
    bounds: boolean
    /** How much of a pitch is in the hips and not in the back. */
    hips: number
    /** How far the head turns before the body has to help. */
    headTurnRad: number
    /** Mouth to the ground, before it is measured on the real body. Neck and head against the horizon. */
    bow: { crouch: number; pitch: number; neck: number; head: number }
    /** Sitting: feet go forward, in leg lengths. The drop is measured. */
    sitFeet: number
}

const WALK = { upright: false, turnRadS: 2.6, duty: 0.62, lift: 0.3, twist: 0.03, wave: 0, bounds: false, sitFeet: 0 }

export const MANNERS: Record<PlanId, Manner> = {
    trundle: {
        ...WALK,
        speedM: 0.85,
        travel: 0.95,
        bob: 0.022,
        waddle: 0.1,
        nod: 0.03,
        hips: 0.8,
        headTurnRad: 0.75,
        bow: { crouch: 0.3, pitch: 0.24, neck: 0.55, head: 0.5 },
    },
    stilt: {
        ...WALK,
        upright: true,
        speedM: 1.05,
        turnRadS: 3,
        duty: 0.6,
        travel: 0.72,
        lift: 0.42,
        bob: 0.018,
        waddle: 0.06,
        nod: 0.05,
        twist: 0.08,
        hips: 0.85,
        headTurnRad: 1.25,
        bow: { crouch: 0.2, pitch: 0.75, neck: 2.05, head: 1 },
        sitFeet: 0.1,
    },
    dawdle: {
        ...WALK,
        speedM: 0.6,
        turnRadS: 2,
        duty: 0.64,
        travel: 0.95,
        lift: 0.4,
        bob: 0.012,
        waddle: 0.05,
        nod: 0.03,
        wave: 0.11,
        hips: 0.2,
        headTurnRad: 0.9,
        bow: { crouch: 0.2, pitch: 0.12, neck: 0.75, head: 0.7 },
    },
    gawp: {
        ...WALK,
        speedM: 0.8,
        turnRadS: 2.4,
        duty: 0.56,
        travel: 0.8,
        lift: 0.4,
        bob: 0.05,
        waddle: 0.02,
        nod: 0.13,
        bounds: true,
        hips: 0.7,
        headTurnRad: 0.32,
        bow: { crouch: 0.75, pitch: 0.3, neck: 0, head: 0.42 },
    },
    skulk: {
        ...WALK,
        speedM: 1.05,
        turnRadS: 3.2,
        travel: 0.78,
        lift: 0.26,
        bob: 0.014,
        waddle: 0.05,
        nod: 0.03,
        twist: 0.09,
        wave: 0.06,
        hips: 0.8,
        headTurnRad: 1.05,
        bow: { crouch: 0.22, pitch: 0.36, neck: 0.85, head: 0.75 },
    },
    drift: {
        ...WALK,
        upright: true,
        speedM: 0.85,
        turnRadS: 2.4,
        travel: 1,
        bob: 0.05,
        waddle: 0.09,
        nod: 0.07,
        hips: 0.65,
        headTurnRad: 0.8,
        bow: { crouch: 0.9, pitch: 0.55, neck: 0.5, head: 0.5 },
    },
    lump: {
        ...WALK,
        upright: true,
        speedM: 0.7,
        turnRadS: 2.6,
        duty: 0.58,
        travel: 0.95,
        lift: 0.45,
        bob: 0.025,
        waddle: 0.17,
        nod: 0.02,
        twist: 0.12,
        hips: 0.45,
        headTurnRad: 0.85,
        bow: { crouch: 0.35, pitch: 0.85, neck: 0.75, head: 0.5 },
        sitFeet: 0.55,
    },
    folk: {
        ...WALK,
        upright: true,
        speedM: 1.05,
        turnRadS: 3,
        duty: 0.58,
        travel: 0.8,
        lift: 0.3,
        bob: 0.014,
        waddle: 0.05,
        nod: 0.015,
        twist: 0.1,
        hips: 0.45,
        headTurnRad: 1,
        bow: { crouch: 0.3, pitch: 0.85, neck: 0.75, head: 0.5 },
        sitFeet: 0.55,
    },
}
