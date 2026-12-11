import type { NextConfig } from "next";
const config: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  turbopack: { root: process.cwd() },
  agentRules: false,
  experimental: { cpus: 3, agentUpgrade: false },
  poweredByHeader: false,
  devIndicators: false,
};
export default config;
