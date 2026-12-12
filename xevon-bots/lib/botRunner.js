const { spawn } = require("node:child_process");
const path = require("node:path");
const config = require("./config");
const status = require("./status");

const definitions = {
  support: {
    name: "Xevon Support",
    script: path.join(__dirname, "..", "support", "index.js"),
    token: config.supportToken,
  },
  mod: {
    name: "Xevon Guard",
    script: path.join(__dirname, "..", "mod", "index.js"),
    token: config.modToken,
  },
};

const records = new Map();
let stopping = false;

function startOne(key) {
  const definition = definitions[key];
  if (!definition) return;
  let record = records.get(key);
  if (!record) {
    record = { restarts: 0, child: null, startedAt: null, lastExit: null };
    records.set(key, record);
  }
  if (!definition.token) {
    status.writeBotStatus(key, { state: "not_configured" });
    return;
  }
  if (record.child) return;

  const child = spawn(process.execPath, [definition.script], {
    cwd: path.join(__dirname, ".."),
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  record.child = child;
  record.startedAt = new Date().toISOString();
  status.writeBotStatus(key, { state: "starting" });

  child.stdout.on("data", (data) => process.stdout.write(`[${key}] ${data}`));
  child.stderr.on("data", (data) => process.stderr.write(`[${key}] ${data}`));

  let settled = false;
  const settle = (state, extra = {}) => {
    if (settled) return;
    settled = true;
    if (record.child === child) record.child = null;
    record.lastExit = { ...extra, at: new Date().toISOString() };
    status.writeBotStatus(key, { state, ...extra });
    if (stopping) return;
    record.restarts += 1;
    console.error(`[${key}] stopped (${state}); restarting in 15s`);
    setTimeout(() => startOne(key), 15000).unref();
  };

  child.on("error", (error) => {
    console.error(`[${key}] process error:`, error.message);
    settle("process_error", { error: error.message });
  });

  child.on("exit", (code, signal) => settle("offline", { code, signal }));
}

function startBots() {
  for (const key of Object.keys(definitions)) startOne(key);
}

function stopBots() {
  stopping = true;
  for (const record of records.values()) {
    if (record.child) record.child.kill("SIGTERM");
  }
}

function getBotStatus() {
  const result = {};
  for (const [key, definition] of Object.entries(definitions)) {
    const record = records.get(key);
    const entry = status.readBotStatus(key);
    const online = Boolean(
      record?.child && entry?.state === "online" && status.isFresh(entry),
    );
    result[key] = {
      name: definition.name,
      configured: Boolean(definition.token),
      running: Boolean(record?.child),
      online,
      restarts: record?.restarts || 0,
      startedAt: record?.startedAt || null,
      lastExit: record?.lastExit || null,
      tag: entry?.tag || null,
      members: entry?.members ?? null,
      updatedAt: entry?.updatedAt || null,
    };
  }
  return result;
}

module.exports = { startBots, stopBots, getBotStatus };
