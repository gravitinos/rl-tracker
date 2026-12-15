import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // Tests always run on the in-memory store and demo data, whatever .env.local holds.
    env: { DATABASE_URL: "", BALLCHASING_API_KEY: "", CRON_SECRET: "" },
  },
});
