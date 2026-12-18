/**
 * Stress and fatigue: accumulation from training, recovery from rest, and the
 * passive drift of every meter across a month. Owns fullness and weight too,
 * so every meter is clamped in one place.
 *
 * This module never touches stats or lifespan.
 */
import type { Drill, Food, Intensity, Tuning } from '@content/schema/index.ts'

import { clamp, idiv } from '../math.ts'
import type { Creature } from '../state.ts'

/** The fatigue and stress a drill costs at this intensity. */
export function applyTrainingCost(creature: Creature, drill: Drill, intensity: Intensity, tuning: Tuning): Creature {
    const scaled = tuning.intensity[intensity]
    return {
        ...creature,
        fatigue: clamp(creature.fatigue + idiv(drill.fatigue * scaled.fatigue, tuning.scale), 0, tuning.fatigue.cap),
        stress: clamp(creature.stress + idiv(drill.stress * scaled.stress, tuning.scale), 0, tuning.stress.cap),
    }
}

/** A month spent recovering. Stats, fullness, weight, and lifespan are untouched. */
export function applyRest(creature: Creature, tuning: Tuning): Creature {
    return {
        ...creature,
        fatigue: clamp(creature.fatigue - tuning.fatigue.restRecovery, 0, tuning.fatigue.cap),
        stress: clamp(creature.stress - tuning.stress.restRecovery, 0, tuning.stress.cap),
    }
}

/** One meal. Stats, fatigue, and lifespan are untouched. */
export function applyFeed(creature: Creature, food: Food, tuning: Tuning): Creature {
    return {
        ...creature,
        fullness: clamp(creature.fullness + food.fullness, 0, tuning.fullness.cap),
        weight: clamp(creature.weight + food.weight, 0, tuning.weight.cap),
        stress: clamp(creature.stress + food.stress, 0, tuning.stress.cap),
    }
}

/**
 * The part of a month that happens whether or not anyone was paying
 * attention: food burns off and the creature unwinds a little.
 */
export function applyPassiveStep(creature: Creature, tuning: Tuning): Creature {
    return {
        ...creature,
        fullness: clamp(creature.fullness - tuning.fullness.decayPerMonth, 0, tuning.fullness.cap),
        weight: clamp(creature.weight - tuning.weight.burnPerMonth, 0, tuning.weight.cap),
        fatigue: clamp(creature.fatigue - tuning.fatigue.passiveRecovery, 0, tuning.fatigue.cap),
        stress: clamp(creature.stress - tuning.stress.passiveRecovery, 0, tuning.stress.cap),
    }
}
