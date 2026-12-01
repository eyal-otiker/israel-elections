// The "By election" view: one election's results and calculations.
import { TOTAL_SEATS, whole, twoDecimals, parseCount, sum, ordinal, thresholdPercent } from './format.js';
import { $, $select, $button, setText, labelRow, seatBar } from './dom.js';
import { baderOfer } from './bader-ofer.js';
import { largestRemainder } from './largest-remainder.js';
import { state } from './state.js';

/** @typedef {import('./types.js').Election} Election */
/** @typedef {import('./types.js').SeatMethod} SeatMethod */
/** @typedef {import('./types.js').SeatCalculation} SeatCalculation */
/** @typedef {import('./types.js').PairSplit} PairSplit */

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
  setText('didNotVote', didNotVote(e));

  const maxSeats = e.seats[0].seats;
  $('seatBars').replaceChildren(...e.seats.map(s =>
    seatBar({ label: s.party, seats: s.seats, maxSeats })));
  $('partialNote').hidden = !e.partial;
  setText('partialSeats', sum(e.seats, 'seats'));

  showThreshold(e);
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
  const rows = [e.knesset === 1
    // 1949: no threshold yet, but a seat needed 1/121 of the valid votes.
    ? labelRow('No threshold; a seat needed 1/121 of the valid votes', `${whole(validVotes / (TOTAL_SEATS + 1))} votes`)
    : labelRow('Electoral threshold',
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

/**
 * Eligible voters who did not vote: registered voters × (100% − turnout).
 * Approximate, because the turnout is rounded.
 * @param {Election} e
 */
function didNotVote(e) {
  if (e.registeredVoters === '—') return '—';
  return whole(parseCount(e.registeredVoters) * (1 - parseFloat(e.turnout) / 100));
}

/**
 * The wording of the calculation for each method.
 * @type {Record<SeatMethod, { name: string, votesPerSeat: string, level2: string, bid: string, pairSplit: (p: PairSplit) => string }>}
 */
const METHOD_TEXT = {
  'bader-ofer': {
    name: 'Bader-Ofer',
    votesPerSeat: 'Votes per seat (qualifying ÷ 120)',
    level2: 'Each agreement pair counts as one list: votes ÷ (seats held + 1). The highest bid wins each seat.',
    bid: 'bid',
    pairSplit: votesSplit,
  },
  'hagenbach-bischoff': {
    name: 'Hagenbach-Bischoff',
    votesPerSeat: 'Votes per seat (all valid votes ÷ 121)',
    level2: 'Each agreement pair counts as one list: votes ÷ (seats held + 1). The highest bid wins each seat.',
    bid: 'bid',
    pairSplit: votesSplit,
  },
  'largest-remainder': {
    name: 'largest-remainder',
    votesPerSeat: 'Votes per seat (qualifying ÷ 120)',
    level2: 'Each list’s leftover is its votes not used for full mandates; an agreement pair adds its two leftovers together. ' +
      'The largest leftovers win the remaining seats.',
    bid: 'leftover',
    pairSplit: ({ unit, split }) => {
      const [a, b] = unit.members;
      return `leftovers ${whole(a.leftover)} + ${whole(b.leftover)}; ${unit.seats} seats → ${a.name} ${split[0]}, ${b.name} ${split[1]}`;
    },
  },
};

/**
 * Bader-Ofer level 3 row: the pair's votes per seat, and each list's share.
 * @param {PairSplit} p
 */
function votesSplit({ unit, perSeat, split }) {
  return `${unit.seats} seats; ${whole(unit.votes)} ÷ ${unit.seats} = ${whole(perSeat)} per seat → ` +
    `${unit.members[0].name} ${split[0]}, ${unit.members[1].name} ${split[1]}`;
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

  const r = c.method === 'largest-remainder' ? largestRemainder(c) : baderOfer(c);
  const text = METHOD_TEXT[r.method];
  const matches = e.seats.every(s => r.seatsByList[s.party] === s.seats);

  $('level1Rows').replaceChildren(
    labelRow('Qualifying votes (valid votes minus lists under the threshold)', whole(r.qualifyingVotes)),
    labelRow(text.votesPerSeat, whole(r.votesPerSeat)),
    ...r.lists.map(l => labelRow(l.name,
      `${whole(l.votes)} ÷ ${whole(r.votesPerSeat)} = ${twoDecimals(l.votes / r.votesPerSeat)} → ${l.fullMandates}` +
      (l.votes / r.votesPerSeat >= l.maxSeats + 1 ? ` (it had only ${l.maxSeats} candidate${l.maxSeats === 1 ? '' : 's'})` : ''))),
    labelRow('Seats from full mandates', `${r.fullMandates} (${TOTAL_SEATS - r.fullMandates} left)`));

  const pairs = r.units.filter(u => u.members.length === 2).map(u => u.name).join('; ');
  setText('level2Method', text.level2);
  $('agreements').hidden = !pairs;
  setText('agreements', 'Effective agreements: ' + pairs);
  $('level2Rows').replaceChildren(...r.surplusRounds.map(s =>
    labelRow('Seat ' + s.seat, `${s.name} · ${text.bid} ${whole(s.bid)} votes`)));

  $('level3Rows').replaceChildren(...r.pairSplits.map(p => labelRow(p.unit.name, text.pairSplit(p))));

  setText('methodName', text.name);
  setText('countingNote', c.note || '');
  setText('matchResult', matches ? 'it matches the official seats.' : 'it does NOT match the official seats — check the data.');
  setText('countingSource', c.source ||
    'Votes: Central Elections Committee. Agreements: Times of Israel and Central Elections Committee notice.');
}
