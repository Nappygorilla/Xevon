# Xevon

Xevon website, Discord bots and backend for the Xevon Discord server.

- **Xevon Support** — tickets, transcripts and keys.
- **Xevon Guard** — verification, moderation, updates and the website link.
- **Backend** — `/health`, `/api/status`, `/api/updates`, key checks and a live status page.

The full setup guide is in [xevon-bots/README.md](xevon-bots/README.md). The Render blueprint is [render.yaml](render.yaml).

## Run locally

```bash
cd xevon-bots
npm install
cp .env.example .env
# put the two bot tokens and MONGODB_URI in .env
npm start
```

The service reads `.env` on start. On Render, set the same names in the service environment.
