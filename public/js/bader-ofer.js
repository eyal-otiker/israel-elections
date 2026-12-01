// The Bader-Ofer method (1973 on), and the Hagenbach-Bischoff method of 1949,
// which divides the seats the same way but with a different quota.
import { TOTAL_SEATS, sum } from './format.js';
import { makeLists, giveFullMandates, buildUnits, isFull } from './units.js';

/** @typedef {import('./types.js').Counting} Counting */
/** @typedef {import('./types.js').Unit} Unit */
/** @typedef {import('./types.js').SurplusRound} SurplusRound */
/** @typedef {import('./types.js').PairSplit} PairSplit */
/** @typedef {import('./types.js').SeatCalculation} SeatCalculation */

/**
 * Repeats the official seat allocation from the vote counts.
 * Returns every intermediate step so the page can show it.
 * @param {Counting} counting
 * @returns {SeatCalculation}
 */
export function baderOfer(counting) {
  const method = counting.method === 'hagenbach-bischoff' ? 'hagenbach-bischoff' : 'bader-ofer';
  const lists = makeLists(counting);
  const qualifyingVotes = sum(lists, 'votes');
  // 1949: all valid votes ÷ 121. Bader-Ofer: votes of the lists that passed the threshold ÷ 120.
  const votesPerSeat = method === 'hagenbach-bischoff'
    ? counting.validVotes / (TOTAL_SEATS + 1)
    : qualifyingVotes / TOTAL_SEATS;

  giveFullMandates(lists, votesPerSeat);                          // Level 1
  const units = buildUnits(lists, counting.agreements || []);
  const fullMandates = sum(units, 'seats');
  const surplusRounds = giveSurplusSeats(units, fullMandates);     // Level 2
  const { seatsByList, pairSplits } = splitUnitSeats(units);       // Level 3

  return { method, lists, qualifyingVotes, votesPerSeat, units, fullMandates, surplusRounds, pairSplits, seatsByList };
}

/**
 * Level 2: each remaining seat goes to the unit with the highest votes ÷ (seats + 1).
 * @param {Unit[]} units
 * @param {number} fullMandates
 * @returns {SurplusRound[]}
 */
function giveSurplusSeats(units, fullMandates) {
  /** @type {SurplusRound[]} */
  const rounds = [];
  for (let seat = fullMandates + 1; seat <= TOTAL_SEATS; seat++) {
    const { unit, bid } = highestBid(units);
    unit.seats++;
    rounds.push({ seat, name: unit.name, bid });
  }
  return rounds;
}

/**
 * The unit that gets the next seat. On a tie, the first unit wins.
 * A unit with no candidates left is skipped.
 * @param {Unit[]} units
 * @returns {{ unit: Unit, bid: number }}
 */
function highestBid(units) {
  let best = { unit: units[0], bid: -Infinity };
  units.filter(unit => !isFull(unit)).forEach(unit => {
    const bid = unit.votes / (unit.seats + 1);
    if (bid > best.bid) best = { unit, bid };
  });
  return best;
}

/**
 * Level 3: a single list keeps its unit's seats; a pair splits them between its two lists.
 * @param {Unit[]} units
 * @returns {{ seatsByList: Record<string, number>, pairSplits: PairSplit[] }}
 */
function splitUnitSeats(units) {
  /** @type {Record<string, number>} */
  const seatsByList = {};
  /** @type {PairSplit[]} */
  const pairSplits = [];
  units.forEach(unit => {
    if (unit.members.length === 1) {
      seatsByList[unit.members[0].name] = unit.seats;
      return;
    }
    const pairSplit = splitPair(unit);
    unit.members.forEach((member, i) => { seatsByList[member.name] = pairSplit.split[i]; });
    pairSplits.push(pairSplit);
  });
  return { seatsByList, pairSplits };
}

/**
 * Each list in the pair gets its full share of the pair's seats.
 * If one seat is left over, it goes to the list with the higher votes ÷ (seats + 1).
 * @param {Unit} unit   A unit with two members
 * @returns {PairSplit}
 */
function splitPair(unit) {
  const [a, b] = unit.members;
  const perSeat = unit.votes / unit.seats;
  /** @type {[number, number]} */
  const split = [Math.floor(a.votes / perSeat), Math.floor(b.votes / perSeat)];
  const leftover = unit.seats - split[0] - split[1];
  if (leftover > 0) {
    const aBid = a.votes / (split[0] + 1);
    const bBid = b.votes / (split[1] + 1);
    split[aBid >= bBid ? 0 : 1]++;
  }
  return { unit, perSeat, split };
}
