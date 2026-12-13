const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const config = require("./config");
const db = require("./db");

const useMongo = Boolean(config.mongodbUri);

function ensureDataDir() {
  fs.mkdirSync(config.dataDir, { recursive: true });
}

function filePath(name) {
  return path.join(config.dataDir, name);
}

function readJson(name, fallback) {
  ensureDataDir();
  try {
    return JSON.parse(fs.readFileSync(filePath(name), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(`Could not read ${name}:`, error.message);
    }
    return fallback;
  }
}

function writeJson(name, value) {
  ensureDataDir();
  const target = filePath(name);
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2));
  fs.renameSync(temp, target);
}

function emptyKeys() {
  return { keys: [] };
}

function loadKeys() {
  const data = readJson("keys.json", emptyKeys());
  if (!Array.isArray(data.keys)) data.keys = [];
  return data;
}

function saveKeys(data) {
  writeJson("keys.json", data);
}

function loadTickets() {
  const data = readJson("tickets.json", { counter: 0, open: {} });
  if (!data.open || typeof data.open !== "object") data.open = {};
  if (!Number.isFinite(data.counter)) data.counter = 0;
  return data;
}

function saveTickets(data) {
  writeJson("tickets.json", data);
}

function loadWarnings() {
  const data = readJson("warnings.json", { warnings: [] });
  if (!Array.isArray(data.warnings)) data.warnings = [];
  return data;
}

function saveWarnings(data) {
  writeJson("warnings.json", data);
}

function loadUpdates() {
  const data = readJson("updates.json", { updates: [] });
  if (!Array.isArray(data.updates)) data.updates = [];
  return data;
}

function saveUpdates(data) {
  writeJson("updates.json", data);
}

const jsonStore = {
  nextTicketId() {
    const data = loadTickets();
    data.counter += 1;
    saveTickets(data);
    return data.counter;
  },
  addTicket(channelId, ticket) {
    const data = loadTickets();
    data.open[channelId] = ticket;
    saveTickets(data);
    return ticket;
  },
  getTicket(channelId) {
    return loadTickets().open[channelId] || null;
  },
  updateTicket(channelId, patch) {
    const data = loadTickets();
    if (!data.open[channelId]) return null;
    data.open[channelId] = { ...data.open[channelId], ...patch };
    saveTickets(data);
    return data.open[channelId];
  },
  removeTicket(channelId) {
    const data = loadTickets();
    delete data.open[channelId];
    saveTickets(data);
  },
  addKey(record) {
    const data = loadKeys();
    data.keys.unshift(record);
    saveKeys(data);
    return record;
  },
  findKey(hash) {
    return loadKeys().keys.find((entry) => entry.hash === hash) || null;
  },
  redeemKey(hash, userId) {
    const data = loadKeys();
    const entry = data.keys.find((key) => key.hash === hash);
    if (!entry || entry.redeemedBy) return null;
    entry.redeemedBy = userId;
    entry.redeemedAt = new Date().toISOString();
    saveKeys(data);
    return entry;
  },
  listKeys(limit = 10) {
    return loadKeys().keys.slice(0, Math.max(1, limit));
  },
  addWarning(warning) {
    const data = loadWarnings();
    data.warnings.unshift(warning);
    saveWarnings(data);
    return warning;
  },
  getWarnings(userId) {
    return loadWarnings().warnings.filter((warning) => warning.userId === userId);
  },
  clearWarnings(userId) {
    const data = loadWarnings();
    const before = data.warnings.length;
    data.warnings = data.warnings.filter((warning) => warning.userId !== userId);
    saveWarnings(data);
    return before - data.warnings.length;
  },
  addUpdate(update) {
    const data = loadUpdates();
    const record = {
      ...update,
      id: update.id || randomUUID(),
      createdAt: update.createdAt || new Date().toISOString(),
    };
    data.updates.unshift(record);
    saveUpdates(data);
    return record;
  },
  listUpdates(limit = 8, type = null) {
    const updates = loadUpdates().updates;
    return updates.filter((update) => !type || update.type === type).slice(0, Math.max(1, limit));
  },
  getLatestStatus() {
    return loadUpdates().updates.find((update) => update.type === "status") || null;
  },
  getStats() {
    const keys = loadKeys().keys;
    const tickets = loadTickets();
    const warnings = loadWarnings().warnings;
    const updates = loadUpdates().updates;
    return {
      keys: {
        total: keys.length,
        unused: keys.filter((key) => !key.redeemedBy).length,
        redeemed: keys.filter((key) => Boolean(key.redeemedBy)).length,
      },
      tickets: { open: Object.keys(tickets.open).length },
      warnings: warnings.length,
      updates: updates.length,
    };
  },
};

function mongo() {
  return db.getDb();
}

const mongoStore = {
  async nextTicketId() {
    const result = await mongo()
      .collection("counters")
      .findOneAndUpdate(
        { _id: "tickets" },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: "after" },
      );
    return result?.seq || 1;
  },
  async addTicket(channelId, ticket) {
    await mongo().collection("tickets").insertOne({ _id: channelId, ...ticket });
    return ticket;
  },
  async getTicket(channelId) {
    return mongo().collection("tickets").findOne({ _id: channelId });
  },
  async updateTicket(channelId, patch) {
    return mongo()
      .collection("tickets")
      .findOneAndUpdate({ _id: channelId }, { $set: patch }, { returnDocument: "after" });
  },
  async removeTicket(channelId) {
    await mongo().collection("tickets").deleteOne({ _id: channelId });
  },
  async addKey(record) {
    await mongo().collection("keys").insertOne({ _id: record.hash, ...record });
    return record;
  },
  async findKey(hash) {
    return mongo().collection("keys").findOne({ _id: hash });
  },
  async redeemKey(hash, userId) {
    return mongo()
      .collection("keys")
      .findOneAndUpdate(
        { _id: hash, redeemedBy: null },
        { $set: { redeemedBy: userId, redeemedAt: new Date().toISOString() } },
        { returnDocument: "after" },
      );
  },
  async listKeys(limit = 10) {
    return mongo()
      .collection("keys")
      .find({})
      .sort({ createdAt: -1 })
      .limit(Math.max(1, limit))
      .toArray();
  },
  async addWarning(warning) {
    await mongo().collection("warnings").insertOne({ _id: warning.id, ...warning });
    return warning;
  },
  async getWarnings(userId) {
    return mongo()
      .collection("warnings")
      .find({ userId })
      .sort({ createdAt: -1 })
      .toArray();
  },
  async clearWarnings(userId) {
    const result = await mongo().collection("warnings").deleteMany({ userId });
    return result.deletedCount;
  },
  async addUpdate(update) {
    const record = {
      ...update,
      id: update.id || randomUUID(),
      createdAt: update.createdAt || new Date().toISOString(),
    };
    await mongo().collection("updates").insertOne({ _id: record.id, ...record });
    return record;
  },
  async listUpdates(limit = 8, type = null) {
    const query = type ? { type } : {};
    return mongo()
      .collection("updates")
      .find(query)
      .sort({ createdAt: -1 })
      .limit(Math.max(1, limit))
      .toArray();
  },
  async getLatestStatus() {
    return mongo()
      .collection("updates")
      .findOne({ type: "status" }, { sort: { createdAt: -1 } });
  },
  async getStats() {
    const database = mongo();
    const [total, unused, redeemed, open, warnings, updates] = await Promise.all([
      database.collection("keys").countDocuments(),
      database.collection("keys").countDocuments({ redeemedBy: null }),
      database.collection("keys").countDocuments({ redeemedBy: { $ne: null } }),
      database.collection("tickets").countDocuments({}),
      database.collection("warnings").countDocuments(),
      database.collection("updates").countDocuments(),
    ]);
    return {
      keys: { total, unused, redeemed },
      tickets: { open },
      warnings,
      updates,
    };
  },
};

const store = useMongo ? mongoStore : jsonStore;

module.exports = { ...store, backend: useMongo ? "mongodb" : "json" };
