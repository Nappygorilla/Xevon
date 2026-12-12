#!/usr/bin/env node
const base = (process.env.PING_URL || process.env.RENDER_EXTERNAL_URL || "").trim();

if (!base) {
  console.error("PING_URL is not set. Set it to the backend URL, for example https://xevon-backend.onrender.com");
  process.exit(1);
}

const url = `${base.replace(/\/+$/, "")}/health`;
const startedAt = Date.now();

fetch(url, { signal: AbortSignal.timeout(15000) })
  .then(async (response) => {
    const body = await response.text();
    console.log(
      `Ping ${url} -> ${response.status} in ${Date.now() - startedAt}ms${body ? ` (${body.slice(0, 200)})` : ""}`,
    );
    if (!response.ok) process.exit(1);
  })
  .catch((error) => {
    console.error(`Ping failed: ${error.message}`);
    process.exit(1);
  });
