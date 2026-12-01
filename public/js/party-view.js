// The "By party" view: one party's seats over time, as bars or as a graph.
import { seatPercent, shortDate, dateAsYear, highest } from './format.js';
import { $, $select, setText, seatBar, legendItem, svgElement } from './dom.js';
import { state } from './state.js';

/** @typedef {import('./types.js').Election} Election */
/** @typedef {import('./types.js').PartyLine} PartyLine */

/**
 * One election where a list of the party line won seats.
 * @typedef {object} PartyResult
 * @property {number} index         Position in state.elections
 * @property {Election} election
 * @property {string} list          The list's exact name in that election
 * @property {number} seats
 */

// Chart size and margins, in SVG units (matches the viewBox in index.html).
const CHART = { width: 720, height: 340, left: 44, right: 16, top: 16, bottom: 34, fromYear: 1948, toYear: 2028 };

export function showPartyView() {
  $('partyCard').classList.toggle('graph-mode', state.graphMode);
  if (state.graphMode) showPartyGraph();
  else showPartyBars();
}

/**
 * Every election where one of the party line's lists won seats, newest first.
 * @param {PartyLine} partyLine
 * @returns {PartyResult[]}
 */
function partyResults(partyLine) {
  /** @type {PartyResult[]} */
  const results = [];
  state.elections.forEach((e, index) => {
    e.seats.forEach(s => {
      if (partyLine.members.includes(s.party)) results.push({ index, election: e, list: s.party, seats: s.seats });
    });
  });
  return results;
}

/**
 * @param {number} count          How many elections the party won seats in
 * @param {PartyResult} peak
 * @param {PartyResult} latest
 */
function showStats(count, peak, latest) {
  setText('partyCount', count);
  setText('partyPeak', peak.seats);
  setText('partyPeakDate', shortDate(peak.election.date));
  setText('partyLatest', latest.seats);
  setText('partyLatestDate', shortDate(latest.election.date));
}

// Bars: one bar per election, newest first. Clicking a bar opens that election.
function showPartyBars() {
  const line = state.partyLines[+$select('partySelect').value];
  const results = partyResults(line);
  const maxSeats = highest(results, 'seats').seats;

  setText('partyTitle', line.name);
  showStats(results.length, highest(results, 'seats'), results[0]);
  $('partyBars').replaceChildren(...results.map(r => seatBar({
    label: shortDate(r.election.date),
    list: r.list !== line.name ? r.list : null,
    seats: r.seats, maxSeats, electionIndex: r.index,
  })));
}

// Graph: seats over time, optionally compared with a second party.
function showPartyGraph() {
  const compareIndex = +$select('compareSelect').value;
  const lines = [state.partyLines[+$select('partySelect').value]];
  if (compareIndex >= 0) lines.push(state.partyLines[compareIndex]);
  const series = lines.map(line => partyResults(line).reverse()); // oldest first

  const { width: W, height: H, left, right, top, bottom, fromYear, toYear } = CHART;
  const maxSeats = Math.max(...series.flat().map(r => r.seats));
  const yMax = Math.max(20, Math.ceil(maxSeats / 20) * 20);
  /** @param {string} date */
  const x = date => left + (dateAsYear(date) - fromYear) / (toYear - fromYear) * (W - left - right);
  /** @param {number} year */
  const xYear = year => left + (year - fromYear) / (toYear - fromYear) * (W - left - right);
  /** @param {number} seats */
  const y = seats => top + (1 - seats / yMax) * (H - top - bottom);
  /** @type {Element[]} */
  const nodes = [];

  // Grid lines with seat labels, and year labels along the bottom.
  for (let k = 0; k <= 4; k++) {
    const v = yMax / 4 * k;
    nodes.push(svgElement('line', { class: 'grid', x1: left, x2: W - right, y1: y(v), y2: y(v) }));
    nodes.push(svgElement('text', { class: 'axis', x: left - 8, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 11 }, v));
  }
  for (let year = 1950; year <= 2020; year += 10) {
    nodes.push(svgElement('text', { class: 'axis', x: xYear(year), y: H - 12, 'text-anchor': 'middle', 'font-size': 11 }, year));
  }

  series.forEach((results, n) => {
    // Lines between elections; dashed when the party is missing from the election(s) in between.
    for (let i = 1; i < results.length; i++) {
      const a = results[i - 1], b = results[i];
      /** @type {Record<string, string | number>} */
      const attrs = { class: 'series' + n, x1: x(a.election.date), y1: y(a.seats), x2: x(b.election.date), y2: y(b.seats), 'stroke-width': 2.5 };
      if (b.index - a.index !== -1) attrs['stroke-dasharray'] = '5 5';
      nodes.push(svgElement('line', attrs));
    }
    // A dot per election, a bigger invisible circle that is easy to tap, and the seat count above it.
    results.forEach(r => {
      const cx = x(r.election.date), cy = y(r.seats);
      nodes.push(svgElement('circle', { class: 'dot' + n, cx, cy, r: 4.5 }));
      nodes.push(svgElement('circle', {
        class: 'hit', cx, cy, r: 13,
        'data-n': lines[n].name, 'data-l': r.list, 'data-d': r.election.date, 'data-s': r.seats,
      }));
      if (results.length <= 12) {
        nodes.push(svgElement('text', { class: 'value', x: cx, y: cy - 9, 'text-anchor': 'middle', 'font-size': 11 }, r.seats));
      }
    });
  });

  const main = series[0];
  setText('partyTitle', lines.map(l => l.name).join(' vs '));
  showStats(main.length, highest(main, 'seats'), main[main.length - 1]);
  $('chartPlot').replaceChildren(...nodes);
  $('legend').replaceChildren(...lines.map((l, n) => legendItem(l.name, n)));
  hideTooltip();
}

export function hideTooltip() {
  $('tip').hidden = true;
  $('ring').setAttribute('visibility', 'hidden');
}

/**
 * Shows the tooltip for the dot under the mouse (or tapped), or hides it anywhere else on the chart.
 * @param {Element} pointed
 */
export function updateTooltip(pointed) {
  if (!pointed.classList.contains('hit')) return hideTooltip();
  const target = /** @type {SVGElement} */ (pointed);

  const ring = $('ring'), tip = $('tip');
  ring.setAttribute('cx', target.getAttribute('cx') ?? '');
  ring.setAttribute('cy', target.getAttribute('cy') ?? '');
  ring.setAttribute('visibility', 'visible');

  // The dot's data, set in showPartyGraph: party line, list name, date and seats.
  const { n: party = '', l: list = '', d: date = '', s: seatText = '0' } = target.dataset;
  const seats = +seatText;
  setText('tipParty', party);
  $('tipListLine').hidden = list === party;
  setText('tipList', list);
  setText('tipDate', date);
  setText('tipSeats', seats);
  setText('tipPercent', seatPercent(seats));
  tip.hidden = false;

  // Centre the tooltip over the dot, keep it inside the chart, and flip it below the dot near the top.
  const wrap = $('chartWrap').getBoundingClientRect(), dot = target.getBoundingClientRect();
  const half = tip.offsetWidth / 2;
  const dotX = dot.left - wrap.left + dot.width / 2, dotY = dot.top - wrap.top + dot.height / 2;
  tip.style.left = Math.max(half, Math.min(wrap.width - half, dotX)) + 'px';
  const below = dotY - tip.offsetHeight - 14 < 0;
  tip.style.top = (below ? dotY + 14 : dotY - 14) + 'px';
  tip.style.transform = below ? 'translate(-50%,0)' : 'translate(-50%,-100%)';
}
