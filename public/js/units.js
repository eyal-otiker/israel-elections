// Shared steps of every seat calculation: the lists, and the units they are counted in.
import { sum } from './format.js';

/** @typedef {import('./types.js').Counting} Counting */
/** @typedef {import('./types.js').List} List */
/** @typedef {import('./types.js').Unit} Unit */

/**
 * The lists that passed the threshold, before any seats are given.
 * @param {Counting} counting
 * @returns {List[]}
 */
export function makeLists(counting) {
  return counting.lists.map(l => ({
    name: l.party,
    votes: l.votes,
    fullMandates: 0,
    maxSeats: l.candidates ?? Infinity,
    leftover: 0,
  }));
}

/**
 * Level 1: each list gets one seat for every full "votes per seat" it won,
 * but never more seats than it has candidates.
 * @param {List[]} lists
 * @param {number} votesPerSeat
 */
export function giveFullMandates(lists, votesPerSeat) {
  lists.forEach(list => {
    list.fullMandates = Math.min(Math.floor(list.votes / votesPerSeat), list.maxSeats);
    list.leftover = list.votes - list.fullMandates * votesPerSeat;
  });
}

/**
 * A surplus agreement pair (both lists passed the threshold) counts as one unit.
 * Every other list is a unit of its own. Pairs come first.
 * @param {List[]} lists
 * @param {[string, string][]} agreements
 * @returns {Unit[]}
 */
export function buildUnits(lists, agreements) {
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
 * True when every list in the unit already has a seat for each of its candidates.
 * @param {Unit} unit
 */
export const isFull = unit => unit.seats >= sum(unit.members, 'maxSeats');
