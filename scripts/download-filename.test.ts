import {strict as assert} from "node:assert"
import {test} from "node:test"
import {downloadFilename} from "../lib/purchases/download-filename"

test("restores the original filename, including spaces and unicode", () => {
  const name = "Sonata — movement 1.mp3"
  const encoded = Buffer.from(name).toString("base64url")
  assert.equal(downloadFilename(`recordings/2026/id/name-${encoded}/Sonata.mp3`, "Sonata"), name)
})

test("uses existing filenames and a descriptive fallback for UUID files", () => {
  assert.equal(downloadFilename("recordings/2026/id/My_recording.mp3", "Song"), "My_recording.mp3")
  assert.equal(downloadFilename("recordings/7fc67f05-c452-459e-8e18-1ac01de7611e.mp3", "Song"), "Song.mp3")
})
