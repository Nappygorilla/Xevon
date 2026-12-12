const { EmbedBuilder } = require("discord.js");
const config = require("./config");

function baseEmbed(title, description, color = config.brandColor) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "Xevon" })
    .setTimestamp();
}

function successEmbed(description, title = "Done") {
  return baseEmbed(title, description, config.successColor);
}

function errorEmbed(description, title = "Something went wrong") {
  return baseEmbed(title, description, config.dangerColor);
}

function infoEmbed(description, title = "Xevon") {
  return baseEmbed(title, description, config.brandColor);
}

module.exports = { baseEmbed, successEmbed, errorEmbed, infoEmbed };
