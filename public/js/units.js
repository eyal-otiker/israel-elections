// Shared steps of every mandate calculation: the lists, and the units they are counted in.
import { sum } from './format.js';

/** @typedef {import('./types.js').Counting} Counting */
/** @typedef {import('./types.js').List} List */
/** @typedef {import('./types.js').Unit} Unit */

/**
 * The lists that passed the threshold, before any mandates are given.
 * @param {Counting} counting
 * @returns {List[]}
 */
export function makeLists(counting) {
  return counting.lists.map(l => ({
    name: l.party,
    votes: l.votes,
    fullMandates: 0,
    maxMandates: l.candidates ?? Infinity,
    leftover: 0,
  }));
}

/**
 * Level 1: each list gets one mandate for every full "votes per mandate" it won,
 * but never more mandates than it has candidates.
 * @param {List[]} lists
 * @param {number} votesPerMandate
 */
export function giveFullMandates(lists, votesPerMandate) {
  lists.forEach(list => {
    list.fullMandates = Math.min(Math.floor(list.votes / votesPerMandate), list.maxMandates);
    list.leftover = list.votes - list.fullMandates * votesPerMandate;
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
    mandates: sum(members, 'fullMandates'),
  }));
}

/**
 * True when every list in the unit already has a mandate for each of its candidates.
 * @param {Unit} unit
 */
export const isFull = unit => unit.mandates >= sum(unit.members, 'maxMandates');
