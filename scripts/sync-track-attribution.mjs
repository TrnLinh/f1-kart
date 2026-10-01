// Keep the original Spa/base notice intact and append each circuit's notices.
import { readdir, readFile, writeFile } from "node:fs/promises";
const data = new URL("../src/track/data/", import.meta.url);
const names = (await readdir(data)).filter(name => name.endsWith("-ATTRIBUTION.md")).sort();
const base = await readFile(new URL("ATTRIBUTION.md", data), "utf8");
const notices = await Promise.all(names.map(name => readFile(new URL(name, data), "utf8")));
await writeFile(new URL("../public/track-data-attribution.txt", import.meta.url),
  [base.trimEnd(), ...notices.map(notice => notice.trimEnd())].join("\n\n---\n\n") + "\n");
console.log(`Distributed Spa/base and ${names.length} additional track notices.`);
