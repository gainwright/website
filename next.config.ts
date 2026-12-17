import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server build, used by the Dockerfile.
  output: "standalone",
  async redirects() {
    return [{ source: "/education", destination: "/training", permanent: false }];
  },
};

export default nextConfig;
