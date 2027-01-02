import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server build, used by the Dockerfile.
  output: "standalone",
  // Loaded from node_modules when the CRM opens its database (lib/db/client.ts), not squashed into the build.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Lets PostHog show a crash in our own code, not the squashed kind. The repo is public, so this gives nothing away.
  productionBrowserSourceMaps: true,
  async redirects() {
    return [{ source: "/education", destination: "/training", permanent: false }];
  },
};

export default nextConfig;
