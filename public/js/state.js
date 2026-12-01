// Data shared by the views, filled in by main.js once it has loaded.

/** @typedef {import('./types.js').Election} Election */
/** @typedef {import('./types.js').PartyLine} PartyLine */

export const state = {
  /** @type {Election[]} newest first */
  elections: [],
  /** @type {PartyLine[]} the party groups first, then every single list */
  partyLines: [],
  /** "By party" view: false = bars, true = graph */
  graphMode: false,
};
