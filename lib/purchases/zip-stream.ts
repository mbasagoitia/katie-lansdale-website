import {Zip, ZipPassThrough} from "fflate"

export type ZipFile = {name: string; url: string}

/** Stream uncompressed entries: audio/video is already compressed, and bytes remain unchanged. */
export async function* streamZip(files: ZipFile[], signal?: AbortSignal): AsyncGenerator<Uint8Array> {
  const pending: Uint8Array[] = []
  let failure: Error | undefined
  const zip = new Zip((error, data) => {if (error) failure = error; else if (data.length) pending.push(data)})
  const drain = function* () {if (failure) throw failure; while (pending.length) yield pending.shift()!}
  for (const file of files) {
    const response = await fetch(file.url, {signal})
    if (!response.ok || !response.body) throw new Error("A recording is unavailable for download.")
    const entry = new ZipPassThrough(file.name)
    zip.add(entry)
    yield* drain()
    const reader = response.body.getReader()
    try {
      for (;;) {
        const {done, value} = await reader.read()
        if (done) break
        entry.push(value)
        yield* drain()
      }
      entry.push(new Uint8Array(), true)
      yield* drain()
    } finally {reader.releaseLock()}
  }
  zip.end()
  yield* drain()
}

export function zipEntryNames(files: Array<{filename: string; workTitle?: string}>, groupByWork: boolean): string[] {
  const used = new Set<string>()
  return files.map(({filename, workTitle}) => {
    const clean = (value: string) => value.replace(/[\x00-\x1f\x7f/\\:*?"<>|]/g, "_").trim().replace(/^\.+$/, "_") || "Recording"
    const folder = groupByWork ? `${clean(workTitle || "Recordings")}/` : ""
    const name = clean(filename)
    const match = /^(.*?)(\.[^.]*)?$/.exec(name)!
    let candidate = `${folder}${name}`
    let suffix = 2
    while (used.has(candidate.toLowerCase())) candidate = `${folder}${match[1]} (${suffix++})${match[2] || ""}`
    used.add(candidate.toLowerCase())
    return candidate
  })
}
