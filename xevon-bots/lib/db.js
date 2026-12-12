const { MongoClient } = require("mongodb");
const config = require("./config");

let client = null;
let database = null;
let connected = false;
let lastError = null;

async function connect() {
  if (!config.mongodbUri) return null;
  if (database) return database;
  if (!client) {
    client = new MongoClient(config.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
  }
  try {
    await client.connect();
    database = client.db(config.mongodbDb);
    await database.command({ ping: 1 });
    await Promise.all([
      database.collection("warnings").createIndex({ userId: 1, createdAt: -1 }),
      database.collection("updates").createIndex({ createdAt: -1 }),
      database.collection("updates").createIndex({ type: 1, createdAt: -1 }),
      database.collection("tickets").createIndex({ userId: 1 }),
      database.collection("keys").createIndex({ redeemedBy: 1 }),
    ]);
    connected = true;
    lastError = null;
    return database;
  } catch (error) {
    connected = false;
    lastError = error.message;
    throw error;
  }
}

function getDb() {
  if (!database) throw new Error("MongoDB is not connected");
  return database;
}

function status() {
  return {
    configured: Boolean(config.mongodbUri),
    connected,
    database: config.mongodbUri ? config.mongodbDb : null,
    error: lastError ? "Connection failed" : null,
  };
}

async function close() {
  connected = false;
  database = null;
  if (client) {
    const current = client;
    client = null;
    await current.close().catch(() => {});
  }
}

module.exports = { connect, getDb, status, close };
