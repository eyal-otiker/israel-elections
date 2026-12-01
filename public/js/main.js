// Entry point: loads the data, fills the pickers and connects the buttons.
//
// The data comes from the server (/api/elections and /api/party-groups, which read MongoDB).
// If the server can't be reached, the page falls back to the offline copy in data.js
// (made by `npm run build:offline`).
import { ordinal } from './format.js';
import { $, $select, setText } from './dom.js';
import { state } from './state.js';
import { showElection } from './election-view.js';
import { showPartyView, updateTooltip, hideTooltip } from './party-view.js';

/** @typedef {import('./types.js').Election} Election */
/** @typedef {import('./types.js').PartyGroup} PartyGroup */
/** @typedef {import('./types.js').PartyLine} PartyLine */
/** @typedef {{ elections: Election[], groups: PartyGroup[], source: string }} LoadedData */

/**
 * The offline copy that data.js puts on `window`.
 * @typedef {Window & { ELECTIONS?: Election[], PARTY_GROUPS?: PartyGroup[] }} WindowWithData
 */

// ---------- Loading ----------

/**
 * @param {string} url
 * @returns {Promise<unknown>}
 */
async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

/**
 * @param {string} src
 * @returns {Promise<Event>}
 */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

/** @returns {Promise<LoadedData>} */
async function loadData() {
  try {
    const [elections, groups] = /** @type {[Election[], PartyGroup[]]} */ (
      await Promise.all([getJson('/api/elections'), getJson('/api/party-groups')]));
    return { elections, groups, source: 'MongoDB' };
  } catch (err) {
    // Server not reachable: use the offline copy, if there is one.
    await loadScript('data.js').catch(() => {});
    const offline = /** @type {WindowWithData} */ (window);
    if (!offline.ELECTIONS) throw err;
    return { elections: offline.ELECTIONS, groups: offline.PARTY_GROUPS || [], source: 'offline copy in data.js, not MongoDB' };
  }
}

// ---------- Setup ----------

/**
 * Party lines: the groups from the database first, then every list name, A to Z.
 * @param {PartyGroup[]} groups
 * @returns {PartyLine[]}
 */
function buildPartyLines(groups) {
  /** @type {string[]} */
  const allParties = state.elections.flatMap(e => e.seats.map(s => s.party));
  /** @type {string[]} each party once */
  const names = [...new Set(allParties)];
  names.sort((a, b) => a.localeCompare(b));
  return groups.map(g => ({ name: g.name, members: g.members }))
    .concat(names.map(name => ({ name, members: [name] })));
}

/** @param {number} groupCount   How many party lines are groups (they come first) */
function fillPickers(groupCount) {
  // e.g. "2026 – October · 26th Knesset"
  $('electionSelect').replaceChildren(...state.elections.map((e, i) =>
    new Option(`${e.date.replace(/^(\w+) \d+, (\d+)$/, '$2 – $1')} · ${ordinal(e.knesset)} Knesset`, String(i))));

  /**
   * @param {string} label
   * @param {PartyLine[]} lines
   * @param {number} offset   Index of the first line in state.partyLines
   */
  const group = (label, lines, offset) => {
    const optgroup = document.createElement('optgroup');
    optgroup.label = label;
    optgroup.append(...lines.map((line, i) => new Option(line.name, String(i + offset))));
    return optgroup;
  };
  const partyOptions = () => [
    group('Party lines grouped together', state.partyLines.slice(0, groupCount), 0),
    group('Each list by its exact name', state.partyLines.slice(groupCount), groupCount),
  ];
  $('partySelect').replaceChildren(...partyOptions());
  $('compareSelect').replaceChildren(new Option('None', '-1'), ...partyOptions());
}

/** @param {'election' | 'party'} tab */
function switchTab(tab) {
  const party = tab === 'party';
  $('electionPicker').hidden = party;
  $('electionOut').hidden = party;
  $('partyCard').hidden = !party;
  $('tabElection').classList.toggle('on', !party);
  $('tabParty').classList.toggle('on', party);
}

/** @param {boolean} on */
function setGraphMode(on) {
  state.graphMode = on;
  $('viewBars').classList.toggle('on', !on);
  $('viewGraph').classList.toggle('on', on);
  showPartyView();
}

function connectEvents() {
  $('tabElection').onclick = () => switchTab('election');
  $('tabParty').onclick = () => switchTab('party');
  $('electionSelect').onchange = () => showElection($select('electionSelect').value);
  $('olderButton').onclick = () => showElection(+$select('electionSelect').value + 1);
  $('newerButton').onclick = () => showElection(+$select('electionSelect').value - 1);
  $('partySelect').onchange = showPartyView;
  $('compareSelect').onchange = showPartyView;
  $('viewBars').onclick = () => setGraphMode(false);
  $('viewGraph').onclick = () => setGraphMode(true);
  $('partyBars').onclick = ev => {
    const row = /** @type {HTMLElement | null} */ (/** @type {Element} */ (ev.target).closest('.row'));
    if (!row) return;
    switchTab('election');
    showElection(/** @type {string} */ (row.dataset.i));
  };
  // Graph tooltip: shown while the mouse is over a dot; click (tap) works too, for touch screens.
  $('chartWrap').onmouseover = ev => updateTooltip(/** @type {Element} */ (ev.target));
  $('chartWrap').onmouseleave = hideTooltip;
  $('chartWrap').onclick = ev => updateTooltip(/** @type {Element} */ (ev.target));
}

/** @param {LoadedData} data */
function start({ elections, groups, source }) {
  state.elections = elections.slice().sort((a, b) => b.knesset - a.knesset);
  state.partyLines = buildPartyLines(groups);
  fillPickers(groups.length);
  connectEvents();
  showPartyView();
  showElection(0);
  $('electionOut').hidden = false;
  setText('dataSource', ` (Data source: ${source}.)`);
}

loadData().then(start).catch((/** @type {Error} */ err) => {
  $('loadError').hidden = false;
  setText('loadError', `Could not load the data (${err.message}). Start the server with "npm start" and ` +
    'open http://localhost:3000 — do not open index.html directly.');
});
