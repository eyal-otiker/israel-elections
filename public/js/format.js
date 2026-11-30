// Numbers, dates and election rules. No page access here.

export const TOTAL_SEATS = 120;
export const MAJORITY = 61;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

export const whole = x => Math.round(x).toLocaleString('en-US');                 // 44873.4 → "44,873"
export const twoDecimals = x =>
  x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const seatPercent = seats => (seats / TOTAL_SEATS * 100).toFixed(1);      // 27 → "22.5"
export const parseCount = s => +String(s).replace(/[^\d]/g, '');                 // "5,691,426" → 5691426
export const sum = (items, key) => items.reduce((total, item) => total + item[key], 0);
export const shortDate = date => date.replace(/ \d+,/, '');                     // "October 27, 2026" → "October 2026"
export const dateAsYear = date =>                                                // "October 27, 2026" → 2026.75
  +date.match(/\d{4}/)[0] + MONTHS.indexOf(date.split(' ')[0]) / 12;

// 1 → "1st", 22 → "22nd", 26 → "26th"
export function ordinal(n) {
  const suffix = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
}

// Electoral threshold (% of valid votes) in force at each Knesset election.
export function thresholdPercent(knesset) {
  if (knesset <= 12) return 1;
  if (knesset <= 16) return 1.5;
  if (knesset <= 19) return 2;
  return 3.25;
}

// The item with the highest `key`; on a tie the earlier item wins.
export const highest = (items, key) => items.reduce((best, item) => (item[key] > best[key] ? item : best));
