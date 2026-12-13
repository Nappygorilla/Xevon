const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
require("./lib/env");
const config = require("./lib/config");
const db = require("./lib/db");
const store = require("./lib/store");
const { generateKey, hashKey, makeKeyRecord } = require("./lib/keys");
const { cleanToken, TOKEN_PATTERN, verifyToken } = require("./lib/workink");
const { startBots, stopBots, getBotStatus } = require("./lib/botRunner");

const pkg = require("./package.json");
const startedAt = new Date();
const page = fs.readFileSync(path.join(__dirname, "public", "index.html"), "utf8");
let server = null;
let botsStarted = false;

const freeKeyState = { inFlight: new Set(), used: new Set(), byIp: new Map() };
const FREE_KEY_WINDOW_MS = 60 * 60 * 1000;
const FREE_KEY_PER_IP = 5;

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || req.socket.remoteAddress || "unknown";
}

function allowFreeKey(ip) {
  const now = Date.now();
  const entry = freeKeyState.byIp.get(ip);
  if (!entry || now - entry.start >= FREE_KEY_WINDOW_MS) {
    freeKeyState.byIp.set(ip, { start: now, count: 1 });
    return true;
  }
  if (entry.count >= FREE_KEY_PER_IP) return false;
  entry.count += 1;
  return true;
}

function readJsonBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"] || 0);
    if (declared > limit) {
      reject(Object.assign(new Error("Body too large"), { statusCode: 413 }));
      return;
    }
    let body = "";
    let failed = false;
    req.on("data", (chunk) => {
      if (failed) return;
      body += chunk;
      if (body.length > limit) {
        failed = true;
        reject(Object.assign(new Error("Body too large"), { statusCode: 413 }));
      }
    });
    req.on("end", () => {
      if (failed) return;
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(Object.assign(new Error("Invalid JSON"), { statusCode: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function json(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(body);
}

function publicUpdate(update) {
  if (!update) return null;
  return {
    id: update.id || update._id || null,
    type: update.type || null,
    title: update.title || null,
    body: update.body || null,
    link: update.link || null,
    state: update.state || null,
    message: update.message || null,
    channel: update.channel || null,
    createdAt: update.createdAt || null,
  };
}

function readiness(bots, database) {
  const databaseReady = database.configured ? database.connected : true;
  const botsReady = Object.values(bots).every((bot) => bot.configured && bot.online);
  return { ready: databaseReady && botsReady, databaseReady, botsReady };
}

function healthPayload() {
  const bots = getBotStatus();
  const database = { ...db.status(), store: store.backend };
  const state = readiness(bots, database);
  return {
    status: state.ready ? "ok" : "degraded",
    ready: state.ready,
    service: "xevon-backend",
    uptimeSeconds: Math.round(process.uptime()),
    bots,
    database,
    readiness: state,
  };
}

async function getStatusPayload() {
  const bots = getBotStatus();
  const database = { ...db.status(), store: store.backend };
  const state = readiness(bots, database);
  let stats = null;
  let latestStatus = null;
  let storeError = null;
  try {
    [stats, latestStatus] = await Promise.all([
      store.getStats(),
      store.getLatestStatus(),
    ]);
  } catch (error) {
    console.error("Status store read failed:", error.message);
    storeError = "Store unavailable";
  }
  return {
    ok: !storeError,
    ready: state.ready,
    service: "xevon-backend",
    version: pkg.version,
    site: config.siteUrl,
    discordInvite: config.discordInvite,
    uptimeSeconds: Math.round(process.uptime()),
    startedAt: startedAt.toISOString(),
    bots,
    database,
    stats,
    latestStatus: publicUpdate(latestStatus),
    storeError,
  };
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    });
    res.end();
    return;
  }

  if (url.pathname === "/api/keys/free") {
    if (req.method !== "POST") {
      json(res, 405, { ok: false, error: "Use POST." });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (error) {
      json(res, error.statusCode || 400, { ok: false, error: "Send a JSON body with a token." });
      return;
    }
    const token = cleanToken(body.token);
    if (!TOKEN_PATTERN.test(token)) {
      json(res, 400, { ok: false, error: "The step token is missing or wrong." });
      return;
    }
    if (freeKeyState.inFlight.has(token) || freeKeyState.used.has(token)) {
      json(res, 409, { ok: false, error: "This step was already used. Start again." });
      return;
    }
    if (!allowFreeKey(clientIp(req))) {
      json(res, 429, { ok: false, error: "Too many keys. Try again in an hour." });
      return;
    }
    freeKeyState.inFlight.add(token);
    try {
      const check = await verifyToken(token);
      if (!check.valid) {
        json(res, 400, { ok: false, error: "The step is not complete. Start again." });
        return;
      }
      const key = generateKey(config.keyPrefix);
      const record = makeKeyRecord(key, { createdBy: "work.ink", note: "Free key via Work.ink" });
      await store.addKey(record);
      freeKeyState.used.add(token);
      if (freeKeyState.used.size > 5000) freeKeyState.used.clear();
      json(res, 200, { ok: true, key, prefix: record.prefix });
    } catch (error) {
      console.error("Free key failed:", error.message);
      json(res, 500, { ok: false, error: "The key could not be made. Try again." });
    } finally {
      freeKeyState.inFlight.delete(token);
    }
    return;
  }

  if (req.method !== "GET") {
    json(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }

  if (url.pathname === "/") {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(page);
    return;
  }

  if (url.pathname === "/health") {
    const payload = healthPayload();
    const strict = url.searchParams.get("strict") === "1";
    json(res, strict && !payload.ready ? 503 : 200, payload);
    return;
  }

  if (url.pathname === "/api/status") {
    json(res, 200, await getStatusPayload());
    return;
  }

  if (url.pathname === "/api/updates") {
    const requested = Number.parseInt(url.searchParams.get("limit") || "8", 10);
    const limit = Math.min(20, Math.max(1, Number.isFinite(requested) ? requested : 8));
    const type = url.searchParams.get("type");
    const updates = (await store.listUpdates(limit, type || null)).map(publicUpdate);
    json(res, 200, { ok: true, updates });
    return;
  }

  if (url.pathname === "/api/keys/check") {
    const key = (url.searchParams.get("key") || "").trim();
    if (!key) {
      json(res, 400, { ok: false, valid: false, error: "Add ?key=YOUR-KEY" });
      return;
    }
    const record = await store.findKey(hashKey(key));
    json(res, 200, {
      ok: true,
      valid: Boolean(record),
      redeemed: Boolean(record?.redeemedBy),
      prefix: record?.prefix || null,
    });
    return;
  }

  if (url.pathname === "/api/site") {
    const [latestStatus, updates] = await Promise.all([
      store.getLatestStatus(),
      store.listUpdates(3, "update"),
    ]);
    json(res, 200, {
      ok: true,
      site: config.siteUrl,
      discordInvite: config.discordInvite,
      latestStatus: publicUpdate(latestStatus),
      updates: updates.map(publicUpdate),
    });
    return;
  }

  json(res, 404, { ok: false, error: "Not found" });
}

function startSelfPing() {
  if (!config.autoPing) return;
  const base = process.env.RENDER_EXTERNAL_URL;
  if (!base) return;
  const url = `${base.replace(/\/+$/, "")}/health`;
  const timer = setInterval(async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) console.error(`Self-ping returned ${response.status}`);
    } catch (error) {
      console.error("Self-ping failed:", error.message);
    }
  }, config.autoPingSeconds * 1000);
  timer.unref();
  console.log(`Self-ping every ${config.autoPingSeconds}s: ${url}`);
}

function shutdown(signal) {
  console.log(`${signal} received. Stopping bots and server.`);
  stopBots();
  if (!server) {
    process.exit(0);
    return;
  }
  server.close(async () => {
    await db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 8000).unref();
}

function startBotsOnce() {
  if (botsStarted) return;
  botsStarted = true;
  startBots();
}

async function ensureDatabase() {
  const database = await db.connect().catch((error) => {
    console.error("Database connection failed:", error.message);
    return null;
  });
  if (database) {
    console.log(`MongoDB connected: ${config.mongodbDb}`);
    startBotsOnce();
    return;
  }
  if (!config.mongodbUri) {
    startBotsOnce();
    return;
  }
  console.error("MongoDB is not connected. Bots wait for the database.");
  setTimeout(ensureDatabase, 30000).unref();
}

async function main() {
  await ensureDatabase();
  server = http.createServer((req, res) => {
    route(req, res).catch((error) => {
      console.error("Request failed:", error);
      if (!res.headersSent) json(res, 500, { ok: false, error: "Server error" });
    });
  });
  server.listen(config.port, "0.0.0.0", () => {
    console.log(`Xevon backend listening on port ${config.port}`);
    startSelfPing();
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

main().catch((error) => {
  console.error("Backend failed:", error);
  process.exit(1);
});
