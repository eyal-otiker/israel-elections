// The largest-remainder method used from 1951 to 1969.
// Full mandates as in Bader-Ofer; the remaining seats go to the largest leftover votes.
// A surplus agreement pair adds its two leftovers together and competes as one.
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
export function largestRemainder(counting) {
  const lists = makeLists(counting);
  const qualifyingVotes = sum(lists, 'votes');
  const votesPerSeat = qualifyingVotes / TOTAL_SEATS;

  giveFullMandates(lists, votesPerSeat);                                     // Level 1
  const units = buildUnits(lists, counting.agreements || []);
  const fullMandates = sum(units, 'seats');
  const { surplusRounds, wonByPair } = giveLeftoverSeats(units, fullMandates, votesPerSeat); // Level 2
  const { seatsByList, pairSplits } = splitUnitSeats(units, wonByPair);                     // Level 3

  return {
    method: 'largest-remainder', lists, qualifyingVotes, votesPerSeat, units, fullMandates,
    surplusRounds, pairSplits, seatsByList,
  };
}

/**
 * Level 2: each remaining seat goes to the unit with the largest leftover votes.
 * A unit wins at most one seat this way, unless a pair's added leftovers reach a
 * whole "votes per seat": then that part is a seat of its own, and the rest still competes.
 * @param {Unit[]} units
 * @param {number} fullMandates
 * @param {number} votesPerSeat
 * @returns {{ surplusRounds: SurplusRound[], wonByPair: Map<Unit, number> }}
 */
function giveLeftoverSeats(units, fullMandates, votesPerSeat) {
  const leftover = new Map(units.map(unit => [unit, sum(unit.members, 'leftover')]));
  /** @type {Set<Unit>} */
  const done = new Set();
  /** @type {Map<Unit, number>} */
  const wonByPair = new Map();
  /** @type {SurplusRound[]} */
  const surplusRounds = [];

  for (let seat = fullMandates + 1; seat <= TOTAL_SEATS; seat++) {
    const candidates = units.filter(unit => !isFull(unit) &&
      (!done.has(unit) || (leftover.get(unit) ?? 0) >= votesPerSeat));
    const unit = candidates.reduce((best, u) => ((leftover.get(u) ?? 0) > (leftover.get(best) ?? 0) ? u : best));
    const bid = leftover.get(unit) ?? 0;
    if (bid < votesPerSeat) done.add(unit);
    leftover.set(unit, bid - votesPerSeat);
    unit.seats++;
    wonByPair.set(unit, (wonByPair.get(unit) ?? 0) + 1);
    surplusRounds.push({ seat, name: unit.name, bid });
  }
  return { surplusRounds, wonByPair };
}

/**
 * Level 3: a single list keeps its unit's seats. In a pair, each list keeps its own
 * full mandates, and the seats the pair won with its leftovers go first to the list
 * with the larger leftover, then to the other.
 * @param {Unit[]} units
 * @param {Map<Unit, number>} wonByPair   Level 2 seats won by each unit
 * @returns {{ seatsByList: Record<string, number>, pairSplits: PairSplit[] }}
 */
function splitUnitSeats(units, wonByPair) {
  /** @type {Record<string, number>} */
  const seatsByList = {};
  /** @type {PairSplit[]} */
  const pairSplits = [];
  units.forEach(unit => {
    if (unit.members.length === 1) {
      seatsByList[unit.members[0].name] = unit.seats;
      return;
    }
    const [a, b] = unit.members;
    /** @type {[number, number]} */
    const split = [a.fullMandates, b.fullMandates];
    const first = a.leftover >= b.leftover ? 0 : 1;
    for (let i = 0; i < (wonByPair.get(unit) ?? 0); i++) split[i % 2 === 0 ? first : 1 - first]++;
    seatsByList[a.name] = split[0];
    seatsByList[b.name] = split[1];
    pairSplits.push({ unit, split, perSeat: 0 });
  });
  return { seatsByList, pairSplits };
}
