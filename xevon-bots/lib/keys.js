const crypto = require("node:crypto");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomGroup() {
  let group = "";
  for (let index = 0; index < 4; index += 1) {
    group += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return group;
}

function normalizeKey(key) {
  return String(key || "").trim().toUpperCase();
}

function generateKey(prefix = "XEVON") {
  const cleanPrefix = String(prefix || "XEVON")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8) || "XEVON";
  return `${cleanPrefix}-${randomGroup()}-${randomGroup()}-${randomGroup()}`;
}

function hashKey(key) {
  return crypto.createHash("sha256").update(normalizeKey(key)).digest("hex");
}

function keyPrefix(key) {
  return normalizeKey(key).slice(0, 10);
}

function makeKeyRecord(key, { createdBy, note = "" }) {
  return {
    hash: hashKey(key),
    prefix: keyPrefix(key),
    createdAt: new Date().toISOString(),
    createdBy,
    note: String(note || "").slice(0, 500),
    redeemedBy: null,
    redeemedAt: null,
  };
}

module.exports = {
  normalizeKey,
  generateKey,
  hashKey,
  keyPrefix,
  makeKeyRecord,
};
