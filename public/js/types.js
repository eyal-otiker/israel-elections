// Shared data types (JSDoc only: this file has no code).
// Use them in another file with: /** @typedef {import('./types.js').Election} Election */

/**
 * One election, as stored in the `elections` collection.
 * @typedef {object} Election
 * @property {number} _id               Same as `knesset`
 * @property {number} knesset
 * @property {string} date              e.g. "November 1, 2022"
 * @property {string} turnout           e.g. "70.6%"
 * @property {string} validVotes        e.g. "4,763,964"
 * @property {string} registeredVoters  e.g. "6,788,804", or "—" when unknown
 * @property {string} outcome
 * @property {boolean} partial          true when not all seats are listed
 * @property {Seat[]} seats             Largest party first
 * @property {Bloc[]} [blocs]
 * @property {Counting} [counting]      Full vote counts, for the seat calculation
 */

/** @typedef {{ party: string, seats: number }} Seat */
/** @typedef {{ name: string, seats: number }} Bloc */
/** @typedef {{ party: string, votes: number }} ListVotes */

/**
 * Vote counts for one election.
 * @typedef {object} Counting
 * @property {number} validVotes
 * @property {ListVotes[]} lists              Lists that passed the threshold
 * @property {[string, string][]} [agreements] Surplus agreement pairs, by party name
 * @property {ListVotes[]} [missedThreshold]  Lists under the threshold
 * @property {string} [missedThresholdNote]
 * @property {string} [note]
 * @property {string} [source]
 */

/**
 * Party lines that the "By party" view groups together, as stored in `partyGroups`.
 * @typedef {object} PartyGroup
 * @property {string} _id
 * @property {number} order
 * @property {string} name
 * @property {string[]} members   List names that belong to this party line
 */

/** @typedef {{ name: string, members: string[] }} PartyLine */

export {};
