import { defineConfig } from "drizzle-kit";

// `npm run db:generate -- --name <what-changed>` writes the next numbered migration from lib/db/schema.ts.
export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
});
