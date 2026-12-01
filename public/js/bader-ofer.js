// The Bader-Ofer method: how Knesset seats are divided between the lists.
import { TOTAL_SEATS, sum } from './format.js';

/** @typedef {import('./types.js').Counting} Counting */

/**
 * @typedef {object} List
 * @property {string} name
 * @property {number} votes
 * @property {number} fullMandates   Seats won in level 1
 */

/**
 * One list, or two lists with a surplus agreement, counted together in level 2.
 * @typedef {object} Unit
 * @property {List[]} members
 * @property {string} name    e.g. "Likud + Religious Zionism"
 * @property {number} votes
 * @property {number} seats
 */

/** @typedef {{ seat: number, name: string, bid: number }} SurplusRound */
/** @typedef {{ unit: Unit, perSeat: number, split: [number, number] }} PairSplit */

/**
 * @typedef {object} BaderOferResult
 * @property {List[]} lists
 * @property {number} qualifyingVotes
 * @property {number} votesPerSeat
 * @property {Unit[]} units
 * @property {number} fullMandates                 Seats given in level 1
 * @property {SurplusRound[]} surplusRounds        Level 2, one entry per seat
 * @property {PairSplit[]} pairSplits              Level 3
 * @property {Record<string, number>} seatsByList  Final seats, by party name
 */

/**
 * Repeats the official seat allocation from the vote counts.
 * Returns every intermediate step so the page can show it.
 * @param {Counting} counting
 * @returns {BaderOferResult}
 */
export function baderOfer(counting) {
  const lists = counting.lists.map(l => ({ name: l.party, votes: l.votes, fullMandates: 0 }));
  const qualifyingVotes = sum(lists, 'votes');
  const votesPerSeat = qualifyingVotes / TOTAL_SEATS;

  giveFullMandates(lists, votesPerSeat);                          // Level 1
  const units = buildUnits(lists, counting.agreements || []);
  const fullMandates = sum(units, 'seats');
  const surplusRounds = giveSurplusSeats(units, fullMandates);     // Level 2
  const { seatsByList, pairSplits } = splitUnitSeats(units);       // Level 3

  return { lists, qualifyingVotes, votesPerSeat, units, fullMandates, surplusRounds, pairSplits, seatsByList };
}

/**
 * Level 1: each list gets one seat for every full "votes per seat" it won.
 * @param {List[]} lists
 * @param {number} votesPerSeat
 */
function giveFullMandates(lists, votesPerSeat) {
  lists.forEach(list => { list.fullMandates = Math.floor(list.votes / votesPerSeat); });
}

/**
 * A surplus agreement pair (both lists passed the threshold) counts as one unit.
 * Every other list is a unit of its own. Pairs come first.
 * @param {List[]} lists
 * @param {[string, string][]} agreements
 * @returns {Unit[]}
 */
function buildUnits(lists, agreements) {
  const byName = Object.fromEntries(lists.map(list => [list.name, list]));
  /** @type {List[][]} */
  const pairs = agreements
    .filter(([a, b]) => byName[a] && byName[b])
    .map(([a, b]) => [byName[a], byName[b]]);
  const paired = new Set(pairs.flat());
  const singles = lists.filter(list => !paired.has(list)).map(list => [list]);

  return [...pairs, ...singles].map(members => ({
    members,
    name: members.map(m => m.name).join(' + '),
    votes: sum(members, 'votes'),
    seats: sum(members, 'fullMandates'),
  }));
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
 * @param {Unit[]} units
 * @returns {{ unit: Unit, bid: number }}
 */
function highestBid(units) {
  let best = { unit: units[0], bid: -Infinity };
  units.forEach(unit => {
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
