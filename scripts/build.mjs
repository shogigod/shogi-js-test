// Build dist: tsc emit plus declaration specifier fix.

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = process.argv[2] ?? "dist";

// Fresh output directory.
rmSync(outDir, { recursive: true, force: true });

// Transpile src to ESM JavaScript and declarations.
execFileSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "-p", "tsconfig.build.json", "--outDir", outDir],
  { stdio: "inherit" },
);

// Declaration emit keeps .ts specifiers; point them at the .js files.
for (const name of readdirSync(outDir)) {
  if (!name.endsWith(".d.ts")) continue;
  const path = join(outDir, name);
  const text = readFileSync(path, "utf8");
  writeFileSync(path, text.replace(/(\.\.?\/[^"]*)\.ts"/g, '$1.js"'));
}
