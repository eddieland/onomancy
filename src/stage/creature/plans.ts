import { Rng, lerp } from '../core/rng.ts'
import type { Looks, PlanId } from '../looks/looks.ts'
import type { Build, Frame, Life } from './frame.ts'
import { SIDES, v3, vary, nth } from './frame.ts'

/**
 * Seven ways to be put together: where the bones are and how the clay sits on them, up to the neck. The head is in
 * `head.ts`. Everything here is in the grown animal's meters; `body.ts` scales the result for size and age.
 */

interface Made {
    looks: Looks
    life: Life
    b: Build
    root: number
    /** Weight goes to the belly first when it comes and leaves the flanks first when it goes. */
    fat: number
    paunch: number
    lean: number
    bigHead: number
    stubby: number
}

export function buildFrame(looks: Looks, life: Life, b: Build): Frame {
    const { shape, plan } = looks
    const { baby, girth } = life
    const make: Made = {
        looks,
        life,
        b,
        root: b.joint('root', -1, v3(0, 0, 0)),
        fat: 1 + (girth > 0 ? 0.16 : 0.13) * girth,
        paunch: (1 + (girth > 0 ? 0.24 : 0.16) * girth) * vary(shape.belly, 0.24),
        lean: 1 + girth * (girth < 0 ? 0.1 : 0.08),
        bigHead: vary(shape.head, 0.34) * (1 + baby * 0.58),
        stubby: 1 - baby * 0.4,
    }
    return PLAN[plan](make)
}

const NO_SKIRT = { skirts: [], skirtRing: { center: v3(0, 0, 0), radius: 0, fall: 0 } }

const over =
    (front: number, rear: number, half: number): Frame['backRay'] =>
    (t, across) => ({
        from: v3(across * half * 1.6, 3, lerp(front, rear, t)),
        dir: v3(-across * 0.35, -1, 0),
    })

const handed = (side: 1 | -1): string => (side > 0 ? 'left' : 'right')

function trundle({ looks, life, b, root, fat, paunch, bigHead, stubby }: Made): Frame {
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

function stilt({ looks, life, b, root, fat, paunch, lean, bigHead }: Made): Frame {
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

function dawdle({ looks, life, b, root, fat, paunch, lean, bigHead }: Made): Frame {
    const { shape } = looks
    const { baby, old } = life
    const { clay } = b
    const B = 0.25 * vary(shape.bulk, 0.4) * fat
    const L = 1.45 * vary(shape.length, 0.55) * (1 - baby * 0.38)
    const leg = 0.13 * vary(shape.legs, 0.8) * (1 - baby * 0.3)
    const R = 0.345 * bigHead
    const y = leg + B * 0.88
    const back = -L * 0.6
    const line = (t: number): ReturnType<typeof v3> =>
        v3(0, y + Math.sin(t * Math.PI * 2 + 0.6) * 0.035 - old * 0.03 * Math.sin(t * Math.PI), back + L * t)
    const pelvis = b.joint('pelvis', root, line(0))
    const s1 = b.joint('spine-1', pelvis, line(0.27))
    const s2 = b.joint('spine-2', s1, line(0.52))
    const s3 = b.joint('spine-3', s2, line(0.77))
    const chest = b.joint('chest', s3, line(1))
    const top = b.joints[chest].at
    const n1 = b.joint('neck-1', chest, v3(0, top.y + B * 0.45, top.z + 0.12))
    const skull = v3(0, top.y + 0.2 + 0.32 * shape.neck + R * 0.35 - old * 0.06, top.z + 0.2 + R * 0.3)
    const head = b.joint('head', n1, v3(0, skull.y - R * 0.4, skull.z - R * 0.45))
    const chain = [pelvis, s1, s2, s3, chest]
    const wide = [0.82, 0.98, 1.04, 1, 0.96]
    const at = b.joints.map((j) => j.at)
    for (let i = 0; i < 4; i++) {
        clay.cone(nth(at, chain[i]), nth(at, chain[i + 1]), B * wide[i], B * wide[i + 1], {
            bone: [chain[i], chain[i + 1]],
            k: 0.12,
        })
    }
    // Rolls: it is a long thing and it has more skin than it needs.
    for (let i = 0; i < 4; i++) {
        const middle = nth(at, chain[i])
            .clone()
            .lerp(nth(at, chain[i + 1]), 0.5)
        middle.y -= B * 0.16
        clay.ball(middle, B * paunch, B * 0.9 * paunch, L * 0.15, {
            bone: [chain[i], chain[i + 1]],
            region: 'belly',
            k: 0.05,
        })
    }
    clay.cone(at[chest], at[n1], B * 0.98, B * 0.86, { bone: [chest, n1], k: 0.12 })
    clay.cone(at[n1], v3(0, skull.y - R * 0.25, skull.z - R * 0.2), B * 0.84, R * 0.6, { bone: n1, k: 0.12 })
    const r = 0.082 * lean
    const rows = [
        { tag: 'hind', bone: pelvis, dz: 0.02 },
        { tag: 'mid', bone: s2, dz: 0 },
        { tag: 'fore', bone: chest, dz: -0.03 },
    ]
    for (const side of SIDES) {
        for (const [i, { tag, bone, dz }] of rows.entries()) {
            const z = at[bone].z + dz
            const x = B * 0.72 * side
            b.limb(
                {
                    name: `${tag}-${handed(side)}`,
                    kind: 'leg',
                    side,
                    front: i === 2,
                    phase: (i * 0.34 + (side > 0 ? 0 : 0.5)) % 1,
                    parent: bone,
                    style: 'paw',
                },
                v3(x * 0.95, y - B * 0.35, z),
                v3(x * 1.38, leg * 0.75 + 0.03, z + 0.03),
                v3(x * 1.4, 0.06, z + 0.01),
                [r * 1.35, r * 1.05, r * 0.9],
                { wide: r * 1.08, long: r * 1.2, high: r * 0.7, toes: 3, out: 0.4 },
            )
        }
    }
    return {
        ...NO_SKIRT,
        pelvis,
        spine: [s1, s2, s3],
        chest,
        neck: [n1],
        head,
        skull,
        skullM: R,
        rump: { at: v3(0, y + B * 0.1, back - B * 0.65), dir: v3(0, 0.25, -1) },
        backRay: over(at[chest].z - 0.02, back - B * 0.4, B),
        path: [...chain.map((j) => at[j]), at[n1], skull],
        torsoM: B,
    }
}

function gawp({ looks, life, b, root, paunch, lean, stubby }: Made): Frame {
    const { shape } = looks
    const { baby, girth } = life
    const { clay } = b
    const R = 0.55 * vary(shape.bulk, 0.22) * vary(shape.head, 0.14) * (1 + 0.1 * girth) * (1 + baby * 0.12)
    const leg = 0.12 * vary(shape.legs, 0.8) * stubby
    const L = R * 0.66 * vary(shape.length, 0.5) * (1 - baby * 0.3)
    const y = leg + R * 0.6
    const w = R * 0.7
    const pelvis = b.joint('pelvis', root, v3(0, y * 0.86, -L * 1.15))
    const spine = b.joint('spine-1', pelvis, v3(0, y * 0.95, -L * 0.75))
    const chest = b.joint('chest', spine, v3(0, y, -L * 0.35))
    const skull = v3(0, leg + R * 0.98, L * 0.28)
    const head = b.joint('head', chest, v3(0, skull.y - R * 0.12, skull.z - R * 0.42))
    const at = b.joints.map((j) => j.at)
    clay.ball(at[pelvis], w * 0.9, w * 0.84, w * 0.86, { bone: pelvis })
    clay.cone(at[pelvis], at[chest], w * 0.92, w * 1.05, { bone: [pelvis, chest], k: 0.2 })
    clay.ball(v3(0, y * 0.72, -L * 0.7), w * paunch, w * 0.72 * paunch, w * paunch, {
        bone: spine,
        region: 'belly',
        k: 0.16,
    })
    const arm = R * 0.21 * lean
    for (const side of SIDES) {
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
            v3(R * 0.88 * side, leg + R * 0.86, -L * 0.05),
            v3(R * 1.34 * side, leg + R * 0.42, -0.02),
            v3(R * 1.2 * side, 0.1, R * 0.36),
            [arm * 1.25, arm, arm * 0.95],
            { wide: arm * 1.22, long: arm * 1.25, high: arm * 0.75, toes: 3, out: 0.1 },
        )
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
            v3(w * 0.62 * side, y * 0.62, -L * 1.25),
            v3(w * 0.98 * side, y * 0.45, -L * 0.95),
            v3(w * 0.95 * side, 0.07, -L * 1.15),
            [arm * 1.15, arm * 0.85, arm * 0.7],
            { wide: arm * 0.85, long: arm * 1.25, high: arm * 0.55, toes: 3, out: 0.5 },
        )
    }
    return {
        ...NO_SKIRT,
        pelvis,
        spine: [spine],
        chest,
        neck: [],
        head,
        skull,
        skullM: R,
        rump: { at: v3(0, y * 0.95, -L * 1.15 - w * 0.72), dir: v3(0, 0.35, -1) },
        backRay: over(-L * 0.35, -L * 1.5, w),
        path: [at[pelvis], at[chest], skull],
        torsoM: w,
    }
}

function skulk({ looks, life, b, root, fat, paunch, lean, bigHead }: Made): Frame {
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

function lump({ looks, life, b, root, fat, paunch, lean, bigHead, stubby }: Made): Frame {
    const { shape } = looks
    const { baby, old } = life
    const { clay } = b
    const B = 0.41 * vary(shape.bulk, 0.4) * fat
    const leg = 0.17 * vary(shape.legs, 0.8) * stubby
    const tall = B * 1.62 * vary(shape.length, 0.4) * (1 - baby * 0.3)
    const R = 0.355 * bigHead
    const pelvis = b.joint('pelvis', root, v3(0, leg + B * 0.62, -0.02))
    const spine = b.joint('spine-1', pelvis, v3(0, leg + B * 0.62 + tall * 0.3, 0))
    const chest = b.joint('chest', spine, v3(0, leg + B * 0.62 + tall * 0.66, -0.03 + old * 0.03))
    const top = b.joints[chest].at
    const skull = v3(0, top.y + B * 0.3 + R * (0.5 + 0.3 * shape.neck) - old * 0.05, 0.08 + old * 0.08)
    const n1 = b.joint('neck-1', chest, v3(0, top.y + B * 0.3, old * 0.04))
    const head = b.joint('head', n1, v3(0, skull.y - R * 0.55, skull.z - R * 0.15))
    const at = b.joints.map((j) => j.at)
    clay.ball(at[pelvis], B * 0.95, B * 0.85, B * 0.9, { bone: pelvis })
    clay.cone(at[pelvis], at[spine], B * 0.9, B * 0.92, { bone: [pelvis, spine], k: 0.16 })
    clay.cone(at[spine], at[chest], B * 0.9, B * 0.7, { bone: [spine, chest], k: 0.16, stretch: [1.05, 1, 0.94] })
    clay.ball(v3(0, leg + B * (0.8 - 0.08 * old), B * 0.2), B * paunch, B * 0.92 * paunch, B * 0.92 * paunch, {
        bone: [pelvis, spine],
        region: 'belly',
        k: 0.14,
    })
    clay.cone(at[chest], v3(0, skull.y - R * 0.3, skull.z - R * 0.15), B * 0.66, R * 0.66, {
        bone: [chest, n1],
        k: 0.14,
    })
    const r = 0.098 * lean * vary(shape.bulk, 0.4)
    for (const side of SIDES) {
        b.limb(
            {
                name: `leg-${handed(side)}`,
                kind: 'leg',
                side,
                front: false,
                phase: side > 0 ? 0 : 0.5,
                parent: pelvis,
                style: 'pad',
            },
            v3(B * 0.5 * side, leg + B * 0.24, 0.02),
            v3(B * 0.62 * side, leg * 0.7 + 0.02, 0.07),
            v3(B * 0.64 * side, 0.08, 0.03),
            [r * 1.75, r * 1.35, r * 1.2],
            { wide: r * 1.45, long: r * 1.9, high: r * 0.95, toes: 3, out: 0.28 },
        )
        // Held a little away from the sides: two cells of the mesh or more, so that a hand never melts into a hip.
        const low = Math.max(leg + 0.16, 0.3, top.y - (0.44 + shape.legs * 0.12) * (1 - baby * 0.3))
        const flank = B * Math.max(1, paunch)
        b.limb(
            {
                name: `arm-${handed(side)}`,
                kind: 'arm',
                side,
                front: true,
                phase: side > 0 ? 0.5 : 0,
                parent: chest,
                style: 'hand',
            },
            v3(B * 0.72 * side, top.y + 0.02, 0),
            v3((flank + r + 0.1) * side, lerp(top.y, low, 0.5), -0.01),
            v3((flank + r * 1.15 + 0.17) * side, low, 0.1),
            [r * 1.25, r * 0.98, r * 0.95],
            { wide: r * 1.05, long: r * 1.35, high: r, toes: 3 },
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
        rump: { at: v3(0, leg + B * 0.45, -B * 0.85), dir: v3(0, 0.1, -1) },
        backRay: (t, across) => ({
            from: v3(across * B * 1.1, lerp(top.y + B * 0.5, leg + B * 0.7, t) + 0.5, -2),
            dir: v3(-across * 0.12, -0.27, 1),
        }),
        path: [at[pelvis], at[spine], at[chest], skull],
        torsoM: B,
    }
}

function drift({ looks, life, b, root, fat, paunch, lean }: Made): Frame {
    const { shape } = looks
    const { baby, old } = life
    const { clay } = b
    const R = 0.42 * vary(shape.head, 0.26) * (1 + baby * 0.24)
    const B = 0.34 * vary(shape.bulk, 0.4) * fat
    const fall = 0.5 * vary(shape.length, 0.6) * (1 - baby * 0.4)
    const y = 0.4 + shape.legs * 0.16 - baby * 0.1 + fall
    const pelvis = b.joint('pelvis', root, v3(0, y + 0.02, -0.03))
    const spine = b.joint('spine-1', pelvis, v3(0, y + 0.11, -0.03))
    const chest = b.joint('chest', spine, v3(0, y + 0.22 + 0.06 * shape.neck, -0.02))
    const skull = v3(0, y + 0.3 + 0.12 * shape.neck + R * 0.6 - old * 0.03, 0.02)
    const n1 = b.joint('neck-1', chest, v3(0, skull.y - R * 0.75, -0.01))
    const head = b.joint('head', n1, v3(0, skull.y - R * 0.5, skull.z - R * 0.1))
    const at = b.joints.map((j) => j.at)
    clay.ball(v3(0, y + 0.06, -0.02), B * 1.06, B * 0.62, B * 1.02, { bone: pelvis })
    clay.cone(at[pelvis], at[chest], B * 0.86, B * 0.72, { bone: [pelvis, chest], k: 0.1 })
    clay.ball(v3(0, y + 0.1, B * 0.2), B * 0.9 * paunch, B * 0.7 * paunch, B * 0.86 * paunch, {
        bone: [pelvis, spine],
        region: 'belly',
        k: 0.1,
    })
    clay.cone(at[chest], v3(0, skull.y - R * 0.3, skull.z), B * 0.7, R * 0.66, { bone: [chest, n1], k: 0.1 })
    const r = 0.066 * lean
    for (const side of SIDES) {
        b.limb(
            {
                name: `arm-${handed(side)}`,
                kind: 'arm',
                side,
                front: true,
                phase: side > 0 ? 0.5 : 0,
                parent: chest,
                style: 'hand',
            },
            v3(B * 0.72 * side, at[chest].y, 0.06),
            v3(B * 1.18 * side, at[chest].y - 0.1, 0.1),
            v3(B * 1.2 * side, at[chest].y - 0.13, 0.23),
            [r * 1.2, r, r * 0.95],
            { wide: r, long: r * 1.15, high: r, toes: 3 },
        )
    }
    const skirts: number[][] = []
    const count = 8
    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2
        const chain: number[] = []
        let parent = pelvis
        for (let j = 0; j < 3; j++) {
            const t = j / 3
            const wide = B * (0.86 + 0.5 * t)
            parent = b.joint(
                `skirt-${i}-${j}`,
                parent,
                v3(Math.sin(a) * wide, y + 0.04 - fall * t, Math.cos(a) * wide - 0.02 - 0.1 * t * t),
            )
            chain.push(parent)
        }
        skirts.push(chain)
    }
    return {
        pelvis,
        spine: [spine],
        chest,
        neck: [n1],
        head,
        skull,
        skullM: R,
        rump: { at: v3(0, y + 0.05, -B), dir: v3(0, -0.2, -1) },
        skirts,
        skirtRing: { center: v3(0, y + 0.04, -0.02), radius: B, fall },
        backRay: (t, across) => {
            // Over the top of the bell and down behind it.
            const a = lerp(0.35, 1.5, t)
            const from = v3(across * R * 1.3, skull.y + Math.cos(a) * 2, skull.z - Math.sin(a) * 2)
            return {
                from,
                dir: skull
                    .clone()
                    .sub(from)
                    .setX(-across * R * 0.9),
            }
        },
        path: [at[pelvis], at[chest], skull],
        torsoM: B,
    }
}

/** A person: long enough in the leg to climb a fence, and a head a little too big, like everybody in the valley. */
function folk({ looks, b, root, fat, paunch, lean, bigHead }: Made): Frame {
    const { shape } = looks
    const { clay } = b
    const B = 0.19 * vary(shape.bulk, 0.9) * fat
    const leg = 0.5 * vary(shape.legs, 0.5)
    const tall = 0.4 * vary(shape.length, 0.4)
    const R = 0.2 * bigHead
    const hips = leg + 0.05
    const top = hips + tall
    const pelvis = b.joint('pelvis', root, v3(0, hips, 0))
    const spine = b.joint('spine-1', pelvis, v3(0, hips + tall * 0.34, 0.005))
    const chest = b.joint('chest', spine, v3(0, hips + tall * 0.7, -0.005))
    const skull = v3(0, top + 0.05 + 0.08 * shape.neck + R * 0.92, 0.03)
    const n1 = b.joint('neck-1', chest, v3(0, top - 0.01, -0.005))
    const head = b.joint('head', n1, v3(0, skull.y - R * 0.75, 0.01))
    const at = b.joints.map((j) => j.at)
    clay.ball(v3(0, hips, 0), B * 1.02, 0.13, B * 0.86, { bone: pelvis })
    clay.cone(at[pelvis], at[spine], B * 0.86, B * 0.84, { bone: [pelvis, spine], k: 0.08, stretch: [1.08, 1, 0.92] })
    clay.cone(at[spine], at[chest], B * 0.84, B * 0.86, { bone: [spine, chest], k: 0.08, stretch: [1.1, 1, 0.88] })
    clay.ball(v3(0, hips + tall * 0.24, B * 0.22), B * 0.9 * paunch, tall * 0.36, B * 0.78 * paunch, {
        bone: [pelvis, spine],
        region: 'belly',
        k: 0.08,
    })
    clay.ball(v3(0, hips + tall * 0.7, B * 0.26), B * 0.86, B * 0.62, B * 0.72, { bone: chest, k: 0.07 })
    clay.cone(v3(-B * 0.78, top - 0.07, -0.005), v3(B * 0.78, top - 0.07, -0.005), 0.066, 0.066, {
        bone: chest,
        k: 0.07,
    })
    clay.cone(v3(0, top - 0.04, -0.005), v3(0, skull.y - R * 0.5, 0.01), 0.074, 0.066, { bone: [chest, n1], k: 0.035 })
    const r = 0.066 * lean * vary(shape.bulk, 0.5)
    for (const side of SIDES) {
        b.limb(
            {
                name: `leg-${handed(side)}`,
                kind: 'leg',
                side,
                front: false,
                phase: side > 0 ? 0 : 0.5,
                parent: pelvis,
                style: 'pad',
            },
            v3(B * 0.5 * side, hips - 0.03, 0),
            v3(B * 0.58 * side, leg * 0.52, 0.03),
            v3(B * 0.62 * side, 0.09, 0),
            [r * 1.5, r * 1.22, r * 1.12],
            { wide: r * 1.12, long: r * 1.85, high: r, toes: 0, out: 0.2 },
        )
        const arm = b.limb(
            {
                name: `arm-${handed(side)}`,
                kind: 'arm',
                side,
                front: true,
                phase: side > 0 ? 0.5 : 0,
                parent: chest,
                style: 'hand',
            },
            v3(B * 1.06 * side, top - 0.075, -0.005),
            v3((B * 1.06 + 0.135) * side, top - 0.25, -0.03),
            v3((B * 1.06 + 0.19) * side, top - 0.41, 0.06),
            [r * 1.02, r * 0.9, r * 0.8],
            { wide: r * 1.02, long: r * 1.2, high: r * 1.12, toes: 3 },
        )
        // A thumb, so that a hand can hold things and point at others.
        const palm = v3((B * 1.06 + 0.19) * side, top - 0.43, 0.075)
        clay.cone(palm, palm.clone().add(v3(-0.052 * side, -0.012, 0.05)), r * 0.42, r * 0.34, {
            bone: arm.foot,
            region: 'foot',
            k: 0.02,
        })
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
        rump: { at: v3(0, hips, -B), dir: v3(0, 0.1, -1) },
        backRay: (t, across) => ({ from: v3(across * B, lerp(top, hips, t), -2), dir: v3(0, 0, 1) }),
        path: [at[pelvis], at[spine], at[chest], skull],
        torsoM: B,
    }
}

const PLAN: Record<PlanId, (make: Made) => Frame> = { trundle, stilt, dawdle, gawp, skulk, drift, lump, folk }
