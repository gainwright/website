import type { NextConfig } from "next";
import { DEMO_HOST, DEMO_PAGES } from "./lib/demos";

const nextConfig: NextConfig = {
  // Self-contained server build, used by the Dockerfile.
  output: "standalone",
  // On the demos' address, its paths are this app's demo pages (see lib/demos.ts and proxy.ts).
  // Short addresses for the three things we build, for posts and emails. Each lands on its part of the home page.
  async redirects() {
    return [
      { source: "/claude", destination: "/#claude", permanent: false },
      { source: "/crm", destination: "/#crm", permanent: false },
      { source: "/training", destination: "/#training", permanent: false },
      { source: "/education", destination: "/#training", permanent: false },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: Object.entries(DEMO_PAGES).map(([source, destination]) => ({
        source,
        destination,
        has: [{ type: "host" as const, value: DEMO_HOST }],
      })),
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
