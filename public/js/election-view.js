// The "By election" view: one election's results and calculations.
import { TOTAL_SEATS, MAJORITY, whole, twoDecimals, seatPercent, parseCount, sum, ordinal, thresholdPercent, highest } from './format.js';
import { $, $select, $button, setText, labelRow, seatBar } from './dom.js';
import { baderOfer } from './bader-ofer.js';
import { state } from './state.js';

/** @typedef {import('./types.js').Election} Election */
/** @typedef {import('./types.js').Bloc} Bloc */

/**
 * Shows one election.
 * @param {number | string} index   Position in state.elections (0 = newest)
 */
export function showElection(index) {
  index = +index;
  const e = state.elections[index];
  $select('electionSelect').value = String(index);
  $button('olderButton').disabled = index >= state.elections.length - 1;
  $button('newerButton').disabled = index <= 0;

  setText('electionTitle', `${ordinal(e.knesset)} Knesset`);
  setText('electionDate', e.date);
  setText('turnout', e.turnout);
  setText('validVotes', e.validVotes);
  setText('registeredVoters', e.registeredVoters);
  setText('outcome', e.outcome);

  const maxSeats = e.seats[0].seats;
  $('seatBars').replaceChildren(...e.seats.map((s, i) =>
    seatBar({ label: s.party, seats: s.seats, maxSeats, first: i === 0 })));
  $('partialNote').hidden = !e.partial;
  setText('partialSeats', sum(e.seats, 'seats'));

  showThreshold(e);
  showSummary(e);
  showSeatCalculation(e);
}

/**
 * "Lists that missed the electoral threshold": the only place the threshold is shown.
 * @param {Election} e
 */
function showThreshold(e) {
  const c = e.counting;
  const threshold = thresholdPercent(e.knesset);
  const validVotes = c ? c.validVotes : parseCount(e.validVotes);
  const rows = [labelRow('Electoral threshold',
    threshold + '%' + (validVotes ? ` = ${whole(validVotes * threshold / 100)} votes` : ''))];
  /** @type {string} */
  let noteText;

  if (!c) {
    noteText = 'The lists under the threshold are not added yet for this election.';
  } else {
    const wasted = c.validVotes - sum(c.lists, 'votes');
    rows.push(labelRow('Total votes for lists under the threshold',
      `${whole(wasted)} (${(wasted / c.validVotes * 100).toFixed(1)}% of valid votes)`));
    if (c.missedThreshold) {
      const sorted = c.missedThreshold.slice().sort((a, b) => b.votes - a.votes);
      rows.push(...sorted.map(m => labelRow(m.party, whole(m.votes))));
      noteText = c.missedThresholdNote || '';
    } else {
      noteText = 'List-by-list figures are not added yet; only the total is known.';
    }
  }
  $('thresholdRows').replaceChildren(...rows);
  setText('thresholdNote', noteText);
}

// "Calculations": quick facts worked out from the seats and the totals.
// (The threshold, valid votes and seat totals are shown elsewhere on the page, so not here.)
/** @param {Election} e */
function showSummary(e) {
  const validVotes = parseCount(e.validVotes);
  const registered = e.registeredVoters === '—' ? 0 : parseCount(e.registeredVoters);
  const turnout = parseFloat(e.turnout);
  const [first, second] = e.seats;
  /** @type {HTMLElement[]} */
  const rows = [];

  rows.push(labelRow('Largest party', `${first.party} — ${first.seats} seats (${seatPercent(first.seats)}% of the Knesset)`));
  rows.push(labelRow('Majority needed', `61 seats; the largest party was ${first.seats >= MAJORITY ? 'above it' : (MAJORITY - first.seats) + ' short'}`));
  rows.push(labelRow('Lead over second place', first.seats === second.seats
    ? `Tie at ${first.seats} seats (${first.party} and ${second.party})`
    : `${first.seats - second.seats} seats (${first.party} ${first.seats} vs ${second.party} ${second.seats})`));
  // With full vote counts, the exact votes per seat is in "How the seats were calculated".
  if (validVotes && !e.counting) rows.push(labelRow('Votes per seat', `about ${whole(validVotes / TOTAL_SEATS)} (valid votes ÷ 120)`));
  if (registered) rows.push(labelRow('Eligible voters who did not vote', 'about ' + whole(registered * (1 - turnout / 100))));
  if (e.blocs) rows.push(labelRow('Bloc math', blocMath(e.blocs)));

  $('summaryRows').replaceChildren(...rows);
}

/**
 * e.g. "53 + 48 + 19 = 120; the Netanyahu bloc was 8 short of 61"
 * @param {Bloc[]} blocs
 */
function blocMath(blocs) {
  const biggest = highest(blocs, 'seats');
  const verdict = biggest.seats >= MAJORITY
    ? `the ${biggest.name} had a majority`
    : `the ${biggest.name} was ${MAJORITY - biggest.seats} short of 61`;
  return `${blocs.map(b => b.seats).join(' + ')} = ${sum(blocs, 'seats')}; ${verdict}`;
}

// "How the seats were calculated": the full calculation if there are vote counts,
// otherwise a description of the method.
/** @param {Election} e */
function showSeatCalculation(e) {
  const c = e.counting;
  $('levelsCounted').hidden = !c;
  $('levelsGeneric').hidden = !!c;
  if (!c) {
    $('preBaderOfer').hidden = e.knesset > 7;
    return;
  }

  const r = baderOfer(c);
  const matches = e.seats.every(s => r.seatsByList[s.party] === s.seats);

  $('level1Rows').replaceChildren(
    labelRow('Qualifying votes (valid votes minus lists under the threshold)', whole(r.qualifyingVotes)),
    labelRow('Votes per seat (qualifying ÷ 120)', whole(r.votesPerSeat)),
    ...r.lists.map(l => labelRow(l.name,
      `${whole(l.votes)} ÷ ${whole(r.votesPerSeat)} = ${twoDecimals(l.votes / r.votesPerSeat)} → ${l.fullMandates}`)),
    labelRow('Seats from full mandates', `${r.fullMandates} (${TOTAL_SEATS - r.fullMandates} left)`));

  const pairs = r.units.filter(u => u.members.length === 2).map(u => u.name).join('; ');
  $('agreements').hidden = !pairs;
  setText('agreements', 'Effective agreements: ' + pairs);
  $('level2Rows').replaceChildren(...r.surplusRounds.map(s =>
    labelRow('Seat ' + s.seat, `${s.name} · bid ${whole(s.bid)} votes`)));

  $('level3Rows').replaceChildren(...r.pairSplits.map(({ unit, perSeat, split }) => labelRow(unit.name,
    `${unit.seats} seats; ${whole(unit.votes)} ÷ ${unit.seats} = ${whole(perSeat)} per seat → ` +
    `${unit.members[0].name} ${split[0]}, ${unit.members[1].name} ${split[1]}`)));

  setText('countingNote', c.note || '');
  setText('matchResult', matches ? 'it matches the official seats.' : 'it does NOT match the official seats — check the data.');
  setText('countingSource', c.source ||
    'Votes: Central Elections Committee. Agreements: Times of Israel and Central Elections Committee notice.');
}
