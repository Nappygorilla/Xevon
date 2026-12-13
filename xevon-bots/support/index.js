const { ActivityType, Client, Events, GatewayIntentBits, Status } = require("discord.js");
require("../lib/env");
const config = require("../lib/config");
const db = require("../lib/db");
const status = require("../lib/status");
const { commands } = require("./commands");
const { handleInteraction } = require("./handlers");
const { loginErrorMessage } = require("../lib/helpers");

if (!config.supportToken) {
  console.error(
    "DISCORD_SUPPORT_TOKEN is missing. Set it in the Render environment, or in xevon-bots/.env for a local run.",
  );
  status.writeBotStatus("support", { state: "not_configured" });
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.MessageContent],
});

function publishStatus(readyClient) {
  const guild = readyClient.guilds.cache.get(config.guildId);
  status.writeBotStatus("support", {
    state: readyClient.ws.status === Status.Ready ? "online" : "reconnecting",
    tag: readyClient.user.tag,
    guildId: guild?.id || null,
    members: guild?.memberCount ?? null,
  });
}

async function registerCommands(guild) {
  try {
    if (!guild) throw new Error(`Guild ${config.guildId} was not found`);
    await guild.commands.set(commands.map((command) => command.toJSON()));
    console.log("Support commands registered");
  } catch (error) {
    console.error("Support command registration failed:", error.message);
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Xevon Support is online as ${readyClient.user.tag}`);
  await registerCommands(readyClient.guilds.cache.get(config.guildId));
  try {
    readyClient.user.setPresence({
      status: "online",
      activities: [{ name: "Xevon support", type: ActivityType.Watching }],
    });
  } catch (error) {
    console.error("Support presence failed:", error.message);
  }
  publishStatus(readyClient);
  setInterval(() => publishStatus(readyClient), 60000).unref();
});

client.on(Events.InteractionCreate, (interaction) => {
  handleInteraction(interaction).catch((error) =>
    console.error("Support interaction handler failed:", error),
  );
});

client.on(Events.GuildCreate, (guild) => {
  if (guild.id === config.guildId) registerCommands(guild);
});

client.on(Events.Error, (error) => console.error("Support client error:", error.message));
process.on("unhandledRejection", (error) =>
  console.error("Support unhandled rejection:", error),
);

async function main() {
  try {
    await db.connect();
  } catch (error) {
    console.error(`Xevon Support cannot reach MongoDB: ${error.message}`);
    status.writeBotStatus("support", {
      state: "database_error",
      error: "Database connection failed",
    });
    process.exit(1);
  }
  await client.login(config.supportToken);
}

main().catch((error) => {
  console.error(
    loginErrorMessage("Xevon Support", "Message Content Intent", error),
  );
  status.writeBotStatus("support", { state: "login_failed", error: error.message });
  process.exit(1);
});
