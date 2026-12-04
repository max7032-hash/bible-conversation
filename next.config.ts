import type { NextConfig } from "next"

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  outputFileTracingIncludes: {
    "/api/chat": ["./research.md", "./.generated/research-index.json"],
    "/api/speech": ["./scripts/synthesize-speech.py"],
  },
}

export default config
