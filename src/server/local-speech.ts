import { spawn } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

const root = join(process.cwd(), ".generated", "speech")
const python = process.platform === "win32"
  ? join(root, "venv", "Scripts", "python.exe")
  : join(root, "venv", "bin", "python")
const models = join(root, "models")
const script = join(process.cwd(), "scripts", "synthesize-speech.py")
const modelFiles = ["duration_predictor.onnx", "text_encoder.onnx", "vector_estimator.onnx", "vocoder.onnx", "tts.json", "unicode_indexer.json"]
const maxAudioBytes = 32 * 1024 * 1024
let active = 0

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

export async function synthesizeLocally(text: string, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  signal.throwIfAborted()
  if (active >= 2) throw new Error("Local speech engine is busy")
  active++
  try {
    return await new Promise((resolve, reject) => {
      const worker = spawn(python, ["-X", "utf8", script, models], {
        stdio: ["pipe", "pipe", "ignore"], windowsHide: true, signal,
      })
      const chunks: Buffer[] = []
      let length = 0
      let interrupted: Error | undefined
      worker.on("error", (error) => { interrupted = error })
      worker.stdin.on("error", (error) => { interrupted ??= error })
      worker.stdout.on("data", (chunk: Buffer) => {
        length += chunk.length
        if (length > maxAudioBytes) {
          interrupted = new Error("Local audio is too large")
          worker.kill()
          return
        }
        chunks.push(chunk)
      })
      worker.on("close", (code) => {
        if (interrupted) return reject(interrupted)
        if (code !== 0 || length < 44) return reject(new Error("Local speech request failed"))
        const audio = new Uint8Array(length)
        let offset = 0
        for (const chunk of chunks) {
          audio.set(chunk, offset)
          offset += chunk.length
        }
        resolve(audio)
      })
      worker.stdin.end(text, "utf8")
    })
  } finally {
    active--
  }
}
