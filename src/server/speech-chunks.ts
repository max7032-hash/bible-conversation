const sentences = new Intl.Segmenter("ko", { granularity: "sentence" })

export function splitSpeech(text: string) {
  const clips: string[] = []
  for (const paragraph of text.trim().split(/\r?\n[\t ]*\r?\n/u)) {
    let pending = ""
    for (const { segment } of sentences.segment(paragraph)) {
      let rest = segment.trim()
      if (!rest) continue
      const size = clips.length === 0 ? 54 : 155
      if (pending && pending.length + rest.length + 1 > size) {
        clips.push(pending)
        pending = ""
      }
      while (rest.length > (clips.length === 0 ? 54 : 155)) {
        const max = clips.length === 0 ? 54 : 155
        const lastBreak = rest.lastIndexOf(" ", max)
        const end = lastBreak >= max * .6 ? lastBreak : max
        clips.push(rest.slice(0, end).trim())
        rest = rest.slice(end).trimStart()
      }
      if (clips.length === 0) clips.push(rest)
      else pending = pending ? pending + " " + rest : rest
    }
    if (pending) clips.push(pending)
  }
  return clips.filter(Boolean)
}
