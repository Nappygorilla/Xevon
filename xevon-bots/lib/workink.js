const config = require("./config");

const TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanToken(value) {
  return String(value || "").trim().toLowerCase();
}

async function verifyToken(value) {
  const token = cleanToken(value);
  if (!TOKEN_PATTERN.test(token)) return { valid: false, reason: "format" };
  const url = config.workInkApi + "/" + encodeURIComponent(token) + "?deleteToken=1";
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return { valid: false, reason: "network" };
  }
  if (!response.ok) return { valid: false, reason: "status_" + response.status };
  const data = await response.json().catch(() => null);
  return { valid: data?.valid === true, deleted: data?.deleted === true };
}

module.exports = { TOKEN_PATTERN, cleanToken, verifyToken };
