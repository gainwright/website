import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server build, used by the Dockerfile.
  output: "standalone",
  // Short addresses for the three things we build, for posts and emails. Each lands on its part of the home page.
  async redirects() {
    return [
      { source: "/claude", destination: "/#claude", permanent: false },
      { source: "/crm", destination: "/#crm", permanent: false },
      { source: "/training", destination: "/#training", permanent: false },
      { source: "/education", destination: "/#training", permanent: false },
    ];
  },
};

export default nextConfig;
