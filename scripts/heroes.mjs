// Lager public/monsters/mike.gmon og fluffy.gmon: heltene slik de er tegnet i src/data/bondelandsbyen.html,
// som figurer den nye eventyrverdenen kan bruke. Hver del (kropp, øye, fot, øre, hale, støvel, krone, kappe …)
// blir ett ledd i figuren, og koden i src/adventure/scene/hero.ts stiller leddene.
//
//   node scripts/heroes.mjs        (krever playwright; kjøres bare når heltene endrer utseende)
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

export const PARTS = {
  mike: ["mike", "eye", "pupil", "blink", "footL", "footR", "boot-1", "boot1", "crownKit", "cape"],
  fluffy: ["fluffyBody", "fluffyHead", "fluffyEyes", "fluffyBlink", "fluffyEar-1", "fluffyEar1", "fluffyArm-1", "fluffyArm1", "fluffyFoot-1", "fluffyFoot1", "fluffyTail", "boot-1", "boot1", "crownKit", "cape"],
};
const html = readFileSync("src/data/bondelandsbyen.html", "utf8").replace("const parts=Object.fromEntries(batches.map(b=>[b.id,b]));", "const parts=Object.fromEntries(batches.map(b=>[b.id,b]));window.__parts=parts;");
const browser = await chromium.launch();
const page = await browser.newPage();
await page.route("**/*", (r) => r.abort());
await page.setContent(html, { waitUntil: "commit" });
await page.waitForFunction(() => !!window.__parts, null, { timeout: 60000 });
for (const [hero, names] of Object.entries(PARTS)) {
  const parts = await page.evaluate((ids) => ids.map((id) => Array.from(window.__parts[id].verts, (v) => Math.round(v * 1e5) / 1e5)), names);
  writeFileSync(`/tmp/${hero}.json`, JSON.stringify({ names, parts }));
  console.log(execFileSync("bun", ["scripts/hero-pack.ts", `/tmp/${hero}.json`, `public/monsters/${hero}.gmon`], { encoding: "utf8" }).trim());
}
await browser.close();
