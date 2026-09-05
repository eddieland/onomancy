/**
 * Schema for `data/tournaments.json`: the fixed calendar of ranked meets.
 *
 * An opponent is a stat block and nothing else. It does not train, age, or
 * remember; two runs that meet it meet the same creature.
 */
import { z } from 'zod';
import { rankSchema } from './rank.ts';
import { statBlockSchema } from './stats.ts';

/**
 * A full six-stat block whose `pace` is positive: a side with pace 0 never
 * acts, and a bracket of statues is not a tournament.
 */
export const opponentStatsSchema = statBlockSchema.extend({
  pace: z.int().positive(),
});

export const opponentSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  stats: opponentStatsSchema,
});

export type Opponent = z.infer<typeof opponentSchema>;

export const tournamentSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  /** The rank a creature must have reached to enter, and to be promoted by. */
  rank: rankSchema,
  /** Which month of the year this meet falls on, `[0, calendar.monthsPerYear)`. */
  monthOfYear: z.int().nonnegative(),
  entryFee: z.int().nonnegative(),
  /** Paid only for winning every round. Capped at `money.boundPerMonth`. */
  prize: z.int().nonnegative(),
  /** Fought in this order, one round each, until the challenger loses. */
  opponents: z.array(opponentSchema).min(1),
});

export type Tournament = z.infer<typeof tournamentSchema>;

export const tournamentsFileSchema = z.strictObject({
  version: z.int().positive(),
  tournaments: z.array(tournamentSchema).min(1),
});
