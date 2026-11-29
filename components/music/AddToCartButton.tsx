"use client"

import {useSyncExternalStore} from "react"
import {readCart, subscribeToCart, type CartProduct, writeCart} from "./cartStorage"
import styles from "./AddToCartButton.module.css"

export default function AddToCartButton({product, label = "Add to cart", replaceIds = [], coveredByIds = []}: {product: CartProduct; label?: string; replaceIds?: string[]; coveredByIds?: string[]}) {
  const added = useSyncExternalStore(subscribeToCart, () => readCart().some((item) => item.id === product.id), () => false)
  const included = useSyncExternalStore(subscribeToCart, () => readCart().some((item) => coveredByIds.includes(item.id)), () => false)

  function addToCart() {
    const cart = readCart()
    if (!cart.some((item) => item.id === product.id)) {
      writeCart([...cart.filter((item) => !replaceIds.includes(item.id)), product])
    }
  }

  return <button type="button" className={styles.button} onClick={addToCart} disabled={added || included}>{added ? "Added to cart" : included ? "Included in cart" : label}</button>
}
