"use client"

import {useSyncExternalStore} from "react"
import {EMPTY_CART, readCart, subscribeToCart, writeCart, type CartProduct} from "./cartStorage"
import buttonStyles from "./AddToCartButton.module.css"
import styles from "./PieceSelection.module.css"

type Choice = CartProduct & {recordingIds: string[]}
type Props = {piece?: Choice; movementChoices: Choice[]; albumChoices: Choice[]}

export function PieceButton({piece, movementChoices, albumChoices}: Props) {
  const cart = useSyncExternalStore(subscribeToCart, readCart, () => EMPTY_CART)
  if (!piece) return null
  const added = cart.some((item) => item.id === piece.id)
  const included = albumChoices.some((album) => cart.some((item) => item.id === album.id) && piece.recordingIds.every((id) => album.recordingIds.includes(id)))
  function addPiece() {
    if (!piece) return
    const ids = new Set(movementChoices.map((item) => item.id))
    writeCart([...readCart().filter((item) => !ids.has(item.id) && item.id !== piece.id), piece])
  }
  return <div className={styles.pieceAction}><span>${piece.price.toFixed(2)} <small>Digital download</small></span><button type="button" className={buttonStyles.button} onClick={addPiece} disabled={added || included}>{included ? "Included in album" : added ? "Added to cart" : "Add to cart"}</button></div>
}

export function MovementCheckbox({movement, piece, movementChoices, albumChoices}: Props & {movement: Choice}) {
  const cart = useSyncExternalStore(subscribeToCart, readCart, () => EMPTY_CART)
  const pieceAdded = !!piece && cart.some((item) => item.id === piece.id)
  const albumAdded = albumChoices.some((album) => cart.some((item) => item.id === album.id) && movement.recordingIds.every((id) => album.recordingIds.includes(id)))
  const selected = albumAdded || pieceAdded || cart.some((item) => item.id === movement.id)
  const canSplit = !pieceAdded || !!piece && piece.recordingIds.every((id) => movementChoices.some((choice) => choice.recordingIds.includes(id)))
  function toggle() {
    const current = readCart()
    if (pieceAdded && piece) {
      writeCart([...current.filter((item) => item.id !== piece.id), ...movementChoices.filter((choice) => choice.id !== movement.id && piece.recordingIds.some((id) => choice.recordingIds.includes(id)))])
    } else if (selected) writeCart(current.filter((item) => item.id !== movement.id))
    else writeCart([...current, movement])
  }
  return <label className={styles.movement}><input type="checkbox" checked={selected} onChange={toggle} disabled={albumAdded || !canSplit} /><span>{albumAdded ? "Included in album" : !canSplit || pieceAdded ? "Included in piece" : `Add movement to cart · $${movement.price.toFixed(2)}`}</span></label>
}

export function IncludedMovementCheckbox({pieceId, albumIds}: {pieceId: string; albumIds: string[]}) {
  const cart = useSyncExternalStore(subscribeToCart, readCart, () => EMPTY_CART)
  const albumAdded = cart.some((item) => albumIds.includes(item.id))
  if (!albumAdded && !cart.some((item) => item.id === pieceId)) return null
  return <label className={styles.movement}><input type="checkbox" checked disabled readOnly /><span>{albumAdded ? "Included in album" : "Included in piece"}</span></label>
}
