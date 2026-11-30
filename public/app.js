// Israel election results page.
//
// The data comes from the server (/api/elections and /api/party-groups, which read MongoDB).
// If the server can't be reached, the page falls back to the offline copy in data.js
// (made by `npm run build:offline`).
'use strict';

const TOTAL_SEATS = 120;
const MAJORITY = 61;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

// Filled in once the data has loaded.
let elections = [];    // election documents, newest first
let partyLines = [];   // { name, members: [list names] }: the groups first, then every single list
let graphMode = false; // "By party" view: false = bars, true = graph

const $ = id => document.getElementById(id);


// =====================================================================
// Formatting helpers
// =====================================================================

// Makes text from the database safe to put inside HTML.
function esc(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(text).replace(/[&<>"']/g, c => map[c]);
}

const whole = x => Math.round(x).toLocaleString('en-US');                       // 44873
const twoDecimals = x => x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const seatPercent = seats => (seats / TOTAL_SEATS * 100).toFixed(1);             // 27 → "22.5"
const parseCount = s => +String(s).replace(/[^\d]/g, '');                        // "5,691,426" → 5691426
const sum = (items, key) => items.reduce((total, item) => total + item[key], 0);
const shortDate = date => date.replace(/ \d+,/, '');                            // "October 27, 2026" → "October 2026"
const dateAsYear = date =>                                                       // "October 27, 2026" → 2026.75
  +date.match(/\d{4}/)[0] + MONTHS.indexOf(date.split(' ')[0]) / 12;

function ordinal(n) {
  const suffix = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
}

// Electoral threshold (% of valid votes) in force at each Knesset election.
function thresholdPercent(knesset) {
  if (knesset <= 12) return 1;
  if (knesset <= 16) return 1.5;
  if (knesset <= 19) return 2;
  return 3.25;
}

// Returns the item with the highest `key`; on a tie the earlier item wins.
const highest = (items, key) => items.reduce((best, item) => (item[key] > best[key] ? item : best));


// =====================================================================
// HTML building blocks
// =====================================================================

const labelRow = (label, value) => `<div class="crow"><span>${label}</span><b>${value}</b></div>`;
const para = text => `<p>${text}</p>`;
const note = text => `<p class="note">${text}</p>`;
const level = (n, title, body) => `<div class="lvl"><b>${n}. ${title}</b>${body}</div>`;

// Three stat tiles: [[value, caption], ...]
const statTiles = tiles =>
  '<div class="stats">' +
  tiles.map(([value, caption]) => `<div class="stat"><b>${value}</b><span>${caption}</span></div>`).join('') +
  '</div>';

// One horizontal bar. `labelHtml` is already-escaped HTML.
function seatBar({ labelHtml, seats, maxSeats, className = 'row', attrs = '' }) {
  return `<div class="${className}"${attrs}><span>${labelHtml}</span>` +
    `<div class="track"><div class="fill" style="width:${seats / maxSeats * 100}%"></div></div>` +
    `<span class="n">${seats}<small>${seatPercent(seats)}%</small></span></div>`;
}


// =====================================================================
// "By election" view
// =====================================================================

function showElection(index) {
  index = +index;
  const e = elections[index];
  $('electionSelect').value = index;
  $('olderButton').disabled = index >= elections.length - 1;
  $('newerButton').disabled = index <= 0;

  const maxSeats = e.seats[0].seats;
  const bars = e.seats.map((s, i) => seatBar({
    labelHtml: esc(s.party), seats: s.seats, maxSeats, className: i === 0 ? 'row first' : 'row',
  })).join('');

  $('electionOut').innerHTML =
    `<h2>${ordinal(e.knesset)} Knesset</h2><div class="date">${esc(e.date)}</div>` +
    statTiles([[esc(e.turnout), 'Turnout'], [esc(e.validVotes), 'Valid votes'], [esc(e.registeredVoters), 'Registered voters']]) +
    `<div class="outcome">${esc(e.outcome)}</div>` +
    '<h3>Seats won (out of 120)</h3>' + bars +
    (e.partial ? note(`Showing the leading parties only (${sum(e.seats, 'seats')} of 120 seats).`) : '') +
    missedThresholdSection(e) +
    summarySection(e) +
    seatCalculationSection(e);
}

// "Lists that missed the electoral threshold"
function missedThresholdSection(e) {
  const heading = '<h3 class="section">Lists that missed the electoral threshold</h3>';
  const c = e.counting;
  if (!c) return heading + note('Not added yet for this election.');

  const threshold = thresholdPercent(e.knesset);
  const wasted = c.validVotes - sum(c.lists, 'votes');
  const lists = (c.missedThreshold || [])
    .slice().sort((a, b) => b.votes - a.votes)
    .map(m => labelRow(esc(m.party), whole(m.votes))).join('');

  return heading +
    labelRow('Electoral threshold', `${threshold}% = ${whole(c.validVotes * threshold / 100)} votes`) +
    labelRow('Total votes for lists under the threshold',
      `${whole(wasted)} (${(wasted / c.validVotes * 100).toFixed(1)}% of valid votes)`) +
    lists +
    (c.missedThreshold
      ? note(esc(c.missedThresholdNote || ''))
      : note('List-by-list figures are not added yet; only the total is known.'));
}

// "Calculations": quick facts worked out from the seats and the totals.
function summarySection(e) {
  const validVotes = parseCount(e.validVotes);
  const registered = e.registeredVoters === '—' ? 0 : parseCount(e.registeredVoters);
  const turnout = parseFloat(e.turnout);
  const threshold = thresholdPercent(e.knesset);
  const [first, second] = e.seats;
  const rows = [];

  rows.push(['Largest party', `${esc(first.party)} — ${first.seats} seats (${seatPercent(first.seats)}% of the Knesset)`]);
  rows.push(['Majority needed', `61 seats; the largest party was ${first.seats >= MAJORITY ? 'above it' : (MAJORITY - first.seats) + ' short'}`]);
  rows.push(['Lead over second place', first.seats === second.seats
    ? `Tie at ${first.seats} seats (${esc(first.party)} and ${esc(second.party)})`
    : `${first.seats - second.seats} seats (${esc(first.party)} ${first.seats} vs ${esc(second.party)} ${second.seats})`]);
  if (validVotes) rows.push(['Votes per seat', `${whole(validVotes / TOTAL_SEATS)} (valid votes ÷ 120)`]);
  rows.push(['Electoral threshold', threshold + '%' + (validVotes ? ` ≈ ${whole(validVotes * threshold / 100)} votes` : '')]);
  if (registered) rows.push(['Eligible voters who did not vote', 'about ' + whole(registered * (1 - turnout / 100))]);
  if (e.blocs) rows.push(['Bloc math', blocMath(e.blocs)]);
  rows.push(['Seats shown above', `${sum(e.seats, 'seats')} of 120`]);

  return '<h3 class="section">Calculations</h3>' + rows.map(([label, value]) => labelRow(label, value)).join('');
}

// e.g. "53 + 48 + 19 = 120; the Netanyahu bloc was 8 short of 61"
function blocMath(blocs) {
  const biggest = highest(blocs, 'seats');
  const verdict = biggest.seats >= MAJORITY
    ? `the ${esc(biggest.name)} had a majority`
    : `the ${esc(biggest.name)} was ${MAJORITY - biggest.seats} short of 61`;
  return `${blocs.map(b => b.seats).join(' + ')} = ${sum(blocs, 'seats')}; ${verdict}`;
}

// "How the seats were calculated"
function seatCalculationSection(e) {
  const heading = '<h3 class="section levels">How the seats were calculated</h3>';
  if (e.counting) return heading + baderOferSection(e);

  return heading +
    level(1, 'Full mandates', para('Each list’s votes ÷ votes per seat; the whole number is its full mandates.')) +
    level(2, 'Surplus seats by surplus-vote agreements', para('Remaining seats go one at a time to the list or agreement pair with the highest votes ÷ (seats held + 1).')) +
    level(3, 'Separating the parties from the agreements', para('A pair’s seats are divided between its two parties by the same method.')) +
    note('Figures for this election are not added yet.' +
      (e.knesset <= 7 ? ' This election is before the Bader-Ofer law, so these levels may not apply to it.' : ''));
}


// =====================================================================
// Bader-Ofer seat calculation
// =====================================================================

// Repeats the official seat allocation from the vote counts.
//   counting: { validVotes, lists: [{party, votes}], agreements: [[partyA, partyB]] }
// Returns every intermediate step so the page can show it.
function baderOfer(counting) {
  const lists = counting.lists.map(l => ({ name: l.party, votes: l.votes }));
  const qualifyingVotes = sum(lists, 'votes');
  const votesPerSeat = qualifyingVotes / TOTAL_SEATS;

  // Level 1: full mandates.
  const byName = {};
  lists.forEach(list => {
    list.fullMandates = Math.floor(list.votes / votesPerSeat);
    byName[list.name] = list;
  });

  // Agreement pairs (both lists passed the threshold) count as one unit; every other list is its own unit.
  const units = [];
  const inAgreement = {};
  (counting.agreements || []).forEach(([a, b]) => {
    if (byName[a] && byName[b]) {
      units.push({ members: [byName[a], byName[b]] });
      inAgreement[a] = inAgreement[b] = true;
    }
  });
  lists.forEach(list => { if (!inAgreement[list.name]) units.push({ members: [list] }); });
  units.forEach(u => {
    u.name = u.members.map(m => m.name).join(' + ');
    u.votes = sum(u.members, 'votes');
    u.seats = sum(u.members, 'fullMandates');
  });

  // Level 2: each remaining seat goes to the unit with the highest votes ÷ (seats + 1).
  const fullMandates = sum(units, 'seats');
  const surplusRounds = [];
  for (let seat = fullMandates + 1; seat <= TOTAL_SEATS; seat++) {
    let best = null;
    units.forEach(u => {
      const bid = u.votes / (u.seats + 1);
      if (!best || bid > best.bid) best = { unit: u, bid };
    });
    best.unit.seats++;
    surplusRounds.push({ seat, name: best.unit.name, bid: best.bid });
  }

  // Level 3: split each pair's seats between its two lists.
  const seatsByList = {};
  const pairSplits = [];
  units.forEach(u => {
    if (u.members.length === 1) {
      seatsByList[u.members[0].name] = u.seats;
      return;
    }
    const [a, b] = u.members;
    const perSeat = u.votes / u.seats;
    const split = [Math.floor(a.votes / perSeat), Math.floor(b.votes / perSeat)];
    if (u.seats - split[0] - split[1] > 0) {
      split[a.votes / (split[0] + 1) >= b.votes / (split[1] + 1) ? 0 : 1]++;
    }
    seatsByList[a.name] = split[0];
    seatsByList[b.name] = split[1];
    pairSplits.push({ unit: u, perSeat, split });
  });

  return { lists, qualifyingVotes, votesPerSeat, units, fullMandates, surplusRounds, pairSplits, seatsByList };
}

function baderOferSection(e) {
  const c = e.counting;
  const r = baderOfer(c);
  const matches = e.seats.every(s => r.seatsByList[s.party] === s.seats);

  const level1 =
    labelRow('Valid votes', whole(c.validVotes)) +
    labelRow('Votes for lists under the threshold', whole(c.validVotes - r.qualifyingVotes)) +
    labelRow('Qualifying votes', whole(r.qualifyingVotes)) +
    labelRow('Votes per seat (qualifying ÷ 120)', whole(r.votesPerSeat)) +
    r.lists.map(l => labelRow(esc(l.name),
      `${whole(l.votes)} ÷ ${whole(r.votesPerSeat)} = ${twoDecimals(l.votes / r.votesPerSeat)} → ${l.fullMandates}`)).join('') +
    labelRow('Seats from full mandates', `${r.fullMandates} (${TOTAL_SEATS - r.fullMandates} left)`);

  const pairs = r.units.filter(u => u.members.length === 2).map(u => esc(u.name)).join('; ');
  const level2 =
    para('Each agreement pair counts as one list: votes ÷ (seats held + 1). The highest bid wins each seat.') +
    (pairs ? para('Effective agreements: ' + pairs) : '') +
    r.surplusRounds.map(s => labelRow('Seat ' + s.seat, `${esc(s.name)} · bid ${whole(s.bid)} votes`)).join('');

  const level3 = r.pairSplits.map(({ unit, perSeat, split }) => labelRow(esc(unit.name),
    `${unit.seats} seats; ${whole(unit.votes)} ÷ ${unit.seats} = ${whole(perSeat)} per seat → ` +
    `${esc(unit.members[0].name)} ${split[0]}, ${esc(unit.members[1].name)} ${split[1]}`)).join('');

  const source = c.source
    ? ' ' + esc(c.source)
    : ' Votes: Central Elections Committee. Agreements: Times of Israel and Central Elections Committee notice.';

  return level(1, 'Full mandates', level1) +
    level(2, 'Surplus seats by surplus-vote agreements', level2) +
    level(3, 'Separating the parties from the agreements', level3) +
    note(esc(c.note || '') + ' The page repeats the Bader-Ofer calculation from the vote counts; ' +
      (matches ? 'it matches the official seats.' : 'it does NOT match the official seats — check the data.') +
      source);
}


// =====================================================================
// "By party" view
// =====================================================================

// Every election where one of the party line's lists won seats, newest first.
function partyResults(partyLine) {
  const results = [];
  elections.forEach((e, index) => {
    e.seats.forEach(s => {
      if (partyLine.members.includes(s.party)) results.push({ index, election: e, list: s.party, seats: s.seats });
    });
  });
  return results;
}

const MISSING_NOTE = 'it won no seats or did not run, or, for 1951, 1955, 1961 and 1965–1988, is not among the leading parties listed.';

function partyStats(count, peak, latest) {
  return statTiles([
    [count, 'Elections with seats'],
    [peak.seats, `Peak (${esc(shortDate(peak.election.date))})`],
    [latest.seats, `Latest (${esc(shortDate(latest.election.date))})`],
  ]);
}

// Bars view: one bar per election.
function showPartyBars(lineIndex) {
  const line = partyLines[lineIndex];
  const results = partyResults(line);
  const maxSeats = highest(results, 'seats').seats;

  const bars = results.map(r => seatBar({
    labelHtml: esc(shortDate(r.election.date)) + (r.list !== line.name ? `<small class="list">${esc(r.list)}</small>` : ''),
    seats: r.seats, maxSeats, className: 'row link', attrs: ` data-i="${r.index}"`,
  })).join('');

  $('partyOut').innerHTML =
    `<h2>${esc(line.name)}</h2><div class="date">Seats won in each election it appears in</div>` +
    partyStats(results.length, highest(results, 'seats'), results[0]) +
    bars +
    note('Only elections where the party appears in the results on this page are shown. A missing election means ' +
      MISSING_NOTE + ' Small text is the list it ran under that year. Click a row to open that election.');
}

// Graph view: seats over time, optionally compared with a second party.
function showPartyGraph() {
  const first = partyLines[+$('partySelect').value];
  const compareIndex = +$('compareSelect').value;
  const lines = compareIndex >= 0 ? [first, partyLines[compareIndex]] : [first];
  const series = lines.map(line => partyResults(line).reverse()); // oldest first

  // Chart geometry
  const W = 720, H = 340, left = 44, right = 16, top = 16, bottom = 34, fromYear = 1948, toYear = 2028;
  const maxSeats = Math.max(...series.flat().map(r => r.seats));
  const yMax = Math.max(20, Math.ceil(maxSeats / 20) * 20);
  const x = year => left + (year - fromYear) / (toYear - fromYear) * (W - left - right);
  const y = seats => top + (1 - seats / yMax) * (H - top - bottom);

  let svg = '';
  for (let k = 0; k <= 4; k++) {
    const v = yMax / 4 * k;
    svg += `<line class="grid" x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}"/>` +
      `<text class="axis" x="${left - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11">${v}</text>`;
  }
  for (let year = 1950; year <= 2020; year += 10) {
    svg += `<text class="axis" x="${x(year)}" y="${H - 12}" text-anchor="middle" font-size="11">${year}</text>`;
  }

  series.forEach((results, n) => {
    // Lines between elections; dashed when the party is missing from the election(s) in between.
    for (let i = 1; i < results.length; i++) {
      const a = results[i - 1], b = results[i];
      const consecutive = b.index - a.index === -1;
      svg += `<line class="series${n}" x1="${x(dateAsYear(a.election.date))}" y1="${y(a.seats)}" ` +
        `x2="${x(dateAsYear(b.election.date))}" y2="${y(b.seats)}" stroke-width="2.5"${consecutive ? '' : ' stroke-dasharray="5 5"'}/>`;
    }
    // Dots, a bigger invisible circle to make them easy to tap, and the seat count above each.
    results.forEach(r => {
      const cx = x(dateAsYear(r.election.date)), cy = y(r.seats);
      svg += `<circle class="dot${n}" cx="${cx}" cy="${cy}" r="4.5"></circle>` +
        `<circle class="hit" cx="${cx}" cy="${cy}" r="13" data-x="${cx}" data-y="${cy}" ` +
        `data-n="${esc(lines[n].name)}" data-l="${esc(r.list)}" data-d="${esc(r.election.date)}" data-s="${r.seats}"></circle>` +
        (results.length <= 12 ? `<text class="value" x="${cx}" y="${y(r.seats) - 9}" text-anchor="middle" font-size="11">${r.seats}</text>` : '');
    });
  });

  const main = series[0];
  $('partyOut').innerHTML =
    `<h2>${lines.map(l => esc(l.name)).join(' vs ')}</h2><div class="date">Seats won in each election (out of 120)</div>` +
    partyStats(main.length, highest(main, 'seats'), main[main.length - 1]) +
    `<div id="chartWrap" class="chart-wrap"><svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Seats by election">` +
    svg + '<circle id="ring" r="8" fill="none" stroke-width="2.5" visibility="hidden"></circle></svg>' +
    '<div id="tip" class="tip" hidden></div></div>' +
    '<div class="legend">' + lines.map((l, i) => `<span><i class="key${i}"></i>${esc(l.name)}</span>`).join('') + '</div>' +
    note('Each dot is one election; hover or tap a dot for details. A dashed line means the party was not in the results of the election(s) in between: ' + MISSING_NOTE);
}

// Shows the tooltip for a dot on the graph (or hides it when clicking elsewhere).
function updateTooltip(target) {
  const tip = $('tip'), ring = $('ring');
  if (!tip) return;
  if (!(target.classList && target.classList.contains('hit'))) {
    tip.hidden = true;
    ring.setAttribute('visibility', 'hidden');
    return;
  }

  ring.setAttribute('cx', target.getAttribute('data-x'));
  ring.setAttribute('cy', target.getAttribute('data-y'));
  ring.setAttribute('visibility', 'visible');

  const seats = +target.getAttribute('data-s');
  const party = target.getAttribute('data-n');
  const list = target.getAttribute('data-l');
  tip.innerHTML = `<b>${esc(party)}</b>` + (list !== party ? '<br>List: ' + esc(list) : '') +
    `<br>${esc(target.getAttribute('data-d'))}<br><b>${seats} seats</b> · ${seatPercent(seats)}% of the Knesset`;
  tip.hidden = false;

  // Centre the tooltip over the dot, keep it inside the chart, and flip it below the dot near the top.
  const wrap = $('chartWrap').getBoundingClientRect(), dot = target.getBoundingClientRect();
  const half = tip.offsetWidth / 2;
  const dotX = dot.left - wrap.left + dot.width / 2, dotY = dot.top - wrap.top + dot.height / 2;
  tip.style.left = Math.max(half, Math.min(wrap.width - half, dotX)) + 'px';
  if (dotY - tip.offsetHeight - 14 < 0) {
    tip.style.top = (dotY + 14) + 'px';
    tip.style.transform = 'translate(-50%,0)';
  } else {
    tip.style.top = (dotY - 14) + 'px';
    tip.style.transform = 'translate(-50%,-100%)';
  }
}

function showPartyView() {
  if (graphMode) showPartyGraph();
  else showPartyBars(+$('partySelect').value);
  $('compareWrap').hidden = !graphMode;
}


// =====================================================================
// Tabs and setup
// =====================================================================

function switchTab(tab) {
  const party = tab === 'party';
  $('electionPicker').hidden = party;
  $('electionOut').hidden = party;
  $('partyCard').hidden = !party;
  $('tabElection').className = party ? '' : 'on';
  $('tabParty').className = party ? 'on' : '';
}

function setGraphMode(on) {
  graphMode = on;
  $('viewBars').className = on ? '' : 'on';
  $('viewGraph').className = on ? 'on' : '';
  showPartyView();
}

// Party lines: the groups from the database first, then every list name, A to Z.
function buildPartyLines(groups) {
  const names = [];
  elections.forEach(e => e.seats.forEach(s => { if (!names.includes(s.party)) names.push(s.party); }));
  names.sort((a, b) => a.localeCompare(b));
  return groups.map(g => ({ name: g.name, members: g.members }))
    .concat(names.map(name => ({ name, members: [name] })));
}

function start({ elections: docs, groups, source }) {
  elections = docs.slice().sort((a, b) => b.knesset - a.knesset);
  partyLines = buildPartyLines(groups);

  // Election picker, e.g. "2026 – October · 26th Knesset"
  $('electionSelect').innerHTML = elections.map((e, i) =>
    `<option value="${i}">${esc(e.date.replace(/^(\w+) \d+, (\d+)$/, '$2 – $1'))} · ${ordinal(e.knesset)} Knesset</option>`).join('');

  // Party pickers
  const option = (line, i) => `<option value="${i}">${esc(line.name)}</option>`;
  const groupCount = groups.length;
  $('partySelect').innerHTML =
    '<optgroup label="Party lines grouped together">' + partyLines.slice(0, groupCount).map(option).join('') + '</optgroup>' +
    '<optgroup label="Each list by its exact name">' + partyLines.slice(groupCount).map((l, i) => option(l, i + groupCount)).join('') + '</optgroup>';
  $('compareSelect').innerHTML = '<option value="-1">None</option>' + $('partySelect').innerHTML;

  // Events
  $('tabElection').onclick = () => switchTab('election');
  $('tabParty').onclick = () => switchTab('party');
  $('electionSelect').addEventListener('change', () => showElection($('electionSelect').value));
  $('olderButton').onclick = () => showElection(+$('electionSelect').value + 1);
  $('newerButton').onclick = () => showElection(+$('electionSelect').value - 1);
  $('partySelect').addEventListener('change', showPartyView);
  $('compareSelect').addEventListener('change', showPartyView);
  $('viewBars').onclick = () => setGraphMode(false);
  $('viewGraph').onclick = () => setGraphMode(true);
  $('partyOut').addEventListener('click', ev => {
    const row = ev.target.closest('.row');
    if (row) {
      switchTab('election');
      showElection(+row.getAttribute('data-i'));
      return;
    }
    updateTooltip(ev.target);
  });

  showPartyBars(0);
  showElection(0);
  document.querySelector('.sub').textContent += ` (Data source: ${source}.)`;
}


// =====================================================================
// Loading the data
// =====================================================================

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
    const [docs, groups] = await Promise.all([getJson('/api/elections'), getJson('/api/party-groups')]);
    return { elections: docs, groups, source: 'MongoDB' };
  } catch (err) {
    // Server not reachable: use the offline copy, if there is one.
    await loadScript('data.js').catch(() => {});
    if (!window.ELECTIONS) throw err;
    return { elections: window.ELECTIONS, groups: window.PARTY_GROUPS || [], source: 'offline copy in data.js, not MongoDB' };
  }
}

loadData().then(start).catch(err => {
  $('electionOut').textContent = `Could not load the data (${err.message}). Start the server with "npm start" and ` +
    'open http://localhost:3000 — do not open this file directly. Or put data.js next to this file.';
});
