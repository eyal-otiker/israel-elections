// Loads the JSON files in data/ into MongoDB (safe to run again: it upserts by _id).
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const dbName = process.env.MONGODB_DB || 'israel_elections';

// collection name → file in data/
const SOURCES = {
  elections: 'elections.json',
  partyGroups: 'party-groups.json',
};

(async () => {
  const client = new MongoClient(uri);
  await client.connect();
  for (const [collection, file] of Object.entries(SOURCES)) {
    const docs = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', file), 'utf8'));
    const result = await client.db(dbName).collection(collection).bulkWrite(
      docs.map(d => ({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } }))
    );
    console.log(`${collection}: ${result.upsertedCount} inserted, ${result.modifiedCount} updated, ${docs.length} total.`);
  }
  await client.close();
})().catch(err => { console.error(err); process.exit(1); });
