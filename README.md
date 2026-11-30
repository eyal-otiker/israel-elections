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
| `public/index.html` | Page layout only |
| `public/style.css` | Styles (light and dark) |
| `public/app.js` | Loads the data and draws the page, including the Bader-Ofer seat calculation |
| `public/data.js` | Generated offline copy, used only when the server can't be reached |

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
  validVotes: "4,763,964", registeredVoters: "6,788,804", outcome: "...", partial: false,
  seats: [ { party: "Likud", seats: 32 }, ... ],
  blocs: [ { name: "Netanyahu bloc", seats: 53 }, ... ],   // optional: shown as "Bloc math"
  counting: {                       // only for elections with full vote data
    validVotes: 4764742,
    lists: [ { party: "Likud", votes: 1115336 }, ... ],   // lists that passed the threshold
    agreements: [ ["Likud", "Religious Zionism"], ... ],  // surplus-vote agreements
    missedThreshold: [ { party: "Yachad", votes: 125158 }, ... ],  // optional: each list under the threshold
    missedThresholdNote: "...",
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
figures. The page works them out from `counting.lists`, `counting.agreements` and
`counting.validVotes`, so nothing else needs to be calculated by hand.
