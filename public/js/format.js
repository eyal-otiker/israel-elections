// Numbers, dates and election rules. No page access here.

export const TOTAL_SEATS = 120;
export const MAJORITY = 61;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

/** @param {number} x */
export const whole = x => Math.round(x).toLocaleString('en-US');                 // 44873.4 → "44,873"
/** @param {number} x */
export const twoDecimals = x =>
  x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** @param {number} seats */
export const seatPercent = seats => (seats / TOTAL_SEATS * 100).toFixed(1);      // 27 → "22.5"
/** @param {string} s */
export const parseCount = s => +String(s).replace(/[^\d]/g, '');                 // "5,691,426" → 5691426

/**
 * Adds up one number field of every item: sum(lists, 'votes').
 * @template T
 * @param {T[]} items
 * @param {keyof T} key   A field that holds a number
 * @returns {number}
 */
export const sum = (items, key) => items.reduce((total, item) => total + /** @type {number} */ (item[key]), 0);

/** @param {string} date */
export const shortDate = date => date.replace(/ \d+,/, '');                     // "October 27, 2026" → "October 2026"
/** @param {string} date */
export const dateAsYear = date =>                                                // "October 27, 2026" → 2026.75
  +(/** @type {RegExpMatchArray} */ (date.match(/\d{4}/)))[0] + MONTHS.indexOf(date.split(' ')[0]) / 12;

/**
 * 1 → "1st", 22 → "22nd", 26 → "26th"
 * @param {number} n
 */
export function ordinal(n) {
  const suffix = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
}

/**
 * Electoral threshold (% of valid votes) in force at each Knesset election.
 * @param {number} knesset
 */
export function thresholdPercent(knesset) {
  if (knesset <= 12) return 1;
  if (knesset <= 16) return 1.5;
  if (knesset <= 19) return 2;
  return 3.25;
}

/**
 * The item with the highest `key`; on a tie the earlier item wins.
 * @template T
 * @param {T[]} items
 * @param {keyof T} key   A field that holds a number
 * @returns {T}
 */
export const highest = (items, key) => items.reduce((best, item) => (item[key] > best[key] ? item : best));
