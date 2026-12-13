"use client"

import Image from "next/image"
import {useEffect, useState} from "react"
import type {ProjectCard} from "@/types/page"
import {warmImagePlaceholder} from "@/lib/image-placeholder"
import {externalUrl} from "@/lib/external-url"
import {urlFor} from "@/sanity/lib/image"
import type {SanityImageSource} from "@sanity/image-url"
import styles from "./ProjectFeature.module.css"

export default function ProjectFeature({card, reversed = false, priority = false}: {card: ProjectCard; reversed?: boolean; priority?: boolean}) {
  const [isOpen, setIsOpen] = useState(false)
  const action = card.contentAction || (card.linkUrl ? "link" : card.details ? "details" : "none")
  const hasDetails = action === "details" && Boolean(card.details)
  const linkUrl = externalUrl(card.linkUrl)
  const hasLink = action === "link" && Boolean(linkUrl)
  // Replace only the old generated image; a new CMS upload always takes precedence.
  const oldCanyonImage = card._key === "violin-and-verse" && (
    card.image?.asset?.url?.includes("c82d0ab6c5ef1861674edcb8f4a177329e5dee2b") ||
    (!card.image?.asset && card.imageUrl === "/images/projects/violin-and-verse-canyon.png")
  )
  const imageUrl = oldCanyonImage ? "/images/projects/violin-and-verse-canyon-v2.png" : card.image?.asset ? urlFor(card.image as SanityImageSource).width(1200).auto("format").url() : card.imageUrl

  useEffect(() => {
    if (!isOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false)
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [isOpen])

  const content = <>
    <div className={styles.imageWrap}>
      {imageUrl
        ? <Image src={imageUrl} alt={card.image?.alt || ""} fill sizes="(max-width: 760px) 100vw, 50vw" className={`${styles.image} ${card._key === "promisek-solo-strings-workshops" ? styles.imageZoomed : ""}`} style={{objectPosition: card.imagePosition}} placeholder="blur" blurDataURL={card.image?.asset?.metadata?.lqip || warmImagePlaceholder} unoptimized={!imageUrl.startsWith("/")} preload={priority} />
        : <div className={styles.imageFallback} aria-hidden="true"><span>Photo<br />coming soon</span></div>}
    </div>
    <div className={styles.content}>
      {card.category && <p className={styles.category}>{card.category}</p>}
      <h2>{card.title}</h2>
      {card.description && <p className={styles.description}>{card.description}</p>}
      {(hasLink || hasDetails) && <span className={styles.linkLabel}>{card.linkLabel || "Learn more"} <span aria-hidden="true">{hasLink ? "↗︎" : "→︎"}</span></span>}
    </div>
  </>

  return <>
    {hasLink
      ? <a className={`${styles.card} ${reversed ? styles.reversed : ""}`} href={linkUrl} target="_blank" rel="noreferrer">{content}</a>
      : hasDetails
        ? <button className={`${styles.card} ${reversed ? styles.reversed : ""}`} type="button" onClick={() => setIsOpen(true)} aria-haspopup="dialog">{content}</button>
        : <article className={`${styles.card} ${reversed ? styles.reversed : ""}`}>{content}</article>}

    {isOpen && <div className={styles.dialogBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsOpen(false) }}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={`${card._key}-title`}>
        <button className={styles.closeButton} type="button" onClick={() => setIsOpen(false)} aria-label={`Close ${card.title} details`}>×</button>
        {card.category && <p className={styles.category}>{card.category}</p>}
        <h2 id={`${card._key}-title`}>{card.title}</h2>
        {card.details?.split(/\n\n+/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </section>
    </div>}
  </>
}
