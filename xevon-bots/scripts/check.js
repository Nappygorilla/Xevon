#!/usr/bin/env node
const { execFileSync } = require("node:child_process");
const { readdirSync } = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const files = [];

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "data" || entry.name === ".git") {
      continue;
    }
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".js")) files.push(full);
  }
}

walk(root);

let failed = false;
for (const file of files) {
  const relative = path.relative(root, file);
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
    console.log(`ok ${relative}`);
  } catch (error) {
    failed = true;
    console.error(`FAIL ${relative}\n${error.stderr?.toString() || error.message}`);
  }
}

let supportCommands;
let modCommands;
try {
  ({ commands: supportCommands } = require("../support/commands"));
  ({ commands: modCommands } = require("../mod/commands"));
} catch (error) {
  console.error("FAIL command modules could not be loaded:", error.message);
  process.exit(1);
}

for (const [label, commands] of [
  ["support", supportCommands],
  ["mod", modCommands],
]) {
  const names = new Set();
  for (const command of commands) {
    let json;
    try {
      json = command.toJSON();
    } catch (error) {
      failed = true;
      console.error(`FAIL ${label}: command could not be serialized: ${error.message}`);
      continue;
    }
    if (names.has(json.name)) {
      failed = true;
      console.error(`FAIL ${label}: duplicate command ${json.name}`);
      continue;
    }
    names.add(json.name);
    console.log(`command ${label}/${json.name}`);
  }
  if (names.size !== commands.length) failed = true;
}

console.log(`\n${files.length} JS files checked.`);
if (failed) process.exit(1);
