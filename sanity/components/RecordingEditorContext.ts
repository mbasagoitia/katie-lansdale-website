import {createContext} from "react"

export const RecordingEditorContext = createContext<((duration: string | undefined, mediaType: "audio" | "video") => void) | null>(null)
