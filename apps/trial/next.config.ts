import type { NextConfig } from "next";

const config: NextConfig = {
  // The package has no build step yet, so Next.js compiles its source.
  transpilePackages: ["@tidebase-ui/react"],
  // The dev button covers the bottom left corner of the screen.
  devIndicators: false,
};

export default config;
