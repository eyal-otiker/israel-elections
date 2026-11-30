// Small helpers for filling in the page. The markup itself lives in index.html.
import { seatPercent } from './format.js';

export const $ = id => document.getElementById(id);
export const setText = (id, text) => { $(id).textContent = text; };

// A copy of a <template> from index.html.
const fromTemplate = id => $(id).content.firstElementChild.cloneNode(true);

// A "label ........ value" row.
export function labelRow(label, value) {
  const row = fromTemplate('rowTemplate');
  row.children[0].textContent = label;
  row.children[1].textContent = value;
  return row;
}

// One horizontal seat bar.
//   list:          small text under the label (optional)
//   first:         colour it as the largest party
//   electionIndex: makes the row a link to that election
export function seatBar({ label, list, seats, maxSeats, first = false, electionIndex }) {
  const bar = fromTemplate('barTemplate');
  bar.querySelector('.bar-label').textContent = label;
  if (list) {
    const small = bar.querySelector('.list');
    small.textContent = list;
    small.hidden = false;
  }
  bar.querySelector('.fill').style.width = (seats / maxSeats * 100) + '%';
  bar.querySelector('.bar-seats').textContent = seats;
  bar.querySelector('.bar-percent').textContent = seatPercent(seats) + '%';
  bar.classList.toggle('first', first);
  if (electionIndex !== undefined) {
    bar.classList.add('link');
    bar.dataset.i = electionIndex;
  }
  return bar;
}

// A legend entry for graph series number `n`.
export function legendItem(name, n) {
  const item = fromTemplate('legendTemplate');
  item.querySelector('i').className = 'key' + n;
  item.querySelector('.legend-name').textContent = name;
  return item;
}

// An SVG element, e.g. svgElement('line', { x1: 0, y1: 0, ... }).
export function svgElement(tag, attrs, text) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  if (text !== undefined) el.textContent = text;
  return el;
}
