// Entry point: loads the data, fills the pickers and connects the buttons.
//
// The data comes from the server (/api/elections and /api/party-groups, which read MongoDB).
// If the server can't be reached, the page falls back to the offline copy in data.js
// (made by `npm run build:offline`).
import { ordinal } from './format.js';
import { $, setText } from './dom.js';
import { state } from './state.js';
import { showElection } from './election-view.js';
import { showPartyView, updateTooltip } from './party-view.js';

// ---------- Loading ----------

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function loadData() {
  try {
    const [elections, groups] = await Promise.all([getJson('/api/elections'), getJson('/api/party-groups')]);
    return { elections, groups, source: 'MongoDB' };
  } catch (err) {
    // Server not reachable: use the offline copy, if there is one.
    await loadScript('data.js').catch(() => {});
    if (!window.ELECTIONS) throw err;
    return { elections: window.ELECTIONS, groups: window.PARTY_GROUPS || [], source: 'offline copy in data.js, not MongoDB' };
  }
}

// ---------- Setup ----------

// Party lines: the groups from the database first, then every list name, A to Z.
function buildPartyLines(groups) {
  /** @type {string[]} */
  const allParties = state.elections.flatMap(e => e.seats.map(s => s.party));
  /** @type {string[]} each party once */
  const names = [...new Set(allParties)];
  names.sort((a, b) => a.localeCompare(b));
  return groups.map(g => ({ name: g.name, members: g.members }))
    .concat(names.map(name => ({ name, members: [name] })));
}

function fillPickers(groupCount) {
  // e.g. "2026 – October · 26th Knesset"
  $('electionSelect').replaceChildren(...state.elections.map((e, i) =>
    new Option(`${e.date.replace(/^(\w+) \d+, (\d+)$/, '$2 – $1')} · ${ordinal(e.knesset)} Knesset`, i)));

  const group = (label, lines, offset) => {
    const optgroup = document.createElement('optgroup');
    optgroup.label = label;
    optgroup.append(...lines.map((line, i) => new Option(line.name, i + offset)));
    return optgroup;
  };
  const partyOptions = () => [
    group('Party lines grouped together', state.partyLines.slice(0, groupCount), 0),
    group('Each list by its exact name', state.partyLines.slice(groupCount), groupCount),
  ];
  $('partySelect').replaceChildren(...partyOptions());
  $('compareSelect').replaceChildren(new Option('None', -1), ...partyOptions());
}

function switchTab(tab) {
  const party = tab === 'party';
  $('electionPicker').hidden = party;
  $('electionOut').hidden = party;
  $('partyCard').hidden = !party;
  $('tabElection').classList.toggle('on', !party);
  $('tabParty').classList.toggle('on', party);
}

function setGraphMode(on) {
  state.graphMode = on;
  $('viewBars').classList.toggle('on', !on);
  $('viewGraph').classList.toggle('on', on);
  showPartyView();
}

function connectEvents() {
  $('tabElection').onclick = () => switchTab('election');
  $('tabParty').onclick = () => switchTab('party');
  $('electionSelect').onchange = () => showElection($('electionSelect').value);
  $('olderButton').onclick = () => showElection(+$('electionSelect').value + 1);
  $('newerButton').onclick = () => showElection(+$('electionSelect').value - 1);
  $('partySelect').onchange = showPartyView;
  $('compareSelect').onchange = showPartyView;
  $('viewBars').onclick = () => setGraphMode(false);
  $('viewGraph').onclick = () => setGraphMode(true);
  $('partyBars').onclick = ev => {
    const row = ev.target.closest('.row');
    if (!row) return;
    switchTab('election');
    showElection(row.dataset.i);
  };
  $('chartWrap').onclick = ev => updateTooltip(ev.target);
}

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

loadData().then(start).catch(err => {
  $('loadError').hidden = false;
  setText('loadError', `Could not load the data (${err.message}). Start the server with "npm start" and ` +
    'open http://localhost:3000 — do not open index.html directly.');
});
