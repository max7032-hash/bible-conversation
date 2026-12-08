import { createHash, randomFillSync, randomUUID } from "node:crypto"
import { createWriteStream } from "node:fs"
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { Transform } from "node:stream"
import { pipeline } from "node:stream/promises"
import { SupertonicEngine } from "@yomiscript/supertonic"
import * as ort from "onnxruntime-node"
import { gentleKoreanVoice } from "@/lib/voice-profile"

const revision = "aafc6e32416a594460b32413efc49d7fe4ce6d46"
const modelOrigin = "https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/" + revision + "/"
const modelCache = join(tmpdir(), "bible-supertonic-" + revision)
const assets = new Map<string, readonly [number, string]>([
  ["onnx/duration_predictor.onnx", [3_700_147, "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db"]],
  ["onnx/text_encoder.onnx", [36_416_150, "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff"]],
  ["onnx/vector_estimator.onnx", [256_534_781, "883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c"]],
  ["onnx/vocoder.onnx", [101_424_195, "085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba"]],
  ["onnx/tts.json", [8_253, "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09"]],
  ["onnx/unicode_indexer.json", [277_676, "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f"]],
  ["voice_styles/M1.json", [291_748, "e35604687f5d23694b8e91593a93eec0e4eca6c0b02bb8ed69139ab2ea6b0a5b"]],
])

async function* chunksFrom(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  try {
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) return
      yield chunk.value
    }
  } finally {
    await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

async function readAsset(name: string, signal: AbortSignal) {
  const asset = assets.get(name)
  if (!asset) throw new Error("Unrecognized Korean voice asset")
  const [size, sha256] = asset
  const path = join(modelCache, name)
  if ((await stat(path).catch(() => undefined))?.size === size) return readFile(path)
  signal.throwIfAborted()
  await mkdir(dirname(path), { recursive: true })
  const partial = path + "." + randomUUID() + ".download"
  try {
    const response = await fetch(modelOrigin + name, { cache: "no-store", signal })
    if (!response.ok || !response.body) {
      await response.body?.cancel()
      throw new Error("Korean voice asset download failed")
    }
    const hash = createHash("sha256")
    let bytes = 0
    const measure = new Transform({
      transform(chunk: Buffer, _, complete) {
        bytes += chunk.length
        if (bytes > size) return complete(new Error("Korean voice asset exceeds its expected size"))
        hash.update(chunk)
        complete(null, chunk)
      },
    })
    await pipeline(chunksFrom(response.body), measure, createWriteStream(partial, { flags: "wx" }), { signal })
    if (bytes !== size || hash.digest("hex") !== sha256) throw new Error("Korean voice asset failed verification")
    await rename(partial, path)
    return readFile(path)
  } finally {
    await rm(partial, { force: true })
  }
}

let model: Promise<SupertonicEngine> | undefined
let queue: Promise<void> = Promise.resolve()
let pending = 0

function engine() {
  model ??= (async () => {
    const setup = AbortSignal.timeout(105_000)
    const runtime = {
      Tensor: ort.Tensor,
      InferenceSession: {
        create: (bytes: Uint8Array | ArrayBuffer, options?: ort.InferenceSession.SessionOptions) =>
          ort.InferenceSession.create(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes,
            { ...options, intraOpNumThreads: 1, interOpNumThreads: 1 }),
      },
    }
    const synthesizer = await new SupertonicEngine(runtime, (name) => readAsset(name, setup)).init({ executionProviders: ["cpu"] })
    await synthesizer.style("M1")
    return synthesizer
  })().catch((error) => {
    model = undefined
    throw error
  })
  return model
}

function encodeWave(samples: Float32Array, sampleRate: number) {
  if (!samples.length) throw new Error("Empty Korean speech result")
  const bytes = new Uint8Array(44 + samples.length * 2)
  const view = new DataView(bytes.buffer)
  const encoder = new TextEncoder()
  bytes.set(encoder.encode("RIFF"), 0)
  view.setUint32(4, bytes.length - 8, true)
  bytes.set(encoder.encode("WAVEfmt "), 8)
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  bytes.set(encoder.encode("data"), 36)
  view.setUint32(40, bytes.length - 44, true)
  for (let i = 0; i < samples.length; i++) {
    const amplitude = Math.max(-1, Math.min(1, samples[i] * gentleKoreanVoice.volume))
    view.setInt16(44 + i * 2, Math.round(amplitude * 32_767), true)
  }
  return bytes
}

function gaussianNoise(length: number) {
  // The engine's Web Crypto sampler cannot fill more than 64 KiB per request.
  const uniform = randomFillSync(new Uint32Array(length + length % 2))
  const samples = new Float32Array(length)
  const scale = 1 / 2 ** 32
  for (let i = 0; i < length; i += 2) {
    const radius = Math.sqrt(-2 * Math.log((uniform[i] + 0.5) * scale))
    const angle = 2 * Math.PI * (uniform[i + 1] + 0.5) * scale
    samples[i] = radius * Math.cos(angle)
    if (i + 1 < length) samples[i + 1] = radius * Math.sin(angle)
  }
  return samples
}

export function synthesizeHosted(text: string, signal: AbortSignal) {
  signal.throwIfAborted()
  if (pending >= 5) throw new Error("Hosted Korean speech is busy")
  pending++
  const result = queue.then(async () => {
    signal.throwIfAborted()
    const synthesizer = await engine()
    signal.throwIfAborted()
    const { samples, sampleRate } = await synthesizer.synthesize(text, {
      lang: "ko", voice: "M1", speed: 0.93, steps: 8, silence: 0.24, noise: gaussianNoise,
    })
    signal.throwIfAborted()
    return encodeWave(samples, sampleRate)
  })
  queue = result.then(() => { pending-- }, () => { pending-- })
  return result
}
