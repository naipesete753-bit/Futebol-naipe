import { access } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import process from "node:process";

const root = resolve(import.meta.dirname, "..");
const androidDirectory = resolve(root, "android");
const capExecutable = resolve(root, "node_modules", ".bin", process.platform === "win32" ? "cap.cmd" : "cap");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run(process.execPath, [resolve(root, "scripts/prepare-web.mjs")]);
let androidExists = false;
try {
  await access(androidDirectory);
  androidExists = true;
} catch {
  // O template Android só é gerado na primeira execução.
}

run(capExecutable, androidExists ? ["sync", "android"] : ["add", "android"]);
