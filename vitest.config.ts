// Test discovery: root test/ only, never src/.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text", "html"],
      reportsDirectory: "reports/coverage",
      thresholds: { statements: 85, branches: 80, functions: 90, lines: 90 },
    },
  },
});
