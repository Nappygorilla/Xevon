import { cp, mkdir, readdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });

for (const entry of await readdir("xevon-site")) {
  await cp(`xevon-site/${entry}`, `dist/${entry}`, { recursive: true });
}

console.log("Copied xevon-site to dist");
