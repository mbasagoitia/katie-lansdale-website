import {strict as assert} from "node:assert"
import {test} from "node:test"
import {groupSinglesByMedia} from "../sanity/components/AddMusicTool/singleSections"
import type {MusicLibraryItem} from "../sanity/components/AddMusicTool/types"

test("mixed pieces appear once under video with all their recordings", () => {
  const item = (id: string, mediaType: "audio" | "video", workId: string): MusicLibraryItem => ({_id: id, title: id, artist: "Artist", mediaType, work: {_id: workId, title: workId}, isListed: false, productTitles: []})
  const sections = groupSinglesByMedia([item("audio", "audio", "mixed"), item("video", "video", "mixed"), item("audio-only", "audio", "other")])
  assert.deepEqual(sections.video.map((recording) => recording._id), ["audio", "video"])
  assert.deepEqual(sections.audio.map((recording) => recording._id), ["audio-only"])
})
