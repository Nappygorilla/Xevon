const { ActivityType, Client, Events, GatewayIntentBits, Status } = require("discord.js");
require("../lib/env");
const config = require("../lib/config");
const db = require("../lib/db");
const status = require("../lib/status");
const { commands } = require("./commands");
const { handleInteraction, handleMemberJoin } = require("./handlers");
const { loginErrorMessage } = require("../lib/helpers");

if (!config.modToken) {
  console.error(
    "DISCORD_MOD_TOKEN is missing. Set it in the Render environment, or in xevon-bots/.env for a local run.",
  );
  status.writeBotStatus("mod", { state: "not_configured" });
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

function publishStatus(readyClient) {
  const guild = readyClient.guilds.cache.get(config.guildId);
  status.writeBotStatus("mod", {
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
    console.log("Moderation commands registered");
  } catch (error) {
    console.error("Moderation command registration failed:", error.message);
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Xevon Guard is online as ${readyClient.user.tag}`);
  await registerCommands(readyClient.guilds.cache.get(config.guildId));
  try {
    readyClient.user.setPresence({
      status: "online",
      activities: [{ name: "Xevon", type: ActivityType.Watching }],
    });
  } catch (error) {
    console.error("Moderation presence failed:", error.message);
  }
  publishStatus(readyClient);
  setInterval(() => publishStatus(readyClient), 60000).unref();
});

client.on(Events.InteractionCreate, (interaction) => {
  handleInteraction(interaction).catch((error) =>
    console.error("Moderation interaction handler failed:", error),
  );
});

client.on(Events.GuildMemberAdd, (member) => {
  handleMemberJoin(member).catch((error) =>
    console.error("Welcome handler failed:", error),
  );
});

client.on(Events.GuildCreate, (guild) => {
  if (guild.id === config.guildId) registerCommands(guild);
});

client.on(Events.Error, (error) => console.error("Moderation client error:", error.message));
process.on("unhandledRejection", (error) =>
  console.error("Moderation unhandled rejection:", error),
);

async function main() {
  try {
    await db.connect();
  } catch (error) {
    console.error(`Xevon Guard cannot reach MongoDB: ${error.message}`);
    status.writeBotStatus("mod", {
      state: "database_error",
      error: "Database connection failed",
    });
    process.exit(1);
  }
  await client.login(config.modToken);
}

main().catch((error) => {
  console.error(
    loginErrorMessage("Xevon Guard", "Server Members Intent", error),
  );
  status.writeBotStatus("mod", { state: "login_failed", error: error.message });
  process.exit(1);
});
