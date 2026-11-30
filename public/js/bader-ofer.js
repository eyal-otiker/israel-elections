// The Bader-Ofer method: how Knesset seats are divided between the lists.
import { TOTAL_SEATS, sum } from './format.js';

// Repeats the official seat allocation from the vote counts.
//   counting: { lists: [{party, votes}], agreements: [[partyA, partyB]] }
// Returns every intermediate step so the page can show it.
export function baderOfer(counting) {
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
