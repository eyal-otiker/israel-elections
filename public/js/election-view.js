// The "By election" view: one election's results and calculations.
import { TOTAL_MANDATES, whole, twoDecimals, parseCount, sum, ordinal, thresholdPercent } from './format.js';
import { $, $select, $button, setText, labelRow, mandateBar } from './dom.js';
import { baderOfer } from './bader-ofer.js';
import { largestRemainder } from './largest-remainder.js';
import { state } from './state.js';

/** @typedef {import('./types.js').Election} Election */
/** @typedef {import('./types.js').MandateMethod} MandateMethod */
/** @typedef {import('./types.js').MandateCalculation} MandateCalculation */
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

  const results = byMandatesThenVotes(e);
  const maxMandates = results[0].mandates;
  $('mandateBars').replaceChildren(...results.map(s =>
    mandateBar({ label: s.party, mandates: s.mandates, maxMandates })));
  $('partialNote').hidden = !e.partial;
  setText('partialMandates', sum(e.mandates, 'mandates'));

  showThreshold(e);
  showMandateCalculation(e);
}

/**
 * The results, most mandates first; lists with the same mandates are ordered by votes
 * (when the election has vote counts), otherwise they keep the order in the data.
 * @param {Election} e
 */
function byMandatesThenVotes(e) {
  /** @type {Record<string, number>} */
  const votes = {};
  for (const l of e.counting?.lists || []) votes[l.party] = l.votes;
  return e.mandates.slice().sort((a, b) =>
    b.mandates - a.mandates || (votes[b.party] ?? 0) - (votes[a.party] ?? 0));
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
    // 1949: no threshold yet, but a mandate needed 1/121 of the valid votes.
    ? labelRow('No threshold; a mandate needed 1/121 of the valid votes', `${whole(validVotes / (TOTAL_MANDATES + 1))} votes`)
    : labelRow('Electoral threshold',
      threshold + '%' + (validVotes ? ` = ${whole(validVotes * threshold / 100)} votes` : ''))];

  if (c) {
    const wasted = c.validVotes - sum(c.lists, 'votes');
    rows.push(labelRow('Total votes for lists under the threshold',
      `${whole(wasted)} (${(wasted / c.validVotes * 100).toFixed(1)}% of valid votes)`));
  }
  $('thresholdRows').replaceChildren(...rows);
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
 * @type {Record<MandateMethod, { name: string, votesPerMandate: string, level2: string, bid: string, pairSplit: (p: PairSplit) => string }>}
 */
const METHOD_TEXT = {
  'bader-ofer': {
    name: 'Bader-Ofer',
    votesPerMandate: 'Votes per mandate (qualifying ÷ 120)',
    level2: 'Each agreement pair counts as one list: votes ÷ (mandates held + 1). The highest bid wins each mandate.',
    bid: 'bid',
    pairSplit: votesSplit,
  },
  'hagenbach-bischoff': {
    name: 'Hagenbach-Bischoff',
    votesPerMandate: 'Votes per mandate (all valid votes ÷ 121)',
    level2: 'Each agreement pair counts as one list: votes ÷ (mandates held + 1). The highest bid wins each mandate.',
    bid: 'bid',
    pairSplit: votesSplit,
  },
  'largest-remainder': {
    name: 'largest-remainder',
    votesPerMandate: 'Votes per mandate (qualifying ÷ 120)',
    level2: 'Each list’s leftover is its votes not used for full mandates; an agreement pair adds its two leftovers together. ' +
      'The largest leftovers win the remaining mandates.',
    bid: 'leftover',
    pairSplit: ({ unit, split }) => {
      const [a, b] = unit.members;
      return `leftovers ${whole(a.leftover)} + ${whole(b.leftover)}; ${unit.mandates} mandates → ${a.name} ${split[0]}, ${b.name} ${split[1]}`;
    },
  },
};

/**
 * Bader-Ofer level 3 row: the pair's votes per mandate, and each list's share.
 * @param {PairSplit} p
 */
function votesSplit({ unit, perMandate, split }) {
  return `${unit.mandates} mandates; ${whole(unit.votes)} ÷ ${unit.mandates} = ${whole(perMandate)} per mandate → ` +
    `${unit.members[0].name} ${split[0]}, ${unit.members[1].name} ${split[1]}`;
}

// "How the mandates were calculated": the full calculation if there are vote counts,
// otherwise a description of the method.
/** @param {Election} e */
function showMandateCalculation(e) {
  const c = e.counting;
  $('levelsCounted').hidden = !c;
  $('levelsGeneric').hidden = !!c;
  if (!c) {
    $('preBaderOfer').hidden = e.knesset > 7;
    return;
  }

  const r = c.method === 'largest-remainder' ? largestRemainder(c) : baderOfer(c);
  const text = METHOD_TEXT[r.method];
  const matches = e.mandates.every(s => r.mandatesByList[s.party] === s.mandates);

  $('level1Rows').replaceChildren(
    labelRow('Qualifying votes (valid votes minus lists under the threshold)', whole(r.qualifyingVotes)),
    labelRow(text.votesPerMandate, whole(r.votesPerMandate)),
    ...r.lists.map(l => labelRow(l.name,
      `${whole(l.votes)} ÷ ${whole(r.votesPerMandate)} = ${twoDecimals(l.votes / r.votesPerMandate)} → ${l.fullMandates}` +
      (l.votes / r.votesPerMandate >= l.maxMandates + 1 ? ` (it had only ${l.maxMandates} candidate${l.maxMandates === 1 ? '' : 's'})` : ''))),
    labelRow('From full mandates', `${r.fullMandates} (${TOTAL_MANDATES - r.fullMandates} left)`));

  const pairs = r.units.filter(u => u.members.length === 2).map(u => u.name).join('; ');
  setText('level2Method', text.level2);
  $('agreements').hidden = !pairs;
  setText('agreements', 'Effective agreements: ' + pairs);
  $('level2Rows').replaceChildren(...r.surplusRounds.map(s =>
    labelRow('Mandate ' + s.mandate, `${s.name} · ${text.bid} ${whole(s.bid)} votes`)));

  $('level3Rows').replaceChildren(...r.pairSplits.map(p => labelRow(p.unit.name, text.pairSplit(p))));

  setText('methodName', text.name);
  setText('countingNote', c.note || '');
  setText('matchResult', matches ? 'it matches the official mandates.' : 'it does NOT match the official mandates — check the data.');
  setText('countingSource', c.source ||
    'Votes: Central Elections Committee. Agreements: Times of Israel and Central Elections Committee notice.');
}
