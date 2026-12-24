import { SIDES, v3, vary } from '../frame.ts'
import type { Bones, Made, Plan } from '../plan.ts'
import { NO_SKIRT, WALK, handed, over } from '../plan.ts'

/** Long legs, a long neck, and stubs of wings. */
export const stilt: Plan = {
    build,
    manner: {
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
        headBob: 0.12,
        arms: 'flap',
        scratch: 'hand',
        reach: 1.4,
    },
    figure: {
        wide: 0.95,
        under: [0, -0.75, 0.66],
        lie: [0, -0.55, -1],
        face: { apart: 0.08 },
    },
}

function build({ looks, life, b, root, fat, paunch, lean, bigHead }: Made): Bones {
    const { shape } = looks
    const { baby, old } = life
    const { clay } = b
    const B = 0.33 * vary(shape.bulk, 0.4) * fat
    const leg = 0.74 * vary(shape.legs, 0.5) * (1 - baby * 0.5)
    const up = 0.5 * vary(shape.neck, 0.8) * (1 - baby * 0.55)
    const R = 0.31 * bigHead * (1 + baby * 0.1)
    const y = leg + B * 0.72
    const pelvis = b.joint('pelvis', root, v3(0, y - 0.03, -0.12))
    const spine = b.joint('spine-1', pelvis, v3(0, y, 0))
    const chest = b.joint('chest', spine, v3(0, y + B * 0.28, B * 0.5))
    const long = shape.length * 0.12
    const n1 = b.joint('neck-1', chest, v3(0, y + B * 0.7, B * 0.95 + long * 0.3))
    const n2 = b.joint('neck-2', n1, v3(0, y + B * 0.75 + up * 0.5, B * 1.12 + long * 0.4 - old * 0.02))
    const skull = v3(0, y + B * 0.75 + up + R * 0.55 - old * 0.06, B * 1.2 + long + old * 0.08)
    const head = b.joint('head', n2, v3(0, skull.y - R * 0.45, skull.z - R * 0.25))
    const at = b.joints.map((j) => j.at)
    clay.ball(v3(0, y, 0), B * 0.98, B * 0.9, B * (1.25 + shape.length * 0.35), { bone: spine, pitch: -0.3 })
    clay.ball(v3(0, y - B * 0.22, 0.03), B * 0.9 * paunch, B * 0.76 * paunch, B * paunch, {
        bone: spine,
        region: 'belly',
        k: 0.12,
    })
    clay.ball(at[pelvis], B * 0.8, B * 0.74, B * 0.85, { bone: pelvis, k: 0.12 })
    clay.ball(at[chest], B * 0.76, B * 0.76, B * 0.7, { bone: chest, k: 0.14 })
    const thin = 0.105 * lean * vary(shape.bulk, 0.4)
    clay.cone(at[chest], at[n1], B * 0.6, thin * 1.35, { bone: [chest, n1], k: 0.14 })
    clay.cone(at[n1], at[n2], thin * 1.3, thin, { bone: [n1, n2], k: 0.08 })
    clay.cone(at[n2], v3(0, skull.y - R * 0.4, skull.z - R * 0.2), thin, thin * 1.15, { bone: n2, k: 0.06 })
    for (const side of SIDES) {
        const x = B * 0.56 * side
        const knee = v3(x * 1.12, leg * 0.52, -0.09 - leg * 0.04)
        const made = b.limb(
            {
                name: `leg-${handed(side)}`,
                kind: 'leg',
                side,
                front: false,
                phase: side > 0 ? 0 : 0.5,
                parent: pelvis,
                style: 'bird',
            },
            v3(x, leg + B * 0.08, 0),
            knee,
            v3(x * 1.16, 0.075, 0),
            [B * 0.5 * lean, 0.062, 0.05],
            { wide: 0.095, long: 0.115, high: 0.06, toes: 3, out: 0.2 },
        )
        // Knobbly knees.
        clay.ball(knee, 0.078, 0.074, 0.078, { bone: made.lower, region: 'limb', k: 0.04 })
        const w = v3(B * 0.86 * side, y + B * 0.3, B * 0.22)
        b.limb(
            {
                name: `wing-${handed(side)}`,
                kind: 'wing',
                side,
                front: true,
                phase: 0,
                parent: chest,
                style: 'paw',
            },
            w,
            w.clone().add(v3(0.05 * side, -0.07, -0.15)),
            w.clone().add(v3(0.045 * side, -0.05, -0.33)),
            [0.06, 0.05, 0.03],
            { wide: 0.11, long: 0.16, high: 0.11, toes: 0 },
        )
    }
    return {
        ...NO_SKIRT,
        pelvis,
        spine: [spine],
        chest,
        neck: [n1, n2],
        head,
        skull,
        skullM: R,
        rump: { at: v3(0, y + B * 0.12, -0.12 - B * 0.8), dir: v3(0, 0.55, -1) },
        backRay: over(B * 0.55, -B * 1.15, B),
        path: [at[pelvis], at[chest], at[n1], at[n2], skull],
        torsoM: B,
    }
}
