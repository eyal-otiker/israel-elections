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
/**
 * @typedef {object} ListVotes
 * @property {string} party
 * @property {number} votes
 * @property {number} [candidates]   Only when the list had fewer candidates than the seats it won
 */

/**
 * How the seats were divided:
 *  - "bader-ofer" (1973 on): quota = qualifying votes ÷ 120; remaining seats by highest votes ÷ (seats + 1)
 *  - "hagenbach-bischoff" (1949): the same, but quota = all valid votes ÷ 121
 *  - "largest-remainder" (1951–1969): remaining seats by the largest leftover votes
 * @typedef {'bader-ofer' | 'hagenbach-bischoff' | 'largest-remainder'} SeatMethod
 */

/**
 * Vote counts for one election.
 * @typedef {object} Counting
 * @property {SeatMethod} [method]            Default "bader-ofer"
 * @property {number} validVotes
 * @property {ListVotes[]} lists              Lists that passed the threshold
 * @property {[string, string][]} [agreements] Surplus agreement pairs, by party name
 * @property {ListVotes[]} [missedThreshold]  Lists under the threshold
 * @property {string} [missedThresholdNote]
 * @property {string} [note]
 * @property {string} [source]
 */

// ---------- The seat calculation (bader-ofer.js, largest-remainder.js) ----------

/**
 * One list that passed the threshold.
 * @typedef {object} List
 * @property {string} name
 * @property {number} votes
 * @property {number} fullMandates   Seats won in level 1
 * @property {number} maxSeats       Its number of candidates (Infinity when not limited)
 * @property {number} leftover       Votes not used for full mandates (largest remainder only)
 */

/**
 * One list, or two lists with a surplus agreement, counted together in level 2.
 * @typedef {object} Unit
 * @property {List[]} members
 * @property {string} name    e.g. "Likud + Religious Zionism"
 * @property {number} votes
 * @property {number} seats
 */

/**
 * One seat given in level 2.
 * @typedef {object} SurplusRound
 * @property {number} seat
 * @property {string} name   The unit that got it
 * @property {number} bid    Bader-Ofer: votes ÷ (seats + 1); largest remainder: leftover votes
 */

/**
 * How a pair's seats were split between its two lists (level 3).
 * @typedef {object} PairSplit
 * @property {Unit} unit
 * @property {[number, number]} split   Seats of the first and second list
 * @property {number} perSeat           Bader-Ofer only: the pair's votes ÷ its seats
 */

/**
 * @typedef {object} SeatCalculation
 * @property {SeatMethod} method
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
 * Party lines that the "By party" view groups together, as stored in `partyGroups`.
 * @typedef {object} PartyGroup
 * @property {string} _id
 * @property {number} order
 * @property {string} name
 * @property {string[]} members   List names that belong to this party line
 */

/** @typedef {{ name: string, members: string[] }} PartyLine */

export {};
