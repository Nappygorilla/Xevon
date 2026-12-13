const fs = require("node:fs");
const path = require("node:path");
const config = require("./config");

function statusPath(name) {
  return path.join(config.dataDir, `bot-status-${name}.json`);
}

function writeBotStatus(name, data) {
  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    const target = statusPath(name);
    const temp = `${target}.${process.pid}.tmp`;
    fs.writeFileSync(
      temp,
      JSON.stringify({ ...data, updatedAt: new Date().toISOString() }, null, 2),
    );
    fs.renameSync(temp, target);
  } catch (error) {
    console.error(`Status write failed for ${name}:`, error.message);
  }
}

function readBotStatus(name) {
  try {
    return JSON.parse(fs.readFileSync(statusPath(name), "utf8"));
  } catch (error) {
    return null;
  }
}

function isFresh(entry, maxAgeMs = 150000) {
  if (!entry || !entry.updatedAt) return false;
  const age = Date.now() - new Date(entry.updatedAt).getTime();
  return Number.isFinite(age) && age >= 0 && age < maxAgeMs;
}

module.exports = { writeBotStatus, readBotStatus, isFresh };
