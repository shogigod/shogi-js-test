// Perft benchmark with checkpoint resume and memory spill.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { handicapPosition, initialPosition, perft, type Position } from "../src/index.ts";
import { checkpointPath, shouldSpill } from "./checkpoint.ts";

// One benchmark case: position, depth, known node count if any.
interface BenchCase {
  name: string;
  position: Position;
  depth: number;
  expected?: number;
}

// Fixed suite; the initial counts are known perft values.
const SUITE: BenchCase[] = [
  { name: "initial-3", position: initialPosition(), depth: 3, expected: 25470 },
  { name: "initial-4", position: initialPosition(), depth: 4, expected: 719731 },
  { name: "two-piece-3", position: handicapPosition("two-piece"), depth: 3 },
  { name: "ten-piece-3", position: handicapPosition("ten-piece"), depth: 3 },
];

// Checkpoint shape: finished case results by name.
interface Checkpoint {
  results: Record<string, { nodes: number; milliseconds: number }>;
}

// Load a checkpoint, or start empty.
function load(path: string): Checkpoint {
  if (!existsSync(path)) {
    return { results: {} };
  }
  return JSON.parse(readFileSync(path, "utf8")) as Checkpoint;
}

// Persist the checkpoint to disk.
function save(path: string, checkpoint: Checkpoint): void {
  writeFileSync(path, `${JSON.stringify(checkpoint, null, 2)}\n`);
}

// Run unfinished cases, checkpointing after each one.
function main(): void {
  const path = checkpointPath(process.argv.slice(2));
  const limit = Number(process.env["BENCH_MEMORY_LIMIT_MB"] ?? 512);
  const checkpoint = load(path);
  for (const benchCase of SUITE) {
    const done = checkpoint.results[benchCase.name];
    if (done) {
      console.log(`${benchCase.name}: resumed nodes=${done.nodes} ms=${done.milliseconds}`);
      continue;
    }
    const started = performance.now();
    const nodes = perft(benchCase.position, benchCase.depth);
    const milliseconds = Math.round(performance.now() - started);
    if (benchCase.expected !== undefined && nodes !== benchCase.expected) {
      throw new Error(`${benchCase.name}: nodes ${nodes} != expected ${benchCase.expected}`);
    }
    checkpoint.results[benchCase.name] = { nodes, milliseconds };
    save(path, checkpoint);
    if (shouldSpill(process.memoryUsage().heapUsed, limit)) {
      save(path, checkpoint);
      console.log(`${benchCase.name}: heap over ${limit}MB, checkpoint spilled to disk`);
    }
    console.log(`${benchCase.name}: nodes=${nodes} ms=${milliseconds}`);
  }
}

main();
