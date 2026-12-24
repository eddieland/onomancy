import { Rng } from '../../core/rng.ts'
import { SIDES, v3, vary } from '../frame.ts'
import type { Bones, Made, Plan } from '../plan.ts'
import { NO_SKIRT, WALK, handed, over } from '../plan.ts'

/** A heavy four-legged loaf. */
export const trundle: Plan = {
    build,
    manner: {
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
    figure: {
        wide: 1.08,
        under: [0, -0.97, 0.22],
        lie: [0, -0.5, -1],
    },
}

function build({ looks, life, b, root, fat, paunch, bigHead, stubby }: Made): Bones {
    const { shape } = looks
    const { baby, old } = life
    const { clay } = b
    const B = 0.47 * vary(shape.bulk, 0.4) * fat * (1 - baby * 0.12)
    const L = 0.4 * vary(shape.length, 0.6) * (1 - baby * 0.35)
    const leg = 0.27 * vary(shape.legs, 0.7) * stubby
    const y = leg + B * 0.86
    const R = 0.41 * bigHead
    const pelvis = b.joint('pelvis', root, v3(0, y - 0.02, -L))
    const spine = b.joint('spine-1', pelvis, v3(0, y + 0.02 - old * 0.04, -L * 0.15))
    const chest = b.joint('chest', spine, v3(0, y + 0.04, L * 0.7))
    const skull = v3(0, y + 0.1 + 0.2 * shape.neck - old * 0.05, L * 0.8 + B * 0.62 + R * 0.5)
    const neck = b.joint('neck-1', chest, v3(0, y + 0.12, L * 0.8 + B * 0.35))
    const head = b.joint('head', neck, v3(0, skull.y - R * 0.15, skull.z - R * 0.6))
    const at = b.joints.map((j) => j.at)
    clay.ball(at[pelvis], B * 0.95, B * 0.93, B * 0.92, { bone: pelvis })
    clay.cone(at[pelvis], at[spine], B * 0.9, B * 0.92, { bone: [pelvis, spine], k: 0.2 })
    clay.cone(at[spine], at[chest], B * 0.92, B * 0.95, { bone: [spine, chest], k: 0.2 })
    clay.ball(v3(0, y - B * (0.2 + 0.1 * old), -0.02), B * 0.98 * paunch, B * 0.84 * paunch, L + B * 0.6, {
        bone: spine,
        region: 'belly',
        k: 0.18,
    })
    clay.ball(v3(0, y + B * 0.52, L * 0.45), B * 0.55, B * 0.45, B * 0.7, { bone: chest, k: 0.22 })
    clay.cone(at[chest], v3(0, skull.y - R * 0.1, skull.z - R * 0.3), B * 0.8, R * 0.72, {
        bone: [chest, neck],
        k: 0.2,
    })
    const r = B * 0.34 * vary(shape.legs, -0.3)
    const pointed = new Rng(looks.seed).fork('feet').chance(0.6) ? 'hoof' : 'paw'
    const style = shape.round > 0.45 ? 'pad' : pointed
    for (const side of SIDES) {
        for (const front of [false, true]) {
            const z = front ? L * 0.82 : -L * 1.02
            const x = B * 0.61 * side
            b.limb(
                {
                    name: `${front ? 'fore' : 'hind'}-${handed(side)}`,
                    kind: 'leg',
                    side,
                    front,
                    phase: (front ? 0.25 : 0) + (side > 0 ? 0 : 0.5),
                    parent: front ? chest : pelvis,
                    style,
                },
                v3(x * 0.92, leg + B * 0.42, z),
                v3(x * 1.08, leg * 0.62, z + (front ? 0.015 : 0.05)),
                v3(x * 1.1, 0.09, z),
                [r * 1.35, r * 1.02, r * 0.95],
                { wide: r * 1.12, long: r * 1.2, high: r * 0.72, toes: style === 'hoof' ? 2 : 3 },
            )
        }
    }
    return {
        ...NO_SKIRT,
        pelvis,
        spine: [spine],
        chest,
        neck: [neck],
        head,
        skull,
        skullM: R,
        rump: { at: v3(0, y + B * 0.25, -L - B * 0.8), dir: v3(0, 0.15, -1) },
        backRay: over(L * 1.05, -L - B * 0.5, B),
        path: [at[pelvis], at[spine], at[chest], skull],
        torsoM: B,
    }
}
