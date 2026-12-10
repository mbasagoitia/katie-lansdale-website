"use client"

import {useId, useState} from "react"
import type {KeyboardEvent, ReactNode} from "react"
import styles from "./SinglesTabs.module.css"

export default function SinglesTabs({video, audio}: {video: ReactNode; audio: ReactNode}) {
  const [selected, setSelected] = useState<"video" | "audio">("video")
  const id = useId()
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    const next = selected === "video" ? "audio" : "video"
    setSelected(next)
    document.getElementById(`${id}-${next}-tab`)?.focus()
  }
  return <div>
    <div className={styles.tabs} role="tablist" aria-label="Singles format">
      {(["video", "audio"] as const).map((format) => <button key={format} id={`${id}-${format}-tab`} type="button" role="tab" aria-selected={selected === format} aria-controls={`${id}-${format}-panel`} tabIndex={selected === format ? 0 : -1} className={styles.tab} onClick={() => setSelected(format)} onKeyDown={onKeyDown}>{format === "video" ? "Video" : "Audio"}</button>)}
    </div>
    <div id={`${id}-video-panel`} role="tabpanel" aria-labelledby={`${id}-video-tab`} hidden={selected !== "video"}>{selected === "video" && video}</div>
    <div id={`${id}-audio-panel`} role="tabpanel" aria-labelledby={`${id}-audio-tab`} hidden={selected !== "audio"}>{selected === "audio" && audio}</div>
  </div>
}
