"use client"

import {useEffect, useState, useSyncExternalStore} from "react"
import {createPortal} from "react-dom"
import {EMPTY_CART, readCart, subscribeToCart, writeCart} from "./cartStorage"
import styles from "./CartPanel.module.css"

export default function CartPanel({products}: {products: Array<{id: string; mediaTypes: Array<"audio" | "video">}>}) {
  const [isOpen, setIsOpen] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState("")
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const cart = useSyncExternalStore(subscribeToCart, readCart, () => EMPTY_CART)
  const subtotal = cart.reduce((total, item) => total + item.price, 0)

  useEffect(() => {
    const restoreCheckout = (event: PageTransitionEvent) => {
      if (event.persisted) setIsCheckingOut(false)
    }
    window.addEventListener("pageshow", restoreCheckout)
    return () => window.removeEventListener("pageshow", restoreCheckout)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false)
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [isOpen])

  function removeItem(id: string) {
    writeCart(cart.filter((item) => item.id !== id))
  }

  async function checkout() {
    setIsCheckingOut(true)
    setCheckoutMessage("")
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({productIds: cart.map((item) => item.id)}),
      })
      const body = await response.json().catch(() => null) as {message?: string; url?: string} | null
      if (!response.ok || !body?.url) throw new Error(body?.message || "We could not start checkout. Please try again.")
      window.location.assign(body.url)
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : "We could not start checkout. Please try again.")
      setIsCheckingOut(false)
    }
  }

  if (cart.length === 0 || typeof document === "undefined") return null

  return createPortal(<>
    <button type="button" className={styles.trigger} onClick={() => setIsOpen(true)} aria-label={`Open cart with ${cart.length} ${cart.length === 1 ? "item" : "items"}`} aria-expanded={isOpen}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 4h2l2.1 10.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L21 7H6.3" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></svg>
      <span>Cart</span>
      <b>{cart.length}</b>
    </button>

    {isOpen && <div className={styles.backdrop} role="presentation" onMouseDown={() => setIsOpen(false)}>
      <section className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="cart-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className={styles.header}>
          <div><p>Your selections</p><h2 id="cart-title">Cart</h2></div>
          <button type="button" className={styles.close} onClick={() => setIsOpen(false)} aria-label="Close cart">×</button>
        </header>

        {cart.length ? <>
          <ul className={styles.items}>{cart.map((item) => <li key={item.id}>
            <div><strong>{item.title}</strong>{mediaLabel(products.find((product) => product.id === item.id)?.mediaTypes || item.mediaTypes) && <span className={styles.medium}>{mediaLabel(products.find((product) => product.id === item.id)?.mediaTypes || item.mediaTypes)}</span>}<span>${item.price.toFixed(2)}</span></div>
            <button type="button" onClick={() => removeItem(item.id)}>Remove</button>
          </li>)}</ul>
          <div className={styles.total}><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div>
          <button type="button" className={styles.checkout} onClick={() => void checkout()} disabled={isCheckingOut}>{isCheckingOut ? "Opening checkout…" : "Checkout"}</button>
          <p className={styles.note}>Test checkout only. No real charges will be made.</p>
          {checkoutMessage && <p className={styles.error} role="alert">{checkoutMessage}</p>}
        </> : <p className={styles.empty}>Your cart is empty. Add an album or single to begin.</p>}
      </section>
    </div>}
  </>, document.body)
}

function mediaLabel(types?: Array<"audio" | "video">) {
  const audio = types?.includes("audio")
  const video = types?.includes("video")
  return audio && video ? "Audio and video recordings" : video ? "Video recording" : audio ? "Audio recording" : ""
}
