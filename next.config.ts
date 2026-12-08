import type { NextConfig } from "next"

const onnxPlatformFiles = "/bin/napi-v6/" + process.platform + "/" + process.arch + "/*"

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  serverExternalPackages: ["onnxruntime-node"],
  outputFileTracingIncludes: {
    "/api/chat": ["./research.md", "./.generated/research-index.json"],
    "/api/speech": [
      "./scripts/synthesize-speech.py",
      "./node_modules/onnxruntime-node" + onnxPlatformFiles,
      "./node_modules/.pnpm/onnxruntime-node@*/node_modules/onnxruntime-node" + onnxPlatformFiles,
    ],
  },
  outputFileTracingExcludes: {
    "/api/*": ["./.generated/speech/**/*", "./.generated/assistant/**/*"],
  },
}

export default config
