import { cp, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const destination = resolve(root, "www");
await mkdir(destination, { recursive: true });

for (const item of ["index.html", "styles.css", "manifest.webmanifest", "sw.js", "src", "assets"]) {
  await cp(resolve(root, item), resolve(destination, item), { recursive: true, force: true });
}

console.log(`Web app copied to ${destination}`);
