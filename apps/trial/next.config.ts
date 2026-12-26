import type { NextConfig } from "next";

const config: NextConfig = {
  // The package has no build step yet, so Next.js compiles its source.
  transpilePackages: ["@tidebase-ui/react"],
  // The dev button covers the bottom left corner of the screen.
  devIndicators: false,
  // Keeps `next dev` from writing its own AGENTS.md into the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
