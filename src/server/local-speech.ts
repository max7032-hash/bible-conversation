import { spawn } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { readSpeechFrames } from "@/lib/speech-frames"

const root = join(process.cwd(), ".generated", "speech")
const python = process.platform === "win32"
  ? join(root, "venv", "Scripts", "python.exe")
  : join(root, "venv", "bin", "python")
const models = join(root, "models")
const script = join(process.cwd(), "scripts", "synthesize-speech.py")
const modelFiles = ["duration_predictor.onnx", "text_encoder.onnx", "vector_estimator.onnx", "vocoder.onnx", "tts.json", "unicode_indexer.json"]
type SpeechWorker = {
  child: ReturnType<typeof spawnSpeechWorker>
  frames: ReturnType<typeof readSpeechFrames>
  ready: Promise<void>
}
type SpeechRuntime = { worker?: SpeechWorker; queue: Promise<void>; pending: number }
const runtimeScope: typeof globalThis & { localSpeechRuntime?: SpeechRuntime } = globalThis
const runtime = runtimeScope.localSpeechRuntime ??= { queue: Promise.resolve(), pending: 0 }

function spawnSpeechWorker() {
  return spawn(python, ["-X", "utf8", script, models, "--worker"], {
    stdio: ["pipe", "pipe", "ignore"], windowsHide: true,
  })
}

export function readLocalSpeechKey() {
  try {
    if (!existsSync(python) || !existsSync(script) || !existsSync(join(models, "voice_styles", "M1.json"))
      || !modelFiles.every((file) => existsSync(join(models, "onnx", file)))) return
    const key = readFileSync(join(root, "signing-key"), "ascii").trim()
    if (/^[a-f0-9]{64}$/.test(key)) return key
  } catch {
    return
  }
}

function prepareWorker() {
  if (runtime.worker) return runtime.worker
  const child = spawnSpeechWorker()
  const frames = readSpeechFrames(child.stdout)
  const startup = setTimeout(() => child.kill(), 18_000)
  const ready = frames.next().then((frame) => {
    if (frame.done || frame.value.length !== 0) throw new Error("Local voice did not start")
  }).finally(() => clearTimeout(startup))
  const worker = { child, frames, ready }
  runtime.worker = worker
  const discard = () => {
    if (runtime.worker === worker) runtime.worker = undefined
  }
  child.once("close", discard)
  child.once("error", discard)
  child.stdin.on("error", () => child.kill())
  void ready.catch(() => { discard(); child.kill() })
  return worker
}

export function warmLocalSpeech() {
  if (readLocalSpeechKey()) prepareWorker()
}

function waitForAudio(task: Promise<Uint8Array<ArrayBuffer>>, signal: AbortSignal) {
  return new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    const abort = () => reject(signal.reason)
    signal.addEventListener("abort", abort, { once: true })
    void task.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort))
    if (signal.aborted) abort()
  })
}

export async function synthesizeLocally(text: string, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  signal.throwIfAborted()
  if (runtime.pending >= 5) throw new Error("Local speech engine is busy")
  runtime.pending++
  const task = runtime.queue.then(async () => {
    signal.throwIfAborted()
    const worker = prepareWorker()
    await worker.ready
    signal.throwIfAborted()
    const timeout = setTimeout(() => worker.child.kill(), 55_000)
    try {
      worker.child.stdin.write(JSON.stringify(text) + "\n", "utf8")
      const frame = await worker.frames.next()
      if (frame.done || frame.value.length < 44) throw new Error("Local speech request failed")
      return frame.value
    } finally {
      clearTimeout(timeout)
    }
  })
  runtime.queue = task.then(() => { runtime.pending-- }, () => { runtime.pending-- })
  return waitForAudio(task, signal)
}
