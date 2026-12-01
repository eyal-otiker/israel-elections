// The Bader-Ofer method (1973 on), and the Hagenbach-Bischoff method of 1949,
// which divides the mandates the same way but with a different quota.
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
export function baderOfer(counting) {
  const method = counting.method === 'hagenbach-bischoff' ? 'hagenbach-bischoff' : 'bader-ofer';
  const lists = makeLists(counting);
  const qualifyingVotes = sum(lists, 'votes');
  // 1949: all valid votes ÷ 121. Bader-Ofer: votes of the lists that passed the threshold ÷ 120.
  const votesPerMandate = method === 'hagenbach-bischoff'
    ? counting.validVotes / (TOTAL_MANDATES + 1)
    : qualifyingVotes / TOTAL_MANDATES;

  giveFullMandates(lists, votesPerMandate);                          // Level 1
  const units = buildUnits(lists, counting.agreements || []);
  const fullMandates = sum(units, 'mandates');
  const surplusRounds = giveSurplusMandates(units, fullMandates);     // Level 2
  const { mandatesByList, pairSplits } = splitUnitMandates(units);       // Level 3

  return { method, lists, qualifyingVotes, votesPerMandate, units, fullMandates, surplusRounds, pairSplits, mandatesByList };
}

/**
 * Level 2: each remaining mandate goes to the unit with the highest votes ÷ (mandates + 1).
 * @param {Unit[]} units
 * @param {number} fullMandates
 * @returns {SurplusRound[]}
 */
function giveSurplusMandates(units, fullMandates) {
  /** @type {SurplusRound[]} */
  const rounds = [];
  for (let mandate = fullMandates + 1; mandate <= TOTAL_MANDATES; mandate++) {
    const { unit, bid } = highestBid(units);
    unit.mandates++;
    rounds.push({ mandate, name: unit.name, bid });
  }
  return rounds;
}

/**
 * The unit that gets the next mandate. On a tie, the first unit wins.
 * A unit with no candidates left is skipped.
 * @param {Unit[]} units
 * @returns {{ unit: Unit, bid: number }}
 */
function highestBid(units) {
  let best = { unit: units[0], bid: -Infinity };
  units.filter(unit => !isFull(unit)).forEach(unit => {
    const bid = unit.votes / (unit.mandates + 1);
    if (bid > best.bid) best = { unit, bid };
  });
  return best;
}

/**
 * Level 3: a single list keeps its unit's mandates; a pair splits them between its two lists.
 * @param {Unit[]} units
 * @returns {{ mandatesByList: Record<string, number>, pairSplits: PairSplit[] }}
 */
function splitUnitMandates(units) {
  /** @type {Record<string, number>} */
  const mandatesByList = {};
  /** @type {PairSplit[]} */
  const pairSplits = [];
  units.forEach(unit => {
    if (unit.members.length === 1) {
      mandatesByList[unit.members[0].name] = unit.mandates;
      return;
    }
    const pairSplit = splitPair(unit);
    unit.members.forEach((member, i) => { mandatesByList[member.name] = pairSplit.split[i]; });
    pairSplits.push(pairSplit);
  });
  return { mandatesByList, pairSplits };
}

/**
 * Each list in the pair gets its full share of the pair's mandates.
 * If one mandate is left over, it goes to the list with the higher votes ÷ (mandates + 1).
 * @param {Unit} unit   A unit with two members
 * @returns {PairSplit}
 */
function splitPair(unit) {
  const [a, b] = unit.members;
  const perMandate = unit.votes / unit.mandates;
  /** @type {[number, number]} */
  const split = [Math.floor(a.votes / perMandate), Math.floor(b.votes / perMandate)];
  const leftover = unit.mandates - split[0] - split[1];
  if (leftover > 0) {
    const aBid = a.votes / (split[0] + 1);
    const bBid = b.votes / (split[1] + 1);
    split[aBid >= bBid ? 0 : 1]++;
  }
  return { unit, perMandate, split };
}
