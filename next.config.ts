import type { NextConfig } from "next";
import { DEMO_HOST, DEMO_PAGES } from "./lib/demos";

const nextConfig: NextConfig = {
  // Self-contained server build, used by the Dockerfile.
  output: "standalone",
  // On the demos' address, its paths are this app's demo pages (see lib/demos.ts and proxy.ts).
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
