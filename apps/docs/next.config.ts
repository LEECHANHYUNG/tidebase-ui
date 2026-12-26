import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

const config: NextConfig = {
  // Keeps `next dev` from writing its own AGENTS.md into the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
};

export default createMDX()(config);
