const { ChannelType, MessageFlags, PermissionFlagsBits } = require("discord.js");
const config = require("./config");

function lowerSet(names) {
  return new Set(names.map((name) => name.toLowerCase()));
}

const STAFF_NAMES = lowerSet(config.staffRoleNames);
const ADMIN_NAMES = lowerSet(config.adminRoleNames);

function isStaff(member) {
  if (!member) return false;
  if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
  return member.roles.cache.some((role) => STAFF_NAMES.has(role.name.toLowerCase()));
}

function isAdmin(member) {
  if (!member) return false;
  if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return true;
  return member.roles.cache.some((role) => ADMIN_NAMES.has(role.name.toLowerCase()));
}

function findChannel(guild, name, type = ChannelType.GuildText) {
  const wanted = name.toLowerCase();
  return guild.channels.cache.find(
    (channel) => channel.name.toLowerCase() === wanted && channel.type === type,
  ) || null;
}

function findCategory(guild, name) {
  return findChannel(guild, name, ChannelType.GuildCategory);
}

function findRole(guild, name) {
  const wanted = name.toLowerCase();
  return guild.roles.cache.find((role) => role.name.toLowerCase() === wanted) || null;
}

async function ensureRole(guild, name, options = {}) {
  const existing = findRole(guild, name);
  if (existing) return existing;
  return guild.roles.create({
    name,
    color: options.color ?? config.brandColor,
    hoist: Boolean(options.hoist),
    mentionable: Boolean(options.mentionable),
    reason: options.reason || "Xevon bot setup",
  });
}

function staffRoles(guild) {
  return guild.roles.cache.filter((role) => STAFF_NAMES.has(role.name.toLowerCase()));
}

function canModerate(botMember, target) {
  if (!target) return true;
  const botPosition = botMember?.roles?.highest?.position ?? 0;
  const targetPosition = target.roles?.highest?.position ?? 0;
  return botPosition > targetPosition;
}

function safeChannelName(value) {
  const clean = String(value || "user")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return clean || "user";
}

function reasonText(reason) {
  const clean = String(reason || "").trim();
  return clean || "No reason provided";
}

function formatDuration(milliseconds) {
  const seconds = Math.max(1, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.round(minutes / 60)}h`;
}

async function hasRecentPanel(channel, customId, limit = 20) {
  if (!channel || typeof channel.messages?.fetch !== "function") return false;
  const botId = channel.client?.user?.id;
  if (!botId) return false;
  try {
    const messages = await channel.messages.fetch({ limit });
    return messages.some(
      (message) =>
        message.author.id === botId &&
        message.components.some((row) =>
          row.components.some((component) => component.customId === customId),
        ),
    );
  } catch (error) {
    return false;
  }
}

function loginErrorMessage(botName, privilegedIntent, error) {
  const message = error?.message || String(error);
  if (/disallowed intents/i.test(message)) {
    return `${botName} cannot log in: the ${privilegedIntent} is off. Open https://discord.com/developers/applications, pick ${botName}, open Bot > Privileged Gateway Intents and turn it on. Then restart the service.`;
  }
  if (/invalid token|401|unauthorized/i.test(message)) {
    return `${botName} cannot log in: the token is wrong or was reset. Copy a new token from the Developer Portal and save it again in the Render environment.`;
  }
  return `${botName} failed: ${message}`;
}

async function replyError(interaction, message) {
  const payload = { content: message, flags: MessageFlags.Ephemeral };
  if (interaction.replied || interaction.deferred) {
    return interaction.followUp(payload);
  }
  return interaction.reply(payload);
}

async function replyEphemeral(interaction, payload) {
  const data = { ...payload, flags: MessageFlags.Ephemeral };
  if (interaction.replied || interaction.deferred) {
    return interaction.followUp(data);
  }
  return interaction.reply(data);
}

module.exports = {
  isStaff,
  isAdmin,
  findChannel,
  findCategory,
  findRole,
  ensureRole,
  staffRoles,
  canModerate,
  safeChannelName,
  reasonText,
  formatDuration,
  hasRecentPanel,
  loginErrorMessage,
  replyError,
  replyEphemeral,
};
