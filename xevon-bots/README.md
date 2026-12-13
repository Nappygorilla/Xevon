# Xevon bots and backend

One Render web service runs both Discord bots, restarts them if they exit, serves the website API and keeps a live status page.

- **Xevon Support** — tickets, transcripts and keys.
- **Xevon Guard** — verification, moderation, updates and the website link.
- **Backend** — `/health`, `/api/status`, `/api/updates`, `/api/keys/check`, `/api/keys/free`, `/api/site` and `/`.

The bots and backend can run separately or together. `npm start` starts the backend and both bots. `npm run start:support` and `npm run start:mod` start one bot alone.

On Render, use MongoDB Atlas. Without `MONGODB_URI`, the store uses local JSON files. The free Render filesystem is wiped on restart, so JSON is only safe for local runs.

## Backend and Render

### What the backend does

- Starts Xevon Support and Xevon Guard as child processes and restarts a bot that exits.
- Serves a live status page at `/` with bot state, storage, tickets, keys and updates.
- Serves the website API. All endpoints are read-only except `POST /api/keys/free`.
- Keeps a status heartbeat from each bot. The API marks a bot online only when the process is running and the heartbeat is fresh.
- Saves `/update` and `/status` posts so the website can show them.
- Checks keys without redeeming them. Redeeming stays in Discord with `/redeem`.
- Waits for MongoDB before starting the bots. If the database is configured but not reachable, the backend retries every 30 seconds and `/health` reports `degraded`.

### 1. Create the MongoDB Atlas database

MongoDB Atlas has a free M0 tier. The store creates its collections and indexes on the first start.

1. Create an Atlas account and an M0 cluster.
2. Create a database user with a strong password.
3. Add network access `0.0.0.0/0`. Render uses changing outbound IPs.
4. Copy the connection string, replace `<password>`, and keep the `/xevon` database name or set `MONGODB_DB`.
5. Save the string as `MONGODB_URI`. Keep it secret.

If you skip Atlas, the backend runs on local JSON. On Render that data is lost on every restart or deploy.

### 2. Deploy on Render

Push the project to a Git repository. Then choose one path:

**Blueprint** — New → Blueprint, select the repo. The `render.yaml` at the repo root creates `xevon-backend` with `rootDir: xevon-bots`. Render asks for the two bot tokens when you apply it. Add `MONGODB_URI` later in the Environment tab.

**Manual** — New → Web Service, select the repo, set the root directory to `xevon-bots`, runtime Node, build `npm install`, start `npm start`, health check `/health`. Use Node 24.

The free web service is enough for the bots and API. It spins down after 15 minutes without traffic, so keep the pinger on.

### 3. Set the Render environment

| Variable | Value |
| --- | --- |
| `DISCORD_SUPPORT_TOKEN` | Xevon Support bot token |
| `DISCORD_MOD_TOKEN` | Xevon Guard bot token |
| `MONGODB_URI` | Atlas connection string (secret) |
| `MONGODB_DB` | `xevon` |
| `GUILD_ID` | `1580995128628088832` |
| `SITE_URL` | `https://nappygorilla.github.io/Xevon` |
| `DISCORD_INVITE` | `https://discord.gg/8b6CGX7jbp` |
| `AUTO_PING` | `1` |
| `AUTO_PING_SECONDS` | `600` |
| `PING_URL` | `https://YOUR-SERVICE.onrender.com` (only for the optional Render cron) |

Do not put a token or the Mongo URI in the repo.

### 4. Keepalive

A free Render web service sleeps after 15 minutes. The backend self-pings `/health` while it is awake, but a sleeping service cannot ping itself.

The repo has a GitHub Actions workflow for this: `.github/workflows/keepalive.yml`. Every 10 minutes it calls `https://YOUR-SERVICE.onrender.com/health` to wake the service, then `/api/status` to check both bots. It fails the run when Support or Guard is offline, so GitHub sends a failure email. It needs no extra account.

1. Open the repo on GitHub.
2. Go to **Settings → Secrets and variables → Actions → Variables**.
3. Click **New repository variable**.
4. Set the name to `RENDER_URL` and the value to the Render web service URL. Copy it from the Render dashboard; Render adds a suffix if the name is taken. Do not add `/health` or a slash at the end. It looks like `https://xevon-backend.onrender.com`.
5. Open the **Actions** tab, pick **Xevon keepalive and bot check** and click **Run workflow** to test it.
6. In your GitHub notification settings, open **Notifications → System → Actions**, choose **Email** and **Only notify for failed workflows**. A scheduled workflow sends its email to the person who last changed the cron line in the file.

A cold start is not an error. The workflow waits about 4 minutes for `/health` and about 2 more minutes for both bots to log in before it fails. While a bot is down, each run fails, so you get one email about every 10 minutes until you fix it.

GitHub runs a scheduled workflow only on the default branch, so the workflow must be on `main`. GitHub turns a schedule off after 60 days without repo activity. Open the Actions tab and enable it again if that happens. A skipped run sends no email, so look at the Actions tab now and then. A scheduled run can also start a few minutes late. If the bots still sleep, change the cron in the workflow to `*/5 * * * *`.

cron-job.org and UptimeRobot also work. Call the same `/health` URL every 10 minutes.

If you prefer to pay Render instead, add a Render Cron Job. It costs $1/month minimum. Use this service in `render.yaml` and set `PING_URL`:

```yaml
  - type: cron
    name: xevon-keepalive
    runtime: node
    rootDir: xevon-bots
    plan: starter
    schedule: "*/10 * * * *"
    buildCommand: npm install
    startCommand: node scripts/ping.js
    envVars:
      - key: PING_URL
        sync: false
```

The free plan gives 750 instance hours per workspace per month. One always-awake service uses almost all of that. The paid `starter` plan removes the spin-down.

### 5. Connect the website

The API allows cross-origin GET requests.

```js
const response = await fetch("https://YOUR-SERVICE.onrender.com/api/status");
const status = await response.json();
// status.bots.support.online
// status.stats.tickets.open
// status.site
```

```js
const { updates } = await fetch("https://YOUR-SERVICE.onrender.com/api/updates").then((r) =>
  r.json(),
);
```

When staff run `/update` in Discord, the backend saves the post. `/status` saves the latest service status. The site can show either one.

The site in `xevon-site/` has a live status band. Set `window.XEVON_API_URL` in `xevon-site/index.html` to the Render URL. The band stays hidden while the value is empty.

### 6. Free keys with Work.ink

The website can give one free key after a Work.ink step.

1. Create a link in the [Work.ink dashboard](https://dashboard.work.ink/).
2. Set the link destination to `https://nappygorilla.github.io/Xevon/free.html?token={TOKEN}`.
3. Copy the short Work.ink link into `xevon-site/key-config.js` as `workInkUrl`.
4. Set `apiUrl` in the same file to the Render URL, for example `https://xevon-backend.onrender.com`.
5. Open `https://nappygorilla.github.io/Xevon/free.html` and test one step.

The backend calls `https://work.ink/_api/v2/token/isValid/<token>?deleteToken=1`. A token works once. One IP address can make 5 free keys an hour. Set `WORKINK_API` only to change the check address. The key is a normal key: redeem it with `/redeem` in Discord.

### API

| Route | What it returns |
| --- | --- |
| `GET /health` | Liveness, bot state, `ready` and storage. `/health?strict=1` returns 503 until bots and storage are ready |
| `GET /api/status` | Bots, uptime, storage, counts and latest status |
| `GET /api/updates?limit=5&type=update` | Latest update posts |
| `GET /api/keys/check?key=XEVON-...` | `valid`, `redeemed` and prefix only |
| `GET /api/site` | Site link, Discord invite, latest update and latest status |
| `POST /api/keys/free` | Body `{ "token": "..." }`. Checks a Work.ink token once and returns a new key |

### Local backend test

```bash
cd xevon-bots
npm install
npm run check
node scripts/smoke.js
```

The smoke test uses port 3200 and local JSON because it has no tokens or Mongo URI. It checks `/health`, `/api/status`, `/api/updates` and the status page. With no tokens it reports `degraded`, not `ok`.

## Bot setup

### 1. Create the two Discord apps

Open <https://discord.com/developers/applications>.

- **Xevon Support** — Application ID `1581171522704244860`
- **Xevon Guard** — Application ID `1581179012905173164`

For each app, open **Bot** and copy the token. Enable these intents:

| App | Intent |
| --- | --- |
| Xevon Support | **Message Content Intent** |
| Xevon Guard | **Server Members Intent** |

The support bot needs Message Content for ticket transcripts. The guard bot needs Server Members for the welcome message and verification.

Turn on both intents before you start the bots. If an intent is off, Discord refuses the login, the backend restarts the bot every 15 seconds, and the bot log tells you which intent to turn on.

### 2. Save the tokens

For Render, add the tokens to the service environment as `DISCORD_SUPPORT_TOKEN` and `DISCORD_MOD_TOKEN`.

For local runs in Freebuff, open **Settings → Project settings → Secrets** and save the same names. Do not paste a token into chat.

### 3. Invite the bots

Replace `CLIENT_ID` with the Application ID.

**Xevon Support** — Manage Channels, Manage Roles, Manage Messages, View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Add Reactions:

```text
https://discord.com/oauth2/authorize?client_id=1581171522704244860&scope=bot%20applications.commands&permissions=268561488
```

**Xevon Guard** — the same, plus Kick Members, Ban Members and Moderate Members:

```text
https://discord.com/oauth2/authorize?client_id=1581179012905173164&scope=bot%20applications.commands&permissions=1099780189270
```

After the invite, open **Server Settings → Roles** and drag **Xevon Guard** above **Member**. The bot cannot kick, ban or timeout a member whose highest role is above the bot role. The support bot role must be above the Key role it creates.

### 4. Run the setup in Discord

**Support bot**

1. Go to `#support`.
2. Run `/setup`.
3. The bot creates the `Tickets` category, a private `ticket-logs` channel, the `Key` role and the ticket panel.
4. Click **Open a ticket** to test. Use **Close ticket** or `/close` to close it. The transcript goes to `#ticket-logs`.

**Guard bot**

1. Go to `#verify` (or any channel).
2. Run `/setup`.
3. The bot creates the `Verified` role, the `Verify` category, the `#verify` channel and the panel. It also gates the `COMMUNITY` category and creates `#mod-log` in `STAFF`.
4. The guard bot gets access to `INFORMATION` so `/update` and `/status` can post.
5. Click **Verify** in `#verify` to test. The community channels open after the role is added.

The setup commands are safe to run again. Existing channels and roles are reused. Re-running setup also applies the private permissions to the ticket log, the mod log and the community gate, so a channel with the right name is always made private.

## Support bot commands

| Command | Who | What it does |
| --- | --- | --- |
| `/setup` | Admin | Create the ticket setup and panel |
| `/ticket` | Everyone | Open a private ticket |
| `/close` | Ticket owner or staff | Close the ticket and save the transcript |
| `/add @user` | Staff | Add a user to the ticket |
| `/remove @user` | Staff | Remove a user from the ticket |
| `/redeem <key>` | Everyone | Redeem a key and get the Key role |
| `/key create @user [note]` | Staff | Create a key and DM it |
| `/key check <key>` | Staff | Check a key |
| `/key list` | Staff | Show recent keys |
| `/help` | Everyone | Show the commands |

Keys use the form `XEVON-XXXX-XXXX-XXXX`. Only the SHA-256 hash is stored. The full key is shown once to the staff member and sent to the user by DM. If the DM fails, the staff member sees the key in the private reply.

## Guard bot commands

| Command | Who | What it does |
| --- | --- | --- |
| `/setup` | Admin | Set up verification, the gate and the mod log |
| `/verify` | Everyone | Add the Verified role |
| `/verifypanel` | Staff | Post the panel in the current channel |
| `/kick @user [reason]` | Staff | Kick a member |
| `/ban @user [reason] [delete_days]` | Staff | Ban a user |
| `/timeout @user <minutes> [reason]` | Staff | Timeout a member |
| `/warn @user <reason>` | Staff | Save a warning and DM the member |
| `/warnings @user` | Staff | Show warnings |
| `/clearwarnings @user` | Staff | Clear warnings |
| `/purge <amount> [@user]` | Staff | Delete recent messages |
| `/slowmode <seconds> [channel]` | Staff | Set slowmode |
| `/update <title> <body> [link] [channel]` | Staff | Post an update and save it for the site |
| `/status <state> [message]` | Staff | Post a service status and save it for the site |
| `/site` | Everyone | Show the website link |
| `/help` | Everyone | Show the commands |

`/purge` only deletes messages younger than 14 days. Discord does not allow bulk deletion of older messages.

Staff-only commands check the `Staff` or `Dev` role on the member. A member who is not staff gets a private error. The commands are visible to members because Discord's command permission settings cannot see custom roles.

## Data and security

- `data/` is the local JSON fallback: `keys.json`, `tickets.json`, `warnings.json`, `updates.json` and `bot-status-*.json`.
- On Render with `MONGODB_URI`, MongoDB Atlas stores keys, tickets, warnings and updates. Bot status files stay local because they are only for the live process.
- The API is read-mostly. `POST /api/keys/free` writes one key after Work.ink confirms a completed step, and returns that new key once. It never returns a key hash, a ticket transcript, a moderator ID or a raw database error.
- Tokens and `MONGODB_URI` belong in the Render environment or Freebuff project secrets. Never commit them.

## Files

- `server.js` — backend, API, status page and bot supervisor.
- `lib/store.js` — MongoDB with local JSON fallback.
- `lib/botRunner.js` — starts and restarts the two bots.
- `lib/status.js` — per-bot heartbeat files.
- `lib/db.js` — MongoDB connection and indexes.
- `render.yaml` — Render blueprint at the repo root. It creates the web service.
- `.github/workflows/keepalive.yml` — wakes the service and checks both bots every 10 minutes.
- `scripts/ping.js` — keepalive client.
- `scripts/smoke.js` — local backend smoke test.
- `support/`, `mod/` — the two bots.

The bots must run all the time to stay online. The current cloud workspace is not a permanent bot host. The Render service is the production host.
