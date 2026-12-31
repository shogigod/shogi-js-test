// Checkpoint helpers for long benchmark runs.

// Whether heap use passed the spill threshold.
export function shouldSpill(heapUsedBytes: number, limitMegabytes: number): boolean {
  return heapUsedBytes > limitMegabytes * 1024 * 1024;
}

// Checkpoint path from argv; long runs refuse to start without one.
export function checkpointPath(argv: string[]): string {
  const index = argv.indexOf("--checkpoint");
  const path = index >= 0 ? argv[index + 1] : undefined;
  if (!path) {
    throw new Error("bench requires --checkpoint <path>");
  }
  return path;
}
