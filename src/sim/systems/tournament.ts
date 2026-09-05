/**
 * Tournament brackets, entry requirements, payouts, and rank progression.
 *
 * A meet is a fee, an ordered bracket, and a prize. The creature fights the
 * opponents in content order and stops at the first loss, so a bracket is a
 * ladder inside a ladder: rounds won is how close it got.
 *
 * Two rules keep the invariants honest. The creature's stat block is
 * snapshotted before the first round, so the fatigue it earns in the ring
 * cannot weaken it mid-bracket -- a battle is a pure function of the block it
 * started from. And a tournament writes money, rank, and two meters. It never
 * writes stats, fullness, weight, lifespan, or the month.
 */
import type { Content, Tournament } from '@content/schema/index.ts';
import { nextRank } from '@content/schema/index.ts';
import { clamp } from '../math.ts';
import type { RngState } from '../rng.ts';
import type { State } from '../state.ts';
import type { Combatant } from './battle.ts';
import { resolveBattle } from './battle.ts';

interface Bracket {
  readonly roundsWon: number;
  readonly won: boolean;
  readonly rng: RngState;
}

/**
 * The bracket, round by round, threading the RNG through each battle. The
 * challenger is the same block in every round; only the RNG moves.
 */
function fightBracket(
  challenger: Combatant,
  tournament: Tournament,
  content: Content,
  rng: RngState,
): Bracket {
  let state = rng;
  let roundsWon = 0;

  for (const opponent of tournament.opponents) {
    const outcome = resolveBattle(challenger, { stats: opponent.stats, fatigue: 0 }, content.tuning, state);
    state = outcome.rng;
    if (outcome.winner === 'opponent') return { roundsWon, won: false, rng: state };
    roundsWon += 1;
  }

  return { roundsWon, won: true, rng: state };
}

/**
 * One month spent competing. The caller has already established that the
 * entry is applicable, so this never rejects: it charges the fee, fights,
 * pays out, and promotes.
 */
export function runTournament(state: State, tournament: Tournament, content: Content): State {
  const { tuning } = content;
  const { creature } = state;

  const challenger: Combatant = { stats: creature.stats, fatigue: creature.fatigue };
  const bracket = fightBracket(challenger, tournament, content, state.rng);

  // Every battle fought costs the same, win or lose, so a deep run is a
  // tiring one. Meters only: lifespan is the aging system's alone.
  const battles = bracket.won ? bracket.roundsWon : bracket.roundsWon + 1;
  const fatigue = clamp(creature.fatigue + battles * tuning.battle.cost.fatigue, 0, tuning.fatigue.cap);
  const stress = clamp(creature.stress + battles * tuning.battle.cost.stress, 0, tuning.stress.cap);

  // Promotion needs a win at your own rank. Winning below it pays only, and
  // rank A has nothing above it to be promoted to.
  const promoted = bracket.won && tournament.rank === creature.rank;
  const prize = bracket.won ? tournament.prize : 0;

  return {
    ...state,
    rng: bracket.rng,
    money: state.money - tournament.entryFee + prize,
    creature: {
      ...creature,
      fatigue,
      stress,
      rank: promoted ? nextRank(creature.rank) : creature.rank,
    },
    ledger: {
      ...state.ledger,
      regimen: 'compete',
      tournament: { id: tournament.id, roundsWon: bracket.roundsWon, won: bracket.won },
    },
  };
}
