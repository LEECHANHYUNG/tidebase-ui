import { defineConfig } from "vitest/config";

// Most tests start Turborepo or Changesets several times.
export default defineConfig({ test: { testTimeout: 60_000 } });
