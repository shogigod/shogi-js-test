/**
 * Mutation testing over the library core, run periodically with
 * `pnpm exec nx test-mutation`; not part of the check chain.
 * Plugins are named explicitly for pnpm's isolated layout.
 */
import type { PartialStrykerOptions } from "@stryker-mutator/api/core";

const config: PartialStrykerOptions = {
  packageManager: "pnpm",
  plugins: ["@stryker-mutator/typescript-checker", "@stryker-mutator/vitest-runner"],
  reporters: ["progress", "clear-text"],
  testRunner: "vitest",
  coverageAnalysis: "perTest",
  incremental: true,
  timeoutMS: 60000,
  dryRunTimeoutMinutes: 10,
  vitest: {
    configFile: "vitest.stryker.config.ts",
    dir: ".",
    pool: "forks",
  },
  checkers: ["typescript"],
  tsconfigFile: "tsconfig.stryker.json",
  mutate: ["src/**/*.ts"],
  ignorePatterns: [
    "**",
    "!src/**",
    "!test/**",
    "!tsconfig.json",
    "!tsconfig.stryker.json",
    "!package.json",
    "!*.config.ts",
    "!vitest.stryker.config.ts",
  ],
};

export default config;
