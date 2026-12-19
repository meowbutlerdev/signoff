import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const playgroundDir = path.join(rootDir, "playground");
const distDir = path.join(playgroundDir, "dist");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: [path.join(playgroundDir, "src/main.ts")],
  outfile: path.join(distDir, "app.js"),
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  target: ["es2022"],
});

for (const asset of ["index.html", "styles.css"]) {
  fs.copyFileSync(path.join(playgroundDir, asset), path.join(distDir, asset));
}

console.log("[signoff] Built static playground to playground/dist");
