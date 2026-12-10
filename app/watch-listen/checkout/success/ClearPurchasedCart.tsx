"use client"

import {useEffect} from "react"
import {readCart, writeCart} from "@/components/music/cartStorage"

export default function ClearPurchasedCart({sessionId, productIds}: {sessionId: string; productIds: string[]}) {
  useEffect(() => {
    const key = `cleared-checkout:${sessionId}`
    try {
      if (window.localStorage.getItem(key)) return
      const purchased = new Set(productIds)
      writeCart(readCart().filter((item) => !purchased.has(item.id)))
      window.localStorage.setItem(key, "1")
    } catch {
      // Checkout remains complete if browser storage is unavailable.
    }
  }, [sessionId, productIds])
  return null
}
