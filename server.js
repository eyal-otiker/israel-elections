// Small web server: serves the page and reads election data from MongoDB.
const path = require('path');
const express = require('express');
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const dbName = process.env.MONGODB_DB || 'israel_elections';
const port = process.env.PORT || 3000;

const app = express();
const client = new MongoClient(uri);
const db = () => client.db(dbName);

// Wraps a route so any database error becomes a 500 response.
const route = handler => async (req, res) => {
  try {
    await handler(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
};

// All elections, newest first.
app.get('/api/elections', route(async (req, res) => {
  res.json(await db().collection('elections').find({}).sort({ knesset: -1 }).toArray());
}));

// One election by Knesset number.
app.get('/api/elections/:knesset', route(async (req, res) => {
  const doc = await db().collection('elections').findOne({ _id: Number(req.params.knesset) });
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
}));

// Party lines that the "By party" view groups together (e.g. Mapai → Alignment → Labor).
app.get('/api/party-groups', route(async (req, res) => {
  res.json(await db().collection('partyGroups').find({}).sort({ order: 1 }).toArray());
}));

app.use(express.static(path.join(__dirname, 'public')));

client.connect().then(() => {
  app.listen(port, () => console.log(`Open http://localhost:${port}`));
}).catch(err => { console.error('Could not connect to MongoDB:', err.message); process.exit(1); });
