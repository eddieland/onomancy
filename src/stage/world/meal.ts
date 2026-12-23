import type { MeshLambertMaterial, Material } from 'three'
import { Group, Mesh, Vector3 } from 'three'

import type { WorldUniforms } from './materials.ts'
import { propMaterial } from './materials.ts'
import type { MoldResult, P3 } from './mold.ts'
import { Mold, ink, toGeometry } from './mold.ts'
import { BOWL, heightAt } from './terrain.ts'

export interface Meal {
    group: Group
    /** The middle of the food, for whoever looks at it or eats from it. */
    at: Vector3
    set: (color: string | null) => void
    update: (dtS: number) => void
    dispose: () => void
}

/** Nothing stands over it, so light comes from everywhere but below. */
function openAir(result: MoldResult): MoldResult {
    const { position, light } = result
    for (let i = 0; i < light.length / 2; i++) {
        light[i * 2] = Math.min(1, 0.5 + position[i * 3 + 1] * 2.2)
    }
    return result
}

/** Where the bowl was dropped, as a turn about the middle. */
const CHIP = 0.6

/** How far round the rim from the chip. */
const round = (a: number): number => Math.abs(((a - CHIP + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
const on = (a: number, y: number, r: number): P3 => [Math.sin(a) * r, y, Math.cos(a) * r]

function buildBowl(mold: Mold): void {
    mold.bend(
        (p) => {
            // A bite out of the rim, and a rim that was never level.
            if (p.y > 0.2) {
                p.y -= Math.max(0, 1 - round(Math.atan2(p.x, p.z)) / 0.36) * 0.1
                p.y += 0.012 * Math.sin(Math.atan2(p.x, p.z) * 3)
            }
        },
        () => {
            mold.pot(
                [
                    [0.17, 0],
                    [0.2, 0.025],
                    [0.175, 0.055],
                    [0.265, 0.11],
                    [0.315, 0.165],
                    [0.335, 0.205],
                    [0.355, 0.265],
                    [0.365, 0.305],
                    [0.35, 0.325],
                    [0.325, 0.305],
                    [0.28, 0.19],
                    [0, 0.13],
                ],
                26,
                (u, v) => {
                    const row = Math.round(v * 11)
                    const a = Math.PI / 2 - u * Math.PI * 2
                    if (row >= 7 && row <= 9 && round(a) < 0.2) {
                        return ink('#b5673f')
                    }
                    const isDot = Math.round(u * 26) % 2 === 0
                    return ink(
                        row < 3 ? '#b5673f' : row === 5 || row === 6 ? (isDot ? '#2f8783' : '#f0b540') : '#f2e4c8',
                    )
                },
                { wobble: 0.035, dip: { stuff: 'stone' } },
            )
        },
    )
    // Two ears to carry it by.
    for (const side of [-1, 1]) {
        mold.tube(
            [
                [side * 0.33, 0.2, 0.06],
                [side * 0.45, 0.235, 0.05],
                [side * 0.45, 0.25, -0.05],
                [side * 0.34, 0.225, -0.06],
            ],
            (t) => 0.03 - 0.008 * Math.sin(t * 3.14),
            '#2f8783',
            { sides: 6, steps: 7, knob: 0.12, dip: { stuff: 'plain' } },
        )
    }
    // Where it broke through and was stapled.
    mold.small(() => {
        mold.tube(
            [
                on(CHIP - 0.02, 0.235, 0.35),
                on(CHIP - 0.13, 0.19, 0.338),
                on(CHIP - 0.05, 0.14, 0.302),
                on(CHIP - 0.2, 0.09, 0.245),
            ],
            () => 0.007,
            '#5a3a34',
            { sides: 4, steps: 8, knob: 0.3, dip: { stuff: 'plain' } },
        )
        for (const [y, r, a] of [
            [0.2, 0.345, CHIP - 0.11],
            [0.15, 0.314, CHIP - 0.07],
        ]) {
            mold.tube([on(a - 0.13, y, r), on(a, y + 0.004, r + 0.018), on(a + 0.13, y, r)], () => 0.0095, '#c79a3a', {
                sides: 5,
                steps: 4,
                knob: 0.1,
                dip: { stuff: 'plain' },
            })
        }
        // A sprig on top, whatever is under it.
        for (let i = 0; i < 3; i++) {
            const a = 2.2 + i * 0.75
            mold.sheet(
                2,
                3,
                (u, v, p) => {
                    const w = (u - 0.5) * 0.075 * Math.sin(Math.PI * (0.1 + 0.88 * v))
                    p.set(
                        Math.sin(a) * v * 0.15 + Math.cos(a) * w,
                        0.415 + 0.05 * Math.sin(v * 2.6) + Math.abs(u - 0.5) * 0.02,
                        Math.cos(a) * v * 0.15 - Math.sin(a) * w,
                    )
                },
                i === 1 ? '#8fbf4a' : '#5f9a3e',
                { stuff: 'plain' },
            )
        }
    })
}

/** The heap, in greys: the material gives it the color of what is served. */
function buildFood(mold: Mold): void {
    const { rng } = mold
    mold.sheet(
        16,
        5,
        (u, v, p) => {
            const a = -(u === 1 ? 0 : u) * Math.PI * 2
            const r = 0.315 * (1 - v) * (1 + 0.05 * Math.sin(a * 5))
            p.set(
                Math.cos(a) * r,
                0.255 + 0.115 * Math.sin(v * 1.57) + 0.012 * Math.sin(a * 4 + v * 7),
                Math.sin(a) * r,
            )
        },
        '#c4c4c4',
        { stuff: 'moss' },
    )
    for (let i = 0; i < 19; i++) {
        const t = i / 18
        const a = i * 2.4
        const r = 0.265 * Math.sqrt(1 - t) * rng.range(0.85, 1.05)
        const s = rng.range(0.05, 0.08)
        mold.rock(
            Math.cos(a) * r,
            0.3 + 0.115 * t + rng.range(0, 0.015),
            Math.sin(a) * r,
            s * rng.range(0.9, 1.3),
            s * rng.range(0.7, 0.95),
            s,
            rng.pick(['#ffffff', '#e2e2e2', '#a8a8a8', '#d0c8c0']),
            { square: rng.range(0, 0.35), turn: rng.next() * 6, whole: true, dip: { stuff: 'moss' } },
        )
    }
}

/** Supper, on the grass. */
export function createMeal(world: WorldUniforms, props: Material, steam: (on: boolean) => void): Meal {
    const group = new Group()
    group.name = 'meal'
    group.visible = false
    const ground = heightAt(BOWL.x, BOWL.z)
    group.position.set(BOWL.x, ground - 0.015, BOWL.z)
    group.rotation.set(0.03, 0.2, -0.035)
    const bowlMold = new Mold('bowl')
    buildBowl(bowlMold)
    const foodMold = new Mold('food')
    buildFood(foodMold)
    const foodLook: MeshLambertMaterial = propMaterial(world)
    const bowl = new Mesh(toGeometry(openAir(bowlMold.finish())), props)
    bowl.name = 'meal-bowl'
    const food = new Mesh(toGeometry(openAir(foodMold.finish())), foodLook)
    food.name = 'meal-food'
    for (const mesh of [bowl, food]) {
        mesh.castShadow = true
        mesh.receiveShadow = true
        group.add(mesh)
    }
    let ageS = Infinity
    return {
        group,
        at: new Vector3(BOWL.x, ground + 0.36, BOWL.z),
        set(color) {
            if (color !== null) {
                foodLook.color.set(color)
                if (!group.visible) {
                    ageS = 0
                }
            }
            group.visible = color !== null
            steam(color !== null)
        },
        update(dtS) {
            if (ageS < 1) {
                // It is put down with a thump.
                ageS += dtS
                const wide = 1 + 0.16 * Math.exp(-5 * ageS) * Math.cos(ageS * 19)
                group.scale.set(wide, 2 - wide, wide)
            } else {
                group.scale.setScalar(1)
            }
        },
        dispose() {
            bowl.geometry.dispose()
            food.geometry.dispose()
            foodLook.dispose()
        },
    }
}
