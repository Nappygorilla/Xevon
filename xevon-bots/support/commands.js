const { PermissionFlagsBits, SlashCommandBuilder } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Create the ticket channels and post the support panel")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Open a private support ticket"),

  new SlashCommandBuilder()
    .setName("close")
    .setDescription("Close this support ticket"),

  new SlashCommandBuilder()
    .setName("add")
    .setDescription("Add a user to this ticket")
    .addUserOption((option) =>
      option.setName("user").setDescription("User to add").setRequired(true),
    ),

  new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Remove a user from this ticket")
    .addUserOption((option) =>
      option.setName("user").setDescription("User to remove").setRequired(true),
    ),

  new SlashCommandBuilder()
    .setName("key")
    .setDescription("Create and check Xevon keys")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("create")
        .setDescription("Create a key and DM it to a user")
        .addUserOption((option) =>
          option.setName("user").setDescription("User who gets the key").setRequired(true),
        )
        .addStringOption((option) =>
          option.setName("note").setDescription("Optional note").setMaxLength(500),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("check")
        .setDescription("Check if a key is valid or used")
        .addStringOption((option) =>
          option.setName("key").setDescription("The key to check").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("list").setDescription("Show the most recent keys"),
    ),

  new SlashCommandBuilder()
    .setName("redeem")
    .setDescription("Redeem a Xevon key")
    .addStringOption((option) =>
      option.setName("key").setDescription("The key you received").setRequired(true),
    ),

  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Show the support commands"),
];

module.exports = { commands };
