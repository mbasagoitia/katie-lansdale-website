import styles from "./page.module.css"

export default function Loading() {
  return <main className={styles.page} aria-live="polite"><h1>Confirming your payment…</h1><p>Please keep this page open while we confirm your order.</p></main>
}
