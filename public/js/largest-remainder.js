// The largest-remainder method used from 1951 to 1969.
// Full mandates as in Bader-Ofer; the remaining mandates go to the largest leftover votes.
// A surplus agreement pair adds its two leftovers together and competes as one.
import { TOTAL_MANDATES, sum } from './format.js';
import { makeLists, giveFullMandates, buildUnits, isFull } from './units.js';

/** @typedef {import('./types.js').Counting} Counting */
/** @typedef {import('./types.js').Unit} Unit */
/** @typedef {import('./types.js').SurplusRound} SurplusRound */
/** @typedef {import('./types.js').PairSplit} PairSplit */
/** @typedef {import('./types.js').MandateCalculation} MandateCalculation */

/**
 * Repeats the official mandate allocation from the vote counts.
 * Returns every intermediate step so the page can show it.
 * @param {Counting} counting
 * @returns {MandateCalculation}
 */
export function largestRemainder(counting) {
  const lists = makeLists(counting);
  const qualifyingVotes = sum(lists, 'votes');
  const votesPerMandate = qualifyingVotes / TOTAL_MANDATES;

  giveFullMandates(lists, votesPerMandate);                                     // Level 1
  const units = buildUnits(lists, counting.agreements || []);
  const fullMandates = sum(units, 'mandates');
  const { surplusRounds, wonByPair } = giveLeftoverMandates(units, fullMandates, votesPerMandate); // Level 2
  const { mandatesByList, pairSplits } = splitUnitMandates(units, wonByPair);                     // Level 3

  return {
    method: 'largest-remainder', lists, qualifyingVotes, votesPerMandate, units, fullMandates,
    surplusRounds, pairSplits, mandatesByList,
  };
}

/**
 * Level 2: each remaining mandate goes to the unit with the largest leftover votes.
 * A unit wins at most one mandate this way, unless a pair's added leftovers reach a
 * whole "votes per mandate": then that part is a mandate of its own, and the rest still competes.
 * @param {Unit[]} units
 * @param {number} fullMandates
 * @param {number} votesPerMandate
 * @returns {{ surplusRounds: SurplusRound[], wonByPair: Map<Unit, number> }}
 */
function giveLeftoverMandates(units, fullMandates, votesPerMandate) {
  const leftover = new Map(units.map(unit => [unit, sum(unit.members, 'leftover')]));
  /** @type {Set<Unit>} */
  const done = new Set();
  /** @type {Map<Unit, number>} */
  const wonByPair = new Map();
  /** @type {SurplusRound[]} */
  const surplusRounds = [];

  for (let mandate = fullMandates + 1; mandate <= TOTAL_MANDATES; mandate++) {
    const candidates = units.filter(unit => !isFull(unit) &&
      (!done.has(unit) || (leftover.get(unit) ?? 0) >= votesPerMandate));
    const unit = candidates.reduce((best, u) => ((leftover.get(u) ?? 0) > (leftover.get(best) ?? 0) ? u : best));
    const bid = leftover.get(unit) ?? 0;
    if (bid < votesPerMandate) done.add(unit);
    leftover.set(unit, bid - votesPerMandate);
    unit.mandates++;
    wonByPair.set(unit, (wonByPair.get(unit) ?? 0) + 1);
    surplusRounds.push({ mandate, name: unit.name, bid });
  }
  return { surplusRounds, wonByPair };
}

/**
 * Level 3: a single list keeps its unit's mandates. In a pair, each list keeps its own
 * full mandates, and the mandates the pair won with its leftovers go first to the list
 * with the larger leftover, then to the other.
 * @param {Unit[]} units
 * @param {Map<Unit, number>} wonByPair   Level 2 mandates won by each unit
 * @returns {{ mandatesByList: Record<string, number>, pairSplits: PairSplit[] }}
 */
function splitUnitMandates(units, wonByPair) {
  /** @type {Record<string, number>} */
  const mandatesByList = {};
  /** @type {PairSplit[]} */
  const pairSplits = [];
  units.forEach(unit => {
    if (unit.members.length === 1) {
      mandatesByList[unit.members[0].name] = unit.mandates;
      return;
    }
    const [a, b] = unit.members;
    /** @type {[number, number]} */
    const split = [a.fullMandates, b.fullMandates];
    const first = a.leftover >= b.leftover ? 0 : 1;
    for (let i = 0; i < (wonByPair.get(unit) ?? 0); i++) split[i % 2 === 0 ? first : 1 - first]++;
    mandatesByList[a.name] = split[0];
    mandatesByList[b.name] = split[1];
    pairSplits.push({ unit, split, perMandate: 0 });
  });
  return { mandatesByList, pairSplits };
}
