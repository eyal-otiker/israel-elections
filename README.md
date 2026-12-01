# Israel election results (MongoDB version)

The page gets all its data from MongoDB through the server. Nothing about the elections is
written into the page itself.

## Files

| File | What it is |
| --- | --- |
| `server.js` | Web server: serves `public/` and the API below |
| `seed.js` | Loads the JSON files in `data/` into MongoDB (`npm run seed`) |
| `build-offline.js` | Writes `public/data.js`, the offline copy (`npm run build:offline`) |
| `data/elections.json` | One document per election → collection `elections` |
| `data/party-groups.json` | Party lines the "By party" view groups together → collection `partyGroups` |
| `public/index.html` | All the page's HTML, including `<template>`s for repeated rows |
| `public/style.css` | All the styles (light and dark) |
| `public/js/main.js` | Entry point: loads the data, fills the pickers, connects the buttons |
| `public/js/election-view.js` | The "By election" view |
| `public/js/party-view.js` | The "By party" view (bars and graph) |
| `public/js/bader-ofer.js` | The seat calculation: Bader-Ofer (1973 on) and Hagenbach-Bischoff (1949) |
| `public/js/largest-remainder.js` | The seat calculation used from 1951 to 1969 |
| `public/js/units.js` | Steps every seat calculation shares (lists, agreement pairs) |
| `public/js/types.js` | Shared data types (JSDoc only) |
| `public/js/format.js` | Number/date formatting and election rules |
| `public/js/dom.js` | Helpers that fill the page from the templates |
| `public/js/state.js` | Data shared by the views |
| `public/data.js` | Generated offline copy, used only when the API can't be reached |

The JavaScript never builds HTML or CSS: it only fills in text and shows or hides parts of
`index.html`. All styling is in `style.css`: the JavaScript never sets a style. (Seat bars are
`<meter>` elements, given only a value and a maximum.) The page uses JavaScript modules, so it must be opened through a web server
(`npm start`), not by double-clicking `index.html`.

API: `/api/elections`, `/api/elections/:knesset`, `/api/party-groups`.

## Run it

1. Install Node.js 18+ and MongoDB (or use a MongoDB Atlas connection string).
2. `npm install`
3. Put the data in the database (safe to run again):
   `MONGODB_URI="mongodb://localhost:27017" npm run seed`
4. `MONGODB_URI="mongodb://localhost:27017" npm start`
5. Open http://localhost:3000. The subtitle says "Data source: MongoDB" when the data came from the database.

Optional variables: `MONGODB_DB` (default `israel_elections`), `PORT` (default 3000).
Keep the connection string on the server only. Never put it in the HTML.

## Election document (`_id` = Knesset number)

```
{ _id: 25, knesset: 25, date: "November 1, 2022", turnout: "70.6%",
  validVotes: "4,763,964", registeredVoters: "6,788,804", partial: false,
  seats: [ { party: "Likud", seats: 32 }, ... ],
  counting: {                       // the vote counts behind the seat calculation
    method: "largest-remainder",    // optional: "hagenbach-bischoff" (1949), "largest-remainder" (1951–1969);
                                    //   left out = Bader-Ofer (1973 on)
    validVotes: 4764742,
    lists: [ { party: "Likud", votes: 1115336 }, ... ],   // lists that passed the threshold
                                    //   (add candidates: 1 when a list had fewer candidates than seats won)
    agreements: [ ["Likud", "Religious Zionism"], ... ],  // surplus-vote agreements
    note: "...", source: "..." } }
```

## Party group document

```
{ _id: "likud", order: 1, name: "Likud (including joint lists)",
  members: ["Likud", "Likud–Yisrael Beiteinu", "Likud–Gesher–Tzomet"] }
```

## Adding or changing data

1. Edit the files in `data/` (or the documents in MongoDB directly).
2. `npm run seed` to put the files into MongoDB.
3. `npm run build:offline` to refresh the offline copy.

`counting` is what drives the three-level seat calculation and the "votes under the threshold"
total. The page works them out from `counting.lists`, `counting.agreements` and
`counting.validVotes`, so nothing else needs to be calculated by hand.
