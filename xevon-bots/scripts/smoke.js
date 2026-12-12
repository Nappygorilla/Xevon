#!/usr/bin/env node
process.env.PORT = process.env.PORT || "3200";
const port = Number(process.env.PORT);
require("../server");

setTimeout(async () => {
  try {
    const health = await fetch(`http://127.0.0.1:${port}/health`).then((response) =>
      response.json(),
    );
    const status = await fetch(`http://127.0.0.1:${port}/api/status`).then((response) =>
      response.json(),
    );
    const updates = await fetch(`http://127.0.0.1:${port}/api/updates`).then((response) =>
      response.json(),
    );
    const page = await fetch(`http://127.0.0.1:${port}/`).then((response) => response.text());
    const strict = await fetch(`http://127.0.0.1:${port}/health?strict=1`);
    const keyCheck = await fetch(
      `http://127.0.0.1:${port}/api/keys/check?key=XEVON-TEST-TEST-TEST`,
    ).then((response) => response.json());
    const result = {
      health: health.status,
      bots: {
        support: health.bots?.support?.configured,
        mod: health.bots?.mod?.configured,
      },
      database: health.database,
      stats: status.stats,
      updates: Array.isArray(updates.updates) ? updates.updates.length : null,
      pageHasTitle: page.includes("Xevon backend"),
      strictHealth: strict.status,
      keyCheck: keyCheck.valid,
    };
    console.log(JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (error) {
    console.error("Smoke test failed:", error);
    process.exit(1);
  }
}, 1800);
