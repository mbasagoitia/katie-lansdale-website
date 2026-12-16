"use client"

import {useRef, useState} from "react"
import styles from "./VideoPreview.module.css"

export default function VideoPreview({src, poster, className}: {src: string; poster?: string; className?: string}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)

  async function play() {
    const video = videoRef.current
    if (!video) return
    try {
      await video.play()
      setStarted(true)
    } catch {
      setStarted(true)
    }
  }

  return <div className={styles.container}>
    <video ref={videoRef} className={className} controls={started} playsInline preload="metadata" poster={poster} src={src} onPlay={() => setStarted(true)}>Your browser does not support video previews.</video>
    {!started && <button className={styles.play} type="button" onClick={play} aria-label="Play video preview">
      <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.5v15L20 12z" fill="currentColor" /></svg></span>
    </button>}
  </div>
}
