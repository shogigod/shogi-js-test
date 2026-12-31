// Verify every KI2 file in a corpus directory parses and replays legally.
//
// Usage: node scripts/verify-ki2-corpus.mjs <corpus-dir> <checkpoint.json>
// The checkpoint records per-file results and is rewritten atomically as
// work proceeds, so an interrupted run resumes where it stopped. Delete
// the checkpoint to force a full re-verification. Corpus data itself is
// never copied into this repository.

import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parseKi2GameBytes } from "../dist/index.js";

// All .ki2 files under a directory, recursively, sorted.
function corpusFiles(root) {
  const files = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...corpusFiles(path));
    } else if (entry.name.endsWith(".ki2")) {
      files.push(path);
    }
  }
  return files.sort();
}

// Failure class from an error message, with specifics stripped.
function classify(message) {
  return message.replace(/: .*$/, "").replace(/\d+/g, "N").trim();
}

const [corpusDir, checkpointPath] = process.argv.slice(2);
if (!corpusDir || !checkpointPath) {
  console.error("usage: node scripts/verify-ki2-corpus.mjs <corpus-dir> <checkpoint.json>");
  process.exit(2);
}

const checkpoint = existsSync(checkpointPath)
  ? JSON.parse(readFileSync(checkpointPath, "utf8"))
  : { results: {} };

// Atomic checkpoint save: write beside, then rename over.
function saveCheckpoint() {
  const tmp = `${checkpointPath}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(checkpoint, null, 2)}\n`);
  renameSync(tmp, checkpointPath);
}

const files = corpusFiles(corpusDir);
let done = 0;
for (const file of files) {
  const key = relative(corpusDir, file);
  if (checkpoint.results[key]) {
    done += 1;
    continue;
  }
  try {
    const game = parseKi2GameBytes(readFileSync(file));
    checkpoint.results[key] = { ok: true, moves: game.moves.length };
  } catch (error) {
    checkpoint.results[key] = { ok: false, error: String(error?.message ?? error) };
  }
  done += 1;
  if (done % 100 === 0) {
    saveCheckpoint();
    console.log(`${done}/${files.length}`);
  }
}
saveCheckpoint();

const results = Object.values(checkpoint.results);
const ok = results.filter((result) => result.ok);
const failures = results.filter((result) => !result.ok);
const classes = new Map();
for (const failure of failures) {
  const name = classify(failure.error);
  classes.set(name, (classes.get(name) ?? 0) + 1);
}
console.log(
  JSON.stringify(
    {
      files: files.length,
      parsed: ok.length,
      moves: ok.reduce((sum, result) => sum + result.moves, 0),
      failed: failures.length,
      failureClasses: Object.fromEntries([...classes.entries()].sort((a, b) => b[1] - a[1])),
    },
    null,
    2,
  ),
);
process.exit(failures.length === 0 ? 0 : 1);
