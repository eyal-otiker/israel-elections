// Data shared by the views, filled in by main.js once it has loaded.
export const state = {
  elections: [],    // election documents, newest first
  partyLines: [],   // { name, members: [list names] }: the party groups first, then every single list
  graphMode: false, // "By party" view: false = bars, true = graph
};
