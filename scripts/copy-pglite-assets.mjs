import { copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bundle = join(
  root,
  ".vercel/output/functions/__server.func/_libs/electric-sql__pglite.mjs",
);
const dist = join(root, "node_modules/@electric-sql/pglite/dist");
const files = ["pglite.data", "pglite.wasm", "initdb.wasm"];

if (!existsSync(bundle)) {
  console.log("[pglite] bundle not found, skipping asset copy");
  process.exit(0);
}

const targetDir = dirname(bundle);
for (const name of files) {
  copyFileSync(join(dist, name), join(targetDir, name));
}
console.log("[pglite] copied data and wasm next to the server bundle");
