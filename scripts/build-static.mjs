// Only the application entry point, its local resources and reviewed vendor files
// belong in the public folder. This build also works without a Git checkout.
import { copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "dist");
const html = readFileSync(join(root, "index.html"), "utf8");
const files = new Set(["index.html", "LICENSE", "THIRD_PARTY.md"]);
for (const [, name] of html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))"/g)) {
  files.add(name);
}
const vendor = readFileSync(new URL("vendor-files.txt", import.meta.url), "utf8");
for (const name of vendor.trim().split(/\r?\n/)) {
  if (!/^vendor\/(pdfjs|tesseract)\/[\w./-]+$/.test(name) || name.includes("..")) {
    throw new Error("Invalid vendor path in scripts/vendor-files.txt");
  }
  files.add(name);
}

// Refuse stale output or symlinks instead of deleting or publishing them.
function checkOutput(folder, prefix = "") {
  if (lstatSync(folder).isSymbolicLink()) throw new Error("Linked output directory");
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const name = prefix + item.name;
    if (item.isDirectory()) checkOutput(join(folder, item.name), name + "/");
    else if (!item.isFile() || !files.has(name)) throw new Error("Unexpected output: " + name);
  }
}

mkdirSync(output, { recursive: true });
checkOutput(output);
for (const name of files) {
  const source = join(root, name);
  if (!lstatSync(source).isFile()) throw new Error("Expected a file: " + name);
  const destination = join(output, name);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}
console.log("Prepared", files.size, "static files in dist/");
