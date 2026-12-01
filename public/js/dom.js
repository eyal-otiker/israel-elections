// Small helpers for filling in the page. The markup itself lives in index.html.
import { seatPercent } from './format.js';

/**
 * The element with this id.
 * @param {string} id
 * @returns {HTMLElement}
 */
export const $ = id => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * A <select> or <button> by id, typed so `.value` / `.disabled` are known.
 * @param {string} id
 */
export const $select = id => /** @type {HTMLSelectElement} */ ($(id));
/** @param {string} id */
export const $button = id => /** @type {HTMLButtonElement} */ ($(id));

/**
 * @param {string} id
 * @param {string | number} text
 */
export const setText = (id, text) => { $(id).textContent = String(text); };

/**
 * A copy of a <template> from index.html.
 * @param {string} id
 * @returns {HTMLElement}
 */
const fromTemplate = id => {
  const template = /** @type {HTMLTemplateElement} */ ($(id));
  return /** @type {HTMLElement} */ (/** @type {Element} */ (template.content.firstElementChild).cloneNode(true));
};

/**
 * An element inside `parent`, found by CSS selector.
 * @param {HTMLElement} parent
 * @param {string} selector
 */
const find = (parent, selector) => /** @type {HTMLElement} */ (parent.querySelector(selector));

/**
 * A "label ........ value" row.
 * @param {string} label
 * @param {string} value
 */
export function labelRow(label, value) {
  const row = fromTemplate('rowTemplate');
  row.children[0].textContent = label;
  row.children[1].textContent = value;
  return row;
}

/**
 * @typedef {object} SeatBarOptions
 * @property {string} label
 * @property {string | null} [list]         Small text under the label
 * @property {number} seats
 * @property {number} maxSeats              The longest bar's seats
 * @property {boolean} [first]              Colour it as the largest party
 * @property {number} [electionIndex]       Makes the row a link to that election
 */

/**
 * One horizontal seat bar.
 * @param {SeatBarOptions} options
 */
export function seatBar({ label, list, seats, maxSeats, first = false, electionIndex }) {
  const bar = fromTemplate('barTemplate');
  find(bar, '.bar-label').textContent = label;
  if (list) {
    const small = find(bar, '.list');
    small.textContent = list;
    small.hidden = false;
  }
  find(bar, '.fill').style.width = (seats / maxSeats * 100) + '%';
  find(bar, '.bar-seats').textContent = String(seats);
  find(bar, '.bar-percent').textContent = seatPercent(seats) + '%';
  bar.classList.toggle('first', first);
  if (electionIndex !== undefined) {
    bar.classList.add('link');
    bar.dataset.i = String(electionIndex);
  }
  return bar;
}

/**
 * A legend entry for graph series number `n`.
 * @param {string} name
 * @param {number} n
 */
export function legendItem(name, n) {
  const item = fromTemplate('legendTemplate');
  find(item, 'i').className = 'key' + n;
  find(item, '.legend-name').textContent = name;
  return item;
}

/**
 * An SVG element, e.g. svgElement('line', { x1: 0, y1: 0, ... }).
 * @param {string} tag
 * @param {Record<string, string | number>} attrs
 * @param {string | number} [text]
 */
export function svgElement(tag, attrs, text) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  if (text !== undefined) el.textContent = String(text);
  return el;
}
