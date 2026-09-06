/**
 * Loads every file in ./data, parses it against ./schema, and returns typed
 * content or throws. This is the one place content meets code.
 *
 * Schemas are strict objects, so an unknown key is an error. Anything zod
 * cannot express -- cross-references between files -- is checked here.
 */
import breedsData from './data/breeds.json';
import trainingData from './data/training.json';
import foodsData from './data/foods.json';
import tournamentsData from './data/tournaments.json';
import tuningData from './data/tuning.json';

import { breedsFileSchema } from './schema/breed.ts';
import { trainingFileSchema } from './schema/training.ts';
import { foodsFileSchema } from './schema/food.ts';
import { tournamentsFileSchema } from './schema/tournament.ts';
import { tuningSchema } from './schema/tuning.ts';
import { RANK_IDS } from './schema/rank.ts';
import { STAT_IDS } from './schema/stats.ts';
import type { Content } from './schema/index.ts';

class ContentError extends Error {
  constructor(message: string) {
    super(`content: ${message}`);
    this.name = 'ContentError';
  }
}

function duplicates(ids: readonly string[]): readonly string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) dupes.add(id);
    seen.add(id);
  }
  return [...dupes];
}

/**
 * The calendar and the ladder, checked against `tuning`. A rank with no
 * tournament is a rank nothing can be promoted to, and a prize above
 * `money.boundPerMonth` breaks invariant 4 by construction, so both are
 * content errors rather than balance findings.
 */
function crossCheckLadder(content: Content): void {
  const { tuning } = content;
  /**
   * Meets of the same rank share a roster, so an opponent id may appear in
   * several tournaments -- but it must name the same creature every time,
   * and never twice in one bracket.
   */
  const roster = new Map<string, string>();

  for (const tournament of content.tournaments) {
    const dupes = duplicates(tournament.opponents.map((o) => o.id));
    if (dupes.length > 0) {
      throw new ContentError(`tournament '${tournament.id}' lists opponent ${dupes.join(', ')} twice`);
    }
    for (const opponent of tournament.opponents) {
      const shape = JSON.stringify([opponent.name, opponent.stats]);
      const known = roster.get(opponent.id);
      if (known !== undefined && known !== shape) {
        throw new ContentError(`opponent id '${opponent.id}' names two different creatures`);
      }
      roster.set(opponent.id, shape);
    }
  }

  for (const tournament of content.tournaments) {
    if (tournament.monthOfYear >= tuning.calendar.monthsPerYear) {
      throw new ContentError(
        `tournament '${tournament.id}' falls on month ${String(tournament.monthOfYear)} of a ${String(tuning.calendar.monthsPerYear)}-month year`,
      );
    }
    if (tournament.prize > tuning.money.boundPerMonth) {
      throw new ContentError(`tournament '${tournament.id}' pays more than money.boundPerMonth`);
    }
    for (const opponent of tournament.opponents) {
      if (opponent.stats.pace <= 0) {
        throw new ContentError(`opponent '${opponent.id}' has no pace and would never act`);
      }
    }
  }

  for (const rank of RANK_IDS) {
    if (!content.tournaments.some((tournament) => tournament.rank === rank)) {
      throw new ContentError(`rank '${rank}' has no tournament and is unreachable`);
    }
  }
}

/**
 * Checks that hold across files, or that zod would only express awkwardly.
 * Shape and range checks belong in the schemas, not here. Exported so tests
 * can feed it content that must not be committed.
 */
export function crossCheck(content: Content): void {
  const collections = [
    ['breed', content.breeds.map((b) => b.id)],
    ['drill', content.drills.map((d) => d.id)],
    ['food', content.foods.map((f) => f.id)],
    ['tournament', content.tournaments.map((t) => t.id)],
  ] as const;

  for (const [kind, ids] of collections) {
    const dupes = duplicates(ids);
    if (dupes.length > 0) throw new ContentError(`duplicate ${kind} id: ${dupes.join(', ')}`);
  }

  for (const drill of content.drills) {
    const total = STAT_IDS.reduce((sum, stat) => sum + drill.gains[stat], 0);
    if (total === 0) throw new ContentError(`drill '${drill.id}' raises no stat`);
  }

  crossCheckLadder(content);

  const { tuning } = content;
  if (tuning.fullness.initial > tuning.fullness.cap) {
    throw new ContentError('fullness.initial exceeds fullness.cap');
  }
  if (tuning.fatigue.trainingPenaltyThreshold > tuning.fatigue.cap) {
    throw new ContentError('fatigue.trainingPenaltyThreshold is unreachable above fatigue.cap');
  }
  if (tuning.fatigue.trainingPenaltyMultiplier > tuning.scale) {
    throw new ContentError('fatigue.trainingPenaltyMultiplier must be a penalty, not a bonus');
  }
  if (tuning.training.jitter >= tuning.scale) {
    throw new ContentError('training.jitter must be smaller than scale');
  }
  // Invariant 7, by construction. An offspring that keeps its whole parent's
  // surplus compounds without limit; a roster that doubles training does the
  // same more slowly. Both are content errors, not balance findings.
  if (tuning.combine.inheritance >= tuning.scale) {
    throw new ContentError('combine.inheritance must be smaller than scale, or the ratchet compounds');
  }
  if (tuning.coach.totalCap > tuning.scale) {
    throw new ContentError('coach.totalCap must not exceed scale');
  }
  if (tuning.coach.perStatCap > tuning.coach.totalCap) {
    throw new ContentError('coach.perStatCap exceeds coach.totalCap and is unreachable');
  }
  for (const breed of content.breeds) {
    if (breed.baseWeight > tuning.weight.cap) {
      throw new ContentError(`breed '${breed.id}' starts above weight.cap`);
    }
    for (const stat of STAT_IDS) {
      if (breed.baseStats[stat] > tuning.stats.cap) {
        throw new ContentError(`breed '${breed.id}' starts above stats.cap on ${stat}`);
      }
    }
  }

  crossCheckShrine(content);
}

/**
 * Every reading the shrine can produce is a valid creature, checked here
 * rather than clamped there. The bands are symmetric, so the worst reading on
 * an axis is the breed's value minus the spread (or plus it, for the cap), and
 * checking those four corners for every breed and stat covers every keyword
 * that will ever be hashed -- including the ones nobody samples.
 *
 * A band wide enough to zero an affinity or kill a newborn is a content error
 * in the same way a prize above `money.boundPerMonth` is: it is not a balance
 * finding to be read off a snapshot, it is a file that cannot be loaded.
 */
function crossCheckShrine(content: Content): void {
  const { tuning } = content;
  const { base, affinity, lifespan } = tuning.shrine;

  for (const breed of content.breeds) {
    for (const stat of STAT_IDS) {
      if (breed.baseStats[stat] - base.spread < 0) {
        throw new ContentError(`shrine.base.spread can read breed '${breed.id}' below 0 on ${stat}`);
      }
      if (breed.baseStats[stat] + base.spread > tuning.stats.cap) {
        throw new ContentError(`shrine.base.spread can read breed '${breed.id}' above stats.cap on ${stat}`);
      }
      if (breed.affinity[stat] - affinity.spread < 1) {
        throw new ContentError(`shrine.affinity.spread can zero breed '${breed.id}' affinity on ${stat}`);
      }
    }
    if (breed.lifespanMonths - lifespan.spread < 1) {
      throw new ContentError(`shrine.lifespan.spread can read breed '${breed.id}' dead on arrival`);
    }
  }
}

/** Parses the committed content. Throws on anything it cannot vouch for. */
export function loadContent(): Content {
  const content: Content = {
    breeds: breedsFileSchema.parse(breedsData).breeds,
    drills: trainingFileSchema.parse(trainingData).drills,
    foods: foodsFileSchema.parse(foodsData).foods,
    tournaments: tournamentsFileSchema.parse(tournamentsData).tournaments,
    tuning: tuningSchema.parse(tuningData),
  };
  crossCheck(content);
  return content;
}
