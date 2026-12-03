import type { NextConfig } from "next"

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  outputFileTracingIncludes: {
    "/api/chat": ["./research.md", "./.generated/research-index.json"],
  },
}

export default config
