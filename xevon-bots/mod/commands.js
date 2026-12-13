const { ChannelType, PermissionFlagsBits, SlashCommandBuilder } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Set up verification, the community gate and the mod log")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("verify")
    .setDescription("Verify your account and unlock the community"),

  new SlashCommandBuilder()
    .setName("verifypanel")
    .setDescription("Post the verification panel in this channel"),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Kick a member")
    .addUserOption((option) =>
      option.setName("user").setDescription("Member to kick").setRequired(true),
    )
    .addStringOption((option) =>
      option.setName("reason").setDescription("Reason").setMaxLength(500),
    ),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Ban a user")
    .addUserOption((option) =>
      option.setName("user").setDescription("User to ban").setRequired(true),
    )
    .addStringOption((option) =>
      option.setName("reason").setDescription("Reason").setMaxLength(500),
    )
    .addIntegerOption((option) =>
      option
        .setName("delete_days")
        .setDescription("Delete this many days of their messages (0-7)")
        .setMinValue(0)
        .setMaxValue(7),
    ),

  new SlashCommandBuilder()
    .setName("timeout")
    .setDescription("Timeout a member")
    .addUserOption((option) =>
      option.setName("user").setDescription("Member to timeout").setRequired(true),
    )
    .addIntegerOption((option) =>
      option
        .setName("minutes")
        .setDescription("Length in minutes (1-40320)")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(40320),
    )
    .addStringOption((option) =>
      option.setName("reason").setDescription("Reason").setMaxLength(500),
    ),

  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Warn a member and save the warning")
    .addUserOption((option) =>
      option.setName("user").setDescription("Member to warn").setRequired(true),
    )
    .addStringOption((option) =>
      option.setName("reason").setDescription("Reason").setRequired(true).setMaxLength(500),
    ),

  new SlashCommandBuilder()
    .setName("warnings")
    .setDescription("Show a member's warnings")
    .addUserOption((option) =>
      option.setName("user").setDescription("Member").setRequired(true),
    ),

  new SlashCommandBuilder()
    .setName("clearwarnings")
    .setDescription("Clear a member's warnings")
    .addUserOption((option) =>
      option.setName("user").setDescription("Member").setRequired(true),
    ),

  new SlashCommandBuilder()
    .setName("purge")
    .setDescription("Delete recent messages")
    .addIntegerOption((option) =>
      option
        .setName("amount")
        .setDescription("How many messages (1-100)")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100),
    )
    .addUserOption((option) =>
      option.setName("user").setDescription("Only delete this user's messages"),
    ),

  new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Set slowmode in a text channel")
    .addIntegerOption((option) =>
      option
        .setName("seconds")
        .setDescription("Seconds (0-21600, 0 is off)")
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(21600),
    )
    .addChannelOption((option) =>
      option
        .setName("channel")
        .setDescription("Channel (defaults to this one)")
        .addChannelTypes(ChannelType.GuildText),
    ),

  new SlashCommandBuilder()
    .setName("update")
    .setDescription("Post a Xevon update")
    .addStringOption((option) =>
      option
        .setName("title")
        .setDescription("Update title")
        .setRequired(true)
        .setMaxLength(250),
    )
    .addStringOption((option) =>
      option
        .setName("body")
        .setDescription("Update text")
        .setRequired(true)
        .setMaxLength(4000),
    )
    .addStringOption((option) =>
      option.setName("link").setDescription("Optional link").setMaxLength(500),
    )
    .addStringOption((option) =>
      option
        .setName("channel")
        .setDescription("Where to post")
        .addChoices(
          { name: "announcements", value: "announcements" },
          { name: "changelog", value: "changelog" },
        ),
    ),

  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Post a service status update")
    .addStringOption((option) =>
      option
        .setName("state")
        .setDescription("Current state")
        .setRequired(true)
        .addChoices(
          { name: "operational", value: "operational" },
          { name: "degraded", value: "degraded" },
          { name: "offline", value: "offline" },
        ),
    )
    .addStringOption((option) =>
      option.setName("message").setDescription("Extra details").setMaxLength(1000),
    ),

  new SlashCommandBuilder()
    .setName("site")
    .setDescription("Show the official Xevon website"),

  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Show the Xevon Guard commands"),
];

module.exports = { commands };
