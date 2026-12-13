const path = require("node:path");

const GUILD_ID = process.env.GUILD_ID || "1580995128628088832";
const SUPPORT_TOKEN = process.env.DISCORD_SUPPORT_TOKEN || "";
const MOD_TOKEN = process.env.DISCORD_MOD_TOKEN || "";
const SITE_URL = (process.env.SITE_URL || "https://nappygorilla.github.io/Xevon")
  .trim()
  .replace(/\/+$/, "");
const WORKINK_API = (process.env.WORKINK_API || "https://work.ink/_api/v2/token/isValid")
  .trim()
  .replace(/\/+$/, "");
const DISCORD_INVITE = process.env.DISCORD_INVITE || "https://discord.gg/8b6CGX7jbp";
const MONGODB_URI = (process.env.MONGODB_URI || "").trim();
const MONGODB_DB = process.env.MONGODB_DB || "xevon";
const PORT = Number(process.env.PORT || 3000);
const AUTO_PING = process.env.AUTO_PING !== "0";
const AUTO_PING_SECONDS = Math.max(60, Number(process.env.AUTO_PING_SECONDS || 600));
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "..", "data");

const STAFF_ROLE_NAMES = ["Staff", "Dev", "Moderator", "Admin", "Owner"];
const ADMIN_ROLE_NAMES = ["Admin", "Owner"];

const TICKET_CATEGORY_NAME = "Tickets";
const TICKET_LOG_CHANNEL_NAME = "ticket-logs";
const VERIFY_CATEGORY_NAME = "Verify";
const VERIFY_CHANNEL_NAME = "verify";
const MOD_LOG_CHANNEL_NAME = "mod-log";
const SUPPORT_CHANNEL_NAME = "support";
const ANNOUNCEMENTS_CHANNEL_NAME = "announcements";
const CHANGELOG_CHANNEL_NAME = "changelog";
const GENERAL_CHANNEL_NAME = "general";
const INTRODUCTIONS_CHANNEL_NAME = "introductions";
const COMMUNITY_CATEGORY_NAME = "COMMUNITY";
const STAFF_CATEGORY_NAME = "STAFF";
const INFORMATION_CATEGORY_NAME = "INFORMATION";

const VERIFIED_ROLE_NAME = "Verified";
const MEMBER_ROLE_NAME = "Member";
const KEY_ROLE_NAME = "Key";
const KEY_PREFIX = "XEVON";

const BRAND_COLOR = 0xfacc15;
const SUCCESS_COLOR = 0x22c55e;
const DANGER_COLOR = 0xef4444;
const WARNING_COLOR = 0xf59e0b;
const NEUTRAL_COLOR = 0x64748b;

const TRANSCRIPT_MAX_MESSAGES = 200;

module.exports = {
  guildId: GUILD_ID,
  supportToken: SUPPORT_TOKEN,
  modToken: MOD_TOKEN,
  siteUrl: SITE_URL,
  workInkApi: WORKINK_API,
  discordInvite: DISCORD_INVITE,
  mongodbUri: MONGODB_URI,
  mongodbDb: MONGODB_DB,
  port: PORT,
  autoPing: AUTO_PING,
  autoPingSeconds: AUTO_PING_SECONDS,
  dataDir: DATA_DIR,
  staffRoleNames: STAFF_ROLE_NAMES,
  adminRoleNames: ADMIN_ROLE_NAMES,
  ticketCategoryName: TICKET_CATEGORY_NAME,
  ticketLogChannelName: TICKET_LOG_CHANNEL_NAME,
  verifyCategoryName: VERIFY_CATEGORY_NAME,
  verifyChannelName: VERIFY_CHANNEL_NAME,
  modLogChannelName: MOD_LOG_CHANNEL_NAME,
  supportChannelName: SUPPORT_CHANNEL_NAME,
  announcementsChannelName: ANNOUNCEMENTS_CHANNEL_NAME,
  changelogChannelName: CHANGELOG_CHANNEL_NAME,
  generalChannelName: GENERAL_CHANNEL_NAME,
  introductionsChannelName: INTRODUCTIONS_CHANNEL_NAME,
  communityCategoryName: COMMUNITY_CATEGORY_NAME,
  staffCategoryName: STAFF_CATEGORY_NAME,
  informationCategoryName: INFORMATION_CATEGORY_NAME,
  verifiedRoleName: VERIFIED_ROLE_NAME,
  memberRoleName: MEMBER_ROLE_NAME,
  keyRoleName: KEY_ROLE_NAME,
  keyPrefix: KEY_PREFIX,
  brandColor: BRAND_COLOR,
  successColor: SUCCESS_COLOR,
  dangerColor: DANGER_COLOR,
  warningColor: WARNING_COLOR,
  neutralColor: NEUTRAL_COLOR,
  transcriptMaxMessages: TRANSCRIPT_MAX_MESSAGES,
};
