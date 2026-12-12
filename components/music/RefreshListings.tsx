"use client"

import {useEffect} from "react"
import {useRouter} from "next/navigation"

export default function RefreshListings() {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => {if (document.visibilityState === "visible") router.refresh()}
    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)
    window.addEventListener("pageshow", refresh)
    return () => {
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
      window.removeEventListener("pageshow", refresh)
    }
  }, [router])
  return null
}
