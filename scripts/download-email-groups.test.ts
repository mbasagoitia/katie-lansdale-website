import {strict as assert} from "node:assert"
import {test} from "node:test"
import {groupDownloadRecordings} from "../lib/purchases/download-email-groups"

test("suppresses repeated product, work, and single recording titles", () => {
  const groups = groupDownloadRecordings({productTitle: "Cleopatra", productKind: "work", recordings: [{title: "Cleopatra", workTitle: "Cleopatra", url: "https://example.com"}]})
  assert.equal(groups[0].title, "")
  assert.equal(groups[0].recordings[0].displayTitle, "")
  assert.equal(groups[0].recordings[0].url, "https://example.com")
})

test("preserves album work and distinct movement titles", () => {
  const groups = groupDownloadRecordings({productTitle: "Bach CD", productKind: "album", recordings: [{title: "Grave", workTitle: "Sonata", url: "one"}, {title: "Fuga", workTitle: "Sonata", url: "two"}]})
  assert.equal(groups[0].title, "Sonata")
  assert.deepEqual(groups[0].recordings.map((recording) => recording.displayTitle), ["Grave", "Fuga"])
})
