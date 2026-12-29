import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The stored cats are read from disk, which the bundler cannot see.
  outputFileTracingIncludes: { "/api/days": ["./public/cats/**"] },
};

export default nextConfig;
