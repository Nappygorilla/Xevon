const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
} = require("discord.js");
const config = require("../lib/config");
const store = require("../lib/store");
const { generateKey, hashKey, makeKeyRecord } = require("../lib/keys");
const {
  isAdmin,
  isStaff,
  findChannel,
  findCategory,
  findRole,
  ensureRole,
  staffRoles,
  safeChannelName,
  reasonText,
  hasRecentPanel,
  replyError,
  replyEphemeral,
} = require("../lib/helpers");
const { successEmbed, errorEmbed, infoEmbed } = require("../lib/embeds");

function creatorLabel(id) {
  return /^\d{15,25}$/.test(String(id || "")) ? "<@" + id + ">" : String(id || "—");
}

function ticketPanel() {
  const embed = infoEmbed(
    "Need help with Xevon? Open a private ticket. A staff member will reply as soon as possible.\n\nDo not share your password, token, or 2FA code.",
    "Support tickets",
  );
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_open")
      .setLabel("Open a ticket")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("🎫"),
  );
  return { embeds: [embed], components: [row] };
}

function showTicketModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("ticket_modal")
    .setTitle("Open a support ticket");
  const reason = new TextInputBuilder()
    .setCustomId("reason")
    .setLabel("What do you need help with?")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1000)
    .setPlaceholder("Add your Xevon version, your OS, and the full error text.");
  modal.addComponents(new ActionRowBuilder().addComponents(reason));
  return interaction.showModal(modal);
}

function ticketCategoryOverwrites(guild) {
  const botId = guild.members.me.id;
  return [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...staffRoles(guild).map((role) => ({
      id: role.id,
      allow: [PermissionFlagsBits.ViewChannel],
    })),
    {
      id: botId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages,
      ],
    },
  ];
}

async function ensureTicketCategory(guild) {
  const overwrites = ticketCategoryOverwrites(guild);
  const existing = findCategory(guild, config.ticketCategoryName);
  if (existing) {
    await existing.permissionOverwrites.set(overwrites, "Xevon support setup");
    return existing;
  }
  return guild.channels.create({
    name: config.ticketCategoryName,
    type: ChannelType.GuildCategory,
    permissionOverwrites: overwrites,
    reason: "Xevon support setup",
  });
}

function ticketLogOverwrites(guild) {
  const botId = guild.members.me.id;
  return [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...staffRoles(guild).map((role) => ({
      id: role.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    })),
    {
      id: botId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.ManageMessages,
      ],
    },
  ];
}

async function ensureTicketLog(guild, category) {
  const overwrites = ticketLogOverwrites(guild);
  const existing = findChannel(guild, config.ticketLogChannelName);
  if (existing) {
    await existing.permissionOverwrites.set(overwrites, "Xevon support setup");
    return existing;
  }
  return guild.channels.create({
    name: config.ticketLogChannelName,
    type: ChannelType.GuildText,
    parent: category.id,
    permissionOverwrites: overwrites,
    reason: "Xevon support setup",
  });
}

async function createTicket(interaction, reason) {
  const guild = interaction.guild;
  const user = interaction.user;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const category = await ensureTicketCategory(guild);
    const log = await ensureTicketLog(guild, category);
    const ticketId = await store.nextTicketId();
    const baseName = `ticket-${safeChannelName(user.username)}`;
    const existing = guild.channels.cache.find(
      (channel) => channel.name === baseName && channel.parentId === category.id,
    );
    const channelName = existing ? `${baseName}-${ticketId}` : baseName;
    const botId = guild.members.me.id;
    const overwrites = [
      { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      },
      ...staffRoles(guild).map((role) => ({
        id: role.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageMessages,
        ],
      })),
      {
        id: botId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages,
        ],
      },
    ];
    const channel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: category.id,
      topic: `Ticket #${ticketId} · ${user.tag} · ${String(reason).slice(0, 200)}`,
      permissionOverwrites: overwrites,
      reason: `Ticket #${ticketId} opened by ${user.tag}`,
    });
    await store.addTicket(channel.id, {
      ticketId,
      userId: user.id,
      createdAt: new Date().toISOString(),
      reason,
      claimedBy: null,
    });
    const embed = infoEmbed(
      `Thanks, ${user}.\n\n**Reason:** ${reason}\n\nA staff member will help you soon. Please do not ping staff.`,
      `Ticket #${ticketId}`,
    );
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("ticket_close")
        .setLabel("Close ticket")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("🔒"),
      new ButtonBuilder()
        .setCustomId("ticket_claim")
        .setLabel("Claim")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("🙋"),
    );
    await channel.send({
      content: `${user}`,
      embeds: [embed],
      components: [row],
      allowedMentions: { users: [user.id] },
    });
    if (log) {
      await log
        .send({
          embeds: [
            infoEmbed(
              `${user} opened ${channel}.\n\n**Reason:** ${reason}`,
              `Ticket #${ticketId} opened`,
            ),
          ],
        })
        .catch((error) => console.error("Ticket log failed:", error.message));
    }
    await interaction.editReply({ content: `Your ticket is open: ${channel}` });
  } catch (error) {
    console.error("Ticket creation failed:", error);
    await interaction.editReply({
      content: "I could not create the ticket. Check my Manage Channels permission.",
    });
  }
}

async function closeTicket(interaction, channel, ticket) {
  const member = interaction.member;
  if (!isStaff(member) && interaction.user.id !== ticket.userId) {
    return replyError(interaction, "Only the ticket owner or staff can close this ticket.");
  }
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  }
  let transcript = "No messages.";
  try {
    const fetched = await channel.messages.fetch({ limit: config.transcriptMaxMessages });
    const messages = [...fetched.values()].sort(
      (first, second) => first.createdTimestamp - second.createdTimestamp,
    );
    transcript = messages
      .map((message) => {
        const attachments = [...message.attachments.values()]
          .map((attachment) => attachment.url)
          .join(", ");
        const content = message.content || "";
        return `[${new Date(message.createdTimestamp).toISOString()}] ${message.author.tag}: ${content}${
          attachments ? ` [attachments: ${attachments}]` : ""
        }`;
      })
      .join("\n") || "No messages.";
  } catch (error) {
    console.error("Transcript fetch failed:", error.message);
    transcript = `Transcript could not be fetched: ${error.message}`;
  }
  const log = findChannel(interaction.guild, config.ticketLogChannelName);
  if (log) {
    const file = new AttachmentBuilder(
      Buffer.from(transcript, "utf8"),
      { name: `ticket-${ticket.ticketId || "log"}.txt` },
    );
    await log
      .send({
        embeds: [
          infoEmbed(
            `Ticket ${channel.name} closed by ${interaction.user}.\n\n**Opened by:** <@${ticket.userId}>\n**Reason:** ${ticket.reason || "No reason"}`,
            `Ticket #${ticket.ticketId || "?"} closed`,
          ),
        ],
        files: [file],
      })
      .catch((error) => console.error("Ticket log failed:", error.message));
  }
  await store.removeTicket(channel.id);
  await interaction.editReply({
    content: "Ticket closed. This channel will be removed in 5 seconds.",
  });
  await channel
    .send({
      embeds: [
        infoEmbed(
          "This ticket is closed. The channel will be removed in 5 seconds.",
          "Ticket closed",
        ),
      ],
    })
    .catch(() => {});
  setTimeout(() => {
    channel
      .delete(`Ticket #${ticket.ticketId || "?"} closed by ${interaction.user.tag}`)
      .catch((error) => console.error("Ticket delete failed:", error.message));
  }, 5000);
}

async function handleSetup(interaction) {
  if (!isAdmin(interaction.member)) {
    return replyError(interaction, "You need the Admin or Owner role to run setup.");
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guild = interaction.guild;
  const category = await ensureTicketCategory(guild);
  const log = await ensureTicketLog(guild, category);
  let keyRole = findRole(guild, config.keyRoleName);
  if (!keyRole) {
    keyRole = await ensureRole(guild, config.keyRoleName, {
      color: config.brandColor,
      reason: "Xevon support setup",
    });
  }
  const channel = findChannel(guild, config.supportChannelName) || interaction.channel;
  if (!channel || !channel.isTextBased()) {
    return interaction.editReply({
      content: "I could not find a text channel for the ticket panel.",
    });
  }
  if (!(await hasRecentPanel(channel, "ticket_open"))) {
    await channel.send(ticketPanel());
  }
  await interaction.editReply({
    content: `Ticket setup ready. Panel posted in ${channel}. Ticket logs: ${log ?? "not created"}. Key role: ${keyRole}.`,
  });
}

async function handleKeyCommand(interaction) {
  if (!isStaff(interaction.member)) {
    return replyError(interaction, "Only staff can manage keys.");
  }
  const subcommand = interaction.options.getSubcommand();
  if (subcommand === "create") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const user = interaction.options.getUser("user", true);
    const note = interaction.options.getString("note") || "";
    const key = generateKey(config.keyPrefix);
    const record = makeKeyRecord(key, { createdBy: interaction.user.id, note });
    await store.addKey(record);
    const embed = infoEmbed(
      `A key was created for you.\n\n\`${key}\`\n\nDo not share this key.`,
      "Your Xevon key",
    );
    try {
      await user.send({ embeds: [embed] });
      await interaction.editReply({
        content: `Key sent to ${user}. Prefix: \`${record.prefix}\`.`,
      });
    } catch (error) {
      await interaction.editReply({
        content: `I could not DM ${user}. Give them this key:\n\`${key}\`\n\nPrefix: \`${record.prefix}\``,
      });
    }
    return;
  }
  if (subcommand === "check") {
    const value = interaction.options.getString("key", true);
    const record = await store.findKey(hashKey(value));
    if (!record) {
      return replyEphemeral(interaction, {
        embeds: [errorEmbed("No key has that value.", "Key check")],
      });
    }
    const status = record.redeemedBy
      ? `Redeemed by <@${record.redeemedBy}> at ${record.redeemedAt}`
      : "Not redeemed";
    return replyEphemeral(interaction, {
      embeds: [
        infoEmbed(
          `Prefix: \`${record.prefix}\`\nStatus: ${status}\nCreated by: ${creatorLabel(record.createdBy)}\nNote: ${record.note || "—"}`,
          "Key check",
        ),
      ],
    });
  }
  if (subcommand === "list") {
    const keys = await store.listKeys(15);
    const lines = keys.map(
      (record) =>
        `\`${record.prefix}…\` — ${
          record.redeemedBy ? `used by <@${record.redeemedBy}>` : "unused"
        } — ${creatorLabel(record.createdBy)}`,
    );
    return replyEphemeral(interaction, {
      embeds: [infoEmbed(lines.join("\n") || "No keys yet.", "Recent keys")],
    });
  }
}

async function handleCommand(interaction) {
  const name = interaction.commandName;
  if (name === "setup") return handleSetup(interaction);
  if (name === "ticket") return showTicketModal(interaction);
  if (name === "close") {
    const ticket = await store.getTicket(interaction.channelId);
    if (!ticket) return replyError(interaction, "This is not an open ticket.");
    return closeTicket(interaction, interaction.channel, ticket);
  }
  if (name === "add" || name === "remove") {
    if (!isStaff(interaction.member)) {
      return replyError(interaction, "Only staff can change ticket access.");
    }
    const ticket = await store.getTicket(interaction.channelId);
    if (!ticket) return replyError(interaction, "This is not an open ticket.");
    const user = interaction.options.getUser("user", true);
    const allow = name === "add";
    await interaction.channel.permissionOverwrites.edit(user.id, {
      ViewChannel: allow,
      SendMessages: allow,
      ReadMessageHistory: allow,
    });
    return replyEphemeral(interaction, {
      embeds: [
        successEmbed(
          allow
            ? `${user} can now see and post in this ticket.`
            : `${user} can no longer see or post in this ticket.`,
          allow ? "User added" : "User removed",
        ),
      ],
    });
  }
  if (name === "key") return handleKeyCommand(interaction);
  if (name === "redeem") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const role = findRole(interaction.guild, config.keyRoleName);
    if (!role) {
      return interaction.editReply({
        content: "The Key role is missing. Ask staff to run /setup.",
      });
    }
    if (!interaction.member) {
      return interaction.editReply({ content: "Use this command in the server." });
    }
    const value = interaction.options.getString("key", true);
    const hash = hashKey(value);
    const record = await store.findKey(hash);
    if (!record) {
      return interaction.editReply({ content: "That key is not valid." });
    }
    if (record.redeemedBy) {
      return interaction.editReply({ content: "That key was already used." });
    }
    try {
      await interaction.member.roles.add(role, "Redeemed a Xevon key");
    } catch (error) {
      console.error("Key role add failed:", error.message);
      return interaction.editReply({
        content: "I could not give you the Key role. Ask staff to move my role higher.",
      });
    }
    const redeemed = await store.redeemKey(hash, interaction.user.id);
    if (!redeemed) {
      return interaction.editReply({
        content: "That key was used before I could save it. Ask staff for a new key.",
      });
    }
    return interaction.editReply({
      embeds: [successEmbed("Key redeemed. You now have the Key role.", "Key redeemed")],
    });
  }
  if (name === "help") {
    return replyEphemeral(interaction, {
      embeds: [
        infoEmbed(
          "`/ticket` — open a private support ticket\n`/close` — close your ticket\n`/redeem <key>` — redeem a key\n`/help` — this list\n\nStaff: `/setup`, `/add`, `/remove`, `/key create`, `/key check`, `/key list`.",
          "Support commands",
        ),
      ],
    });
  }
}

async function handleButton(interaction) {
  if (interaction.customId === "ticket_open") {
    return showTicketModal(interaction);
  }
  if (interaction.customId === "ticket_close") {
    const ticket = await store.getTicket(interaction.channelId);
    if (!ticket) return replyError(interaction, "This is not an open ticket.");
    return closeTicket(interaction, interaction.channel, ticket);
  }
  if (interaction.customId === "ticket_claim") {
    if (!isStaff(interaction.member)) {
      return replyError(interaction, "Only staff can claim tickets.");
    }
    const ticket = await store.getTicket(interaction.channelId);
    if (!ticket) return replyError(interaction, "This is not an open ticket.");
    await store.updateTicket(interaction.channelId, { claimedBy: interaction.user.id });
    await interaction.channel
      .setTopic(
        `Ticket #${ticket.ticketId} · ${interaction.user.tag} claimed this`,
        "Ticket claimed",
      )
      .catch(() => {});
    return replyEphemeral(interaction, {
      embeds: [successEmbed(`Claimed by ${interaction.user}.`, "Ticket claimed")],
    });
  }
}

async function handleModal(interaction) {
  if (interaction.customId === "ticket_modal") {
    const reason = reasonText(interaction.fields.getTextInputValue("reason"));
    return createTicket(interaction, reason);
  }
}

async function handleInteraction(interaction) {
  try {
    if (interaction.isChatInputCommand()) return await handleCommand(interaction);
    if (interaction.isButton()) return await handleButton(interaction);
    if (interaction.isModalSubmit()) return await handleModal(interaction);
  } catch (error) {
    console.error(
      `Support interaction ${interaction.commandName || interaction.customId} failed:`,
      error,
    );
    if (interaction.isRepliable()) {
      await replyError(interaction, "The support bot hit an error. Please try again.").catch(
        () => {},
      );
    }
  }
}

module.exports = { handleInteraction };
