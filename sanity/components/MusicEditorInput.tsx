import {Button, Card, Stack} from "@sanity/ui"
import type {ObjectInputProps} from "sanity"
import {set, unset} from "sanity"
import {RecordingEditorContext} from "./RecordingEditorContext"

/** Keep the standard Sanity document form and its draft/publish behavior. */
export default function MusicEditorInput(props: ObjectInputProps) {
  return <Stack space={4}>
    <Card><Button as="a" href="/studio/structure/music-store" text="← Back to Manage music" mode="ghost" onClick={() => {sessionStorage.setItem("music-store-return", "manage")}} /></Card>
    <RecordingEditorContext.Provider value={(duration, mediaType) => props.onChange([duration ? set(duration, ["duration"]) : unset(["duration"]), unset([mediaType === "audio" ? "previewAudio" : "previewVideo"])])}>{props.renderDefault(props)}</RecordingEditorContext.Provider>
  </Stack>
}
