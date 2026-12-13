"use client"

import {useEffect, useRef, useState, useSyncExternalStore} from "react"
import type {KeyboardEvent as ReactKeyboardEvent, PointerEvent} from "react"
import {createPortal} from "react-dom"
import Link from "next/link"
import {EMPTY_CART, readCart, subscribeToCart, writeCart} from "./cartStorage"
import styles from "./CartPanel.module.css"
import type {PriceQuote} from "@/lib/checkout/pricing"
import {rememberCheckout, reconcilePendingCheckouts} from "./pendingCheckout"

export default function CartPanel({products, testCheckout, purchasesUnavailable}: {products: Array<{id: string; mediaTypes: Array<"audio" | "video">}>; testCheckout: boolean; purchasesUnavailable: boolean}) {
  const [isOpen, setIsOpen] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState("")
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const [quotedCart, setQuotedCart] = useState<{key: string; quote: PriceQuote} | null>(null)
  const [quoteMessage, setQuoteMessage] = useState("")
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [cartTop, setCartTop] = useState<number | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dragRef = useRef<{pointerId: number; startY: number; top: number; moved: boolean} | null>(null)
  const suppressClick = useRef(false)
  const cart = useSyncExternalStore(subscribeToCart, readCart, () => EMPTY_CART)
  const cartKey = JSON.stringify(cart.map((item) => item.id))
  const quote = quotedCart?.key === cartKey ? quotedCart.quote : null
  useEffect(() => {
    if (!isOpen || !cart.length) return
    const controller = new AbortController()
    void fetch("/api/cart-quote", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({productIds: cart.map((item) => item.id)}), signal: controller.signal})
      .then(async (response) => {const body = await response.json() as PriceQuote & {message?: string}; if (!response.ok) throw new Error(body.message || "Could not calculate the cart."); setQuotedCart({key: cartKey, quote: body}); setQuoteMessage("")})
      .catch((error) => {if (!controller.signal.aborted) {setQuotedCart(null); setQuoteMessage(error instanceof Error ? error.message : "Could not calculate the cart.")}})
      .finally(() => {if (!controller.signal.aborted) setQuoteLoading(false)})
    return () => controller.abort()
  }, [cart, cartKey, isOpen])

  function clampTop(top: number) {
    return Math.max(8, Math.min(top, Math.max(8, window.innerHeight - (triggerRef.current?.offsetHeight || 44) - 8)))
  }

  useEffect(() => {
    const keepInView = () => setCartTop((top) => top === null ? null : clampTop(top))
    window.addEventListener("resize", keepInView)
    return () => window.removeEventListener("resize", keepInView)
  }, [])

  useEffect(() => {
    const reconcile = () => {void reconcilePendingCheckouts()}
    reconcile()
    window.addEventListener("pageshow", reconcile)
    window.addEventListener("focus", reconcile)
    return () => {window.removeEventListener("pageshow", reconcile); window.removeEventListener("focus", reconcile)}
  }, [])

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return
    suppressClick.current = false
    dragRef.current = {pointerId: event.pointerId, startY: event.clientY, top: event.currentTarget.getBoundingClientRect().top, moved: false}
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const distance = event.clientY - drag.startY
    if (!drag.moved && Math.abs(distance) < 6) return
    drag.moved = true
    setCartTop(clampTop(drag.top + distance))
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    suppressClick.current = drag.moved
    dragRef.current = null
  }

  function moveWithKeyboard(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
    event.preventDefault()
    const currentTop = triggerRef.current?.getBoundingClientRect().top ?? 0
    setCartTop(clampTop(currentTop + (event.key === "ArrowUp" ? -40 : 40)))
  }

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
    setQuotedCart(null); setQuoteMessage(""); setCheckoutMessage(""); setQuoteLoading(true)
    writeCart(cart.filter((item) => item.id !== id))
  }

  async function checkout() {
    setIsCheckingOut(true)
    setCheckoutMessage("")
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({productIds: cart.map((item) => item.id), expectedTotalCents: quote?.totalCents}),
      })
      const body = await response.json().catch(() => null) as {message?: string; url?: string; sessionId?: string} | null
      if (!response.ok || !body?.url || !body.sessionId) throw new Error(body?.message || "We could not start checkout. Please try again.")
      rememberCheckout(body.sessionId, cart.map((item) => item.id))
      window.location.assign(body.url)
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : "We could not start checkout. Please try again.")
      setIsCheckingOut(false)
    }
  }

  if (cart.length === 0 || typeof document === "undefined") return null

  return createPortal(<>
    <button ref={triggerRef} type="button" className={styles.trigger} style={cartTop === null ? undefined : {top: cartTop, bottom: "auto"}} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onKeyDown={moveWithKeyboard} onClick={() => { if (suppressClick.current) { suppressClick.current = false; return } setQuotedCart(null); setQuoteMessage(""); setCheckoutMessage(""); setQuoteLoading(true); setIsOpen(true) }} aria-label={`Open cart with ${cart.length} ${cart.length === 1 ? "item" : "items"}`} aria-describedby="cart-position-help" aria-expanded={isOpen}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 4h2l2.1 10.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L21 7H6.3" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></svg>
      <span>Cart</span>
      <b>{cart.length}</b>
    </button>
    <span id="cart-position-help" className={styles.visuallyHidden}>Drag the cart up or down, or use the up and down arrow keys to move it.</span>

    {isOpen && <div className={styles.backdrop} role="presentation" onMouseDown={() => setIsOpen(false)}>
      <section className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="cart-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className={styles.header}>
          <div><p>Your selections</p><h2 id="cart-title">Cart</h2></div>
          <button type="button" className={styles.close} onClick={() => setIsOpen(false)} aria-label="Close cart">×</button>
        </header>

        {cart.length ? <>
          <ul className={styles.items}>{cart.map((item) => <li key={item.id}>
            <div><strong>{quote?.lines.find((line) => line.id === item.id)?.title || item.title}</strong>{mediaLabel(products.find((product) => product.id === item.id)?.mediaTypes || item.mediaTypes) && <span className={styles.medium}>{mediaLabel(products.find((product) => product.id === item.id)?.mediaTypes || item.mediaTypes)}</span>}{quote && <span>${((quote.lines.find((line) => line.id === item.id)?.originalCents || 0) / 100).toFixed(2)}</span>}{Boolean(quote?.lines.find((line) => line.id === item.id)?.discountCents) && <span>Shared recordings discount: −${((quote?.lines.find((line) => line.id === item.id)?.discountCents || 0) / 100).toFixed(2)}</span>}</div>
            <button type="button" onClick={() => removeItem(item.id)}>Remove</button>
          </li>)}</ul>
          <div className={styles.total}><span>Total</span><strong>{quote ? `$${(quote.totalCents / 100).toFixed(2)}` : quoteMessage ? "Unavailable" : "Calculating…"}</strong></div>
          {quote && quote.discountCents > 0 && <p className={styles.note}>Discounts apply to recordings already included in an earlier album. Both albums include all their recordings.</p>}
          {quoteMessage && <p className={styles.error} role="alert">{quoteMessage}</p>}
          {purchasesUnavailable ? <p className={styles.note}>Purchases are coming soon.</p> : <button type="button" className={styles.checkout} onClick={() => void checkout()} disabled={isCheckingOut || quoteLoading || !quote}>{isCheckingOut ? "Opening checkout…" : "Checkout"}</button>}
          {!purchasesUnavailable && testCheckout && <p className={styles.note}>Test checkout only. No real charges will be made.</p>}
          {checkoutMessage && <p className={styles.error} role="alert">{checkoutMessage} If you need help, <Link href="/contact">contact us</Link>.</p>}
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
