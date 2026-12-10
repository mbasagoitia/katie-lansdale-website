"use client"

import {useEffect, useRef} from "react"
import type {ReactNode} from "react"

export default function FeatureReveal({children, className, as = "article"}: {children: ReactNode; className: string; as?: "article" | "div"}) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // Content remains visible without JavaScript and when restored within the viewport.
    if (element.getBoundingClientRect().top < window.innerHeight) return
    element.dataset.reveal = "waiting"
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      element.dataset.reveal = "visible"
      observer.disconnect()
    }, {threshold: 0, rootMargin: "0px 0px -40px 0px"})
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const Tag = as
  return <Tag ref={(element) => { ref.current = element }} className={className}>{children}</Tag>
}
