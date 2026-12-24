import { lerp } from '../../core/rng.ts'
import { SIDES, v3, vary } from '../frame.ts'
import type { Bones, Made, Plan } from '../plan.ts'
import { NO_SKIRT, WALK, handed, over } from '../plan.ts'

/** High shoulders, a low head, and a long tail. */
export const skulk: Plan = {
    build,
    manner: {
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
    figure: {
        wide: 0.95,
        under: [0, -0.95, 0.3],
        lie: [0, -0.4, -1],
        face: { snout: 1.2, apart: 0.08 },
    },
}

function build({ looks, life, b, root, fat, paunch, lean, bigHead }: Made): Bones {
    const { shape } = looks
    const { baby, old } = life
    const { clay } = b
    const B = 0.27 * vary(shape.bulk, 0.4) * fat
    const L = 0.46 * vary(shape.length, 0.5) * (1 - baby * 0.38)
    const leg = 0.56 * vary(shape.legs, 0.42) * (1 - baby * 0.5)
    const R = 0.32 * bigHead
    const front = leg + B * 0.9
    const rear = leg * 0.8 + B * 0.72
    const pelvis = b.joint('pelvis', root, v3(0, rear, -L))
    const spine = b.joint('spine-1', pelvis, v3(0, lerp(rear, front, 0.45) - old * 0.03, -L * 0.3))
    const chest = b.joint('chest', spine, v3(0, front, L * 0.5))
    const n1 = b.joint('neck-1', chest, v3(0, front + B * 0.1, L * 0.5 + B * 0.75))
    const reach = 0.14 + shape.neck * 0.2
    const skull = v3(0, front - 0.02 + 0.1 * shape.neck - old * 0.05, L * 0.5 + B * 0.9 + reach + R * 0.35)
    const head = b.joint('head', n1, v3(0, skull.y - R * 0.05, skull.z - R * 0.6))
    const at = b.joints.map((j) => j.at)
    clay.ball(at[pelvis], B * 0.76, B * 0.78, B * 0.9, { bone: pelvis })
    clay.cone(at[pelvis], at[spine], B * 0.72, B * 0.66 * lean, { bone: [pelvis, spine], k: 0.12 })
    clay.cone(at[spine], at[chest], B * 0.68 * lean, B * 0.92, { bone: [spine, chest], k: 0.12 })
    clay.ball(v3(0, front - B * 0.1, L * 0.45), B * 0.92, B * 1.18, B * 1.1, { bone: chest, k: 0.12 })
    clay.ball(v3(0, rear - B * 0.08, -L * 0.35), B * 0.72 * paunch, B * 0.68 * paunch, L * 0.6, {
        bone: spine,
        region: 'belly',
        k: 0.12,
    })
    // The shoulders stand higher than everything else about it.
    clay.ball(v3(0, front + B * 0.86, L * 0.38), B * 0.6, B * 0.52, B * 0.85, { bone: chest, k: 0.18, pitch: 0.25 })
    clay.cone(v3(0, front + B * 0.2, L * 0.5 + B * 0.3), at[n1], B * 0.85, B * 0.7, { bone: [chest, n1], k: 0.14 })
    clay.cone(at[n1], v3(0, skull.y, skull.z - R * 0.3), B * 0.7, R * 0.62, { bone: n1, k: 0.12 })
    const r = 0.076 * lean * vary(shape.bulk, 0.4)
    for (const side of SIDES) {
        const x = B * 0.7 * side
        b.limb(
            {
                name: `hind-${handed(side)}`,
                kind: 'leg',
                side,
                front: false,
                phase: side > 0 ? 0 : 0.5,
                parent: pelvis,
                style: 'paw',
            },
            v3(x * 0.85, rear - B * 0.1, -L * 1.02),
            v3(x * 1.08, rear * 0.56, -L * 0.88 + 0.06),
            v3(x * 1.05, 0.075, -L * 1.1 - 0.03),
            [B * 0.56, r * 1.15, r * 0.85],
            { wide: r * 1.05, long: r * 1.55, high: r * 0.72, toes: 3 },
        )
        b.limb(
            {
                name: `fore-${handed(side)}`,
                kind: 'leg',
                side,
                front: true,
                phase: side > 0 ? 0.25 : 0.75,
                parent: chest,
                style: 'paw',
            },
            v3(x * 0.98, front - B * 0.25, L * 0.52),
            v3(x * 1.1, front * 0.48, L * 0.44),
            v3(x * 1.05, 0.075, L * 0.55),
            [B * 0.44, r * 1.2, r * 0.95],
            { wide: r * 1.2, long: r * 1.6, high: r * 0.78, toes: 3 },
        )
    }
    return {
        ...NO_SKIRT,
        pelvis,
        spine: [spine],
        chest,
        neck: [n1],
        head,
        skull,
        skullM: R,
        rump: { at: v3(0, rear + B * 0.2, -L - B * 0.72), dir: v3(0, 0.1, -1) },
        backRay: over(L * 0.5 + B * 0.7, -L - B * 0.4, B),
        path: [at[pelvis], at[spine], at[chest], at[n1], skull],
        torsoM: B,
    }
}
