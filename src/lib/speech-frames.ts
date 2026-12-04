export const speechStreamType = "application/vnd.bible-conversation.audio-stream"
const largestFrame = 32 * 1024 * 1024
const headerLength = 4

export function encodeSpeechFrame(audio: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  if (!audio.length || audio.length > largestFrame) throw new Error("Invalid audio frame")
  const framed = new Uint8Array(headerLength + audio.length)
  new DataView(framed.buffer).setUint32(0, audio.length)
  framed.set(audio, headerLength)
  return framed
}

export async function* readSpeechFrames(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<Uint8Array<ArrayBuffer>> {
  const header = new Uint8Array(headerLength)
  let audio: Uint8Array<ArrayBuffer> | null = null
  let written = 0
  for await (const chunk of chunks) {
    let offset = 0
    while (offset < chunk.length) {
      const buffer = audio ?? header
      const count = Math.min(buffer.length - written, chunk.length - offset)
      buffer.set(chunk.subarray(offset, offset + count), written)
      offset += count
      written += count
      if (written < buffer.length) continue
      written = 0
      if (audio) {
        yield audio
        audio = null
      } else {
        const length = new DataView(header.buffer).getUint32(0)
        if (length > largestFrame) throw new Error("Audio frame too large")
        if (length === 0) yield new Uint8Array()
        else audio = new Uint8Array(length)
      }
    }
  }
  if (written || audio) throw new Error("Incomplete audio stream")
}
