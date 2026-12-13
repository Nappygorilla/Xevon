const { randomUUID } = require("node:crypto");
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
} = require("discord.js");
const config = require("../lib/config");
const store = require("../lib/store");
const { successEmbed, errorEmbed, infoEmbed } = require("../lib/embeds");
const {
  isAdmin,
  isStaff,
  findChannel,
  findCategory,
  findRole,
  ensureRole,
  staffRoles,
  canModerate,
  reasonText,
  formatDuration,
  hasRecentPanel,
  replyError,
  replyEphemeral,
} = require("../lib/helpers");

const VERIFY_ID = "verify_accept";

function verifyPanel() {
  const embed = infoEmbed(
    "Click **Verify** to unlock the community channels.\n\nThis gives you the Verified role. You do not need to post anything.",
    "Verify your account",
  );
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(VERIFY_ID)
      .setLabel("Verify")
      .setStyle(ButtonStyle.Success)
      .setEmoji("✅"),
  );
  return { embeds: [embed], components: [row] };
}

async function ensureVerifiedRole(guild) {
  let role = findRole(guild, config.verifiedRoleName);
  if (!role) {
    role = await ensureRole(guild, config.verifiedRoleName, {
      color: config.successColor,
      hoist: false,
      mentionable: false,
      reason: "Xevon verification setup",
    });
  }
  return role;
}

async function allowBotInCategory(guild, categoryName) {
  const category = findCategory(guild, categoryName);
  if (!category) return false;
  const allow = {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
    EmbedLinks: true,
    AttachFiles: true,
  };
  await category.permissionOverwrites.edit(guild.members.me, allow, {
    reason: "Xevon moderation setup",
  });
  for (const channel of category.children.cache.values()) {
    if (!channel.isTextBased()) continue;
    await channel.permissionOverwrites.edit(guild.members.me, allow, {
      reason: "Xevon moderation setup",
    });
  }
  return true;
}

async function ensureVerifyChannel(guild) {
  const categoryOverwrites = [
    {
      id: guild.roles.everyone.id,
      allow: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: guild.members.me.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    },
  ];
  let category = findCategory(guild, config.verifyCategoryName);
  if (category) {
    await category.permissionOverwrites.set(
      categoryOverwrites,
      "Xevon verification setup",
    );
  } else {
    category = await guild.channels.create({
      name: config.verifyCategoryName,
      type: ChannelType.GuildCategory,
      permissionOverwrites: categoryOverwrites,
      reason: "Xevon verification setup",
    });
  }
  const channelOverwrites = [
    {
      id: guild.roles.everyone.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory,
      ],
      deny: [PermissionFlagsBits.SendMessages],
    },
    {
      id: guild.members.me.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
      ],
    },
  ];
  let channel = findChannel(guild, config.verifyChannelName);
  if (channel) {
    await channel.permissionOverwrites.set(
      channelOverwrites,
      "Xevon verification setup",
    );
  } else {
    channel = await guild.channels.create({
      name: config.verifyChannelName,
      type: ChannelType.GuildText,
      parent: category.id,
      topic: "Click Verify to unlock the community channels.",
      permissionOverwrites: channelOverwrites,
      reason: "Xevon verification setup",
    });
  }
  if (!(await hasRecentPanel(channel, VERIFY_ID))) {
    await channel.send(verifyPanel());
  }
  return channel;
}

async function gateCommunity(guild, verifiedRole) {
  const category = findCategory(guild, config.communityCategoryName);
  if (!category) return false;
  const reason = "Xevon verification gate";
  const allow = {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
  };
  const memberRole = findRole(guild, config.memberRoleName);
  async function gate(channel) {
    await channel.permissionOverwrites.edit(
      guild.roles.everyone,
      { ViewChannel: false },
      { reason },
    );
    await channel.permissionOverwrites.edit(verifiedRole, allow, { reason });
    if (memberRole) {
      await channel.permissionOverwrites.edit(memberRole, allow, { reason });
    }
    for (const role of staffRoles(guild).values()) {
      await channel.permissionOverwrites.edit(role, allow, { reason });
    }
    await channel.permissionOverwrites.edit(guild.members.me, allow, { reason });
  }
  await gate(category);
  for (const channel of category.children.cache.values()) {
    await gate(channel);
  }
  return true;
}

async function ensureModLog(guild) {
  const category = findCategory(guild, config.staffCategoryName);
  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    ...staffRoles(guild).map((role) => ({
      id: role.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    })),
    {
      id: guild.members.me.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.ManageMessages,
      ],
    },
  ];
  const existing = findChannel(guild, config.modLogChannelName);
  if (existing) {
    await existing.permissionOverwrites.set(overwrites, "Xevon moderation setup");
    return existing;
  }
  return guild.channels.create({
    name: config.modLogChannelName,
    type: ChannelType.GuildText,
    parent: category?.id,
    permissionOverwrites: overwrites,
    reason: "Xevon moderation setup",
  });
}

async function sendModLog(guild, title, description) {
  const log = await ensureModLog(guild).catch((error) => {
    console.error("Mod log setup failed:", error.message);
    return null;
  });
  if (!log) return;
  await log
    .send({ embeds: [infoEmbed(description, title)] })
    .catch((error) => console.error("Mod log send failed:", error.message));
}

async function handleSetup(interaction) {
  if (!isAdmin(interaction.member)) {
    return replyError(interaction, "You need the Admin or Owner role to run setup.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guild = interaction.guild;
  const verified = await ensureVerifiedRole(guild);
  const verifyChannel = await ensureVerifyChannel(guild);
  const infoAccess = await allowBotInCategory(guild, config.informationCategoryName);
  const communityAccess = await allowBotInCategory(guild, config.communityCategoryName);
  const gated = await gateCommunity(guild, verified);
  const modLog = await ensureModLog(guild);
  const memberRole = findRole(guild, config.memberRoleName);
  const roleWarning =
    memberRole &&
    guild.members.me.roles.highest.position <= memberRole.position
      ? "\n\n**Note:** My role is below Member. Drag my role above Member for kick, ban and timeout."
      : "";
  await interaction.editReply({
    content: `Verification setup ready.\nVerified role: ${verified}\nPanel: ${verifyChannel}\nCommunity gate: ${gated ? "on" : "COMMUNITY not found"}\nInfo access: ${infoAccess ? "on" : "INFORMATION not found"}\nCommunity access: ${communityAccess ? "on" : "COMMUNITY not found"}\nMod log: ${modLog}${roleWarning}`,
  });
}

async function handleVerify(interaction) {
  if (!interaction.guild || !interaction.member) {
    return replyError(interaction, "Use this in the server.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const role = findRole(interaction.guild, config.verifiedRoleName);
  if (!role) {
    return interaction.editReply({
      content: "Verification is not set up yet. Ask staff to run /setup.",
    });
  }
  if (interaction.member.roles.cache.has(role.id)) {
    return interaction.editReply({ content: "You are already verified." });
  }
  try {
    await interaction.member.roles.add(role, "Verified in #verify");
  } catch (error) {
    console.error("Verified role add failed:", error.message);
    return interaction.editReply({
      content: "I could not give you the Verified role. Ask staff to move my role higher.",
    });
  }
  return interaction.editReply({
    embeds: [
      successEmbed("You are verified. The community channels are now open.", "Verified"),
    ],
  });
}

async function handleVerifyPanel(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can post the verification panel.");
  }
  const channel = interaction.channel;
  if (!channel || !channel.isTextBased()) {
    return replyError(interaction, "Use this in a text channel.");
  }
  await channel.send(verifyPanel());
  return replyEphemeral(interaction, {
    embeds: [successEmbed(`Panel posted in ${channel}.`, "Verify panel")],
  });
}

async function handleKick(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can kick members.");
  }
  const target = interaction.options.getMember("user");
  const reason = reasonText(interaction.options.getString("reason"));
  if (!target) return replyError(interaction, "That user is not in the server.");
  if (target.id === interaction.user.id) {
    return replyError(interaction, "You cannot kick yourself.");
  }
  if (target.id === interaction.guild.ownerId) {
    return replyError(interaction, "You cannot kick the server owner.");
  }
  if (!canModerate(interaction.guild.members.me, target)) {
    return replyError(interaction, "My role is below that member. Move my role above theirs.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await target.kick(reason);
  } catch (error) {
    return interaction.editReply({ content: `I could not kick that user: ${error.message}` });
  }
  await sendModLog(
    interaction.guild,
    "Member kicked",
    `**User:** ${target.user.tag} (${target.id})\n**Moderator:** ${interaction.user.tag}\n**Reason:** ${reason}`,
  );
  return interaction.editReply({
    embeds: [successEmbed(`${target.user.tag} was kicked.\nReason: ${reason}`, "Member kicked")],
  });
}

async function handleBan(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can ban users.");
  }
  const user = interaction.options.getUser("user", true);
  const target = interaction.options.getMember("user");
  const reason = reasonText(interaction.options.getString("reason"));
  const days = interaction.options.getInteger("delete_days") ?? 0;
  if (user.id === interaction.user.id) {
    return replyError(interaction, "You cannot ban yourself.");
  }
  if (user.id === interaction.guild.ownerId) {
    return replyError(interaction, "You cannot ban the server owner.");
  }
  if (target && !canModerate(interaction.guild.members.me, target)) {
    return replyError(interaction, "My role is below that member. Move my role above theirs.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await interaction.guild.members.ban(user.id, {
      deleteMessageSeconds: days * 86400,
      reason,
    });
  } catch (error) {
    return interaction.editReply({ content: `I could not ban that user: ${error.message}` });
  }
  await sendModLog(
    interaction.guild,
    "User banned",
    `**User:** ${user.tag} (${user.id})\n**Moderator:** ${interaction.user.tag}\n**Reason:** ${reason}\n**Messages deleted:** ${days} day(s)`,
  );
  return interaction.editReply({
    embeds: [successEmbed(`${user.tag} was banned.\nReason: ${reason}`, "User banned")],
  });
}

async function handleTimeout(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can timeout members.");
  }
  const target = interaction.options.getMember("user");
  const minutes = interaction.options.getInteger("minutes", true);
  const reason = reasonText(interaction.options.getString("reason"));
  if (!target) return replyError(interaction, "That user is not in the server.");
  if (target.id === interaction.user.id) {
    return replyError(interaction, "You cannot timeout yourself.");
  }
  if (target.id === interaction.guild.ownerId) {
    return replyError(interaction, "You cannot timeout the server owner.");
  }
  if (!canModerate(interaction.guild.members.me, target)) {
    return replyError(interaction, "My role is below that member. Move my role above theirs.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await target.timeout(minutes * 60 * 1000, reason);
  } catch (error) {
    return interaction.editReply({ content: `I could not timeout that user: ${error.message}` });
  }
  await sendModLog(
    interaction.guild,
    "Member timed out",
    `**User:** ${target.user.tag} (${target.id})\n**Moderator:** ${interaction.user.tag}\n**Length:** ${formatDuration(minutes * 60 * 1000)}\n**Reason:** ${reason}`,
  );
  return interaction.editReply({
    embeds: [
      successEmbed(
        `${target.user.tag} was timed out for ${formatDuration(minutes * 60 * 1000)}.\nReason: ${reason}`,
        "Member timed out",
      ),
    ],
  });
}

async function handleWarn(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can warn members.");
  }
  const user = interaction.options.getUser("user", true);
  const reason = reasonText(interaction.options.getString("reason"));
  const warning = {
    id: randomUUID(),
    userId: user.id,
    moderatorId: interaction.user.id,
    reason,
    createdAt: new Date().toISOString(),
  };
  await store.addWarning(warning);
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  await user
    .send({
      embeds: [
        infoEmbed(
          `You received a warning in **Xevon**.\n\n**Reason:** ${reason}\n\nThis is a warning, not a ban.`,
          "Warning",
        ),
      ],
    })
    .catch(() => {});
  await sendModLog(
    interaction.guild,
    "Member warned",
    `**User:** ${user.tag} (${user.id})\n**Moderator:** ${interaction.user.tag}\n**Reason:** ${reason}\n**Warning ID:** ${warning.id}`,
  );
  return interaction.editReply({
    embeds: [successEmbed(`${user.tag} was warned.\nReason: ${reason}`, "Warning saved")],
  });
}

async function handleWarnings(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can view warnings.");
  }
  const user = interaction.options.getUser("user", true);
  const warnings = await store.getWarnings(user.id);
  if (!warnings.length) {
    return replyEphemeral(interaction, {
      embeds: [infoEmbed("This member has no warnings.", "Warnings")],
    });
  }
  const lines = warnings.map(
    (warning, index) =>
      `${index + 1}. ${warning.reason} — by <@${warning.moderatorId}> — ${new Date(
        warning.createdAt,
      ).toLocaleDateString("en-GB")}`,
  );
  const shown = [];
  let total = 0;
  for (const line of lines) {
    if (total + line.length + 1 > 3500) break;
    shown.push(line);
    total += line.length + 1;
  }
  const hidden = warnings.length - shown.length;
  const description =
    shown.join("\n") + (hidden > 0 ? `\n\n…and ${hidden} more warning(s).` : "");
  return replyEphemeral(interaction, {
    embeds: [infoEmbed(description, `Warnings for ${user.tag}`)],
  });
}

async function handleClearWarnings(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can clear warnings.");
  }
  const user = interaction.options.getUser("user", true);
  const count = await store.clearWarnings(user.id);
  await sendModLog(
    interaction.guild,
    "Warnings cleared",
    `**User:** ${user.tag} (${user.id})\n**Moderator:** ${interaction.user.tag}\n**Cleared:** ${count}`,
  );
  return replyEphemeral(interaction, {
    embeds: [successEmbed(`${count} warning(s) cleared for ${user.tag}.`, "Warnings cleared")],
  });
}

async function handlePurge(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can purge messages.");
  }
  const amount = interaction.options.getInteger("amount", true);
  const user = interaction.options.getUser("user");
  const channel = interaction.channel;
  if (!channel || !channel.isTextBased() || typeof channel.bulkDelete !== "function") {
    return replyError(interaction, "Use this in a normal text channel.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const messages = await channel.messages.fetch({ limit: amount });
    const filtered = user
      ? messages.filter((message) => message.author.id === user.id)
      : messages;
    const deleted = await channel.bulkDelete(filtered, true);
    return interaction.editReply({
      embeds: [successEmbed(`Deleted ${deleted.size} message(s).`, "Purge complete")],
    });
  } catch (error) {
    return interaction.editReply({
      content: `I could not purge those messages: ${error.message}`,
    });
  }
}

async function handleSlowmode(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can set slowmode.");
  }
  const seconds = interaction.options.getInteger("seconds", true);
  const channel = interaction.options.getChannel("channel") || interaction.channel;
  if (!channel || typeof channel.setRateLimitPerUser !== "function") {
    return replyError(interaction, "Use this in a text channel.");
  }
  await channel.setRateLimitPerUser(seconds, `Set by ${interaction.user.tag}`);
  return replyEphemeral(interaction, {
    embeds: [
      successEmbed(
        seconds
          ? `Slowmode set to ${seconds}s in ${channel}.`
          : `Slowmode turned off in ${channel}.`,
        "Slowmode",
      ),
    ],
  });
}

async function handleUpdate(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can post updates.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const title = interaction.options.getString("title", true);
  const body = interaction.options.getString("body", true);
  const link = interaction.options.getString("link");
  const choice = interaction.options.getString("channel") || "announcements";
  const channelName =
    choice === "changelog" ? config.changelogChannelName : config.announcementsChannelName;
  const channel = findChannel(interaction.guild, channelName);
  if (!channel) {
    return interaction.editReply({ content: `I could not find #${channelName}.` });
  }
  const embed = new EmbedBuilder()
    .setColor(config.brandColor)
    .setTitle(title)
    .setDescription(body)
    .setFooter({ text: "Xevon updates" })
    .setTimestamp();
  if (link && /^https?:\/\//i.test(link)) embed.setURL(link);
  try {
    await channel.send({ embeds: [embed] });
  } catch (error) {
    return interaction.editReply({
      content: `I could not post in ${channel}: ${error.message}`,
    });
  }
  await store.addUpdate({
    type: "update",
    title,
    body,
    link: link && /^https?:\/\//i.test(link) ? link : null,
    channel: channelName,
    postedBy: interaction.user.id,
  });
  return interaction.editReply({
    embeds: [successEmbed(`Update posted in ${channel}.`, "Update posted")],
  });
}

async function handleStatus(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can post status updates.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const state = interaction.options.getString("state", true);
  const message = interaction.options.getString("message") || "No extra details.";
  const channel = findChannel(interaction.guild, config.announcementsChannelName);
  if (!channel) {
    return interaction.editReply({ content: "I could not find #announcements." });
  }
  const labels = {
    operational: "Operational",
    degraded: "Degraded",
    offline: "Offline",
  };
  const colors = {
    operational: config.successColor,
    degraded: config.warningColor,
    offline: config.dangerColor,
  };
  const embed = infoEmbed(
    `**Status:** ${labels[state] || labels.offline}\n\n${message}`,
    "Xevon status",
  ).setColor(colors[state] || config.neutralColor);
  try {
    await channel.send({ embeds: [embed] });
  } catch (error) {
    return interaction.editReply({
      content: `I could not post in ${channel}: ${error.message}`,
    });
  }
  await store.addUpdate({
    type: "status",
    state,
    message,
    channel: config.announcementsChannelName,
    postedBy: interaction.user.id,
  });
  return interaction.editReply({
    embeds: [successEmbed("Status posted.", "Status posted")],
  });
}

async function handleSite(interaction) {
  if (!config.siteUrl || !/^https?:\/\//i.test(config.siteUrl)) {
    return replyEphemeral(interaction, {
      embeds: [
        errorEmbed(
          "The site link is not set yet. Add SITE_URL to the bot config.",
          "Xevon website",
        ),
      ],
    });
  }
  const embed = infoEmbed("The official Xevon website.", "Xevon website").setURL(
    config.siteUrl,
  );
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("Open the site")
      .setStyle(ButtonStyle.Link)
      .setURL(config.siteUrl),
  );
  return replyEphemeral(interaction, { embeds: [embed], components: [row] });
}

async function handleHelp(interaction) {
  return replyEphemeral(interaction, {
    embeds: [
      infoEmbed(
        "**Everyone:** `/verify`, `/site`, `/help`\n\n**Staff:** `/setup`, `/verifypanel`, `/kick`, `/ban`, `/timeout`, `/warn`, `/warnings`, `/clearwarnings`, `/purge`, `/slowmode`, `/update`, `/status`",
        "Xevon Guard commands",
      ),
    ],
  });
}

async function handleMemberJoin(member) {
  if (member.guild.id !== config.guildId) return;
  const verify = findChannel(member.guild, config.verifyChannelName);
  const link = verify
    ? `https://discord.com/channels/${member.guild.id}/${verify.id}`
    : "the verify channel";
  await member
    .send({
      embeds: [
        infoEmbed(
          `Welcome to **Xevon**, ${member}.\n\nRead the rules, then verify here: ${link}\n\nNeed help? Open a ticket in #support.`,
          "Welcome to Xevon",
        ),
      ],
    })
    .catch((error) => console.error("Welcome DM failed:", error.message));
  await sendModLog(
    member.guild,
    "Member joined",
    `${member.user.tag} (${member.id}) joined the server.`,
  );
}

async function handleCommand(interaction) {
  const name = interaction.commandName;
  if (name === "setup") return handleSetup(interaction);
  if (name === "verify") return handleVerify(interaction);
  if (name === "verifypanel") return handleVerifyPanel(interaction);
  if (name === "kick") return handleKick(interaction);
  if (name === "ban") return handleBan(interaction);
  if (name === "timeout") return handleTimeout(interaction);
  if (name === "warn") return handleWarn(interaction);
  if (name === "warnings") return handleWarnings(interaction);
  if (name === "clearwarnings") return handleClearWarnings(interaction);
  if (name === "purge") return handlePurge(interaction);
  if (name === "slowmode") return handleSlowmode(interaction);
  if (name === "update") return handleUpdate(interaction);
  if (name === "status") return handleStatus(interaction);
  if (name === "site") return handleSite(interaction);
  if (name === "help") return handleHelp(interaction);
}

async function handleInteraction(interaction) {
  try {
    if (interaction.isChatInputCommand()) return await handleCommand(interaction);
    if (interaction.isButton() && interaction.customId === VERIFY_ID) {
      return await handleVerify(interaction);
    }
  } catch (error) {
    console.error(
      `Moderation interaction ${interaction.commandName || interaction.customId} failed:`,
      error,
    );
    if (interaction.isRepliable()) {
      await replyError(interaction, "The moderation bot hit an error. Please try again.").catch(
        () => {},
      );
    }
  }
}

module.exports = { handleInteraction, handleMemberJoin };
